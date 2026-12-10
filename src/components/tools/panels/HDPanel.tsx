import { useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)
import { DIFFUSION_PROMPTS, requestDiffusion } from '../../../lib/api';
import {
  hdOutputSize,
  hdTimeEstimate,
  renderHDEnhanceAsync,
} from '../../../lib/engine/hdenhance';

const factors: Array<1 | 2 | 3> = [1, 2, 3];

/** VÒNG 21 (D20): xem trước HD chạy chunked (renderHDEnhanceAsync) trên đúng
 * canvas preview đang hiển thị — có tiến trình thật, không chặn UI.
 * Ảnh xem trước cap cạnh dài 1600px để không đơ máy yếu (iPhone 11);
 * ảnh xuất vẫn dùng độ phân giải gốc + bản đồng bộ cũ. */
const PREVIEW_MAX_EDGE = 1600;

export default function HDPanel({
  state,
  patch,
  begin,
  end,
  renderer,
  getPreviewCanvas,
}: PanelProps) {
  // VÒNG 76 (feat): undo cho 2 thanh trượt (tăng nét / khử nhiễu).
  const undo = useSliderUndo(begin, end);
  const targetSize = hdOutputSize(
    renderer.baseW,
    renderer.baseH,
    state.hd.factor,
  );

  const timeEstimate = hdTimeEstimate(
    renderer.baseW,
    renderer.baseH,
    state.hd.factor,
  );

  const [preview, setPreview] = useState<{
    url: string;
    w: number;
    h: number;
    ms: number;
  } | null>(null);
  const [progress, setProgress] = useState<{
    percent: number;
    label: string;
  } | null>(null);
  const [running, setRunning] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const reqRef = useRef(0);

  /* VÒNG 36 — mục 22: tăng nét thật qua Pollinations Kontext (server).
   * Ảnh gửi đi cap cạnh dài 512px + JPEG q0.82 để tiết kiệm Pollen. */
  const [hdServerBusy, setHdServerBusy] = useState(false);
  const [hdServerResult, setHdServerResult] = useState<{
    url: string;
    ms: number;
  } | null>(null);
  const [hdServerError, setHdServerError] = useState<string | null>(null);
  const hdServerReqRef = useRef(0);

  const runHdServer = async () => {
    const src = getPreviewCanvas?.() ?? null;
    if (!src || src.width <= 0 || src.height <= 0) {
      setHdServerError('Chưa có ảnh xem trước — mở ảnh trước đã.');
      return;
    }
    const reqId = ++hdServerReqRef.current;
    setHdServerBusy(true);
    setHdServerError(null);
    setHdServerResult(null);
    try {
      let input: HTMLCanvasElement = src;
      const down = Math.min(1, 512 / Math.max(src.width, src.height));
      if (down < 1) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(src.width * down));
        c.height = Math.max(1, Math.round(src.height * down));
        const cctx = c.getContext('2d');
        if (!cctx) throw new Error('Không thể tạo Canvas 2D.');
        cctx.imageSmoothingEnabled = true;
        cctx.imageSmoothingQuality = 'high';
        cctx.drawImage(src, 0, 0, c.width, c.height);
        input = c;
      }
      const dataUrl = input.toDataURL('image/jpeg', 0.82);
      const result = await requestDiffusion(dataUrl, DIFFUSION_PROMPTS.hd);
      if (hdServerReqRef.current !== reqId) return;
      setHdServerResult({ url: result.image, ms: result.ms });
    } catch (err) {
      if (hdServerReqRef.current === reqId) {
        setHdServerError(
          err instanceof Error ? err.message : 'Tăng nét thất bại, thử lại.',
        );
      }
    } finally {
      if (hdServerReqRef.current === reqId) setHdServerBusy(false);
    }
  };

  const downloadHdServerResult = () => {
    if (!hdServerResult) return;
    const a = document.createElement('a');
    a.href = hdServerResult.url;
    a.download = 'me-anh-hd-server.jpg';
    a.click();
  };

  const runPreview = async () => {
    const src = getPreviewCanvas?.() ?? null;
    if (!src || src.width <= 0 || src.height <= 0) {
      setPreviewError('Chưa có ảnh xem trước — mở ảnh trước đã.');
      return;
    }
    const reqId = ++reqRef.current;
    setRunning(true);
    setPreviewError(null);
    setProgress({ percent: 0, label: 'Đang chuẩn bị…' });
    try {
      let input: HTMLCanvasElement = src;
      const down = Math.min(1, PREVIEW_MAX_EDGE / Math.max(src.width, src.height));
      if (down < 1) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(src.width * down));
        c.height = Math.max(1, Math.round(src.height * down));
        const cctx = c.getContext('2d');
        if (!cctx) throw new Error('Không thể tạo Canvas 2D.');
        cctx.imageSmoothingEnabled = true;
        cctx.imageSmoothingQuality = 'high';
        cctx.drawImage(src, 0, 0, c.width, c.height);
        input = c;
      }
      const t0 = performance.now();
      const out = await renderHDEnhanceAsync(
        input,
        {
          scale: state.hd.factor,
          sharpen: Math.round(state.hd.sharpen * 100),
          denoise: Math.round(state.hd.denoise * 100),
        },
        (percent, label) => {
          if (reqRef.current === reqId) setProgress({ percent, label });
        },
      );
      if (reqRef.current !== reqId) return;
      setPreview({
        url: out.toDataURL('image/png'),
        w: out.width,
        h: out.height,
        ms: Math.round(performance.now() - t0),
      });
      setProgress(null);
    } catch {
      if (reqRef.current === reqId) {
        setPreviewError('Xem trước thất bại, thử lại.');
        setProgress(null);
      }
    } finally {
      if (reqRef.current === reqId) setRunning(false);
    }
  };

  return (
    <div>
      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        HD
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {factors.map((factor) => {
          const selected = state.hd.factor === factor;

          return (
            <button
              key={factor}
              type="button"
              className={`rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600 ${
                selected ? 'bg-pink-500 text-white' : ''
              }`}
              onClick={() => {
                // VÒNG 76 (feat): chọn hệ số là 1 thay đổi rời — 1 mục undo.
                begin();
                patch({
                  hd: {
                    ...state.hd,
                    factor,
                  },
                });
                end();
              }}
            >
              {factor === 1 ? '1x (chỉ tăng nét)' : `${factor}x`}
            </button>
          );
        })}
      </div>

      <div className="mb-3 text-[11px] text-text-dark/60">
        Kích thước đích: {targetSize.w}×{targetSize.h}px · Ước tính:{' '}
        {timeEstimate}
      </div>

      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Tăng nét (unsharp): {Math.round(state.hd.sharpen * 100)}
      </label>
      <input
        className="w-full accent-pink-500"
        type="range"
        min={0}
        max={100}
        step={1}
        value={state.hd.sharpen * 100}
        aria-label="Tăng nét (unsharp)"
        onChange={(event) =>
          undo.change(() =>
            patch({
              hd: {
                ...state.hd,
                sharpen: Number(event.target.value) / 100,
              },
            }),
          )
        }
        onPointerDown={undo.onPointerDown}
        onPointerUp={undo.onPointerUp}
        onPointerCancel={undo.onPointerCancel}
        onLostPointerCapture={undo.onLostPointerCapture}
        onBlur={undo.onBlur}
      />

      <label className="mb-1 mt-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Khử nhiễu: {Math.round(state.hd.denoise * 100)}
      </label>
      <input
        className="w-full accent-pink-500"
        type="range"
        min={0}
        max={100}
        step={1}
        value={state.hd.denoise * 100}
        aria-label="Khử nhiễu"
        onChange={(event) =>
          undo.change(() =>
            patch({
              hd: {
                ...state.hd,
                denoise: Number(event.target.value) / 100,
              },
            }),
          )
        }
        onPointerDown={undo.onPointerDown}
        onPointerUp={undo.onPointerUp}
        onPointerCancel={undo.onPointerCancel}
        onLostPointerCapture={undo.onLostPointerCapture}
        onBlur={undo.onBlur}
      />

      <button
        type="button"
        className="mb-2 mt-3 w-full rounded-full bg-pink-500 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
        onClick={runPreview}
        disabled={running}
      >
        {running ? 'Đang xem trước…' : 'Xem trước HD'}
      </button>

      {progress && (
        <div className="mb-2">
          <div className="h-2 w-full overflow-hidden rounded-full bg-pink-100">
            <div
              className="h-full rounded-full bg-pink-500 transition-all"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-text-dark/60">
            {progress.label} {progress.percent}%
          </p>
        </div>
      )}

      {previewError && (
        <p className="mb-2 text-[11px] text-red-600">{previewError}</p>
      )}

      {preview && (
        <figure className="mb-2">
          <img
            src={preview.url}
            alt="Xem trước HD"
            className="w-full rounded-xl"
          />
          <figcaption className="mt-1 text-[11px] text-text-dark/60">
            Xem trước: {preview.w}×{preview.h}px · {preview.ms}ms · Đây chỉ là
            bản xem trước (cap {PREVIEW_MAX_EDGE}px) — ảnh xuất dùng độ phân
            giải gốc.
          </figcaption>
        </figure>
      )}

      <button
        type="button"
        className="mb-2 mt-1 w-full rounded-full bg-pink-500 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
        onClick={runHdServer}
        disabled={hdServerBusy}
      >
        {hdServerBusy ? 'Đang tăng nét bằng AI server…' : 'AI tăng nét (server)'}
      </button>

      {hdServerBusy && (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Đang gửi ảnh lên server AI, chờ một chút…
        </p>
      )}

      {hdServerError && (
        <p className="mb-2 text-[11px] text-red-600">{hdServerError}</p>
      )}

      {hdServerResult && (
        <figure className="mb-2">
          <img
            src={hdServerResult.url}
            alt="Ảnh tăng nét AI server"
            className="w-full rounded-xl"
          />
          <figcaption className="mt-1 text-[11px] text-text-dark/60">
            Ảnh tăng nét thật qua Pollinations ({hdServerResult.ms}ms) — bản
            xem trước cap 512px, tốn Pollen.
          </figcaption>
          <button
            type="button"
            className="mt-2 w-full rounded-full bg-pink-50 px-3 py-2 text-[12px] font-semibold text-pink-600"
            onClick={downloadHdServerResult}
          >
            Tải ảnh xuống
          </button>
        </figure>
      )}

      <p className="mb-3 text-[11px] text-text-dark/60">
        HD KHÔNG phải super-resolution thật — chỉ upscale nội suy + tăng nét +
        khử nhiễu, áp dụng lúc xuất ảnh. Xem trước chạy theo từng phần
        (chunk) nên không chặn giao diện.
      </p>
    </div>
  );
}
