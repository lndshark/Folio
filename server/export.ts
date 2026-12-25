import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import PDFDocument from 'pdfkit';
import {
  AlignmentType,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from 'docx';
import type { BookProject, ExportOptions } from '../src/types/studio';

interface ResolvedImage {
  buffer: Buffer;
  ext: 'jpg' | 'png';
  mime: 'image/jpeg' | 'image/png';
}

interface InlineRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

type MarkdownBlock =
  | { type: 'h1' | 'h2' | 'h3'; text: string }
  | { type: 'hr' }
  | { type: 'blockquote'; runs: InlineRun[] }
  | { type: 'list'; ordered: boolean; items: InlineRun[][] }
  | { type: 'paragraph'; runs: InlineRun[] };

export function sanitizeFilename(name: string): string {
  const safe = name
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase();
  return safe || 'manuscript';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveImageBuffer(imageUrl?: string): ResolvedImage | null {
  if (!imageUrl || typeof imageUrl !== 'string') return null;

  // 1. Handle base64 data URLs (PNG / JPEG)
  const dataMatch = imageUrl.match(
    /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/
  );
  if (dataMatch) {
    const subtype = dataMatch[1].toLowerCase();
    const buffer = Buffer.from(dataMatch[2], 'base64');
    if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) return null;
    const isPng = subtype === 'png';
    return {
      buffer,
      ext: isPng ? 'png' : 'jpg',
      mime: isPng ? 'image/png' : 'image/jpeg',
    };
  }

  // 2. Handle bundled artwork paths strictly confined to src/assets/images or dist/src/assets/images
  if (imageUrl.startsWith('/src/assets/images/')) {
    const filename = imageUrl.slice('/src/assets/images/'.length);
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return null;

    const candidateDirs = [
      path.resolve(process.cwd(), 'src/assets/images'),
      path.resolve(process.cwd(), 'dist/src/assets/images'),
    ];

    for (const baseDir of candidateDirs) {
      const resolved = path.resolve(baseDir, filename);
      if (!resolved.startsWith(baseDir + path.sep)) continue;
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        const buffer = fs.readFileSync(resolved);
        const isPng = filename.toLowerCase().endsWith('.png');
        return {
          buffer,
          ext: isPng ? 'png' : 'jpg',
          mime: isPng ? 'image/png' : 'image/jpeg',
        };
      }
    }
  }

  return null;
}

function parseInlineMarkdown(text: string): InlineRun[] {
  const runs: InlineRun[] = [];
  const tokenRegex = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('***') && token.endsWith('***')) {
      runs.push({ text: token.slice(3, -3), bold: true, italic: true });
    } else if (token.startsWith('**') && token.endsWith('**')) {
      runs.push({ text: token.slice(2, -2), bold: true });
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      runs.push({ text: token.slice(1, -1), italic: true });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    runs.push({ text: text.slice(lastIndex) });
  }

  return runs.length > 0 ? runs : [{ text }];
}

function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let paraBuffer: string[] = [];

  const flushParagraph = () => {
    if (paraBuffer.length > 0) {
      const joined = paraBuffer.join(' ').trim();
      if (joined) {
        blocks.push({ type: 'paragraph', runs: parseInlineMarkdown(joined) });
      }
      paraBuffer = [];
    }
  };

  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      flushParagraph();
      i++;
      continue;
    }

    if (/^(\*\*\*+|---+|___+)$/.test(trimmed)) {
      flushParagraph();
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      flushParagraph();
      blocks.push({ type: 'h3', text: trimmed.slice(4).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      flushParagraph();
      blocks.push({ type: 'h2', text: trimmed.slice(3).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      flushParagraph();
      blocks.push({ type: 'h1', text: trimmed.slice(2).trim() });
      i++;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      flushParagraph();
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2).trim());
        i++;
      }
      blocks.push({
        type: 'blockquote',
        runs: parseInlineMarkdown(quoteLines.join(' ')),
      });
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      flushParagraph();
      const items: InlineRun[][] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(
          parseInlineMarkdown(lines[i].trim().replace(/^[-*+]\s+/, ''))
        );
        i++;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      flushParagraph();
      const items: InlineRun[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(
          parseInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, ''))
        );
        i++;
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }

    paraBuffer.push(trimmed);
    i++;
  }

  flushParagraph();
  return blocks;
}

