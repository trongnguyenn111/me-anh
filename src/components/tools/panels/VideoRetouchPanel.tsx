/* Panel Retouch video — VÒNG 41 (F6).
 * Retouch video kiểu Meitu Video Retouch / Video Editor (MEITU-COMPARISON-39
 * §5, nguồn W O1/O2): Low-Light Fix, Color Boost, Noise Reduction — bản gần
 * đúng client: tái dùng pipeline từng-khung của videoFilter.ts (V40 F1 —
 * canvas 2D + captureStream + MediaRecorder, cap 720p/30s), chỉ thay toán
 * tử pixel bằng 3 hàm thuần trong src/lib/engine/videoRetouch.ts.
 * KHÔNG phải engine video của Meitu — UI ghi rõ.
 * Giới hạn: tối đa 720p (downscale), tối đa 30s (chặn), tối đa 200MB,
 * video xuất KHÔNG có tiếng (captureStream của canvas không kèm audio).
 * State cục bộ trong panel (không thêm field EditState nên bản ghi cũ
 * không ảnh hưởng).
 */
import { useEffect, useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import {
  VIDEO_FILTER_FPS,
  VIDEO_FILTER_MAX_FILE_BYTES,
  VIDEO_FILTER_MAX_SECONDS,
  VIDEO_FILTER_MAX_SIDE,
  buildOutputName,
  computeProgress,
  computeTargetSize,
  pickMimeType,
  validateVideoMeta,
} from '../../../lib/engine/videoFilter';
import {
  VIDEO_RETOUCH_LABELS,
  applyVideoRetouchFrame,
  type VideoRetouchSettings,
} from '../../../lib/engine/videoRetouch';

type Status = 'idle' | 'ready' | 'processing' | 'done' | 'error';

export default function VideoRetouchPanel(_props: PanelProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileUrlRef = useRef<string | null>(null);
  const outUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const rafRef = useRef<number | null>(null);
  const loopKindRef = useRef<'rvfc' | 'timer' | null>(null);
  const timerRef = useRef<number | null>(null);
  const stopHandledRef = useRef(false);
  const chunksRef = useRef<Blob[]>([]);

  const [fileName, setFileName] = useState('');
  // Mỗi chế độ: nút bật + slider cường độ 0–100 (mặc định tắt).
  const [lowlightOn, setLowlightOn] = useState(false);
  const [lowlight, setLowlight] = useState(0.7);
  const [colorBoostOn, setColorBoostOn] = useState(false);
  const [colorBoost, setColorBoost] = useState(0.6);
  const [denoiseOn, setDenoiseOn] = useState(false);
  const [denoise, setDenoise] = useState(0.7);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ w: number; h: number; duration: number } | null>(null);
  const [outSize, setOutSize] = useState<{ w: number; h: number } | null>(null);
  const [progress, setProgress] = useState(0);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outName, setOutName] = useState('');
  const [mime, setMime] = useState<string | null>(null);

  const supported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    !!HTMLCanvasElement.prototype.captureStream;

  const settings: VideoRetouchSettings = {
    lowlight: lowlightOn ? lowlight : 0,
    colorBoost: colorBoostOn ? colorBoost : 0,
    denoise: denoiseOn ? denoise : 0,
  };
  const anyEnabled = lowlightOn || colorBoostOn || denoiseOn;

  const stopLoop = () => {
    // rVFC handle PHẢI huỷ bằng cancelVideoFrameCallback — cancelAnimationFrame
    // không huỷ được nó (review Kado V40-F1, giữ nguyên ở F6).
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
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /** Vẽ khung hình hiện tại của video nguồn lên canvas + áp retouch. */
  const drawRetouchedFrame = () => {
    const v = videoRef.current;
    const canvas = canvasRef.current;
    if (!v || !canvas || !outSize) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, outSize.w, outSize.h);
    const img = ctx.getImageData(0, 0, outSize.w, outSize.h);
    applyVideoRetouchFrame(img.data, outSize.w, outSize.h, settings);
    ctx.putImageData(img, 0, 0);
  };

  // Vẽ lại khung xem trước khi sẵn sàng / đổi chế độ / đổi cường độ.
  useEffect(() => {
    if (status !== 'ready' || !outSize) return;
    const v = videoRef.current;
    if (!v) return;
    if (v.readyState >= 2) {
      drawRetouchedFrame();
    } else {
      const onData = () => drawRetouchedFrame();
      v.addEventListener('loadeddata', onData, { once: true });
      return () => v.removeEventListener('loadeddata', onData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, outSize, lowlightOn, lowlight, colorBoostOn, colorBoost, denoiseOn, denoise]);

  const onPickFile = (file: File | undefined) => {
    if (!file) return;
    cleanup();
    setError(null);
    setOutUrl(null);
    setProgress(0);
    if (outUrlRef.current) {
      URL.revokeObjectURL(outUrlRef.current);
      outUrlRef.current = null;
    }
    if (!file.type.startsWith('video/')) {
      setStatus('error');
      setError('Hãy chọn file video (MP4/WebM/MOV…).');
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
      const target = computeTargetSize(v.videoWidth, v.videoHeight);
      if (target.w === 0) {
        setStatus('error');
        setError('Không đọc được kích thước video.');
        return;
      }
      setMeta({ w: v.videoWidth, h: v.videoHeight, duration: v.duration });
      setOutSize(target);
      setStatus('ready');
      // Vẽ khung đầu làm xem trước: effect [status, outSize] lo việc này
      // (khi canvas đã mount + video có dữ liệu).
      v.currentTime = 0;
    };
    v.onerror = () => {
      setStatus('error');
      setError('Không đọc được file video này (codec không hỗ trợ hoặc file lỗi).');
    };
  };

  const onExport = async () => {
    const v = videoRef.current;
    const canvas = canvasRef.current;
    if (!v || !canvas || !outSize || !meta) return;
    if (!supported) {
      setError('Trình duyệt này không hỗ trợ ghi video (cần MediaRecorder + canvas.captureStream).');
      return;
    }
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
      v.currentTime = 0;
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
      // Guard: onstop chỉ xử lý 1 lần / recorder (review Kado V40-F1).
      if (stopHandledRef.current) return;
      stopHandledRef.current = true;
      document.removeEventListener('visibilitychange', onHidden);
      stopLoop();
      v.pause();
      if (abort.signal.aborted) return; // đã huỷ: bỏ chunk, không xuất file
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
      setOutName(buildOutputName(fileName, chosen, '-retouch'));
      setProgress(100);
      setStatus('done');
    };

    // Tab ẩn → rVFC bị throttle, export treo: dừng xuất, báo rõ để bấm lại
    // (review Kado V40-F1). Đăng ký trước khi start để onstop gỡ được.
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
      v.pause();
      setStatus('error');
      setError('Không bắt đầu ghi được (định dạng đã chọn không ghi được trên trình duyệt này).');
      return;
    }

    // Vòng lặp khung: rVFC khi có, fallback setInterval 33ms.
    const step = () => {
      if (abort.signal.aborted || v.paused || v.ended) return;
      drawRetouchedFrame();
      setProgress(computeProgress(v.currentTime, meta.duration));
      // Video rất ngắn (≤0.1s) thì chờ tới hết duration, không trừ 0.05s
      // (review Kado V40-F1: duration-0.05 âm → dừng ngay, ra file rỗng).
      const stopAt = meta.duration <= 0.1 ? meta.duration : meta.duration - 0.05;
      if (v.currentTime >= stopAt || v.ended) {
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
    if (v) v.currentTime = 0;
    // Effect [status, outSize] vẽ lại khung đầu khi về 'ready'.
  };

  const modeRow = (
    label: string,
    desc: string,
    on: boolean,
    setOn: (v: boolean) => void,
    value: number,
    setValue: (v: number) => void,
  ) => (
    <div className="rounded-lg border border-black/10 p-2">
      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-text-dark">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => setOn(e.target.checked)}
          className="h-4 w-4 accent-pink-500"
        />
        {label}
      </label>
      <p className="mt-0.5 text-xs text-text-dark/60">{desc}</p>
      {on && (
        <div className="mt-1">
          <Slider
            label="Cường độ"
            value={value}
            onChange={setValue}
            format={(v) => `${Math.round(v * 100)}%`}
          />
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-text-dark/60">
        Retouch video — bản gần đúng: xử lý từng khung hình trên máy, không phải engine video của Meitu.
        Tối đa 720p, tối đa {VIDEO_FILTER_MAX_SECONDS}s. Video xuất ra không có tiếng.
        Máy yếu xuất 720p có thể chậm/giật vì xử lý từng khung hình bằng CPU.
      </p>

      <label className="block">
        <span className="mb-1 mt-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
          Video nguồn
        </span>
        <input
          type="file"
          accept="video/*"
          className="field w-full text-sm"
          onChange={(e) => onPickFile(e.target.files?.[0])}
        />
      </label>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {meta && outSize && (
        <p className="text-xs text-text-dark/70">
          {fileName} — {meta.w}×{meta.h}, {meta.duration.toFixed(1)}s
          {meta.w > VIDEO_FILTER_MAX_SIDE || meta.h > VIDEO_FILTER_MAX_SIDE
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

      <GroupTitle>Retouch video — 3 chế độ</GroupTitle>
      {modeRow(
        VIDEO_RETOUCH_LABELS.lowlight,
        'Nâng vùng tối, giữ vùng sáng — video quay thiếu sáng.',
        lowlightOn,
        setLowlightOn,
        lowlight,
        setLowlight,
      )}
      {modeRow(
        VIDEO_RETOUCH_LABELS.colorboost,
        'Tăng bão hoà (vibrance) — màu nhạt thành rực hơn, vùng xám giữ nguyên.',
        colorBoostOn,
        setColorBoostOn,
        colorBoost,
        setColorBoost,
      )}
      {modeRow(
        VIDEO_RETOUCH_LABELS.denoise,
        'Khử nhiễu nhẹ theo vùng phẳng — giữ biên cạnh. Tốn CPU nhất.',
        denoiseOn,
        setDenoiseOn,
        denoise,
        setDenoise,
      )}

      {!supported && (
        <p className="text-xs text-red-600">
          Trình duyệt này không hỗ trợ xuất video (cần MediaRecorder + canvas.captureStream).
        </p>
      )}

      {!anyEnabled && status === 'ready' && (
        <p className="text-xs text-text-dark/60">Chưa bật chế độ nào — xuất ra sẽ giống video gốc.</p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-lg bg-pink-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
          disabled={status !== 'ready' || !supported}
          onClick={onExport}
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
            Tải video đã retouch ({outName}
            {mime ? `, ${mime.includes('mp4') ? 'MP4' : 'WebM'}` : ''})
          </a>
        </div>
      )}
    </div>
  );
}
