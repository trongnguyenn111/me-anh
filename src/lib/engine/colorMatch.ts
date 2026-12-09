/* Copy màu từ ảnh mẫu — VÒNG 39 (F1).
 *
 * Meitu có "AI Filters": đưa ảnh tham chiếu vào, copy tông màu của ảnh đó
 * áp lên ảnh mình (MEITU-COMPARISON-39 §3, nguồn thứ cấp tóm tắt trang
 * chính thức meituxiuxiu.com). Bản Mê Ảnh là bản client MIỄN PHÍ, KHÔNG
 * phải AI của Meitu: histogram matching theo kênh RGB (xem lựa chọn bên
 * dưới), nên tool đặt tên "Copy màu" và UI ghi rõ "Copy tông màu từ ảnh
 * mẫu", không quảng cáo là AI sinh màu.
 *
 * LỰA CHỌN THIẾT KẾ (ghi trong model-log.md):
 * - Histogram matching theo kênh (CDF matching), KHÔNG trích LUT 3D:
 *   LUT 3D cần tương ứng điểm ảnh giữa 2 ảnh (không tồn tại khi 2 ảnh
 *   khác nội dung/kích thước) hoặc bảng 256³; histogram matching chỉ cần
 *   phân phối biên từng kênh nên chạy được với mọi cặp ảnh, O(N) và
 *   LUT đơn điệu theo construction (không đảo thứ tự độ sáng).
 * - Ảnh mẫu downscale ≤256px trước khi tính thống kê (nhanh trên
 *   iPhone 11); ảnh đích tính histogram trực tiếp lúc render (1 pass).
 * - Độ mạnh 0..1 trộn tuyến tính giữa ảnh gốc và ảnh đã ánh xạ.
 *
 * Bản nháp 3 hàm thuần do Kado (crew FreeLLMAPI, run 20261208-183538)
 * viết; worker rà soát + sửa theo góp ý reviewer của chính run đó:
 * lọc pixel alpha=0 khi tính histogram, guard ảnh mẫu suy biến
 * (1×1 / 1 màu → LUT identity), ép đơn điệu bằng Math.max(prev, x).
 */

import { registerRenderHook, type RenderHookContext } from './render';
import type { EditState } from './types';

/** CDF 3 kênh, mỗi kênh 256 bin, chuẩn hoá 0..1, đơn điệu không giảm. */
export type ChannelCDFs = [Float32Array, Float32Array, Float32Array];

/** LUT 768 mục: [R 0..255 | G 0..255 | B 0..255]. */
export type ColorLUT = Uint8Array;

export const COLOR_MATCH_MAX_REF_SIDE = 256;

const IDENTITY_LUT: ColorLUT = (() => {
  const lut = new Uint8Array(768);
  for (let c = 0; c < 3; c++) {
    for (let v = 0; v < 256; v++) lut[c * 256 + v] = v;
  }
  return lut;
})();

/** LUT identity (không đổi màu) — dùng khi chưa có ảnh mẫu / ảnh mẫu suy biến. */
export function identityLUT(): ColorLUT {
  return IDENTITY_LUT.slice();
}

/**
 * CDF 3 kênh từ pixel RGBA. Pixel trong suốt (alpha = 0) KHÔNG đếm
 * (ảnh mẫu PNG có nền trong suốt không làm lệch phân phối màu).
 * Ảnh rỗng / toàn trong suốt → CDF toàn 0 (kênh không hợp lệ).
 */
export function computeChannelCDFs(data: Uint8ClampedArray): ChannelCDFs {
  const hist: [Uint32Array, Uint32Array, Uint32Array] = [
    new Uint32Array(256),
    new Uint32Array(256),
    new Uint32Array(256),
  ];
  let n = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    hist[0][data[i]!]! += 1;
    hist[1][data[i + 1]!]! += 1;
    hist[2][data[i + 2]!]! += 1;
    n += 1;
  }
  const cdf: ChannelCDFs = [new Float32Array(256), new Float32Array(256), new Float32Array(256)];
  if (n === 0) return cdf;
  for (let c = 0; c < 3; c++) {
    let acc = 0;
    const h = hist[c]!;
    const out = cdf[c]!;
    for (let v = 0; v < 256; v++) {
      acc += h[v]!;
      out[v] = acc / n;
    }
  }
  return cdf;
}

/** true khi CDF hợp lệ (đếm được ít nhất 1 pixel: CDF[255] ≈ 1).
 *  Dùng dung sai 1e-6 thay vì === 1 để CDF tính từ nguồn khác (float32)
 *  vẫn được chấp nhận; CDF do computeChannelCDFs tạo ra thì đúng bằng 1. */
