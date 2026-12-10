/* Panel Thay chữ — VÒNG 42 (F5) + VÒNG 43 (F3: nhiều dòng + font tiếng
 * Việt + kiểm tràn dọc dấu tiếng Việt).
 * Flow: kéo 1 hình chữ nhật quanh chữ cũ trên ảnh (Editor khoanh vùng) →
 * chữ cũ bị inpaint xoá → gõ chữ mới → chữ mới vẽ đè đúng ô đó.
 *
 * GIỚI HẠN GHI RÕ TRONG PANEL: chữ cũ xoá bằng lấp nền (inpaint), không
 * phải AI; chữ mới là chữ vẽ đè lên, font có thể khác font gốc.
 * Chữ mới để trống = chỉ xoá chữ cũ, không vẽ gì thêm.
 * V43: chữ mới nhập nhiều dòng (xuống dòng), căn trái/giữa, giãn dòng;
 * font Be Vietnam Pro có dấu tiếng Việt; cỡ chữ tự fit cả chiều cao dấu
 * để không cắt dấu trên/dưới.
 * V44 (F5): font Be Vietnam Pro 400/700 đã bundle offline trong app
 * (public/fonts/) nên Thay chữ đúng dấu cả khi không mạng — xem
 * LIMIT_NOTE dưới; các weight Be Vietnam Pro khác đã offline hết từ V47
 * (chỉ font Fraunces/Style Script trong @import là chưa offline).
 * V45 (F6): bundle thêm 300/500/600 — giờ cả 5 weight 300–700 đều
 * offline, panel cho chọn độ đậm chữ (Nhẹ/Thường/Vừa/Đậm vừa/Đậm);
 * nút Đậm cũ bỏ (độ đậm giờ chọn bằng weight, cờ bold chỉ còn để
 * tương thích bản ghi cũ).
 * V46 (F4): bundle thêm weight 900 — giờ cả 6 weight 300–900 đều
 * offline, panel cho chọn thêm 'Rất đậm 900'; estimator Node phân biệt
 * được weight (textreplace.ts weightWidthFactor).
 * V47 (F4): bundle thêm subset latin-ext cho cả 6 weight — giờ chữ
 * Pháp/Đức (Élève, naïve, façade, Größe) cũng vẽ đúng offline; panel
 * cập nhật LIMIT_NOTE cho khớp (không còn ghi latin-ext cần mạng).
 * V49 (F4): nối estimator vào panel (trả nợ V48 — estimator trước đây
 * không có caller trong app nên bị tree-shake khỏi bundle): kiểm tra
 * fit NGAY KHI GÕ bằng estimateTextFit — báo khi chữ vượt khung (dù ở
 * cỡ nhỏ nhất), khi cỡ cố định user chọn quá to (chữ sẽ bị thu nhỏ khi
 * vẽ), hoặc khi chữ dài nên cỡ tự fit nhỏ hơn tối đa. Chỉ áp dụng với
 * font Be Vietnam Pro (estimator hiệu chuẩn trên font đó); font khác
 * thì ghi rõ không kiểm được. Số hiện là ƯỚC LƯỢNG (sai số ~2%).
 */
