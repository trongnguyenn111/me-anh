/* Panel Video Editor — VÒNG 42 (F7) + chữ động VÒNG 43 (F1).
 * Ghép 2–3 clip + transitions + nhạc nền, kiểu Meitu Video Editor
 * (MEITU-COMPARISON-39 §5, nguồn W O1/O2) — bản gần đúng client:
 * transition pha trộn từng khung hình trên canvas 2D bằng CPU
 * (toán thuần trong src/lib/engine/videoEditor.ts), xuất bằng
 * canvas.captureStream() + MediaRecorder, nhạc trộn qua Web Audio
 * (AudioContext + MediaStreamDestination) nên file webm xuất ra CÓ
 * track nhạc khi người dùng tải nhạc lên. V43 (F1) thêm chữ động:
 * mỗi chữ có start/duration riêng, 4 animation (fade-in / slide-up /
 * typewriter / pop), vẽ lên canvas từng khung hình khi xem trước +
 * khi xuất (drawTimelineFrame → drawAnimatedText). V44 (F2) thêm 2
 * transition mới (fade-black, zoom) — select transition liệt kê tự động
 * từ VIDEO_TRANSITIONS nên không cần thêm control riêng; chỉ cập nhật
 * dòng giới hạn trong UI. V45 (F1): zoom lấy mẫu bilinear (cạnh xiên mượt hơn
 * nearest-neighbour cũ) + fade-black giữ đen tuyệt đối ở giữa transition
 * (progress 0,4–0,6) để khung giữa file xuất ra đen thật — xem videoEditor.ts.
 * Giới hạn (ghi rõ trong UI, KHÔNG claim hơn): transition là crossfade
 * trên canvas, không phải GPU; xuất 720p; nhạc do bạn tự tải lên,
 * không có thư viện nhạc; chữ động vẽ bằng font hệ thống sans-serif,
 * không phải font Meitu; tiếng gốc của clip không giữ lại (chỉ có nhạc nền).
 * Transition vẫn là xử lý từng khung bằng CPU trên canvas 2D. V46 (F7):
 * xuất theo playback (video play theo thời gian thật, vẽ khung đang
 * chiếu) thay vì seek từng khung — đo trên máy test: video 4s ở 720p
 * xuất đúng ~4,0s (wall ~4,8s), không còn dài hơn timeline như trước
 * (video 4s từng xuất thành ~6,5s vì seek từng khung tốn ~30ms/khung
 * khi clip ít keyframe). Máy rất yếu mà vẽ 1 khung quá 33ms thì khung
 * có thể lặp lại chứ video không dài ra; filter nặng (grain/vignette/
 * flash/overlay) vẫn chậm hơn filter cơ bản nhưng cùng pixel với trước.
 * V47 (F7): đã kiểm chứng vòng playback này với nhạc + chữ động (không
 * sửa logic xuất — chỉ ghi giới hạn): nhạc đúng đoạn đã tải (440Hz 0–2s
 * → 880Hz 2–4s, RMS ~0,35, track audio dài ≈ video), chữ typewriter gõ
 * đúng tiến độ (1 ký tự ở t=1,0 → 2 ở t=1,5 → đủ ở t=2,9), video đúng
 * độ dài timeline (đo bằng Chrome đầy đủ; xem f7-report.md).
 * V48 (F7): thêm 2 transition 'open-vertical' (Mở dọc từ giữa) + 'open-square' (Mở vuông
 * từ giữa) — chuyển thể từ hiệu ứng mở ảnh của Meitu Xiuxiu (nguồn thứ cấp programmer.help
 * 29/09/2021 kèm ảnh chụp Meitu; nguồn chính thức chỉ ghi chung "transitions", xem
 * videoEditor.ts). Không thêm kiểu chữ động mới ở V48 (không tìm được tên kiểu chữ động
 * nào gắn riêng với Meitu). Lưu ý: đoạn giới hạn cũ ghi "5 kiểu transition" là sai số
 * (thực tế trước V48 đã có 6 kiểu); V48 sửa thành 8 kiểu cho đúng.
 * V49 (F7): thêm 1 transition 'open-horizontal' (Mở ngang từ giữa) — chuyển thể từ
 * "horizontal opening" cùng bài programmer.help (mục 2 của bài liệt kê cả vertical +
 * horizontal opening kèm ảnh chụp Meitu; V48 chỉ làm vertical).
 * Không thêm kiểu chữ động mới ở V49 (tìm lại 09/12: chỉ thấy tên kiểu chữ của editor
 * khác — CinemaDrop, MotionShine... — không gắn riêng với Meitu). Các hiệu ứng còn lại trong bài đã có
 * dạng tương đương (fade ≈ dissolve/fade-black, push-close/pull-far ≈ zoom, card frame
 * là khung ảnh, grayscale gradient là hiệu ứng màu) nên không thêm nữa; tổng 9 kiểu.
 * V50 (F7): KHÔNG thêm transition/kiểu chữ động mới — kiểm tra lại 09/12: bài
 * programmer.help chỉ có 6 mục, đã dùng hết (xem videoEditor.ts đầu file); bài "tiếp
 * theo" về transition 2 ảnh mà tác giả hứa không tìm thấy; nguồn chính thức chỉ ghi
 * chung "transitions"/"chữ động", không liệt kê tên; 7 lượt tìm web EN+ZH không thấy
 * tên nào gắn riêng với Meitu (chỉ tên của editor khác). Muốn thêm nữa cần ảnh chụp
 * menu transition trong app Meitu thật (Trọng chụp trên iPhone). Vòng này chỉ ghi
 * nhận kết quả kiểm tra + hồi quy đầy đủ 9 transition + 4 kiểu chữ cũ.
 * V51 (F7): tìm thêm 1 lượt (4 truy vấn EN+ZH, 09/12) vẫn không thấy tên transition/
 * kiểu chữ động nào gắn riêng với Meitu — nên V51 KHÔNG thêm transition/kiểu chữ mới
 * mà thêm TRACK STICKER trên video: Meitu Video Editor CÓ sticker (listing Google Play
 * chính thức O2: "Video editor: ...; VIP mở filter/template/sticker/AR effect/frame
 * cao cấp", xem videoEditor.ts đầu file). Hình sticker cụ thể TÁI DÙNG bộ 11 hình của
 * app (overlay.ts, đã có cho ảnh) — KHÔNG claim là sticker gốc Meitu; cần ảnh chụp
 * menu sticker trong app Meitu thật mới biết tên/hình gốc. Sticker vẽ sau chữ động
 * trong drawTimelineFrame nên sticker luôn nằm trên chữ khi trùng vị trí.
 * V52 (F7): KHÔNG thêm transition/kiểu chữ mới (nguồn tên đã cạn như V51); sửa
 * TRACK MỒ CÔI — removeClip() khi gỡ hết clip cuối thì xoá luôn track chữ động
 * + sticker (state + ref), vì start/duration của track gắn với timeline cũ và
 * giữ lại thì rò sang lần xuất sau (đo thật: xuất B baseline chứa HELLO
 * fracWhite 0,0392 + tim fracPinkCenter 0,5025 dù không thêm track mới).
 * Gỡ 1 clip trong nhiều clip thì track giữ nguyên. Không thêm tool mới (49).
 * State cục bộ trong panel (không thêm field EditState nên bản ghi cũ
 * không ảnh hưởng).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import {
  VIDEO_EDITOR_FPS,
  VIDEO_EDITOR_MAX_CLIPS,
  VIDEO_EDITOR_MAX_CLIP_SECONDS,
  VIDEO_EDITOR_MAX_FILE_BYTES,
  VIDEO_EDITOR_MAX_TOTAL_SECONDS,
  VIDEO_EDITOR_TRANSITION_DURATIONS,
  VIDEO_STICKER_ANIMATIONS,
  VIDEO_STICKER_ANIMATION_LABELS,
  VIDEO_STICKER_DEFAULT_COLOR,
  VIDEO_STICKER_DEFAULT_SCALE,
  VIDEO_STICKER_KINDS,
  VIDEO_STICKER_MAX_ITEMS,
  VIDEO_STICKER_MAX_SCALE,
  VIDEO_STICKER_MIN_SCALE,
  VIDEO_TEXT_ANIMATIONS,
  VIDEO_TEXT_ANIMATION_LABELS,
  VIDEO_TEXT_DEFAULT_COLOR,
  VIDEO_TEXT_DEFAULT_FONT_SIZE,
  VIDEO_TEXT_MAX_CHARS,
  VIDEO_TEXT_MAX_FONT_SIZE,
  VIDEO_TEXT_MAX_ITEMS,
  VIDEO_TEXT_MIN_FONT_SIZE,
  VIDEO_TEXT_POSITIONS,
  VIDEO_TEXT_POSITION_LABELS,
  VIDEO_TRANSITIONS,
  VIDEO_TRANSITION_LABELS,
  applyClipFilterFrame,
  blendFilteredTransitionFrame,
  clampClipFilter,
  clampTextOverlay,
  clampTrim,
  clampVideoSticker,
  computeTimeline,
  drawAnimatedText,
  drawVideoSticker,
  pickEditorMimeType,
  sampleTimeline,
  trimmedDuration,
  validateAudioFile,
  validateEditorClips,
  validateTextOverlays,
  validateVideoStickers,
  type VideoEditorClip,
  type VideoStickerAnimation,
  type VideoStickerOverlay,
  type VideoTextAnimation,
  type VideoTextOverlay,
  type VideoTextPosition,
  type VideoTransitionKind,
} from '../../../lib/engine/videoEditor';
import { FILTERS } from '../../../lib/engine/presets';
import {
  buildOutputName,
  computeProgress,
  computeTargetSize,
  validateVideoMeta,
} from '../../../lib/engine/videoFilter';

type Status = 'idle' | 'ready' | 'processing' | 'done' | 'error';

/** Clip trong panel: thêm url + kích thước để vẽ/xuất. */
interface EditorClip extends VideoEditorClip {
  url: string;
  width: number;
  height: number;
}

