/* Panel Khử sương — VÒNG 40 (F6).
 * Khử sương bằng dark-channel prior chạy trên máy (xem
 * src/lib/engine/defog.ts). KHÔNG phải AI của Meitu nên UI ghi rõ
 * "Khử sương — bản gần đúng: thuật toán dark-channel trên máy, không
 * phải AI của Meitu".
 */
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';

export default function DefogPanel({ state, patch, begin, end }: PanelProps) {
  const df = state.defog;

  const update = (value: Partial<typeof df>) => {
    patch({ defog: { ...df, ...value } });
  };

  return (
    <div>
      <GroupTitle>Khử sương</GroupTitle>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
            df.on ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
          }`}
          onClick={() => {
            // VÒNG 76 (feat): bật/tắt khử sương là 1 thay đổi rời — 1 mục undo.
            begin();
            update({ on: !df.on });
            end();
          }}
        >
          {df.on ? 'Đang bật' : 'Đã tắt'}
        </button>
      </div>

      {df.on && (
        <>
          <Slider
            label="Độ mạnh"
            value={df.strength}
            onStart={begin}
            onEnd={end}
            onChange={(v) => update({ strength: v })}
            format={(v) => `${Math.round(v * 100)}%`}
          />
          <p className="mb-3 text-[11px] text-text-dark/60">
            Khử sương — bản gần đúng: thuật toán dark-channel trên máy,
            không phải AI của Meitu. Kéo mạnh quá có thể làm ảnh tối hoặc
            ám màu ở vùng trời.
          </p>
        </>
      )}
    </div>
  );
}
