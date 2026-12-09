/* Vòng 11 — Collage (port từ ref engine/collage.ts).
 * Bản nháp: gpt-6.2-astra qua FreeLLMAPI (crew run 20261207-181907), đã rà soát + sửa (pattern id, solid id).
 */
export type CollageLayoutId =
  | '2-side'
  | '2-stack'
  | '3'
  | '4'
  | '6'
  | '3-stack-v'
  | '4-hero'
  | '3-strip'
  | '5-mosaic'
  | '2-hero-v';

export type CollageRatioId = '1:1' | '3:4' | '4:5' | '9:16' | '16:9';

export type CollageRect = readonly [x: number, y: number, w: number, h: number];

export interface CollageLayout {
  id: CollageLayoutId;
  label: string;
  slots: number;
  ratio: number;
  grid: readonly CollageRect[];
}

export interface CollageRatio {
  id: CollageRatioId;
  label: string;
  w: number;
  h: number;
}

export interface CollageBackgroundSolid {
  id: string;
  label: string;
  color: string;
}

export interface CollageBackgroundPattern {
  id: string;
  label: string;
  base: string;
  kind: 'dots' | 'stripes';
}

export interface CollageOptions {
  layoutId: CollageLayoutId;
  ratio: CollageRatioId;
  spacing: number;
  radius: number;
  bg: string;
}

/* Layout dùng chung presets.ts (1 nguồn duy nhất cho cả màn hình Collage).
 * collage.ts chỉ định nghĩa kiểu + tỉ lệ/nền/render. */
import { COLLAGE_LAYOUTS } from './presets';

export const COLLAGE_RATIOS: readonly CollageRatio[] = [
  { id: '1:1', label: 'Vuông 1:1', w: 1, h: 1 },
  { id: '3:4', label: 'Dọc 3:4', w: 3, h: 4 },
  { id: '4:5', label: 'Dọc 4:5', w: 4, h: 5 },
  { id: '9:16', label: 'Dọc 9:16', w: 9, h: 16 },
  { id: '16:9', label: 'Ngang 16:9', w: 16, h: 9 },
];

export const COLLAGE_BG_SOLIDS: readonly CollageBackgroundSolid[] = [
  { id: '#FFF1F2', label: 'Hồng pastel', color: '#FFF1F2' },
  { id: '#FEF3C7', label: 'Vàng kem', color: '#FEF3C7' },
  { id: '#ECFDF5', label: 'Xanh mint', color: '#ECFDF5' },
  { id: '#EFF6FF', label: 'Xanh dương nhạt', color: '#EFF6FF' },
  { id: '#F5F3FF', label: 'Tím lavender', color: '#F5F3FF' },
  { id: '#18181B', label: 'Đen', color: '#18181B' },
  { id: '#FFFFFF', label: 'Trắng', color: '#FFFFFF' },
];

export const COLLAGE_BG_PATTERNS: readonly CollageBackgroundPattern[] = [
  { id: 'dots:#FFF1F2', label: 'Chấm bi hồng', base: '#FFF1F2', kind: 'dots' },
  { id: 'dots:#EFF6FF', label: 'Chấm bi xanh', base: '#EFF6FF', kind: 'dots' },
  { id: 'stripes:#FEF3C7', label: 'Sọc vàng', base: '#FEF3C7', kind: 'stripes' },
  { id: 'stripes:#F5F3FF', label: 'Sọc tím', base: '#F5F3FF', kind: 'stripes' },
];

const DEFAULT_BACKGROUND = '#FFFFFF';

/** Tính kích thước canvas theo tỉ lệ và cạnh dài tối đa. */
export function collageSize(
  ratio: CollageRatioId,
  longEdge = 1200,
): { w: number; h: number } {
  const selectedRatio = COLLAGE_RATIOS.find((item) => item.id === ratio) ?? COLLAGE_RATIOS[0];
  const safeLongEdge = Math.max(1, Math.round(longEdge));
  const aspectRatio = selectedRatio.w / selectedRatio.h;

  if (aspectRatio >= 1) {
    return {
      w: safeLongEdge,
      h: Math.max(1, Math.round(safeLongEdge / aspectRatio)),
    };
  }

  return {
    w: Math.max(1, Math.round(safeLongEdge * aspectRatio)),
    h: safeLongEdge,
  };
}

/** Tìm hình chữ nhật bo góc, có fallback cho trình duyệt cũ. */
function traceRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const safeRadius = Math.max(0, Math.min(radius, w / 2, h / 2));
  const pathContext = context as CanvasRenderingContext2D & {
    roundRect?: (
      x: number,
      y: number,
      w: number,
      h: number,
      radii?: number | number[],
    ) => void;
  };

  if (typeof pathContext.roundRect === 'function') {
    pathContext.roundRect(x, y, w, h, safeRadius);
    return;
  }

  context.moveTo(x + safeRadius, y);
  context.lineTo(x + w - safeRadius, y);
  context.quadraticCurveTo(x + w, y, x + w, y + safeRadius);
  context.lineTo(x + w, y + h - safeRadius);
  context.quadraticCurveTo(x + w, y + h, x + w - safeRadius, y + h);
  context.lineTo(x + safeRadius, y + h);
  context.quadraticCurveTo(x, y + h, x, y + h - safeRadius);
  context.lineTo(x, y + safeRadius);
  context.quadraticCurveTo(x, y, x + safeRadius, y);
}

