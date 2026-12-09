/* Quét tài liệu (Document Scanner) — VÒNG 40 (F5).
 *
 * Meitu bản PC có "Document Scanner": ảnh tài liệu thành scan HD
 * (MEITU-COMPARISON-39 §5, nguồn thứ cấp S3/S4). Bản Mê Ảnh là bản
 * gần đúng chạy hoàn toàn client, KHÔNG phải AI của Meitu:
 *  - phát hiện 4 góc bằng HEURISTIC (ngưỡng Otsu + thành phần liên thông
 *    lớn nhất + 4 điểm cực trị), không phải ML;
 *  - warp phối cảnh về hình chữ nhật bằng homography có sẵn
 *    (homographyFromPoints trong warp2d.ts — cùng lõi mà
 *    perspective.ts/applyPerspectiveWarp dùng; applyPerspectiveWarp
 *    ánh xạ hình chữ nhật -> tứ giác, còn quét tài liệu cần chiều
 *    ngược lại tứ giác -> hình chữ nhật nên dùng trực tiếp lõi
 *    homography với thứ tự điểm đảo lại);
 *  - tăng chất lượng scan: grayscale + chuẩn hoá nền (nhân với hệ số
 *    255/nền-ước-lượng, kẹp ≤ 2.0 để không khuếch đại nhiễu vùng tối)
 *    + kéo giãn tương phản theo phân vị 1–99% tính trên vùng trong
 *    (bỏ 2% biên).
 *
 * Giới hạn (ghi rõ cho người dùng, panel nhắc lại):
 *  - heuristic sai nặng khi nền sáng, có vật sáng khác trong khung,
 *    tài liệu xoay ~45°, bị cắt mép, hoặc có tay che góc — khi đó
 *    detect trả null và người dùng kéo tay 4 góc (luôn có sẵn).
 *  - khử bóng bằng blur lớn có thể tạo quầng nhẹ quanh chữ đậm.
 *
 * Thiết kế đã qua review Kado (crew FreeLLMAPI, run 20261208-185742):
 *  lọc thành phần liên thông lớn nhất trước khi lấy cực trị, validate
 *  tứ giác lồi/diện tích/cạnh tối thiểu, guard homography suy biến,
 *  biên warp trả trắng (không đen), phân vị tính trên vùng trong.
 */

import { applyHomography, homographyFromPoints, type Pt2 } from './warp2d';
import {
  DEFAULT_CORNERS,
  type PerspectiveCorners,
} from './perspective';

export type { PerspectiveCorners };
export { DEFAULT_CORNERS };

/** Trạng thái Quét tài liệu trong EditState (vòng 40). */
export interface DocScanState {
  /** 4 góc đã chốt (chuẩn hoá 0..1); null = chưa phát hiện/chưa kéo. */
  corners: PerspectiveCorners | null;
  /** Bật tăng chất lượng scan (grayscale + khử bóng + kéo tương phản). */
  enhance: boolean;
  /** Bật khử bóng (chuẩn hoá nền); tắt thì chỉ grayscale + kéo tương phản. */
  shadowRemove: boolean;
  /** Tỉ lệ ảnh ra: 'a4' = 210:297, 'auto' = giữ tỉ lệ tứ giác. */
  ratio: 'a4' | 'auto';
  /** Định dạng xuất. */
  format: 'png' | 'jpg';
}

export const DEFAULT_DOCSCAN_STATE: DocScanState = {
  corners: null,
  enhance: true,
  shadowRemove: true,
  ratio: 'a4',
  format: 'png',
};

/** Cạnh dài tối đa của ảnh đích (đủ nét in A4, nhẹ trên iPhone 11). */
export const DOCSCAN_MAX_SIDE = 1400;
/** Cạnh dài tối đa lúc phát hiện góc (downscale để BFS nhanh). */
export const DOCSCAN_DETECT_MAX_SIDE = 256;

const CORNER_KEYS: (keyof PerspectiveCorners)[] = ['nw', 'ne', 'se', 'sw'];

