/* Chỉnh phối cảnh 4 điểm — port từ ref engine/perspective.ts (VÒNG 10).
 * Ghi chú: bản port do điều phối viên viết trực tiếp từ ref (gpt-6.2-astra
 * đang bị 429 cooldown lúc gọi; đã thử nhiều lần trong đêm).
 * Homography H giải từ 4 góc đích (đã kéo) -> 4 góc nguồn (tái dùng
 * homographyFromPoints trong warp2d.ts), rồi backward-map từng pixel đích
 * về nguồn bằng bilinear + clamp mép (warpCanvas). Pixel lấy mẫu ngoài biên
 * ảnh gốc sẽ lấy màu mép gần nhất (smear) nên không bao giờ có lỗ trống.
 */

import { applyHomography, homographyFromPoints, warpCanvas, type Pt2 } from './warp2d';

export interface PerspectiveCorners {
  nw: Pt2;
  ne: Pt2;
  se: Pt2;
  sw: Pt2;
}

/** 4 góc chưa kéo — toàn ảnh. Tọa độ chuẩn hóa 0..1. */
export const DEFAULT_CORNERS: PerspectiveCorners = {
  nw: { x: 0, y: 0 },
  ne: { x: 1, y: 0 },
  se: { x: 1, y: 1 },
  sw: { x: 0, y: 1 },
};

export const CORNER_ORDER: (keyof PerspectiveCorners)[] = ['nw', 'ne', 'se', 'sw'];

/** True khi có ít nhất 1 góc đã kéo khỏi vị trí gốc. */
export function hasPerspectiveChange(corners: PerspectiveCorners): boolean {
  return CORNER_ORDER.some((k) => {
    const c = corners[k];
    const d = DEFAULT_CORNERS[k];
    return Math.abs(c.x - d.x) > 0.001 || Math.abs(c.y - d.y) > 0.001;
  });
}

/**
 * Warp phối cảnh: trả về canvas mới cùng kích thước với `source`.
 * `corners` là vị trí 4 góc ĐÍCH (đã kéo) theo tọa độ chuẩn hóa 0..1.
 * Trả về null khi homography suy biến (4 góc thẳng hàng / trùng nhau).
 */
export function applyPerspectiveWarp(
  source: HTMLCanvasElement | HTMLImageElement,
  corners: PerspectiveCorners,
): HTMLCanvasElement | null {
  const w = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth;
  const h = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight;
  if (w <= 0 || h <= 0) return null;
  if (!hasPerspectiveChange(corners)) {
    // Không đổi gì: trả bản sao để caller dùng như thường.
    const copy = document.createElement('canvas');
    copy.width = w;
    copy.height = h;
    const ctx = copy.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0);
    return copy;
  }
  const dst: Pt2[] = CORNER_ORDER.map((k) => ({
    x: corners[k].x * w,
    y: corners[k].y * h,
  }));
  const src: Pt2[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  // Inverse map: điểm đích -> điểm nguồn.
  const H = homographyFromPoints(dst, src);
  if (!H) return null;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0);
  warpCanvas(out, (x, y) => {
    const s = applyHomography(H, x, y);
    return { sx: s.x, sy: s.y };
  });
  return out;
}
