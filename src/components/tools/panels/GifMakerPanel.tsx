/* Panel Tạo GIF — VÒNG 40 (F3).
 * Ghép 2–10 ảnh thành file GIF (encoder GIF89a thuần TypeScript, xem
 * src/lib/engine/gifEncode.ts). Tạo GIF từ ảnh trên máy (không phải GIF
 * động/AR của Meitu) — panel ghi rõ điều này, không nhận là tính năng
 * Meitu. Khung hình giữ trong state cục bộ của panel (không lưu vào
 * EditState để khỏi phình bản ghi); chỉ cài đặt xuất (size/loop/delay
 * mặc định) lưu trong state.gifMaker.
 */
import { useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import {
  encodeGif,
  fitGifSize,
  GIF_DEFAULT_DELAY_MS,
  GIF_MAX_DELAY_MS,
  GIF_MAX_EXPORT_SIDE,
  GIF_MAX_FRAMES,
  GIF_MIN_DELAY_MS,
  GIF_MIN_FRAMES,
  type GifFrameInput,
} from '../../../lib/engine/gifEncode';

interface PanelFrame {
  id: string;
  src: string; // dataURL
  delayMs: number;
}

interface ExportResult {
  url: string;
  bytes: number;
  w: number;
  h: number;
  count: number;
}

/** Nạp ảnh từ dataURL rồi vẽ vừa khung đích (nền trắng), trả pixel RGBA. */
function rasterizeFrame(src: string, targetW: number, targetH: number): Promise<GifFrameInput> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Không thể tạo Canvas 2D.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        const scale = Math.min(targetW / img.naturalWidth, targetH / img.naturalHeight);
        const dw = Math.max(1, Math.round(img.naturalWidth * scale));
        const dh = Math.max(1, Math.round(img.naturalHeight * scale));
        ctx.drawImage(img, Math.round((targetW - dw) / 2), Math.round((targetH - dh) / 2), dw, dh);
        const imgData = ctx.getImageData(0, 0, targetW, targetH);
        resolve({ data: imgData.data, width: targetW, height: targetH, delayMs: 0 });
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => reject(new Error('Không đọc được ảnh.'));
    img.src = src;
  });
}

function loadImageSize(src: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error('Không đọc được ảnh.'));
    img.src = src;
  });
}