function grayAt(data: Uint8ClampedArray, i: number): number {
  return 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
}

/** Ngưỡng Otsu trên ảnh xám (trả 0..255). */
export function otsuThreshold(gray: Uint8Array): number {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]!]! += 1;
  const total = gray.length;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t]!;
  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let thr = 127;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]!;
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t]!;
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar) {
      maxVar = between;
      thr = t;
    }
  }
  return thr;
}

function cross(o: Pt2, a: Pt2, b: Pt2): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Diện tích tứ giác (công thức dây giày), đơn vị px². */
export function quadAreaPx(c: PerspectiveCorners, w: number, h: number): number {
  const pts = CORNER_KEYS.map((k) => ({ x: c[k].x * w, y: c[k].y * h }));
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % 4]!;
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

/** True khi 4 góc tạo tứ giác lồi, đủ lớn, không có cạnh quá ngắn. */
export function isValidQuad(c: PerspectiveCorners, w: number, h: number): boolean {
  const pts = CORNER_KEYS.map((k) => ({ x: c[k].x * w, y: c[k].y * h }));
  // Lồi: 4 tích chéo cùng dấu, không ~0.
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const cr = cross(pts[i]!, pts[(i + 1) % 4]!, pts[(i + 2) % 4]!);
    if (Math.abs(cr) < 1e-6) return false;
    if (sign === 0) sign = Math.sign(cr);
    else if (Math.sign(cr) !== sign) return false;
  }
  // Diện tích ≥ 10% ảnh.
  if (quadAreaPx(c, w, h) < 0.1 * w * h) return false;
  // Cạnh ngắn nhất ≥ 5% cạnh nhỏ của ảnh.
  const minSide = Math.min(w, h);
  for (let i = 0; i < 4; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % 4]!;
    if (Math.hypot(b.x - a.x, b.y - a.y) < 0.05 * minSide) return false;
  }
  return true;
}

/**
 * Tự phát hiện 4 góc tài liệu (heuristic, KHÔNG phải ML).
 * Trả null khi không tìm được tứ giác hợp lệ (panel báo người dùng kéo tay).
 * Ảnh rỗng / toàn 1 màu / kích thước ≤ 0 → null, không throw.
 */
