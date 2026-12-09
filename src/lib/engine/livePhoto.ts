/* Chỉnh Live — VÒNG 41 (F2).
 * Tool "Chỉnh Live" kiểu Meitu "Chỉnh Live" (MEITU-COMPARISON-39 §2) —
 * BẢN GẦN ĐÚNG client, KHÔNG phải định dạng Live Photo gốc của Apple:
 *  - Nạp file video (.mov/.mp4 — phần chuyển động của Live Photo).
 *  - Chọn khung hình chính (key frame) bằng thanh trượt thời gian.
 *  - Áp 1 preset ảnh tĩnh + làm mịn nhẹ lên key frame (tái dùng đúng công
 *    thức preset của videoFilter.ts / pixels.ts — KHÔNG viết engine video
 *    thứ hai).
 *  - Xuất (a) key frame đã sửa thành JPEG, (b) clip chuyển động quanh key
 *    frame tái mã hoá qua pipeline videoFilter (tối đa 3s, không tiếng,
 *    cap 720p như F1 V40).
 *
 * Mọi hàm trong file này đều thuần (không chạm DOM/window/MediaRecorder) để
 * kiểm chứng được bằng Node — xem work/v41/f2/verify-v41-f2.ts. Phần chạm
 * trình duyệt (video element, canvas, MediaRecorder) nằm hết trong panel.
 */
import {
  VIDEO_FILTER_MAX_SIDE,
  applyVideoFrame,
  computeTargetSize,
} from './videoFilter';

/** Độ dài tối đa của clip chuyển động xuất ra (giây). */
export const LIVE_PHOTO_MAX_CLIP_SECONDS = 3;
/** Cạnh dài tối đa của key frame / clip xuất (720p, như F1 V40). */
export const LIVE_PHOTO_MAX_SIDE = VIDEO_FILTER_MAX_SIDE;
/** Độ mịn mặc định của key frame ("làm mịn nhẹ"). */
export const LIVE_PHOTO_DEFAULT_SMOOTH = 0.25;
/** Chất lượng JPEG khi xuất key frame. */
export const LIVE_PHOTO_JPEG_QUALITY = 0.92;

/** Kẹp thời gian key frame về [0, duration]; NaN / vô hạn / sai kiểu → 0. */
export function clampKeyTime(t: unknown, durationSec: number): number {
  if (typeof t !== 'number' || !Number.isFinite(t)) return 0;
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  return Math.min(durationSec, Math.max(0, t));
}

/** Ánh xạ thời gian → chỉ số khung hình: floor(t / duration * frameCount),
 *  kẹp về [0, frameCount - 1]. frameCount ≤ 0 / duration ≤ 0 → 0
 *  (không throw — panel/harness kiểm tra). */
export function timeToFrameIndex(
  tSec: number,
  durationSec: number,
  frameCount: number,
): number {
  if (!Number.isFinite(frameCount) || frameCount <= 0) return 0;
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  const t = clampKeyTime(tSec, durationSec);
  if (t >= durationSec) return frameCount - 1; // key ở cuối video → khung cuối
  const idx = Math.floor((t / durationSec) * frameCount);
  return Math.min(frameCount - 1, Math.max(0, idx));
}

/** Trích key frame tại thời gian t từ danh sách khung hình (mảng đã nạp sẵn,
 *  vd từ rVFC / test tổng hợp). Trả null khi mảng rỗng / thời lượng lỗi. */
export function extractKeyFrame<T>(
  frames: readonly T[],
  tSec: number,
  durationSec: number,
): T | null {
  if (!frames || frames.length === 0) return null;
  if (!Number.isFinite(durationSec) || durationSec <= 0) return null;
  return frames[timeToFrameIndex(tSec, durationSec, frames.length)] ?? null;
}

/** Cửa sổ clip quanh key frame: dài tối đa windowSec, căn giữa key frame
 *  rồi kẹp vào [0, duration]. Video ngắn hơn window → cả video.
 *  Trả về { start, end } với end - start ≤ windowSec (sai số float ≤ 1e-9). */
export function computeClipWindow(
  keyTimeSec: number,
  durationSec: number,
  windowSec: number = LIVE_PHOTO_MAX_CLIP_SECONDS,
): { start: number; end: number } {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return { start: 0, end: 0 };
  const win =
    Number.isFinite(windowSec) && windowSec > 0
      ? windowSec
      : LIVE_PHOTO_MAX_CLIP_SECONDS;
  const key = clampKeyTime(keyTimeSec, durationSec);
  if (durationSec <= win) return { start: 0, end: durationSec };
  let start = key - win / 2;
  start = Math.min(Math.max(0, start), durationSec - win);
  return { start, end: start + win };
}

