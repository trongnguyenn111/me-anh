/* Video Editor — VÒNG 42 (F7).
 * Logic thuần cho tool "Video Editor": ghép 2–3 clip + transitions +
 * nhạc nền do người dùng tải lên.
 *
 * Nguồn: Meitu có "Video Retouch + Video Editor (cắt, nhạc, chữ động,
 * filter, transitions, Low-Light Fix, Color Boost, Noise Reduction)"
 * (MEITU-COMPARISON-39 §5, nguồn W O1/O2). Mê Ảnh ĐÃ CÓ filter video
 * (V40 F1, videoFilter.ts) + video retouch (V41 F6, videoRetouch.ts)
 * nhưng CHƯA CÓ video editor — file này là phần còn thiếu đó, bản GẦN
 * ĐÚNG client (xem giới hạn dưới).
 *
 * TÁI DÙNG pipeline từng-khung của videoFilter.ts (V40 F1): cùng cap
 * 720p/30s, cùng validateVideoMeta / computeTargetSize / pickMimeType /
 * buildOutputName, cùng cách xuất canvas.captureStream() + MediaRecorder
 * (xem panel VideoEditorPanel.tsx). File này CHỈ thêm toán transition
 * thuần + model clip/timeline + kiểm tra file nhạc — KHÔNG viết engine
 * video thứ hai.
 *
 * Giới hạn (panel ghi rõ, KHÔNG claim hơn):
 * - Transition là pha trộn từng khung hình trên canvas 2D bằng CPU,
 *   không phải GPU / không phải engine video của Meitu.
 * - Xuất tối đa 720p; nhạc do người dùng tự tải lên (mp3/m4a), KHÔNG có
 *   thư viện nhạc sẵn; ĐÃ có chữ động từ V43 (F1) — xem cuối file.
 * - VÒNG 44 (F2) thêm 2 transition mới: 'fade-black' (mờ dần sang đen
 *   rồi hiện lên) + 'zoom' (clip trước phóng to dần trong khi clip sau
 *   pha vào) — cùng thời lượng chọn 0,5/1/2s, cùng dispatcher
 *   blendTransitionFrame; transition cũ (dissolve/wipe/slide) giữ nguyên.
 * - VÒNG 45 (F1) sửa 2 giới hạn của V44: (a) zoom lấy mẫu bilinear thay
 *   nearest-neighbour — cạnh xiên trong khung giữa transition mượt hơn
 *   (đo RMS lệch khỏi đường thẳng + số hàng phẳng, xem harness); (b)
 *   fade-black GIỮ ĐEN ở giữa transition (progress 0,4–0,6 → đen tuyệt
 *   đối) thay vì chỉ chạm đen đúng 1 điểm p=0,5 — vì MediaRecorder ghi
 *   theo đồng hồ riêng, khung đen đúng 1 điểm thường bị lệch lấy mẫu
 *   (V44 đo mean ~24 ở webm thật) trong khi VP9 KHÔNG phải nguyên nhân
 *   (đo riêng: khung đen tuyệt đối qua VP9 5Mbps vẫn mean 0,00; mức 25
 *   giữ 24,00 — xem f1-report.md). Với đoạn đen giữ 20% transition,
 *   mọi khung lấy mẫu quanh giữa đều đen thật (đo lại bằng ffmpeg).
 * - VÒNG 49 (F7) thêm 1 transition mới: 'open-horizontal' (Mở ngang từ giữa)
 *   — chuyển thể từ "horizontal opening" của Meitu Xiuxiu, cùng bài
 *   programmer.help 29/09/2021 như V48 (mục 2 của bài liệt kê cả
 *   "Vertical opening / horizontal opening", mỗi hiệu ứng kèm ảnh chụp
 *   Meitu — "Meitu XiuXiu [horizontal opening]"; V48 chỉ làm vertical).
 *   Gốc là hiệu ứng mở 1 ảnh đơn (ảnh hiện dần thành dải dọc ở giữa,
 *   mở rộng sang 2 bên trên nền đen); ở đây vùng hiện là clip B, ngoài
 *   vùng vẫn là clip A (t=0 → toàn A, t=1 → toàn B, đúng như transition
 *   cũ). Các hiệu ứng còn lại trong bài đã có dạng tương đương (fade ≈
 *   dissolve/fade-black, push-close/pull-far ≈ zoom, card frame là khung
 *   ảnh không phải transition, grayscale gradient là hiệu ứng màu) nên
 *   không thêm nữa. KHÔNG thêm kiểu chữ động mới ở V49: không tìm được
 *   tên kiểu chữ động nào gắn riêng với Meitu (tìm lại 09/12: chỉ thấy
 *   tên kiểu chữ của editor khác — CinemaDrop, MotionShine...).
 * - VÒNG 50 (F7) KHÔNG thêm transition/kiểu chữ động mới: kiểm tra lại
 *   09/12 — bài programmer.help chỉ có 6 mục, đã dùng hết (vertical /
 *   horizontal / square opening đã làm V48–V49; fade ≈ dissolve /
 *   fade-black, push-close / pull-far ≈ zoom; card frame là khung ảnh,
 *   grayscale gradient là hiệu ứng màu — cả 2 đều không phải transition
 *   2 clip, xem phán đoán V48); bài "tiếp theo" về transition 2 ảnh mà
 *   tác giả hứa trong lời mở đầu KHÔNG tìm thấy trên mạng; nguồn chính
 *   thức (MEITU-COMPARISON-39 §5) chỉ ghi chung "transitions" / "chữ
 *   động", không liệt kê tên; 7 lượt tìm web EN+ZH ngày 09/12 không thấy
 *   tên transition/kiểu chữ nào gắn riêng với Meitu (chỉ tên của editor
 *   khác — CapCut/剪映, Mixos...). Muốn thêm nữa cần ảnh chụp menu
 *   transition trong app Meitu thật (Trọng chụp trên iPhone) — xem
 *   work/v50/f7/f7-report.md. Vòng này chỉ ghi nhận kết quả kiểm tra +
 *   hồi quy đầy đủ 9 transition + 4 kiểu chữ cũ (harness + webm thật).
 * - VÒNG 51 (F7) — tìm thêm 1 lượt (4 truy vấn EN+ZH, 09/12): vẫn KHÔNG
 *   thấy tên transition/kiểu chữ động nào gắn riêng với Meitu (kết quả
 *   chỉ còn mô tả chung "transitions"/"5000+ hiệu ứng" không liệt kê,
 *   tên của editor khác — CapCut/剪映, Filmora, vidstudio — hoặc video
 *   Douyin dạy 剪映, không phải Meitu; xem work/v51/f7/f7-report.md).
 *   Vì vậy V51 KHÔNG thêm transition/kiểu chữ mới mà thêm TRACK STICKER
 *   trên video (xem cuối file): Meitu Video Editor CÓ sticker — listing
 *   Google Play chính thức O2 ghi "Video editor: ...; VIP mở
 *   filter/template/sticker/AR effect/frame cao cấp" (meitu-official-
 *   features.md dòng 94; MEITU-COMPARISON-39 §5). Mức tin cậy: tên tính
 *   năng "sticker trong Video Editor" đã xác minh từ nguồn chính thức,
 *   nhưng listing không liệt kê tên/hình từng sticker nên hình sticker
 *   cụ thể TÁI DÙNG bộ sticker của app (11 hình đã có cho ảnh, overlay.ts)
 *   — panel ghi rõ, KHÔNG claim là sticker gốc Meitu. Cần ảnh chụp menu
 *   sticker/transition trong app Meitu thật mới biết tên/hình gốc.
 * - Không có tiếng gốc của clip (canvas.captureStream không kèm audio
 *   gốc) — chỉ có nhạc nền nếu người dùng tải lên.
 * - Không có tiếng gốc của clip (canvas.captureStream không kèm audio
 *   gốc) — chỉ có nhạc nền nếu người dùng tải lên.
 *
 * Mọi hàm trong file này đều thuần (không chạm DOM/window/MediaRecorder)
 * để kiểm chứng được bằng Node — xem work/v42/f7/verify-v42-f7.ts.
 * Phần chạm trình duyệt (video element, canvas, AudioContext,
 * MediaRecorder) nằm hết trong panel.
 */
import {
  VIDEO_FILTER_MAX_FILE_BYTES,
  VIDEO_FILTER_MAX_SECONDS,
  VIDEO_FILTER_MAX_SIDE,
  applyVideoFrame,
  clampStrength,
  pickMimeType,
} from './videoFilter';
import { FILTERS, getFilter } from './presets';
import { STICKER_KINDS, drawSticker, type StickerKind } from './overlay';

