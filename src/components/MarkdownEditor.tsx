import React, { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Bold,
  Columns2,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  PenLine,
  Quote,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Chapter, ChapterStatus } from '../types/studio';
import {
  countWords,
  estimateReadingMinutes,
  fileToNormalizedJpegDataUrl,
} from '../utils/manuscript';

type EditorMode = 'write' | 'split' | 'preview';

interface MarkdownEditorProps {
  chapter: Chapter;
  chapterIndex: number;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onUpdateChapter: (patch: Partial<Chapter>) => void;
  onRestoreAlternate: (altId: string) => void;
  onDeleteAlternate: (altId: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
}

const STATUS_OPTIONS: ChapterStatus[] = ['Draft', 'Revised', 'Final'];

export const MarkdownEditor: React.FC<MarkdownEditorProps> = ({
  chapter,
  chapterIndex,
  focusMode,
  onToggleFocusMode,
  onUpdateChapter,
  onRestoreAlternate,
  onDeleteAlternate,
  textareaRef,
}) => {
  const [mode, setMode] = useState<EditorMode>('write');
  const [showIllusEditor, setShowIllusEditor] = useState(false);
  const [showAlternates, setShowAlternates] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const words = countWords(chapter.content);
  const readMins = estimateReadingMinutes(words);

  const applyWrap = (prefix: string, suffix = prefix, placeholder = 'text') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = chapter.content.slice(start, end) || placeholder;
    const nextContent =
      chapter.content.slice(0, start) +
      prefix +
      selected +
      suffix +
      chapter.content.slice(end);
    onUpdateChapter({ content: nextContent });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(
        start + prefix.length,
        start + prefix.length + selected.length
      );
    });
  };

  const insertBlock = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const pos = el.selectionEnd;
    const before = chapter.content.slice(0, pos);
    const after = chapter.content.slice(pos);
    const spacer = before.endsWith('\n\n') || before.length === 0 ? '' : '\n\n';
    const nextContent = `${before}${spacer}${snippet}\n\n${after}`;
    onUpdateChapter({ content: nextContent });
    requestAnimationFrame(() => {
      el.focus();
      const cursor = before.length + spacer.length + snippet.length + 2;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleIllustrationUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await fileToNormalizedJpegDataUrl(file, 1400, 1000, 0.88);
      onUpdateChapter({
        illustration: {
          id: chapter.illustration?.id || `illus-${Date.now()}`,
          imageUrl: dataUrl,
          caption:
            chapter.illustration?.caption ||
            `Plate ${chapterIndex + 1} — ${chapter.title}`,
          placement: chapter.illustration?.placement || 'before',
        },
      });
      setShowIllusEditor(true);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to process image.'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="flex-1 min-w-0 h-full flex flex-col bg-[#FAFAFA] dark:bg-[#0E0E10]">
      {/* Compact Formatting & View Toolbar */}
      <div className="px-6 py-2.5 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-4 bg-white/70 dark:bg-[#121215]/80 backdrop-blur-xs">
        <div className="flex items-center gap-1 overflow-x-auto">
          {mode !== 'preview' && (
            <>
              <button
                type="button"
                onClick={() => applyWrap('**', '**', 'emphasis')}
                title="Bold"
                className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Bold className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => applyWrap('*', '*', 'italic')}
                title="Italic"
                className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Italic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => insertBlock('## Section Heading')}
                title="Subheading"
                className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Heading2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => insertBlock('> Epigraph or quotation')}
                title="Blockquote"
                className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Quote className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => insertBlock('***')}
                title="Scene Break"
                className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-px h-4 bg-zinc-200 dark:bg-zinc-800 mx-1.5" />
            </>
          )}

          <button
            type="button"
            onClick={() => setShowIllusEditor((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showIllusEditor || chapter.illustration
                ? 'text-blue-700 dark:text-blue-400 bg-blue-600/8'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>
              {chapter.illustration ? 'Plate Attached' : 'Add Illustration'}
            </span>
          </button>

          {chapter.alternates.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAlternates((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showAlternates
                  ? 'text-blue-700 dark:text-blue-400 bg-blue-600/8'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                Alternates ({chapter.alternates.length})
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Segmented Write / Split / Preview control */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800/90">
            {(
              [
                { id: 'write', label: 'Write', icon: <PenLine className="w-3.5 h-3.5" /> },
                { id: 'split', label: 'Split', icon: <Columns2 className="w-3.5 h-3.5" /> },
                { id: 'preview', label: 'Preview', icon: <Eye className="w-3.5 h-3.5" /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === tab.id
                    ? 'bg-white dark:bg-[#1E1E24] text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleFocusMode}
            title={focusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            {focusMode ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Chapter Illustration Drawer */}
      {showIllusEditor && (
        <div className="px-6 py-4 bg-white dark:bg-[#141417] border-b border-zinc-200/80 dark:border-zinc-800/80">
          <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-start gap-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleIllustrationUpload}
              className="hidden"
            />
            {chapter.illustration ? (
              <div className="w-52 shrink-0 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 aspect-video">
                <img
                  src={chapter.illustration.imageUrl}
                  alt={chapter.illustration.caption || chapter.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-52 shrink-0 aspect-video rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 flex flex-col items-center justify-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:border-zinc-400 transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Chapter Plate</span>
              </button>
            )}

            <div className="flex-1 min-w-0 space-y-3 w-full">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Chapter Illustration (included in EPUB, PDF & DOCX)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1 text-xs font-medium rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                  >
                    {chapter.illustration ? 'Replace Image' : 'Choose Image'}
                  </button>
                  {chapter.illustration && (
                    <button
                      type="button"
                      onClick={() => onUpdateChapter({ illustration: undefined })}
                      className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                      title="Remove illustration"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {chapter.illustration && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={chapter.illustration.caption}
                    onChange={(e) =>
                      onUpdateChapter({
                        illustration: {
                          ...chapter.illustration!,
                          caption: e.target.value,
                        },
                      })
                    }
                    placeholder="Illustration caption..."
                    className="sm:col-span-2 px-3 py-1.5 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                  <select
                    value={chapter.illustration.placement}
                    onChange={(e) =>
                      onUpdateChapter({
                        illustration: {
                          ...chapter.illustration!,
                          placement: e.target.value as 'before' | 'after',
                        },
                      })
                    }
                    className="px-3 py-1.5 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  >
                    <option value="before">Before chapter text</option>
                    <option value="after">After chapter text</option>
                  </select>
                </div>
              )}

              {uploadError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {uploadError}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Saved Alternate Scenes Drawer */}
      {showAlternates && chapter.alternates.length > 0 && (
        <div className="px-6 py-4 bg-white dark:bg-[#141417] border-b border-zinc-200/80 dark:border-zinc-800/80">
          <div className="max-w-3xl mx-auto space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Saved Alternative Drafts
              </span>
              <button
                type="button"
                onClick={() => setShowAlternates(false)}
                className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                Close
              </button>
            </div>
            <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {chapter.alternates.map((alt) => (
                <div
                  key={alt.id}
                  className="py-2.5 flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {alt.label}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {alt.angle} · {countWords(alt.content).toLocaleString()} words · {alt.model}
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 line-clamp-2">
                      {alt.content}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestoreAlternate(alt.id)}
                      className="px-3 py-1.5 text-xs font-medium rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                    >
                      Swap into Draft
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAlternate(alt.id)}
                      className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                      title="Delete alternate"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Writing / Split / Preview Canvas */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {mode !== 'preview' && (
          <div
            className={`h-full overflow-y-auto ${
              mode === 'split'
                ? 'w-1/2 border-r border-zinc-200/80 dark:border-zinc-800/80'
                : 'w-full'
            }`}
          >
            <div className="max-w-[740px] mx-auto px-8 sm:px-12 py-10">
              {/* Chapter Header Metadata */}
              <div className="flex items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400 mb-3">
                <div className="flex items-center gap-2 tabular-nums">
                  <span>Chapter {chapterIndex + 1}</span>
                  <span aria-hidden="true">·</span>
                  <span>{words.toLocaleString()} words</span>
                  <span aria-hidden="true">·</span>
                  <span>{readMins} min read</span>
                </div>
                <select
                  value={chapter.status}
                  onChange={(e) =>
                    onUpdateChapter({
                      status: e.target.value as ChapterStatus,
                    })
                  }
                  aria-label="Chapter status"
                  className="bg-transparent text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 focus:outline-none cursor-pointer"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option
                      key={st}
                      value={st}
                      className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                    >
                      Status: {st}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                value={chapter.title}
                onChange={(e) => onUpdateChapter({ title: e.target.value })}
                placeholder="Chapter Title"
                className="w-full bg-transparent font-display text-3xl sm:text-[34px] font-medium tracking-tight text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-300 dark:placeholder:text-zinc-700 focus:outline-none"
              />

              <input
                type="text"
                value={chapter.subtitle || ''}
                onChange={(e) => onUpdateChapter({ subtitle: e.target.value })}
                placeholder="Optional chapter epigraph or subtitle..."
                className="w-full mt-2 bg-transparent text-sm italic text-zinc-500 dark:text-zinc-400 placeholder:text-zinc-400/70 dark:placeholder:text-zinc-600 focus:outline-none"
              />

              <div className="mt-5 mb-7 pb-5 border-b border-zinc-200/70 dark:border-zinc-800/70">
                <input
                  type="text"
                  value={chapter.summary}
                  onChange={(e) => onUpdateChapter({ summary: e.target.value })}
                  placeholder="One-line scene beat summary for AI continuity..."
                  className="w-full bg-transparent text-xs text-zinc-500 dark:text-zinc-400 placeholder:text-zinc-400/70 dark:placeholder:text-zinc-600 focus:outline-none"
                />
              </div>

              <textarea
                ref={textareaRef}
                value={chapter.content}
                onChange={(e) => onUpdateChapter({ content: e.target.value })}
                placeholder="Begin writing in Markdown..."
                spellCheck
                className="w-full min-h-[62vh] bg-transparent resize-none text-[16px] leading-[1.85] text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none"
              />
            </div>
          </div>
        )}

        {mode !== 'write' && (
          <div
            className={`h-full overflow-y-auto bg-white dark:bg-[#111114] ${
              mode === 'split' ? 'w-1/2' : 'w-full'
            }`}
          >
            <article className="max-w-[680px] mx-auto px-8 sm:px-14 py-12">
              <header className="text-center mb-10">
                <div className="text-xs tracking-widest uppercase text-zinc-400 dark:text-zinc-500 mb-2">
                  Chapter {chapterIndex + 1}
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100 [text-wrap:balance]">
                  {chapter.title || 'Untitled Chapter'}
                </h1>
                {chapter.subtitle && (
                  <p className="mt-2.5 text-sm italic text-zinc-500 dark:text-zinc-400 font-serif-prose">
                    {chapter.subtitle}
                  </p>
                )}
              </header>

              {chapter.illustration &&
                chapter.illustration.placement !== 'after' && (
                  <figure className="my-8">
                    <div className="rounded-lg overflow-hidden border border-zinc-200/80 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
                      <img
                        src={chapter.illustration.imageUrl}
                        alt={chapter.illustration.caption || chapter.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-auto object-cover"
                      />
                    </div>
                    {chapter.illustration.caption && (
                      <figcaption className="mt-2.5 text-center text-xs italic text-zinc-500 dark:text-zinc-400">
                        {chapter.illustration.caption}
                      </figcaption>
                    )}
                  </figure>
                )}

              <div className="manuscript-prose font-serif-prose text-[17px] text-zinc-800 dark:text-zinc-200">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {chapter.content || '*This chapter is currently blank.*'}
                </ReactMarkdown>
              </div>

              {chapter.illustration &&
                chapter.illustration.placement === 'after' && (
                  <figure className="mt-10">
                    <div className="rounded-lg overflow-hidden border border-zinc-200/80 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
                      <img
                        src={chapter.illustration.imageUrl}
                        alt={chapter.illustration.caption || chapter.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-auto object-cover"
                      />
                    </div>
                    {chapter.illustration.caption && (
                      <figcaption className="mt-2.5 text-center text-xs italic text-zinc-500 dark:text-zinc-400">
                        {chapter.illustration.caption}
                      </figcaption>
                    )}
                  </figure>
                )}
            </article>
          </div>
        )}
      </div>
    </div>
  );
};
