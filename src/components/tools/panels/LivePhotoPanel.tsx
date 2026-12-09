/* Panel Chỉnh Live — VÒNG 41 (F2).
 * Chỉnh ảnh Live Photo kiểu Meitu (MEITU-COMPARISON-39 §2) — BẢN GẦN ĐÚNG
 * client, KHÔNG ghi lại định dạng Live Photo gốc của Apple:
 *  - Nạp file video (.mov/.mp4 — phần chuyển động của Live Photo).
 *  - Thanh trượt thời gian chọn khung hình chính (key frame), xem trước
 *    khung đó trên canvas.
 *  - Áp 1 preset ảnh tĩnh + làm mịn nhẹ lên key frame (tái dùng đúng công
 *    thức preset của videoFilter.ts — KHÔNG viết engine video thứ hai).
 *  - Xuất (a) key frame đã sửa thành JPEG, (b) clip chuyển động quanh key
 *    frame tái mã hoá qua pipeline videoFilter (tối đa 3s, không tiếng,
 *    cap 720p như F1 V40).
 * UI ghi rõ bản gần đúng (xem đoạn mở đầu bên dưới). State cục bộ trong
 * panel (không thêm field EditState nên bản ghi cũ không ảnh hưởng).
 */
import { useEffect, useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import { FILTERS } from '../../../lib/engine/presets';
import {
  LIVE_PHOTO_DEFAULT_SMOOTH,
  LIVE_PHOTO_JPEG_QUALITY,
  LIVE_PHOTO_MAX_CLIP_SECONDS,
  LIVE_PHOTO_MAX_SIDE,
  applyLiveKeyFrame,
  buildLiveClipName,
  buildLiveKeyframeName,
  clampKeyTime,
  computeClipWindow,
  computeLiveTargetSize,
} from '../../../lib/engine/livePhoto';
import {
  VIDEO_FILTER_FPS,
  VIDEO_FILTER_MAX_FILE_BYTES,
  applyVideoFrame,
  computeProgress,
  pickMimeType,
  validateVideoMeta,
} from '../../../lib/engine/videoFilter';

type Status = 'idle' | 'ready' | 'processing' | 'done' | 'error';

const GROUPS = Array.from(new Set(FILTERS.map((f) => f.group)));

export default function LivePhotoPanel(_props: PanelProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileUrlRef = useRef<string | null>(null);
  const outUrlRef = useRef<string | null>(null);
  const jpegUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const rafRef = useRef<number | null>(null);
  const loopKindRef = useRef<'rvfc' | 'timer' | null>(null);
  const timerRef = useRef<number | null>(null);
  const stopHandledRef = useRef(false);
  const chunksRef = useRef<Blob[]>([]);
  const keyTimeRef = useRef(0);

  const [fileName, setFileName] = useState('');
  const [filterId, setFilterId] = useState('warm');
  const [strength, setStrength] = useState(1);
  const [smooth, setSmooth] = useState(LIVE_PHOTO_DEFAULT_SMOOTH);
  const [keyTime, setKeyTime] = useState(0);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ w: number; h: number; duration: number } | null>(null);
  const [outSize, setOutSize] = useState<{ w: number; h: number } | null>(null);
  const [progress, setProgress] = useState(0);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outName, setOutName] = useState('');
  const [jpegUrl, setJpegUrl] = useState<string | null>(null);
  const [jpegName, setJpegName] = useState('');
  const [mime, setMime] = useState<string | null>(null);
  const [clipWindow, setClipWindow] = useState<{ start: number; end: number } | null>(null);

  const supported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    !!HTMLCanvasElement.prototype.captureStream;

  const stopLoop = () => {
    if (rafRef.current !== null) {
      const v = videoRef.current;
      if (loopKindRef.current === 'rvfc' && v) {
        const cancel = (v as unknown as { cancelVideoFrameCallback?: (h: number) => void }).cancelVideoFrameCallback;
        if (typeof cancel === 'function') cancel.call(v, rafRef.current);
      } else {
        cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = null;
    }
    loopKindRef.current = null;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const cleanup = () => {
    stopLoop();
    const v = videoRef.current;
    if (v) v.pause();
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
  };

  useEffect(
    () => () => {
      cleanup();
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
      if (outUrlRef.current) URL.revokeObjectURL(outUrlRef.current);
      if (jpegUrlRef.current) URL.revokeObjectURL(jpegUrlRef.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /** Vẽ khung hình hiện tại của video nguồn lên canvas + preset + làm mịn. */
  const drawKeyFrame = () => {
    const v = videoRef.current;
    const canvas = canvasRef.current;
    if (!v || !canvas || !outSize) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, outSize.w, outSize.h);
    const img = ctx.getImageData(0, 0, outSize.w, outSize.h);
    applyLiveKeyFrame(img.data, outSize.w, outSize.h, filterId, strength, smooth);
    ctx.putImageData(img, 0, 0);
  };

  /** Vẽ 1 khung trong lúc xuất clip (chỉ preset, không làm mịn — làm mịn
   *  chỉ áp lên key frame tĩnh theo đúng phạm vi F2). */
  const drawClipFrame = () => {
    const v = videoRef.current;
    const canvas = canvasRef.current;
    if (!v || !canvas || !outSize) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, outSize.w, outSize.h);
    const img = ctx.getImageData(0, 0, outSize.w, outSize.h);
    applyVideoFrame(img.data, outSize.w, outSize.h, filterId, strength);
    ctx.putImageData(img, 0, 0);
  };

  // Vẽ lại khung xem trước khi sẵn sàng / đổi preset / độ mạnh / độ mịn.
  useEffect(() => {
    if (status !== 'ready' || !outSize) return;
    const v = videoRef.current;
    if (!v) return;
    if (v.readyState >= 2) {
      drawKeyFrame();
    } else {
      const onData = () => drawKeyFrame();
      v.addEventListener('loadeddata', onData, { once: true });
      return () => v.removeEventListener('loadeddata', onData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, outSize, filterId, strength, smooth]);

  // Kéo thanh trượt thời gian → seek video, vẽ lại khi seek xong.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || status !== 'ready') return;
    const onSeeked = () => drawKeyFrame();
    v.addEventListener('seeked', onSeeked);
    return () => v.removeEventListener('seeked', onSeeked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const onKeyTimeChange = (t: number) => {
    if (!meta) return;
    const clamped = clampKeyTime(t, meta.duration);
    keyTimeRef.current = clamped;
    setKeyTime(clamped);
    setClipWindow(computeClipWindow(clamped, meta.duration));
    const v = videoRef.current;
    if (v && status === 'ready') {
      try {
        v.currentTime = clamped;
      } catch {
        /* seek lỗi: giữ khung cũ, không crash */
      }
    }
  };

  const onPickFile = (file: File | undefined) => {
    if (!file) return;
    cleanup();
    setError(null);
    setOutUrl(null);
    setJpegUrl(null);
    setProgress(0);
    setClipWindow(null);
    if (outUrlRef.current) {
      URL.revokeObjectURL(outUrlRef.current);
      outUrlRef.current = null;
    }
    if (jpegUrlRef.current) {
      URL.revokeObjectURL(jpegUrlRef.current);
      jpegUrlRef.current = null;
    }
    if (!file.type.startsWith('video/')) {
      setStatus('error');
      setError('Hãy chọn file video (.mov/.mp4 — phần chuyển động của Live Photo).');
      return;
    }
    if (file.size > VIDEO_FILTER_MAX_FILE_BYTES) {
      setStatus('error');
      setError('File video quá lớn (tối đa 200MB).');
      return;
    }
    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    const url = URL.createObjectURL(file);
    fileUrlRef.current = url;
    setFileName(file.name);
    const v = videoRef.current;
    if (!v) return;
    v.src = url;
    v.load();
    v.onloadedmetadata = () => {
      const m = {
        durationSec: v.duration,
        width: v.videoWidth,
        height: v.videoHeight,
        sizeBytes: file.size,
      };
      const check = validateVideoMeta(m);
      if (!check.ok) {
        setStatus('error');
        setError(check.reason || 'Video không hợp lệ.');
        return;
      }
      const target = computeLiveTargetSize(v.videoWidth, v.videoHeight);
      if (target.w === 0) {
        setStatus('error');
        setError('Không đọc được kích thước video.');
        return;
      }
      setMeta({ w: v.videoWidth, h: v.videoHeight, duration: v.duration });
      setOutSize(target);
      keyTimeRef.current = 0;
      setKeyTime(0);
      setClipWindow(computeClipWindow(0, v.duration));
      setStatus('ready');
      v.currentTime = 0;
    };
    v.onerror = () => {
      setStatus('error');
      setError('Không đọc được file video này (codec không hỗ trợ hoặc file lỗi).');
    };
  };

  /** Xuất key frame hiện trên canvas thành JPEG. */
  const onExportJpeg = () => {
    const canvas = canvasRef.current;
    if (!canvas || status !== 'ready') return;
    drawKeyFrame();
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.size === 0) {
          setError('Xuất ảnh key frame lỗi — hãy thử lại.');
          return;
        }
        if (jpegUrlRef.current) URL.revokeObjectURL(jpegUrlRef.current);
        const url = URL.createObjectURL(blob);
        jpegUrlRef.current = url;
        setJpegUrl(url);
        setJpegName(buildLiveKeyframeName(fileName));
        setError(null);
      },
      'image/jpeg',
      LIVE_PHOTO_JPEG_QUALITY,
    );
  };

  /** Xuất clip chuyển động quanh key frame (tối đa 3s, không tiếng). */
  const onExportClip = async () => {
    const v = videoRef.current;
    const canvas = canvasRef.current;
    if (!v || !canvas || !outSize || !meta) return;
    if (!supported) {
      setError('Trình duyệt này không hỗ trợ ghi video (cần MediaRecorder + canvas.captureStream).');
      return;
    }
    const win = computeClipWindow(keyTimeRef.current, meta.duration);
    setClipWindow(win);
    const chosen = pickMimeType((m) => {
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

    try {
      v.currentTime = win.start;
      await v.play();
    } catch {
      setStatus('error');
      setError('Không phát được video (trình duyệt chặn tự phát — hãy bấm lại).');
      return;
    }

    const stream = canvas.captureStream(VIDEO_FILTER_FPS);
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType: chosen, videoBitsPerSecond: 5_000_000 });
    } catch {
      v.pause();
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
      setError('Ghi video lỗi giữa chừng — hãy thử lại với video khác.');
    };
    recorder.onstop = () => {
      if (stopHandledRef.current) return;
      stopHandledRef.current = true;
      document.removeEventListener('visibilitychange', onHidden);
      stopLoop();
      v.pause();
      if (abort.signal.aborted) return;
      const blob = new Blob(chunksRef.current, { type: chosen });
      if (blob.size === 0) {
        setStatus('error');
        setError('Clip xuất ra rỗng — hãy thử lại.');
        return;
      }
      if (outUrlRef.current) URL.revokeObjectURL(outUrlRef.current);
      const url = URL.createObjectURL(blob);
      outUrlRef.current = url;
      setOutUrl(url);
      setOutName(buildLiveClipName(fileName, chosen));
      setProgress(100);
      setStatus('done');
    };

    const onHidden = () => {
      if (document.hidden && recorderRef.current && recorderRef.current.state !== 'inactive') {
        abortRef.current?.abort();
        cleanup();
        setProgress(0);
        setStatus('ready');
        setError('Tab bị ẩn nên đã dừng xuất clip — hãy bấm “Xuất clip” lại.');
      }
    };
    document.addEventListener('visibilitychange', onHidden);

    try {
      recorder.start(250);
    } catch {
      document.removeEventListener('visibilitychange', onHidden);
      v.pause();
      setStatus('error');
      setError('Không bắt đầu ghi được (định dạng đã chọn không ghi được trên trình duyệt này).');
      return;
    }

    const stopAt = Math.min(win.end, meta.duration);
    const step = () => {
      if (abort.signal.aborted || v.paused || v.ended) return;
      drawClipFrame();
      setProgress(computeProgress(v.currentTime - win.start, stopAt - win.start));
      if (v.currentTime >= stopAt - 0.02 || v.ended) {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
        return;
      }
      const rVFC = (v as unknown as {
        requestVideoFrameCallback?: (cb: () => void) => number;
      }).requestVideoFrameCallback;
      if (typeof rVFC === 'function') {
        rafRef.current = rVFC.call(v, step);
        loopKindRef.current = 'rvfc';
      }
    };
    const rVFC = (v as unknown as {
      requestVideoFrameCallback?: (cb: () => void) => number;
    }).requestVideoFrameCallback;
    if (typeof rVFC === 'function') {
      rafRef.current = rVFC.call(v, step);
      loopKindRef.current = 'rvfc';
    } else {
      timerRef.current = window.setInterval(step, 1000 / VIDEO_FILTER_FPS);
      loopKindRef.current = 'timer';
    }
    v.onended = () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
    };
  };

  const onCancel = () => {
    abortRef.current?.abort();
    cleanup();
    setProgress(0);
    setStatus(meta ? 'ready' : 'idle');
    const v = videoRef.current;
    if (v && meta) v.currentTime = keyTimeRef.current;
  };

  const preset = FILTERS.find((f) => f.id === filterId) || FILTERS[0];

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-text-dark/60">
        Chỉnh Live — bản gần đúng — không ghi lại định dạng Live Photo gốc của Apple; xuất ảnh tĩnh đã sửa + clip chuyển động.
        Nạp file video (.mov/.mp4 — phần chuyển động của Live Photo), chọn khung hình chính,
        áp filter + làm mịn nhẹ. Video nguồn tối đa 30s. Clip tối đa {LIVE_PHOTO_MAX_CLIP_SECONDS}s, tối đa {LIVE_PHOTO_MAX_SIDE}p,
        không có tiếng.
      </p>

      <label className="block">
        <span className="mb-1 mt-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
          Video nguồn (.mov/.mp4)
        </span>
        <input
          type="file"
          accept="video/*,.mov"
          className="field w-full text-sm"
          onChange={(e) => onPickFile(e.target.files?.[0])}
        />
      </label>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {meta && outSize && (
        <p className="text-xs text-text-dark/70">
          {fileName} — {meta.w}×{meta.h}, {meta.duration.toFixed(1)}s
          {meta.w > LIVE_PHOTO_MAX_SIDE || meta.h > LIVE_PHOTO_MAX_SIDE
            ? ` → xuất ${outSize.w}×${outSize.h} (720p)`
            : ` → xuất ${outSize.w}×${outSize.h}`}
        </p>
      )}

      {/* Video nguồn (ẩn) + canvas xem trước / xuất */}
      <video ref={videoRef} muted playsInline preload="auto" className="hidden" />
      {outSize && (
        <canvas
          ref={canvasRef}
          width={outSize.w}
          height={outSize.h}
          className="max-h-56 w-full rounded-lg border border-black/10 bg-black object-contain"
        />
      )}

      {meta && (
        <>
          <GroupTitle>Khung hình chính</GroupTitle>
          <Slider
            label="Thời gian key frame"
            value={keyTime}
            min={0}
            max={meta.duration}
            step={0.01}
            onChange={onKeyTimeChange}
            format={(v) => `${v.toFixed(2)}s / ${meta.duration.toFixed(1)}s`}
          />
          {clipWindow && (
            <p className="text-xs text-text-dark/70">
              Clip quanh key frame: {clipWindow.start.toFixed(2)}s → {clipWindow.end.toFixed(2)}s
              ({(clipWindow.end - clipWindow.start).toFixed(1)}s, tối đa {LIVE_PHOTO_MAX_CLIP_SECONDS}s)
            </p>
          )}
        </>
      )}

      <GroupTitle>Filter ({FILTERS.length} preset)</GroupTitle>
      <select
        className="field w-full !min-h-[40px] text-sm"
        value={filterId}
        onChange={(e) => setFilterId(e.target.value)}
      >
        {GROUPS.map((g) => (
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
      <p className="text-xs text-text-dark/70">
        Đang chọn: {preset.name} — {preset.group}
      </p>

      <Slider
        label="Độ mạnh filter"
        value={strength}
        onChange={setStrength}
        format={(v) => `${Math.round(v * 100)}%`}
      />
      <Slider
        label="Làm mịn nhẹ (key frame)"
        value={smooth}
        onChange={setSmooth}
        format={(v) => `${Math.round(v * 100)}%`}
      />

      {!supported && (
        <p className="text-xs text-red-600">
          Trình duyệt này không hỗ trợ xuất video (cần MediaRecorder + canvas.captureStream).
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-lg bg-pink-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
          disabled={status !== 'ready'}
          onClick={onExportJpeg}
        >
          Xuất ảnh key frame (JPEG)
        </button>
        <button
          type="button"
          className="flex-1 rounded-lg bg-pink-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
          disabled={status !== 'ready' || !supported}
          onClick={onExportClip}
        >
          {status === 'processing' ? 'Đang xuất…' : 'Xuất clip (≤3s)'}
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

      {status === 'processing' && (
        <div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
            <div className="h-full bg-pink-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1 text-xs text-text-dark/70">Đang xuất clip… {Math.round(progress)}%</p>
        </div>
      )}

      {jpegUrl && (
        <div className="space-y-2">
          <img src={jpegUrl} alt="Key frame đã sửa" className="max-h-56 w-full rounded-lg border border-black/10 object-contain" />
          <a
            href={jpegUrl}
            download={jpegName}
            className="block rounded-lg bg-pink-500 px-3 py-2 text-center text-sm font-semibold text-white"
          >
            Tải ảnh key frame ({jpegName})
          </a>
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
            Tải clip chuyển động ({outName}
            {mime ? `, ${mime.includes('mp4') ? 'MP4' : 'WebM'}` : ''})
          </a>
        </div>
      )}

    </div>
  );
}