export function isValidCDFs(cdf: ChannelCDFs): boolean {
  return cdf[0]![255]! > 1 - 1e-6 && cdf[1]![255]! > 1 - 1e-6 && cdf[2]![255]! > 1 - 1e-6;
}

/**
 * true khi ảnh mẫu suy biến: chưa tới 2 màu RGB khác nhau trong các pixel
 * không trong suốt (vd ảnh 1×1, ảnh toàn 1 màu). Histogram matching với
 * mẫu này sẽ dồn toàn bộ ảnh đích về 1 màu — trả identity thay vì làm vậy.
 */
export function isDegenerateReference(data: Uint8ClampedArray): boolean {
  let first = -1;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const key = (data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!;
    if (first === -1) first = key;
    else if (key !== first) return false;
  }
  return true;
}

/**
 * LUT ánh xạ giá trị ảnh đích → giá trị ảnh mẫu (CDF matching từng kênh):
 * với mỗi giá trị v của ảnh đích, tìm bin nhỏ nhất của ảnh mẫu có
 * CDF_ref ≥ CDF_target(v). Con trỏ chỉ tiến + ép Math.max(prev, x) nên
 * LUT đơn điệu không giảm theo construction (không đảo thứ tự độ sáng).
 * Ảnh mẫu suy biến / CDF không hợp lệ → LUT identity.
 */
export function buildColorLUT(refCDFs: ChannelCDFs, targetData: Uint8ClampedArray): ColorLUT {
  if (!isValidCDFs(refCDFs)) return identityLUT();
  const targetCDFs = computeChannelCDFs(targetData);
  // Ảnh đích toàn trong suốt (vd canvas chỉ có góc xoay trong suốt mà
  // không còn pixel ảnh nào): CDF toàn 0 → LUT sẽ toàn 0 (đen). Trả
  // identity thay vì làm đen ảnh (góp ý reviewer Kado, run 20261208-184102).
  if (!isValidCDFs(targetCDFs)) return identityLUT();
  const lut = new Uint8Array(768);
  for (let c = 0; c < 3; c++) {
    const ref = refCDFs[c]!;
    const tgt = targetCDFs[c]!;
    let x = 0;
    for (let v = 0; v < 256; v++) {
      const p = tgt[v]!;
      while (x < 255 && ref[x]! < p) x += 1;
      const prev = v > 0 ? lut[c * 256 + v - 1]! : 0;
      lut[c * 256 + v] = Math.max(prev, x);
    }
  }
  return lut;
}

/**
 * Áp LUT lên pixel RGBA, trộn tuyến tính theo strength 0..1, IN-PLACE.
 * strength ≤ 0 / không hữu hạn (NaN) → trả ngay, ảnh không đổi (diff 0).
 * Pixel trong suốt (alpha = 0) giữ nguyên RGB — nhất quán với histogram
 * (computeChannelCDFs cũng bỏ qua pixel này). LUT ngắn hơn 768 mục → bỏ
 * qua (tránh undefined → NaN → pixel đen âm thầm). Alpha giữ nguyên.
 */
export function applyColorLUT(data: Uint8ClampedArray, lut: ColorLUT, strength: number): void {
  const s = Math.min(1, Math.max(0, strength));
  if (s === 0 || !Number.isFinite(s) || lut.length < 768) return;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    data[i] = r + (lut[r]! - r) * s;
    data[i + 1] = g + (lut[256 + g]! - g) * s;
    data[i + 2] = b + (lut[512 + b]! - b) * s;
  }
}

/**
 * Tiện ích 1 bước cho hook/harness: dựng LUT từ ảnh đích + CDF mẫu rồi áp.
 * Không có CDF mẫu hợp lệ → không làm gì.
 */
export function applyColorMatch(data: Uint8ClampedArray, refCDFs: ChannelCDFs | null, strength: number): void {
  if (!refCDFs || !isValidCDFs(refCDFs)) return;
  const s = Math.min(1, Math.max(0, strength));
  if (s === 0 || !Number.isFinite(s)) return;
  const lut = buildColorLUT(refCDFs, data);
  applyColorLUT(data, lut, s);
}

/**
 * Lấy mẫu pixel cho thống kê: giữ tối đa maxSide px ở cạnh dài bằng cách
 * nhảy stride (không nội suy — đủ cho histogram). Trả về buffer mới.
 * Dùng trong harness (Node, không có canvas) và fallback khi không có canvas.
 */