export function detectDocumentCorners(
  data: Uint8ClampedArray,
  w: number,
  h: number,
): PerspectiveCorners | null {
  try {
    if (!data || w <= 0 || h <= 0 || data.length < w * h * 4) return null;
    // Downscale để BFS nhanh (giữ tỉ lệ).
    const scale = Math.min(1, DOCSCAN_DETECT_MAX_SIDE / Math.max(w, h));
    const dw = Math.max(1, Math.round(w * scale));
    const dh = Math.max(1, Math.round(h * scale));
    const gray = new Uint8Array(dw * dh);
    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        const sx = Math.min(w - 1, Math.floor(x / scale));
        const sy = Math.min(h - 1, Math.floor(y / scale));
        const i = (sy * w + sx) * 4;
        gray[y * dw + x] = Math.round(grayAt(data, i));
      }
    }
    const thr = otsuThreshold(gray);
    // Tài liệu sáng trên nền tối: foreground = pixel sáng hơn ngưỡng.
    // Nếu foreground quá ít/quá nhiều thì ảnh không phân tách được.
    const mask = new Uint8Array(dw * dh);
    let fg = 0;
    for (let i = 0; i < gray.length; i++) {
      if (gray[i]! > thr) {
        mask[i] = 1;
        fg += 1;
      }
    }
    if (fg < 0.08 * dw * dh || fg > 0.95 * dw * dh) return null;
    // Thành phần liên thông lớn nhất (BFS 4-hướng, iterative).
    const seen = new Uint8Array(dw * dh);
    const stack: number[] = [];
    let best: number[] = [];
    for (let s = 0; s < dw * dh; s++) {
      if (!mask[s] || seen[s]) continue;
      const comp: number[] = [];
      stack.length = 0;
      stack.push(s);
      seen[s] = 1;
      while (stack.length > 0) {
        const cur = stack.pop()!;
        comp.push(cur);
        const cx = cur % dw;
        const cy = Math.floor(cur / dw);
        if (cx > 0 && mask[cur - 1] && !seen[cur - 1]) { seen[cur - 1] = 1; stack.push(cur - 1); }
        if (cx < dw - 1 && mask[cur + 1] && !seen[cur + 1]) { seen[cur + 1] = 1; stack.push(cur + 1); }
        if (cy > 0 && mask[cur - dw] && !seen[cur - dw]) { seen[cur - dw] = 1; stack.push(cur - dw); }
        if (cy < dh - 1 && mask[cur + dw] && !seen[cur + dw]) { seen[cur + dw] = 1; stack.push(cur + dw); }
      }
      if (comp.length > best.length) best = comp;
    }
    if (best.length < 0.1 * dw * dh) return null;
    // 4 điểm cực trị của thành phần lớn nhất.
    let nw = { x: 0, y: 0 };
    let ne = { x: 0, y: 0 };
    let se = { x: 0, y: 0 };
    let sw = { x: 0, y: 0 };
    let minSum = Infinity;
    let maxDiff = -Infinity;
    let maxSum = -Infinity;
    let minDiff = Infinity;
    for (const idx of best) {
      const x = idx % dw;
      const y = Math.floor(idx / dw);
      const sum = x + y;
      const diff = x - y;
      if (sum < minSum) { minSum = sum; nw = { x, y }; }
      if (diff > maxDiff) { maxDiff = diff; ne = { x, y }; }
      if (sum > maxSum) { maxSum = sum; se = { x, y }; }
      if (diff < minDiff) { minDiff = diff; sw = { x, y }; }
    }
    // 4 góc phải phân biệt (không trùng nhau do xoay ~45°).
    const pts = [nw, ne, se, sw];
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        if (pts[i]!.x === pts[j]!.x && pts[i]!.y === pts[j]!.y) return null;
      }
    }
    const corners: PerspectiveCorners = {
      nw: { x: nw.x / dw, y: nw.y / dh },
      ne: { x: ne.x / dw, y: ne.y / dh },
      se: { x: se.x / dw, y: se.y / dh },
      sw: { x: sw.x / dw, y: sw.y / dh },
    };
    return isValidQuad(corners, dw, dh) ? corners : null;
  } catch {
    return null;
  }
}

/** Kích thước ảnh đích theo tỉ lệ chọn (cạnh dài = maxSide). */
export function docScanOutputSize(
  corners: PerspectiveCorners,
  srcW: number,
  srcH: number,
  ratio: 'a4' | 'auto',
  maxSide = DOCSCAN_MAX_SIDE,
): { w: number; h: number } {
  if (ratio === 'a4') {
    return { w: Math.round(maxSide / Math.SQRT2), h: maxSide };
  }
  const nw = { x: corners.nw.x * srcW, y: corners.nw.y * srcH };
  const ne = { x: corners.ne.x * srcW, y: corners.ne.y * srcH };
  const se = { x: corners.se.x * srcW, y: corners.se.y * srcH };
  const sw = { x: corners.sw.x * srcW, y: corners.sw.y * srcH };
  const topW = Math.hypot(ne.x - nw.x, ne.y - nw.y);
  const botW = Math.hypot(se.x - sw.x, se.y - sw.y);
  const leftH = Math.hypot(sw.x - nw.x, sw.y - nw.y);
  const rightH = Math.hypot(se.x - ne.x, se.y - ne.y);
  const avgW = Math.max(1, (topW + botW) / 2);
  const avgH = Math.max(1, (leftH + rightH) / 2);
  if (avgW >= avgH) return { w: maxSide, h: Math.max(1, Math.round((maxSide * avgH) / avgW)) };
  return { w: Math.max(1, Math.round((maxSide * avgW) / avgH)), h: maxSide };
}

