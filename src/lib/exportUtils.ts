import { jsPDF } from 'jspdf';
import type { ColoringBook, ColoringPage } from '../types';

export function preparePrintableSvg(rawSvg: string, addBorder: boolean): string {
  if (!addBorder) return rawSvg;
  const borderRect =
    '  <rect x="28" y="28" width="744" height="944" rx="12" ry="12" fill="none" stroke="#000000" stroke-width="3" />\n</svg>';
  return rawSvg.replace(/<\/svg>\s*$/i, borderRect);
}

export async function renderSvgToPngDataUrl(
  svgString: string,
  options?: { width?: number; height?: number; addBorder?: boolean }
): Promise<string> {
  const width = options?.width ?? 2400;
  const height = options?.height ?? 3000;
  const finalSvg = preparePrintableSvg(svgString, Boolean(options?.addBorder));

  const blob = new Blob([finalSvg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to render SVG image for export.'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize export canvas.');
    }

    // Pure white printable paper background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function downloadPageAsPng(
  page: ColoringPage,
  addBorder: boolean
): Promise<void> {
  const dataUrl = await renderSvgToPngDataUrl(page.svg, {
    width: 2400,
    height: 3000,
    addBorder,
  });

  const safeSlug = page.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${safeSlug || 'coloring-page'}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function exportBookAsPdf(params: {
  book: ColoringBook;
  pages: ColoringPage[];
  addBorder: boolean;
  onProgress?: (current: number, total: number) => void;
}): Promise<void> {
  const { book, pages, addBorder, onProgress } = params;
  if (pages.length === 0) {
    throw new Error('Add at least one colouring page to export a PDF book.');
  }

  const format = book.paperSize === 'a4' ? 'a4' : 'letter';
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format,
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const totalSteps = pages.length + (book.includeCover ? 1 : 0);
  let step = 0;

  if (book.includeCover) {
    step += 1;
    onProgress?.(step, totalSteps);

    // Clean printable black-and-white cover page with double border
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, pageWidth, pageHeight, 'F');

    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.9);
    pdf.rect(14, 14, pageWidth - 28, pageHeight - 28);
    pdf.setLineWidth(0.35);
    pdf.rect(18, 18, pageWidth - 36, pageHeight - 36);

    // Corner decorative diamonds on cover so kids/artists can colour the cover too
    const corners = [
      [26, 26],
      [pageWidth - 26, 26],
      [26, pageHeight - 26],
      [pageWidth - 26, pageHeight - 26],
    ];
    for (const [cx, cy] of corners) {
      pdf.circle(cx, cy, 4.5, 'S');
      pdf.circle(cx, cy, 2, 'S');
    }

    pdf.setTextColor(0, 0, 0);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(30);
    const titleLines = pdf.splitTextToSize(book.title || 'My Colouring Book', pageWidth - 56);
    const titleY = pageHeight * 0.38;
    pdf.text(titleLines, pageWidth / 2, titleY, { align: 'center' });

    if (book.subtitle.trim()) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(13);
      const subLines = pdf.splitTextToSize(book.subtitle.trim(), pageWidth - 64);
      pdf.text(subLines, pageWidth / 2, titleY + titleLines.length * 12 + 8, {
        align: 'center',
      });
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.text(`${pages.length} Original Printable Pages`, pageWidth / 2, pageHeight - 32, {
      align: 'center',
    });
  }

  for (let i = 0; i < pages.length; i += 1) {
    if (i > 0 || book.includeCover) {
      pdf.addPage(format, 'portrait');
    }
    step += 1;
    onProgress?.(step, totalSteps);

    const page = pages[i];
    const pngDataUrl = await renderSvgToPngDataUrl(page.svg, {
      width: 2400,
      height: 3000,
      addBorder,
    });

    // Fit 4:5 illustration cleanly within printable margins
    const marginX = 12;
    const marginTop = 12;
    const marginBottom = 18;
    const availW = pageWidth - marginX * 2;
    const availH = pageHeight - marginTop - marginBottom;
    const targetRatio = 4 / 5;

    let drawW = availW;
    let drawH = drawW / targetRatio;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * targetRatio;
    }

    const offsetX = (pageWidth - drawW) / 2;
    const offsetY = marginTop + (availH - drawH) / 2;

    pdf.addImage(pngDataUrl, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');

    pdf.setTextColor(60, 60, 60);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.text(`${page.title}  —  Page ${i + 1}`, pageWidth / 2, pageHeight - 9, {
      align: 'center',
    });
  }

  const safeBookName = (book.title || 'colouring-book')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  pdf.save(`${safeBookName || 'colouring-book'}.pdf`);
}
