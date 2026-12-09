/* Tẩy 1 chạm từng nốt — VÒNG 42 (F4).
 * Meitu "Eraser for One-Tap Beauty" (W O1/O2, What's New v12.23.5):
 * chạm vào 1 nốt cụ thể thì chỉ nốt đó biến mất. Mê Ảnh ĐÃ CÓ quét mụn
 * tự động (V5, chấm hết mụn tìm được) + xoá vật (V9, tô vùng) nhưng
 * CHƯA CÓ chế độ tẩy 1 chạm từng nốt riêng — đây là tool mới `onetap`.
 *
 * Cơ chế: mỗi điểm chạm là 1 Spot trong state.oneTap; render() lấp các
 * điểm đó bằng inpaint 2 giai đoạn từ da xung quanh (inpaint.ts, giống
 * đường xoá vật V9/V20 — KHÔNG phải AI). Tôn trọng Giữ nốt ruồi
 * (V40/V41): điểm chạm trúng nốt ruồi đang giữ thì bị từ chối
 * (status 'mole'), không đổi pixel.
 *
 * Module này PURE (không DOM/React) để harness Node kiểm chứng được:
 * toggle = thêm điểm mới / chạm lại điểm cũ để khôi phục / từ chối nốt
 * ruồi / chặn quá 100 điểm. Editor.tsx chỉ gọi toggleOneTapSpot trong
 * onCanvasDown rồi patch state + toast theo status.
 */
import { pointHitsProtectedMole } from './pixels';
import type { Point, Spot } from './types';

/** Tối đa 100 nốt đã tẩy — khớp cap của normSpots (types.ts). */
export const MAX_ONE_TAP_SPOTS = 100;

export type OneTapStatus = 'added' | 'removed' | 'mole' | 'capped';

export interface OneTapOptions {
  /** Ảnh stage (đã crop/xoay) để phát hiện nốt ruồi tự động; null = chỉ
   * kiểm tra nốt user-marked (vd chưa phân tích được khuôn mặt). */
  img?: ImageData | null;
  /** Landmark khuôn mặt trong hệ toạ độ của img (null = chưa phân tích). */
  lm?: Point[] | null;
  /** BẬT (mặc định) = tôn trọng Giữ nốt ruồi. TẮT → nốt ruồi tẩy được. */
  protectMoles?: boolean;
  /** Nốt ruồi người dùng đánh dấu. */
  userMoles?: readonly Spot[];
}

/** Chạm vào điểm đã tẩy trước đó chưa (để chạm lại thì khôi phục nốt).
 * Dung sai như toggleMoleMark: trúng khi cách tâm ≤ max(r(điểm), r(chạm)) + 0.01. */
export function hitOneTapSpot(spots: readonly Spot[], p: { x: number; y: number }, r: number): number {
  const radius = Math.min(0.1, Math.max(0.005, r));
  return spots.findIndex((s) => Math.hypot(s.x - p.x, s.y - p.y) <= Math.max(s.r, radius) + 0.01);
}

/**
 * Chạm 1 điểm để tẩy 1 nốt (pure — không chạm DOM/React).
 * - Chạm trúng điểm đã tẩy → gỡ điểm đó (khôi phục nốt), status 'removed'.
 * - Chạm trúng nốt ruồi đang giữ (protect BẬT) → không đổi, status 'mole'.
 * - Đủ 100 điểm → không đổi, status 'capped'.
 * - Còn lại → thêm điểm tẩy mới, status 'added'.
 * Toạ độ kẹp 0..1, bán kính kẹp 0.005..0.1 (như normSpots).
 */
export function toggleOneTapSpot(
  spots: readonly Spot[],
  p: { x: number; y: number },
  r: number,
  opts: OneTapOptions = {},
): { spots: Spot[]; status: OneTapStatus } {
  const cx = Math.min(1, Math.max(0, p.x));
  const cy = Math.min(1, Math.max(0, p.y));
  const radius = Math.min(0.1, Math.max(0.005, r));
  const hit = hitOneTapSpot(spots, { x: cx, y: cy }, radius);
  if (hit >= 0) return { spots: spots.filter((_, i) => i !== hit), status: 'removed' };
  if (
    pointHitsProtectedMole(opts.img ?? null, opts.lm ?? null, { x: cx, y: cy }, {
      protectMoles: opts.protectMoles,
      userMoles: opts.userMoles ?? [],
    })
  ) {
    return { spots: [...spots], status: 'mole' };
  }
  if (spots.length >= MAX_ONE_TAP_SPOTS) return { spots: [...spots], status: 'capped' };
  return { spots: [...spots, { x: cx, y: cy, r: radius }], status: 'added' };
}

/** Gỡ 1 điểm đã tẩy theo vị trí trong danh sách (nút Hoàn tác từng nốt
 * trong panel). Index ngoài khoảng → trả danh sách không đổi. */
