// Smart Selection — port từ ref engine/smartSelection.ts (GAP-25, VÒNG 20).
// Chọn vùng NGƯỜI (tóc + da + quần áo) bằng model selfie_multiclass đã có
// (dùng lại segmenter của hair.ts — local-first + cache), rồi di chuyển /
// thu phóng / xoá / đổi màu vùng đã chọn.
//
// GIỚI HẠN PHẢI NÓI RÕ VỚI NGƯỜI DÙNG (ghi trong UI panel Chọn vùng):
// chỉ chọn được NGƯỜI — model selfie_multiclass không có class "đồ vật
// tùy ý". Muốn chọn đúng một cái túi, một chiếc xe... cần model SAM,
// không chạy được kiểu này trên web client. Vùng bị dời/xóa để lại "lỗ":
// bản client lấp bằng inpaint 2 giai đoạn (diffusion + patch), fallback
// sang nền làm mờ (blur) khi mask gần kín ảnh hoặc không tạo được stroke.
//
// Bản nháp do crew --model auto (gemini-robotics-er-2-preview, run
// 20261208-011847, 37,7s) viết; điều phối viên sửa 5 chỗ cho khớp interface
// ref: recolor dùng color hex string (không phải {r,g,b}), maskBounds trả
// tọa độ chuẩn hoá 0..1 (không phải pixel), snapshot/restore làm việc với
// canvas (không phải ImageData + throw), maskCoverage ngưỡng > 0.5,
// move làm tròn dx/dy về pixel nguyên (bản nháp dùng float làm chỉ số
// Float32Array sẽ ra undefined và bỏ qua pixel).

import { ensurePersonSegmentation, personMaskFrom, warmupPersonSegmentation } from './hair';
import { inpaintImageData, type InpaintStroke } from './inpaint';

export interface SelectionMask {
  /** Confidence 0..1, kích thước = width×height (khớp ảnh nguồn hoặc mask gốc). */
  data: Float32Array;
  width: number;
  height: number;
}

export type SelectionEdit =
  | { type: 'move'; dx: number; dy: number } // pixel, theo canvas gốc
  | { type: 'scale'; factor: number; cx: number; cy: number } // tâm (px), factor > 0
  | { type: 'delete' }
  | { type: 'recolor'; color: string; intensity: number }; // intensity 0..100