function bilinear(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  y: number,
  c: number,
): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sample = (xx: number, yy: number): number => {
    const cx = Math.max(0, Math.min(w - 1, xx));
    const cy = Math.max(0, Math.min(h - 1, yy));
    return data[(cy * w + cx) * 4 + c]!;
  };
  const top = sample(x0, y0) * (1 - fx) + sample(x0 + 1, y0) * fx;
  const bot = sample(x0, y0 + 1) * (1 - fx) + sample(x0 + 1, y0 + 1) * fx;
  return top * (1 - fy) + bot * fy;
}

/**
 * Warp phối cảnh: tứ giác nguồn -> hình chữ nhật đích (outW × outH).
 * Backward-map từng pixel đích về nguồn (bilinear); pixel ngoài tứ
 * giác trả trắng (không viền đen). Tứ giác không hợp lệ / homography
 * suy biến → null, không throw.
 */
export function warpDocument(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  corners: PerspectiveCorners,
  outW: number,
  outH: number,
): Uint8ClampedArray | null {
  try {
    if (!data || w <= 0 || h <= 0 || outW <= 0 || outH <= 0) return null;
    if (data.length < w * h * 4) return null;
    if (!isValidQuad(corners, w, h)) return null;
    // Homography hình chữ nhật đích (0..1) -> tứ giác nguồn (0..1):
    // làm việc trong toạ độ chuẩn hoá để điều kiện số tốt.
    const rect: Pt2[] = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ];
    const quad: Pt2[] = CORNER_KEYS.map((k) => ({ x: corners[k].x, y: corners[k].y }));
    const H = homographyFromPoints(rect, quad);
    if (!H) return null;
    // Guard suy biến: định thức phần tuyến tính ~0 → từ chối.
    const det = H[0]! * H[4]! - H[1]! * H[3]!;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-8) return null;
    const out = new Uint8ClampedArray(outW * outH * 4);
    for (let y = 0; y < outH; y++) {
      for (let x = 0; x < outW; x++) {
        const nx = outW > 1 ? x / (outW - 1) : 0;
        const ny = outH > 1 ? y / (outH - 1) : 0;
        const s = applyHomography(H, nx, ny);
        const o = (y * outW + x) * 4;
        if (!Number.isFinite(s.x) || !Number.isFinite(s.y) || s.x < 0 || s.x > 1 || s.y < 0 || s.y > 1) {
          out[o] = 255;
          out[o + 1] = 255;
          out[o + 2] = 255;
          out[o + 3] = 255;
          continue;
        }
        const sx = s.x * (w - 1);
        const sy = s.y * (h - 1);
        out[o] = Math.round(bilinear(data, w, h, sx, sy, 0));
        out[o + 1] = Math.round(bilinear(data, w, h, sx, sy, 1));
        out[o + 2] = Math.round(bilinear(data, w, h, sx, sy, 2));
        out[o + 3] = 255;
      }
    }
    return out;
  } catch {
    return null;
  }
}

/** Phân vị p (0..1) của mảng đã sắp xếp. */
function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * sorted.length)));
  return sorted[idx]!;
}

/**
 * Tăng chất lượng scan trên ảnh đã warp (grayscale).
 * enabled=false → trả bản sao không đổi (chỉ warp, không đổi tương phản).
 * shadowRemove=true → nhân với hệ số 255/nền-ước-lượng (nền ước lượng
 * bằng downscale 8× + blur 3×3 rồi upscale bilinear), hệ số kẹp ≤ 2.0
 * để không khuếch đại nhiễu vùng tối. Sau đó kéo giãn tương phản theo
 * trên vùng trong (bỏ 2% biên, tránh viền warp làm lệch).
 * Ảnh rỗng → trả bản sao, không throw.
 */
