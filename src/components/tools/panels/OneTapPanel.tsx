/* Panel Tẩy 1 chạm — VÒNG 42 (F4) + mở rộng xoá vật VÒNG 43 (F6).
 * Meitu "Eraser for One-Tap Beauty" (W O1/O2, What's New v12.23.5):
 * chạm vào 1 nốt trên ảnh thì chỉ nốt đó biến mất — KHÔNG quét tự động
 * hết mụn như tool Xoá mụn (V5). Mỗi điểm tẩy lấp bằng inpaint 2 giai
 * đoạn từ da xung quanh (inpaint.ts), KHÔNG phải AI. Nốt ruồi đang giữ
 * (Giữ nốt ruồi V40/V41) không bị tẩy bằng 1 chạm — chạm vào thì Editor
 * chỉ hiện toast, không đổi pixel.
 *
 * VÒNG 43 (F6) — chế độ Xoá vật: chạm 1 điểm trên vật thì inpaint lấp
 * vùng tròn quanh điểm đó (bán kính 24–96px, mặc định 48px ở thang
 * stage 320). Cùng inpaint 2 giai đoạn, cùng tôn trọng Giữ nốt ruồi,
 * cùng chạm lại để khôi phục. Đây là bản gần đúng chạy trên máy
 * (client), KHÔNG phải AI xoá vật của Meitu: vật lớn hoặc nền phức tạp
 * (vân, chữ, mặt người) lấp không hoàn hảo.
 */
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import { removeOneTapSpot, removeOneTapObject } from '../../../lib/engine/onetap';