export function removeOneTapSpot(spots: readonly Spot[], index: number): Spot[] {
  if (index < 0 || index >= spots.length) return [...spots];
  return spots.filter((_, i) => i !== index);
}

/* ── VÒNG 43 (F6): Tẩy 1 chạm mở rộng sang XOÁ VẬT 1 chạm ──
 * Cùng 1 chạm, cùng inpaint 2 giai đoạn (inpaint.ts) như tẩy nốt, nhưng
 * vùng lấp lớn hơn nhiều: bán kính 24–96px (mặc định 48px ở thang stage
 * 320px, tức r tương đối 0.075..0.3, mặc định 0.15). Vật được lấp bằng
 * nền xung quanh (diffusion + patch synthesis tái tạo vân), KHÔNG phải
 * AI xoá vật của Meitu — vật lớn/nền phức tạp lấp không hoàn hảo.
 *
 * Vật lưu riêng trong state.oneTapObjects (không dùng chung oneTap) vì
 * normSpots (types.ts) kẹp r ≤ 0.1 và cap 100 — vật cần r tới 0.3 và
 * cap riêng 20 (vùng lấp lớn, bake đắt hơn nhiều). render() gộp cả 3
 * danh sách (erase + oneTap + oneTapObjects) vào 1 lần bake inpaint.
 * Tôn trọng Giữ nốt ruồi y hệt tẩy nốt: chạm vào tâm nốt ruồi đang giữ
 * → từ chối (status 'mole'), không đổi pixel; chạm lại vật đã xoá →
 * khôi phục (status 'removed').
 */

/** Tối đa 20 vật đã xoá 1 chạm (vùng lấp lớn — bake inpaint đắt hơn nốt). */
export const MAX_ONE_TAP_OBJECTS = 20;
/** Bán kính xoá vật theo cạnh nhỏ (tương đối 0..1): 24–96px ở thang 320. */
export const OBJECT_RADIUS_MIN = 0.075; // 24px @320
export const OBJECT_RADIUS_MAX = 0.3; // 96px @320
export const DEFAULT_OBJECT_RADIUS = 0.15; // 48px @320

export type OneTapObjectStatus = 'added' | 'removed' | 'mole' | 'capped';

/** Đổi bán kính tương đối sang px ở thang ảnh có cạnh nhỏ = minSidePx. */
export function objectRadiusToPx(r: number, minSidePx: number): number {
  return clampObjectRadius(r) * minSidePx;
}

/** Kẹp bán kính xoá vật về 0.075..0.3. */
export function clampObjectRadius(r: number): number {
  if (!Number.isFinite(r)) return DEFAULT_OBJECT_RADIUS;
  return Math.min(OBJECT_RADIUS_MAX, Math.max(OBJECT_RADIUS_MIN, r));
}

/**
 * Chạm 1 điểm để xoá 1 vật (pure — không chạm DOM/React).
 * - Chạm trúng vật đã xoá → gỡ vật đó (khôi phục), status 'removed'.
 * - Chạm trúng nốt ruồi đang giữ (protect BẬT) → không đổi, status 'mole'.
 * - Đủ 20 vật → không đổi, status 'capped'.
 * - Còn lại → thêm vật mới, status 'added'.
 * Toạ độ kẹp 0..1, bán kính kẹp 0.075..0.3. Chỉ kiểm tra nốt ruồi tại
 * ĐIỂM CHẠM (như tẩy nốt V42) — vật đè lên nốt ruồi nhưng chạm ngoài
 * nốt ruồi thì vẫn xoá được phần vật đó.
 */
export function toggleOneTapObject(
  objects: readonly Spot[],
  p: { x: number; y: number },
  r: number,
  opts: OneTapOptions = {},
): { objects: Spot[]; status: OneTapObjectStatus } {
  const cx = Math.min(1, Math.max(0, p.x));
  const cy = Math.min(1, Math.max(0, p.y));
  const radius = clampObjectRadius(r);
  const hit = hitOneTapSpot(objects, { x: cx, y: cy }, radius);
  if (hit >= 0) return { objects: objects.filter((_, i) => i !== hit), status: 'removed' };
  if (
    pointHitsProtectedMole(opts.img ?? null, opts.lm ?? null, { x: cx, y: cy }, {
      protectMoles: opts.protectMoles,
      userMoles: opts.userMoles ?? [],
    })
  ) {
    return { objects: [...objects], status: 'mole' };
  }
  if (objects.length >= MAX_ONE_TAP_OBJECTS) return { objects: [...objects], status: 'capped' };
  return { objects: [...objects, { x: cx, y: cy, r: radius }], status: 'added' };
}

/** Gỡ 1 vật đã xoá theo vị trí trong danh sách (nút Hoàn tác từng vật
 * trong panel). Index ngoài khoảng → trả danh sách không đổi. */
export function removeOneTapObject(objects: readonly Spot[], index: number): Spot[] {
  if (index < 0 || index >= objects.length) return [...objects];
  return objects.filter((_, i) => i !== index);
}
