import React, { useEffect, useState } from 'react';
import type { BookProject } from '../types/studio';

interface BookCoverArtProps {
  book: BookProject;
  seriesTitle?: string;
  compact?: boolean;
  className?: string;
}

interface ClothPalette {
  bg: string;
  border: string;
  titleText: string;
  subText: string;
  accentLine: string;
  isLight: boolean;
}

const CLOTH_PALETTES: ClothPalette[] = [
  {
    bg: '#1C222B',
    border: 'rgba(255, 255, 255, 0.14)',
    titleText: '#F4F4F5',
    subText: '#A1A1AA',
    accentLine: 'rgba(255, 255, 255, 0.28)',
    isLight: false,
  },
  {
    bg: '#23201E',
    border: 'rgba(244, 239, 230, 0.16)',
    titleText: '#F5F2EB',
    subText: '#B5ACA0',
    accentLine: 'rgba(245, 242, 235, 0.28)',
    isLight: false,
  },
  {
    bg: '#192438',
    border: 'rgba(219, 234, 254, 0.16)',
    titleText: '#F1F5F9',
    subText: '#94A3B8',
    accentLine: 'rgba(147, 197, 253, 0.35)',
    isLight: false,
  },
  {
    bg: '#1C2621',
    border: 'rgba(220, 235, 226, 0.16)',
    titleText: '#F0F5F2',
    subText: '#9FB3A7',
    accentLine: 'rgba(220, 235, 226, 0.3)',
    isLight: false,
  },
  {
    bg: '#EFECE6',
    border: 'rgba(24, 24, 27, 0.14)',
    titleText: '#18181B',
    subText: '#52525B',
    accentLine: 'rgba(24, 24, 27, 0.25)',
    isLight: true,
  },
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export const BookCoverArt: React.FC<BookCoverArtProps> = ({
  book,
  seriesTitle,
  compact = false,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const coverUrl = book.metadata.coverImageUrl?.trim() || '';

  useEffect(() => {
    setImgError(false);
  }, [coverUrl]);

  const showImage = Boolean(coverUrl) && !imgError;
  const palette =
    CLOTH_PALETTES[
      hashString(book.id || book.metadata.title) % CLOTH_PALETTES.length
    ];

  const volumeLabel =
    seriesTitle && book.seriesOrder
      ? `Book ${book.seriesOrder}`
      : seriesTitle
        ? 'Series'
        : book.metadata.genre || 'Manuscript';

  if (showImage) {
    return (
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden rounded-md bg-zinc-200 dark:bg-zinc-800 shadow-sm ring-1 ring-black/8 dark:ring-white/10 ${className}`}
      >
        <img
          src={coverUrl}
          alt={book.metadata.title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
        {/* Subtle left book-spine crease */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-3.5 bg-gradient-to-r from-black/28 via-black/8 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 w-px bg-white/18"
        />
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: palette.bg }}
      className={`relative aspect-[3/4] w-full overflow-hidden rounded-md shadow-sm ring-1 ring-black/10 dark:ring-white/10 select-none ${className}`}
    >
      {/* Subtle left spine crease */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-3.5"
        style={{
          background: palette.isLight
            ? 'linear-gradient(to right, rgba(24,24,27,0.14), rgba(24,24,27,0.03), transparent)'
            : 'linear-gradient(to right, rgba(0,0,0,0.42), rgba(0,0,0,0.12), transparent)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3 w-px"
        style={{
          backgroundColor: palette.isLight
            ? 'rgba(255,255,255,0.65)'
            : 'rgba(255,255,255,0.09)',
        }}
      />

      {/* Recessed editorial frame */}
      <div
        className={`absolute flex flex-col justify-between text-center ${
          compact ? 'inset-2 p-2' : 'inset-3.5 p-4'
        }`}
        style={{ border: `1px solid ${palette.border}` }}
      >
        {/* Top series / volume colophon */}
        <div
          className={`uppercase tracking-[0.16em] truncate ${
            compact ? 'text-[7px]' : 'text-[10px]'
          }`}
          style={{ color: palette.subText }}
        >
          {seriesTitle ? `${seriesTitle} · ${volumeLabel}` : volumeLabel}
        </div>

        {/* Center title & geometric mark */}
        <div className={compact ? 'my-auto space-y-1.5' : 'my-auto space-y-3'}>
          <div
            className="mx-auto"
            style={{
              width: compact ? 14 : 26,
              height: 1,
              backgroundColor: palette.accentLine,
            }}
          />
          <div
            className={`font-display font-medium leading-tight line-clamp-4 ${
              compact ? 'text-[11px]' : 'text-xl sm:text-[22px]'
            }`}
            style={{ color: palette.titleText }}
          >
            {book.metadata.title || 'Untitled Manuscript'}
          </div>
          {!compact && book.metadata.subtitle && (
            <div
              className="text-[11px] leading-snug line-clamp-2 opacity-85"
              style={{ color: palette.subText }}
            >
              {book.metadata.subtitle}
            </div>
          )}
          <div
            className="mx-auto"
            style={{
              width: compact ? 14 : 26,
              height: 1,
              backgroundColor: palette.accentLine,
            }}
          />
        </div>

        {/* Bottom author name */}
        <div
          className={`truncate ${
            compact
              ? 'text-[7px] tracking-wide'
              : 'text-[11px] uppercase tracking-[0.14em]'
          }`}
          style={{ color: palette.subText }}
        >
          {book.metadata.author || 'Draft Manuscript'}
        </div>
      </div>
    </div>
  );
};
