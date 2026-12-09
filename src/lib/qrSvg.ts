import QRCode from 'qrcode';

export interface QrMatrix {
  size: number;
  modules: boolean[];
}

export function buildQrMatrix(payload: string): QrMatrix {
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const modules: boolean[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      modules.push(Boolean(qr.modules.get(row, col)));
    }
  }
  return { size, modules };
}

export function buildQrSvgString(payload: string): string {
  const { size, modules } = buildQrMatrix(payload);
  const quietZone = 2;
  const total = size + quietZone * 2;
  const rects: string[] = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (modules[row * size + col]) {
        rects.push(`<rect x="${col + quietZone}" y="${row + quietZone}" width="1" height="1" />`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" role="img" aria-label="Recovery Handoff QR Code" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff" rx="1.5" /><g fill="#0f172a">${rects.join('')}</g></svg>`;
}
