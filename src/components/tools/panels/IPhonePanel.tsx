import type { PanelProps } from '../registry';
import { IPHONE_STYLES, type IPhoneStyleId } from '../../../lib/engine/iphone';

const sliderClassName = 'w-full accent-pink-500';
const titleClassName =
  'mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70';
const buttonClassName =
  'rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600';

export default function IPhonePanel({
  state,
  patch,
  begin,
  end,
}: PanelProps) {
  const activeStyle =
    state.iphone.style === 'off'
      ? undefined
      : Object.entries(IPHONE_STYLES).find(
          ([id]) => id === state.iphone.style,
        )?.[1];

  const selectStyle = (style: IPhoneStyleId | 'off') => {
    patch({
      iphone: {
        ...state.iphone,
        style,
      },
    });
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`${buttonClassName} ${
            state.iphone.style === 'off'
              ? 'bg-pink-500 text-white'
              : 'text-pink-600'
          }`}
          aria-pressed={state.iphone.style === 'off'}
          onClick={() => selectStyle('off')}
        >
          Tắt
        </button>

        {Object.entries(IPHONE_STYLES).map(([id, style]) => {
          const styleId = id as IPhoneStyleId;
          const isSelected = state.iphone.style === styleId;

          return (
            <button
              key={id}
              type="button"
              className={`${buttonClassName} ${
                isSelected ? 'bg-pink-500 text-white' : 'text-pink-600'
              }`}
              aria-pressed={isSelected}
              onClick={() => selectStyle(styleId)}
            >
              {style.label}
            </button>
          );
        })}
      </div>

      {state.iphone.style !== 'off' && (
        <>
          {activeStyle?.description && (
            <p className="mb-3 mt-2 text-[11px] text-text-dark/60">
              {activeStyle.description}
            </p>
          )}

          <label className={titleClassName} htmlFor="iphone-intensity">
            Cường độ phong cách
          </label>
          <input
            id="iphone-intensity"
            className={sliderClassName}
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(state.iphone.intensity * 100)}
            onChange={(event) =>
              patch({
                iphone: {
                  ...state.iphone,
                  intensity: Number(event.target.value) / 100,
                },
              })
            }
            onPointerDown={begin}
            onPointerUp={end}
          />

          <label className={titleClassName} htmlFor="iphone-flash">
            Đèn flash
          </label>
          <input
            id="iphone-flash"
            className={sliderClassName}
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(state.iphone.flash * 100)}
            onChange={(event) =>
              patch({
                iphone: {
                  ...state.iphone,
                  flash: Number(event.target.value) / 100,
                },
              })
            }
            onPointerDown={begin}
            onPointerUp={end}
          />

          <label className={titleClassName} htmlFor="iphone-portrait">
            Xoá phông chân dung
          </label>
          <input
            id="iphone-portrait"
            className={sliderClassName}
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(state.iphone.portrait * 100)}
            onChange={(event) =>
              patch({
                iphone: {
                  ...state.iphone,
                  portrait: Number(event.target.value) / 100,
                },
              })
            }
            onPointerDown={begin}
            onPointerUp={end}
          />

          <p className="mb-3 text-[11px] text-text-dark/60">
            Phong cách iPhone là bộ lọc màu (LUT) + đèn fill + mờ nền giả lập
            quanh mặt — không phải camera iPhone thật. Xoá phông dùng khuôn mặt
            đã nhận diện; nếu không thấy mặt thì dùng vùng giữa khung.
          </p>
        </>
      )}
    </div>
  );
}
