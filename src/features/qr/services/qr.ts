import QRCode from 'qrcode';

export function drawQr(canvas: HTMLCanvasElement, url: string) {
  return QRCode.toCanvas(canvas, url, { width: 320, margin: 4, errorCorrectionLevel: 'M' });
}

export async function downloadQr(canvas: HTMLCanvasElement, id: string) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The QR image could not be downloaded.');
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = `lynkpay-${id.slice(0, 12)}.png`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