/** Số clip tối thiểu/tối đa (cần ≥2 clip mới có mối nối để transition). */
export const VIDEO_EDITOR_MIN_CLIPS = 2;
export const VIDEO_EDITOR_MAX_CLIPS = 3;
/** Cạnh dài tối đa của video xuất (720p, như filter video). */
export const VIDEO_EDITOR_MAX_SIDE = VIDEO_FILTER_MAX_SIDE;
/** Số khung hình/giây dùng cho captureStream + ước lượng tiến trình. */
export const VIDEO_EDITOR_FPS = 30;
/** Độ dài tối đa mỗi clip (giây) — tái dùng cap 30s của videoFilter. */
export const VIDEO_EDITOR_MAX_CLIP_SECONDS = VIDEO_FILTER_MAX_SECONDS;
/** Độ dài tối đa toàn bộ timeline sau khi trừ overlap (giây). */
export const VIDEO_EDITOR_MAX_TOTAL_SECONDS = 90;
/** Dung lượng file video tối đa (byte) — tái dùng cap 200MB của videoFilter. */
export const VIDEO_EDITOR_MAX_FILE_BYTES = VIDEO_FILTER_MAX_FILE_BYTES;
/** Dung lượng file nhạc tối đa (byte) — 50MB đủ cho mp3/m4a vài phút. */
export const VIDEO_EDITOR_MAX_AUDIO_BYTES = 50 * 1024 * 1024;
/** Các thời lượng transition cho người dùng chọn (giây). */
export const VIDEO_EDITOR_TRANSITION_DURATIONS = [0.5, 1, 2] as const;

/** Kiểu transition giữa 2 clip. 'cut' = cắt cứng (không pha trộn).
 *  V44 (F2) thêm 'fade-black' + 'zoom'. V48 (F7) thêm 'open-vertical' +
 *  'open-square' (chuyển thể từ hiệu ứng mở ảnh của Meitu — xem đầu file).
 *  V49 (F7) thêm 'open-horizontal' (chuyển thể từ "horizontal opening"
 *  cùng bài — xem đầu file). */
export type VideoTransitionKind =
  | 'cut'
  | 'dissolve'
  | 'wipe'
  | 'slide'
  | 'fade-black'
  | 'zoom'
  | 'open-vertical'
  | 'open-square'
  | 'open-horizontal';

export const VIDEO_TRANSITIONS: readonly VideoTransitionKind[] = [
  'cut',
  'dissolve',
  'wipe',
  'slide',
  'fade-black',
  'zoom',
  'open-vertical',
  'open-square',
  'open-horizontal',
] as const;

/** Nhãn tiếng Việt cho từng kiểu transition (panel dùng). */
export const VIDEO_TRANSITION_LABELS: Record<VideoTransitionKind, string> = {
  cut: 'Cắt cứng',
  dissolve: 'Dissolve (pha trộn)',
  wipe: 'Wipe (quét trái → phải)',
  slide: 'Slide (trượt)',
  'fade-black': 'Fade to Black (mờ sang đen)',
  zoom: 'Zoom (phóng to dần)',
  'open-vertical': 'Mở dọc từ giữa',
  'open-square': 'Mở vuông từ giữa',
  'open-horizontal': 'Mở ngang từ giữa',
};

/** Một clip trong timeline. `transition` + `transitionDuration` mô tả
 *  cách clip này ĐI VÀO (mối nối với clip trước); clip đầu tiên bỏ qua
 *  2 trường này. `start`/`end` là trim theo giây trên video gốc.
 *  V44 (F1): mỗi clip có filter riêng (`filterId` + `filterStrength`,
 *  tái dùng đúng 65 preset của app trong presets.ts, áp qua cùng công
 *  thức applyVideoFrame của videoFilter.ts — KHÔNG bịa filter mới).
 *  Hai trường này là tuỳ chọn để clip cũ (không có filter) vẫn hợp lệ:
 *  thiếu → 'original' (không đổi màu) + cường độ 1. */
export interface VideoEditorClip {
  id: string;
  name: string;
  /** Độ dài video gốc (giây). */
  duration: number;
  /** Điểm bắt đầu trim (giây, ≥0). */
  start: number;
  /** Điểm kết thúc trim (giây, ≤ duration). */
  end: number;
  /** Kiểu transition khi clip này bắt đầu (mối nối với clip trước). */
  transition: VideoTransitionKind;
  /** Thời lượng transition (giây) — chọn trong 0,5 / 1 / 2. */
  transitionDuration: number;
  /** Id preset filter của riêng clip này (65 preset trong presets.ts).
   *  Id lạ → chuẩn hoá về 'original'. Mặc định 'original'. */
  filterId?: string;
  /** Cường độ filter riêng của clip, 0..1 (panel hiển thị 0–100%).
   *  0 = không đổi màu. Mặc định 1. */
  filterStrength?: number;
}

/** Filter mặc định của clip mới: 'Gốc' (không đổi màu). */
export const VIDEO_CLIP_FILTER_DEFAULT_ID = 'original';
/** Cường độ filter mặc định của clip mới: 100%. */
export const VIDEO_CLIP_FILTER_DEFAULT_STRENGTH = 1;
/** Danh sách preset filter dùng được cho từng clip (đúng 65 preset của
 *  app — cùng FILTERS mà Filter video + panel Filter dùng). */
export const VIDEO_CLIP_FILTERS = FILTERS;

/** Kẹp t về 0..1; NaN / vô hạn / sai kiểu → 0. */
export function clampTransitionProgress(t: unknown): number {
  if (typeof t !== 'number' || !Number.isFinite(t)) return 0;
  return Math.min(1, Math.max(0, t));
}

/** Kẹp thời lượng transition về 0..2s; NaN / vô hạn / sai kiểu → 1
 *  (mặc định). 0 = không pha (cắt cứng dù kiểu khác 'cut'). */
export function clampTransitionDuration(d: unknown): number {
  if (typeof d !== 'number' || !Number.isFinite(d)) return 1;
  return Math.min(2, Math.max(0, d));
}

/** Kẹp trim start/end vào [0, duration]; end ≤ start → end = start
 *  (clip rỗng, timeline sẽ bỏ qua). duration ≤ 0 / không hữu hạn →
 *  { start: 0, end: 0 }. */
export function clampTrim(clip: Pick<VideoEditorClip, 'duration' | 'start' | 'end'>): {
  start: number;
  end: number;
} {
  const dur = typeof clip.duration === 'number' && Number.isFinite(clip.duration) ? Math.max(0, clip.duration) : 0;
  if (dur <= 0) return { start: 0, end: 0 };
  const s = typeof clip.start === 'number' && Number.isFinite(clip.start) ? Math.min(dur, Math.max(0, clip.start)) : 0;
  let e = typeof clip.end === 'number' && Number.isFinite(clip.end) ? Math.min(dur, Math.max(0, clip.end)) : dur;
  if (e <= s) e = s;
  return { start: s, end: e };
}

/** Độ dài sau trim của 1 clip (giây). */
export function trimmedDuration(clip: Pick<VideoEditorClip, 'duration' | 'start' | 'end'>): number {
  const { start, end } = clampTrim(clip);
  return Math.max(0, end - start);
}

/** Overlap (giây) mà transition của clip này "ăn" vào clip trước:
 *  'cut' hoặc duration 0 → 0 (cắt cứng); còn lại = min(duration
 *  transition, độ dài trim clip này, độ dài trim clip trước). */
export function transitionOverlap(
  clip: Pick<VideoEditorClip, 'duration' | 'start' | 'end' | 'transition' | 'transitionDuration'>,
  prevTrimmed: number,
): number {
  if (clip.transition === 'cut') return 0;
  const d = clampTransitionDuration(clip.transitionDuration);
  if (d <= 0) return 0;
  const mine = trimmedDuration(clip);
  if (mine <= 0 || prevTrimmed <= 0) return 0;
  return Math.min(d, mine, prevTrimmed);
}

export interface TimelineSegment {
  /** Chỉ số clip trong mảng gốc. */
  clipIndex: number;
  /** Vị trí bắt đầu/kết thúc của clip trên timeline (giây). */
  start: number;
  end: number;
  /** Kiểu transition đi vào segment này ('cut' với clip đầu). */
  transitionIn: VideoTransitionKind;
  /** Overlap với clip trước (giây) — 0 khi 'cut' hoặc clip đầu. */
  overlap: number;
}

export interface VideoTimeline {
  segments: TimelineSegment[];
  /** Tổng thời lượng = tổng độ dài trim − tổng overlap transition. */
  totalDuration: number;
}

/** Tính timeline từ danh sách clip: clip trim rỗng (độ dài 0) bị bỏ qua;
 *  segment i (i≥1) bắt đầu sớm hơn `overlap` giây so với cuối segment
 *  trước — đó là vùng transition 2 clip chồng nhau. */
export function computeTimeline(clips: readonly VideoEditorClip[]): VideoTimeline {
  const segments: TimelineSegment[] = [];
  let cursor = 0;
  let prevTrimmed = 0;
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i]!;
    const dur = trimmedDuration(clip);
    if (dur <= 0) continue;
    const overlap = segments.length === 0 ? 0 : transitionOverlap(clip, prevTrimmed);
    const start = cursor - overlap;
    const end = start + dur;
    segments.push({
      clipIndex: i,
      start,
      end,
      transitionIn: segments.length === 0 ? 'cut' : clip.transition,
      overlap,
    });
    cursor = end;
    prevTrimmed = dur;
  }
  return { segments, totalDuration: cursor };
}

/** Kết quả lấy mẫu 1 thời điểm trên timeline: clip nào đang chiếu, thời
 *  gian cục bộ trong clip đó, và (khi đang trong vùng transition) clip
 *  trước + tiến độ pha trộn 0..1. */