function runsToXhtml(runs: InlineRun[]): string {
  return runs
    .map((r) => {
      const escaped = escapeXml(r.text);
      if (r.bold && r.italic) return `<strong><em>${escaped}</em></strong>`;
      if (r.bold) return `<strong>${escaped}</strong>`;
      if (r.italic) return `<em>${escaped}</em>`;
      return escaped;
    })
    .join('');
}

function blocksToXhtml(blocks: MarkdownBlock[]): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case 'h1':
          return `<h2>${escapeXml(block.text)}</h2>`;
        case 'h2':
          return `<h3>${escapeXml(block.text)}</h3>`;
        case 'h3':
          return `<h4>${escapeXml(block.text)}</h4>`;
        case 'hr':
          return `<p class="scene-break">&#8727;&nbsp;&nbsp;&#8727;&nbsp;&nbsp;&#8727;</p>`;
        case 'blockquote':
          return `<blockquote><p>${runsToXhtml(block.runs)}</p></blockquote>`;
        case 'list': {
          const tag = block.ordered ? 'ol' : 'ul';
          const lis = block.items
            .map((item) => `<li>${runsToXhtml(item)}</li>`)
            .join('');
          return `<${tag}>${lis}</${tag}>`;
        }
        case 'paragraph':
          return `<p>${runsToXhtml(block.runs)}</p>`;
      }
    })
    .join('\n');
}

