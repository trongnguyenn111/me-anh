/* Đèn Flash — VÒNG 41 (F3).
 *
 * Meitu có công cụ "Đèn Flash" (MEITU-COMPARISON-39 §2, ảnh A07: hiệu ứng
 * flash; KHÁC banner "Bật Flash" trên trang chủ — đây là công cụ chỉnh ảnh).
 * Mê Ảnh trước vòng này: chưa có.
 *
 * Bản Mê Ảnh là BẢN GẦN ĐÚNG, không phải đèn flash phần cứng: hiệu ứng
 * flash bằng relight — nâng phơi sáng + cân bằng trắng lạnh + nâng vùng
 * tối + bloom nhẹ ở vùng sáng + khử vignette, chạy trên máy. Panel ghi rõ
 * "bản gần đúng — hiệu ứng flash bằng relight, không phải đèn flash phần cứng".
 *
 * CÔNG THỨC (mỗi pixel, luma gốc l0 tính bằng hệ số Rec.601 như pixels.ts):
 * - phơi sáng: nhân 2^(e·0,45) với e = hiệu lực riêng của pixel.
 * - tông lạnh: R −= cool·e·18, B += cool·e·22 (ngược dấu với temperature
 *   ấm trong applyColorLut: ấm cộng R trừ B).
 * - nâng vùng tối: += (1−l0)²·e·0,5·255 — dùng luma GỐC (trước phơi sáng)
 *   để exposure không "ăn" mất phần tối; vùng tối nâng nhiều hơn vùng sáng.
 * - bloom: phần luma vượt 0,55 (chuẩn hoá 0..1) blur hộp 3×3 hai lần rồi
 *   screen-blend với hệ số e·0,25 — chỉ loang quanh vùng sáng, không
 *   chạm vùng tối.
 * - khử vignette: nhân (1 + e·0,35·t²), t = clamp01((r−0,30)/0,41),
 *   r = khoảng cách từ tâm theo toạ độ chuẩn hoá — CÙNG hình dạng với
 *   vignette trong applyColorLut (pixels.ts) để khử đúng chiều ngược lại.
 * - trọng số vùng mặt: nếu có faceMask (0..1 theo pixel) thì
 *   e = intensity·(0,55 + 0,45·face); không có mask thì e = intensity
 *   đồng đều toàn ảnh. Mask mặt dựng từ landmarks bằng
 *   buildFaceWeightMask (ellipse theo bbox landmarks + làm mềm bằng
 *   blurMask có sẵn trong pixels.ts).
 *
 * LỰA CHỌN THIẾT KẾ:
 * - In-place trên Uint8ClampedArray (như applyDefog): không cấp buffer
 *   RGB mới, hook chỉ getImageData → applyFlash → putImageData.
 * - Gain phơi sáng qua LUT 256 mức theo e (tránh Math.pow từng pixel
 *   trên ảnh lớn); các phép còn lại chỉ là nhân/cộng.
 * - Guard theo đúng quy ước defog: intensity NaN/≤0, w/h không nguyên
 *   dương, buffer ngắn → trả ngay, ảnh không đổi, không throw.
 * - Pixel alpha = 0 giữ nguyên RGB và không tính vào bloom (luma = 0);
 *   blur bloom có thể tối nhẹ quanh vùng trong suốt — ghi rõ là giới hạn.
 *
 * Bản nháp hàm thuần do Kado (crew FreeLLMAPI, run 20261208-194551) viết;
 * worker viết lại thành in-place theo quy ước defog, đổi luma sang Rec.601
 * cho khớp pixels.ts, sửa WB/exposure theo đúng e từng pixel (lỗi reviewer
 * Kado #1), khử vignette theo đúng toạ độ chuẩn hoá của pixels.ts (lỗi
 * reviewer Kado #6), yêu cầu faceMask đúng kích thước (reviewer #13),
 * và kiểm chứng bằng harness + build + regression.
 */

import { registerRenderHook, type RenderHookContext } from './render';
import type { EditState, Point } from './types';
import { blurMask } from './pixels';

/** Cường độ mặc định của slider Cường độ (đặc tả vòng 41). */
export const FLASH_DEFAULT_INTENSITY = 0.6;

/** Tông lạnh mặc định của slider Tông lạnh (đặc tả vòng 41). */
export const FLASH_DEFAULT_COOL = 0.5;

/** Ngưỡng luma bắt đầu tính bloom (0..1). */
export const FLASH_BLOOM_THRESHOLD = 0.55;

