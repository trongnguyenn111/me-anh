/* Filter video — VÒNG 40 (F1).
 * Logic thuần cho tool "Filter video": tái dùng đúng công thức preset ảnh tĩnh
 * (applyColorPass trong pixels.ts — cùng LUT, cùng mergeColorParams) áp lên từng
 * khung hình video qua canvas 2D, xuất bằng canvas.captureStream() +
 * MediaRecorder (xem panel VideoFilterPanel.tsx).
 *
 * Bản gần đúng: xử lý từng khung hình trên máy, KHÔNG phải engine video của
 * Meitu (Meitu Video Retouch/Editor — MEITU-COMPARISON-39 §5, nguồn W O1/O2).
 * Video xuất ra KHÔNG có tiếng (captureStream của canvas không kèm audio).
 *
 * Mọi hàm trong file này đều thuần (không chạm DOM/window/MediaRecorder) để
 * kiểm chứng được bằng Node — xem work/v40/f1/verify-v40-f1.ts. Phần chạm
 * trình duyệt (video element, canvas, MediaRecorder) nằm hết trong panel.
 */
import { getFilter } from './presets';
import { applyColorPass } from './pixels';
import { defaultState } from './types';

/** Cạnh dài tối đa của video xuất (720p). */
export const VIDEO_FILTER_MAX_SIDE = 720;
/** Độ dài tối đa (giây). */
export const VIDEO_FILTER_MAX_SECONDS = 30;
/** Dung lượng file tối đa (byte) — chặn sớm để khỏi treo tab. */
export const VIDEO_FILTER_MAX_FILE_BYTES = 200 * 1024 * 1024;
/** Số khung hình/giây dùng cho captureStream + ước lượng tiến trình. */
export const VIDEO_FILTER_FPS = 30;

/** Thứ tự ưu tiên mime cho MediaRecorder: webm trước, mp4 sau
 *  (Safari không có webm → rơi xuống mp4, iOS 15+ có mp4). */
export const VIDEO_FILTER_MIME_CANDIDATES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4',
] as const;

/** Kích thước đích giữ tỉ lệ, cạnh dài ≤ maxSide, làm tròn xuống số chẵn
 *  (nhiều codec yêu cầu chiều chẵn). Input lỗi (≤0, NaN, vô hạn) → {w:0,h:0},
 *  không throw — panel/harness kiểm tra w/h = 0 rồi báo lỗi. */
export function computeTargetSize(
  srcW: number,
  srcH: number,
  maxSide: number = VIDEO_FILTER_MAX_SIDE,
): { w: number; h: number } {
  if (!Number.isFinite(srcW) || !Number.isFinite(srcH) || srcW <= 0 || srcH <= 0) {
    return { w: 0, h: 0 };
  }
  const cap = Number.isFinite(maxSide) && maxSide > 0 ? maxSide : VIDEO_FILTER_MAX_SIDE;
  const scale = Math.min(1, cap / Math.max(srcW, srcH));
  const w = Math.max(2, Math.floor(srcW * scale / 2) * 2);
  const h = Math.max(2, Math.floor(srcH * scale / 2) * 2);
  return { w, h };
}

/** Kẹp độ mạnh filter về 0..1; NaN / vô hạn / sai kiểu → 0 (không đổi ảnh,
 *  không đen khung — applyColorPass với strength NaN sẽ cho NaN → 0). */
export function clampStrength(s: unknown): number {
  if (typeof s !== 'number' || !Number.isFinite(s)) return 0;
  return Math.min(1, Math.max(0, s));
}

/** Áp 1 preset lên 1 khung hình (in-place), đúng công thức ảnh tĩnh:
 *  adjust trung tính (mọi chỉnh tay = 0) + filter theo id + strength.
 *  Filter id lạ → getFilter trả về preset 'Gốc' (không đổi màu).
 *  Trả về false khi data/w/h không hợp lệ (không crash, không đổi data). */
export function applyVideoFrame(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  filterId: string,
  strength: number,
): boolean {
  if (!data || data.length < w * h * 4 || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return false;
  }
  const filter = getFilter(typeof filterId === 'string' ? filterId : '');
  applyColorPass(data, defaultState().adjust, filter, clampStrength(strength), w, h);
  return true;
}

export interface VideoMeta {
  durationSec: number;
  width: number;
  height: number;
  sizeBytes: number;
}

/** Kiểm tra giới hạn video trước khi xử lý. Video > 30s bị CHẶN (không tự
 *  cắt) để giới hạn 30s được enforce rõ ràng; > 720p thì KHÔNG chặn mà
 *  downscale ở computeTargetSize. */