export interface TimelineSample {
  clipIndex: number;
  /** Thời gian cục bộ trong clip đang chiếu (giây, đã cộng trim start). */
  localTime: number;
  /** Clip trước (chỉ khi đang trong vùng transition), null nếu không. */
  fromClipIndex: number | null;
  /** Thời gian cục bộ trong clip trước (giây, đã cộng trim start). */
  fromLocalTime: number | null;
  /** Tiến độ transition 0..1 (0 = chưa pha, 1 = xong). */
  progress: number;
  /** Kiểu transition đang diễn ra ('cut' khi không có transition). */
  transition: VideoTransitionKind;
}

/** Lấy mẫu timeline tại thời điểm t (giây). t ngoài biên được kẹp về
 *  [0, total]. Timeline rỗng → null. */
export function sampleTimeline(
  timeline: VideoTimeline,
  clips: readonly VideoEditorClip[],
  t: number,
): TimelineSample | null {
  if (!timeline || timeline.segments.length === 0) return null;
  const total = timeline.totalDuration;
  const tt = typeof t === 'number' && Number.isFinite(t) ? Math.min(total, Math.max(0, t)) : 0;
  // Tìm segment chứa t: các segment CHỒNG nhau trong vùng transition
  // (seg sau bắt đầu trước khi seg trước kết thúc) nên phải chọn segment
  // MUỘN NHẤT có start ≤ t — trong vùng transition clip "đến" là clip
  // đang chiếu chính, clip trước chỉ là nguồn pha.
  let seg = timeline.segments[timeline.segments.length - 1]!;
  for (const s of timeline.segments) {
    if (s.start <= tt) seg = s;
  }
  const clip = clips[seg.clipIndex]!;
  const { start: trimStart } = clampTrim(clip);
  const localTime = trimStart + (tt - seg.start);
  // Đang trong vùng transition đi vào segment này? (Segment đầu luôn có
  // overlap = 0 nên segIdx > 0 mỗi khi vào nhánh này — kiểm tra phòng thủ.)
  if (seg.overlap > 0 && tt < seg.start + seg.overlap && timeline.segments.length > 1) {
    const segIdx = timeline.segments.indexOf(seg);
    if (segIdx <= 0) {
      return {
        clipIndex: seg.clipIndex,
        localTime,
        fromClipIndex: null,
        fromLocalTime: null,
        progress: 0,
        transition: 'cut',
      };
    }
    const prevSeg = timeline.segments[segIdx - 1]!;
    const prevClip = clips[prevSeg.clipIndex]!;
    const { start: prevTrimStart } = clampTrim(prevClip);
    const progress = (tt - seg.start) / seg.overlap;
    return {
      clipIndex: seg.clipIndex,
      localTime,
      fromClipIndex: prevSeg.clipIndex,
      fromLocalTime: prevTrimStart + (tt - prevSeg.start),
      progress: clampTransitionProgress(progress),
      transition: seg.transitionIn,
    };
  }
  return {
    clipIndex: seg.clipIndex,
    localTime,
    fromClipIndex: null,
    fromLocalTime: null,
    progress: 0,
    transition: 'cut',
  };
}

/** Kiểm tra data/w/h hợp lệ (cùng điều kiện với applyVideoFrame). */
function validFrame(
  data: Uint8ClampedArray | null | undefined,
  w: number,
  h: number,
): data is Uint8ClampedArray {
  return (
    !!data &&
    data.length >= w * h * 4 &&
    Number.isFinite(w) &&
    Number.isFinite(h) &&
    w > 0 &&
    h > 0
  );
}

function validPair(
  a: Uint8ClampedArray | null | undefined,
  b: Uint8ClampedArray | null | undefined,
  out: Uint8ClampedArray | null | undefined,
  w: number,
  h: number,
): boolean {
  return validFrame(a, w, h) && validFrame(b, w, h) && validFrame(out, w, h);
}

/**
 * Dissolve / crossfade — pha trộn từng pixel: out = a*(1-t) + b*t.
 * t=0 → y hệt A (diff 0), t=1 → y hệt B, t=0,5 → trung bình 2 khung
 * (sai số ≤1 do làm tròn). Kênh alpha cũng lerp như RGB.
 * Trả false khi input lỗi (không crash, không đổi out).
 */
export function crossfadeFrame(
  out: Uint8ClampedArray,
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  t: number,
): boolean {
  if (!validPair(a, b, out, w, h)) return false;
  const p = clampTransitionProgress(t);
  const n = w * h * 4;
  for (let i = 0; i < n; i++) {
    out[i] = a[i]! * (1 - p) + b[i]! * p;
  }
  return true;
}

/**
 * Wipe — quét: tới tiến độ t, phần đã quét hiện khung B, phần còn lại
 * vẫn khung A. Mặc định quét trái → phải (dir 'ltr'); 'rtl' quét phải
 * → trái. t=0,5 → nửa trái B + nửa phải A (diff 0 từng nửa, với w chẵn).
 * Trả false khi input lỗi.
 */
export function wipeFrame(
  out: Uint8ClampedArray,
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  t: number,
  dir: 'ltr' | 'rtl' = 'ltr',
): boolean {
  if (!validPair(a, b, out, w, h)) return false;
  const p = clampTransitionProgress(t);
  const boundary = Math.min(w, Math.max(0, Math.floor(p * w)));
  const n = w * h;
  for (let px = 0; px < n; px++) {
    const x = px % w;
    const fromB = dir === 'ltr' ? x < boundary : x >= w - boundary;
    const src = fromB ? b : a;
    const i = px * 4;
    out[i] = src[i]!;
    out[i + 1] = src[i + 1]!;
    out[i + 2] = src[i + 2]!;
    out[i + 3] = src[i + 3]!;
  }
  return true;
}

/**
 * Slide — khung B trượt vào từ phải, đẩy khung A sang trái: tại tiến độ
 * t, B đã vào được `round(t*w)` cột, bắt đầu từ cột `offset =
 * round((1-t)*w)`; cột < offset hiện A, còn lại hiện B (phần B lấy từ
 * cột 0 của nó). t=0 → toàn A, t=1 → toàn B, t=0,5 → nửa trái A + nửa
 * phải là nửa trái của B (diff 0 từng nửa, với w chẵn).
 * Trả false khi input lỗi.
 */
export function slideFrame(
  out: Uint8ClampedArray,
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  t: number,
): boolean {
  if (!validPair(a, b, out, w, h)) return false;
  const p = clampTransitionProgress(t);
  const offset = Math.min(w, Math.max(0, Math.round((1 - p) * w)));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (x < offset) {
        out[i] = a[i]!;
        out[i + 1] = a[i + 1]!;
        out[i + 2] = a[i + 2]!;
        out[i + 3] = a[i + 3]!;
      } else {
        const j = (y * w + (x - offset)) * 4;
        out[i] = b[j]!;
        out[i + 1] = b[j + 1]!;
        out[i + 2] = b[j + 2]!;
        out[i + 3] = b[j + 3]!;
      }
    }
  }
  return true;
}

/**
 * Fade-to-black — VÒNG 44 (F2) + VÒNG 45 (F1, giữ đen ở giữa).
 * Nửa đầu mờ dần khung A sang đen, nửa sau hiện dần khung B từ đen,
 * NHƯNG giữ đen tuyệt đối trong đoạn giữa: p ∈ [0,4, 0,6] → đen toàn
 * khung (RGB = 0 chính xác). Đoạn mờ được nén vào 2 bên: p<0,4 →
 * out = A×(1 − p/0,4); p>0,6 → out = B×((p − 0,6)/0,4). Liên tục tại
 * biên (p=0,4: A×0; p=0,6: B×0), t=0 → y hệt A, t=1 → y hệt B.
 * Vì sao cần giữ đen (V45): khung đen đúng 1 điểm p=0,5 của V44 gần
 * như không bao giờ được MediaRecorder ghi lại — nó ghi theo đồng hồ
 * riêng trong khi vòng lặp vẽ chạy lệch (V44 đo mean ~24 ở webm thật,
 * ≈ A×0,1 tức p≈0,45; đo riêng VP9 giữ đen tuyệt đối mean 0,00 nên
 * VP9 không phải nguyên nhân). Giữ đen 20% transition (0,2s ở 1s;
 * 0,05s ≈ 2 khung ở 0,5s; 0,4s ở 2s) thì mọi khung lấy mẫu quanh giữa
 * đều đen thật. Kênh alpha giữ 255. Trả false khi input lỗi.
 */
export const FADE_BLACK_HOLD_START = 0.4;
export const FADE_BLACK_HOLD_END = 0.6;

export function fadeBlackFrame(
  out: Uint8ClampedArray,
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  t: number,
): boolean {
  if (!validPair(a, b, out, w, h)) return false;
  const p = clampTransitionProgress(t);
  const n = w * h * 4;
  if (p < FADE_BLACK_HOLD_START) {
    const k = 1 - p / FADE_BLACK_HOLD_START;
    for (let i = 0; i < n; i += 4) {
      out[i] = a[i]! * k;
      out[i + 1] = a[i + 1]! * k;
      out[i + 2] = a[i + 2]! * k;
      out[i + 3] = 255;
    }
  } else if (p <= FADE_BLACK_HOLD_END) {
    for (let i = 0; i < n; i += 4) {
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = 255;
    }
  } else {
    const k = (p - FADE_BLACK_HOLD_END) / (1 - FADE_BLACK_HOLD_END);
    for (let i = 0; i < n; i += 4) {
      out[i] = b[i]! * k;
      out[i + 1] = b[i + 1]! * k;
      out[i + 2] = b[i + 2]! * k;
      out[i + 3] = 255;
    }
  }
  return true;
}

