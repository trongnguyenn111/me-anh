// outpaint.ts
// Mở rộng ảnh bằng mirror và blur; không sinh nội dung mới.

export type OutpaintRatioId = '1:1' | '4:5' | '9:16' | '16:9';

export const OUTPAINT_RATIOS: {
  id: OutpaintRatioId;
  label: string;
  w: number;
  h: number;
}[] = [
  { id: '1:1', label: '1:1 Vuông', w: 1, h: 1 },
  { id: '4:5', label: '4:5 Dọc', w: 4, h: 5 },
  { id: '9:16', label: '9:16 Story', w: 9, h: 16 },
  { id: '16:9', label: '16:9 Ngang', w: 16, h: 9 },
];

export function outpaintRatioDef(id: OutpaintRatioId) {
  return OUTPAINT_RATIOS.find((ratio) => ratio.id === id) ?? OUTPAINT_RATIOS[0];
}

export function outpaintTargetSize(
  w: number,
  h: number,
  ratioId: OutpaintRatioId,
): { w: number; h: number } | null {
  if (w <= 0 || h <= 0) return null;

  const ratio = outpaintRatioDef(ratioId);
  const targetRatio = ratio.w / ratio.h;
  const currentRatio = w / h;

  if (Math.abs(currentRatio - targetRatio) / targetRatio <= 0.01) return null;

  if (currentRatio > targetRatio) {
    return { w, h: Math.ceil(w / targetRatio) };
  }
  return { w: Math.ceil(h * targetRatio), h };
}

// VÒNG 29 (F2) — đổi tọa độ chuẩn hoá từ canvas CUỐI (sau outpaint) về canvas
// TRƯỚC khi mở rộng: vùng sáng relight áp trước khi mở rộng nên tâm vệt sáng
// nằm ở tọa độ pre-outpaint; orb trên Editor hiển thị theo tọa độ canvas cuối
// nên phải map ngược khi áp hiệu ứng. Không outpaint → giữ nguyên.
export function mapOutpaintPointToSource(
  x: number,
  y: number,
  sw: number,
  sh: number,
  ratioId: OutpaintRatioId,
): { x: number; y: number } {
  const target = outpaintTargetSize(sw, sh, ratioId);
  if (!target) return { x, y };
  const ox = (target.w - sw) / 2;
  const oy = (target.h - sh) / 2;
  return {
    x: Math.min(1, Math.max(0, (x * target.w - ox) / sw)),
    y: Math.min(1, Math.max(0, (y * target.h - oy) / sh)),
  };
}

export interface OutpaintOptions {
  blur: number;
  fade: number;
}

function drawMirroredTiles(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  targetW: number,
  targetH: number,
): void {
  const sw = Math.max(1, source.width);
  const sh = Math.max(1, source.height);

  for (let row = -1; row * sh < targetH; row += 1) {
    for (let column = -1; column * sw < targetW; column += 1) {
      const x = column * sw;
      const y = row * sh;
      const flipX = Math.abs(column) % 2 === 1;
      const flipY = Math.abs(row) % 2 === 1;

      ctx.save();
      ctx.translate(x + (flipX ? sw : 0), y + (flipY ? sh : 0));
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      ctx.drawImage(source, 0, 0, sw, sh);
      ctx.restore();
    }
  }
}

function drawFadeBands(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  sourceW: number,
  sourceH: number,
  alpha: number,
): void {
  if (alpha <= 0) return;

  const left = x;
  const right = x + w;
  const top = y;
  const bottom = y + h;
  const centerLeft = x + (w - sourceW) / 2;
  const centerRight = centerLeft + sourceW;
  const centerTop = y + (h - sourceH) / 2;
  const centerBottom = centerTop + sourceH;

  ctx.save();
  ctx.fillStyle = '#000';

  if (centerLeft > left) {
    const gradient = ctx.createLinearGradient(centerLeft, 0, left, 0);
    gradient.addColorStop(0, `rgba(0,0,0,${alpha})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(left, top, centerLeft - left, h);
  }

  if (right > centerRight) {
    const gradient = ctx.createLinearGradient(centerRight, 0, right, 0);
    gradient.addColorStop(0, `rgba(0,0,0,${alpha})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(centerRight, top, right - centerRight, h);
  }

  if (centerTop > top) {
    const gradient = ctx.createLinearGradient(0, centerTop, 0, top);
    gradient.addColorStop(0, `rgba(0,0,0,${alpha})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(left, top, w, centerTop - top);
  }

  if (bottom > centerBottom) {
    const gradient = ctx.createLinearGradient(0, centerBottom, 0, bottom);
    gradient.addColorStop(0, `rgba(0,0,0,${alpha})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(left, centerBottom, w, bottom - centerBottom);
  }

  ctx.restore();
}

export function renderOutpaint(
  source: HTMLCanvasElement,
  ratioId: OutpaintRatioId,
  opts: OutpaintOptions,
): HTMLCanvasElement | null {
  const sw = source.width;
  const sh = source.height;
  const target = outpaintTargetSize(sw, sh, ratioId);
  if (!target) return null;

  const canvas = document.createElement('canvas');
  canvas.width = target.w;
  canvas.height = target.h;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể tạo Canvas 2D.');

  const edgeCanvas = document.createElement('canvas');
  edgeCanvas.width = sw;
  edgeCanvas.height = sh;
  const edgeCtx = edgeCanvas.getContext('2d');
  if (!edgeCtx) throw new Error('Không thể tạo Canvas 2D.');

  edgeCtx.drawImage(source, 0, 0);
  const edgeImage = edgeCtx.getImageData(0, 0, sw, sh).data;
  const sums = [0, 0, 0];
  let count = 0;

  const addPixel = (x: number, y: number): void => {
    const index = (y * sw + x) * 4;
    sums[0] += edgeImage[index];
    sums[1] += edgeImage[index + 1];
    sums[2] += edgeImage[index + 2];
    count += 1;
  };

  for (let x = 0; x < sw; x += 1) {
    addPixel(x, 0);
    if (sh > 1) addPixel(x, sh - 1);
  }
  for (let y = 1; y < sh - 1; y += 1) {
    addPixel(0, y);
    if (sw > 1) addPixel(sw - 1, y);
  }

  const color = sums.map((sum) => Math.round(sum / Math.max(1, count)));
  ctx.fillStyle = `rgb(${color[0]} ${color[1]} ${color[2]})`;
  ctx.fillRect(0, 0, target.w, target.h);

  ctx.save();
  const blurPx = Math.max(
    2,
    (Math.max(0, Math.min(100, opts.blur)) / 100) *
      Math.min(target.w, target.h) *
      0.06 +
      2,
  );
  ctx.filter = `blur(${blurPx}px) saturate(0.82) brightness(1.03)`;
  drawMirroredTiles(ctx, source, target.w, target.h);
  ctx.restore();

  const ox = (target.w - sw) / 2;
  const oy = (target.h - sh) / 2;
  ctx.drawImage(source, ox, oy);

  drawFadeBands(
    ctx,
    0,
    0,
    target.w,
    target.h,
    sw,
    sh,
    (Math.max(0, Math.min(100, opts.fade)) / 100) * 0.5,
  );

  return canvas;
}
