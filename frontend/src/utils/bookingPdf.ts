import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

/**
 * Captures a clean, off-screen HTML booking summary or official receipt template
 * and triggers a direct A4 PDF download (no window.print() dialog).
 */
export const downloadElementAsPdf = async (
  element: HTMLElement,
  filename: string
): Promise<void> => {
  // Wait briefly for fonts/layout paint if supported
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness check rejects
    }
  }

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#FAF8F5',
    logging: false,
    windowWidth: element.scrollWidth || 794,
  });

  const imgData = canvas.toDataURL('image/png', 1.0);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidthMm = pdf.internal.pageSize.getWidth();
  const pageHeightMm = pdf.internal.pageSize.getHeight();
  const marginMm = 10;
  const maxWidthMm = pageWidthMm - marginMm * 2;
  const maxHeightMm = pageHeightMm - marginMm * 2;

  let renderWidthMm = maxWidthMm;
  let renderHeightMm = (canvas.height * renderWidthMm) / canvas.width;

  // Scale down proportionally if content slightly exceeds one A4 page height
  if (renderHeightMm > maxHeightMm) {
    const ratio = maxHeightMm / renderHeightMm;
    renderHeightMm = maxHeightMm;
    renderWidthMm = renderWidthMm * ratio;
  }

  const offsetX = (pageWidthMm - renderWidthMm) / 2;
  const offsetY = marginMm;

  pdf.addImage(
    imgData,
    'PNG',
    offsetX,
    offsetY,
    renderWidthMm,
    renderHeightMm,
    undefined,
    'FAST'
  );

  const safeFilename = filename.toLowerCase().endsWith('.pdf')
    ? filename
    : `${filename}.pdf`;
  pdf.save(safeFilename);
};