/**
 * Zoom — VÒNG 44 (F2) + VÒNG 45 (F1, lấy mẫu bilinear).
 * Khung A phóng to dần (tỉ lệ 1 → 1,5× quanh tâm) trong khi khung B pha
 * vào: out = (1−t)×zoomA + t×B, với zoomA(x,y) = A(cx + (x−cx)/s,
 * cy + (y−cy)/s), s = 1 + 0,5t. V44 lấy mẫu nearest-neighbour (floor +
 * kẹp biên) nên cạnh xiên trong khung giữa bị răng cưa: vị trí cạnh
 * theo từng hàng nhảy theo bậc nguyên (đo: RMS lệch khỏi đường thẳng
 * ≈ 0,39px + nhiều hàng phẳng trên webm thật, xem harness). V45 nội
 * suy bilinear 4 điểm kề — cạnh xiên mượt hơn rõ (RMS ≈ 0,1px, gần
 * như không còn hàng phẳng) mà tâm khung vẫn đúng màu kỳ vọng và ô
 * trắng ở tâm vẫn phóng to đúng tỉ lệ (xem harness đo thật). t=0 → y
 * hệt A, t=1 → y hệt B. Trả false khi input lỗi.
 */
export function zoomFrame(
  out: Uint8ClampedArray,
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  t: number,
): boolean {
  if (!validPair(a, b, out, w, h)) return false;
  const p = clampTransitionProgress(t);
  const s = 1 + 0.5 * p;
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const inv = 1 / s;
  const q = 1 - p;
  for (let y = 0; y < h; y++) {
    // Toạ độ nguồn theo y, kẹp về [0, h−1] rồi tách phần nguyên + lẻ.
    const fy = Math.min(h - 1, Math.max(0, cy + (y - cy) * inv));
    const y0 = Math.floor(fy);
    const y1 = Math.min(h - 1, y0 + 1);
    const dy = y0 === y1 ? 0 : fy - y0;
    const wy0 = 1 - dy;
    const row0 = y0 * w * 4;
    const row1 = y1 * w * 4;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(w - 1, Math.max(0, cx + (x - cx) * inv));
      const x0 = Math.floor(fx);
      const x1 = Math.min(w - 1, x0 + 1);
      const dx = x0 === x1 ? 0 : fx - x0;
      const wx0 = 1 - dx;
      // 4 điểm kề của A (bilinear): (x0,y0) (x1,y0) (x0,y1) (x1,y1).
      const j00 = row0 + x0 * 4;
      const j10 = row0 + x1 * 4;
      const j01 = row1 + x0 * 4;
      const j11 = row1 + x1 * 4;
      const w00 = wx0 * wy0;
      const w10 = dx * wy0;
      const w01 = wx0 * dy;
      const w11 = dx * dy;
      const i = (y * w + x) * 4;
      out[i] = (a[j00]! * w00 + a[j10]! * w10 + a[j01]! * w01 + a[j11]! * w11) * q + b[i]! * p;
      out[i + 1] = (a[j00 + 1]! * w00 + a[j10 + 1]! * w10 + a[j01 + 1]! * w01 + a[j11 + 1]! * w11) * q + b[i + 1]! * p;
      out[i + 2] = (a[j00 + 2]! * w00 + a[j10 + 2]! * w10 + a[j01 + 2]! * w01 + a[j11 + 2]! * w11) * q + b[i + 2]! * p;
      out[i + 3] = 255;
    }
  }
  return true;
}

/**
 * Mở dọc từ giữa — VÒNG 48 (F7), chuyển thể từ "vertical opening" của
 * Meitu Xiuxiu (programmer.help 29/09/2021, kèm ảnh chụp Meitu).
 * Gốc: ảnh đơn hiện dần thành dải ngang mở rộng từ giữa ra trên/dưới
 * trên nền đen. Ở đây clip B hiện trong dải ngang ở giữa khung, cao
 * `p*h`, mở rộng đều lên trên + xuống dưới; ngoài dải vẫn là clip A:
 * hàng y hiện B khi (h − p*h)/2 ≤ y < (h + p*h)/2. t=0 → y hệt A,
 * t=1 → y hệt B, t=0,5 → đúng nửa giữa khung (50% số hàng) là B, nửa
 * trên + nửa dưới là A — khác wipe (quét từ 1 mép: t=0,5 là nửa trái
 * B + nửa phải A) và khác dissolve (pha đều toàn khung). Biên cứng
 * theo hàng (không feather) để đo được chính xác bằng số hàng B.
 * Trả false khi input lỗi.
 */
export function openVerticalFrame(
  out: Uint8ClampedArray,
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  t: number,
): boolean {
  if (!validPair(a, b, out, w, h)) return false;
  const p = clampTransitionProgress(t);
  const y0 = (h - p * h) / 2;
  const y1 = (h + p * h) / 2;
  const n = w * h;
  for (let px = 0; px < n; px++) {
    const y = Math.floor(px / w);
    const src = y >= y0 && y < y1 ? b : a;
    const i = px * 4;
    out[i] = src[i]!;
    out[i + 1] = src[i + 1]!;
    out[i + 2] = src[i + 2]!;
    out[i + 3] = src[i + 3]!;
  }
  return true;
}

/**
 * Mở vuông từ giữa — VÒNG 48 (F7), chuyển thể từ "square opening" của
 * Meitu Xiuxiu (cùng nguồn như open-vertical).
 * Gốc: ảnh đơn hiện dần thành hình vuông ở giữa, nửa cạnh 0% → 50%.
 * Ở đây clip B hiện trong hình chữ nhật ở giữa khung, rộng `p*w` ×
 * cao `p*h`, mở rộng đều từ tâm ra 4 phía; ngoài hình vẫn là clip A:
 * hiện B khi (w − p*w)/2 ≤ x < (w + p*w)/2 VÀ (h − p*h)/2 ≤ y <
 * (h + p*h)/2. t=0 → y hệt A, t=1 → y hệt B, t=0,5 → đúng hình trung
 * tâm 50%×50% (25% diện tích khung) là B, 4 góc là A — khác hẳn
 * wipe/slide (chia khung theo 1 đường thẳng) và zoom (phóng to A).
 * Trả false khi input lỗi.
 */
export function openSquareFrame(
  out: Uint8ClampedArray,
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  t: number,
): boolean {
  if (!validPair(a, b, out, w, h)) return false;
  const p = clampTransitionProgress(t);
  const x0 = (w - p * w) / 2;
  const x1 = (w + p * w) / 2;
  const y0 = (h - p * h) / 2;
  const y1 = (h + p * h) / 2;
  for (let y = 0; y < h; y++) {
    const inY = y >= y0 && y < y1;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const src = inY && x >= x0 && x < x1 ? b : a;
      out[i] = src[i]!;
      out[i + 1] = src[i + 1]!;
      out[i + 2] = src[i + 2]!;
      out[i + 3] = src[i + 3]!;
    }
  }
  return true;
}

/**
 * Mở ngang từ giữa — VÒNG 49 (F7), chuyển thể từ "horizontal opening" của
 * Meitu Xiuxiu (cùng bài programmer.help 29/09/2021 như open-vertical:
 * mục 2 của bài là "Vertical opening / horizontal opening", kèm ảnh chụp
 * Meitu "Meitu XiuXiu [horizontal opening]"; V48 chỉ làm vertical).
 * Gốc: ảnh đơn hiện dần thành dải dọc ở giữa, mở rộng sang trái + phải
 * trên nền đen (code gốc dùng đa thức bậc 5 chậm dần; ở đây dùng p tuyến
 * tính như open-vertical/open-square của V48 để đo được chính xác).
 * Ở đây clip B hiện trong dải dọc ở giữa khung, rộng `p*w`, mở rộng đều
 * sang trái + sang phải; ngoài dải vẫn là clip A: cột x hiện B khi
 * (w − p*w)/2 ≤ x < (w + p*w)/2. t=0 → y hệt A, t=1 → y hệt B, t=0,5 →
 * đúng nửa giữa khung (50% số cột) là B, nửa trái + nửa phải là A — khác
 * wipe (quét từ 1 mép: t=0,5 là nửa trái B + nửa phải A) và khác
 * open-vertical (dải ngang thay vì dải dọc). Biên cứng theo cột (không
 * feather) để đo được chính xác bằng số cột B.
 * Trả false khi input lỗi.
 */
export function openHorizontalFrame(
  out: Uint8ClampedArray,
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  t: number,
): boolean {
  if (!validPair(a, b, out, w, h)) return false;
  const p = clampTransitionProgress(t);
  const x0 = (w - p * w) / 2;
  const x1 = (w + p * w) / 2;
  const n = w * h;
  for (let px = 0; px < n; px++) {
    const x = px % w;
    const src = x >= x0 && x < x1 ? b : a;
    const i = px * 4;
    out[i] = src[i]!;
    out[i + 1] = src[i + 1]!;
    out[i + 2] = src[i + 2]!;
    out[i + 3] = src[i + 3]!;
  }
  return true;
}