/** Kẹp độ mịn về 0..1; NaN / vô hạn / sai kiểu → 0 (không mịn). */
export function clampSmooth(s: unknown): number {
  if (typeof s !== 'number' || !Number.isFinite(s)) return 0;
  return Math.min(1, Math.max(0, s));
}

/** Box blur 3×3 (radius 1, biên clamp) trên kênh R/G/B, giữ nguyên alpha.
 *  Trả mảng mới; input lỗi (w/h ≤ 0, data ngắn) → trả bản sao của data
 *  (không throw, không đổi data gốc). */
export function boxBlur3(
  data: Uint8ClampedArray,
  w: number,
  h: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data);
  if (!data || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return out;
  if (data.length < w * h * 4) return out;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = Math.min(h - 1, Math.max(0, y + dy));
        for (let dx = -1; dx <= 1; dx++) {
          const xx = Math.min(w - 1, Math.max(0, x + dx));
          const i = (yy * w + xx) * 4;
          r += data[i]!;
          g += data[i + 1]!;
          b += data[i + 2]!;
          n += 1;
        }
      }
      const o = (y * w + x) * 4;
      out[o] = Math.round(r / n);
      out[o + 1] = Math.round(g / n);
      out[o + 2] = Math.round(b / n);
    }
  }
  return out;
}

/** Làm mịn nhẹ (in-place): trộn data với bản box-blur theo tỉ lệ amount
 *  (0 = giữ nguyên, 1 = blur hoàn toàn). amount kẹp 0..1.
 *  Trả false khi data/w/h không hợp lệ (không crash, không đổi data). */
export function applyLightSmooth(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  amount: number,
): boolean {
  if (!data || data.length < w * h * 4 || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return false;
  }
  const amt = clampSmooth(amount);
  if (amt <= 0) return true;
  const blurred = boxBlur3(data, w, h);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.round(data[i]! * (1 - amt) + blurred[i]! * amt);
    data[i + 1] = Math.round(data[i + 1]! * (1 - amt) + blurred[i + 1]! * amt);
    data[i + 2] = Math.round(data[i + 2]! * (1 - amt) + blurred[i + 2]! * amt);
  }
  return true;
}

/** Áp 1 preset + làm mịn nhẹ lên key frame (in-place), đúng công thức ảnh
 *  tĩnh: applyVideoFrame (preset → applyColorPass) rồi applyLightSmooth.
 *  Filter id lạ → preset 'Gốc'; smooth ≤ 0 → chỉ filter.
 *  Trả false khi data/w/h không hợp lệ. */
export function applyLiveKeyFrame(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  filterId: string,
  strength: number,
  smooth: number,
): boolean {
  if (!applyVideoFrame(data, w, h, filterId, strength)) return false;
  applyLightSmooth(data, w, h, smooth);
  return true;
}

/** Kích thước đích của key frame / clip (giữ tỉ lệ, cạnh dài ≤ 720p,
 *  chiều chẵn) — tái dùng computeTargetSize của videoFilter. */
export function computeLiveTargetSize(srcW: number, srcH: number): { w: number; h: number } {
  return computeTargetSize(srcW, srcH, LIVE_PHOTO_MAX_SIDE);
}

/** Tên file key frame JPEG: giữ tên gốc, hậu tố -live-keyframe.jpg. */
export function buildLiveKeyframeName(baseName: string): string {
  const base = (typeof baseName === 'string' && baseName ? baseName : 'livephoto')
    .replace(/\.[^.]*$/, '')
    .replace(/[^\w\-À-ỹ. ]+/g, '_');
  return `${base}-live-keyframe.jpg`;
}

/** Tên file clip chuyển động: giữ tên gốc, hậu tố -live-clip + đuôi theo mime. */
export function buildLiveClipName(baseName: string, mime: string | null): string {
  const ext = mime && mime.includes('mp4') ? 'mp4' : mime ? 'webm' : '';
  const base = (typeof baseName === 'string' && baseName ? baseName : 'livephoto')
    .replace(/\.[^.]*$/, '')
    .replace(/[^\w\-À-ỹ. ]+/g, '_');
  return ext ? `${base}-live-clip.${ext}` : `${base}-live-clip`;
}