export function enhanceScan(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  opts: { enabled: boolean; shadowRemove: boolean },
): Uint8ClampedArray {
  const out = data.slice();
  try {
    if (!opts.enabled || !data || w <= 0 || h <= 0 || data.length < w * h * 4) return out;
    const n = w * h;
    const gray = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const j = i * 4;
      gray[i] = 0.299 * data[j]! + 0.587 * data[j + 1]! + 0.114 * data[j + 2]!;
    }
    let bg: Float32Array = gray;
    if (opts.shadowRemove) {
      // Nền ước lượng: downscale 8× (trung bình hộp) + blur 3×3 ×2 + upscale.
      const f = 8;
      const sw = Math.max(1, Math.round(w / f));
      const sh = Math.max(1, Math.round(h / f));
      const small = new Float32Array(sw * sh);
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          let s = 0;
          let cnt = 0;
          for (let dy = 0; dy < f; dy++) {
            for (let dx = 0; dx < f; dx++) {
              const sx = Math.min(w - 1, x * f + dx);
              const sy = Math.min(h - 1, y * f + dy);
              s += gray[sy * w + sx]!;
              cnt += 1;
            }
          }
          small[y * sw + x] = s / cnt;
        }
      }
      for (let pass = 0; pass < 2; pass++) {
        const blurred = new Float32Array(sw * sh);
        for (let y = 0; y < sh; y++) {
          for (let x = 0; x < sw; x++) {
            let s = 0;
            let cnt = 0;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const xx = x + dx;
                const yy = y + dy;
                if (xx < 0 || yy < 0 || xx >= sw || yy >= sh) continue;
                s += small[yy * sw + xx]!;
                cnt += 1;
              }
            }
            blurred[y * sw + x] = s / cnt;
          }
        }
        small.set(blurred);
      }
      bg = new Float32Array(n);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const fx = (x / Math.max(1, w - 1)) * (sw - 1);
          const fy = (y / Math.max(1, h - 1)) * (sh - 1);
          const x0 = Math.floor(fx);
          const y0 = Math.floor(fy);
          const tx = fx - x0;
          const ty = fy - y0;
          const s = (xx: number, yy: number): number =>
            small[Math.max(0, Math.min(sh - 1, yy)) * sw + Math.max(0, Math.min(sw - 1, xx))]!;
          const top = s(x0, y0) * (1 - tx) + s(x0 + 1, y0) * tx;
          const bot = s(x0, y0 + 1) * (1 - tx) + s(x0 + 1, y0 + 1) * tx;
          bg[y * w + x] = top * (1 - ty) + bot * ty;
        }
      }
      // Chuẩn hoá nền: gray * gain, gain = 255/bg kẹp ≤ 2 để không khuếch
      // đại nhiễu ở vùng tối (bg nhỏ). Nền giấy -> ~255 (trắng), chữ giữ tối.
      for (let i = 0; i < n; i++) {
        const gain = Math.min(2, 255 / Math.max(bg[i]!, 1));
        gray[i] = Math.max(0, Math.min(255, gray[i]! * gain));
      }
    }
    // Phân vị 1–99% trên vùng trong (bỏ 2% biên mỗi phía).
    const bx = Math.floor(w * 0.02);
    const by = Math.floor(h * 0.02);
    const inner: number[] = [];
    for (let y = by; y < h - by; y++) {
      for (let x = bx; x < w - bx; x++) inner.push(gray[y * w + x]!);
    }
    if (inner.length === 0) {
      for (let i = 0; i < n; i++) inner.push(gray[i]!);
    }
    inner.sort((a, b) => a - b);
    const lo = percentile(inner, 0.01);
    const hi = percentile(inner, 0.99);
    const span = hi - lo;
    for (let i = 0; i < n; i++) {
      let v: number;
      if (span < 1e-6) {
        v = gray[i]!;
      } else {
        v = ((gray[i]! - lo) / span) * 255;
      }
      v = Math.max(0, Math.min(255, Math.round(v)));
      const j = i * 4;
      out[j] = v;
      out[j + 1] = v;
      out[j + 2] = v;
      out[j + 3] = 255;
    }
    return out;
  } catch {
    return out;
  }
}