/**
 * Dispatcher: pha 2 khung theo kiểu transition + tiến độ, ghi vào `out`
 * (in-place, panel dùng để khỏi cấp phát mảng mỗi khung hình).
 * 'cut' (hoặc t ≤ 0) → chép y hệt B khi t ≥ 1, y hệt A khi t ≤ 0 — thực
 * tế panel chỉ gọi khi đang trong vùng transition nên 'cut' không tới đây;
 * giữ hành vi an toàn: 'cut' → chép B (clip mới đã vào hẳn).
 * Trả false khi input lỗi hoặc kiểu lạ.
 */
export function blendTransitionFrame(
  out: Uint8ClampedArray,
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  kind: VideoTransitionKind,
  t: number,
): boolean {
  if (!validPair(a, b, out, w, h)) return false;
  switch (kind) {
    case 'dissolve':
      return crossfadeFrame(out, a, b, w, h, t);
    case 'wipe':
      return wipeFrame(out, a, b, w, h, t);
    case 'slide':
      return slideFrame(out, a, b, w, h, t);
    case 'fade-black':
      return fadeBlackFrame(out, a, b, w, h, t);
    case 'zoom':
      return zoomFrame(out, a, b, w, h, t);
    case 'open-vertical':
      return openVerticalFrame(out, a, b, w, h, t);
    case 'open-square':
      return openSquareFrame(out, a, b, w, h, t);
    case 'open-horizontal':
      return openHorizontalFrame(out, a, b, w, h, t);
    case 'cut': {
      // Cắt cứng: clip mới đã vào hẳn → chép y hệt B. Panel không gọi
      // blend khi transition là 'cut' (sampleTimeline chỉ trả 'cut'
      // ngoài vùng transition); nhánh này chỉ là hành vi an toàn nếu
      // có ai gọi dispatcher với 'cut'.
      const n = w * h * 4;
      for (let i = 0; i < n; i++) out[i] = b[i]!;
      return true;
    }
    default:
      return false;
  }
}

/* ────────────────────────────────────────────────────────────────
 * Filter từng clip — VÒNG 44 (F1).
 * Meitu Video Editor có "filter" (MEITU-COMPARISON-39 dòng 91, nguồn
 * O1/O2 chính thức); V42 mới có cắt/nhạc/transitions, V43 thêm chữ
 * động, nhưng filter chỉ có ở tool Filter video riêng (1 video, 1
 * filter) — chưa gắn được filter RIÊNG cho từng clip trong timeline.
 * Phần này thêm filter từng clip: mỗi clip 1 preset trong đúng 65
 * preset đã có + cường độ 0–100%, áp đúng từng khung hình khi xuất.
 *
 * Thứ tự áp đúng: trong vùng transition, khung A được filter bằng
 * filter của clip TRƯỚC, khung B bằng filter của clip ĐẾN, rồi mới
 * pha trộn (blendFilteredTransitionFrame) — đổi filter clip này
 * không chạm pixel của clip kia (kiểm chứng bằng số, xem harness).
 * Ngoài vùng transition, khung được filter bằng filter của clip đang
 * chiếu (applyClipFilterFrame). Panel dùng đúng 2 hàm này trong
 * drawTimelineFrame nên xem trước và xuất ra cùng một đường filter.
 *
 * Toàn bộ toán là thuần để kiểm chứng bằng Node; panel chỉ truyền
 * ImageData thật (xem VideoEditorPanel.tsx).
 * ──────────────────────────────────────────────────────────────── */

/** Chuẩn hoá filter của 1 clip: id phải nằm trong 65 preset (id lạ /
 *  thiếu / sai kiểu → 'original'), cường độ kẹp 0..1 (NaN → 0).
 *  Không throw, không bịa preset mới. */
export function clampClipFilter(clip: Partial<VideoEditorClip>): {
  filterId: string;
  filterStrength: number;
} {
  const rawId = typeof clip?.filterId === 'string' ? clip.filterId : '';
  const filterId = FILTERS.some((f) => f.id === rawId) ? rawId : VIDEO_CLIP_FILTER_DEFAULT_ID;
  return { filterId, filterStrength: clampStrength(clip?.filterStrength ?? VIDEO_CLIP_FILTER_DEFAULT_STRENGTH) };
}

/** Áp filter riêng của 1 clip lên 1 khung hình (in-place), đúng công
 *  thức ảnh tĩnh qua applyVideoFrame (videoFilter.ts).
 *  Đường tắt: filter 'original' hoặc cường độ 0 → KHÔNG chạm data
 *  (đã đo: 'original' là đồng nhất, strength 0 là đồng nhất) nên
 *  clip không filter không tốn CPU và byte-identical khung gốc.
 *  Trả false khi data/w/h không hợp lệ (không crash, không đổi data). */
export function applyClipFilterFrame(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  clip: Partial<VideoEditorClip> | null | undefined,
): boolean {
  if (!data || data.length < w * h * 4 || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return false;
  }
  const { filterId, filterStrength } = clampClipFilter(clip ?? {});
  if (filterId === VIDEO_CLIP_FILTER_DEFAULT_ID || filterStrength <= 0) return true;
  // getFilter chỉ để khẳng định id đã hợp lệ (clamp đã kiểm tra trong
  // FILTERS); applyVideoFrame tự gọi lại getFilter nên không cần dùng
  // kết quả ở đây ngoài việc giữ rõ ràng: preset luôn tồn tại.
  void getFilter(filterId);
  return applyVideoFrame(data, w, h, filterId, filterStrength);
}

/** Filter của clip đang chiếu tại thời điểm t (giây, timeline).
 *  Trong vùng transition, clip đang chiếu là clip ĐẾN (sampleTimeline
 *  trả clipIndex = clip đến); filter của clip trước chỉ tham gia qua
 *  blendFilteredTransitionFrame, không qua hàm này. Timeline rỗng →
 *  null. */
export function clipFilterAt(
  timeline: VideoTimeline,
  clips: readonly VideoEditorClip[],
  t: number,
): { clipIndex: number; filterId: string; filterStrength: number } | null {
  const sample = sampleTimeline(timeline, clips, t);
  if (!sample) return null;
  const clip = clips[sample.clipIndex]!;
  return { clipIndex: sample.clipIndex, ...clampClipFilter(clip) };
}

/**
 * Pha 2 khung đã filter RIÊNG từng clip rồi mới trộn theo transition:
 * khung A filter bằng clipA, khung B filter bằng clipB, rồi
 * blendTransitionFrame. `out` có thể trùng `b` (panel dùng in-place)
 * vì hàm cấp phát 2 bản sao tạm rồi mới blend — filter của A không
 * bao giờ rò sang B và ngược lại.
 * VÒNG 46 (F7): 2 bản sao tạm tái dùng qua scratch buffer module-level
 * (cùng kích thước thì không cấp phát lại — trước đây mỗi khung
 * transition cấp phát 2 × w×h×4 byte, ~2,3MB/khung ở 720×404).
 * An toàn vì JS đơn luồng, hàm thuần không có await ở giữa nên không
 * ai chen ngang dùng chung buffer; kích thước khác thì cấp phát lại.
 * Trả false khi input lỗi hoặc kiểu transition lạ.
 */
let blendScratchA: Uint8ClampedArray | null = null;
let blendScratchB: Uint8ClampedArray | null = null;

export function blendFilteredTransitionFrame(
  out: Uint8ClampedArray,
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  kind: VideoTransitionKind,
  t: number,
  clipA: Partial<VideoEditorClip> | null | undefined,
  clipB: Partial<VideoEditorClip> | null | undefined,
): boolean {
  if (!validPair(a, b, out, w, h)) return false;
  const n = w * h * 4;
  if (!blendScratchA || blendScratchA.length !== n) blendScratchA = new Uint8ClampedArray(n);
  if (!blendScratchB || blendScratchB.length !== n) blendScratchB = new Uint8ClampedArray(n);
  const fa = blendScratchA;
  const fb = blendScratchB;
  fa.set(a);
  fb.set(b);
  if (!applyClipFilterFrame(fa, w, h, clipA)) return false;
  if (!applyClipFilterFrame(fb, w, h, clipB)) return false;
  return blendTransitionFrame(out, fa, fb, w, h, kind, t);
}

/** Thứ tự ưu tiên mime cho MediaRecorder khi có nhạc: ưu tiên webm kèm
 *  opus (để track nhạc vào được file), rồi rơi về danh sách của videoFilter
 *  (webm vp9/vp8 không ghi rõ audio, mp4 Safari). */
export const VIDEO_EDITOR_MIME_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4',
] as const;

/** Chọn mime đầu tiên trình duyệt hỗ trợ (tái dùng pickMimeType F1). */
export function pickEditorMimeType(isSupported: (mime: string) => boolean): string | null {
  return pickMimeType(isSupported, VIDEO_EDITOR_MIME_CANDIDATES);
}