/** Hệ số bloom tối đa (screen-blend). */
export const FLASH_BLOOM_STRENGTH = 0.25;

/** Hệ số khử vignette tối đa ở góc ảnh. */
export const FLASH_DEVIGNETTE_STRENGTH = 0.35;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** LUT gain phơi sáng theo e lượng tử hoá 0..255: gain = 2^(e·0,45). */
let gainLut: Float32Array | null = null;
function getGainLut(): Float32Array {
  if (gainLut) return gainLut;
  const lut = new Float32Array(256);
  for (let k = 0; k < 256; k++) lut[k] = Math.pow(2, (k / 255) * 0.45);
  gainLut = lut;
  return lut;
}

/** Box blur 3×3 trên Float32Array, biên clamp-to-edge (như pixels.ts boxBlur). */
function boxBlur3Float(src: Float32Array, w: number, h: number): Float32Array {
  const dst = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    const rowM = ym * w;
    const rowC = y * w;
    const rowP = yp * w;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;
      dst[rowC + x] =
        (src[rowM + xm] + src[rowM + x] + src[rowM + xp] +
          src[rowC + xm] + src[rowC + x] + src[rowC + xp] +
          src[rowP + xm] + src[rowP + x] + src[rowP + xp]) / 9;
    }
  }
  return dst;
}

/**
 * Hiệu ứng đèn flash, IN-PLACE trên pixel RGBA.
 * intensity ≤ 0 / không hữu hạn (NaN) → trả ngay, ảnh không đổi (diff 0).
 * intensity > 1 kẹp về 1; cool NaN → 0, cool kẹp 0..1. Ảnh rỗng / buffer
 * ngắn hơn w*h*4 / w,h không nguyên dương → không làm gì.
 * faceMask chỉ dùng khi đúng kích thước w*h (sai kích thước → bỏ qua);
 * giá trị mask NaN → 0, ngoài [0,1] → kẹp.
 * Pixel trong suốt (alpha = 0) giữ nguyên RGB.
 */
export function applyFlash(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  intensity: number,
  cool: number,
  faceMask?: Float32Array | null,
): void {
  if (!Number.isFinite(intensity)) return;
  const I = Math.min(1, Math.max(0, intensity));
  if (I === 0) return;
  const C = Number.isFinite(cool) ? clamp01(cool) : 0;
  // w/h phải là số nguyên dương (quy ước defog): w = 1,5 sẽ lệch layout.
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) return;
  const n = w * h;
  if (data.length < n * 4) return;

  // faceMask đúng kích thước mới dùng (tránh đọc lệch index).
  const mask: Float32Array | null =
    faceMask && faceMask.length === n ? faceMask : null;
  const gains = getGainLut();

  /* Pre-pass: luma gốc (Rec.601 như pixels.ts) + phần sáng vượt ngưỡng
   * bloom + hệ số t² khử vignette theo toạ độ chuẩn hoá (như vignette
   * trong applyColorLut: r = hypot(nx−0,5, ny−0,5), t=(r−0,30)/0,41). */
  const luma0 = new Float32Array(n);
  const bright = new Float32Array(n);
  const vigT2 = new Float32Array(n);
  for (let y = 0, i = 0; y < h; y++) {
    const ny = h > 1 ? y / h : 0.5;
    for (let x = 0; x < w; x++, i++) {
      const p = i * 4;
      if (data[p + 3] === 0) continue;
      const l =
        (0.299 * data[p]! + 0.587 * data[p + 1]! + 0.114 * data[p + 2]!) / 255;
      luma0[i] = l;
      bright[i] = l > FLASH_BLOOM_THRESHOLD ? (l - FLASH_BLOOM_THRESHOLD) / (1 - FLASH_BLOOM_THRESHOLD) : 0;
      const nx = w > 1 ? x / w : 0.5;
      const rPx = Math.sqrt((nx - 0.5) * (nx - 0.5) + (ny - 0.5) * (ny - 0.5));
      const t = clamp01((rPx - 0.3) / 0.41);
      vigT2[i] = t * t;
    }
  }

  /* Bloom: blur hộp 3×3 hai lần trên phần sáng vượt ngưỡng. */
  const bloomBlurred = boxBlur3Float(boxBlur3Float(bright, w, h), w, h);

  const coolR = C * 18;
  const coolB = C * 22;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    if (data[p + 3] === 0) continue;
    // Hiệu lực riêng của pixel: mặt mạnh hơn nền khi có mask.
    let e = I;
    if (mask) {
      const mv = mask[i]!;
      const f = Number.isFinite(mv) ? (mv < 0 ? 0 : mv > 1 ? 1 : mv) : 0;
      e = I * (0.55 + 0.45 * f);
    }
    if (e <= 0) continue;

    const gain = gains[Math.round(e * 255)]!;
    let r = data[p]! * gain - coolR * e;
    let g = data[p + 1]! * gain;
    let b = data[p + 2]! * gain + coolB * e;

    // Nâng vùng tối theo luma GỐC (trước phơi sáng).
    const l0 = luma0[i]!;
    const shadow = (1 - l0) * (1 - l0) * e * 0.5 * 255;
    r += shadow;
    g += shadow;
    b += shadow;

    // Bloom: screen-blend phần sáng đã blur (chỉ vùng sáng loang).
    const bl = bloomBlurred[i]! * e * FLASH_BLOOM_STRENGTH;
    if (bl > 0) {
      r = 255 - (255 - r) * (1 - bl);
      g = 255 - (255 - g) * (1 - bl);
      b = 255 - (255 - b) * (1 - bl);
    }

    // Khử vignette: tăng sáng rìa (ngược chiều vignette của pixels.ts).
    const vg = 1 + e * FLASH_DEVIGNETTE_STRENGTH * vigT2[i]!;
    r *= vg;
    g *= vg;
    b *= vg;

    // Uint8ClampedArray tự clamp 0..255 (và làm tròn) khi gán.
    data[p] = r;
    data[p + 1] = g;
    data[p + 2] = b;
  }
}