export default function OneTapPanel({ state, patch, begin, end, brush, setBrush, eraseProgress }: PanelProps) {
  const spots = state.oneTap ?? [];
  const objects = state.oneTapObjects ?? [];
  const mode = state.oneTapMode ?? 'spot';
  // Bán kính vật hiển thị theo px ở thang stage 320 (r tương đối × 320).
  const objectRadiusPx = Math.round((state.oneTapObjectRadius ?? 0.15) * 320);
  const moles = state.moles ?? [];

  const removeAt = (index: number) => {
    if (index < 0 || index >= spots.length) return;
    begin();
    patch({ oneTap: removeOneTapSpot(spots, index) });
    end();
  };

  const clearAll = () => {
    begin();
    patch({ oneTap: [] });
    end();
  };

  const removeObjectAt = (index: number) => {
    if (index < 0 || index >= objects.length) return;
    begin();
    patch({ oneTapObjects: removeOneTapObject(objects, index) });
    end();
  };

  const clearAllObjects = () => {
    begin();
    patch({ oneTapObjects: [] });
    end();
  };

  return (
    <div>
      <GroupTitle>Tẩy 1 chạm</GroupTitle>
      <p className="mb-2 text-xs leading-snug text-text-dark">
        Chạm vào 1 nốt trên ảnh để tẩy đúng nốt đó. Mỗi chạm chỉ tẩy 1 nốt — không quét tự động như Xoá mụn.
        Chạm lại vào nốt đã tẩy để khôi phục.
      </p>

      {/* VÒNG 43 (F6): chọn chế độ tẩy nốt / xoá vật. */}
      <div className="mb-2 flex gap-2">
        <button
          type="button"
          onClick={() => {
            begin();
            patch({ oneTapMode: 'spot' });
            end();
          }}
          className={`flex-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
            mode === 'spot' ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
          }`}
        >
          Tẩy nốt
        </button>
        <button
          type="button"
          onClick={() => {
            begin();
            patch({ oneTapMode: 'object' });
            end();
          }}
          className={`flex-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
            mode === 'object' ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
          }`}
        >
          Xoá vật
        </button>
      </div>

      {mode === 'spot' ? (
        <Slider label="Bán kính tẩy" value={brush} min={0.01} max={0.12} onChange={setBrush} />
      ) : (
        <>
          <p className="mb-2 text-xs leading-snug text-text-dark">
            Chạm vào 1 vật trên ảnh để xoá đúng vật đó — inpaint sẽ lấp vùng tròn quanh điểm chạm bằng nền
            xung quanh. Chạm lại vào vật đã xoá để khôi phục.
          </p>
          <Slider
            label="Bán kính xoá vật"
            value={objectRadiusPx}
            min={24}
            max={96}
            step={1}
            format={(v) => `${Math.round(v)}px`}
            onStart={begin}
            onEnd={end}
            onChange={(v) => patch({ oneTapObjectRadius: v / 320 })}
          />
        </>
      )}
      {/* VÒNG 20 (D13): tiến trình bake inpaint async — chung với xoá vật,
        vì điểm tẩy 1 chạm lấp chung 1 lần bake (xem render.ts). */}
      {eraseProgress && eraseProgress.percent < 100 && (
        <div className="mb-2">
          <div className="mb-1 flex justify-between text-[11px] font-medium text-text-dark">
            <span>{eraseProgress.label}</span>
            <span>{eraseProgress.percent}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-pink-100">
            <div className="h-full rounded-full bg-pink-500 transition-all" style={{ width: `${eraseProgress.percent}%` }} />
          </div>
        </div>
      )}

      {mode === 'spot' && (
        <>
          {spots.length === 0 ? (
            <p className="mb-2 text-xs text-text-dark">Chưa tẩy nốt nào.</p>
          ) : (
            <>
              <p className="mb-1 text-xs font-medium">Đã tẩy {spots.length} nốt:</p>
              <ul className="mb-2 space-y-1">
                {spots.map((s, i) => (
                  <li key={`onetap-${i}`} className="flex items-center justify-between rounded-xl bg-pink-50 px-3 py-1.5 text-xs">
                    <span>
                      Nốt {i + 1} — ({Math.round(s.x * 100)}%, {Math.round(s.y * 100)}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => removeAt(i)}
                      className="font-semibold text-pink-600 underline"
                    >
                      Hoàn tác
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={clearAll} className="mb-2 text-xs text-text-dark underline">
                Xoá tất cả điểm đã tẩy
              </button>
            </>
          )}
        </>
      )}

      {mode === 'object' && (
        <>
          {objects.length === 0 ? (
            <p className="mb-2 text-xs text-text-dark">Chưa xoá vật nào.</p>
          ) : (
            <>
              <p className="mb-1 text-xs font-medium">Đã xoá {objects.length} vật (tối đa 20):</p>
              <ul className="mb-2 space-y-1">
                {objects.map((s, i) => (
                  <li key={`onetap-object-${i}`} className="flex items-center justify-between rounded-xl bg-pink-50 px-3 py-1.5 text-xs">
                    <span>
                      Vật {i + 1} — ({Math.round(s.x * 100)}%, {Math.round(s.y * 100)}%), r {Math.round(s.r * 320)}px
                    </span>
                    <button
                      type="button"
                      onClick={() => removeObjectAt(i)}
                      className="font-semibold text-pink-600 underline"
                    >
                      Hoàn tác
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={clearAllObjects} className="mb-2 text-xs text-text-dark underline">
                Xoá tất cả vật đã xoá
              </button>
            </>
          )}
        </>
      )}

      <p className="mb-1 text-[11px] leading-snug text-text-dark/60">
        Tẩy bằng cách lấp nền da xung quanh, không phải AI. Nốt ruồi đang giữ sẽ không bị tẩy — tắt Giữ nốt
        ruồi trong tool Làm đẹp để tẩy nốt ruồi.
      </p>
      <p className="mb-1 text-[11px] leading-snug text-text-dark/60">
        Xoá vật là inpaint bản gần đúng chạy trên máy, không phải AI xoá vật của Meitu: vật lớn hoặc nền phức
        tạp (vân, chữ, mặt người) có thể lấp chưa hoàn hảo — tăng bán kính để che hết vật, hoặc dùng tool Tẩy
        để tô lại vùng đó. Nền sọc/vân đều được nối tiếp theo hướng vân (đo thật: lệch vs nền sạch 12,1 →
        2,2/kênh); nền caro/chấm lưới đều được lấp theo đúng chu kỳ pattern (đo thật: caro 11,8 → 2,3/kênh,
        chấm 4,1 → 2,3/kênh); nền phức tạp không đều có sóng lặp được lấp theo trường phổ + tinh chỉnh
        chirplet (đo thật: 9,1 → 3,6/kênh, đúng pha 100%) — chỉ bắt được 1 chirp pha song tuyến; nền có
        2 chirp, chirp phi tuyến mạnh, hoặc lỗ lớn hơn cửa sổ 256px vẫn thấy vết.
        Nền hoàn toàn ngẫu nhiên hoặc pattern xoay góc lẻ vẫn thấy vết.
      </p>
      {moles.length > 0 && (
        <p className="text-[11px] text-text-dark/60">Đang giữ {moles.length} nốt ruồi đã đánh dấu.</p>
      )}
    </div>
  );
}