/** Kiểm tra danh sách clip trước khi xuất. */
export function validateEditorClips(clips: readonly VideoEditorClip[]): {
  ok: boolean;
  reason?: string;
} {
  if (!Array.isArray(clips)) return { ok: false, reason: 'Không có clip nào.' };
  if (clips.length < VIDEO_EDITOR_MIN_CLIPS) {
    return { ok: false, reason: `Cần ít nhất ${VIDEO_EDITOR_MIN_CLIPS} clip để ghép (đang có ${clips.length}).` };
  }
  if (clips.length > VIDEO_EDITOR_MAX_CLIPS) {
    return { ok: false, reason: `Tối đa ${VIDEO_EDITOR_MAX_CLIPS} clip (đang có ${clips.length}).` };
  }
  for (const clip of clips) {
    if (!clip || typeof clip.duration !== 'number' || !Number.isFinite(clip.duration) || clip.duration <= 0) {
      return { ok: false, reason: 'Có clip chưa đọc được độ dài.' };
    }
    if (clip.duration > VIDEO_EDITOR_MAX_CLIP_SECONDS) {
      return {
        ok: false,
        reason: `Clip "${clip.name || ''}" dài ${clip.duration.toFixed(1)}s — mỗi clip tối đa ${VIDEO_EDITOR_MAX_CLIP_SECONDS}s.`,
      };
    }
    if (trimmedDuration(clip) <= 0) {
      return { ok: false, reason: `Clip "${clip.name || ''}" bị trim về 0s — hãy nới start/end.` };
    }
  }
  const total = computeTimeline(clips).totalDuration;
  if (total <= 0) return { ok: false, reason: 'Timeline rỗng — hãy kiểm tra lại trim.' };
  if (total > VIDEO_EDITOR_MAX_TOTAL_SECONDS) {
    return {
      ok: false,
      reason: `Video ghép dài ${total.toFixed(1)}s — tối đa ${VIDEO_EDITOR_MAX_TOTAL_SECONDS}s.`,
    };
  }
  return { ok: true };
}

/** Kiểm tra file nhạc người dùng tải lên: phải là audio/* (mp3/m4a/wav…),
 *  ≤ 50MB. Trả { ok, reason } — panel báo reason khi lỗi. */
export function validateAudioFile(file: { type?: string; size?: number } | null | undefined): {
  ok: boolean;
  reason?: string;
} {
  if (!file || typeof file !== 'object') return { ok: false, reason: 'Không có file nhạc.' };
  if (typeof file.type !== 'string' || !file.type.startsWith('audio/')) {
    return { ok: false, reason: 'Hãy chọn file nhạc (mp3/m4a/wav…).' };
  }
  if (typeof file.size === 'number' && file.size > VIDEO_EDITOR_MAX_AUDIO_BYTES) {
    return { ok: false, reason: 'File nhạc quá lớn (tối đa 50MB).' };
  }
  return { ok: true };
}

/* ────────────────────────────────────────────────────────────────
 * Chữ động — VÒNG 43 (F1).
 * Meitu Video Editor có "chữ động" (MEITU-COMPARISON-39 dòng 91,
 * nguồn O1/O2 chính thức); V42 mới có cắt/nhạc/transitions, chưa có
 * chữ. Phần này thêm text overlay track: mỗi chữ có start/duration
 * riêng trên timeline, vị trí + cỡ + màu, 1 trong 4 animation preset
 * (fade-in / slide-up / typewriter / pop). Panel vẽ từng chữ lên
 * canvas ở mỗi khung hình khi xem trước + khi xuất (dùng đúng pipeline
 * xuất webm hiện có — drawTimelineFrame gọi drawAnimatedText sau khi
 * vẽ xong khung video/transition).
 *
 * Hành vi đã chốt (theo yêu cầu kiểm chứng F1):
 * - Trước start: không có chữ (không vẽ gì).
 * - Trong [start, start+duration]: animation chạy từ 0 → 1.
 * - Sau end: chữ Ở LẠI ở trạng thái cuối (progress = 1, hiện đầy đủ),
 *   không biến mất — để khung cuối video vẫn giữ chữ.
 *
 * Toàn bộ toán (state/animation/layout) là thuần để kiểm chứng bằng
 * Node; chỉ drawAnimatedText chạm CanvasRenderingContext2D (panel
 * truyền ctx thật; harness dùng mock ctx ghi lại lệnh vẽ — xem
 * work/v43/f1/verify-v43-f1.ts). Font là font hệ thống sans-serif
 * của trình duyệt, KHÔNG phải font Meitu (ghi rõ trong panel).
 * ──────────────────────────────────────────────────────────────── */

/** Kiểu animation của chữ động. */
export type VideoTextAnimation = 'fade-in' | 'slide-up' | 'typewriter' | 'pop';

export const VIDEO_TEXT_ANIMATIONS: readonly VideoTextAnimation[] = [
  'fade-in',
  'slide-up',
  'typewriter',
  'pop',
] as const;

/** Nhãn tiếng Việt cho từng kiểu animation (panel dùng). */
export const VIDEO_TEXT_ANIMATION_LABELS: Record<VideoTextAnimation, string> = {
  'fade-in': 'Fade-in (mờ dần hiện)',
  'slide-up': 'Slide-up (trượt lên)',
  typewriter: 'Typewriter (gõ từng chữ)',
  pop: 'Pop (nảy lên)',
};

/** Vị trí dọc của chữ trên khung hình (canh giữa theo chiều ngang). */
export type VideoTextPosition = 'top' | 'center' | 'bottom';

export const VIDEO_TEXT_POSITIONS: readonly VideoTextPosition[] = ['top', 'center', 'bottom'] as const;

/** Nhãn tiếng Việt cho từng vị trí (panel dùng). */
export const VIDEO_TEXT_POSITION_LABELS: Record<VideoTextPosition, string> = {
  top: 'Trên',
  center: 'Giữa',
  bottom: 'Dưới',
};

/** Số chữ tối đa trên 1 video (đủ cho tiêu đề/phụ đề ngắn, tránh panel rối). */
export const VIDEO_TEXT_MAX_ITEMS = 5;
/** Số ký tự tối đa mỗi chữ. */
export const VIDEO_TEXT_MAX_CHARS = 100;
/** Cỡ chữ (px theo khung xuất) — min/max/mặc định. */
export const VIDEO_TEXT_MIN_FONT_SIZE = 16;
export const VIDEO_TEXT_MAX_FONT_SIZE = 120;
export const VIDEO_TEXT_DEFAULT_FONT_SIZE = 48;
/** Màu mặc định (trắng) + thời lượng hiệu ứng min/max (giây). */
export const VIDEO_TEXT_DEFAULT_COLOR = '#ffffff';
export const VIDEO_TEXT_MIN_DURATION = 0.5;
export const VIDEO_TEXT_MAX_DURATION = 30;

/** Một chữ động trên timeline của Video Editor. `start`/`duration`
 *  tính theo giây trên timeline đã ghép (không phải trên clip gốc). */
export interface VideoTextOverlay {
  id: string;
  /** Nội dung chữ (tiếng Việt, tối đa 100 ký tự). */
  text: string;
  /** Thời điểm bắt đầu hiện (giây trên timeline, ≥ 0). */
  start: number;
  /** Thời lượng hiệu ứng (giây, 0,5–30). Sau end chữ ở lại trạng thái cuối. */
  duration: number;
  /** Vị trí dọc: trên / giữa / dưới (canh giữa ngang). */
  position: VideoTextPosition;
  /** Cỡ chữ px theo khung xuất (16–120). */
  fontSize: number;
  /** Màu chữ dạng #RRGGBB. */
  color: string;
  /** Kiểu animation. */
  animation: VideoTextAnimation;
}

/** Màu hợp lệ phải là #RRGGBB; sai → trắng mặc định. */
export function clampTextColor(c: unknown): string {
  if (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)) return c.toLowerCase();
  return VIDEO_TEXT_DEFAULT_COLOR;
}

/** Kẹp cỡ chữ về 16–120px; NaN / sai kiểu → 48. */
export function clampTextFontSize(s: unknown): number {
  if (typeof s !== 'number' || !Number.isFinite(s)) return VIDEO_TEXT_DEFAULT_FONT_SIZE;
  return Math.min(VIDEO_TEXT_MAX_FONT_SIZE, Math.max(VIDEO_TEXT_MIN_FONT_SIZE, s));
}

/** Kẹp 1 số giây về ≥ 0; NaN / sai kiểu → fallback. */
function clampNonNegSeconds(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, v);
}

/** Chuẩn hoá 1 text overlay (panel gọi khi thêm chữ): cắt chữ quá dài,
 *  kẹp start/duration/cỡ, sửa màu/position/animation sai về mặc định.
 *  Chữ rỗng sau trim được giữ nguyên (validateTextOverlays sẽ từ chối). */
