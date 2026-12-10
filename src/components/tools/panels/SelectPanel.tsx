/* Panel Chọn vùng (Smart Selection) — VÒNG 20: chọn vùng NGƯỜI
 * (tóc + da + quần áo) bằng model selfie_multiclass đã có, rồi di chuyển /
 * thu phóng / xoá / đổi màu vùng đã chọn.
 *
 * GIỚI HẠN GHI RÕ TRONG UI (theo ref smartSelection.ts): chỉ chọn được
 * NGƯỜI, không chọn đồ vật tuỳ ý (cần model SAM — không có); vùng dời/xoá
 * lấp bằng inpaint AI 2 giai đoạn (diffusion + patch).
 */
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';

const RECOLOR_COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#eab308', '#a855f7', '#ec4899', '#f97316', '#14b8a6'];

export default function SelectPanel({
  state,
  patch,
  begin,
  end,
  selectionStatus,
  selectionCoverage,
  requestSelection,
}: PanelProps) {
  const sel = state.selection;
  const hasMask = selectionStatus === 'ready';
  const setMode = (mode: typeof sel.mode) => {
    // VÒNG 76 (feat): đổi chế độ chọn vùng là 1 thay đổi rời — 1 mục undo.
    begin();
    patch({ selection: { ...sel, on: true, mode } });
    end();
  };
  return (
    <>
      <GroupTitle>Chọn vùng người</GroupTitle>
      <p className="mb-2 text-xs leading-snug text-text-dark">
        Chỉ chọn được NGƯỜI (tóc + da + quần áo) — không chọn được đồ vật tuỳ ý (cần model SAM, không có trên
        bản web này). Vùng dời/xoá được lấp bằng inpaint AI 2 giai đoạn.
      </p>
      <button
        onClick={() => requestSelection?.()}
        className="btn btn-primary mb-2 w-full !py-2 !text-xs"
      >
        {selectionStatus === 'loading' ? 'Đang nhận diện người…' : 'Nhận diện người trong ảnh'}
      </button>
      <p className="mb-2 text-xs text-text-dark">
        {selectionStatus === 'loading' && 'Đang chạy model nhận diện (lần đầu hơi lâu)…'}
        {selectionStatus === 'ready' && selectionCoverage != null &&
          `Đã chọn người: ${Math.round(selectionCoverage * 100)}% diện tích ảnh.`}
        {selectionStatus === 'ready' && selectionCoverage == null && 'Đã nhận diện xong.'}
        {selectionStatus === 'error' && 'Không tải được model nhận diện — thử lại khi có mạng.'}
        {selectionStatus === 'no-person' && 'Không tìm thấy người trong ảnh này.'}
        {(!selectionStatus || selectionStatus === 'idle') && 'Chưa nhận diện — bấm nút trên để chọn vùng người.'}
      </p>
      {hasMask && (
        <>
          <div className="mb-2 flex gap-1">
            {([
              ['move', 'Di chuyển'],
              ['scale', 'Thu phóng'],
              ['delete', 'Xoá vùng'],
              ['recolor', 'Đổi màu'],
            ] as const).map(([m, label]) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                  sel.mode === m ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {sel.mode === 'move' && (
            <>
              <p className="mb-1 text-[11px] text-text-dark">Kéo trực tiếp vùng người trên ảnh, hoặc chỉnh bằng thanh trượt.</p>
              <Slider label="Dời ngang" value={sel.dx} min={-0.2} max={0.2} step={0.01} onStart={begin} onEnd={end}
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => patch({ selection: { ...sel, on: true, dx: v } })} />
              <Slider label="Dời dọc" value={sel.dy} min={-0.2} max={0.2} step={0.01} onStart={begin} onEnd={end}
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => patch({ selection: { ...sel, on: true, dy: v } })} />
            </>
          )}
          {sel.mode === 'scale' && (
            <Slider label="Thu phóng vùng chọn" value={sel.scale} min={0.5} max={1.5} step={0.05} onStart={begin} onEnd={end}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => patch({ selection: { ...sel, on: true, scale: v } })} />
          )}
          {sel.mode === 'delete' && (
            <p className="mb-2 text-xs leading-snug text-text-dark">
              Vùng người đã chọn sẽ được lấp bằng inpaint AI 2 giai đoạn. Bật chế độ này là áp dụng ngay.
            </p>
          )}
          {sel.mode === 'recolor' && (
            <>
              <div className="mb-2 flex gap-2">
                {RECOLOR_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      begin();
                      patch({ selection: { ...sel, on: true, color: c } });
                      end();
                    }}
                    className={`h-8 w-8 rounded-full border-2 ${sel.color === c ? 'border-pink-500' : 'border-white'} shadow-soft`}
                    style={{ background: c }}
                    aria-label={c}
                  />
                ))}
              </div>
              <Slider label="Cường độ đổi màu" value={sel.intensity / 100} min={0} max={1} step={0.05} onStart={begin} onEnd={end}
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => patch({ selection: { ...sel, on: true, intensity: Math.round(v * 100) } })} />
            </>
          )}
          <p className="mt-1 text-[11px] leading-snug text-text-dark/70">
            Lưu ý: Tách nền (cutout/bokeh) tính theo vị trí người ban đầu nên dùng chung với Chọn vùng có thể lệch —
            nên tách nền trước hoặc sau khi dời vùng, không bật cùng lúc.
          </p>
          <button
            onClick={() => {
              begin();
              patch({ selection: { on: false, mode: 'move', dx: 0, dy: 0, scale: 1, color: '#3b82f6', intensity: 80 } });
              end();
            }}
            className="text-xs text-text-dark underline"
          >
            Đặt lại vùng chọn
          </button>
        </>
      )}
    </>
  );
}
