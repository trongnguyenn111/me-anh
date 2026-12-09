/* Vòng 12 — Watermark chữ chìm (port từ ref engine/watermark.ts). CHỈ THÊM watermark, không xoá watermark.
 * Bản nháp: gpt-6.2-astra qua FreeLLMAPI (crew run 20261207-184750), đã rà soát.
 */
export type WatermarkPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface WatermarkPositionOption {
  id: WatermarkPosition;
  label: string;
}

export const WATERMARK_POSITIONS: WatermarkPositionOption[] = [
  { id: 'top-left', label: 'Trên trái' },
  { id: 'top-center', label: 'Trên giữa' },
  { id: 'top-right', label: 'Trên phải' },
  { id: 'center', label: 'Chính giữa' },
  { id: 'bottom-left', label: 'Dưới trái' },
  { id: 'bottom-center', label: 'Dưới giữa' },
  { id: 'bottom-right', label: 'Dưới phải' },
];

export interface WatermarkOptions {
  text: string;
  opacity: number;
  size: number;
  color: string;
  position: WatermarkPosition;
  repeat: boolean;
  tileSpacing: number;
}

export const DEFAULT_WATERMARK: WatermarkOptions = {
  text: 'Mê Ảnh',
  opacity: 55,
  size: 0.045,
  color: '#FFFFFF',
  position: 'bottom-right',
  repeat: false,
  tileSpacing: 50,
};

export function drawCustomWatermark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: WatermarkOptions,
): void {
  const text = opts.text.trim();
  if (!text) {
    return;
  }

  const fontPx = Math.max(10, Math.round(opts.size * w));

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opts.opacity / 100));
  ctx.fillStyle = opts.color;
  ctx.font = `700 ${fontPx}px Arial`;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = Math.max(2, fontPx * 0.12);

  if (opts.repeat) {
    const spacing = Math.max(120, (opts.tileSpacing / 50) * w * 0.55);
    const stepY = Math.max(60, fontPx * 2.6);

    ctx.translate(w / 2, h / 2);
    ctx.rotate(-30 * Math.PI / 180);
    ctx.textAlign = 'center';

    for (let y = -h; y <= h; y += stepY) {
      for (let x = -w; x <= w; x += spacing) {
        ctx.fillText(text, x, y);
      }
    }
  } else {
    const margin = Math.max(12, Math.round(w * 0.03));
    let x: number;
    let y: number;

    switch (opts.position) {
      case 'top-left':
        x = margin;
        y = margin;
        ctx.textAlign = 'left';
        break;
      case 'top-center':
        x = w / 2;
        y = margin;
        ctx.textAlign = 'center';
        break;
      case 'top-right':
        x = w - margin;
        y = margin;
        ctx.textAlign = 'right';
        break;
      case 'center':
        x = w / 2;
        y = h / 2;
        ctx.textAlign = 'center';
        break;
      case 'bottom-left':
        x = margin;
        y = h - margin;
        ctx.textAlign = 'left';
        break;
      case 'bottom-center':
        x = w / 2;
        y = h - margin;
        ctx.textAlign = 'center';
        break;
      case 'bottom-right':
        x = w - margin;
        y = h - margin;
        ctx.textAlign = 'right';
        break;
    }

    ctx.fillText(text, x, y);
  }

  ctx.restore();
}