export function clampTextOverlay(o: Partial<VideoTextOverlay>): VideoTextOverlay {
  const text = typeof o.text === 'string' ? o.text.trim().slice(0, VIDEO_TEXT_MAX_CHARS) : '';
  const duration =
    typeof o.duration === 'number' && Number.isFinite(o.duration)
      ? Math.min(VIDEO_TEXT_MAX_DURATION, Math.max(VIDEO_TEXT_MIN_DURATION, o.duration))
      : 2;
  return {
    id: typeof o.id === 'string' && o.id.length > 0 ? o.id : 'text-0',
    text,
    start: clampNonNegSeconds(o.start, 0),
    duration,
    position: o.position === 'top' || o.position === 'center' || o.position === 'bottom' ? o.position : 'bottom',
    fontSize: clampTextFontSize(o.fontSize),
    color: clampTextColor(o.color),
    animation:
      o.animation === 'fade-in' || o.animation === 'slide-up' || o.animation === 'typewriter' || o.animation === 'pop'
        ? o.animation
        : 'fade-in',
  };
}

/** Ease-out-back (dùng cho pop): 0 → 1, vượt lên ~1,1 giữa chừng rồi
 *  về đúng 1 ở cuối. f(0) = 0, f(1) = 1 (kiểm chứng bằng số, xem harness). */
