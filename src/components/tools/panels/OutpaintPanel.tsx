import type { PanelProps } from '../registry';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)
import {
  OUTPAINT_RATIOS,
  outpaintTargetSize,
} from '../../../lib/engine/outpaint';

export default function OutpaintPanel({
  state,
  patch,
  begin,
  end,
  renderer,
}: PanelProps) {
  const ratio = state.outpaint.ratio;
  // VÒNG 76 (feat): undo cho nút tỉ lệ (auto-commit qua begin/end) + thanh mờ.
  const undo = useSliderUndo(begin, end);
  const target =
    ratio === 'off'
      ? null
      : outpaintTargetSize(renderer.baseW, renderer.baseH, ratio);

  return (
    <div>
      <h3 className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Tỉ lệ mở rộng
      </h3>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={ratio === 'off'}
          className={`rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600 ${
            ratio === 'off' ? 'bg-pink-500 text-white' : ''
          }`}
          onClick={() => {
            begin();
            patch({
              outpaint: {
                ...state.outpaint,
                ratio: 'off',
              },
            });
            end();
          }}
        >
          Tắt
        </button>

        {OUTPAINT_RATIOS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={ratio === id}
            className={`rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600 ${
              ratio === id ? 'bg-pink-500 text-white' : ''
            }`}
            onClick={() => {
              begin();
              patch({
                outpaint: {
                  ...state.outpaint,
                  ratio: id,
                },
              });
              end();
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {ratio !== 'off' && (
        <>
          <p className="mt-2 text-[11px] text-text-dark/60">
            {target
              ? `${target.w}×${target.h}px`
              : 'Ảnh đã đúng tỉ lệ này'}
          </p>

          <label
            htmlFor="outpaint-blur"
            className="mb-1 mt-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70"
          >
            Độ mờ phần mở rộng
          </label>
          <input
            id="outpaint-blur"
            type="range"
            min="0"
            max="100"
            value={state.outpaint.blur * 100}
            className="w-full accent-pink-500"
            onPointerDown={undo.onPointerDown}
            onPointerUp={undo.onPointerUp}
            onPointerCancel={undo.onPointerCancel}
            onLostPointerCapture={undo.onLostPointerCapture}
            onBlur={undo.onBlur}
            onChange={(event) =>
              undo.change(() =>
                patch({
                  outpaint: {
                    ...state.outpaint,
                    blur: Number(event.currentTarget.value) / 100,
                  },
                }),
              )
            }
          />

          <p className="mb-3 text-[11px] text-text-dark/60">
            Outpaint KHÔNG sinh nội dung mới — phần mở rộng là ảnh gốc lật gương + làm mờ.
            Khung, mẫu trang trí và watermark áp lên toàn bộ ảnh đã mở rộng —
            vùng ảnh gốc không bị watermark/khung đè lên.
          </p>
        </>
      )}
    </div>
  );
}
