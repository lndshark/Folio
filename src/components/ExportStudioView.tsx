import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Palette,
  Upload,
} from 'lucide-react';
import type { BookMetadata, BookProject, ExportOptions } from '../types/studio';
import {
  TYPOGRAPHIC_COVER_STYLES,
  countWords,
  fileToNormalizedJpegDataUrl,
  renderTypographicCoverDataUrl,
  totalBookWords,
} from '../utils/manuscript';
import { STARTER_COVER_URL } from '../data/starterWorkspace';

interface ExportStudioViewProps {
  authToken: string;
  book: BookProject;
  onUpdateMetadata: (patch: Partial<BookMetadata>) => void;
  onJumpToChapter: (chapterId: string) => void;
}

export const ExportStudioView: React.FC<ExportStudioViewProps> = ({
  authToken,
  book,
  onUpdateMetadata,
  onJumpToChapter,
}) => {
  const [options, setOptions] = useState<ExportOptions>({
    includeCover: true,
    includeTitlePage: true,
    includeDedication: true,
    includeToc: true,
    includeIllustrations: true,
    fontSize: 'standard',
  });
  const [exporting, setExporting] = useState<'epub' | 'pdf' | 'docx' | null>(
    null
  );
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const totalWords = totalBookWords(book);
  const illustrationCount = book.chapters.filter(
    (c) => Boolean(c.illustration?.imageUrl)
  ).length;

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExportError(null);
    try {
      const dataUrl = await fileToNormalizedJpegDataUrl(file, 1200, 1600, 0.9);
      onUpdateMetadata({ coverImageUrl: dataUrl });
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to process cover image.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleGenerateTypographicCover = (styleId: string) => {
    const style =
      TYPOGRAPHIC_COVER_STYLES.find((s) => s.id === styleId) ||
      TYPOGRAPHIC_COVER_STYLES[0];
    const dataUrl = renderTypographicCoverDataUrl({
      title: book.metadata.title,
      subtitle: book.metadata.subtitle,
      author: book.metadata.author,
      publisher: book.metadata.publisher,
      style,
    });
    if (dataUrl) {
      onUpdateMetadata({ coverImageUrl: dataUrl });
    }
  };

  const handleExport = async (format: 'epub' | 'pdf' | 'docx') => {
    setExporting(format);
    setExportError(null);
    setExportNotice(null);

    try {
      const res = await fetch(`/api/export/${format}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ book, options }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || `Export failed (${res.status})`);
      }

      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] || `manuscript.${format}`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setExportNotice(`Downloaded ${filename}`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to compile manuscript.'
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex-1 min-w-0 h-full overflow-y-auto bg-[#FAFAFA] dark:bg-[#0E0E10]">
      <div className="max-w-5xl mx-auto px-8 sm:px-12 py-10 space-y-10">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <div>
            <h2 className="font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100">
              Export & Edition Studio
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
              {book.chapters.length} chapters · {totalWords.toLocaleString()} words
              · {illustrationCount} illustrations ready for compilation
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {(
              [
                { id: 'epub', label: 'Export EPUB' },
                { id: 'pdf', label: 'Export PDF' },
                { id: 'docx', label: 'Export DOCX' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                disabled={exporting !== null}
                onClick={() => handleExport(btn.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  btn.id === 'epub'
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-white dark:bg-[#18181D] border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                } disabled:opacity-50`}
              >
                {exporting === btn.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{btn.label}</span>
              </button>
            ))}
          </div>
        </div>

        {exportError && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
            {exportError}
          </div>
        )}

        {exportNotice && (
          <div className="p-3.5 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 text-xs text-blue-700 dark:text-blue-300">
            {exportNotice}
          </div>
        )}

        {/* Two-Column Publishing Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left 7 cols: Book Details & Format Options */}
          <div className="lg:col-span-7 space-y-8">
            <section className="space-y-4">
              <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                Front Matter & Colophon
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Book Title
                  </label>
                  <input
                    type="text"
                    value={book.metadata.title}
                    onChange={(e) =>
                      onUpdateMetadata({ title: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Subtitle
                  </label>
                  <input
                    type="text"
                    value={book.metadata.subtitle}
                    onChange={(e) =>
                      onUpdateMetadata({ subtitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Author
                  </label>
                  <input
                    type="text"
                    value={book.metadata.author}
                    onChange={(e) =>
                      onUpdateMetadata({ author: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Genre
                  </label>
                  <input
                    type="text"
                    value={book.metadata.genre}
                    onChange={(e) =>
                      onUpdateMetadata({ genre: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Publisher / Imprint
                  </label>
                  <input
                    type="text"
                    value={book.metadata.publisher}
                    onChange={(e) =>
                      onUpdateMetadata({ publisher: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Publication Year
                  </label>
                  <input
                    type="text"
                    value={book.metadata.year}
                    onChange={(e) => onUpdateMetadata({ year: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Dedication
                  </label>
                  <input
                    type="text"
                    value={book.metadata.dedication}
                    onChange={(e) =>
                      onUpdateMetadata({ dedication: e.target.value })
                    }
                    placeholder="Optional dedication line..."
                    className="w-full px-3.5 py-2 text-sm italic rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Back-Cover Synopsis (EPUB & DOCX Metadata)
                  </label>
                  <textarea
                    rows={3}
                    value={book.metadata.synopsis}
                    onChange={(e) =>
                      onUpdateMetadata({ synopsis: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                  />
                </div>
              </div>
            </section>

            {/* Compilation Settings */}
            <section className="pt-6 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
              <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                Manuscript Compilation Options
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                {(
                  [
                    ['includeCover', 'Embed Cover Page'],
                    ['includeTitlePage', 'Include Title Page'],
                    ['includeDedication', 'Include Dedication'],
                    ['includeToc', 'Generate Table of Contents'],
                    ['includeIllustrations', 'Embed Chapter Illustrations'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={options[key]}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          [key]: e.target.checked,
                        }))
                      }
                      className="rounded border-zinc-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                      {label}
                    </span>
                  </label>
                ))}

                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800">
                  <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                    Body Type Scale
                  </span>
                  <select
                    value={options.fontSize}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        fontSize: e.target.value as ExportOptions['fontSize'],
                      }))
                    }
                    className="bg-transparent text-xs text-zinc-600 dark:text-zinc-400 focus:outline-none"
                  >
                    <option value="compact">Compact</option>
                    <option value="standard">Standard</option>
                    <option value="large">Large Print</option>
                  </select>
                </div>
              </div>
            </section>

            {/* Chapter Plates Manifest */}
            <section className="pt-6 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
              <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                Chapters & Illustrations Included
              </h3>
              <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 border-t border-b border-zinc-200/80 dark:border-zinc-800/80">
                {book.chapters.map((ch, idx) => (
                  <div
                    key={ch.id}
                    className="py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xs font-mono text-zinc-400 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {ch.title}
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {countWords(ch.content).toLocaleString()} words ·{' '}
                          {ch.illustration
                            ? `Illustration (${ch.illustration.placement})`
                            : 'No illustration'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onJumpToChapter(ch.id)}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      Edit Chapter
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right 5 cols: Book Cover Studio */}
          <div className="lg:col-span-5 space-y-5">
            <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
              Edition Cover
            </h3>

            <input
              ref={coverInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleCoverUpload}
              className="hidden"
            />

            {/* 3:4 Cover Frame */}
            <div className="relative aspect-[3/4] w-full max-w-[340px] mx-auto rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-900 shadow-sm">
              {book.metadata.coverImageUrl ? (
                <>
                  <img
                    src={book.metadata.coverImageUrl}
                    alt={`${book.metadata.title} cover`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {!book.metadata.coverImageUrl.startsWith('data:image/') && (
                    <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-center text-white">
                      <div className="font-display text-2xl leading-tight [text-wrap:balance]">
                        {book.metadata.title}
                      </div>
                      {book.metadata.subtitle && (
                        <div className="text-xs italic text-zinc-200 mt-1">
                          {book.metadata.subtitle}
                        </div>
                      )}
                      <div className="text-[11px] tracking-widest uppercase text-zinc-300 mt-4">
                        {book.metadata.author}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-zinc-300">
                  <BookOpen className="w-8 h-8 mb-3 opacity-60" />
                  <div className="font-display text-xl">
                    {book.metadata.title}
                  </div>
                  <div className="text-xs text-zinc-400 mt-2">
                    {book.metadata.author}
                  </div>
                </div>
              )}
            </div>

            <div className="max-w-[340px] mx-auto space-y-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white dark:bg-[#18181D] border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Cover</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMetadata({ coverImageUrl: STARTER_COVER_URL })
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white dark:bg-[#18181D] border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Starter Art</span>
                </button>
              </div>

              <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2">
                <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  <Palette className="w-3.5 h-3.5" />
                  <span>Generate Print-Ready Typographic Cover</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TYPOGRAPHIC_COVER_STYLES.map((style) => (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => handleGenerateTypographicCover(style.id)}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141417] text-xs text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors text-left"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-zinc-300 dark:border-zinc-700 shrink-0"
                        style={{ backgroundColor: style.bg }}
                      />
                      <span className="truncate">{style.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800/80 text-xs text-zinc-500 dark:text-zinc-400 space-y-1.5">
                <div className="flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>EPUB 3 + NCX, 6×9 Trade PDF, and Styled DOCX</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