interface MusicTrack {
  name: string;
  url: string;
  buffer: AudioBuffer | null;
  duration: number;
}

let clipSeq = 0;
let textSeq = 0;
let stickerSeq = 0;

function drawCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  w: number,
  h: number,
): void {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;
  const scale = Math.max(w / vw, h / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

/** Seek video tới `time` (giây); xong ngay nếu đã gần đúng, timeout 500ms
 *  để 1 khung seek kẹt không treo cả lần xuất. */
function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  const t = Math.min(Math.max(0, time), Number.isFinite(video.duration) ? video.duration : time);
  if (video.readyState >= 2 && Math.abs(video.currentTime - t) < 0.03) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      video.removeEventListener('seeked', finish);
      resolve();
    };
    video.addEventListener('seeked', finish);
    try {
      video.currentTime = t;
    } catch {
      finish();
      return;
    }
    window.setTimeout(finish, 500);
  });
}

const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

export default function VideoEditorPanel(_props: PanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offCanvasRef = useRef<HTMLCanvasElement>(null);
  const videosRef = useRef(new Map<string, HTMLVideoElement>());
  const clipUrlsRef = useRef<string[]>([]);
  const musicUrlRef = useRef<string | null>(null);
  const outUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const rafRef = useRef<number | null>(null);
  const stopHandledRef = useRef(false);
  const chunksRef = useRef<Blob[]>([]);
  const busyRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const musicSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const previewStartRef = useRef(0);

  const [clips, setClips] = useState<EditorClip[]>([]);
  const [music, setMusic] = useState<MusicTrack | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [outSize, setOutSize] = useState<{ w: number; h: number } | null>(null);
  const [progress, setProgress] = useState(0);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outName, setOutName] = useState('');
  const [mime, setMime] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewTime, setPreviewTime] = useState(0);

  // Chữ động (V43 F1): track text overlay + bản nháp trong form thêm chữ.
  // textsRef là bản mirror để drawTimelineFrame (được gọi từ vòng lặp
  // xem trước/xuất, closure cũ) luôn thấy danh sách chữ mới nhất.
  const [texts, setTexts] = useState<VideoTextOverlay[]>([]);
  const textsRef = useRef<VideoTextOverlay[]>([]);
  const [draftText, setDraftText] = useState('');
  const [draftAnimation, setDraftAnimation] = useState<VideoTextAnimation>('typewriter');
  const [draftPosition, setDraftPosition] = useState<VideoTextPosition>('bottom');
  const [draftFontSize, setDraftFontSize] = useState(VIDEO_TEXT_DEFAULT_FONT_SIZE);
  const [draftColor, setDraftColor] = useState(VIDEO_TEXT_DEFAULT_COLOR);
  const [draftStart, setDraftStart] = useState(0);
  const [draftDuration, setDraftDuration] = useState(2);

  // Sticker trên video (V51 F7): track sticker + bản nháp trong form thêm sticker.
  // stickersRef là bản mirror để drawTimelineFrame luôn thấy danh sách mới nhất.
  const [stickers, setStickers] = useState<VideoStickerOverlay[]>([]);
  const stickersRef = useRef<VideoStickerOverlay[]>([]);
  const [draftStickerKind, setDraftStickerKind] = useState<string>('heart');
  const [draftStickerAnimation, setDraftStickerAnimation] = useState<VideoStickerAnimation>('none');
  const [draftStickerX, setDraftStickerX] = useState(0.5);
  const [draftStickerY, setDraftStickerY] = useState(0.5);
  const [draftStickerScale, setDraftStickerScale] = useState(VIDEO_STICKER_DEFAULT_SCALE);
  const [draftStickerRotation, setDraftStickerRotation] = useState(0);
  const [draftStickerColor, setDraftStickerColor] = useState(VIDEO_STICKER_DEFAULT_COLOR);
  const [draftStickerStart, setDraftStickerStart] = useState(0);
  const [draftStickerDuration, setDraftStickerDuration] = useState(2);

  const timeline = useMemo(() => computeTimeline(clips), [clips]);
  const totalDuration = timeline.totalDuration;

  const supported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    !!HTMLCanvasElement.prototype.captureStream;

  const getAudioCtx = (): AudioContext | null => {
    try {
      if (!audioCtxRef.current) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        audioCtxRef.current = new AC();
      }
      if (audioCtxRef.current.state === 'suspended') void audioCtxRef.current.resume();
      return audioCtxRef.current;
    } catch {
      return null;
    }
  };

  const stopPreview = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setPreviewing(false);
    if (musicSrcRef.current) {
      try {
        musicSrcRef.current.stop();
      } catch {
        /* đã dừng */
      }
      musicSrcRef.current = null;
    }
  };

  const cleanup = () => {
    stopPreview();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        /* đã dừng */
      }
    }
    recorderRef.current = null;
    abortRef.current = null;
    for (const v of videosRef.current.values()) v.pause();
  };

  useEffect(
    () => () => {
      cleanup();
      for (const u of clipUrlsRef.current) URL.revokeObjectURL(u);
      if (musicUrlRef.current) URL.revokeObjectURL(musicUrlRef.current);
      if (outUrlRef.current) URL.revokeObjectURL(outUrlRef.current);
      if (audioCtxRef.current) void audioCtxRef.current.close().catch(() => undefined);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /** Vẽ 1 khung của timeline tại thời điểm t (giây) lên canvas chính. */
  /** Vẽ 1 khung của timeline tại thời điểm t (giây) lên canvas chính.
   *  opts.seek (mặc định true): xem trước/scrub thì seek video tới đúng
   *  localTime; xuất video (V46 F7) truyền seek:false — video đang play
   *  theo thời gian thật nên khung đang chiếu đã đúng, seek từng khung
   *  tốn ~30ms/khung (clip ít keyframe phải decode-forward từ keyframe)
   *  làm vòng xuất trễ nhịp (xem onExport). */
  const drawTimelineFrame = async (t: number, opts?: { seek?: boolean }): Promise<void> => {
    const canvas = canvasRef.current;
    const off = offCanvasRef.current;
    if (!canvas || !off || !outSize) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const offCtx = off.getContext('2d', { willReadFrequently: true });
    if (!ctx || !offCtx) return;
    const sample = sampleTimeline(timeline, clips, t);
    if (!sample) return;
    const toClip = clips[sample.clipIndex];
    const toVideo = toClip ? videosRef.current.get(toClip.id) : undefined;
    if (!toClip || !toVideo) return;
    const doSeek = opts?.seek !== false;
    if (doSeek) await seekTo(toVideo, sample.localTime);
    if (
      sample.fromClipIndex !== null &&
      sample.fromLocalTime !== null &&
      sample.transition !== 'cut'
    ) {
      const fromClip = clips[sample.fromClipIndex];
      const fromVideo = fromClip ? videosRef.current.get(fromClip.id) : undefined;
      if (!fromClip || !fromVideo) {
        drawCover(ctx, toVideo, outSize.w, outSize.h);
        return;
      }
      if (doSeek) await seekTo(fromVideo, sample.fromLocalTime);
      // Khung cũ (A) → canvas phụ, khung mới (B) → canvas chính, rồi pha.
      // V44 (F1): filter RIÊNG từng clip — A filter bằng clip trước, B
      // filter bằng clip đến, RỒI mới pha trộn (blendFilteredTransitionFrame
      // filter 2 bản sao rồi blend, nên filter clip này không rò sang clip kia).
      drawCover(offCtx, fromVideo, outSize.w, outSize.h);
      drawCover(ctx, toVideo, outSize.w, outSize.h);
      const a = offCtx.getImageData(0, 0, outSize.w, outSize.h);
      const b = ctx.getImageData(0, 0, outSize.w, outSize.h);
      if (blendFilteredTransitionFrame(b.data, a.data, b.data, outSize.w, outSize.h, sample.transition, sample.progress, fromClip, toClip)) {
        ctx.putImageData(b, 0, 0);
      }
    } else {
      drawCover(ctx, toVideo, outSize.w, outSize.h);
      // V44 (F1): khung ngoài vùng transition filter bằng filter riêng
      // của clip đang chiếu; clip để 'Gốc' / 0% thì không chạm pixel.
      const img = ctx.getImageData(0, 0, outSize.w, outSize.h);
      if (applyClipFilterFrame(img.data, outSize.w, outSize.h, toClip)) {
        ctx.putImageData(img, 0, 0);
      }
    }
    // Chữ động (V43 F1): vẽ sau khung video/transition, từng khung hình.
    for (const tx of textsRef.current) {
      drawAnimatedText(ctx, tx, t, outSize.w, outSize.h);
    }
    // Sticker trên video (V51 F7): vẽ sau chữ động, từng khung hình —
    // sticker luôn nằm trên chữ khi trùng vị trí.
    for (const sk of stickersRef.current) {
      drawVideoSticker(ctx, sk, t, outSize.w, outSize.h);
    }
  };

  // Vẽ lại khung đầu khi clip/timeline/outSize/chữ/sticker đổi.
  useEffect(() => {
    if (status !== 'ready' || !outSize || clips.length === 0) return;
    void drawTimelineFrame(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, outSize, clips, texts, stickers]);

  /** Cài đặt đổi sau khi đã xuất xong → bản xuất cũ hết hiệu lực, cho
   *  xuất lại (nếu không nút Xuất vẫn disabled ở trạng thái 'done'). */
  const invalidateExport = () => {
    if (status === 'done') {
      if (outUrlRef.current) {
        URL.revokeObjectURL(outUrlRef.current);
        outUrlRef.current = null;
      }
      setOutUrl(null);
      setProgress(0);
      setStatus('ready');
    }
  };

  const onPickClips = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setOutUrl(null);
    const picked = Array.from(files);
    if (clips.length + picked.length > VIDEO_EDITOR_MAX_CLIPS) {
      setStatus('error');
      setError(`Tối đa ${VIDEO_EDITOR_MAX_CLIPS} clip — hãy xoá bớt clip cũ trước.`);
      return;
    }
    for (const file of picked) {
      if (!file.type.startsWith('video/')) {
        setStatus('error');
        setError(`"${file.name}" không phải file video.`);
        return;
      }
      if (file.size > VIDEO_EDITOR_MAX_FILE_BYTES) {
        setStatus('error');
        setError(`"${file.name}" quá lớn (tối đa 200MB).`);
        return;
      }
      const url = URL.createObjectURL(file);
      clipUrlsRef.current.push(url);
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.src = url;
      const meta = await new Promise<{ ok: boolean; reason?: string; w: number; h: number; d: number }>(
        (resolve) => {
          v.onloadedmetadata = () => {
            const m = {
              durationSec: v.duration,
              width: v.videoWidth,
              height: v.videoHeight,
              sizeBytes: file.size,
            };
            const check = validateVideoMeta(m);
            resolve({ ok: check.ok, reason: check.reason, w: v.videoWidth, h: v.videoHeight, d: v.duration });
          };
          v.onerror = () => resolve({ ok: false, reason: 'Không đọc được file video này.', w: 0, h: 0, d: 0 });
          v.load();
        },
      );
      if (!meta.ok) {
        URL.revokeObjectURL(url);
        clipUrlsRef.current = clipUrlsRef.current.filter((u) => u !== url);
        setStatus('error');
        setError(meta.reason || 'Video không hợp lệ.');
        return;
      }
      clipSeq += 1;
      const id = `clip-${Date.now()}-${clipSeq}`;
      videosRef.current.set(id, v);
      const clip: EditorClip = {
        id,
        name: file.name,
        url,
        width: meta.w,
        height: meta.h,
        duration: meta.d,
        start: 0,
        end: meta.d,
        transition: 'dissolve',
        transitionDuration: 1,
        // V44 (F1): clip mới chưa gắn filter ('Gốc', 100% — 100% của
        // 'Gốc' vẫn là không đổi màu, xem clampClipFilter).
        filterId: 'original',
        filterStrength: 1,
      };
      setClips((prev) => {
        const next = [...prev, clip];
        if (next.length === 1) {
          const target = computeTargetSize(meta.w, meta.h);
          setOutSize(target);
        }
        return next;
      });
      setStatus('ready');
    }
  };

  const updateClip = (id: string, patch: Partial<VideoEditorClip>) => {
    invalidateExport();
    setClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const removeClip = (id: string) => {
    invalidateExport();
    setClips((prev) => {
      const clip = prev.find((c) => c.id === id);
      if (clip) {
        URL.revokeObjectURL(clip.url);
        clipUrlsRef.current = clipUrlsRef.current.filter((u) => u !== clip.url);
        const v = videosRef.current.get(id);
        if (v) {
          v.pause();
          v.removeAttribute('src');
          v.load();
        }
        videosRef.current.delete(id);
      }
      const next = prev.filter((c) => c.id !== id);
      if (next.length === 0) {
        setOutSize(null);
        setStatus('idle');
        setOutUrl(null);
        // V52 F7 — track mồ côi: chữ động + sticker gắn với timeline cũ
        // (start/duration tính theo clip đã gỡ); giữ lại thì lần xuất
        // sau vẫn vẽ HELLO/tim của lần xuất trước (đo thật: xuất B V51
        // chứa HELLO fracWhite 0,0392 + tim fracPinkCenter 0,5025 dù
        // không thêm track mới). Xoá cả 2 track khi gỡ hết clip cuối;
        // gỡ 1 clip trong nhiều clip thì track giữ nguyên (timeline còn).
        // Không có harness V43–V51 nào assert track phải giữ (đã grep:
        // 0 check nhắc removeClip/textsRef) — xem f7-report.md §(b).
        setTexts([]);
        textsRef.current = [];
        setStickers([]);
        stickersRef.current = [];
      } else if (next.length > 0) {
        const first = next[0]!;
        setOutSize(computeTargetSize(first.width, first.height));
      }
      return next;
    });
  };

  const addText = () => {
    if (texts.length >= VIDEO_TEXT_MAX_ITEMS) {
      setError(`Tối đa ${VIDEO_TEXT_MAX_ITEMS} chữ động — hãy xoá bớt chữ cũ trước.`);
      return;
    }
    if (draftText.trim().length === 0) {
      setError('Hãy nhập chữ trước khi thêm.');
      return;
    }
    textSeq += 1;
    const overlay = clampTextOverlay({
      id: `text-${Date.now()}-${textSeq}`,
      text: draftText,
      start: draftStart,
      duration: draftDuration,
      position: draftPosition,
      fontSize: draftFontSize,
      color: draftColor,
      animation: draftAnimation,
    });
    const next = [...texts, overlay];
    const check = validateTextOverlays(next, totalDuration > 0 ? totalDuration : undefined);
    if (!check.ok) {
      setError(check.reason || 'Chữ chưa hợp lệ.');
      return;
    }
    setError(null);
    textsRef.current = next;
    setTexts(next);
    setDraftText('');
    invalidateExport();
  };

  const removeText = (id: string) => {
    invalidateExport();
    const next = texts.filter((tx) => tx.id !== id);
    textsRef.current = next;
    setTexts(next);
  };

  const addSticker = () => {
    if (stickers.length >= VIDEO_STICKER_MAX_ITEMS) {
      setError(`Tối đa ${VIDEO_STICKER_MAX_ITEMS} sticker — hãy xoá bớt sticker cũ trước.`);
      return;
    }
    stickerSeq += 1;
    const overlay = clampVideoSticker({
      id: `sticker-${Date.now()}-${stickerSeq}`,
      kind: draftStickerKind as VideoStickerOverlay['kind'],
      x: draftStickerX,
      y: draftStickerY,
      scale: draftStickerScale,
      rotation: draftStickerRotation,
      color: draftStickerColor,
      start: draftStickerStart,
      duration: draftStickerDuration,
      animation: draftStickerAnimation,
    });
    const next = [...stickers, overlay];
    const check = validateVideoStickers(next, totalDuration > 0 ? totalDuration : undefined);
    if (!check.ok) {
      setError(check.reason || 'Sticker chưa hợp lệ.');
      return;
    }
    setError(null);
    stickersRef.current = next;
    setStickers(next);
    invalidateExport();
  };

  const removeSticker = (id: string) => {
    invalidateExport();
    const next = stickers.filter((sk) => sk.id !== id);
    stickersRef.current = next;
    setStickers(next);
  };

  const onPickMusic = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const check = validateAudioFile(file);
    if (!check.ok) {
      setError(check.reason || 'File nhạc không hợp lệ.');
      return;
    }
    const url = URL.createObjectURL(file);
    if (musicUrlRef.current) URL.revokeObjectURL(musicUrlRef.current);
    musicUrlRef.current = url;
    const ctx = getAudioCtx();
    let buffer: AudioBuffer | null = null;
    let duration = 0;
    if (ctx) {
      try {
        const raw = await file.arrayBuffer();
        buffer = await ctx.decodeAudioData(raw);
        duration = buffer.duration;
      } catch {
        setError('Không giải mã được file nhạc này (thử mp3/m4a khác).');
        URL.revokeObjectURL(url);
        musicUrlRef.current = null;
        return;
      }
    }
    setMusic({ name: file.name, url, buffer, duration });
    invalidateExport();
  };

  const removeMusic = () => {
    invalidateExport();
    if (musicUrlRef.current) URL.revokeObjectURL(musicUrlRef.current);
    musicUrlRef.current = null;
    setMusic(null);
  };

  const onPreview = () => {
    if (previewing) {
      stopPreview();
      return;
    }
    if (!outSize || clips.length === 0 || totalDuration <= 0) return;
    stopPreview();
    setError(null);
    previewStartRef.current = performance.now();
    setPreviewing(true);
    // Nhạc xem trước: phát cùng lúc với timeline (từ đầu).
    if (music?.buffer) {
      const ctx = getAudioCtx();
      if (ctx) {
        try {
          const src = ctx.createBufferSource();
          src.buffer = music.buffer;
          src.loop = true;
          src.connect(ctx.destination);
          src.start();
          musicSrcRef.current = src;
        } catch {
          /* xem trước không nhạc */
        }
      }
    }
    const tick = () => {
      const t = (performance.now() - previewStartRef.current) / 1000;
      if (t >= totalDuration) {
        stopPreview();
        setPreviewTime(0);
        void drawTimelineFrame(0);
        return;
      }
      if (!busyRef.current) {
        busyRef.current = true;
        void drawTimelineFrame(t).finally(() => {
          busyRef.current = false;
        });
        setPreviewTime(t);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const onExport = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !outSize || clips.length === 0) return;
    if (!supported) {
      setError('Trình duyệt này không hỗ trợ ghi video (cần MediaRecorder + canvas.captureStream).');
      return;
    }
    const check = validateEditorClips(clips);
    if (!check.ok) {
      setStatus('error');
      setError(check.reason || 'Clip chưa hợp lệ.');
      return;
    }
    const textCheck = validateTextOverlays(texts, totalDuration);
    if (!textCheck.ok) {
      setStatus('error');
      setError(textCheck.reason || 'Chữ chưa hợp lệ.');
      return;
    }
    const stickerCheck = validateVideoStickers(stickers, totalDuration);
    if (!stickerCheck.ok) {
      setStatus('error');
      setError(stickerCheck.reason || 'Sticker chưa hợp lệ.');
      return;
    }
    const chosen = pickEditorMimeType((m) => {
      try {
        return MediaRecorder.isTypeSupported(m);
      } catch {
        return false;
      }
    });
    if (!chosen) {
      setError('Trình duyệt này không hỗ trợ định dạng video xuất nào (webm/mp4).');
      return;
    }
    setMime(chosen);
    setError(null);
    setOutUrl(null);
    setProgress(0);
    setStatus('processing');
    chunksRef.current = [];
    stopHandledRef.current = false;
    const abort = new AbortController();
    abortRef.current = abort;

    // Nhạc: AudioContext → MediaStreamDestination (track audio cho MediaRecorder).
    let audioStream: MediaStream | null = null;
    let musicSrc: AudioBufferSourceNode | null = null;
    if (music?.buffer) {
      const ctx = getAudioCtx();
      if (ctx) {
        try {
          const dest = ctx.createMediaStreamDestination();
          musicSrc = ctx.createBufferSource();
          musicSrc.buffer = music.buffer;
          musicSrc.loop = true;
          musicSrc.connect(dest);
          musicSrc.start(ctx.currentTime + 0.05);
          audioStream = dest.stream;
        } catch {
          audioStream = null;
        }
      }
    }

    const videoStream = canvas.captureStream(VIDEO_EDITOR_FPS);
    const tracks = [...videoStream.getVideoTracks()];
    if (audioStream) tracks.push(...audioStream.getAudioTracks());
    const stream = new MediaStream(tracks);
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType: chosen, videoBitsPerSecond: 5_000_000 });
    } catch {
      if (musicSrc) {
        try {
          musicSrc.stop();
        } catch {
          /* đã dừng */
        }
      }
      setStatus('error');
      setError('Không khởi tạo được bộ ghi video với định dạng đã chọn.');
      return;
    }
    recorderRef.current = recorder;
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onerror = () => {
      cleanup();
      setStatus('error');
      setError('Ghi video lỗi giữa chừng — hãy thử lại với clip khác.');
    };
    recorder.onstop = () => {
      if (stopHandledRef.current) return;
      stopHandledRef.current = true;
      document.removeEventListener('visibilitychange', onHidden);
      stopPreview();
      if (musicSrc) {
        try {
          musicSrc.stop();
        } catch {
          /* đã dừng */
        }
      }
      for (const v of videosRef.current.values()) v.pause();
      if (abort.signal.aborted) return;
      const blob = new Blob(chunksRef.current, { type: chosen });
      if (blob.size === 0) {
        setStatus('error');
        setError('Video xuất ra rỗng — hãy thử lại.');
        return;
      }
      if (outUrlRef.current) URL.revokeObjectURL(outUrlRef.current);
      const url = URL.createObjectURL(blob);
      outUrlRef.current = url;
      setOutUrl(url);
      setOutName(buildOutputName(clips[0]?.name || 'video', chosen, '-editor'));
      setProgress(100);
      setStatus('done');
    };

    const onHidden = () => {
      if (document.hidden && recorderRef.current && recorderRef.current.state !== 'inactive') {
        abortRef.current?.abort();
        cleanup();
        setProgress(0);
        setStatus('ready');
        setError('Tab bị ẩn nên đã dừng xuất video — hãy bấm “Xuất video” lại.');
      }
    };
    document.addEventListener('visibilitychange', onHidden);

    try {
      recorder.start(250);
    } catch {
      document.removeEventListener('visibilitychange', onHidden);
      setStatus('error');
      setError('Không bắt đầu ghi được (định dạng đã chọn không ghi được trên trình duyệt này).');
      return;
    }

    // VÒNG 46 (F7) — xuất theo playback (rAF) thay vì seek từng khung.
    // Đo thật: seek từng khung tốn median ~30ms (clip test chỉ có 1
    // keyframe ở t=0 nên mỗi seek decode-forward từ keyframe, càng về
    // cuối clip càng chậm tới ~48ms) → vòng lặp pace cũ trễ nhịp: wall
    // 6,6–7,7s, webm dài 6,1–7,1s cho timeline 4,0s, dù filter chỉ
    // ~4,4ms/khung trong trình duyệt (đo bằng probe headless). Cách mới:
    // seek MỖI CLIP 1 LẦN về trim start TRƯỚC khi ghi, rồi play() từng
    // clip đúng lúc segment của nó bắt đầu; vòng lặp rAF vẽ khung đang
    // chiếu (không seek) theo đồng hồ tường — wall ≈ duration ≈ timeline
    // khi vẽ < 33ms/khung (đo: vẽ+filter 720×404 ≈ 15–18ms/khung).
    // Xem trước/scrub vẫn dùng drawTimelineFrame seek như cũ.
    const totalFrames = Math.max(1, Math.round(totalDuration * VIDEO_EDITOR_FPS));
    const frameMs = 1000 / VIDEO_EDITOR_FPS;
    // (a) Seek mỗi clip 1 lần về trim start, pause sẵn ở đó (chưa tới
    // lượt thì chưa play — play() sau này tiếp tục đúng từ trim start).
    for (const clip of clips) {
      if (abort.signal.aborted) break;
      const v = videosRef.current.get(clip.id);
      if (!v) continue;
      const { start: trimStart } = clampTrim(clip);
      await seekTo(v, trimStart);
      v.pause();
    }
    if (abort.signal.aborted) return;
    // (b) Vòng lặp rAF theo đồng hồ tường: t = (now − t0)/1000; mỗi tick
    // bật play cho clip đang chiếu (kể cả clip trước trong transition),
    // pause clip đã hết lượt; vẽ 1 khung khi đủ 33ms kể từ khung trước
    // (rAF ~60Hz nên vẽ cách 1 tick). Dừng khi t ≥ totalDuration (có
    // chặn trên +5s phòng rAF kẹt). Vẽ là async nên có cờ drawing để
    // không vẽ chồng 2 khung lên cùng canvas.
    const t0 = performance.now();
    let drawn = 0;
    let lastDrawT = -1;
    let drawing = false;
    await new Promise<void>((resolve) => {
      const tick = () => {
        if (abort.signal.aborted) {
          resolve();
          return;
        }
        const now = performance.now();
        const t = (now - t0) / 1000;
        if (t >= totalDuration || now - t0 > totalDuration * 1000 + 5000) {
          resolve();
          return;
        }
        const sample = sampleTimeline(timeline, clips, t);
        if (sample) {
          const active = new Set<number>([sample.clipIndex]);
          if (sample.fromClipIndex !== null) active.add(sample.fromClipIndex);
          for (let i = 0; i < clips.length; i++) {
            const v = videosRef.current.get(clips[i]!.id);
            if (!v) continue;
            if (active.has(i)) {
              if (v.paused) void v.play().catch(() => undefined);
            } else if (!v.paused) {
              v.pause();
            }
          }
        }
        if (!drawing && (lastDrawT < 0 || t - lastDrawT >= frameMs / 1000)) {
          drawing = true;
          lastDrawT = t;
          void drawTimelineFrame(t, { seek: false }).finally(() => {
            drawn += 1;
            setProgress(computeProgress(Math.min(totalFrames, drawn), totalFrames));
            drawing = false;
          });
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    // Cho khung cuối kịp ghi rồi dừng recorder.
    await sleep(150);
    if (!abort.signal.aborted && recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const onCancel = () => {
    abortRef.current?.abort();
    cleanup();
    setProgress(0);
    setStatus(clips.length > 0 ? 'ready' : 'idle');
    void drawTimelineFrame(0);
  };

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-text-dark/60">
        Video Editor — bản gần đúng: ghép 2–3 clip với transition, filter riêng từng clip, thêm nhạc nền, chữ động
        và sticker. Transition là crossfade trên canvas, không phải GPU; filter áp từng khung hình bằng CPU (đúng 65 preset của app,
        mỗi clip 1 filter + độ mạnh riêng); xuất 720p; nhạc do bạn tự tải lên, không có thư viện nhạc; chữ động vẽ bằng
        font hệ thống (sans-serif), không phải font Meitu.
        9 kiểu transition: Cắt cứng, Dissolve, Wipe, Slide, Fade to Black (mờ sang đen rồi hiện lên,
        giữ đen tuyệt đối ở giữa transition nên khung giữa file xuất ra đen thật),
        Zoom (clip trước phóng to dần trong khi clip sau pha vào, lấy mẫu bilinear nên cạnh xiên
        mượt hơn), Mở dọc từ giữa + Mở vuông từ giữa (V48: clip sau hiện dần thành dải ngang /
        hình vuông ở giữa khung, mở rộng ra tới hết khung — chuyển thể từ hiệu ứng mở ảnh
        "vertical opening" / "square opening" của Meitu Xiuxiu, nguồn thứ cấp kèm ảnh chụp
        Meitu; không phải tên transition chính thức trong Video Editor của Meitu) +
        Mở ngang từ giữa (V49: clip sau hiện dần thành dải dọc ở giữa khung, mở rộng sang
        2 bên — chuyển thể từ "horizontal opening" cùng nguồn).
        Không thêm kiểu chữ động mới ở V49 (không tìm được tên nào gắn riêng với Meitu).
        V50 kiểm tra lại (09/12): không còn transition/kiểu chữ nào khác xác minh được từ Meitu — bài nguồn thứ cấp
        đã dùng hết 6 mục, nguồn chính thức không liệt kê tên — cần ảnh chụp menu transition trong app Meitu thật
        mới thêm được nữa; vòng này chỉ hồi quy đầy đủ 9 transition + 4 kiểu chữ cũ. V51 (F7) tìm thêm 1 lượt
        (4 truy vấn EN+ZH, 09/12) vẫn không thấy tên transition/kiểu chữ động nào gắn riêng với Meitu, nên V51
        cũng không thêm transition/kiểu chữ mới mà thêm track sticker: Meitu Video Editor CÓ sticker (listing
        Google Play chính thức O2 ghi "Video editor: ...; VIP mở filter/template/sticker/AR effect/frame cao
        cấp") — nhưng hình sticker cụ thể là bộ 11 hình của app (đã có cho ảnh), không phải sticker gốc Meitu.
        V52 (F7) sửa track mồ côi: gỡ hết clip cuối thì track chữ động + sticker cũng xoá theo (trước đây
        chữ/sticker cũ rò sang lần xuất sau — đo thật trên trình duyệt).
        Thời lượng 0,5/1/2s.
        Tiếng gốc của clip không giữ lại — chỉ có nhạc nền nếu bạn
        tải nhạc lên. Mỗi clip tối đa {VIDEO_EDITOR_MAX_CLIP_SECONDS}s, tổng tối đa {VIDEO_EDITOR_MAX_TOTAL_SECONDS}s.
        Máy yếu xuất 720p có thể chậm vì xử lý từng khung hình bằng CPU — V46 (F7) đã tối ưu filter
        (cùng pixel với công thức cũ, đo: Warm 720×404 nhanh ~1,6–2,6×) và xuất theo playback thay vì
        seek từng khung: đo trên máy test, video 4s ở 720p xuất đúng ~4,0s (wall ~4,8s); máy rất yếu
        mà vẽ 1 khung quá 33ms thì khung có thể lặp lại chứ video không dài ra như trước (~6,5s).
        V47 đã kiểm chứng: xuất có nhạc nền + chữ động vẫn đúng — nhạc nghe đúng đoạn đã tải lên
        (track audio dài ≈ video), chữ động hiện đúng thời điểm bắt đầu và gõ đúng tiến độ
        (typewriter); nội dung clip/chữ có thể chậm hơn đồng hồ tường tối đa ~1–2 khung nếu máy
        giải mã không kịp.
      </p>

      <label className="block">
        <span className="mb-1 mt-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
          Clip video ({clips.length}/{VIDEO_EDITOR_MAX_CLIPS})
        </span>
        <input
          type="file"
          accept="video/*"
          multiple
          className="field w-full text-sm"
          onChange={(e) => {
            void onPickClips(e.target.files);
            e.target.value = '';
          }}
        />
      </label>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {clips.map((clip, idx) => {
        const { start, end } = clampTrim(clip);
        const trimmed = trimmedDuration(clip);
        const clipFilter = clampClipFilter(clip);
        const clipPreset = FILTERS.find((f) => f.id === clipFilter.filterId) || FILTERS[0]!;
        const filterGroups = Array.from(new Set(FILTERS.map((f) => f.group)));
        return (
          <div key={clip.id} className="space-y-2 rounded-lg border border-black/10 p-2">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 flex-1 truncate text-xs font-semibold text-text-dark">
                {idx + 1}. {clip.name} — {clip.width}×{clip.height}, {clip.duration.toFixed(1)}s
                {trimmed < clip.duration ? ` → dùng ${trimmed.toFixed(1)}s` : ''}
              </p>
              <button
                type="button"
                className="shrink-0 rounded-md bg-zinc-200 px-2 py-1 text-xs font-semibold text-zinc-700"
                onClick={() => removeClip(clip.id)}
              >
                Xoá
              </button>
            </div>
            {/* V44 (F1): filter riêng của clip — đúng 65 preset của app,
                đổi filter clip này không ảnh hưởng clip khác. */}
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
                Filter clip {idx + 1} ({FILTERS.length} preset)
              </span>
              <select
                className="field w-full !min-h-[40px] text-sm"
                value={clipFilter.filterId}
                onChange={(e) => updateClip(clip.id, { filterId: e.target.value })}
              >
                {filterGroups.map((g) => (
                  <optgroup key={g} label={g}>
                    {FILTERS.filter((f) => f.group === g).map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                        {f.free ? '' : ' (Pro)'}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <Slider
              label="Độ mạnh filter"
              value={clipFilter.filterStrength}
              min={0}
              max={1}
              step={0.05}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => updateClip(clip.id, { filterStrength: v })}
            />
            <p className="text-xs text-text-dark/70">
              Đang chọn: {clipPreset.name} — {clipPreset.group}
              {clipFilter.filterId === 'original' || clipFilter.filterStrength <= 0
                ? ' (không đổi màu)'
                : ` — ${Math.round(clipFilter.filterStrength * 100)}%`}
            </p>
            <Slider
              label="Trim — bắt đầu"
              value={start}
              min={0}
              max={Math.max(0.1, clip.duration - 0.1)}
              step={0.1}
              format={(v) => `${v.toFixed(1)}s`}
              onChange={(v) => updateClip(clip.id, { start: Math.min(v, end - 0.1) })}
            />
            <Slider
              label="Trim — kết thúc"
              value={end}
              min={0.1}
              max={clip.duration}
              step={0.1}
              format={(v) => `${v.toFixed(1)}s`}
              onChange={(v) => updateClip(clip.id, { end: Math.max(v, start + 0.1) })}
            />
            {idx > 0 && (
              <div className="flex gap-2">
                <label className="flex-1">
                  <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
                    Transition vào clip {idx + 1}
                  </span>
                  <select
                    className="field w-full !min-h-[40px] text-sm"
                    value={clip.transition}
                    onChange={(e) => updateClip(clip.id, { transition: e.target.value as VideoTransitionKind })}
                  >
                    {VIDEO_TRANSITIONS.map((t) => (
                      <option key={t} value={t}>
                        {VIDEO_TRANSITION_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="w-24">
                  <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
                    Thời lượng
                  </span>
                  <select
                    className="field w-full !min-h-[40px] text-sm"
                    value={clip.transitionDuration}
                    disabled={clip.transition === 'cut'}
                    onChange={(e) => updateClip(clip.id, { transitionDuration: Number(e.target.value) })}
                  >
                    {VIDEO_EDITOR_TRANSITION_DURATIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}s
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        );
      })}

      {clips.length >= 2 && (
        <p className="text-xs text-text-dark/70">
          Tổng thời lượng sau transition:{' '}
          <span className="font-semibold">{totalDuration.toFixed(1)}s</span>
          {outSize ? ` — xuất ${outSize.w}×${outSize.h}` : ''}
        </p>
      )}

      <GroupTitle>Chữ động (text overlay)</GroupTitle>
      <p className="text-[11px] leading-relaxed text-text-dark/60">
        Thêm chữ chạy trên video: chọn hiệu ứng, vị trí, cỡ, màu, thời điểm bắt đầu và thời lượng.
        Trước thời điểm bắt đầu thì chưa có chữ; sau khi hết thời lượng, chữ ở lại ở trạng thái cuối
        (hiện đầy đủ). Giới hạn: chữ vẽ bằng font hệ thống sans-serif, không phải font Meitu; tối đa{' '}
        {VIDEO_TEXT_MAX_ITEMS} chữ, mỗi chữ tối đa {VIDEO_TEXT_MAX_CHARS} ký tự.
      </p>
      <label className="block">
        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
          Nội dung chữ
        </span>
        <input
          type="text"
          className="field w-full text-sm"
          placeholder="Nhập chữ, ví dụ: Xin chào"
          value={draftText}
          maxLength={VIDEO_TEXT_MAX_CHARS}
          disabled={clips.length < 2}
          onChange={(e) => setDraftText(e.target.value)}
        />
      </label>
      <div className="flex gap-2">
        <label className="flex-1">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Hiệu ứng
          </span>
          <select
            className="field w-full !min-h-[40px] text-sm"
            value={draftAnimation}
            disabled={clips.length < 2}
            onChange={(e) => setDraftAnimation(e.target.value as VideoTextAnimation)}
          >
            {VIDEO_TEXT_ANIMATIONS.map((a) => (
              <option key={a} value={a}>
                {VIDEO_TEXT_ANIMATION_LABELS[a]}
              </option>
            ))}
          </select>
        </label>
        <label className="w-24">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Vị trí
          </span>
          <select
            className="field w-full !min-h-[40px] text-sm"
            value={draftPosition}
            disabled={clips.length < 2}
            onChange={(e) => setDraftPosition(e.target.value as VideoTextPosition)}
          >
            {VIDEO_TEXT_POSITIONS.map((p) => (
              <option key={p} value={p}>
                {VIDEO_TEXT_POSITION_LABELS[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="w-24">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Màu chữ
          </span>
          <input
            type="color"
            className="field h-[40px] w-full"
            value={draftColor}
            disabled={clips.length < 2}
            onChange={(e) => setDraftColor(e.target.value)}
          />
        </label>
      </div>
      <Slider
        label="Cỡ chữ"
        value={draftFontSize}
        min={VIDEO_TEXT_MIN_FONT_SIZE}
        max={VIDEO_TEXT_MAX_FONT_SIZE}
        step={2}
        format={(v) => `${Math.round(v)}px`}
        onChange={(v) => setDraftFontSize(v)}
      />
      <Slider
        label="Bắt đầu hiện (trên timeline)"
        value={draftStart}
        min={0}
        max={totalDuration > 0 ? Math.max(0.1, totalDuration - 0.1) : 10}
        step={0.1}
        format={(v) => `${v.toFixed(1)}s`}
        onChange={(v) => setDraftStart(v)}
      />
      <Slider
        label="Thời lượng hiệu ứng"
        value={draftDuration}
        min={0.5}
        max={10}
        step={0.5}
        format={(v) => `${v.toFixed(1)}s`}
        onChange={(v) => setDraftDuration(v)}
      />
      <button
        type="button"
        className="rounded-lg bg-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 disabled:opacity-40"
        disabled={clips.length < 2}
        onClick={addText}
      >
        ＋ Thêm chữ ({texts.length}/{VIDEO_TEXT_MAX_ITEMS})
      </button>
      {texts.map((tx) => (
        <div key={tx.id} className="flex items-center justify-between gap-2 rounded-lg border border-black/10 p-2">
          <p className="min-w-0 flex-1 truncate text-xs text-text-dark">
            <span className="font-semibold">{tx.text}</span> — {VIDEO_TEXT_ANIMATION_LABELS[tx.animation]},{' '}
            {VIDEO_TEXT_POSITION_LABELS[tx.position]}, {tx.fontSize}px, {tx.color},{' '}
            {tx.start.toFixed(1)}s → {(tx.start + tx.duration).toFixed(1)}s
          </p>
          <button
            type="button"
            className="shrink-0 rounded-md bg-zinc-200 px-2 py-1 text-xs font-semibold text-zinc-700"
            onClick={() => removeText(tx.id)}
          >
            Xoá chữ
          </button>
        </div>
      ))}
      {clips.length < 2 && (
        <p className="text-xs text-text-dark/60">Thêm ít nhất 2 clip ở trên để bật track chữ động.</p>
      )}

      <GroupTitle>Sticker trên video</GroupTitle>
      <p className="text-[11px] leading-relaxed text-text-dark/60">
        Dán sticker lên video: chọn hình, vị trí, cỡ, góc xoay, màu, thời điểm bắt đầu và thời lượng.
        Trước thời điểm bắt đầu thì chưa có sticker; sau khi hết thời lượng, sticker ở lại ở trạng thái cuối
        (hiện đầy đủ). Giới hạn: Meitu Video Editor có sticker (listing Google Play chính thức O2), nhưng
        hình sticker ở đây là bộ 11 hình của app (đã có cho ảnh), không phải sticker gốc Meitu; tối đa{' '}
        {VIDEO_STICKER_MAX_ITEMS} sticker.
      </p>
      <div className="flex gap-2">
        <label className="flex-1">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Loại sticker
          </span>
          <select
            className="field w-full !min-h-[40px] text-sm"
            value={draftStickerKind}
            disabled={clips.length < 2}
            onChange={(e) => setDraftStickerKind(e.target.value)}
          >
            {VIDEO_STICKER_KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex-1">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Hiệu ứng sticker
          </span>
          <select
            className="field w-full !min-h-[40px] text-sm"
            value={draftStickerAnimation}
            disabled={clips.length < 2}
            onChange={(e) => setDraftStickerAnimation(e.target.value as VideoStickerAnimation)}
          >
            {VIDEO_STICKER_ANIMATIONS.map((a) => (
              <option key={a} value={a}>
                {VIDEO_STICKER_ANIMATION_LABELS[a]}
              </option>
            ))}
          </select>
        </label>
        <label className="w-24">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Màu sticker
          </span>
          <input
            type="color"
            className="field h-[40px] w-full"
            value={draftStickerColor}
            disabled={clips.length < 2}
            onChange={(e) => setDraftStickerColor(e.target.value)}
          />
        </label>
      </div>
      <Slider
        label="Vị trí ngang (sticker)"
        value={draftStickerX}
        min={0}
        max={1}
        step={0.01}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(v) => setDraftStickerX(v)}
      />
      <Slider
        label="Vị trí dọc (sticker)"
        value={draftStickerY}
        min={0}
        max={1}
        step={0.01}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(v) => setDraftStickerY(v)}
      />
      <Slider
        label="Cỡ sticker"
        value={draftStickerScale}
        min={VIDEO_STICKER_MIN_SCALE}
        max={VIDEO_STICKER_MAX_SCALE}
        step={0.01}
        format={(v) => `${Math.round(v * 100)}% chiều rộng`}
        onChange={(v) => setDraftStickerScale(v)}
      />
      <Slider
        label="Xoay sticker"
        value={draftStickerRotation}
        min={-180}
        max={180}
        step={5}
        format={(v) => `${Math.round(v)}°`}
        onChange={(v) => setDraftStickerRotation(v)}
      />
      <Slider
        label="Bắt đầu hiện (sticker)"
        value={draftStickerStart}
        min={0}
        max={totalDuration > 0 ? Math.max(0.1, totalDuration - 0.1) : 10}
        step={0.1}
        format={(v) => `${v.toFixed(1)}s`}
        onChange={(v) => setDraftStickerStart(v)}
      />
      <Slider
        label="Thời lượng hiệu ứng (sticker)"
        value={draftStickerDuration}
        min={0.5}
        max={10}
        step={0.5}
        format={(v) => `${v.toFixed(1)}s`}
        onChange={(v) => setDraftStickerDuration(v)}
      />
      <button
        type="button"
        className="rounded-lg bg-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 disabled:opacity-40"
        disabled={clips.length < 2}
        onClick={addSticker}
      >
        ＋ Thêm sticker ({stickers.length}/{VIDEO_STICKER_MAX_ITEMS})
      </button>
      {stickers.map((sk) => {
        const kindLabel = VIDEO_STICKER_KINDS.find((k) => k.kind === sk.kind)?.label ?? sk.kind;
        return (
          <div key={sk.id} className="flex items-center justify-between gap-2 rounded-lg border border-black/10 p-2">
            <p className="min-w-0 flex-1 truncate text-xs text-text-dark">
              <span className="font-semibold">{kindLabel}</span> — {VIDEO_STICKER_ANIMATION_LABELS[sk.animation]},{' '}
              {Math.round(sk.x * 100)}% / {Math.round(sk.y * 100)}%, cỡ {Math.round(sk.scale * 100)}%, xoay{' '}
              {Math.round(sk.rotation)}°, {sk.color}, {sk.start.toFixed(1)}s → {(sk.start + sk.duration).toFixed(1)}s
            </p>
            <button
              type="button"
              className="shrink-0 rounded-md bg-zinc-200 px-2 py-1 text-xs font-semibold text-zinc-700"
              onClick={() => removeSticker(sk.id)}
            >
              Xoá sticker
            </button>
          </div>
        );
      })}
      {clips.length < 2 && (
        <p className="text-xs text-text-dark/60">Thêm ít nhất 2 clip ở trên để bật track sticker.</p>
      )}

      <GroupTitle>Nhạc nền (tuỳ chọn)</GroupTitle>
      <label className="block">
        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
          File nhạc của bạn (mp3/m4a)
        </span>
        <input
          type="file"
          accept="audio/*"
          className="field w-full text-sm"
          onChange={(e) => {
            void onPickMusic(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      {music && (
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 flex-1 truncate text-xs text-text-dark/70">
            ♪ {music.name}
            {music.duration > 0 ? ` — ${music.duration.toFixed(1)}s (lặp lại cho đủ video)` : ''}
          </p>
          <button
            type="button"
            className="shrink-0 rounded-md bg-zinc-200 px-2 py-1 text-xs font-semibold text-zinc-700"
            onClick={removeMusic}
          >
            Xoá nhạc
          </button>
        </div>
      )}
      {!music && (
        <p className="text-xs text-text-dark/60">
          Chưa có nhạc — video xuất ra sẽ không có tiếng. Không có thư viện nhạc sẵn.
        </p>
      )}

      {/* Canvas xem trước / xuất + canvas phụ cho khung "trước" khi transition */}
      {outSize && (
        <>
          <canvas
            ref={canvasRef}
            width={outSize.w}
            height={outSize.h}
            className="max-h-56 w-full rounded-lg border border-black/10 bg-black object-contain"
          />
          <canvas ref={offCanvasRef} width={outSize.w} height={outSize.h} className="hidden" />
        </>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-lg bg-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 disabled:opacity-40"
          disabled={clips.length < 2 || status === 'processing' || !outSize}
          onClick={onPreview}
        >
          {previewing ? `Dừng xem trước (${previewTime.toFixed(1)}s / ${totalDuration.toFixed(1)}s)` : '▶ Xem trước'}
        </button>
        <button
          type="button"
          className="flex-1 rounded-lg bg-pink-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
          disabled={status !== 'ready' || !supported || clips.length < 2}
          onClick={() => void onExport()}
        >
          {status === 'processing' ? 'Đang xuất…' : 'Xuất video'}
        </button>
        {status === 'processing' && (
          <button
            type="button"
            className="rounded-lg bg-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700"
            onClick={onCancel}
          >
            Huỷ
          </button>
        )}
      </div>

      {!supported && (
        <p className="text-xs text-red-600">
          Trình duyệt này không hỗ trợ xuất video (cần MediaRecorder + canvas.captureStream).
        </p>
      )}

      {status === 'processing' && (
        <div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
            <div className="h-full bg-pink-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1 text-xs text-text-dark/70">Đang xuất… {Math.round(progress)}%</p>
        </div>
      )}

      {status === 'done' && outUrl && (
        <div className="space-y-2">
          <video src={outUrl} controls playsInline className="max-h-56 w-full rounded-lg border border-black/10 bg-black" />
          <a
            href={outUrl}
            download={outName}
            className="block rounded-lg bg-pink-500 px-3 py-2 text-center text-sm font-semibold text-white"
          >
            Tải video đã ghép ({outName}
            {mime ? `, ${mime.includes('mp4') ? 'MP4' : 'WebM'}` : ''})
            {music ? ' — có nhạc' : ' — không tiếng'}
          </a>
        </div>
      )}
    </div>
  );
}
