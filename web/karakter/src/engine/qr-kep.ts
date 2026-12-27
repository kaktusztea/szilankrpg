import jsQR from 'jsqr';
import { encode } from 'uqr';

/**
 * QR code ↔ image, on a browser canvas.
 */

export const QR_OPTS = { ecc: 'L' as const, border: 2 };
const FEKETE = '#000000';
const FEHÉR = '#ffffff';
const LÁBLÉC_HÁTTÉR = '#222222';

/** Outcome of reading an image: the QR text, no QR on it, or not a readable image. */
export type QrOlvasás = { szöveg: string } | { hiba: 'nincs_qr' | 'olvashatatlan' };

/** An SVG without its own size would be drawn at an arbitrary one: the viewBox gives the real size. */
export function svgMérettel(svg: string): string {
  const viewBox = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  if (!viewBox) return svg;
  return svg.replace('<svg ', `<svg width="${viewBox[1]}" height="${viewBox[2]}" `);
}

function képBetöltve(url: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Some systems give no MIME type for an .svg file. */
function svgKép(kép: Blob): boolean {
  return kép.type === 'image/svg+xml' || (kép instanceof File && kép.name.endsWith('.svg'));
}

/** Reads the QR code off an image (PNG, JPG, SVG…). */
export async function qrKépből(kép: Blob): Promise<QrOlvasás> {
  let forrás = kép;
  if (svgKép(kép)) {
    try {
      forrás = new Blob([svgMérettel(await kép.text())], { type: 'image/svg+xml;charset=utf-8' });
    } catch {
      return { hiba: 'olvashatatlan' };
    }
  }
  const url = URL.createObjectURL(forrás);
  const img = await képBetöltve(url);
  URL.revokeObjectURL(url);
  if (!img) return { hiba: 'olvashatatlan' };

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const szöveg = jsQR(data, canvas.width, canvas.height)?.data;
  return szöveg ? { szöveg } : { hiba: 'nincs_qr' };
}

/** Is the canvas export poisoned by the browser (privacy.resistFingerprinting)? Checked by drawing known pixels. */
export function vászonMérgezett(): boolean {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = FEHÉR;
    ctx.fillRect(0, 0, 2, 2);
    ctx.fillStyle = FEKETE;
    ctx.fillRect(0, 0, 1, 1);
    const { data } = ctx.getImageData(0, 0, 2, 2);
    // Red channel of the four pixels: black, then three whites.
    return data[0] !== 0 || data[4] !== 255 || data[8] !== 255 || data[12] !== 255;
  } catch {
    return false;
  }
}

/** The QR code as PNG, drawn straight on the canvas; the label goes to a dark footer band below it. */
export function qrPng(szöveg: string, méret: number, felirat: string): Promise<Blob> {
  const qr = encode(szöveg, QR_OPTS);
  const modul = Math.floor(méret / qr.size);
  const oldal = modul * qr.size;
  const láblécMagasság = Math.round(oldal * 0.1);

  const canvas = document.createElement('canvas');
  canvas.width = oldal;
  canvas.height = oldal + láblécMagasság;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = FEHÉR;
  ctx.fillRect(0, 0, oldal, oldal);
  ctx.fillStyle = FEKETE;
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.data[y][x]) ctx.fillRect(x * modul, y * modul, modul, modul);
    }
  }

  ctx.fillStyle = LÁBLÉC_HÁTTÉR;
  ctx.fillRect(0, oldal, oldal, láblécMagasság);
  ctx.font = `bold ${Math.round(láblécMagasság * 0.55)}px sans-serif`;
  ctx.fillStyle = FEHÉR;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(felirat, oldal / 2, oldal + láblécMagasság / 2, oldal - 20);

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('canvas toBlob failed'))), 'image/png');
  });
}
