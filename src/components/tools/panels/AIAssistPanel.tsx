/* Panel Trợ lý AI — VÒNG 41 (F9): bản gần đúng client của Meitu AI Assistant.
 *
 * Meitu thật: khoanh vùng + ra lệnh bằng chữ, CẦN SERVER (MEITU-COMPARISON-39
 * §3, What's New v12.23.5). Bản này KHÔNG có server nên KHÔNG hiểu lệnh chữ:
 * chỉ khoanh vùng người (tái dùng mask smartSelection của tool Chọn vùng)
 * rồi chọn 1 trong 5 lệnh CÓ SẴN — mỗi lệnh ánh xạ sang op engine đã có,
 * chỉ áp trong vùng đã chọn (xem src/lib/engine/aiassist.ts).
 * Panel PHẢI ghi rõ đây là bản gần đúng, không nhận là AI hiểu lệnh chữ.
 *
 * Lệnh áp ngay khi bấm (cộng dồn nếu bấm lại); "Hoàn tác lệnh cuối" gỡ
 * lệnh vừa áp khỏi state (undo cục bộ của panel — nút Hoàn tác chung của
 * Editor không ghi lại các lần áp 1 chạm, giống Công thức, xem model-log).
 */
import type { PanelProps } from '../registry';
import { GroupTitle } from './shared';
import { AI_ASSIST_COMMANDS, type AiAssistCommandId } from '../../../lib/engine/aiassist';
import type { AiAssistApplied } from '../../../lib/engine/types';

export default function AIAssistPanel({
  state,
  patch,
  begin,
  end,
  selectionStatus,
  selectionCoverage,
  requestSelection,
}: PanelProps) {
  const applied: AiAssistApplied[] = state.aiassist?.commands ?? [];
  const hasMask = selectionStatus === 'ready';

  const applyCommand = (id: AiAssistCommandId) => {
    const meta = AI_ASSIST_COMMANDS.find((c) => c.id === id);
    if (!meta) return;
    begin();
    patch({
      aiassist: {
        commands: [...applied, { cmd: id, strength: meta.defaultStrength }],
      },
    });
    end();
  };

  const undoLast = () => {
    if (!applied.length) return;
    begin();
    patch({ aiassist: { commands: applied.slice(0, -1) } });
    end();
  };

  const clearAll = () => {
    if (!applied.length) return;
    begin();
    patch({ aiassist: { commands: [] } });
    end();
  };

  const labelOf = (cmd: AiAssistCommandId) =>
    AI_ASSIST_COMMANDS.find((c) => c.id === cmd)?.label ?? cmd;

  return (
    <>
      <GroupTitle>Trợ lý AI</GroupTitle>
      <p className="mb-2 text-xs leading-snug text-text-dark">
        Bản gần đúng client — lệnh chọn sẵn trên vùng đã khoanh, không phải AI hiểu lời nói như Meitu.
        Meitu thật cần máy chủ mới hiểu lệnh chữ; bản này chỉ chạy các lệnh có sẵn trên vùng người đã
        nhận diện.
      </p>
      <p className="mb-2 text-xs leading-snug text-text-dark">
        Chỉ chọn được NGƯỜI (tóc + da + quần áo) — dùng chung vùng nhận diện với tool Chọn vùng.
        Lệnh “Xoá vùng” lấp bằng inpaint tái tạo nền từ vùng xung quanh.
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
          <p className="mb-1 text-[11px] text-text-dark">
            Chọn 1 lệnh để áp ngay lên vùng đã khoanh (bấm lại sẽ áp thêm 1 lần nữa).
          </p>
          <div className="mb-2 flex flex-col gap-1.5">
            {AI_ASSIST_COMMANDS.map((c) => (
              <button
                key={c.id}
                onClick={() => applyCommand(c.id)}
                className="rounded-xl bg-pink-50 px-3 py-2 text-left text-pink-700 active:bg-pink-100"
              >
                <span className="block text-xs font-semibold">{c.label}</span>
                <span className="block text-[11px] leading-snug text-pink-700/70">{c.desc}</span>
              </button>
            ))}
          </div>
          {applied.length > 0 && (
            <>
              <p className="mb-1 text-[11px] font-semibold text-text-dark">
                Đã áp ({applied.length}):
              </p>
              <p className="mb-2 text-xs leading-snug text-text-dark">
                {applied.map((a, i) => `${i + 1}. ${labelOf(a.cmd)}`).join(' → ')}
              </p>
              <div className="mb-2 flex gap-2">
                <button
                  onClick={undoLast}
                  className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
                >
                  Hoàn tác lệnh cuối
                </button>
                <button
                  onClick={clearAll}
                  className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
                >
                  Xoá hết lệnh
                </button>
              </div>
            </>
          )}
          <p className="mt-1 text-[11px] leading-snug text-text-dark/70">
            Lưu ý: Tách nền (cutout/bokeh) tính theo vị trí người ban đầu nên dùng chung với lệnh
            trên vùng đã chọn có thể lệch — nên tách nền trước hoặc sau, không bật cùng lúc.
          </p>
        </>
      )}
    </>
  );
}
