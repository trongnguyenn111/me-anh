/* Khử sương — VÒNG 40 (F6).
 *
 * Meitu có "AI defogging" (MEITU-COMPARISON-39 §4, nguồn chính thức W O5).
 * Bản Mê Ảnh là bản client MIỄN PHÍ, KHÔNG phải AI của Meitu: khử sương
 * bằng dark-channel prior (He et al. 2009) chạy trên máy, nên tool đặt
 * tên "Khử sương" và UI ghi rõ "Khử sương — bản gần đúng: thuật toán
 * dark-channel trên máy, không phải AI của Meitu".
 *
 * THUẬT TOÁN (theo đúng đặc tả vòng 40):
 * - Dark channel từng pixel: dark = min(R, G, B).
 * - Ánh sáng khí quyển A: mean RGB của 0,1% pixel có dark-channel sáng
 *   nhất (clamp mỗi kênh ≥ 1 để tránh chia 0 khi ảnh tối/toàn đen).
 * - Transmission: t = 1 − ω·dark/min(A), ω = strength 0..1, t0 = 0,1.
 * - Khôi phục: J = (I − A)/max(t, t0) + A, clamp 0..255, giữ nguyên alpha.
 *
 * LỰA CHỌN THIẾT KẾ:
 * - Dark channel từng pixel (KHÔNG min-filter patch 15×15 như bản gốc
 *   He): đúng đặc tả vòng 40, O(N), đủ nhanh trên iPhone 11; đổi lại
 *   hiệu quả khử sương yếu hơn bản paper ở vùng chi tiết nhỏ và có thể
 *   để lại quầng nhẹ quanh biên sáng/tối. Ghi rõ là bản gần đúng.
 * - Chọn top 0,1% bằng histogram 256 bin (O(N)), KHÔNG sort toàn mảng:
 *   sort 512×512 (262k phần tử) vẫn chạy được nhưng histogram rẻ hơn
 *   và ổn định hơn trên máy yếu.
 * - Pixel trong suốt (alpha = 0) không tính vào A và giữ nguyên RGB —
 *   nhất quán với colorMatch (V39 F1).
 * - Ảnh đồng màu (toàn trắng / toàn xám / toàn đen) gần như không đổi:
 *   dark đồng nhất → t đồng nhất → J ≈ I (kiểm bằng harness F6-8).
 *
 * Bản nháp hàm thuần do Kado (crew FreeLLMAPI, run 20261208-185722)
 * viết; worker viết lại phần chọn top 0,1% bằng histogram (thay sort),
 * thêm guard pixel trong suốt + kiểm chứng bằng harness + build +
 * regression (không có model mạnh nào sống nên tự kiểm chứng gấp đôi
 * theo tiền lệ PARITY-36/37 §7).
 */

import { registerRenderHook, type RenderHookContext } from './render';
import type { EditState } from './types';

/** Ngưỡng transmission tối thiểu (đặc tả vòng 40). */
export const DEFOG_T0 = 0.1;

/** Độ mạnh mặc định của slider ω (đặc tả vòng 40). */
export const DEFOG_DEFAULT_STRENGTH = 0.7;

/** Tỉ lệ pixel sáng nhất dùng để ước lượng A (0,1%). */
export const DEFOG_BRIGHT_FRACTION = 0.001;

/**
 * Khử sương bằng dark-channel prior, IN-PLACE trên pixel RGBA.
 * strength ≤ 0 / không hữu hạn (NaN) → trả ngay, ảnh không đổi (diff 0).
 * strength > 1 kẹp về 1. Ảnh rỗng / buffer ngắn hơn w*h*4 → không làm gì.
 * Pixel trong suốt (alpha = 0) giữ nguyên RGB và không tính vào A.
 */
