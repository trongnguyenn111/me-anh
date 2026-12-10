/* Panel Đèn Flash — VÒNG 41 (F3).
 * Hiệu ứng flash bằng relight (xem src/lib/engine/flash.ts): nâng phơi
 * sáng + tông lạnh + nâng vùng tối + bloom nhẹ vùng sáng + khử vignette.
 * KHÔNG phải đèn flash phần cứng nên UI ghi rõ "bản gần đúng — hiệu ứng
 * flash bằng relight, không phải đèn flash phần cứng".
 * Có landmarks thì engine ưu tiên vùng mặt (mạnh hơn nền), không thì áp
 * toàn ảnh — panel ghi rõ đang ở chế độ nào.
 */
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';

export default function FlashPanel({ state, patch, begin, end, landmarks }: PanelProps) {
  const fl = state.flash;

  const update = (value: Partial<typeof fl>) => {
    patch({ flash: { ...fl, ...value } });
  };

  return (
    <div>
      <GroupTitle>Đèn Flash</GroupTitle>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
            fl.on ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
          }`}
          onClick={() => {
            // VÒNG 76 (feat): bật/tắt flash là 1 thay đổi rời — 1 mục undo.
            begin();
            update({ on: !fl.on });
            end();
          }}
        >
          {fl.on ? 'Đang bật' : 'Đã tắt'}
        </button>
      </div>

      {fl.on && (
        <>
          <Slider
            label="Cường độ"
            value={fl.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(v) => update({ intensity: v })}
            format={(v) => `${Math.round(v * 100)}%`}
          />
          <Slider
            label="Tông lạnh"
            value={fl.cool}
            onStart={begin}
            onEnd={end}
            onChange={(v) => update({ cool: v })}
            format={(v) => `${Math.round(v * 100)}%`}
          />
          <p className="mb-3 text-[11px] text-text-dark/60">
            {landmarks
              ? 'Đang ưu tiên vùng mặt: đã nhận diện khuôn mặt, flash mạnh hơn ở vùng mặt.'
              : 'Áp toàn ảnh: chưa nhận diện khuôn mặt — mở tool khi có mặt trong ảnh để ưu tiên vùng mặt.'}
          </p>
          <p className="mb-3 text-[11px] text-text-dark/60">
            Đèn Flash — bản gần đúng — hiệu ứng flash bằng relight, không phải đèn flash phần cứng.
            Kéo cường độ quá cao có thể cháy vùng sáng.
          </p>
        </>
      )}
    </div>
  );
}
