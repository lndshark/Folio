import type {
  BookProject,
  CharacterProfile,
  SeriesContextPayload,
} from '../types/studio';

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function totalBookWords(book: BookProject): number {
  return book.chapters.reduce((sum, ch) => sum + countWords(ch.content), 0);
}

export function estimateReadingMinutes(wordCount: number): number {
  if (wordCount === 0) return 0;
  return Math.max(1, Math.round(wordCount / 240));
}

export function formatWordCount(count: number): string {
  return `${count.toLocaleString()} ${count === 1 ? 'word' : 'words'}`;
}

/**
 * Normalizes any uploaded browser image (PNG, WebP, JPEG, GIF) into a crisp
 * JPEG data URL so EPUB, PDF (pdfkit), and DOCX (docx) all embed it reliably.
 */
export function fileToNormalizedJpegDataUrl(
  file: File,
  maxWidth = 1400,
  maxHeight = 1800,
  quality = 0.88
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export interface TypographicCoverStyle {
  id: string;
  name: string;
  bg: string;
  fg: string;
  muted: string;
  accent: string;
}

export const TYPOGRAPHIC_COVER_STYLES: TypographicCoverStyle[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Cloth',
    bg: '#141417',
    fg: '#F4F4F5',
    muted: '#A1A1AA',
    accent: '#3B82F6',
  },
  {
    id: 'alabaster',
    name: 'Archival Linen',
    bg: '#F7F5F0',
    fg: '#18181B',
    muted: '#52525B',
    accent: '#1D4ED8',
  },
  {
    id: 'cobalt',
    name: 'Press Indigo',
    bg: '#172554',
    fg: '#F8FAFC',
    muted: '#BFDBFE',
    accent: '#93C5FD',
  },
  {
    id: 'slate',
    name: 'North Sea Slate',
    bg: '#27323F',
    fg: '#F4F4F5',
    muted: '#CBD5E1',
    accent: '#E2E8F0',
  },
];

/**
 * Generates a print-ready 900x1200 typographic literary cover as a JPEG data URL
 * so writers can create a clean cover immediately without leaving the studio.
 */
export function renderTypographicCoverDataUrl(params: {
  title: string;
  subtitle: string;
  author: string;
  publisher: string;
  style: TypographicCoverStyle;
}): string {
  const { title, subtitle, author, publisher, style } = params;
  const width = 900;
  const height = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background
  ctx.fillStyle = style.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural frame
  ctx.strokeStyle = style.muted;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, width - 112, height - 112);
  ctx.globalAlpha = 1;

  // Fine accent rule near top
  ctx.fillStyle = style.accent;
  ctx.fillRect(width / 2 - 28, 138, 56, 3);

  // Author at top
  ctx.fillStyle = style.muted;
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((author || 'Author Name').toUpperCase(), width / 2, 198);

  // Wrapped Book Title
  ctx.fillStyle = style.fg;
  ctx.font = '500 72px "Fraunces", Georgia, serif';
  const words = (title || 'Untitled Manuscript').split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';
  const maxTextWidth = width - 190;

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxTextWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);

  const lineHeight = 86;
  const startY = 470 - ((lines.length - 1) * lineHeight) / 2;
  lines.slice(0, 4).forEach((line, idx) => {
    ctx.fillText(line, width / 2, startY + idx * lineHeight);
  });

  // Subtitle
  if (subtitle.trim()) {
    ctx.fillStyle = style.muted;
    ctx.font = 'italic 400 28px "Fraunces", Georgia, serif';
    ctx.fillText(
      subtitle.slice(0, 56),
      width / 2,
      startY + lines.slice(0, 4).length * lineHeight + 36
    );
  }

  // Geometric editorial colophon mark
  ctx.strokeStyle = style.fg;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(width / 2, 860, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(width / 2 - 70, 860);
  ctx.lineTo(width / 2 + 70, 860);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Publisher footer
  if (publisher.trim()) {
    ctx.fillStyle = style.muted;
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(publisher.toUpperCase(), width / 2, height - 110);
  }

  return canvas.toDataURL('image/jpeg', 0.92);
}

/**
 * Strips base64 portrait/gallery image data from a CharacterProfile before
 * sending it to text-only AI endpoints so payloads stay tiny and never trip
 * reverse-proxy body size limits.
 */
export function stripCharacterImages(char: CharacterProfile): CharacterProfile {
  return {
    ...char,
    portraitUrl: undefined,
    galleryImages: undefined,
  };
}

/**
 * Strips cover art, illustrations, and character images from a BookProject
 * before sending story context to AI endpoints.
 */
export function stripBookImagesForAI(book: BookProject): BookProject {
  return {
    ...book,
    metadata: {
      ...book.metadata,
      coverImageUrl: '',
    },
    chapters: book.chapters.map((ch) => ({
      ...ch,
      illustration: undefined,
    })),
    characters: book.characters.map(stripCharacterImages),
  };
}

/**
 * Strips portrait/gallery images from shared characters inside a SeriesContextPayload.
 */
export function stripSeriesImagesForAI(
  seriesContext: SeriesContextPayload | null | undefined
): SeriesContextPayload | null {
  if (!seriesContext) return null;
  return {
    ...seriesContext,
    series: {
      ...seriesContext.series,
      sharedCharacters:
        seriesContext.series.sharedCharacters.map(stripCharacterImages),
    },
  };
}