export function applyDefog(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  strength: number,
  t0: number = DEFOG_T0,
): void {
  if (!Number.isFinite(strength)) return;
  const s = Math.min(1, Math.max(0, strength));
  if (s === 0) return;
  // t0 kẹp về (0, 1]: t0 > 1 sẽ làm t > 1 → (I − A)/t + A kéo pixel
  // VỀ PHÍA A (thêm sương thay vì khử) — lỗi reviewer Kado #1,
  // run 20261208-190010. t0 ≤ 0 / không hữu hạn → mặc định 0,1.
  const tMin = Math.min(1, Number.isFinite(t0) && t0 > 0 ? t0 : DEFOG_T0);
  // w/h phải là số nguyên dương (reviewer #7): w = 1,5 sẽ lệch layout.
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) return;
  const n = width * height;
  if (data.length < n * 4) return;

  /* (1) Dark channel + histogram 256 bin (chỉ pixel không trong suốt). */
  const dark = new Uint8Array(n);
  const hist = new Uint32Array(256);
  let opaque = 0;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    if (data[p + 3] === 0) continue;
    const r = data[p]!;
    const g = data[p + 1]!;
    const b = data[p + 2]!;
    const d = r < g ? (r < b ? r : b) : g < b ? g : b;
    dark[i] = d;
    hist[d]! += 1;
    opaque += 1;
  }
  if (opaque === 0) return;

  /* (2) A = mean RGB của đúng k = max(1, 0,1% số pixel không trong suốt)
   * có dark-channel sáng nhất. Tìm ngưỡng: đi từ 255 xuống tới khi đếm
   * đủ k; lấy hết pixel dark > ngưỡng, bù đủ k bằng pixel dark = ngưỡng
   * (quét theo thứ tự ảnh — xác định, không phụ thuộc sort). */
  const k = Math.max(1, Math.floor(opaque * DEFOG_BRIGHT_FRACTION));
  let thresh = 0;
  let above = 0;
  for (let v = 255; v >= 0; v--) {
    above += hist[v]!;
    if (above >= k) {
      thresh = v;
      break;
    }
  }
  let sr = 0;
  let sg = 0;
  let sb = 0;
  let need = k;
  for (let i = 0, p = 0; i < n && need > 0; i++, p += 4) {
    if (data[p + 3] === 0 || dark[i]! <= thresh) continue;
    sr += data[p]!;
    sg += data[p + 1]!;
    sb += data[p + 2]!;
    need -= 1;
  }
  for (let i = 0, p = 0; i < n && need > 0; i++, p += 4) {
    if (data[p + 3] === 0 || dark[i]! !== thresh) continue;
    sr += data[p]!;
    sg += data[p + 1]!;
    sb += data[p + 2]!;
    need -= 1;
  }
  // Clamp ≥ 1: tránh chia 0 khi ảnh tối/toàn đen (A = 0).
  const ar = Math.max(1, sr / k);
  const ag = Math.max(1, sg / k);
  const ab = Math.max(1, sb / k);
  const aMin = Math.max(1, Math.min(ar, ag, ab));

  /* (3)+(4) Transmission + khôi phục J, in-place.
   * Uint8ClampedArray tự clamp 0..255 (và làm tròn) khi gán. */
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    if (data[p + 3] === 0) continue;
    const t = Math.max(1 - s * (dark[i]! / aMin), tMin);
    data[p] = (data[p]! - ar) / t + ar;
    data[p + 1] = (data[p + 1]! - ag) / t + ag;
    data[p + 2] = (data[p + 2]! - ab) / t + ab;
  }
}

/* ── Render hook ─────────────────────────────────────────────────────── */

let defogUnsubscribe: (() => void) | null = null;

/** Áp khử sương lên canvas hiện tại (sau pass color) theo state.defog. */
export function applyDefogState(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: EditState['defog'],
): void {
  if (!s?.on || s.strength <= 0) return;
  const img = ctx.getImageData(0, 0, w, h);
  applyDefog(img.data, w, h, s.strength);
  ctx.putImageData(img, 0, 0);
}

export function installDefogHook(): () => void {
  if (defogUnsubscribe) return defogUnsubscribe;
  defogUnsubscribe = registerRenderHook('afterColor', (context: RenderHookContext) => {
    applyDefogState(context.ctx, context.w, context.h, context.state.defog);
  });
  const uninstall = (): void => {
    defogUnsubscribe?.();
    defogUnsubscribe = null;
  };
  return uninstall;
}
