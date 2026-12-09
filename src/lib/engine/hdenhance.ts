// hdenhance.ts
// Đây không phải super-resolution thật: chỉ upscale nội suy, unsharp và denoise.

export const HD_MAX_LONG_EDGE = 4096;

export interface HDEnhanceOptions {
  scale: 1 | 2 | 3;
  sharpen: number;
  denoise: number;
}

function clamp(value: number, min = 0, max = 255): number {
  return Math.max(min, Math.min(max, value));
}

export function hdOutputSize(
  w: number,
  h: number,
  scale: number,
): { w: number; h: number } {
  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);
  const s = Math.min(scale, HD_MAX_LONG_EDGE / Math.max(safeW, safeH));

  return {
    w: Math.max(1, Math.round(safeW * s)),
    h: Math.max(1, Math.round(safeH * s)),
  };
}

function boxBlur(img: ImageData, w: number, h: number): ImageData {
  const horizontal = new Float32Array(w * h * 4);
  const output = new ImageData(w, h);
  const source = img.data;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dst = (y * w + x) * 4;
      for (let channel = 0; channel < 4; channel += 1) {
        let sum = 0;
        for (let offset = -1; offset <= 1; offset += 1) {
          const sampleX = Math.max(0, Math.min(w - 1, x + offset));
          sum += source[(y * w + sampleX) * 4 + channel];
        }
        horizontal[dst + channel] = sum / 3;
      }
    }
  }

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dst = (y * w + x) * 4;
      for (let channel = 0; channel < 4; channel += 1) {
        let sum = 0;
        for (let offset = -1; offset <= 1; offset += 1) {
          const sampleY = Math.max(0, Math.min(h - 1, y + offset));
          sum += horizontal[(sampleY * w + x) * 4 + channel];
        }
        output.data[dst + channel] = sum / 3;
      }
    }
  }

  return output;
}

export function renderHDEnhance(
  source: HTMLCanvasElement,
  opts: HDEnhanceOptions,
): HTMLCanvasElement {
  const sourceW = Math.max(1, source.width);
  const sourceH = Math.max(1, source.height);
  const target = hdOutputSize(sourceW, sourceH, opts.scale);
  const midScale = Math.min(1.5, Math.sqrt(opts.scale));
  const midW = Math.max(1, Math.round(sourceW * midScale));
  const midH = Math.max(1, Math.round(sourceH * midScale));

  const midCanvas = document.createElement('canvas');
  midCanvas.width = midW;
  midCanvas.height = midH;
  const midCtx = midCanvas.getContext('2d');
  if (!midCtx) throw new Error('Không thể tạo Canvas 2D.');

  midCtx.imageSmoothingEnabled = true;
  midCtx.imageSmoothingQuality = 'high';
  midCtx.drawImage(source, 0, 0, midW, midH);

  const canvas = document.createElement('canvas');
  canvas.width = target.w;
  canvas.height = target.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể tạo Canvas 2D.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(midCanvas, 0, 0, target.w, target.h);

  const image = ctx.getImageData(0, 0, target.w, target.h);
  const blur = boxBlur(image, target.w, target.h);
  const denoise = clamp(opts.denoise, 0, 100) / 100;
  const sharpen = (clamp(opts.sharpen, 0, 100) / 100) * 1.1;
  const denoiseBlend = denoise * 0.5;

  for (let i = 0; i < image.data.length; i += 4) {
    for (let channel = 0; channel < 3; channel += 1) {
      let value = image.data[i + channel];
      value += (blur.data[i + channel] - value) * denoiseBlend;
      value += (value - blur.data[i + channel]) * sharpen;
      value += (value - 128) * 0.06;
      image.data[i + channel] = clamp(value);
    }
  }

  ctx.putImageData(image, 0, 0);
  return canvas;
}