export function easeOutBack(p: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = p - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

/** Trạng thái animation của 1 chữ tại thời điểm t (giây, timeline).
 *  Thuần — harness kiểm chứng trực tiếp, không cần canvas. */
export interface VideoTextAnimationState {
  /** Có vẽ chữ tại t không (t ≥ start và chữ không rỗng). */
  visible: boolean;
  /** Tiến độ hiệu ứng 0..1 (trước start = 0, sau end = 1). */
  progress: number;
  /** Chuỗi thực sự được vẽ (typewriter: từng phần; còn lại: đủ chữ). */
  text: string;
  /** Độ mờ 0..1 (fade-in/slide-up = progress; typewriter = 1; pop = min(1, 3p)). */
  alpha: number;
  /** Độ lệch dọc px (slide-up: (1−p)×fontSize, trượt từ dưới lên; còn lại 0). */
  offsetY: number;
  /** Hệ số phóng (pop: 0,3 + 0,7×easeOutBack(p), nảy vượt 1 giữa chừng; còn lại 1). */
  scale: number;
}

export function textAnimationState(overlay: VideoTextOverlay, t: number): VideoTextAnimationState {
  const o = clampTextOverlay(overlay);
  const tt = typeof t === 'number' && Number.isFinite(t) ? t : 0;
  const hidden: VideoTextAnimationState = { visible: false, progress: 0, text: '', alpha: 0, offsetY: 0, scale: 1 };
  if (o.text.length === 0 || tt < o.start) return hidden;
  const progress = Math.min(1, Math.max(0, (tt - o.start) / o.duration));
  switch (o.animation) {
    case 'fade-in':
      return { visible: true, progress, text: o.text, alpha: progress, offsetY: 0, scale: 1 };
    case 'slide-up':
      return { visible: true, progress, text: o.text, alpha: progress, offsetY: (1 - progress) * o.fontSize, scale: 1 };
    case 'typewriter': {
      const shown = progress >= 1 ? o.text.length : Math.floor(progress * o.text.length);
      return { visible: true, progress, text: o.text.slice(0, shown), alpha: 1, offsetY: 0, scale: 1 };
    }
    case 'pop':
      return {
        visible: true,
        progress,
        text: o.text,
        alpha: Math.min(1, progress * 3),
        offsetY: 0,
        scale: 0.3 + 0.7 * easeOutBack(progress),
      };
  }
}

/** Vị trí + font của chữ trên khung w×h: canh giữa ngang; y = 15% (trên),
 *  50% (giữa), 85% (dưới) chiều cao khung. Font hệ thống sans-serif, đậm. */
export function textOverlayLayout(
  overlay: VideoTextOverlay,
  w: number,
  h: number,
): { x: number; y: number; font: string } {
  const o = clampTextOverlay(overlay);
  const y = o.position === 'top' ? h * 0.15 : o.position === 'center' ? h * 0.5 : h * 0.85;
  return { x: w / 2, y, font: `700 ${o.fontSize}px sans-serif` };
}

/** Vẽ 1 chữ động lên ctx tại thời điểm t (giây, timeline): tính state
 *  thuần rồi áp alpha/offset/scale + fillText (kèm viền đen mờ để chữ
 *  đọc được trên nền sáng). Trả false khi không vẽ gì (trước start,
 *  chữ rỗng, alpha = 0) hoặc ctx/khung lỗi — không crash. */
export function drawAnimatedText(
  ctx: CanvasRenderingContext2D,
  overlay: VideoTextOverlay,
  t: number,
  w: number,
  h: number,
): boolean {
  if (!ctx || !overlay || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return false;
  const o = clampTextOverlay(overlay);
  const st = textAnimationState(o, t);
  if (!st.visible || st.text.length === 0 || st.alpha <= 0) return false;
  const { x, y, font } = textOverlayLayout(o, w, h);
  ctx.save();
  try {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = st.alpha;
    ctx.translate(x, y + st.offsetY);
    if (st.scale !== 1) ctx.scale(st.scale, st.scale);
    ctx.lineWidth = Math.max(2, o.fontSize / 16);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText(st.text, 0, 0);
    ctx.fillStyle = o.color;
    ctx.fillText(st.text, 0, 0);
  } finally {
    ctx.restore();
  }
  return true;
}

/** Các chữ đang hiện tại thời điểm t (đã chuẩn hoá, bỏ chữ rỗng). */
export function activeTextOverlays(texts: readonly VideoTextOverlay[], t: number): VideoTextOverlay[] {
  if (!Array.isArray(texts)) return [];
  const out: VideoTextOverlay[] = [];
  for (const raw of texts) {
    const o = clampTextOverlay(raw);
    if (o.text.length === 0) continue;
    if (textAnimationState(o, t).visible) out.push(o);
  }
  return out;
}

/** Kiểm tra danh sách chữ trước khi xuất: tối đa 5 chữ, mỗi chữ không
 *  rỗng, start < tổng thời lượng (nếu biết — chữ bắt đầu sau khi video
 *  hết thì không bao giờ hiện). Trả { ok, reason } — panel báo reason. */
export function validateTextOverlays(
  texts: readonly VideoTextOverlay[],
  totalDuration?: number,
): { ok: boolean; reason?: string } {
  if (!Array.isArray(texts)) return { ok: false, reason: 'Không có danh sách chữ.' };
  if (texts.length > VIDEO_TEXT_MAX_ITEMS) {
    return { ok: false, reason: `Tối đa ${VIDEO_TEXT_MAX_ITEMS} chữ động (đang có ${texts.length}).` };
  }
  for (const raw of texts) {
    const o = clampTextOverlay(raw);
    if (o.text.length === 0) return { ok: false, reason: 'Có chữ đang để trống — hãy nhập chữ hoặc xoá nó.' };
    if (
      typeof totalDuration === 'number' &&
      Number.isFinite(totalDuration) &&
      totalDuration > 0 &&
      o.start >= totalDuration
    ) {
      return { ok: false, reason: `Chữ "${o.text}" bắt đầu ở ${o.start.toFixed(1)}s — sau khi video hết (${totalDuration.toFixed(1)}s).` };
    }
  }
  return { ok: true };
}

/* ────────────────────────────────────────────────────────────────
 * Sticker trên video — VÒNG 51 (F7).
 * Meitu Video Editor CÓ sticker: listing Google Play chính thức (O2)
 * ghi "Video editor: nhạc trending, chữ động, filter video,
 * transitions, video retouch; VIP mở filter/template/sticker/AR
 * effect/frame cao cấp" (meitu-official-features.md dòng 94;
 * MEITU-COMPARISON-39 §5). Listing chỉ nêu TÊN tính năng, không liệt
 * kê tên/hình từng sticker — nên hình sticker cụ thể TÁI DÙNG bộ 11
 * hình của app (overlay.ts, đã có cho ảnh từ V12) thay vì bịa tên
 * sticker Meitu; panel ghi rõ điều này.
 *
 * Mô hình y hệt track chữ động V43: mỗi sticker có start/duration
 * riêng trên timeline, vị trí chuẩn hoá 0..1, cỡ tỉ lệ theo chiều rộng
 * khung, góc xoay, màu, 1 trong 3 animation (none / fade-in / pop).
 * Hành vi đã chốt: trước start không vẽ; trong [start, start+duration]
 * animation chạy 0 → 1; sau end sticker Ở LẠI ở trạng thái cuối
 * (progress = 1, hiện đầy đủ) — như chữ động.
 *
 * Vẽ bằng drawSticker sẵn có trong overlay.ts (translate/rotate/bóng
 * mờ/drawStickerShape) nên sticker trên video đồng nhất với sticker
 * trên ảnh; chỉ drawVideoSticker chạm CanvasRenderingContext2D, còn
 * lại thuần để kiểm chứng bằng Node (xem work/v51/f7/verify-v51-f7.ts).
 * ──────────────────────────────────────────────────────────────── */

/** Kiểu animation của sticker trên video. */
export type VideoStickerAnimation = 'none' | 'fade-in' | 'pop';

export const VIDEO_STICKER_ANIMATIONS: readonly VideoStickerAnimation[] = [
  'none',
  'fade-in',
  'pop',
] as const;

/** Nhãn tiếng Việt cho từng kiểu animation sticker (panel dùng). */
export const VIDEO_STICKER_ANIMATION_LABELS: Record<VideoStickerAnimation, string> = {
  none: 'Hiện ngay',
  'fade-in': 'Fade-in (mờ dần hiện)',
  pop: 'Pop (nảy lên)',
};

/** Các loại sticker dùng được trên video — đúng bộ 11 hình của app
 *  (overlay.ts STICKER_KINDS); panel liệt kê từ đây nên không lệch. */
export const VIDEO_STICKER_KINDS = STICKER_KINDS;

/** Số sticker tối đa trên 1 video (như track chữ: đủ cho vài điểm nhấn). */
export const VIDEO_STICKER_MAX_ITEMS = 5;
/** Cỡ sticker tỉ lệ theo chiều rộng khung (0,05–0,5). */
export const VIDEO_STICKER_MIN_SCALE = 0.05;
export const VIDEO_STICKER_MAX_SCALE = 0.5;
export const VIDEO_STICKER_DEFAULT_SCALE = 0.15;
/** Góc xoay cho phép (độ). */
export const VIDEO_STICKER_MIN_ROTATION = -180;
export const VIDEO_STICKER_MAX_ROTATION = 180;
/** Màu mặc định (hồng). */
export const VIDEO_STICKER_DEFAULT_COLOR = '#ff5c8a';
/** Thời lượng hiệu ứng min/max (giây) — như chữ động. */
export const VIDEO_STICKER_MIN_DURATION = 0.5;
export const VIDEO_STICKER_MAX_DURATION = 30;

/** Một sticker trên timeline của Video Editor. `start`/`duration`
 *  tính theo giây trên timeline đã ghép (không phải trên clip gốc). */
export interface VideoStickerOverlay {
  id: string;
  /** Loại sticker (1 trong 11 hình của app). */
  kind: StickerKind;
  /** Tâm sticker chuẩn hoá 0..1 theo khung (x: trái→phải, y: trên→dưới). */
  x: number;
  y: number;
  /** Cỡ tỉ lệ theo chiều rộng khung (0,05–0,5). */
  scale: number;
  /** Góc xoay tính bằng độ (−180–180). */
  rotation: number;
  /** Màu sticker dạng #RRGGBB. */
  color: string;
  /** Thời điểm bắt đầu hiện (giây trên timeline, ≥ 0). */
  start: number;
  /** Thời lượng hiệu ứng (giây, 0,5–30). Sau end sticker ở lại trạng thái cuối. */
  duration: number;
  /** Kiểu animation. */
  animation: VideoStickerAnimation;
}

function clampUnit01(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(1, Math.max(0, v));
}

/** Chuẩn hoá 1 sticker (panel gọi khi thêm sticker): loại lạ → 'heart',
 *  kẹp vị trí/cỡ/xoay/màu/start/duration về miền hợp lệ. */
export function clampVideoSticker(o: Partial<VideoStickerOverlay>): VideoStickerOverlay {
  const kindValid = STICKER_KINDS.some((k) => k.kind === o.kind);
  const duration =
    typeof o.duration === 'number' && Number.isFinite(o.duration)
      ? Math.min(VIDEO_STICKER_MAX_DURATION, Math.max(VIDEO_STICKER_MIN_DURATION, o.duration))
      : 2;
  return {
    id: typeof o.id === 'string' && o.id.length > 0 ? o.id : 'sticker-0',
    kind: kindValid ? (o.kind as StickerKind) : 'heart',
    x: clampUnit01(o.x, 0.5),
    y: clampUnit01(o.y, 0.5),
    scale:
      typeof o.scale === 'number' && Number.isFinite(o.scale)
        ? Math.min(VIDEO_STICKER_MAX_SCALE, Math.max(VIDEO_STICKER_MIN_SCALE, o.scale))
        : VIDEO_STICKER_DEFAULT_SCALE,
    rotation:
      typeof o.rotation === 'number' && Number.isFinite(o.rotation)
        ? Math.min(VIDEO_STICKER_MAX_ROTATION, Math.max(VIDEO_STICKER_MIN_ROTATION, o.rotation))
        : 0,
    color:
      typeof o.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(o.color)
        ? o.color.toLowerCase()
        : VIDEO_STICKER_DEFAULT_COLOR,
    start: clampNonNegSeconds(o.start, 0),
    duration,
    animation:
      o.animation === 'fade-in' || o.animation === 'pop' ? o.animation : 'none',
  };
}

/** Trạng thái animation của 1 sticker tại thời điểm t (giây, timeline).
 *  Thuần — harness kiểm chứng trực tiếp, không cần canvas. */
export interface VideoStickerAnimationState {
  /** Có vẽ sticker tại t không (t ≥ start). */
  visible: boolean;
  /** Tiến độ hiệu ứng 0..1 (trước start = 0, sau end = 1). */
  progress: number;
  /** Độ mờ 0..1 (none = 1; fade-in = progress; pop = min(1, 3p)). */
  alpha: number;
  /** Hệ số phóng (pop: 0,3 + 0,7×easeOutBack(p); còn lại 1). */
  scale: number;
}

export function videoStickerState(
  sticker: VideoStickerOverlay,
  t: number,
): VideoStickerAnimationState {
  const o = clampVideoSticker(sticker);
  const tt = typeof t === 'number' && Number.isFinite(t) ? t : 0;
  const hidden: VideoStickerAnimationState = { visible: false, progress: 0, alpha: 0, scale: 1 };
  if (tt < o.start) return hidden;
  const progress = Math.min(1, Math.max(0, (tt - o.start) / o.duration));
  switch (o.animation) {
    case 'fade-in':
      return { visible: true, progress, alpha: progress, scale: 1 };
    case 'pop':
      return {
        visible: true,
        progress,
        alpha: Math.min(1, progress * 3),
        scale: 0.3 + 0.7 * easeOutBack(progress),
      };
    case 'none':
    default:
      return { visible: true, progress, alpha: 1, scale: 1 };
  }
}

/** Vị trí + cỡ của sticker trên khung w×h: tâm = (x·w, y·h),
 *  cỡ px = scale·w (đúng quy ước overlay.ts: tỉ lệ theo chiều rộng). */
export function videoStickerLayout(
  sticker: VideoStickerOverlay,
  w: number,
  h: number,
): { cx: number; cy: number; sizePx: number } {
  const o = clampVideoSticker(sticker);
  void h;
  return { cx: o.x * w, cy: o.y * h, sizePx: o.scale * w };
}

/** Vẽ 1 sticker lên ctx tại thời điểm t (giây, timeline): tính state
 *  thuần rồi áp alpha/scale qua drawSticker của overlay.ts (vẽ đúng
 *  hình sticker của app, kèm bóng mờ như trên ảnh). Trả false khi không
 *  vẽ gì (trước start, alpha = 0) hoặc ctx/khung lỗi — không crash. */
export function drawVideoSticker(
  ctx: CanvasRenderingContext2D,
  sticker: VideoStickerOverlay,
  t: number,
  w: number,
  h: number,
): boolean {
  if (!ctx || !sticker || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return false;
  const o = clampVideoSticker(sticker);
  const st = videoStickerState(o, t);
  if (!st.visible || st.alpha <= 0) return false;
  const { cx, cy } = videoStickerLayout(o, w, h);
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = st.alpha;
  try {
    drawSticker(
      ctx,
      {
        id: o.id,
        kind: o.kind,
        x: cx / w,
        y: cy / h,
        scale: (o.scale * st.scale),
        rotation: o.rotation,
        color: o.color,
      },
      w,
      h,
    );
  } finally {
    ctx.globalAlpha = prevAlpha;
  }
  return true;
}

/** Các sticker đang hiện tại thời điểm t (đã chuẩn hoá). */
export function activeVideoStickers(
  stickers: readonly VideoStickerOverlay[],
  t: number,
): VideoStickerOverlay[] {
  if (!Array.isArray(stickers)) return [];
  const out: VideoStickerOverlay[] = [];
  for (const raw of stickers) {
    const o = clampVideoSticker(raw);
    if (videoStickerState(o, t).visible) out.push(o);
  }
  return out;
}

/** Kiểm tra danh sách sticker trước khi xuất: tối đa 5 sticker, mỗi
 *  sticker bắt đầu trước khi video hết (nếu biết tổng thời lượng).
 *  Trả { ok, reason } — panel báo reason. */
export function validateVideoStickers(
  stickers: readonly VideoStickerOverlay[],
  totalDuration?: number,
): { ok: boolean; reason?: string } {
  if (!Array.isArray(stickers)) return { ok: false, reason: 'Không có danh sách sticker.' };
  if (stickers.length > VIDEO_STICKER_MAX_ITEMS) {
    return { ok: false, reason: `Tối đa ${VIDEO_STICKER_MAX_ITEMS} sticker (đang có ${stickers.length}).` };
  }
  for (const raw of stickers) {
    const o = clampVideoSticker(raw);
    if (
      typeof totalDuration === 'number' &&
      Number.isFinite(totalDuration) &&
      totalDuration > 0 &&
      o.start >= totalDuration
    ) {
      return { ok: false, reason: `Sticker "${o.kind}" bắt đầu ở ${o.start.toFixed(1)}s — sau khi video hết (${totalDuration.toFixed(1)}s).` };
    }
  }
  return { ok: true };
}