function lumOf(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function hexToRgb01(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const v = parseInt(full, 16);
  if (!Number.isFinite(v)) return [0, 0, 0];
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

/** Downscale RGB về 1/factor bằng box-average thuần Float32Array. */
function downscaleRgbFloat(img: ImageData, factor: number = 16): { data: Float32Array; w: number; h: number } {
  const sw = img.width;
  const sh = img.height;
  const dw = Math.max(1, Math.floor(sw / factor));
  const dh = Math.max(1, Math.floor(sh / factor));
  const out = new Float32Array(dw * dh * 3);
  for (let dy = 0; dy < dh; dy++) {
    const syStart = Math.floor(dy * (sh / dh));
    const syEnd = Math.floor((dy + 1) * (sh / dh));
    for (let dx = 0; dx < dw; dx++) {
      const sxStart = Math.floor(dx * (sw / dw));
      const sxEnd = Math.floor((dx + 1) * (sw / dw));
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;
      for (let sy = syStart; sy < syEnd; sy++) {
        for (let sx = sxStart; sx < sxEnd; sx++) {
          const idx = (sy * sw + sx) * 4;
          rSum += img.data[idx]!;
          gSum += img.data[idx + 1]!;
          bSum += img.data[idx + 2]!;
          count++;
        }
      }
      const outIdx = (dy * dw + dx) * 3;
      if (count > 0) {
        out[outIdx] = rSum / count;
        out[outIdx + 1] = gSum / count;
        out[outIdx + 2] = bSum / count;
      }
    }
  }
  return { data: out, w: dw, h: dh };
}

/** Upscale RGB float về (dw×dh) bằng bilinear thuần Float32Array. */
function upscaleRgbFloat(small: Float32Array, sw: number, sh: number, dw: number, dh: number): Float32Array {
  const out = new Float32Array(dw * dh * 3);
  for (let y = 0; y < dh; y++) {
    const sy = (y + 0.5) * (sh / dh) - 0.5;
    const y0 = Math.floor(sy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < dw; x++) {
      const sx = (x + 0.5) * (sw / dw) - 0.5;
      const x0 = Math.floor(sx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const fx = sx - x0;
      const y0c = Math.max(0, y0);
      const x0c = Math.max(0, x0);
      const idx00 = (y0c * sw + x0c) * 3;
      const idx10 = (y0c * sw + x1) * 3;
      const idx01 = (y1 * sw + x0c) * 3;
      const idx11 = (y1 * sw + x1) * 3;
      const outIdx = (y * dw + x) * 3;
      for (let c = 0; c < 3; c++) {
        const p00 = small[idx00 + c]!;
        const p10 = small[idx10 + c]!;
        const p01 = small[idx01 + c]!;
        const p11 = small[idx11 + c]!;
        out[outIdx + c] = (1 - fy) * ((1 - fx) * p00 + fx * p10) + fy * ((1 - fx) * p01 + fx * p11);
      }
    }
  }
  return out;
}

/** Tạo một stroke cho mỗi ô có mask > 0.05, kể cả viền feather. */
function selectionMaskToStrokes(mask: SelectionMask): InpaintStroke[] {
  const { data, width, height } = mask;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!(data[y * width + x]! > 0.05)) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < minX) return [];

  const shortSide = Math.min(width, height);
  const step = Math.min(shortSide, Math.max(6, Math.round(shortSide / 48)));
  const r = (Math.SQRT2 * step / 2 + 1) / shortSide;
  const strokes: InpaintStroke[] = [];
  for (let y = minY; y <= maxY; y += step) {
    const top = Math.min(y, height - step);
    for (let x = minX; x <= maxX; x += step) {
      const left = Math.min(x, width - step);
      let occupied = false;
      for (let sy = top; sy < top + step && !occupied; sy++) {
        for (let sx = left; sx < left + step; sx++) {
          if (data[sy * width + sx]! > 0.05) {
            occupied = true;
            break;
          }
        }
      }
      if (occupied) strokes.push({
        x: (left + step / 2) / width,
        y: (top + step / 2) / height,
        r,
      });
    }
  }
  return strokes;
}

/**
 * Áp 1 edit lên vùng chọn, sửa IN-PLACE trên img (không DOM — test được
 * bằng Node). Lõi thuần của applySelectionEdit trong ref.
 *
 * - recolor: nhuộm giữ độ sáng (luminance-preserving, giống nhuộm tóc).
 * - move/scale/delete: cắt vùng chọn ra layer riêng, lấp "lỗ" bằng inpaint
 *   2 giai đoạn (diffusion + patch), fallback blur khi mask gần kín ảnh
 *   hoặc không có stroke, rồi dán layer lại (delete thì chỉ lấp lỗ).
 */
export function applySelectionEditImageData(img: ImageData, mask: SelectionMask, edit: SelectionEdit): void {
  if (mask.width !== img.width || mask.height !== img.height) return;
  const { width, height } = img;

  if (edit.type === 'recolor') {
    const [cr, cg, cb] = hexToRgb01(edit.color);
    const k = Math.min(1, Math.max(0, edit.intensity / 100));
    if (k <= 0) return;
    const dyeLum = Math.max(0.04, lumOf(cr, cg, cb));
    for (let i = 0; i < width * height; i++) {
      const m = mask.data[i]! * k;
      if (m <= 0.01) continue;
      const idx = i * 4;
      const r = img.data[idx]! / 255;
      const g = img.data[idx + 1]! / 255;
      const b = img.data[idx + 2]! / 255;
      const lum = lumOf(r, g, b);
      const s = lum / dyeLum;
      img.data[idx] = Math.min(255, Math.max(0, (r + (Math.min(1, cr * s) - r) * m) * 255));
      img.data[idx + 1] = Math.min(255, Math.max(0, (g + (Math.min(1, cg * s) - g) * m) * 255));
      img.data[idx + 2] = Math.min(255, Math.max(0, (b + (Math.min(1, cb * s) - b) * m) * 255));
    }
    return;
  }

  // move / scale / delete: giữ lại layer gốc trước khi lấp lỗ.
  const layerR = new Float32Array(width * height);
  const layerG = new Float32Array(width * height);
  const layerB = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    layerR[i] = img.data[idx]!;
    layerG[i] = img.data[idx + 1]!;
    layerB[i] = img.data[idx + 2]!;
  }

  // Mask gần kín ảnh không còn đủ mẫu nền cho inpaint.
  const strokes = maskCoverage(mask) > 0.9 ? [] : selectionMaskToStrokes(mask);
  if (strokes.length > 0) {
    inpaintImageData(img, strokes);
  } else {
    // Fallback: giữ đường blur cũ, chỉ đè lên mask > 0.05 với viền feather.
    const small = downscaleRgbFloat(img, 16);
    const blurred = upscaleRgbFloat(small.data, small.w, small.h, width, height);
    for (let i = 0; i < width * height; i++) {
      const m = mask.data[i]!;
      if (m > 0.05) {
        const idx = i * 4;
        const bIdx = i * 3;
        img.data[idx] = img.data[idx]! * (1 - m) + blurred[bIdx]! * m;
        img.data[idx + 1] = img.data[idx + 1]! * (1 - m) + blurred[bIdx + 1]! * m;
        img.data[idx + 2] = img.data[idx + 2]! * (1 - m) + blurred[bIdx + 2]! * m;
      }
    }
  }

  if (edit.type === 'delete') return;

  if (edit.type === 'move') {
    const dx = Math.round(edit.dx);
    const dy = Math.round(edit.dy);
    if (dx === 0 && dy === 0) return;
    const tempImg = new Uint8ClampedArray(img.data);
    for (let y = 0; y < height; y++) {
      const srcY = y - dy;
      if (srcY < 0 || srcY >= height) continue;
      for (let x = 0; x < width; x++) {
        const srcX = x - dx;
        if (srcX < 0 || srcX >= width) continue;
        const srcIdx = srcY * width + srcX;
        const m = mask.data[srcIdx]!;
        if (m > 0.05) {
          const destIdx = (y * width + x) * 4;
          tempImg[destIdx] = tempImg[destIdx]! * (1 - m) + layerR[srcIdx]! * m;
          tempImg[destIdx + 1] = tempImg[destIdx + 1]! * (1 - m) + layerG[srcIdx]! * m;
          tempImg[destIdx + 2] = tempImg[destIdx + 2]! * (1 - m) + layerB[srcIdx]! * m;
        }
      }
    }
    img.data.set(tempImg);
    return;
  }

  // scale: dán layer đã thu/phóng quanh tâm (cx, cy), bilinear.
  const f = Math.max(0.05, edit.factor);
  const cx = edit.cx;
  const cy = edit.cy;
  const tempImg = new Uint8ClampedArray(img.data);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const srcX = cx + (x - cx) / f;
      const srcY = cy + (y - cy) / f;
      if (srcX < 0 || srcX >= width - 1 || srcY < 0 || srcY >= height - 1) continue;
      const x0 = Math.floor(srcX);
      const y0 = Math.floor(srcY);
      const fx = srcX - x0;
      const fy = srcY - y0;
      const i00 = y0 * width + x0;
      const i10 = i00 + 1;
      const i01 = i00 + width;
      const i11 = i01 + 1;
      const m =
        (1 - fy) * ((1 - fx) * mask.data[i00]! + fx * mask.data[i10]!) +
        fy * ((1 - fx) * mask.data[i01]! + fx * mask.data[i11]!);
      if (m > 0.05) {
        const r =
          (1 - fy) * ((1 - fx) * layerR[i00]! + fx * layerR[i10]!) +
          fy * ((1 - fx) * layerR[i01]! + fx * layerR[i11]!);
        const g =
          (1 - fy) * ((1 - fx) * layerG[i00]! + fx * layerG[i10]!) +
          fy * ((1 - fx) * layerG[i01]! + fx * layerG[i11]!);
        const b =
          (1 - fy) * ((1 - fx) * layerB[i00]! + fx * layerB[i10]!) +
          fy * ((1 - fx) * layerB[i01]! + fx * layerB[i11]!);
        const destIdx = (y * width + x) * 4;
        tempImg[destIdx] = tempImg[destIdx]! * (1 - m) + r * m;
        tempImg[destIdx + 1] = tempImg[destIdx + 1]! * (1 - m) + g * m;
        tempImg[destIdx + 2] = tempImg[destIdx + 2]! * (1 - m) + b * m;
      }
    }
  }
  img.data.set(tempImg);
}