// VÒNG 21 (D20) — bản async của renderHDEnhance: CÙNG toán + hằng số với bản
// đồng bộ (2 bước upscale, 1 lần boxBlur, denoiseBlend = denoise*0.5,
// sharpen*1.1, micro-contrast (v-128)*0.06), chỉ chia nhỏ theo 128 hàng và
// nhường luồng (await tick) để UI kịp vẽ tiến trình, không chặn >5s.
// Dùng cho "Xem trước HD" trong HDPanel; lúc xuất vẫn dùng bản đồng bộ cũ.
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function boxBlurChunked(img: ImageData, w: number, h: number): Promise<ImageData> {
  return (async () => {
    const horizontal = new Float32Array(w * h * 4);
    const output = new ImageData(w, h);
    const source = img.data;
    const CHUNK_ROWS = 128;
    for (let y0 = 0; y0 < h; y0 += CHUNK_ROWS) {
      const y1 = Math.min(h, y0 + CHUNK_ROWS);
      for (let y = y0; y < y1; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const dst = (y * w + x) * 4;
          for (let channel = 0; channel < 4; channel += 1) {
            let sum = 0;
            for (let offset = -1; offset <= 1; offset += 1) {
              const sampleX = Math.max(0, Math.min(w - 1, x + offset));
              sum += source[(y * w + sampleX) * 4 + channel];
            }
            horizontal[dst + channel] = sum / 3;
          }
        }
      }
      await tick();
    }
    for (let y0 = 0; y0 < h; y0 += CHUNK_ROWS) {
      const y1 = Math.min(h, y0 + CHUNK_ROWS);
      for (let y = y0; y < y1; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const dst = (y * w + x) * 4;
          for (let channel = 0; channel < 4; channel += 1) {
            let sum = 0;
            for (let offset = -1; offset <= 1; offset += 1) {
              const sampleY = Math.max(0, Math.min(h - 1, y + offset));
              sum += horizontal[(sampleY * w + x) * 4 + channel];
            }
            output.data[dst + channel] = sum / 3;
          }
        }
      }
      await tick();
    }
    return output;
  })();
}

export async function renderHDEnhanceAsync(
  source: HTMLCanvasElement,
  opts: HDEnhanceOptions,
  onProgress?: (progress: number, stage: string) => void,
): Promise<HTMLCanvasElement> {
  const report = (p: number, stage: string) => {
    try {
      onProgress?.(Math.min(100, Math.max(0, Math.round(p))), stage);
    } catch {
      // Callback tiến trình không được làm hỏng enhance.
    }
  };
  const sourceW = Math.max(1, source.width);
  const sourceH = Math.max(1, source.height);
  const target = hdOutputSize(sourceW, sourceH, opts.scale);
  const midScale = Math.min(1.5, Math.sqrt(opts.scale));
  const midW = Math.max(1, Math.round(sourceW * midScale));
  const midH = Math.max(1, Math.round(sourceH * midScale));

  report(5, 'Đang phóng to ảnh…');
  const midCanvas = document.createElement('canvas');
  midCanvas.width = midW;
  midCanvas.height = midH;
  const midCtx = midCanvas.getContext('2d');
  if (!midCtx) throw new Error('Không thể tạo Canvas 2D.');
  midCtx.imageSmoothingEnabled = true;
  midCtx.imageSmoothingQuality = 'high';
  midCtx.drawImage(source, 0, 0, midW, midH);
  await tick();

  const canvas = document.createElement('canvas');
  canvas.width = target.w;
  canvas.height = target.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể tạo Canvas 2D.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(midCanvas, 0, 0, target.w, target.h);
  report(20, 'Đang phóng to ảnh…');
  await tick();

  const image = ctx.getImageData(0, 0, target.w, target.h);
  const blur = await boxBlurChunked(image, target.w, target.h);
  report(40, 'Đang tăng nét…');
  const denoise = clamp(opts.denoise, 0, 100) / 100;
  const sharpen = (clamp(opts.sharpen, 0, 100) / 100) * 1.1;
  const denoiseBlend = denoise * 0.5;
  const CHUNK_ROWS = 128;
  for (let y0 = 0; y0 < target.h; y0 += CHUNK_ROWS) {
    const y1 = Math.min(target.h, y0 + CHUNK_ROWS);
    for (let i = y0 * target.w * 4; i < y1 * target.w * 4; i += 4) {
      for (let channel = 0; channel < 3; channel += 1) {
        let value = image.data[i + channel];
        value += (blur.data[i + channel] - value) * denoiseBlend;
        value += (value - blur.data[i + channel]) * sharpen;
        value += (value - 128) * 0.06;
        image.data[i + channel] = clamp(value);
      }
    }
    report(40 + (55 * y1) / target.h, 'Đang tăng nét…');
    await tick();
  }
  ctx.putImageData(image, 0, 0);
  report(100, 'Xong.');
  return canvas;
}

export function hdTimeEstimate(w: number, h: number, scale: number): string {
  const megapixels = (w * h * scale * scale) / 1_000_000;
  const seconds = Math.max(1, Math.round(megapixels * 0.8));
  return `Khoảng ${seconds} giây (chạy trên máy, có thể đơ vài giây)`;
}
