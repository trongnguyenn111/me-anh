import type { PanelProps } from '../registry';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)
import { RELIGHT_PRESETS } from '../../../lib/engine/relight';

export default function RelightPanel({ state, patch, begin, end }: PanelProps) {
  const activePreset = RELIGHT_PRESETS.find(
    (preset) => preset.id === state.relight.preset,
  );

  // VÒNG 76 (feat): undo cho preset (nút rời) + 3 thanh trượt.
  const undo = useSliderUndo(begin, end);
  const updateRelight = (value: Partial<typeof state.relight>) => {
    patch({
      relight: {
        ...state.relight,
        ...value,
      },
    });
  };

  return (
    <div>
      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Ánh sáng
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
            state.relight.preset === 'off'
              ? 'bg-pink-500 text-white'
              : 'bg-pink-50 text-pink-600'
          }`}
          onClick={() => {
            begin();
            patch({
              relight: {
                preset: 'off',
                intensity: state.relight.intensity,
                x: state.relight.x,
                y: state.relight.y,
              },
            });
            end();
          }}
        >
          Tắt
        </button>

        {RELIGHT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              state.relight.preset === preset.id
                ? 'bg-pink-500 text-white'
                : 'bg-pink-50 text-pink-600'
            }`}
            onClick={() => {
              begin();
              patch({
                relight: {
                  preset: preset.id,
                  intensity: state.relight.intensity,
                  x: preset.light[0],
                  y: preset.light[1],
                },
              });
              end();
            }}
          >
            <span className="block">{preset.label}</span>
            <span
              className={
                state.relight.preset === preset.id
                  ? 'block text-[10px] font-normal text-white/80'
                  : 'block text-[10px] font-normal text-pink-500/70'
              }
            >
              {preset.desc}
            </span>
          </button>
        ))}
      </div>

      {state.relight.preset !== 'off' && (
        <>
          {activePreset && (
            <p className="mb-3 mt-2 text-[11px] text-text-dark/60">
              {activePreset.desc}
            </p>
          )}

          <label
            className="mb-1 mt-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70"
            htmlFor="relight-intensity"
          >
            Cường độ
          </label>
          <input
            id="relight-intensity"
            className="w-full accent-pink-500"
            type="range"
            min="0"
            max="100"
            value={state.relight.intensity * 100}
            onPointerDown={undo.onPointerDown}
            onPointerUp={undo.onPointerUp}
            onPointerCancel={undo.onPointerCancel}
            onLostPointerCapture={undo.onLostPointerCapture}
            onBlur={undo.onBlur}
            onChange={(event) =>
              undo.change(() =>
                updateRelight({
                  intensity: Number(event.target.value) / 100,
                }))
            }
          />

          <label
            className="mb-1 mt-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70"
            htmlFor="relight-x"
          >
            Điểm sáng — ngang
          </label>
          <input
            id="relight-x"
            className="w-full accent-pink-500"
            type="range"
            min="0"
            max="100"
            value={state.relight.x * 100}
            onPointerDown={undo.onPointerDown}
            onPointerUp={undo.onPointerUp}
            onPointerCancel={undo.onPointerCancel}
            onLostPointerCapture={undo.onLostPointerCapture}
            onBlur={undo.onBlur}
            onChange={(event) =>
              undo.change(() =>
                updateRelight({
                  x: Number(event.target.value) / 100,
                }))
            }
          />

          <label
            className="mb-1 mt-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70"
            htmlFor="relight-y"
          >
            Điểm sáng — dọc
          </label>
          <input
            id="relight-y"
            className="w-full accent-pink-500"
            type="range"
            min="0"
            max="100"
            value={state.relight.y * 100}
            onPointerDown={undo.onPointerDown}
            onPointerUp={undo.onPointerUp}
            onPointerCancel={undo.onPointerCancel}
            onLostPointerCapture={undo.onLostPointerCapture}
            onBlur={undo.onBlur}
            onChange={(event) =>
              undo.change(() =>
                updateRelight({
                  y: Number(event.target.value) / 100,
                }))
            }
          />

          <p className="mb-3 text-[11px] text-text-dark/60">
            Kéo trực tiếp orb sáng trên ảnh để dời nguồn sáng — hoặc dùng
            thanh trượt bên dưới. Ánh sáng giả lập bằng Canvas 2D (bản
            fallback của ref, không dùng shader WebGL).
          </p>
        </>
      )}
    </div>
  );
}