/**
 * Áp 1 edit lên vùng chọn, trả canvas MỚI (canvas gốc không đổi —
 * caller giữ bản gốc làm snapshot undo). Đúng chữ ký ref.
 */
export function applySelectionEdit(
  canvas: HTMLCanvasElement,
  mask: SelectionMask,
  edit: SelectionEdit,
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const octx = out.getContext('2d');
  if (!octx) return out;
  octx.drawImage(canvas, 0, 0);
  if (mask.width !== canvas.width || mask.height !== canvas.height) return out;
  const img = octx.getImageData(0, 0, canvas.width, canvas.height);
  applySelectionEditImageData(img, mask, edit);
  octx.putImageData(img, 0, 0);
  return out;
}

/** Tỉ lệ pixel có confidence > 0.5 (0..1). */
export function maskCoverage(mask: SelectionMask): number {
  let n = 0;
  for (let i = 0; i < mask.data.length; i++) if (mask.data[i]! > 0.5) n++;
  return n / Math.max(1, mask.data.length);
}

/** Bounding box vùng chọn, chuẩn hoá 0..1; null khi mask rỗng. */
export function maskBounds(mask: SelectionMask): { x: number; y: number; w: number; h: number } | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      if (mask.data[y * mask.width + x]! > 0.4) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
  }
  if (!isFinite(x0)) return null;
  return {
    x: x0 / mask.width,
    y: y0 / mask.height,
    w: (x1 - x0 + 1) / mask.width,
    h: (y1 - y0 + 1) / mask.height,
  };
}