export default function GifMakerPanel({ state, patch, begin, end, getPreviewCanvas }: PanelProps) {
  const gm = state.gifMaker;
  const fileRef = useRef<HTMLInputElement>(null);
  const idRef = useRef(0);
  const [frames, setFrames] = useState<PanelFrame[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<ExportResult | null>(null);

  const updateSettings = (value: Partial<typeof gm>) => {
    patch({ gifMaker: { ...gm, ...value } });
  };

  const addFrame = (src: string) => {
    if (frames.length >= GIF_MAX_FRAMES) {
      setError(`Tối đa ${GIF_MAX_FRAMES} khung hình — xoá bớt một khung rồi thêm.`);
      return;
    }
    idRef.current += 1;
    setFrames((prev) => [...prev, { id: `gif-${Date.now()}-${idRef.current}`, src, delayMs: gm.defaultDelayMs }]);
    setError(null);
    setResult(null);
  };

  const addCurrentImage = () => {
    const src = getPreviewCanvas?.() ?? null;
    if (!src || src.width <= 0 || src.height <= 0) {
      setError('Chưa có ảnh hiện tại — mở ảnh trước đã.');
      return;
    }
    addFrame(src.toDataURL('image/png'));
  };

  const onPickFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = GIF_MAX_FRAMES - frames.length;
    if (remaining <= 0) {
      setError(`Tối đa ${GIF_MAX_FRAMES} khung hình — xoá bớt một khung rồi thêm.`);
      return;
    }
    const picked = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      setError(`Chỉ thêm được ${remaining} ảnh nữa (tối đa ${GIF_MAX_FRAMES} khung).`);
    }
    for (const file of picked) {
      const reader = new FileReader();
      reader.onload = () => {
        const url = String(reader.result || '');
        if (!url.startsWith('data:image/')) {
          setError('Không đọc được ảnh — hãy chọn file ảnh (JPG/PNG/WebP).');
          return;
        }
        addFrame(url);
      };
      reader.onerror = () => setError('Không đọc được file ảnh.');
      reader.readAsDataURL(file);
    }
  };

  const moveFrame = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= frames.length) return;
    setFrames((prev) => {
      const next = prev.slice();
      const tmp = next[index]!;
      next[index] = next[target]!;
      next[target] = tmp;
      return next;
    });
    setResult(null);
  };

  const removeFrame = (index: number) => {
    setFrames((prev) => prev.filter((_, i) => i !== index));
    setResult(null);
  };

  const setDelay = (index: number, value: number) => {
    const delayMs = Math.min(GIF_MAX_DELAY_MS, Math.max(GIF_MIN_DELAY_MS, Math.round(value) || GIF_DEFAULT_DELAY_MS));
    setFrames((prev) => prev.map((f, i) => (i === index ? { ...f, delayMs } : f)));
    setResult(null);
  };

  const exportGif = async () => {
    if (frames.length < GIF_MIN_FRAMES) {
      setError(`Cần ít nhất ${GIF_MIN_FRAMES} khung hình mới xuất được GIF.`);
      return;
    }
    setExporting(true);
    setError(null);
    try {
      // Cỡ khung đích thống nhất theo khung đầu (fit cạnh dài về gm.size).
      const first = await loadImageSize(frames[0]!.src);
      const target = fitGifSize(first.w, first.h, gm.size);
      const inputs: GifFrameInput[] = [];
      for (const f of frames) {
        const raster = await rasterizeFrame(f.src, target.width, target.height);
        inputs.push({ ...raster, delayMs: f.delayMs });
      }
      const bytes = encodeGif(inputs, { loop: gm.loop });
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/gif' });
      if (result) URL.revokeObjectURL(result.url);
      const url = URL.createObjectURL(blob);
      setResult({ url, bytes: bytes.length, w: target.width, h: target.height, count: frames.length });
      const a = document.createElement('a');
      a.href = url;
      a.download = 'me-anh.gif';
      a.click();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xuất GIF thất bại.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <GroupTitle>Khung hình ({frames.length}/{GIF_MAX_FRAMES})</GroupTitle>

      {frames.length === 0 ? (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Chưa có khung hình — thêm ảnh hiện tại đang sửa hoặc chọn ảnh từ
          máy (tối thiểu {GIF_MIN_FRAMES}, tối đa {GIF_MAX_FRAMES} ảnh).
        </p>
      ) : (
        <div className="mb-2 flex flex-col gap-1.5">
          {frames.map((f, i) => (
            <div key={f.id} className="flex items-center gap-2 rounded-lg border border-black/10 p-1.5">
              <img
                src={f.src}
                alt={`Khung ${i + 1}`}
                className="h-12 w-12 shrink-0 rounded object-cover"
              />
              <span className="w-14 shrink-0 text-[11px] font-semibold text-text-dark">
                Khung {i + 1}
              </span>
              <label className="flex min-w-0 flex-1 items-center gap-1 text-[11px] text-text-dark/70">
                <input
                  type="number"
                  min={GIF_MIN_DELAY_MS}
                  max={GIF_MAX_DELAY_MS}
                  step={10}
                  value={f.delayMs}
                  onChange={(e) => setDelay(i, Number(e.target.value))}
                  className="w-16 rounded border border-black/15 px-1 py-0.5 text-[11px] text-text-dark"
                  aria-label={`Delay khung ${i + 1} (ms)`}
                />
                ms
              </label>
              <div className="flex shrink-0 gap-0.5">
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() => moveFrame(i, -1)}
                  className="rounded px-1.5 py-1 text-[12px] font-bold text-pink-600 disabled:opacity-30"
                  aria-label={`Đưa khung ${i + 1} lên trước`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={i === frames.length - 1}
                  onClick={() => moveFrame(i, 1)}
                  className="rounded px-1.5 py-1 text-[12px] font-bold text-pink-600 disabled:opacity-30"
                  aria-label={`Đưa khung ${i + 1} xuống sau`}
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => removeFrame(i)}
                  className="rounded px-1.5 py-1 text-[12px] font-bold text-red-600"
                  aria-label={`Xoá khung ${i + 1}`}
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white"
          onClick={addCurrentImage}
        >
          + Ảnh hiện tại
        </button>
        <button
          type="button"
          className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
          onClick={() => fileRef.current?.click()}
        >
          + Ảnh từ máy
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          onPickFiles(event.target.files);
          event.target.value = '';
        }}
      />

      {error && <p className="mb-3 mt-2 text-[11px] text-red-600">{error}</p>}

      <GroupTitle>Cài đặt xuất</GroupTitle>
      <Slider
        label="Cỡ xuất (cạnh dài)"
        value={gm.size}
        min={128}
        max={GIF_MAX_EXPORT_SIDE}
        step={16}
        onStart={begin}
        onEnd={end}
        onChange={(v) => updateSettings({ size: Math.round(v) })}
        format={(v) => `${Math.round(v)}px`}
      />
      <Slider
        label="Delay mặc định khung mới"
        value={gm.defaultDelayMs}
        min={50}
        max={1000}
        step={50}
        onStart={begin}
        onEnd={end}
        onChange={(v) => updateSettings({ defaultDelayMs: Math.round(v) })}
        format={(v) => `${Math.round(v)}ms`}
      />
      <button
        type="button"
        className={`mb-2 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
          gm.loop ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
        }`}
        onClick={() => {
          // VÒNG 76 (feat): bật/tắt lặp là 1 thay đổi rời — 1 mục undo.
          begin();
          updateSettings({ loop: !gm.loop });
          end();
        }}
      >
        {gm.loop ? 'Lặp vô hạn: Bật' : 'Lặp vô hạn: Tắt (chạy 1 lần)'}
      </button>

      <button
        type="button"
        disabled={exporting || frames.length < GIF_MIN_FRAMES}
        className="mt-1 w-full rounded-full bg-pink-500 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
        onClick={() => void exportGif()}
      >
        {exporting ? 'Đang xuất…' : `Xuất GIF (${frames.length} khung)`}
      </button>

      {result && (
        <div className="mt-3">
          <p className="mb-2 text-[11px] text-text-dark/60">
            Đã xuất GIF: {result.count} khung, {result.w}×{result.h}px,{' '}
            {(result.bytes / 1024).toFixed(1)} KB — file me-anh.gif đã tải về.
          </p>
          <img
            src={result.url}
            alt="GIF vừa xuất (xem trước)"
            className="max-h-40 w-auto rounded-lg border border-black/10 object-contain"
          />
          <div className="mt-2">
            <a
              href={result.url}
              download="me-anh.gif"
              className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
            >
              Tải lại file GIF
            </a>
          </div>
        </div>
      )}

      <p className="mb-3 mt-3 text-[11px] text-text-dark/60">
        Tạo GIF từ ảnh trên máy (không phải GIF động/AR của Meitu). Ảnh chỉ
        xử lý trên thiết bị của bạn, không tải lên máy chủ. GIF không có
        trong suốt; ảnh nhiều màu sẽ bị lượng tử hoá về 256 màu/khung.
      </p>
    </div>
  );
}
