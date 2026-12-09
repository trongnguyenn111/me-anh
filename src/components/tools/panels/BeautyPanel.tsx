import type { PanelProps } from '../registry';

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
        onPointerDown={onStart}
        onPointerUp={onEnd}
        onChange={(event) => onChange(Number(event.target.value))}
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
  brush,
  setBrush,
  faceState,
  onAutoHeal,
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

      <button
        type="button"
        className="mt-2 w-full rounded-2xl bg-pink-500 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        disabled={!onAutoHeal || faceState !== 'ok'}
        onClick={() => onAutoHeal?.()}
      >
        Quét mụn tự động
      </button>

      {/* VÒNG 40 (F7) — Mole retaining (Meitu W O5): giữ nốt ruồi khi quét mụn.
        * Phân biệt nốt ruồi/mụn bằng heuristic (đốm tối trung tính, tròn/đặc),
        * KHÔNG phải AI nhận diện — nốt ruồi nâu đỏ hoặc mụn thâm có thể bị
        * nhầm; chạm đánh dấu thủ công trong tool Xoá mụn để sửa ca biên. */}
      <label className="mt-2 flex items-center justify-between rounded-2xl bg-pink-50 px-3 py-2 text-sm font-medium">
        <span>Giữ nốt ruồi</span>
        <input
          type="checkbox"
          checked={state.beauty.protectMoles !== false}
          onChange={(e) => patch({ beauty: { ...state.beauty, protectMoles: e.target.checked } })}
          className="h-5 w-9 appearance-none rounded-full bg-pink-200 transition checked:bg-pink-500"
        />
      </label>
      <div className="text-xs">
        {state.beauty.protectMoles !== false
          ? 'Đang bật: quét mụn tự động bỏ qua nốt ruồi (tự phát hiện bằng heuristic + nốt bạn đánh dấu). Tắt đi thì nốt ruồi cũng bị xoá như mụn.'
          : 'Đang tắt: nốt ruồi sẽ bị xoá như mụn khi quét/xoá.'}
        {(state.moles ?? []).length > 0 &&
          ` Đã đánh dấu ${(state.moles ?? []).length} nốt ruồi — mở tool Xoá mụn để chạm thêm/bỏ đánh dấu.`}
      </div>

      <div className="text-xs">
        {faceState === 'ok'
          ? 'Tìm nốt mụn/quầng thâm trên toàn mặt rồi chấm xoá tự động — chạm vào nốt đã chấm để xoá nếu chấm nhầm.'
          : 'Cần phân tích được khuôn mặt trước (mở tool Làm đẹp khi ảnh có mặt rõ).'}
      </div>

      <Slider
        label="Cỡ cọ chấm mụn"
        value={brush}
        min={0.01}
        max={0.12}
        step={0.005}
        format={(value) => Math.round(value * 100)}
        onChange={setBrush}
      />
    </>
  );
}