export function validateVideoMeta(meta: VideoMeta): { ok: boolean; reason?: string } {
  if (!meta || typeof meta !== 'object') return { ok: false, reason: 'Không đọc được thông tin video.' };
  if (!Number.isFinite(meta.durationSec) || meta.durationSec <= 0) {
    return { ok: false, reason: 'Không đọc được độ dài video.' };
  }
  if (meta.durationSec > VIDEO_FILTER_MAX_SECONDS) {
    return {
      ok: false,
      reason: `Video dài ${meta.durationSec.toFixed(1)}s — tính năng chỉ hỗ trợ tối đa ${VIDEO_FILTER_MAX_SECONDS}s.`,
    };
  }
  if (!Number.isFinite(meta.width) || !Number.isFinite(meta.height) || meta.width <= 0 || meta.height <= 0) {
    return { ok: false, reason: 'Không đọc được kích thước video.' };
  }
  if (Number.isFinite(meta.sizeBytes) && meta.sizeBytes > VIDEO_FILTER_MAX_FILE_BYTES) {
    return { ok: false, reason: 'File video quá lớn (tối đa 200MB).' };
  }
  return { ok: true };
}

/** Chọn mime đầu tiên mà trình duyệt hỗ trợ (isSupported = MediaRecorder.isTypeSupported).
 *  Trả null khi không có mime nào → panel tắt nút xuất + báo lỗi.
 *  V42 (F7): thêm `candidates` tuỳ chọn để Video Editor ưu tiên webm kèm opus
 *  (track nhạc) — mặc định giữ danh sách cũ nên các tool cũ không đổi hành vi. */
export function pickMimeType(
  isSupported: (mime: string) => boolean,
  candidates: readonly string[] = VIDEO_FILTER_MIME_CANDIDATES,
): string | null {
  if (typeof isSupported !== 'function') return null;
  for (const mime of candidates) {
    try {
      if (isSupported(mime)) return mime;
    } catch {
      // isTypeSupported lạ thì bỏ qua mime đó, thử mime sau.
    }
  }
  return null;
}

/** Đuôi file theo mime đã chọn. */
export function outputExtension(mime: string | null): 'mp4' | 'webm' | '' {
  if (!mime) return '';
  return mime.includes('mp4') ? 'mp4' : 'webm';
}

/** Tên file xuất: giữ tên gốc, đổi đuôi theo mime.
 *  V41 (F6): thêm hậu tố tuỳ chọn (mặc định '-filter' như F1) để tool
 *  Retouch video xuất '-retouch' mà không nhân đôi logic tên file. */
export function buildOutputName(baseName: string, mime: string | null, suffix = '-filter'): string {
  const ext = outputExtension(mime);
  const base = (typeof baseName === 'string' && baseName ? baseName : 'video')
    .replace(/\.[^.]*$/, '')
    .replace(/[^\w\-À-ỹ. ]+/g, '_');
  const suf = typeof suffix === 'string' && suffix ? suffix : '-filter';
  return ext ? `${base}${suf}.${ext}` : `${base}${suf}`;
}

/** Ước lượng số khung hình (phục vụ thanh tiến trình). */
export function estimateFrameCount(durationSec: number, fps: number = VIDEO_FILTER_FPS): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  if (!Number.isFinite(fps) || fps <= 0) return 0;
  return Math.max(0, Math.round(durationSec * fps));
}

/** Tiến trình 0..100, kẹp biên; total ≤ 0 → 0. */
export function computeProgress(done: number, total: number): number {
  if (!Number.isFinite(done) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.min(100, Math.max(0, (done / total) * 100));
}

/**
 * Bơm khung hình thuần (để test logic huỷ + tiến trình bằng Node):
 * gọi nextFrame() lấy từng khung, áp apply() lên data, báo onProgress sau
 * mỗi khung, dừng ngay khi signal.aborted (kể cả khi abort xảy ra giữa chừng
 * qua onProgress). nextFrame() trả null = hết khung.
 * Dùng trong panel theo cùng mẫu: vòng lặp rVFC kiểm tra AbortSignal trước
 * mỗi khung và dừng recorder khi huỷ.
 */
export async function pumpFrames(opts: {
  nextFrame: () => { data: Uint8ClampedArray; width: number; height: number } | null;
  apply: (data: Uint8ClampedArray, w: number, h: number) => void;
  onProgress: (done: number, total: number) => void;
  totalFrames: number;
  signal: AbortSignal;
}): Promise<{ processed: number; cancelled: boolean }> {
  let processed = 0;
  while (!opts.signal.aborted) {
    const frame = opts.nextFrame();
    if (!frame) break;
    opts.apply(frame.data, frame.width, frame.height);
    processed += 1;
    opts.onProgress(processed, opts.totalFrames);
    // Nhường event loop để nút Huỷ / AbortSignal kịp chạy giữa các khung.
    await Promise.resolve();
  }
  return { processed, cancelled: opts.signal.aborted };
}
