/* Panel Thiết kế poster — VÒNG 41 (F5) + VÒNG 43 (F4: thêm 3 bố cục)
 * + VÒNG 45 (F4: thêm thiệp sinh nhật + poster du lịch)
 * + VÒNG 46 (F2: thêm menu quán cà phê + thiệp cảm ơn; kiểm chứng
 *   headless Chromium 2 bố cục V45 bằng font thật).
 * + VÒNG 47 (F2: thêm thiệp chúc mừng năm mới + bìa album nhạc; kiểm
 *   chứng headless Chromium 2 bố cục V46 bằng font thật).
 * + VÒNG 48 (F2: thêm banner Bật Flash + photobooth 4 khung; kiểm chứng
 *   headless Chromium 2 bố cục V47 bằng font thật; trả nợ tofu V47 —
 *   chữ trên PNG xuất thật là chữ thật đúng dấu, ô tofu chỉ có trong
 *   evidence Node do StubCtx vẽ glyph khối).
 * + VÒNG 49 (F2: thêm Trước/Sau chia đôi + lưới 9 ô; kiểm chứng
 *   headless Chromium 2 bố cục V48 (flash, photobooth) + 2 bố cục mới
 *   bằng font thật).
 * + VÒNG 50 (F2: thêm cắt ảnh dài 3 dải + ghép đôi 2 ảnh; kiểm chứng
 *   headless Chromium 2 bố cục V49 (beforeafter, ninegrid) + 2 bố cục
 *   mới bằng font thật).
 * + VÒNG 51 (F2: thêm ghép 4 ô 2×2 + ghép tự do 2 khung lệch nhau;
 *   kiểm chứng headless Chromium 2 bố cục V50 (longstrip, diptych)
 *   + 2 bố cục mới bằng font thật).
 * + VÒNG 52 (F2: thêm ghép 6 ô 3×2 + trang in ảnh ID 2×2; kiểm
 *   chứng headless Chromium 2 bố cục V51 (quadgrid, freestyle)
 *   + 2 bố cục mới bằng font thật).
 * + VÒNG 53 (F3: sửa Story 9:16 để trống lớn — kéo dài vùng ảnh
 *   lấp đầy chiều cao ở 15 bố cục, căn giữa khối ở ninegrid +
 *   trang in ảnh ID; ghi rõ trang in ảnh ID là tính năng bản PC,
 *   không phải app mobile).
 * + VÒNG 54 (F3: tiêu đề/dòng phụ quá dài ở 2 bố cục trích dẫn/chân
 *   dung tự co nhỏ cho vừa tối đa 3 dòng mỗi loại, không tràn khỏi
 *   khung; chữ ngắn không đổi, cỡ 4:5 giữ nguyên y hệt).
 * + VÒNG 55 (F3: cùng cơ chế co chữ áp cho khung khuyến mãi — tiêu
 *   đề/dòng phụ quá dài tự co nhỏ cho vừa tối đa 3 dòng mỗi loại và
 *   vừa trong khung viền, không tràn khỏi khung; chữ ngắn không đổi).
 * 22 bố cục poster TỔNG HỢP (trích dẫn / chân dung / khuyến mãi /
 * banner sale / thiệp chúc mừng / bìa sản phẩm / thiệp sinh nhật /
 * poster du lịch / menu quán cà phê / thiệp cảm ơn / thiệp chúc mừng
 * năm mới / bìa album nhạc / banner Bật Flash / photobooth 4 khung /
 * Trước/Sau chia đôi / lưới 9 ô / cắt ảnh dài 3 dải / ghép đôi 2 ảnh /
 * ghép 4 ô 2×2 / ghép tự do 2 khung lệch nhau / ghép 6 ô 3×2 /
 * trang in ảnh ID 2×2),
 * dựng từ
 * ảnh đang sửa + chữ + nền chọn sẵn (xem src/lib/engine/design.ts).
 * Meitu có mục "Thiết kế" nhưng chức năng cụ thể chưa xác minh
 * (MEITU-COMPARISON-39 §2) nên panel ghi rõ đây KHÔNG phải mẫu gốc Meitu,
 * không dùng tên mẫu Meitu nào — riêng banner Bật Flash và photobooth
 * 4 khung dựng theo bố cục đã xác minh từ Meitu thật (banner trang chủ,
 * ảnh A06; template photobooth, IG chính thức @meitu.app).
 */