/**
 * Trọng số vùng mặt 0..1 theo pixel, từ landmarks (toạ độ chuẩn hoá 0..1).
 * Ellipse theo bbox toàn bộ landmarks (xấp xỉ oval mặt) + làm mềm mép
 * bằng blurMask có sẵn trong pixels.ts. Trả null khi không có landmarks
 * hợp lệ (ít hơn 3 điểm / bbox suy biến) → phía gọi áp toàn ảnh.
 */
export function buildFaceWeightMask(
  lm: Point[] | null,
  w: number,
  h: number,
): Float32Array | null {
  if (!lm || lm.length < 3) return null;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let valid = 0;
  for (const pt of lm) {
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
    valid++;
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  if (valid < 3 || !(maxX > minX) || !(maxY > minY)) return null;

  const cx = ((minX + maxX) / 2) * w;
  const cy = ((minY + maxY) / 2) * h;
  // Nới 8% để ellipse ôm trọn oval mặt (bbox landmarks đã là oval).
  const rx = ((maxX - minX) / 2) * w * 1.08;
  const ry = ((maxY - minY) / 2) * h * 1.08;
  if (!(rx > 0) || !(ry > 0)) return null;

  const mask8 = new Uint8ClampedArray(w * h);
  const invRx2 = 1 / (rx * rx);
  const invRy2 = 1 / (ry * ry);
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(w - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(h - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      if (dx * dx * invRx2 + dy * dy * invRy2 <= 1) mask8[y * w + x] = 255;
    }
  }

  // Làm mềm mép (cùng tỉ lệ 0,6% cạnh nhỏ như softenMask trong pixels.ts).
  const soft = blurMask(mask8, w, h, Math.max(1, Math.round(Math.min(w, h) * 0.006)));
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = soft[i]! / 255;
  return out;
}

/* ── Render hook ─────────────────────────────────────────────────────── */

let flashUnsubscribe: (() => void) | null = null;

/** Áp đèn flash lên canvas hiện tại (sau pass color) theo state.flash.
 *  Có landmarks thì ưu tiên vùng mặt, không thì áp toàn ảnh. */
export function applyFlashState(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: EditState['flash'],
  landmarks?: Point[] | null,
): void {
  if (!s?.on || s.intensity <= 0) return;
  const mask = landmarks ? buildFaceWeightMask(landmarks, w, h) : null;
  const img = ctx.getImageData(0, 0, w, h);
  applyFlash(img.data, w, h, s.intensity, s.cool, mask);
  ctx.putImageData(img, 0, 0);
}

export function installFlashHook(): () => void {
  if (flashUnsubscribe) return flashUnsubscribe;
  flashUnsubscribe = registerRenderHook('afterColor', (context: RenderHookContext) => {
    applyFlashState(context.ctx, context.w, context.h, context.state.flash, context.landmarks);
  });
  const uninstall = (): void => {
    flashUnsubscribe?.();
    flashUnsubscribe = null;
  };
  return uninstall;
}
