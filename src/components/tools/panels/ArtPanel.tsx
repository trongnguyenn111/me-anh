import { ART_STYLE_DEFS } from '../../../lib/engine/art';
import type { EditState } from '../../../lib/engine/types';
import type { PanelProps } from '../registry';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)

export default function ArtPanel({ state, patch, begin, end }: PanelProps) {
  // VÒNG 76 (feat): undo cho thanh cường độ.
  const undo = useSliderUndo(begin, end);
  const selectedStyle = ART_STYLE_DEFS.find(
    (definition) => definition.id === state.art.style,
  );

  const selectStyle = (style: EditState['art']['style']) => {
    // VÒNG 76 (feat): chọn style là 1 thay đổi rời — để lại 1 mục undo.
    begin();
    patch({
      art: {
        style,
        intensity: state.art.intensity,
      },
    });
    end();
  };

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={`rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600 ${
            state.art.style === 'off' ? 'bg-pink-500 text-white' : ''
          }`}
          onClick={() => selectStyle('off')}
        >
          Tắt
        </button>

        {ART_STYLE_DEFS.map((definition) => (
          <button
            key={definition.id}
            type="button"
            className={`rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600 ${
              state.art.style === definition.id ? 'bg-pink-500 text-white' : ''
            }`}
            onClick={() => selectStyle(definition.id)}
          >
            <span className="block">{definition.label}</span>
            <span className="block text-[10px] font-normal opacity-75">
              {definition.desc}
            </span>
          </button>
        ))}
      </div>

      {state.art.style !== 'off' && selectedStyle ? (
        <>
          <p className="mb-2 text-[11px] text-text-dark/60">
            {selectedStyle.desc}
          </p>

          <label
            className="mb-1 mt-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70"
            htmlFor="art-intensity"
          >
            Cường độ
          </label>

          <input
            id="art-intensity"
            className="w-full accent-pink-500"
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(state.art.intensity * 100)}
            onPointerDown={undo.onPointerDown}
            onPointerUp={undo.onPointerUp}
            onPointerCancel={undo.onPointerCancel}
            onLostPointerCapture={undo.onLostPointerCapture}
            onBlur={undo.onBlur}
            onChange={(event) =>
              undo.change(() =>
                patch({
                  art: {
                    style: state.art.style,
                    intensity: Number(event.target.value) / 100,
                  },
                }),
              )
            }
          />
        </>
      ) : null}

      <p className="mb-3 text-[11px] text-text-dark/60">
        Chạy bằng shader WebGL2 gốc của ref khi trình duyệt hỗ trợ; nếu
        không, dùng xấp xỉ Canvas 2D (không giống hệt ref).
      </p>
    </div>
  );
}