import { useEffect, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import { FONT_OPTIONS } from '../../../lib/engine/texttemplates';
import { TEXT_WEIGHT_OPTIONS, resolveTextWeight, estimateTextFit } from '../../../lib/engine/textreplace';
import type { TextReplaceItem } from '../../../lib/engine/textreplace';

const LIMIT_NOTE =
  'Giới hạn: chữ cũ được xoá bằng lấp nền (inpaint), không phải AI; chữ mới là chữ vẽ đè lên, font có thể khác font gốc. Chữ nhiều dòng: mỗi dòng xuống dòng riêng, cỡ chữ tự fit cả chiều cao dấu tiếng Việt để không cắt dấu trên/dưới (font Be Vietnam Pro có dấu tiếng Việt). Font Be Vietnam Pro đã kèm sẵn trong app đủ 6 độ đậm (300/400/500/600/700/900) và đủ 3 subset latin/vietnamese/latin-ext nên Thay chữ đúng dấu cả khi không mạng, kể cả khi đổi độ đậm — chữ Pháp/Đức (Élève, naïve, façade, Größe) cũng vẽ đúng offline, và chữ Ba Lan/Séc (Žluťoučký, Łódź, Škoda — ký tự latin-ext thật) cũng vậy; chữ nghiêng do trình duyệt tự tổng hợp (không có file italic riêng).';

export default function TextReplacePanel({
  state,
  patch,
  begin,
  end,
  renderer,
  textReplaceDraft,
  textReplaceSelected,
  selectTextReplace,
}: PanelProps) {
  const items = state.textReplacements ?? [];
  const selIdx = textReplaceSelected ?? (items.length ? items.length - 1 : null);
  const sel: TextReplaceItem | null = selIdx !== null && items[selIdx] ? items[selIdx]! : null;
  const [draftText, setDraftText] = useState('');

  // V49 (F4) — kiểm tra fit bằng ESTIMATOR ngay khi gõ (không cần
  // canvas): kích thước ảnh thật từ renderer.baseW/baseH; chỉ đúng cho
  // font Be Vietnam Pro (estimator hiệu chuẩn trên font đó).
  const imgW = renderer?.baseW ?? 0;
  const imgH = renderer?.baseH ?? 0;
  const fit =
    sel && sel.font === 'bevn' && imgW > 0 && imgH > 0 && draftText.trim()
      ? estimateTextFit({ ...sel, newText: draftText }, imgW, imgH)
      : null;
  const chosenPx = sel && sel.size > 0 ? sel.size * imgW : 0;

  // Đồng bộ ô nhập với mục đang chọn (khi đổi mục chọn thì nạp chữ của mục đó).
  useEffect(() => {
    setDraftText(sel ? sel.newText : '');
  }, [selIdx, sel?.newText]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateSel = (value: Partial<TextReplaceItem>) => {
    if (selIdx === null || !items[selIdx]) return;
    patch({
      textReplacements: items.map((it, i) => (i === selIdx ? { ...it, ...value } : it)),
    });
  };

  const removeSel = () => {
    if (selIdx === null) return;
    patch({ textReplacements: items.filter((_, i) => i !== selIdx) });
    selectTextReplace?.(null);
  };

  return (
    <div>
      <GroupTitle>Thay chữ</GroupTitle>

      <p className="mb-2 text-[11px] leading-relaxed text-text-dark/70">
        Kéo 1 hình chữ nhật quanh chữ cũ trên ảnh để khoanh vùng — chữ cũ sẽ
        được xoá, rồi gõ chữ mới để vẽ đè đúng ô đó. Gõ xuống dòng để nhập
        nhiều dòng (tối đa 10 dòng).
      </p>

      {textReplaceDraft && (
        <p className="mb-2 rounded-lg bg-pink-500/15 px-2 py-1.5 text-[11px] font-medium text-pink-600">
          Đang khoanh vùng… thả tay để tạo ô thay chữ.
        </p>
      )}

      {items.length === 0 && !textReplaceDraft && (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Chưa có ô thay chữ nào. Kéo trên ảnh để tạo ô đầu tiên.
        </p>
      )}

      {items.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {items.map((it, i) => (
            <button
              key={`tr-${i}`}
              type="button"
              onClick={() => selectTextReplace?.(i)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                i === selIdx ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
            >
              Ô {i + 1}{it.newText ? `: ${it.newText.replace(/\s+/g, ' ').slice(0, 12)}` : ': (chỉ xoá)'}
            </button>
          ))}
        </div>
      )}

      {sel && (
        <>
          <label className="mb-1 block text-xs font-medium text-text-dark">Chữ mới (xuống dòng = nhiều dòng)</label>
          <textarea
            value={draftText}
            maxLength={200}
            rows={3}
            placeholder={'Gõ chữ mới…\nXuống dòng để thêm dòng mới\n(để trống = chỉ xoá chữ cũ)'}
            onChange={(e) => setDraftText(e.target.value)}
            className="mb-2 w-full resize-y rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm text-text-dark outline-none placeholder:text-text-dark/40"
          />
          <div className="mb-2 flex gap-2">
            <button
              type="button"
              className="flex-1 rounded-full bg-pink-500 px-3 py-2 text-[12px] font-semibold text-white"
              onClick={() => {
                begin();
                updateSel({ newText: draftText });
                end();
              }}
            >
              Áp chữ mới
            </button>
            <button
              type="button"
              className="flex-1 rounded-full bg-pink-50 px-3 py-2 text-[12px] font-semibold text-pink-600"
              onClick={() => {
                begin();
                setDraftText('');
                updateSel({ newText: '' });
                end();
              }}
            >
              Xoá chữ cũ
            </button>
          </div>

          {/* V49 (F4) — trạng thái fit ước lượng (estimator), cập nhật ngay
              khi gõ: tràn hẳn / cỡ cố định quá to / chữ dài nên fit nhỏ /
              vừa ô. Số là ước lượng theo Be Vietnam Pro (sai số ~2%),
              cỡ vẽ thật có thể lệch vài %. Font khác thì không kiểm được. */}
          {fit && (
            <p
              data-testid="text-fit-status"
              className={`mb-2 rounded-lg px-2 py-1.5 text-[11px] font-medium leading-relaxed ${
                fit.fitSizePx === 0
                  ? 'bg-red-50 text-red-600'
                  : (chosenPx > 0 && fit.effectiveSizePx < chosenPx - 0.5) || !fit.fitsAtMax
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {fit.fitSizePx === 0
                ? 'Chữ quá dài, không vừa ô dù ở cỡ nhỏ nhất — rút ngắn chữ hoặc kéo ô rộng ra.'
                : chosenPx > 0 && fit.effectiveSizePx < chosenPx - 0.5
                  ? `Cỡ chữ đã chọn quá to — chữ sẽ bị thu nhỏ còn ≈ ${Math.round(fit.effectiveSizePx)}px khi vẽ (vừa ô nhất ≈ ${Math.round(fit.fitSizePx)}px).`
                  : !fit.fitsAtMax
                    ? `Chữ dài: cỡ tự fit ≈ ${Math.round(fit.fitSizePx)}px (tối đa ${Math.round(fit.maxSizePx)}px) — chữ sẽ vẽ nhỏ hơn cỡ tối đa.`
                    : `Vừa ô — cỡ tự fit ≈ ${Math.round(fit.fitSizePx)}px.`}
              {' '}
              <span className="font-normal opacity-70">(ước lượng theo Be Vietnam Pro, sai số ~2%)</span>
            </p>
          )}
          {sel && sel.font !== 'bevn' && draftText.trim() && (
            <p className="mb-2 rounded-lg bg-white/10 px-2 py-1.5 text-[11px] leading-relaxed text-text-dark/60">
              Kiểm tràn ước lượng chỉ áp dụng với font Be Vietnam Pro (font mặc định) — font đang chọn chưa kiểm được.
            </p>
          )}

          <label className="mb-1 block text-xs font-medium text-text-dark">Font chữ</label>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {FONT_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                begin();
                updateSel({ font: f.id });
                end();
              }}
                className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                  sel.font === f.id ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <label className="mb-1 block text-xs font-medium text-text-dark">Độ đậm chữ</label>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {TEXT_WEIGHT_OPTIONS.map((w) => (
              <button
                key={w.weight}
                type="button"
                onClick={() => {
                begin();
                updateSel({ weight: w.weight, bold: w.weight >= 700 });
                end();
              }}
                className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                  resolveTextWeight(sel) === w.weight ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          <label className="mb-1 block text-xs font-medium text-text-dark">Căn dòng</label>
          <div className="mb-2 flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                begin();
                updateSel({ align: 'center' });
                end();
              }}
              className={`flex-1 rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                (sel.align ?? 'center') === 'center' ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
            >
              Căn giữa
            </button>
            <button
              type="button"
              onClick={() => {
                begin();
                updateSel({ align: 'left' });
                end();
              }}
              className={`flex-1 rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                sel.align === 'left' ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
            >
              Căn trái
            </button>
          </div>

          <Slider
            label="Giãn dòng"
            value={sel.lineGap ?? 1.2}
            min={1}
            max={2}
            step={0.05}
            onStart={begin}
            onEnd={end}
            onChange={(v) => updateSel({ lineGap: v })}
            format={(v) => `×${v.toFixed(2)}`}
          />

          <Slider
            label="Cỡ chữ (0 = tự fit theo ô)"
            value={sel.size}
            min={0}
            max={0.15}
            step={0.005}
            onStart={begin}
            onEnd={end}
            onChange={(v) => updateSel({ size: v })}
            format={(v) => (v <= 0 ? 'Tự fit' : `${Math.round(v * 1000) / 10}%`)}
          />

          <label className="mb-1 block text-xs font-medium text-text-dark">Màu chữ</label>
          <div className="mb-2 flex items-center gap-2">
            <input
              type="color"
              value={sel.color}
              // VÒNG 76 (feat): 1 lần chọn màu = 1 mục undo.
              onFocus={begin}
              onBlur={end}
              onChange={(e) => updateSel({ color: e.target.value })}
              className="h-8 w-10 cursor-pointer rounded border border-white/20 bg-transparent"
            />
            <span className="text-xs text-text-dark/70">{sel.color}</span>
          </div>

          <div className="mb-2 flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                begin();
                updateSel({ italic: !sel.italic });
                end();
              }}
              className={`flex-1 rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                sel.italic ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
            >
              Nghiêng
            </button>
            <button
              type="button"
              onClick={() => {
                begin();
                removeSel();
                end();
              }}
              className="flex-1 rounded-full bg-red-50 px-3 py-1.5 text-[12px] font-semibold text-red-600"
            >
              Xoá ô này
            </button>
          </div>
        </>
      )}

      <p className="mb-3 text-[11px] leading-relaxed text-text-dark/60">{LIMIT_NOTE}</p>
    </div>
  );
}
