import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Link2,
  Maximize2,
  Replace,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CharacterImageAsset } from '../types/studio';
import { fileToNormalizedJpegDataUrl } from '../utils/manuscript';

const MAX_ADDITIONAL_IMAGES = 3;

interface CharacterVisualGalleryProps {
  characterName: string;
  portraitUrl?: string;
  galleryImages: CharacterImageAsset[];
  onUpdatePortrait: (url: string | undefined) => void;
  onUpdateGallery: (images: CharacterImageAsset[]) => void;
}

type UrlTarget =
  | { kind: 'portrait' }
  | { kind: 'additional-new' }
  | { kind: 'additional-replace'; id: string };

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function createImageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `cimg_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `cimg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const CharacterVisualGallery: React.FC<CharacterVisualGalleryProps> = ({
  characterName,
  portraitUrl,
  galleryImages,
  onUpdatePortrait,
  onUpdateGallery,
}) => {
  const safeGallery = galleryImages.slice(0, MAX_ADDITIONAL_IMAGES);
  const remainingSlots = MAX_ADDITIONAL_IMAGES - safeGallery.length;

  const portraitInputRef = useRef<HTMLInputElement | null>(null);
  const addGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const replaceGalleryInputRef = useRef<HTMLInputElement | null>(null);

  const [replacingGalleryId, setReplacingGalleryId] = useState<string | null>(
    null
  );
  const [urlTarget, setUrlTarget] = useState<UrlTarget | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [captionInput, setCaptionInput] = useState('');
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Build unified list for lightbox navigation (portrait first, then additional)
  const lightboxItems = [
    ...(portraitUrl
      ? [
          {
            id: 'portrait',
            imageUrl: portraitUrl,
            label: `${characterName || 'Character'} — Primary Portrait`,
          },
        ]
      : []),
    ...safeGallery.map((img, idx) => ({
      id: img.id,
      imageUrl: img.imageUrl,
      label: img.caption?.trim()
        ? `${characterName || 'Character'} — ${img.caption.trim()}`
        : `${characterName || 'Character'} — Reference ${idx + 1}`,
    })),
  ];

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight' && lightboxItems.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % lightboxItems.length
        );
      } else if (e.key === 'ArrowLeft' && lightboxItems.length > 1) {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + lightboxItems.length) % lightboxItems.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, lightboxItems.length]);

  const handlePortraitFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage(null);
    setBusyMessage('Optimizing portrait...');
    try {
      const dataUrl = await fileToNormalizedJpegDataUrl(file, 900, 1200, 0.85);
      onUpdatePortrait(dataUrl);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not load image.'
      );
    } finally {
      setBusyMessage(null);
    }
  };

  const handleAddGalleryFiles = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0 || remainingSlots <= 0) return;

    const toProcess = fileList.slice(0, remainingSlots);
    setErrorMessage(null);
    setBusyMessage(
      toProcess.length > 1
        ? `Optimizing ${toProcess.length} images...`
        : 'Optimizing image...'
    );

    try {
      const added: CharacterImageAsset[] = [];
      for (const file of toProcess) {
        const dataUrl = await fileToNormalizedJpegDataUrl(
          file,
          900,
          1200,
          0.85
        );
        added.push({
          id: createImageId(),
          imageUrl: dataUrl,
          caption: '',
        });
      }
      onUpdateGallery([...safeGallery, ...added].slice(0, MAX_ADDITIONAL_IMAGES));
      if (fileList.length > remainingSlots) {
        setErrorMessage(
          `Added ${toProcess.length} image${toProcess.length === 1 ? '' : 's'} (maximum of ${MAX_ADDITIONAL_IMAGES} additional images reached).`
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not load selected image.'
      );
    } finally {
      setBusyMessage(null);
    }
  };

  const handleReplaceGalleryFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = replacingGalleryId;
    setReplacingGalleryId(null);
    if (!file || !targetId) return;

    setErrorMessage(null);
    setBusyMessage('Optimizing image...');
    try {
      const dataUrl = await fileToNormalizedJpegDataUrl(file, 900, 1200, 0.85);
      onUpdateGallery(
        safeGallery.map((img) =>
          img.id === targetId ? { ...img, imageUrl: dataUrl } : img
        )
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not load image.'
      );
    } finally {
      setBusyMessage(null);
    }
  };

  const openUrlPrompt = (target: UrlTarget) => {
    setErrorMessage(null);
    setUrlTarget(target);
    setUrlInput('');
    setCaptionInput('');
  };

  const handleConfirmUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlTarget) return;
    const trimmed = urlInput.trim();
    if (!isSafeHttpUrl(trimmed)) {
      setErrorMessage('Please enter a valid http:// or https:// image URL.');
      return;
    }

    setErrorMessage(null);
    if (urlTarget.kind === 'portrait') {
      onUpdatePortrait(trimmed);
    } else if (urlTarget.kind === 'additional-new') {
      if (safeGallery.length >= MAX_ADDITIONAL_IMAGES) {
        setErrorMessage(
          `You can add up to ${MAX_ADDITIONAL_IMAGES} additional images.`
        );
        return;
      }
      onUpdateGallery([
        ...safeGallery,
        {
          id: createImageId(),
          imageUrl: trimmed,
          caption: captionInput.trim(),
        },
      ]);
    } else if (urlTarget.kind === 'additional-replace') {
      onUpdateGallery(
        safeGallery.map((img) =>
          img.id === urlTarget.id ? { ...img, imageUrl: trimmed } : img
        )
      );
    }
    setUrlTarget(null);
    setUrlInput('');
    setCaptionInput('');
  };

  const handlePromoteToPortrait = (item: CharacterImageAsset) => {
    const previousPortrait = portraitUrl;
    onUpdatePortrait(item.imageUrl);
    if (previousPortrait) {
      onUpdateGallery(
        safeGallery.map((img) =>
          img.id === item.id
            ? { ...img, imageUrl: previousPortrait, caption: img.caption || '' }
            : img
        )
      );
    } else {
      onUpdateGallery(safeGallery.filter((img) => img.id !== item.id));
    }
  };

  const handleRemoveGalleryImage = (id: string) => {
    onUpdateGallery(safeGallery.filter((img) => img.id !== id));
  };

  const handleCaptionChange = (id: string, caption: string) => {
    onUpdateGallery(
      safeGallery.map((img) => (img.id === id ? { ...img, caption } : img))
    );
  };

  const openLightboxById = (id: string) => {
    const idx = lightboxItems.findIndex((item) => item.id === id);
    if (idx !== -1) setLightboxIndex(idx);
  };

  const activeLightboxItem =
    lightboxIndex !== null ? lightboxItems[lightboxIndex] || null : null;

  return (
    <div className="space-y-4">
      {/* Hidden file inputs */}
      <input
        ref={portraitInputRef}
        type="file"
        accept="image/*"
        onChange={handlePortraitFileChange}
        className="hidden"
      />
      <input
        ref={addGalleryInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleAddGalleryFiles}
        className="hidden"
      />
      <input
        ref={replaceGalleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleReplaceGalleryFile}
        className="hidden"
      />

      {/* Section Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
            Visual References
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Primary portrait plus up to {MAX_ADDITIONAL_IMAGES} additional
            reference images ({safeGallery.length}/{MAX_ADDITIONAL_IMAGES} used).
          </p>
        </div>
        {busyMessage && (
          <span className="text-xs text-blue-600 dark:text-blue-400">
            {busyMessage}
          </span>
        )}
      </div>

      {/* Inline URL Paste Form */}
      {urlTarget && (
        <form
          onSubmit={handleConfirmUrl}
          className="p-3.5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
              {urlTarget.kind === 'portrait'
                ? 'Paste Primary Portrait URL'
                : urlTarget.kind === 'additional-new'
                ? 'Paste Additional Reference Image URL'
                : 'Replace Reference Image URL'}
            </span>
            <button
              type="button"
              onClick={() => {
                setUrlTarget(null);
                setErrorMessage(null);
              }}
              className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              aria-label="Cancel URL input"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              autoFocus
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/character-reference.jpg"
              className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
            />
            {urlTarget.kind === 'additional-new' && (
              <input
                type="text"
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
                placeholder="Optional note (e.g. attire)"
                className="sm:w-44 px-3 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
              />
            )}
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Save Image
            </button>
          </div>
        </form>
      )}

      {errorMessage && (
        <div className="px-3.5 py-2 rounded-lg text-xs bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-red-500 hover:text-red-700 dark:hover:text-red-200"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4-Slot Editorial Visual Grid: 1 Portrait + up to 3 Additional Images */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Slot 1: Primary Portrait */}
        <div className="space-y-1.5">
          <div className="group relative aspect-[3/4] rounded-xl overflow-hidden border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#141417]">
            {portraitUrl ? (
              <>
                <img
                  src={portraitUrl}
                  alt={`${characterName || 'Character'} portrait`}
                  onClick={() => openLightboxById('portrait')}
                  className="w-full h-full object-cover cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <button
                  type="button"
                  onClick={() => openLightboxById('portrait')}
                  title="Inspect full size"
                  className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/55 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-black/75"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/75 via-black/40 to-transparent opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => portraitInputRef.current?.click()}
                    title="Replace portrait from file"
                    className="p-1.5 rounded-md bg-white/90 text-zinc-900 hover:bg-white transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openUrlPrompt({ kind: 'portrait' })}
                    title="Replace portrait via URL"
                    className="p-1.5 rounded-md bg-white/90 text-zinc-900 hover:bg-white transition-colors"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdatePortrait(undefined)}
                    title="Remove portrait"
                    className="p-1.5 rounded-md bg-white/90 text-red-600 hover:bg-white transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center border border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl bg-zinc-50/60 dark:bg-zinc-900/40">
                <ImagePlus className="w-5 h-5 text-zinc-400 mb-2" />
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Portrait
                </span>
                <div className="mt-2.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => portraitInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Upload</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openUrlPrompt({ kind: 'portrait' })}
                    title="Paste image URL"
                    className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <Link2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 px-0.5 truncate">
            Primary Portrait
          </div>
        </div>

        {/* Slots 2–4: Existing Additional Reference Images */}
        {safeGallery.map((img, idx) => (
          <div key={img.id} className="space-y-1.5">
            <div className="group relative aspect-[3/4] rounded-xl overflow-hidden border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#141417]">
              <img
                src={img.imageUrl}
                alt={
                  img.caption?.trim() ||
                  `${characterName || 'Character'} reference ${idx + 1}`
                }
                onClick={() => openLightboxById(img.id)}
                className="w-full h-full object-cover cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <button
                type="button"
                onClick={() => openLightboxById(img.id)}
                title="Inspect full size"
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/55 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-black/75"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/75 via-black/40 to-transparent opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handlePromoteToPortrait(img)}
                  title="Set as Primary Portrait"
                  className="p-1.5 rounded-md bg-white/90 text-zinc-900 hover:bg-white transition-colors"
                >
                  <Star className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReplacingGalleryId(img.id);
                    replaceGalleryInputRef.current?.click();
                  }}
                  title="Replace image from file"
                  className="p-1.5 rounded-md bg-white/90 text-zinc-900 hover:bg-white transition-colors"
                >
                  <Replace className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openUrlPrompt({ kind: 'additional-replace', id: img.id })
                  }
                  title="Replace image via URL"
                  className="p-1.5 rounded-md bg-white/90 text-zinc-900 hover:bg-white transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveGalleryImage(img.id)}
                  title="Remove image"
                  className="p-1.5 rounded-md bg-white/90 text-red-600 hover:bg-white transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <input
              type="text"
              value={img.caption || ''}
              onChange={(e) => handleCaptionChange(img.id, e.target.value)}
              placeholder={`Reference ${idx + 1} note...`}
              className="w-full px-1 py-0.5 text-[11px] bg-transparent border-b border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 text-zinc-600 dark:text-zinc-400 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none truncate"
            />
          </div>
        ))}

        {/* Add Additional Image Slot (shown while < 3 additional images) */}
        {remainingSlots > 0 && (
          <div className="space-y-1.5">
            <div className="aspect-[3/4] rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-900/30 flex flex-col items-center justify-center p-3 text-center">
              <ImagePlus className="w-5 h-5 text-zinc-400 mb-2" />
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Add Image
              </span>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5 tabular-nums">
                {remainingSlots} {remainingSlots === 1 ? 'slot' : 'slots'} left
              </span>
              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => addGalleryInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3 h-3" />
                  <span>Upload</span>
                </button>
                <button
                  type="button"
                  onClick={() => openUrlPrompt({ kind: 'additional-new' })}
                  title="Paste image URL"
                  className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Link2 className="w-3 h-3" />
                </button>
              </div>
            </div>
            <div className="text-[11px] text-zinc-400 dark:text-zinc-500 px-0.5 truncate">
              Additional ({safeGallery.length}/{MAX_ADDITIONAL_IMAGES})
            </div>
          </div>
        )}
      </div>

      {/* Full-Size Lightbox Viewer */}
      {activeLightboxItem && (
        <div
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-full flex flex-col items-center gap-3"
          >
            <div className="relative flex items-center justify-center">
              {lightboxItems.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null
                        ? null
                        : (prev - 1 + lightboxItems.length) %
                          lightboxItems.length
                    )
                  }
                  aria-label="Previous image"
                  className="absolute -left-2 sm:-left-12 p-2 rounded-full bg-black/60 text-white hover:bg-black/85 transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <img
                src={activeLightboxItem.imageUrl}
                alt={activeLightboxItem.label}
                className="max-h-[80vh] max-w-[88vw] rounded-xl object-contain shadow-2xl border border-white/10"
              />

              {lightboxItems.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null ? null : (prev + 1) % lightboxItems.length
                    )
                  }
                  aria-label="Next image"
                  className="absolute -right-2 sm:-right-12 p-2 rounded-full bg-black/60 text-white hover:bg-black/85 transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close image preview"
                className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/85 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-zinc-200 text-center">
              {activeLightboxItem.label}
              {lightboxItems.length > 1 && lightboxIndex !== null
                ? ` (${lightboxIndex + 1} of ${lightboxItems.length})`
                : ''}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