import { useEffect, useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle } from './shared';
import {
  DESIGN_BACKGROUNDS,
  DESIGN_EXPORT_SIZES,
  DESIGN_LAYOUTS,
  SALE_BADGE_CORNERS,
  SALE_BADGE_SHAPES,
  backgroundCss,
  designFileName,
  exportPoster,
  type DesignExportSizeId,
} from '../../../lib/engine/design';
import { FONT_OPTIONS } from '../../../lib/engine/texttemplates';
import { canvasToBlob, downloadBlob } from '../../../lib/image';

export default function DesignPanel({ state, patch, begin, end, renderer }: PanelProps) {
  const dg = state.design;
  const [busy, setBusy] = useState<DesignExportSizeId | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const update = (value: Partial<typeof dg>) => {
    patch({ design: { ...dg, ...value } });
  };

  // Xem trước nhỏ (270×338, bố cục 4:5) từ ảnh đã render.
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    try {
      const source = renderer.render(state, {
        maxSide: 512,
        watermark: false,
        mask: null,
      });
      const poster = exportPoster(source, dg, '4:5');
      const scale = 270 / poster.width;
      canvas.width = 270;
      canvas.height = Math.round(poster.height * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.drawImage(poster, 0, 0, canvas.width, canvas.height);
    } catch {
      // Chưa có ảnh để xem trước — giữ khung trống, không chặn panel.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dg, renderer]);

  const handleExport = async (sizeId: DesignExportSizeId) => {
    setBusy(sizeId);
    setMsg(null);
    try {
      const source = renderer.render(state, {
        maxSide: 1024,
        watermark: false,
        mask: null,
      });
      const poster = exportPoster(source, dg, sizeId);
      const blob = await canvasToBlob(poster, 'image/png');
      downloadBlob(blob, designFileName(sizeId));
      const size = DESIGN_EXPORT_SIZES.find((s) => s.id === sizeId)!;
      setMsg(`Đã tải poster ${size.label} — ${size.w}×${size.h}px.`);
    } catch {
      setMsg('Không thể xuất poster. Vui lòng thử lại.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <GroupTitle>Thiết kế poster</GroupTitle>

      <p className="mb-3 text-[11px] text-text-dark/60">
        Mẫu thiết kế tổng hợp — không phải mẫu gốc Meitu. Meitu có mục
        “Thiết kế” nhưng chức năng cụ thể chưa xác minh, nên 22 bố cục dưới
        đây là bố cục tự dựng từ ảnh đang sửa, chữ và nền có sẵn trong app.
        Vòng 45 thêm thiệp sinh nhật (bóng bay + confetti) và poster du
        lịch (thẻ CHECK-IN + dải accent đáy). Vòng 46 thêm menu quán cà phê
        (gạch accent + 3 hạt cà phê) và thiệp cảm ơn (dòng phụ trên dải
        ruy-băng accent). Vòng 47 thêm thiệp chúc mừng năm mới (3 ngôi sao
        + dải vàng đáy) và bìa album nhạc (3 cột equalizer). Vòng 48 thêm
        banner Bật Flash (nút “THỬ NGAY” — theo banner trang chủ Meitu
        thật, ảnh A06) và photobooth 4 khung (theo template photobooth của
        Meitu, IG chính thức @meitu.app). Vòng 49 thêm Trước/Sau chia đôi
        (nhãn “AFTER” + nửa phải sáng hơn — theo banner Before/After trang
        chủ Meitu thật, ảnh A06) và lưới 9 ô (9 ô vuông từ 1 ảnh — theo
        tính năng cắt 9 ô của Meitu, Image Slicing). Vòng 50 thêm cắt ảnh
        dài (3 dải ngang từ 1 ảnh — theo tính năng cắt ảnh dài của Meitu,
        Image Slicing) và ghép đôi 2 ảnh (2 khung cạnh nhau từ 1 ảnh —
        theo Collage Maker của Meitu). Vòng 51 thêm ghép 4 ô (4 ô 2×2 từ
        1 ảnh — theo dạng “template” của Collage Maker Meitu, S1
        Wikipedia: template cho số ảnh khác nhau) và ghép tự do (2 khung
        lệch chéo từ 1 ảnh — theo dạng “freestyle” của Collage Maker
        Meitu, S1 Wikipedia: đặt ảnh tự do trên nền). Vòng 52 thêm ghép
        6 ô (6 ô 3×2 từ 1 ảnh — theo dạng “template” của Collage Maker
        Meitu, S1 Wikipedia: template cho số ảnh khác nhau) và trang in
        ảnh ID (4 ảnh ID giống nhau 2×2 — theo tính năng Smart ID Photo
        của Meitu, tự xếp trang in, nguồn thứ cấp S4 — đây là tính năng
        bản PC, không phải app mobile). Nhãn SALE ở bố cục banner sale nhập được mức giảm
        (tối đa 30 ký tự, chữ quá dài tự co nhỏ rồi cắt có dấu …); để trống
        mức giảm thì ẩn nhãn. Đã kiểm chứng bằng harness Node (vòng 52):
        22 bố cục đều xuất đúng 1080×1350 và 1080×1920, đổi tiêu đề đổi
        pixel, chữ dài không tràn. Hai bố cục vòng 51 đã kiểm lại bằng
        Chromium headless với font thật (vòng 52, xem trước + xuất PNG
        thật); hai bố cục vòng 52 cũng đã kiểm bằng Chromium headless với
        font thật Be Vietnam Pro (vòng 52): chữ tiêu đề “GHÉP 6 Ô” /
        “TRANG IN ẢNH ID” đúng dấu tiếng Việt trên PNG xuất thật.
        Vòng 53 sửa Story 9:16 để trống lớn (kéo dài vùng ảnh lấp đầy
        chiều cao ở 15 bố cục, căn giữa khối ở lưới 9 ô + trang in ảnh
        ID; cỡ 4:5 giữ nguyên y hệt) — đã kiểm chứng bằng harness Node
        (vòng 53): 100/100 check (94 check cũ + 6 check mới E95–E100),
        và bằng Chromium headless với font thật (vòng 53): xuất Story
        thật 1080×1920 đo vùng trống dưới tiêu đề — ghép 6 ô 51px
        (gốc 473px), trang in ảnh ID 260px cân 2 đầu (gốc 473px),
        lưới 9 ô 428px cân 2 đầu (gốc 812px).
        Vòng 54: tiêu đề/dòng phụ quá dài ở 2 bố cục trích dẫn/chân dung
        tự co nhỏ cho vừa tối đa 3 dòng mỗi loại, không tràn khỏi khung
        (trước đây tràn 5 dòng ở 4:5, 3 dòng ở Story); chữ ngắn không đổi.
        Vòng 55: cùng cơ chế co chữ áp cho khung khuyến mãi (trước đây
        tràn 4 dòng ở 4:5, 1 dòng ở Story); chữ ngắn không đổi.
        Chưa bấm thử tay trên iPhone thật.
      </p>

      <canvas
        ref={previewRef}
        className="mb-3 block w-[270px] max-w-full rounded-lg border border-black/10"
        aria-label="Xem trước poster"
      />

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Bố cục
      </div>
      <div className="flex flex-wrap gap-2">
        {DESIGN_LAYOUTS.map((layout) => {
          const selected = layout.id === dg.layout;
          return (
            <button
              key={layout.id}
              type="button"
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                selected ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
              aria-pressed={selected}
              onClick={() => {
            begin();
            update({ layout: layout.id });
            end();
          }}
            >
              {layout.label}
            </button>
          );
        })}
      </div>
      <p className="mb-3 mt-1 text-[11px] text-text-dark/60">
        {DESIGN_LAYOUTS.find((l) => l.id === dg.layout)?.desc}
      </p>

      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Tiêu đề
      </label>
      <input
        type="text"
        value={dg.title}
        maxLength={120}
        // VÒNG 76 (feat): 1 phiên gõ = 1 mục undo (thay vì 1 mục/ký tự).
        onFocus={begin}
        onBlur={end}
        onChange={(e) => update({ title: e.target.value })}
        className="mb-3 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-black"
        placeholder="Tiêu đề poster"
      />

      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Dòng phụ
      </label>
      <input
        type="text"
        value={dg.subtitle}
        maxLength={120}
        // VÒNG 76 (feat): 1 phiên gõ = 1 mục undo (thay vì 1 mục/ký tự).
        onFocus={begin}
        onBlur={end}
        onChange={(e) => update({ subtitle: e.target.value })}
        className="mb-3 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-black"
        placeholder="Dòng phụ (để trống nếu không cần)"
      />

      {dg.layout === 'sale' && (
        <>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Nhãn SALE — mức giảm
          </label>
          <input
            type="text"
            value={dg.saleText}
            maxLength={30}
            // VÒNG 76 (feat): 1 phiên gõ = 1 mục undo (thay vì 1 mục/ký tự).
        onFocus={begin}
        onBlur={end}
        onChange={(e) => update({ saleText: e.target.value })}
            className="mb-1 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-black"
            placeholder="VD: 50%, GIẢM 50%, MUA 1 TẶNG 1"
          />
          <p className="mb-3 mt-1 text-[11px] text-text-dark/60">
            Để trống mức giảm để ẩn nhãn. Chữ quá dài tự co nhỏ, còn quá dài
            thì cắt có dấu ….
          </p>

          <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Kiểu nhãn
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {SALE_BADGE_SHAPES.map((shape) => {
              const selected = shape.id === dg.saleShape;
              return (
                <button
                  key={shape.id}
                  type="button"
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                    selected ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
                  }`}
                  aria-pressed={selected}
                  onClick={() => {
            begin();
            update({ saleShape: shape.id });
            end();
          }}
                >
                  {shape.label}
                </button>
              );
            })}
          </div>

          <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Vị trí nhãn
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {SALE_BADGE_CORNERS.map((corner) => {
              const selected = corner.id === dg.saleCorner;
              return (
                <button
                  key={corner.id}
                  type="button"
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                    selected ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
                  }`}
                  aria-pressed={selected}
                  onClick={() => {
            begin();
            update({ saleCorner: corner.id });
            end();
          }}
                >
                  {corner.label}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Nền
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {DESIGN_BACKGROUNDS.map((bg) => {
          const selected = bg.id === dg.bgId;
          return (
            <button
              key={bg.id}
              type="button"
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                selected ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
              aria-pressed={selected}
              onClick={() => {
            begin();
            update({ bgId: bg.id });
            end();
          }}
            >
              <span
                className="inline-block h-3 w-3 rounded-full border border-black/10"
                style={{ background: backgroundCss(bg) }}
              />
              {bg.label}
            </button>
          );
        })}
      </div>

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Phông chữ
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {FONT_OPTIONS.map((font) => {
          const selected = font.id === dg.fontId;
          return (
            <button
              key={font.id}
              type="button"
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                selected ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
              aria-pressed={selected}
              onClick={() => {
            begin();
            update({ fontId: font.id });
            end();
          }}
            >
              {font.label}
            </button>
          );
        })}
      </div>

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Xuất poster
      </div>
      <div className="flex flex-wrap gap-2">
        {DESIGN_EXPORT_SIZES.map((size) => (
          <button
            key={size.id}
            type="button"
            disabled={busy !== null}
            onClick={() => handleExport(size.id)}
            className="rounded-full bg-pink-500 px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
          >
            {busy === size.id ? 'Đang xuất…' : `Tải ${size.label}`}
          </button>
        ))}
      </div>

      {msg && <p className="mt-3 text-[11px] text-text-dark/70">{msg}</p>}
    </div>
  );
}
