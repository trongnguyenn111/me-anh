/* Vòng 11 — Stitcher (port từ ref engine/stitch.ts): ghép dọc/ngang tối đa 6 ảnh.
 * Bản nháp: gpt-6.2-astra qua FreeLLMAPI (crew run 20261207-181907), đã rà soát + sửa (getCellSize dọc/ngang).
 */
export type StitchDirection = 'vertical' | 'horizontal';

export interface StitchOptions {
  direction: StitchDirection;
  gap: number;
  bg: string;
  radius: number;
}

export interface StitchImageInput {
  src: string;
  name: string;
}

export const STITCH_MAX_LONG_EDGE = 2400;

const STITCH_CELL_LONG_EDGE = 1080;

/** Lấy kích thước tự nhiên của ảnh. */
function getImageSize(image: HTMLImageElement): { width: number; height: number } {
  return {
    width: image.naturalWidth || image.width,
    height: image.naturalHeight || image.height,
  };
}

/** Tính kích thước ô sau khi chuẩn hóa cạnh dài thành 1080 pixel. */
function getCellSize(
  image: HTMLImageElement,
  direction: StitchDirection,
): { width: number; height: number } {
  const source = getImageSize(image);

  if (source.width <= 0 || source.height <= 0) {
    return { width: STITCH_CELL_LONG_EDGE, height: STITCH_CELL_LONG_EDGE };
  }

  if (direction === 'vertical') {
    // Dọc: rộng cell cố định 1080, cao theo đúng tỉ lệ ảnh.
    return { width: STITCH_CELL_LONG_EDGE, height: Math.max(1, Math.round((STITCH_CELL_LONG_EDGE * source.height) / source.width)) };
  }
  // Ngang: cao cell cố định 1080, rộng theo đúng tỉ lệ ảnh.
  return { width: Math.max(1, Math.round((STITCH_CELL_LONG_EDGE * source.width) / source.height)), height: STITCH_CELL_LONG_EDGE };
}

/** Tính kích thước canvas ghép và giới hạn cạnh dài tối đa. */
export function stitchSize(
  images: HTMLImageElement[],
  opts: StitchOptions,
): { w: number; h: number } {
  if (images.length === 0) return { w: 0, h: 0 };

  const gap = Math.max(0, opts.gap);
  const cells = images.map((image) => getCellSize(image, opts.direction));
  let width: number;
  let height: number;

  if (opts.direction === 'vertical') {
    width = STITCH_CELL_LONG_EDGE;
    height = gap * 2 + cells.reduce((sum, cell) => sum + cell.height + gap, 0);
  } else {
    width = gap * 2 + cells.reduce((sum, cell) => sum + cell.width + gap, 0);
    height = STITCH_CELL_LONG_EDGE;
  }

  const longEdge = Math.max(width, height);
  if (longEdge > STITCH_MAX_LONG_EDGE) {
    const scale = STITCH_MAX_LONG_EDGE / longEdge;
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  return { w: Math.round(width), h: Math.round(height) };
}

/** Vẽ đường bao bo góc, có fallback cho trình duyệt cũ. */
function traceRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const safeRadius = Math.max(0, Math.min(radius, width / 2, height / 2));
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
    pathContext.roundRect(x, y, width, height, safeRadius);
    return;
  }

  context.moveTo(x + safeRadius, y);
  context.lineTo(x + width - safeRadius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + safeRadius);
  context.lineTo(x + width, y + height - safeRadius);
  context.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height);
  context.lineTo(x + safeRadius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - safeRadius);
  context.lineTo(x, y + safeRadius);
  context.quadraticCurveTo(x, y, x + safeRadius, y);
}

/** Vẽ ảnh phủ kín ô đích, cắt từ giữa mà không làm méo ảnh. */
function drawCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const source = getImageSize(image);
  if (source.width <= 0 || source.height <= 0 || width <= 0 || height <= 0) return;

  const scale = Math.max(width / source.width, height / source.height);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;

  context.drawImage(
    image,
    (source.width - sourceWidth) / 2,
    (source.height - sourceHeight) / 2,
    sourceWidth,
    sourceHeight,
    x,
    y,
    width,
    height,
  );
}

/** Tạo canvas ghép ảnh theo chiều dọc hoặc chiều ngang. */
export async function renderStitch(
  images: HTMLImageElement[],
  opts: StitchOptions,
): Promise<HTMLCanvasElement | null> {
  if (images.length < 2) return null;

  const canvas = document.createElement('canvas');
  const size = stitchSize(images, opts);
  if (size.w <= 0 || size.h <= 0) return null;

  canvas.width = size.w;
  canvas.height = size.h;

  const context = canvas.getContext('2d');
  if (!context) return null;

  const unscaledGap = Math.max(0, opts.gap);
  const scale = size.w / STITCH_CELL_LONG_EDGE;
  const gap = unscaledGap * scale;
  const radius = Math.max(0, opts.radius) * scale;
  const cells = images.map((image) => {
    const original = getCellSize(image, opts.direction);
    return {
      width: original.width * scale,
      height: original.height * scale,
    };
  });

  context.fillStyle = opts.bg || '#FFFFFF';
  context.fillRect(0, 0, canvas.width, canvas.height);

  if (opts.direction === 'vertical') {
    let y = gap;

    images.forEach((image, index) => {
      const cell = cells[index];
      const x = (canvas.width - cell.width) / 2;

      context.save();
      context.beginPath();
      traceRoundedRect(context, x, y, cell.width, cell.height, radius);
      context.clip();
      drawCover(context, image, x, y, cell.width, cell.height);
      context.restore();

      y += cell.height + gap;
    });
  } else {
    let x = gap;

    images.forEach((image, index) => {
      const cell = cells[index];
      const y = (canvas.height - cell.height) / 2;

      context.save();
      context.beginPath();
      traceRoundedRect(context, x, y, cell.width, cell.height, radius);
      context.clip();
      drawCover(context, image, x, y, cell.width, cell.height);
      context.restore();

      x += cell.width + gap;
    });
  }

  return canvas;
}

/** Tải từng ảnh từ URL, data URL hoặc object URL; bỏ qua ảnh lỗi. */
export async function loadStitchImages(
  inputs: StitchImageInput[],
): Promise<HTMLImageElement[]> {
  const loadedImages = await Promise.all(
    inputs.map(
      (input) =>
        new Promise<HTMLImageElement | null>((resolve) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => resolve(null);
          image.src = input.src;
        }),
    ),
  );

  return loadedImages.filter((image): image is HTMLImageElement => image !== null);
}
