/* Cắt / xoay / straighten — port từ ref engine/crop.ts (VÒNG 10).
 * Ghi chú: bản port do điều phối viên viết trực tiếp từ ref (gpt-6.2-astra
 * đang bị 429 cooldown ~7 phút lúc gọi; đã thử nhiều lần trong đêm).
 * KHÁC REF: CropState của Mê Ảnh lưu theo ẢNH GỐC (trước xoay/lật), còn ref
 * lưu theo ảnh đã xoay — nên các hàm tỉ lệ làm việc trên tọa độ ảnh gốc,
 * và thêm hàm ánh xạ điểm qua xoay/lật để kéo khung trên canvas.
 */

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FULL_CROP: CropRect = { x: 0, y: 0, w: 1, h: 1 };

/** Cạnh crop nhỏ nhất cho phép, theo tỉ lệ cạnh ảnh. */
export const MIN_CROP_EDGE = 0.02;

export interface CropRatio {
  id: string;
  label: string;
  /** width / height (pixel), null = tự do. */
  ratio: number | null;
}

export const CROP_RATIOS: CropRatio[] = [
  { id: 'free', label: 'Tự do', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
];

/** Kích thước bounding-box của ảnh w×h xoay deg độ. */
export function rotatedSize(w: number, h: number, deg: number): { w: number; h: number } {
  const rad = (Math.abs(deg) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    w: Math.max(1, Math.round(w * cos + h * sin)),
    h: Math.max(1, Math.round(w * sin + h * cos)),
  };
}

/**
 * Vẽ `source` xoay deg độ (quanh tâm) lên canvas mới cỡ bounding-box đã xoay.
 * Góc trống trong suốt — ảnh xoay không bịa pixel ngoài nó.
 */
export function renderRotated(
  source: HTMLImageElement | HTMLCanvasElement,
  deg: number,
): HTMLCanvasElement {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const { w, h } = rotatedSize(sw, sh, deg);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(w / 2, h / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(source, -sw / 2, -sh / 2, sw, sh);
  return canvas;
}

/** Kẹp rect crop vào trong hình vuông đơn vị, ép cạnh tối thiểu. */
export function clampCropRect(r: CropRect): CropRect {
  const w = Math.min(1, Math.max(MIN_CROP_EDGE, r.w));
  const h = Math.min(1, Math.max(MIN_CROP_EDGE, r.h));
  const x = Math.min(1 - w, Math.max(0, r.x));
  const y = Math.min(1 - h, Math.max(0, r.y));
  return { x, y, w, h };
}

/**
 * Rect lớn nhất có tỉ lệ cho trước, nằm giữa ảnh.
 * `ratio` là width/height theo PIXEL; `imgW`/`imgH` là kích thước ảnh gốc.
 */
export function largestRectForRatio(
  ratio: number | null,
  imgW: number,
  imgH: number,
): CropRect {
  if (!ratio || imgW <= 0 || imgH <= 0) return { ...FULL_CROP };
  const imgRatio = imgW / imgH;
  let w: number;
  let h: number;
  if (ratio >= imgRatio) {
    w = 1;
    h = (imgW / ratio) / imgH;
  } else {
    h = 1;
    w = (imgH * ratio) / imgW;
  }
  return clampCropRect({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
}

/** Đổi rect về đúng tỉ lệ cho trước, giữ tâm. Null ratio = giữ nguyên. */
export function applyRatioToRect(
  r: CropRect,
  ratio: number | null,
  imgW: number,
  imgH: number,
): CropRect {
  if (!ratio || imgW <= 0 || imgH <= 0) return clampCropRect(r);
  const ratioFrac = (ratio * imgH) / imgW;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  let w = r.w;
  let h = w / ratioFrac;
  if (h > r.h) {
    h = r.h;
    w = h * ratioFrac;
  }
  if (w > 1) {
    w = 1;
    h = 1 / ratioFrac;
  }
  if (h > 1) {
    h = 1;
    w = ratioFrac;
  }
  return clampCropRect({ x: cx - w / 2, y: cy - h / 2, w, h });
}

/** True khi transform làm thay đổi ảnh (crop/xoay/lật). */
export function hasCropChange(crop: CropRect, rotateDeg: number, flipH: boolean): boolean {
  return (
    rotateDeg !== 0 ||
    flipH ||
    crop.x > 0.001 ||
    crop.y > 0.001 ||
    crop.w < 0.999 ||
    crop.h < 0.999
  );
}

export interface Pt {
  x: number;
  y: number;
}

/**
 * Ánh xạ điểm từ tọa độ ảnh gốc sang tọa độ hiển thị sau xoay/lật
 * (thứ tự như buildStage: lật ngang trước, rồi xoay quanh tâm).
 */
export function rotateFlipPoint(p: Pt, rotate: number, flipH: boolean): Pt {
  let { x, y } = p;
  if (flipH) x = 1 - x;
  const rot = ((rotate % 360) + 360) % 360;
  if (rot === 90) return { x: 1 - y, y: x };
  if (rot === 180) return { x: 1 - x, y: 1 - y };
  if (rot === 270) return { x: y, y: 1 - x };
  return { x, y };
}

/** Ánh xạ ngược: từ tọa độ hiển thị về tọa độ ảnh gốc. */
export function inverseRotateFlipPoint(p: Pt, rotate: number, flipH: boolean): Pt {
  let { x, y } = p;
  const rot = ((rotate % 360) + 360) % 360;
  if (rot === 90) {
    const t = x;
    x = y;
    y = 1 - t;
  } else if (rot === 180) {
    x = 1 - x;
    y = 1 - y;
  } else if (rot === 270) {
    const t = x;
    x = 1 - y;
    y = t;
  }
  if (flipH) x = 1 - x;
  return { x, y };
}

/** 4 góc crop (TL, TR, BR, BL) theo tọa độ hiển thị sau xoay/lật. */
export function cropCornersToDisplay(
  crop: CropRect,
  rotate: number,
  flipH: boolean,
): [Pt, Pt, Pt, Pt] {
  return [
    rotateFlipPoint({ x: crop.x, y: crop.y }, rotate, flipH),
    rotateFlipPoint({ x: crop.x + crop.w, y: crop.y }, rotate, flipH),
    rotateFlipPoint({ x: crop.x + crop.w, y: crop.y + crop.h }, rotate, flipH),
    rotateFlipPoint({ x: crop.x, y: crop.y + crop.h }, rotate, flipH),
  ];
}

/** Kẹp góc straighten về ±45°. */
export function clampStraighten(deg: number): number {
  return Math.max(-45, Math.min(45, deg));
}

/**
 * Ánh xạ điểm từ tọa độ ảnh gốc (chuẩn hoá 0..1) sang tọa độ hiển thị trên
 * stage (chuẩn hoá 0..1) — cùng phép biến đổi như buildStage: lật ngang,
 * rồi xoay (rotate + straighten) quanh tâm, canvas đầu ra là bounding-box.
 * Dùng để vẽ khung crop / điểm neo lên canvas preview.
 */
export function basePointToDisplay(
  p: Pt,
  imgW: number,
  imgH: number,
  rotate: number,
  flipH: boolean,
  straighten: number,
): Pt {
  const rot = ((rotate % 360) + 360) % 360;
  const totalDeg = rot + straighten;
  const rad = (totalDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const { w: outW, h: outH } = rotatedSize(imgW, imgH, totalDeg);
  let dx = p.x * imgW - imgW / 2;
  const dy = p.y * imgH - imgH / 2;
  if (flipH) dx = -dx;
  const qx = dx * cos - dy * sin;
  const qy = dx * sin + dy * cos;
  return { x: (qx + outW / 2) / outW, y: (qy + outH / 2) / outH };
}

/** Ánh xạ ngược: từ tọa độ hiển thị trên stage về tọa độ ảnh gốc. */
export function displayPointToBase(
  p: Pt,
  imgW: number,
  imgH: number,
  rotate: number,
  flipH: boolean,
  straighten: number,
): Pt {
  const rot = ((rotate % 360) + 360) % 360;
  const totalDeg = rot + straighten;
  const rad = (totalDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const { w: outW, h: outH } = rotatedSize(imgW, imgH, totalDeg);
  const qx = p.x * outW - outW / 2;
  const qy = p.y * outH - outH / 2;
  let dx = qx * cos + qy * sin;
  const dy = -qx * sin + qy * cos;
  if (flipH) dx = -dx;
  return { x: (dx + imgW / 2) / imgW, y: (dy + imgH / 2) / imgH };
}
