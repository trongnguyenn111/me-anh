import type { PanelProps } from '../registry';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)

type SliderProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => number | string;
};

function Slider({
  label,
  value,
  onChange,
  onStart,
  onEnd,
  min = 0,
  max = 1,
  step = 0.01,
  format = (current) => Math.round(current * 100),
}: SliderProps) {
  // VÒNG 76 (feat): như Slider dùng chung — commit ở lần đổi đầu tiên +
  // kết thúc ở pointerup/cancel/lostpointercapture/blur.
  const undo = useSliderUndo(onStart, onEnd);
  const pct = ((value - min) / (max - min)) * 100;

  return (
    <div className="mb-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-text-dark">{label}</span>
        <span className="text-pink-500">{format(value)}%</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--pct' as string]: `${pct}%` }}
        onPointerDown={undo.onPointerDown}
        onPointerUp={undo.onPointerUp}
        onPointerCancel={undo.onPointerCancel}
        onLostPointerCapture={undo.onLostPointerCapture}
        onBlur={undo.onBlur}
        onChange={(event) => undo.change(() => onChange(Number(event.target.value)))}
      />
    </div>
  );
}

function GroupTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
      {children}
    </div>
  );
}

export default function BeautyPanel({
  state,
  patch,
  begin,
  end,
  onOpenTool,
}: PanelProps) {
  return (
    <>
      <GroupTitle>Làm đẹp da</GroupTitle>

      <Slider
        label="Làm mịn da"
        value={state.beauty.smooth}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ beauty: { ...state.beauty, smooth: v } })}
      />
      <Slider
        label="Làm trắng"
        value={state.beauty.whiten}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ beauty: { ...state.beauty, whiten: v } })}
      />
      <Slider
        label="Đều màu da"
        value={state.beauty.evenTone}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ beauty: { ...state.beauty, evenTone: v } })}
      />
      <Slider
        label="Giữ chi tiết da thật"
        value={state.beauty.detail}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ beauty: { ...state.beauty, detail: v } })}
      />
      <Slider
        label="Xoá quầng thâm mắt"
        value={state.beauty.underEye}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ beauty: { ...state.beauty, underEye: v } })}
      />

      <GroupTitle>Làm đẹp nâng cao (Vòng 5)</GroupTitle>

      <Slider
        label="Hồng ấm Rosy"
        value={state.beauty.rosy}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ beauty: { ...state.beauty, rosy: v } })}
      />
      <Slider
        label="Làm mờ rãnh cười"
        value={state.beauty.nasolabial}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ beauty: { ...state.beauty, nasolabial: v } })}
      />
      <Slider
        label="Xoá nếp nhăn"
        value={state.beauty.wrinkle}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ beauty: { ...state.beauty, wrinkle: v } })}
      />
      <Slider
        label="Trắng răng"
        value={state.beauty.teeth}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ beauty: { ...state.beauty, teeth: v } })}
      />
      <Slider
        label="Sáng mống mắt"
        value={state.beauty.iris}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ beauty: { ...state.beauty, iris: v } })}
      />

      {/* VÒNG 76 (feat3) — tách: Quét mụn tự động / Giữ nốt ruồi / Cỡ cọ
        * chấm mụn KHÔNG còn ở đây nữa — đó là chức năng của tool Xoá mụn
        * (panel heal trong Editor.tsx), panel này chỉ còn slider da.
        * Nút dưới trỏ sang đúng chip Xoá mụn trong dải chip phía trên. */}
      <button
        type="button"
        className="mt-2 w-full rounded-2xl bg-pink-50 py-2.5 text-sm font-semibold text-pink-600"
        onClick={() => onOpenTool?.('heal')}
      >
        Xoá mụn, nốt ruồi → mở tool Xoá mụn
      </button>
    </>
  );
}
