import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const safeFileName = (value) => String(value || 'hop-dong-farmora')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-zA-Z0-9-_]+/g, '-')
  .replace(/-+/g, '-');

const rowInk = (context, canvasWidth, y) => {
  const data = context.getImageData(0, y, canvasWidth, 1).data;
  let ink = 0;
  // Lấy mẫu theo từng 4px để tìm khoảng trắng giữa các điều khoản mà không
  // phải quét toàn bộ từng điểm ảnh của tài liệu có độ phân giải cao.
  for (let x = 0; x < canvasWidth; x += 4) {
    const index = x * 4;
    if (data[index] < 244 || data[index + 1] < 244 || data[index + 2] < 244) ink += 1;
  }
  return ink;
};

const findSafePageBreak = (canvas, offset, maximumHeight) => {
  const remaining = canvas.height - offset;
  if (remaining <= maximumHeight) return remaining;

  const context = canvas.getContext('2d', { willReadFrequently: true });
  const target = offset + maximumHeight;
  const searchDistance = Math.min(Math.round(canvas.width * .16), Math.round(maximumHeight * .18));
  const minimum = Math.max(offset + Math.round(maximumHeight * .72), target - searchDistance);
  let bestY = target;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let y = target; y >= minimum; y -= 2) {
    const score = rowInk(context, canvas.width, y)
      + rowInk(context, canvas.width, Math.max(0, y - 3))
      + rowInk(context, canvas.width, Math.min(canvas.height - 1, y + 3));
    if (score < bestScore) {
      bestScore = score;
      bestY = y;
      if (score === 0) break;
    }
  }

  return Math.max(1, bestY - offset);
};

export async function downloadContractPdf(element, contractCode) {
  if (!element) throw new Error('Không tìm thấy nội dung hợp đồng để xuất PDF.');

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
    windowWidth: element.scrollWidth,
  });

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const marginMm = 10;
  const contentWidthMm = pageWidthMm - marginMm * 2;
  const contentHeightMm = pageHeightMm - marginMm * 2;
  const pageHeightPx = Math.floor(canvas.width * contentHeightMm / contentWidthMm);
  let offset = 0;
  let pageIndex = 0;

  while (offset < canvas.height) {
    const sliceHeight = findSafePageBreak(canvas, offset, pageHeightPx);
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeight;
    pageCanvas.getContext('2d').drawImage(canvas, 0, offset, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

    if (pageIndex > 0) pdf.addPage();
    const imageHeightMm = sliceHeight * contentWidthMm / canvas.width;
    pdf.addImage(pageCanvas.toDataURL('image/jpeg', .92), 'JPEG', marginMm, marginMm, contentWidthMm, imageHeightMm, undefined, 'FAST');
    offset += sliceHeight;
    pageIndex += 1;
  }

  pdf.save(`${safeFileName(contractCode || 'hop-dong-farmora')}.pdf`);
}
