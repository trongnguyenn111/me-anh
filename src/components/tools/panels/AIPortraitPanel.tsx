import { useRef, useState } from 'react';
import { AI_PORTRAIT_STYLES, aiPortraitMakeupPatch } from '../../../lib/engine/aiportrait';
import { DIFFUSION_PROMPTS, requestDiffusion } from '../../../lib/api';
import type { PanelProps } from '../registry';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)

const SERVER_MAX_EDGE = 512;

export default function AIPortraitPanel({ state, patch, begin, end, getPreviewCanvas }: PanelProps) {
  // VÒNG 76 (feat): undo cho thanh cường độ (commit lần đổi đầu + kết thúc ở up/cancel/blur).
  const undo = useSliderUndo(begin, end);
  const selectedStyle = AI_PORTRAIT_STYLES.find(
    (style) => style.id === state.aiportrait.style,
  );

  const selectStyle = (styleId: 'off' | 'ngoc' | 'codien' | 'studio') => {
    // VÒNG 76 (feat): chọn style là 1 thay đổi rời — để lại 1 mục undo.
    begin();
    if (styleId === 'off') {
      patch({
        aiportrait: {
          style: 'off',
          intensity: state.aiportrait.intensity,
        },
      });
      end();
      return;
    }

    const style = AI_PORTRAIT_STYLES.find((s) => s.id === styleId);
    if (!style) {
      end();
      return;
    }
    patch({
      aiportrait: {
        style: styleId,
        intensity: state.aiportrait.intensity,
      },
      makeup: {
        ...state.makeup,
        ...aiPortraitMakeupPatch(style),
      },
    });
    end();
  };

  /* VÒNG 36 — mục 22: sinh ảnh mới thật qua Pollinations Kontext (server).
   * Ảnh gửi đi cap cạnh dài 512px + JPEG q0.82 để tiết kiệm Pollen. */
  const [serverBusy, setServerBusy] = useState(false);
  const [serverResult, setServerResult] = useState<{
    url: string;
    ms: number;
  } | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const serverReqRef = useRef(0);

  const runServerAI = async () => {
    const styleId = state.aiportrait.style;
    if (styleId === 'off') return;
    const src = getPreviewCanvas?.() ?? null;
    if (!src || src.width <= 0 || src.height <= 0) {
      setServerError('Chưa có ảnh xem trước — mở ảnh trước đã.');
      return;
    }
    const reqId = ++serverReqRef.current;
    setServerBusy(true);
    setServerError(null);
    setServerResult(null);
    try {
      let input: HTMLCanvasElement = src;
      const down = Math.min(
        1,
        SERVER_MAX_EDGE / Math.max(src.width, src.height),
      );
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
      const result = await requestDiffusion(
        dataUrl,
        DIFFUSION_PROMPTS[styleId],
      );
      if (serverReqRef.current !== reqId) return;
      setServerResult({ url: result.image, ms: result.ms });
    } catch (err) {
      if (serverReqRef.current === reqId) {
        setServerError(
          err instanceof Error ? err.message : 'Tạo ảnh thất bại, thử lại.',
        );
      }
    } finally {
      if (serverReqRef.current === reqId) setServerBusy(false);
    }
  };

  const downloadServerResult = () => {
    if (!serverResult) return;
    const a = document.createElement('a');
    a.href = serverResult.url;
    a.download = `me-anh-ai-${state.aiportrait.style}.jpg`;
    a.click();
  };

  return (
    <section>
      <h3 className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Phong cách chân dung
      </h3>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600 ${
            state.aiportrait.style === 'off'
              ? 'bg-pink-500 text-white'
              : ''
          }`}
          onClick={() => selectStyle('off')}
        >
          Tắt
        </button>

        {AI_PORTRAIT_STYLES.map((style) => {
          const isSelected = state.aiportrait.style === style.id;

          return (
            <button
              key={style.id}
              type="button"
              className={`rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600 ${
                isSelected ? 'bg-pink-500 text-white' : ''
              }`}
              onClick={() => selectStyle(style.id)}
            >
              <span className="block">{style.label}</span>
              <span
                className={`block text-[10px] font-normal ${
                  isSelected ? 'text-white/80' : 'text-text-dark/50'
                }`}
              >
                {style.sub}
              </span>
            </button>
          );
        })}
      </div>

      {state.aiportrait.style !== 'off' && selectedStyle && (
        <>
          <p className="mb-3 text-[11px] text-text-dark/60">
            {selectedStyle.makeupNote}
          </p>

          <label
            className="mb-1 mt-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70"
            htmlFor="ai-portrait-intensity"
          >
            Cường độ
          </label>

          <input
            id="ai-portrait-intensity"
            className="w-full accent-pink-500"
            type="range"
            min="0"
            max="100"
            step="1"
            value={Math.round(state.aiportrait.intensity * 100)}
            onPointerDown={undo.onPointerDown}
            onPointerUp={undo.onPointerUp}
            onPointerCancel={undo.onPointerCancel}
            onLostPointerCapture={undo.onLostPointerCapture}
            onBlur={undo.onBlur}
            onChange={(event) =>
              undo.change(() =>
                patch({
                  aiportrait: {
                    style: state.aiportrait.style,
                    intensity: Number(event.target.value) / 100,
                  },
                }),
              )
            }
          />

          <h3 className="mb-1 mt-3 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            AI server (Pollinations Kontext)
          </h3>

          <button
            type="button"
            className="mb-2 w-full rounded-full bg-pink-500 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
            onClick={runServerAI}
            disabled={serverBusy}
          >
            {serverBusy ? 'Đang tạo bằng AI server…' : 'Tạo bằng AI server'}
          </button>

          {serverBusy && (
            <p className="mb-2 text-[11px] text-text-dark/60">
              Đang gửi ảnh lên server AI, chờ một chút…
            </p>
          )}

          {serverError && (
            <p className="mb-2 text-[11px] text-red-600">{serverError}</p>
          )}

          {serverResult && (
            <figure className="mb-2">
              <img
                src={serverResult.url}
                alt="Ảnh AI server"
                className="w-full rounded-xl"
              />
              <figcaption className="mt-1 text-[11px] text-text-dark/60">
                Ảnh AI thật ({serverResult.ms}ms) — bản xem trước cap 512px.
              </figcaption>
              <button
                type="button"
                className="mt-2 w-full rounded-full bg-pink-50 px-3 py-2 text-[12px] font-semibold text-pink-600"
                onClick={downloadServerResult}
              >
                Tải ảnh xuống
              </button>
            </figure>
          )}
        </>
      )}

      <p className="mb-3 text-[11px] text-text-dark/60">
        Chân dung AI giả lập: grade màu + trang điểm + ánh sáng/vignette.
        Nút &lsquo;Tạo bằng AI server&rsquo; sinh ảnh mới thật qua Pollinations
        (tốn Pollen, cần mạng).
      </p>
    </section>
  );
}