export async function buildEpub(
  book: BookProject,
  options: ExportOptions
): Promise<Buffer> {
  const zip = new JSZip();
  const bookUuid = `urn:uuid:folio-${book.id.replace(/[^a-zA-Z0-9-]/g, '')}`;
  const fontPx =
    options.fontSize === 'large'
      ? '1.12em'
      : options.fontSize === 'compact'
        ? '0.94em'
        : '1.02em';

  // EPUB spec requires uncompressed mimetype as first entry
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  zip.file(
    'OEBPS/styles.css',
    `body {
  font-family: Georgia, "Times New Roman", serif;
  font-size: ${fontPx};
  line-height: 1.72;
  color: #18181b;
  margin: 0 auto;
  padding: 1.2em;
}
h1, h2, h3, h4 {
  font-weight: normal;
  line-height: 1.25;
  page-break-after: avoid;
}
.chapter-kicker {
  font-size: 0.78em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #71717a;
  margin-bottom: 0.4em;
}
.chapter-title {
  font-size: 1.85em;
  margin-top: 0;
  margin-bottom: 0.35em;
}
.chapter-subtitle {
  font-style: italic;
  color: #52525b;
  margin-top: 0;
  margin-bottom: 1.8em;
}
p {
  margin: 0 0 0.9em 0;
  text-indent: 1.3em;
}
h1 + p, h2 + p, h3 + p, .chapter-header + p, figure + p, .scene-break + p {
  text-indent: 0;
}
blockquote {
  margin: 1.4em 1.5em;
  font-style: italic;
  color: #3f3f46;
}
blockquote p {
  text-indent: 0;
}
.scene-break {
  text-align: center;
  text-indent: 0;
  margin: 1.8em 0;
  color: #71717a;
  letter-spacing: 0.3em;
}
.title-page {
  text-align: center;
  margin-top: 22%;
}
.title-page h1 {
  font-size: 2.2em;
  margin-bottom: 0.3em;
}
.title-page .subtitle {
  font-style: italic;
  font-size: 1.15em;
  color: #52525b;
  margin-bottom: 2.2em;
  text-indent: 0;
}
.title-page .author {
  font-size: 1.1em;
  margin-bottom: 4em;
  text-indent: 0;
}
.title-page .imprint {
  font-size: 0.85em;
  color: #71717a;
  text-indent: 0;
}
.dedication {
  text-align: center;
  font-style: italic;
  margin-top: 32%;
  text-indent: 0;
}
figure.illustration {
  margin: 1.6em 0;
  text-align: center;
  page-break-inside: avoid;
}
figure.illustration img {
  max-width: 100%;
  height: auto;
}
figure.illustration figcaption {
  font-size: 0.84em;
  font-style: italic;
  color: #52525b;
  margin-top: 0.5em;
}
.cover-wrap {
  text-align: center;
  margin: 0;
  padding: 0;
}
.cover-wrap img {
  max-width: 100%;
  max-height: 98vh;
}
`
  );

  const manifestItems: string[] = [
    `<item id="styles" href="styles.css" media-type="text/css"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
  ];
  const spineItems: string[] = [];
  const navLinks: Array<{ href: string; label: string }> = [];

  const coverImg = options.includeCover
    ? resolveImageBuffer(book.metadata.coverImageUrl)
    : null;

  if (coverImg) {
    const coverFile = `images/cover.${coverImg.ext}`;
    zip.file(`OEBPS/${coverFile}`, coverImg.buffer);
    manifestItems.push(
      `<item id="cover-image" href="${coverFile}" media-type="${coverImg.mime}" properties="cover-image"/>`
    );
    zip.file(
      'OEBPS/cover.xhtml',
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en">
<head><title>Cover</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body class="cover-wrap"><img src="${coverFile}" alt="${escapeXml(book.metadata.title)} cover"/></body>
</html>`
    );
    manifestItems.push(
      `<item id="cover-page" href="cover.xhtml" media-type="application/xhtml+xml"/>`
    );
    spineItems.push(`<itemref idref="cover-page"/>`);
  }

  if (options.includeTitlePage) {
    zip.file(
      'OEBPS/title.xhtml',
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en">
<head><title>${escapeXml(book.metadata.title)}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <div class="title-page">
    <h1>${escapeXml(book.metadata.title)}</h1>
    ${book.metadata.subtitle ? `<p class="subtitle">${escapeXml(book.metadata.subtitle)}</p>` : ''}
    <p class="author">${escapeXml(book.metadata.author)}</p>
    <p class="imprint">${escapeXml(book.metadata.publisher || 'Independent Edition')}${book.metadata.year ? ` &middot; ${escapeXml(book.metadata.year)}` : ''}</p>
  </div>
</body>
</html>`
    );
    manifestItems.push(
      `<item id="title-page" href="title.xhtml" media-type="application/xhtml+xml"/>`
    );
    spineItems.push(`<itemref idref="title-page"/>`);
    navLinks.push({ href: 'title.xhtml', label: 'Title Page' });
  }

  if (options.includeDedication && book.metadata.dedication.trim()) {
    zip.file(
      'OEBPS/dedication.xhtml',
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en">
<head><title>Dedication</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body><p class="dedication">${escapeXml(book.metadata.dedication)}</p></body>
</html>`
    );
    manifestItems.push(
      `<item id="dedication" href="dedication.xhtml" media-type="application/xhtml+xml"/>`
    );
    spineItems.push(`<itemref idref="dedication"/>`);
  }

  if (options.includeToc) {
    spineItems.push(`<itemref idref="nav"/>`);
  }

  book.chapters.forEach((chapter, idx) => {
    const chNum = idx + 1;
    const chFile = `chapter-${chNum}.xhtml`;
    let illusHtml = '';

    if (options.includeIllustrations && chapter.illustration?.imageUrl) {
      const illusImg = resolveImageBuffer(chapter.illustration.imageUrl);
      if (illusImg) {
        const illusPath = `images/illus-${chNum}.${illusImg.ext}`;
        zip.file(`OEBPS/${illusPath}`, illusImg.buffer);
        manifestItems.push(
          `<item id="illus-${chNum}" href="${illusPath}" media-type="${illusImg.mime}"/>`
        );
        illusHtml = `<figure class="illustration">
  <img src="${illusPath}" alt="${escapeXml(chapter.illustration.caption || chapter.title)}"/>
  ${chapter.illustration.caption ? `<figcaption>${escapeXml(chapter.illustration.caption)}</figcaption>` : ''}
</figure>`;
      }
    }

    const bodyHtml = blocksToXhtml(parseMarkdownBlocks(chapter.content));
    const beforeIllus =
      chapter.illustration?.placement !== 'after' ? illusHtml : '';
    const afterIllus =
      chapter.illustration?.placement === 'after' ? illusHtml : '';

    zip.file(
      `OEBPS/${chFile}`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en">
<head><title>${escapeXml(chapter.title)}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <div class="chapter-header">
    <p class="chapter-kicker">Chapter ${chNum}</p>
    <h1 class="chapter-title">${escapeXml(chapter.title)}</h1>
    ${chapter.subtitle ? `<p class="chapter-subtitle">${escapeXml(chapter.subtitle)}</p>` : ''}
  </div>
  ${beforeIllus}
  ${bodyHtml}
  ${afterIllus}
</body>
</html>`
    );

    manifestItems.push(
      `<item id="ch-${chNum}" href="${chFile}" media-type="application/xhtml+xml"/>`
    );
    spineItems.push(`<itemref idref="ch-${chNum}"/>`);
    navLinks.push({ href: chFile, label: `${chNum}. ${chapter.title}` });
  });

  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en">
<head><title>Contents</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Contents</h1>
    <ol>
      ${navLinks.map((l) => `<li><a href="${l.href}">${escapeXml(l.label)}</a></li>`).join('\n      ')}
    </ol>
  </nav>
</body>
</html>`
  );

  zip.file(
    'OEBPS/toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${bookUuid}"/>
  </head>
  <docTitle><text>${escapeXml(book.metadata.title)}</text></docTitle>
  <navMap>
    ${navLinks
      .map(
        (l, idx) => `<navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}">
      <navLabel><text>${escapeXml(l.label)}</text></navLabel>
      <content src="${l.href}"/>
    </navPoint>`
      )
      .join('\n    ')}
  </navMap>
</ncx>`
  );

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${bookUuid}</dc:identifier>
    <dc:title>${escapeXml(book.metadata.title)}</dc:title>
    <dc:creator>${escapeXml(book.metadata.author)}</dc:creator>
    <dc:language>en</dc:language>
    <dc:publisher>${escapeXml(book.metadata.publisher || 'Folio Studio')}</dc:publisher>
    <dc:description>${escapeXml(book.metadata.synopsis)}</dc:description>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')}</meta>
    ${coverImg ? '<meta name="cover" content="cover-image"/>' : ''}
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spineItems.join('\n    ')}
  </spine>
</package>`
  );

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export async function buildPdf(
  book: BookProject,
  options: ExportOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // Classic 6" x 9" trade book trim size (432 x 648 pt)
    const doc = new PDFDocument({
      size: [432, 648],
      margins: { top: 56, bottom: 56, left: 54, right: 54 },
      bufferPages: true,
      info: {
        Title: book.metadata.title,
        Author: book.metadata.author,
        Subject: book.metadata.genre,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const bodySize =
      options.fontSize === 'large'
        ? 11.5
        : options.fontSize === 'compact'
          ? 9.5
          : 10.5;
    const contentWidth = doc.page.width - 108;
    let hasFirstPage = false;

    const ensureFreshPage = () => {
      if (hasFirstPage) {
        doc.addPage();
      } else {
        hasFirstPage = true;
      }
    };

    // 1. Cover Page
    if (options.includeCover) {
      ensureFreshPage();
      const coverImg = resolveImageBuffer(book.metadata.coverImageUrl);
      if (coverImg) {
        try {
          doc.image(coverImg.buffer, 0, 0, {
            fit: [doc.page.width, doc.page.height],
            align: 'center',
            valign: 'center',
          });
        } catch {
          // Fallback typographic cover
          doc.rect(0, 0, doc.page.width, doc.page.height).fill('#18181B');
        }
        // Subtle dark lower gradient band for crisp title overlay if artwork has no text
        doc
          .save()
          .fillOpacity(0.72)
          .rect(0, doc.page.height - 172, doc.page.width, 172)
          .fill('#09090B')
          .restore();

        doc
          .fillColor('#FFFFFF')
          .font('Times-Roman')
          .fontSize(26)
          .text(book.metadata.title, 42, doc.page.height - 144, {
            width: doc.page.width - 84,
            align: 'center',
          });
        if (book.metadata.subtitle) {
          doc
            .moveDown(0.3)
            .font('Times-Italic')
            .fontSize(12)
            .fillColor('#E4E4E7')
            .text(book.metadata.subtitle, {
              width: doc.page.width - 84,
              align: 'center',
            });
        }
        doc
          .font('Helvetica')
          .fontSize(10)
          .fillColor('#D4D4D8')
          .text(book.metadata.author.toUpperCase(), 42, doc.page.height - 50, {
            width: doc.page.width - 84,
            align: 'center',
            characterSpacing: 2,
          });
      } else {
        doc.rect(0, 0, doc.page.width, doc.page.height).fill('#18181B');
        doc
          .fillColor('#FAFAFA')
          .font('Times-Roman')
          .fontSize(30)
          .text(book.metadata.title, 54, 210, {
            width: contentWidth,
            align: 'center',
          });
        if (book.metadata.subtitle) {
          doc
            .moveDown(0.6)
            .font('Times-Italic')
            .fontSize(13)
            .fillColor('#A1A1AA')
            .text(book.metadata.subtitle, { align: 'center' });
        }
        doc
          .font('Helvetica')
          .fontSize(11)
          .fillColor('#E4E4E7')
          .text(book.metadata.author, 54, 540, {
            width: contentWidth,
            align: 'center',
          });
      }
      doc.fillColor('#18181B');
    }

    // 2. Title Page
    if (options.includeTitlePage) {
      ensureFreshPage();
      doc
        .fillColor('#18181B')
        .font('Times-Roman')
        .fontSize(26)
        .text(book.metadata.title, 54, 175, {
          width: contentWidth,
          align: 'center',
        });

      if (book.metadata.subtitle) {
        doc
          .moveDown(0.5)
          .font('Times-Italic')
          .fontSize(13)
          .fillColor('#52525B')
          .text(book.metadata.subtitle, {
            width: contentWidth,
            align: 'center',
          });
      }

      doc
        .moveDown(3.2)
        .font('Times-Roman')
        .fontSize(13)
        .fillColor('#18181B')
        .text(book.metadata.author, {
          width: contentWidth,
          align: 'center',
        });

      const imprintLine = [book.metadata.publisher, book.metadata.year]
        .filter(Boolean)
        .join('  ·  ');
      if (imprintLine) {
        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor('#71717A')
          .text(imprintLine, 54, doc.page.height - 96, {
            width: contentWidth,
            align: 'center',
          });
      }
    }

    // 3. Dedication
    if (options.includeDedication && book.metadata.dedication.trim()) {
      ensureFreshPage();
      doc
        .font('Times-Italic')
        .fontSize(11.5)
        .fillColor('#3F3F46')
        .text(book.metadata.dedication, 64, 240, {
          width: doc.page.width - 128,
          align: 'center',
        });
    }

    // 4. Table of Contents
    if (options.includeToc) {
      ensureFreshPage();
      doc
        .fillColor('#18181B')
        .font('Times-Roman')
        .fontSize(18)
        .text('Contents', 54, 80);
      doc.moveDown(1.4);

      book.chapters.forEach((ch, idx) => {
        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor('#71717A')
          .text(`CHAPTER ${idx + 1}`, { continued: false });
        doc
          .font('Times-Roman')
          .fontSize(11.5)
          .fillColor('#18181B')
          .text(ch.title);
        doc.moveDown(0.7);
      });
    }

    const renderIllustration = (chapter: BookProject['chapters'][number]) => {
      if (!options.includeIllustrations || !chapter.illustration?.imageUrl) {
        return;
      }
      const img = resolveImageBuffer(chapter.illustration.imageUrl);
      if (!img) return;
      try {
        if (doc.y > doc.page.height - 230) {
          doc.addPage();
        }
        doc.moveDown(0.4);
        const startY = doc.y;
        doc.image(img.buffer, 54, startY, {
          fit: [contentWidth, 185],
          align: 'center',
        });
        doc.y = startY + 190;
        if (chapter.illustration.caption) {
          doc
            .font('Times-Italic')
            .fontSize(8.5)
            .fillColor('#52525B')
            .text(chapter.illustration.caption, 54, doc.y, {
              width: contentWidth,
              align: 'center',
            });
          doc.moveDown(1.0);
        }
      } catch {
        // Ignore unsupported image binary gracefully
      }
    };

    const renderRuns = (
      runs: InlineRun[],
      opts: { indent?: number; italicBase?: boolean; color?: string } = {}
    ) => {
      doc.fillColor(opts.color || '#18181B');
      runs.forEach((run, i) => {
        const isLast = i === runs.length - 1;
        const isItalic = Boolean(run.italic || opts.italicBase);
        const fontName =
          run.bold && isItalic
            ? 'Times-BoldItalic'
            : run.bold
              ? 'Times-Bold'
              : isItalic
                ? 'Times-Italic'
                : 'Times-Roman';

        doc.font(fontName).fontSize(bodySize).text(run.text, {
          continued: !isLast,
          indent: i === 0 ? opts.indent || 0 : 0,
          lineGap: 3.5,
          align: 'justify',
        });
      });
    };

    // 5. Chapters
    book.chapters.forEach((chapter, idx) => {
      ensureFreshPage();
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#71717A')
        .text(`CHAPTER ${idx + 1}`, 54, 72, {
          width: contentWidth,
          align: 'center',
          characterSpacing: 1.5,
        });
      doc
        .moveDown(0.4)
        .font('Times-Roman')
        .fontSize(20)
        .fillColor('#18181B')
        .text(chapter.title, {
          width: contentWidth,
          align: 'center',
        });

      if (chapter.subtitle) {
        doc
          .moveDown(0.35)
          .font('Times-Italic')
          .fontSize(10.5)
          .fillColor('#52525B')
          .text(chapter.subtitle, {
            width: contentWidth,
            align: 'center',
          });
      }

      doc.moveDown(1.4);

      if (chapter.illustration?.placement !== 'after') {
        renderIllustration(chapter);
      }

      const blocks = parseMarkdownBlocks(chapter.content);
      blocks.forEach((block, bIdx) => {
        if (block.type === 'h1' || block.type === 'h2' || block.type === 'h3') {
          doc
            .moveDown(0.8)
            .font('Times-Bold')
            .fontSize(block.type === 'h1' ? 14 : 12)
            .fillColor('#18181B')
            .text(block.text);
          doc.moveDown(0.4);
        } else if (block.type === 'hr') {
          doc
            .moveDown(0.8)
            .font('Times-Roman')
            .fontSize(11)
            .fillColor('#71717A')
            .text('*     *     *', { width: contentWidth, align: 'center' });
          doc.moveDown(0.8);
        } else if (block.type === 'blockquote') {
          doc.moveDown(0.4);
          const savedX = doc.x;
          doc.x = 74;
          renderRuns(block.runs, { italicBase: true, color: '#3F3F46' });
          doc.x = savedX;
          doc.moveDown(0.6);
        } else if (block.type === 'list') {
          block.items.forEach((itemRuns, itemIdx) => {
            const prefix = block.ordered ? `${itemIdx + 1}. ` : '• ';
            renderRuns([{ text: prefix }, ...itemRuns]);
            doc.moveDown(0.25);
          });
          doc.moveDown(0.4);
        } else if (block.type === 'paragraph') {
          const prevBlock = blocks[bIdx - 1];
          const shouldIndent =
            bIdx > 0 &&
            prevBlock?.type !== 'hr' &&
            prevBlock?.type !== 'h1' &&
            prevBlock?.type !== 'h2' &&
            prevBlock?.type !== 'h3';
          renderRuns(block.runs, { indent: shouldIndent ? 16 : 0 });
          doc.moveDown(0.45);
        }
      });

      if (chapter.illustration?.placement === 'after') {
        renderIllustration(chapter);
      }
    });

    // Subtle page numbers on body pages (skip cover page)
    const range = doc.bufferedPageRange();
    const skipFirst = options.includeCover ? 1 : 0;
    for (let p = skipFirst; p < range.count; p++) {
      doc.switchToPage(p);
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#71717A')
        .text(`${p + 1 - skipFirst}`, 54, doc.page.height - 36, {
          width: contentWidth,
          align: 'center',
          lineBreak: false,
        });
    }

    doc.end();
  });
}

export async function buildDocx(
  book: BookProject,
  options: ExportOptions
): Promise<Buffer> {
  const children: Paragraph[] = [];
  const halfPoints =
    options.fontSize === 'large'
      ? 26
      : options.fontSize === 'compact'
        ? 21
        : 24;

  // 1. Cover Page
  if (options.includeCover) {
    const coverImg = resolveImageBuffer(book.metadata.coverImageUrl);
    if (coverImg) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 300 },
          children: [
            new ImageRun({
              data: coverImg.buffer,
              type: coverImg.ext,
              transformation: { width: 390, height: 520 },
            }),
          ],
        }),
        new Paragraph({ children: [new PageBreak()] })
      );
    }
  }

  // 2. Title Page
  if (options.includeTitlePage) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 2400, after: 200 },
        children: [
          new TextRun({
            text: book.metadata.title,
            font: 'Georgia',
            size: 56,
          }),
        ],
      })
    );
    if (book.metadata.subtitle) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 600 },
          children: [
            new TextRun({
              text: book.metadata.subtitle,
              font: 'Georgia',
              italics: true,
              size: 28,
              color: '52525B',
            }),
          ],
        })
      );
    }
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 800, after: 2400 },
        children: [
          new TextRun({
            text: book.metadata.author,
            font: 'Georgia',
            size: 28,
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: [book.metadata.publisher, book.metadata.year]
              .filter(Boolean)
              .join(' · '),
            font: 'Georgia',
            size: 20,
            color: '71717A',
          }),
        ],
      }),
      new Paragraph({ children: [new PageBreak()] })
    );
  }

  // 3. Dedication
  if (options.includeDedication && book.metadata.dedication.trim()) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 3000 },
        children: [
          new TextRun({
            text: book.metadata.dedication,
            font: 'Georgia',
            italics: true,
            size: halfPoints,
            color: '3F3F46',
          }),
        ],
      }),
      new Paragraph({ children: [new PageBreak()] })
    );
  }

  // 4. Table of Contents
  if (options.includeToc) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 400, after: 320 },
        children: [
          new TextRun({ text: 'Contents', font: 'Georgia', size: 36 }),
        ],
      })
    );
    book.chapters.forEach((ch, idx) => {
      children.push(
        new Paragraph({
          spacing: { after: 140 },
          children: [
            new TextRun({
              text: `Chapter ${idx + 1}  —  `,
              font: 'Georgia',
              size: 22,
              color: '71717A',
            }),
            new TextRun({
              text: ch.title,
              font: 'Georgia',
              size: 24,
            }),
          ],
        })
      );
    });
    children.push(new Paragraph({ children: [new PageBreak()] }));
  }

  const pushIllustration = (chapter: BookProject['chapters'][number]) => {
    if (!options.includeIllustrations || !chapter.illustration?.imageUrl) return;
    const img = resolveImageBuffer(chapter.illustration.imageUrl);
    if (!img) return;
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 240, after: 120 },
        children: [
          new ImageRun({
            data: img.buffer,
            type: img.ext,
            transformation: { width: 460, height: 258 },
          }),
        ],
      })
    );
    if (chapter.illustration.caption) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 280 },
          children: [
            new TextRun({
              text: chapter.illustration.caption,
              font: 'Georgia',
              italics: true,
              size: 20,
              color: '52525B',
            }),
          ],
        })
      );
    }
  };

  // 5. Chapters
  book.chapters.forEach((chapter, idx) => {
    if (idx > 0) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }

    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 80 },
        children: [
          new TextRun({
            text: `CHAPTER ${idx + 1}`,
            font: 'Georgia',
            size: 18,
            color: '71717A',
          }),
        ],
      }),
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { after: chapter.subtitle ? 100 : 360 },
        children: [
          new TextRun({
            text: chapter.title,
            font: 'Georgia',
            size: 40,
          }),
        ],
      })
    );

    if (chapter.subtitle) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 360 },
          children: [
            new TextRun({
              text: chapter.subtitle,
              font: 'Georgia',
              italics: true,
              size: 24,
              color: '52525B',
            }),
          ],
        })
      );
    }

    if (chapter.illustration?.placement !== 'after') {
      pushIllustration(chapter);
    }

    const blocks = parseMarkdownBlocks(chapter.content);
    blocks.forEach((block) => {
      if (block.type === 'h1' || block.type === 'h2' || block.type === 'h3') {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 280, after: 140 },
            children: [
              new TextRun({
                text: block.text,
                font: 'Georgia',
                bold: true,
                size: block.type === 'h1' ? 30 : 26,
              }),
            ],
          })
        );
      } else if (block.type === 'hr') {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 240 },
            children: [
              new TextRun({
                text: '*   *   *',
                font: 'Georgia',
                size: halfPoints,
                color: '71717A',
              }),
            ],
          })
        );
      } else if (block.type === 'blockquote') {
        children.push(
          new Paragraph({
            indent: { left: 600, right: 400 },
            spacing: { before: 160, after: 160, line: 340 },
            children: block.runs.map(
              (r) =>
                new TextRun({
                  text: r.text,
                  font: 'Georgia',
                  bold: r.bold,
                  italics: true,
                  size: halfPoints,
                  color: '3F3F46',
                })
            ),
          })
        );
      } else if (block.type === 'list') {
        block.items.forEach((itemRuns, itemIdx) => {
          const prefix = block.ordered ? `${itemIdx + 1}. ` : '• ';
          children.push(
            new Paragraph({
              indent: { left: 420 },
              spacing: { after: 100, line: 340 },
              children: [
                new TextRun({ text: prefix, font: 'Georgia', size: halfPoints }),
                ...itemRuns.map(
                  (r) =>
                    new TextRun({
                      text: r.text,
                      font: 'Georgia',
                      bold: r.bold,
                      italics: r.italic,
                      size: halfPoints,
                    })
                ),
              ],
            })
          );
        });
      } else if (block.type === 'paragraph') {
        children.push(
          new Paragraph({
            spacing: { after: 180, line: 360 },
            children: block.runs.map(
              (r) =>
                new TextRun({
                  text: r.text,
                  font: 'Georgia',
                  bold: r.bold,
                  italics: r.italic,
                  size: halfPoints,
                })
            ),
          })
        );
      }
    });

    if (chapter.illustration?.placement === 'after') {
      pushIllustration(chapter);
    }
  });

  const doc = new Document({
    creator: book.metadata.author,
    title: book.metadata.title,
    description: book.metadata.synopsis,
    sections: [{ children }],
  });

  return Packer.toBuffer(doc);
}