/** Resample mask về (w×h) bằng bilinear thuần Float32Array, không DOM. */
export function resampleSelectionMask(mask: SelectionMask, w: number, h: number): SelectionMask {
  const data = new Float32Array(w * h);
  const sw = mask.width;
  const sh = mask.height;
  for (let y = 0; y < h; y++) {
    const sy = (y + 0.5) * (sh / h) - 0.5;
    const y0 = Math.floor(sy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < w; x++) {
      const sx = (x + 0.5) * (sw / w) - 0.5;
      const x0 = Math.floor(sx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const fx = sx - x0;
      const p00 = mask.data[Math.max(0, y0) * sw + Math.max(0, x0)]!;
      const p10 = mask.data[Math.max(0, y0) * sw + x1]!;
      const p01 = mask.data[y1 * sw + Math.max(0, x0)]!;
      const p11 = mask.data[y1 * sw + x1]!;
      data[y * w + x] = (1 - fy) * ((1 - fx) * p00 + fx * p10) + fy * ((1 - fx) * p01 + fx * p11);
    }
  }
  return { width: w, height: h, data };
}

/** Warm up segmenter (gọi khi mở panel Chọn vùng). Dùng lại segmenter tóc. */
export function preloadSmartSelection(): void {
  warmupPersonSegmentation();
}

/**
 * Segment người trong `source` thành mask 0..1 (gộp class 1..4:
 * tóc + da thân + da mặt + quần áo). Trả mask ở kích thước gốc của
 * segmenter (256×256) — caller resample về kích thước cần dùng bằng
 * resampleSelectionMask. Trả null khi không load được model hoặc
 * không thấy người (coverage < 0.5%).
 */
export async function segmentPerson(
  source: HTMLCanvasElement,
  srcKey?: string,
): Promise<SelectionMask | null> {
  const result = await ensurePersonSegmentation(source, srcKey);
  if (!result || !result.masks || result.masks.length === 0) return null;
  const merged = personMaskFrom(result);
  const mask: SelectionMask = { width: result.width, height: result.height, data: merged };
  if (maskCoverage(mask) < 0.005) return null;
  return mask;
}

/** Bản sao canvas (dùng làm snapshot cho undo: giữ 1 bản trước edit). */
export function snapshotCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  const ctx = copy.getContext('2d');
  if (ctx) ctx.drawImage(canvas, 0, 0);
  return copy;
}

/** Khôi phục canvas từ snapshot (undo 1 bước: vẽ đè toàn bộ). */
export function restoreCanvas(canvas: HTMLCanvasElement, snap: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(snap, 0, 0);
}
