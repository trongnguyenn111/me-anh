/* Vòng 12 — Panel Watermark chữ chìm (chỉ THÊM watermark, không xoá).
 * Bản nháp: gpt-6.2-astra qua FreeLLMAPI (crew run 20261207-190215), đã rà soát.
 */
import type { PanelProps } from '../registry';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)
import { WATERMARK_POSITIONS } from '../../../lib/engine/watermark';

export default function WatermarkPanel({ state, patch, begin, end }: PanelProps) {
  const watermark = state.watermark;
  // VÒNG 76 (feat): undo cho ô chữ (1 phiên gõ), thanh độ mờ, nút/chọn vị trí.
  const undo = useSliderUndo(begin, end);

  return (
    <div>
      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Watermark chữ chìm
      </div>

      <div className="mb-3 text-[11px] text-text-dark/60">
        Chỉ THÊM watermark vào ảnh — tính năng này không xoá watermark của ảnh gốc.
      </div>

      <label className="flex items-center gap-2 text-sm text-text-dark">
        <input
          type="checkbox"
          checked={watermark.on}
          onChange={(e) => {
            begin();
            patch({
              watermark: {
                ...watermark,
                on: e.target.checked,
              },
            });
            end();
          }}
        />
        <span>Hiện watermark</span>
      </label>

      {watermark.on && (
        <div className="mt-3 space-y-3">
          <input
            className="field"
            value={watermark.text}
            placeholder="VD: Mê Ảnh"
            // VÒNG 76 (feat): 1 phiên gõ = 1 mục undo (thay vì 1 mục/ký tự).
            onFocus={begin}
            onBlur={end}
            onChange={(e) =>
              patch({
                watermark: {
                  ...watermark,
                  text: e.target.value,
                },
              })
            }
          />

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-text-dark/70">
              <span>Độ mờ</span>
              <span>{Math.round(watermark.opacity * 100)}%</span>
            </div>

            <input
              className="w-full accent-pink-500"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={watermark.opacity}
              onPointerDown={undo.onPointerDown}
              onPointerUp={undo.onPointerUp}
              onPointerCancel={undo.onPointerCancel}
              onLostPointerCapture={undo.onLostPointerCapture}
              onBlur={undo.onBlur}
              onChange={(e) =>
                undo.change(() =>
                  patch({
                    watermark: {
                      ...watermark,
                      opacity: Number(e.target.value),
                    },
                  }),
                )
              }
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {WATERMARK_POSITIONS.map((position) => {
              const selected = watermark.position === position.id;

              return (
                <button
                  key={position.id}
                  type="button"
                  className={`rounded-xl border px-2 py-2 text-[11px] font-semibold ${
                    selected
                      ? 'border-pink-400 bg-pink-50 text-pink-600'
                      : 'border-pink-100 bg-white'
                  }`}
                  onClick={() => {
                    begin();
                    patch({
                      watermark: {
                        ...watermark,
                        position: position.id as typeof watermark.position,
                      },
                    });
                    end();
                  }}
                >
                  {position.label}
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-2 text-sm text-text-dark">
            <input
              type="checkbox"
              checked={watermark.repeat}
              onChange={(e) => {
                begin();
                patch({
                  watermark: {
                    ...watermark,
                    repeat: e.target.checked,
                  },
                });
                end();
              }}
            />
            <span>Lặp lại chéo toàn ảnh</span>
          </label>
        </div>
      )}
    </div>
  );
}