/** Vẽ nền đặc hoặc họa tiết chấm bi, sọc. */
function drawBackground(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  bg: string,
): void {
  const patternMatch = /^(dots|stripes):(#[0-9a-fA-F]{3,8})$/.exec(bg);

  if (!patternMatch) {
    const solid = COLLAGE_BG_SOLIDS.find((item) => item.id === bg);
    context.fillStyle = solid?.color ?? (bg || DEFAULT_BACKGROUND);
    context.fillRect(0, 0, width, height);
    return;
  }

  const kind = patternMatch[1];
  const baseColor = patternMatch[2];

  context.fillStyle = baseColor;
  context.fillRect(0, 0, width, height);
  context.fillStyle = 'rgba(24, 24, 27, 0.12)';

  if (kind === 'dots') {
    const spacing = Math.max(14, Math.round(Math.min(width, height) / 24));
    const radius = Math.max(1.5, spacing / 12);

    for (let y = spacing / 2; y < height; y += spacing) {
      for (let x = spacing / 2; x < width; x += spacing) {
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      }
    }
    return;
  }

  const stripeWidth = Math.max(8, Math.round(Math.min(width, height) / 30));
  const stripeStep = stripeWidth * 2;

  for (let offset = -height; offset < width; offset += stripeStep) {
    context.beginPath();
    context.moveTo(offset, 0);
    context.lineTo(offset + stripeWidth, 0);
    context.lineTo(offset + stripeWidth + height, height);
    context.lineTo(offset + height, height);
    context.closePath();
    context.fill();
  }
}

/** Lấy kích thước tự nhiên của ảnh hoặc canvas. */
function getSourceSize(
  image: HTMLImageElement | HTMLCanvasElement,
): { width: number; height: number } {
  if (image instanceof HTMLCanvasElement) {
    return { width: image.width, height: image.height };
  }

  return {
    width: image.naturalWidth || image.width,
    height: image.naturalHeight || image.height,
  };
}

/** Vẽ ảnh phủ kín vùng đích, cắt giữa và giữ nguyên tỉ lệ. */
function drawCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement | HTMLCanvasElement,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const source = getSourceSize(image);
  if (source.width <= 0 || source.height <= 0 || width <= 0 || height <= 0) return;

  const scale = Math.max(width / source.width, height / source.height);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = (source.width - sourceWidth) / 2;
  const sourceY = (source.height - sourceHeight) / 2;

  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    x,
    y,
    width,
    height,
  );
}

/** Vẽ ảnh ghép theo bố cục, nền, khoảng cách và bo góc đã chọn. */
export function renderCollage(
  canvas: HTMLCanvasElement,
  opts: CollageOptions,
  images: (HTMLImageElement | HTMLCanvasElement | null)[],
): void {
  const context = canvas.getContext('2d');
  if (!context) return;

  const width = canvas.width;
  const height = canvas.height;
  if (width <= 0 || height <= 0) return;

  const layout = COLLAGE_LAYOUTS.find((item) => item.id === opts.layoutId) ?? COLLAGE_LAYOUTS[0];
  const spacing = Math.max(0, opts.spacing);
  const radius = Math.max(0, opts.radius);

  context.clearRect(0, 0, width, height);
  drawBackground(context, width, height, opts.bg);

  layout.grid.forEach(([gridX, gridY, gridW, gridH], index) => {
    const insetX = Math.min(spacing / 2, (gridW * width) / 2);
    const insetY = Math.min(spacing / 2, (gridH * height) / 2);
    const x = gridX * width + insetX;
    const y = gridY * height + insetY;
    const cellWidth = Math.max(0, gridW * width - insetX * 2);
    const cellHeight = Math.max(0, gridH * height - insetY * 2);
    const image = images[index] ?? null;

    context.save();
    context.beginPath();
    traceRoundedRect(context, x, y, cellWidth, cellHeight, radius);
    context.clip();

    if (image) {
      drawCover(context, image, x, y, cellWidth, cellHeight);
    } else {
      context.fillStyle = 'rgba(255, 255, 255, 0.25)';
      context.fillRect(x, y, cellWidth, cellHeight);
      context.strokeStyle = 'rgba(24, 24, 27, 0.55)';
      context.lineWidth = Math.max(1, Math.min(width, height) / 300);
      context.setLineDash([8, 6]);
      context.strokeRect(x, y, cellWidth, cellHeight);
      context.setLineDash([]);

      context.fillStyle = '#52525B';
      context.font = `600 ${Math.max(12, Math.min(cellWidth, cellHeight) / 12)}px sans-serif`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(`Ảnh ${index + 1}`, x + cellWidth / 2, y + cellHeight / 2);
    }

    context.restore();
  });
}

/** Tạo tệp PNG và kích hoạt tải xuống. */
export function downloadCanvasPNG(canvas: HTMLCanvasElement, fileName: string): boolean {
  try {
    canvas.toBlob((blob) => {
      if (!blob) return;

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = fileName.toLowerCase().endsWith('.png') ? fileName : `${fileName}.png`;
      link.click();
      URL.revokeObjectURL(objectUrl);
    }, 'image/png');
    return true;
  } catch {
    return false;
  }
}