export function sampleForStats(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  maxSide = COLOR_MATCH_MAX_REF_SIDE,
): { data: Uint8ClampedArray; w: number; h: number } {
  const longSide = Math.max(w, h);
  if (longSide <= maxSide || w <= 0 || h <= 0) return { data, w, h };
  const stride = Math.ceil(longSide / maxSide);
  const sw = Math.ceil(w / stride);
  const sh = Math.ceil(h / stride);
  const out = new Uint8ClampedArray(sw * sh * 4);
  let o = 0;
  for (let y = 0; y < h; y += stride) {
    for (let x = 0; x < w; x += stride) {
      const i = (y * w + x) * 4;
      out[o] = data[i]!;
      out[o + 1] = data[i + 1]!;
      out[o + 2] = data[i + 2]!;
      out[o + 3] = data[i + 3]!;
      o += 4;
    }
  }
  return { data: out, w: sw, h: sh };
}

/* ── Cache thống kê ảnh mẫu (theo dataURL trong state) ────────────────
 * Render hook là đồng bộ nên không thể decode ảnh mẫu lúc render: Editor
 * nạp ảnh mẫu 1 lần (khi chọn file / khi mở bản ghi cũ có refImage),
 * downscale ≤256px bằng canvas, tính CDF rồi cache ở đây theo đúng chuỗi
 * dataURL trong state. Cache miss lúc render → hook bỏ qua (không crash),
 * lần render sau khi cache đầy sẽ áp. Cùng mẫu với getPersonMaskCached. */

const refStatsCache = new Map<string, ChannelCDFs>();

/** Tính CDF từ pixel ảnh mẫu (đã downscale) rồi cache theo key. */
export function setReferenceStats(key: string, data: Uint8ClampedArray): ChannelCDFs | null {
  if (isDegenerateReference(data)) {
    refStatsCache.delete(key);
    return null;
  }
  const cdf = computeChannelCDFs(data);
  if (!isValidCDFs(cdf)) {
    refStatsCache.delete(key);
    return null;
  }
  refStatsCache.set(key, cdf);
  return cdf;
}

export function getReferenceStats(key: string): ChannelCDFs | null {
  return refStatsCache.get(key) ?? null;
}

export function clearReferenceStats(key?: string): void {
  if (key === undefined) refStatsCache.clear();
  else refStatsCache.delete(key);
}

/**
 * Nạp ảnh mẫu từ dataURL, downscale về ≤256px bằng canvas, tính CDF và
 * cache. Browser-only (dùng Image + canvas). Trả false khi không nạp được
 * (ảnh hỏng / không phải ảnh) — caller không crash, hook sẽ bỏ qua.
 */
export async function ensureReferenceStatsCached(refImage: string): Promise<boolean> {
  if (refStatsCache.has(refImage)) return true;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('load failed'));
      el.src = refImage;
    });
    const nw = img.naturalWidth || 0;
    const nh = img.naturalHeight || 0;
    if (nw <= 0 || nh <= 0) return false;
    const scale = Math.min(1, COLOR_MATCH_MAX_REF_SIDE / Math.max(nw, nh));
    const cw = Math.max(1, Math.round(nw * scale));
    const ch = Math.max(1, Math.round(nh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, cw, ch);
    const pixels = ctx.getImageData(0, 0, cw, ch).data;
    return setReferenceStats(refImage, pixels) !== null;
  } catch {
    return false;
  }
}

/* ── Render hook ─────────────────────────────────────────────────────── */

let colorMatchUnsubscribe: (() => void) | null = null;

/** Áp copy màu lên canvas hiện tại (sau pass color) theo state.colorMatch. */
export function applyColorMatchState(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: EditState['colorMatch'],
): void {
  if (!s?.on || !s.refImage || s.strength <= 0) return;
  const ref = getReferenceStats(s.refImage);
  if (!ref) return;
  const img = ctx.getImageData(0, 0, w, h);
  applyColorMatch(img.data, ref, s.strength);
  ctx.putImageData(img, 0, 0);
}

export function installColorMatchHook(): () => void {
  if (colorMatchUnsubscribe) return colorMatchUnsubscribe;
  colorMatchUnsubscribe = registerRenderHook('afterColor', (context: RenderHookContext) => {
    applyColorMatchState(context.ctx, context.w, context.h, context.state.colorMatch);
  });
  const uninstall = (): void => {
    colorMatchUnsubscribe?.();
    colorMatchUnsubscribe = null;
  };
  return uninstall;
}
