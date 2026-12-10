/* Panel Khảm che vùng — VÒNG 42 (F1) + VÒNG 43 (F5).
 * Meitu có công cụ `Khảm` trong hàng công cụ (Nhãn Dán, Khung, Vẽ, Khảm,
 * Nhãn) — MEITU-COMPARISON-39.md dòng 58 + dòng 113. Bản Mê Ảnh này là
 * dạng công cụ che vùng riêng (khác cọ Mosaic trong overlay.ts): kéo 1
 * hình trên canvas → vùng đó bị pixel hoá.
 *
 * VÒNG 43 (F5): thêm 2 dạng vùng đa giác — Tam giác (kéo tạo tam giác
 * nội tiếp khung kéo, hoặc chạm 3 điểm) và Tự do (chạm nhiều điểm tạo
 * đa giác khép kín — chạm gần điểm đầu để khép — hoặc kéo đường bao
 * tự do). Đa giác pixel hoá đúng vùng đó, ngoài đa giác giữ nguyên.
 *
 * VÒNG 44 (F3): chọn vùng trực tiếp trên canvas — chạm lên vùng đã vẽ
 * thì chọn đúng vùng đó (vùng chồng lấn thì chọn vùng trên cùng = vùng
 * vẽ sau), chạm chỗ trống thì bỏ chọn; vùng đã chọn tô sáng trên ảnh và
 * có nút Xoá / chỉnh cỡ ô ngay tại chỗ. Panel đồng bộ vùng chọn với
 * Editor qua props mosaicSelectedId (Editor là nguồn thật duy nhất) nên
 * panel hiện đúng vùng đang chọn mà không cần mở danh sách.
 *
 * Che vùng bằng pixel hoá chạy trên máy, KHÔNG phải AI — panel ghi rõ.
 * Vùng lưu trong state.mosaicTool.regions (toạ độ tương đối 0..1 của khung
 * stage, đa giác lưu thêm `points`) nên undo/redo theo sẵn của EditState;
 * bản ghi cũ không có field vẫn mở được (normalizeState cho mặc định rỗng,
 * vùng đa giác thiếu points thì suy ra từ bbox).
 * VÒNG 45 (F7): đang chạm dở đa giác Tam giác/Tự do mà chạm vào vùng
 * đã có thì chọn vùng đó + TẠM DỪNG vẽ (điểm đã chạm được giữ, bấm
 * “Tiếp tục vẽ” trên ảnh để vẽ tiếp — lần chạm sau đó là điểm đa giác
 * dù nằm trong vùng đã có). Kéo-thả trực tiếp trên vùng đã chọn để
 * dời vùng (pixel hoá dời theo vị trí mới); kéo quá nhỏ thì vẫn là
 * chạm-chọn. Chạm gần điểm đầu vẫn khép đa giác như cũ.
 * VÒNG 46 (F5): đang TẠM DỪNG vẽ mà chạm gần điểm đầu (< 0,03, tự do
 * ≥ 3 điểm) thì KHÉP đa giác luôn, không cần bấm “Tiếp tục vẽ” trước
 * (chạm vào vùng đã có mà xa điểm đầu thì vẫn chỉ chọn vùng + giữ
 * tạm dừng như V45). Thanh tác vụ nổi đặt trên vùng nếu đủ chỗ,
 * không thì xuống dưới vùng (đo chiều cao thanh thật), nên không còn
 * phủ lên vùng và nuốt chạm vào vùng như V45.
 * VÒNG 47 (F5): vùng cao gần kín cả stage (cả 2 phía đều không đủ
 * chỗ đặt thanh đầy đủ) thì thanh THU GỌN thành nút `⋯` đặt lệch
 * ngang ra ngoài vùng nên không phủ lên vùng; bấm `⋯` thì mở rộng
 * lại thanh đầy đủ (lúc đó thanh phủ 1 phần vùng — người dùng tự
 * chọn), bấm `⋯` trên thanh đầy đủ thì thu gọn lại. Đang TẠM DỪNG
 * mà chạm (tap, kéo < 0,01) gần điểm đầu thì khép như V46, nhưng
 * KÉO (di chuyển ≥ 0,01) bắt đầu từ điểm gần điểm đầu thì DỜI vùng
 * (không khép) — sửa giới hạn V46.
 * VÒNG 48 (F5): sửa nợ V47 — vùng phủ kín cả chiều ngang thì nút
 * `⋯` giờ đặt vào khe dọc trên/dưới vùng (nút chỉ 28px, nhỏ hơn
 * thanh đầy đủ nên khe dọc có thể vừa dù thanh không vừa — Editor
 * truyền cỡ thật của nút); vùng phủ kín gần hết stage thì nút quét
 * dọc 4 mép stage chọn chỗ không che đỉnh nào của vùng (nút có thể
 * đè lên 1 mép nhỏ của vùng nhưng không che điểm chạm).
 * VÒNG 49 (F5): TRẢ NỢ V48 — vùng kín gần hết stage thì nút `⋯`
 * giờ quét 4 mép stage chọn chỗ KHÔNG GIAO HÌNH THẬT của vùng
 * (không chỉ không che đỉnh: đa giác lõm/tam giác nhỏ hơn khung bao
 * nên nút nằm trong khung vẫn có thể không chạm vùng); khi nút 28px
 * không còn chỗ nào không giao thì nút THU NHỎ theo bậc 28→24→20→
 * 16px (không xuống 12px — quá nhỏ để bấm), lấy cỡ đầu tiên đặt
 * được mà không giao vùng.
 * VÒNG 50 (F5): TRẢ NỢ V49 — trong ảnh không còn chỗ nào không giao
 * (khe mọi phía < 16px) thì nút `⋯` đặt NGOÀI ảnh, vào khoảng trống
 * quanh ảnh (lề đo thật, nút giữ nguyên 28px, lề hẹp thì thu nhỏ
 * tới 16px); nút 12px cứu thêm được 316/690 case nhưng dưới cỡ chạm
 * tối thiểu nên không dùng. Nút đã đặt theo vùng nên kéo dời vùng
 * thì nút dời theo (tính lại vị trí mỗi lần vùng đổi).
 * VÒNG 51 (F5): TRẢ NỢ V50 (phần còn lại) — khoảng trống quanh ảnh
 * cũng hẹp (lề mọi phía < 20px, vd. đang zoom to) thì nút `⋯` BÁM
 * MÉP ảnh: thò ra ngoài đúng bằng lề còn lại, phần trong ảnh chỉ còn
 * dải mỏng `cỡ nút − lề` nên vẫn không giao vùng khi `cỡ nút ≤ lề +
 * khe phía đó` (thử xen kẽ 28→24→20→16px, mỗi cỡ: ngoài-khe-0 trước
 * rồi bám mép); đo thật trên lưới nợ 690 × lề: cứu 19.753/31.740
 * combo (62,2%), trong đó 6.663 combo giữ nút ≥ 24px. Nút ngoài-khe-0
 * vẫn kiểm tra giao thật — vùng tự do có cạnh đúng mép ảnh thì nút
 * chạm mép cũng tính là giao (đo thử lần đầu: 484 ca tưởng cứu được
 * hoá ra vẫn giao, đã sửa).
 * VÒNG 52 (F5): TRẢ NỢ V51 (2 hành vi ở zoom to) — (a) thanh đầy đủ
 * sau khi bấm `⋯` mà tràn khỏi vùng nhìn thấy thì được kẹp về trong
 * container (đo rect thật sau khi mở rộng; thanh rộng hơn container
 * thì căn mép phải để nút thu gọn `⋯` ở cuối thanh vẫn bấm được);
 * (b) nút `⋯` ở mép ảnh mà nằm ngoài vùng nhìn thấy (vd. zoom to
 * tới mức mép trên ảnh tràn khỏi khung) thì được kẹp vào trong phần
 * ảnh nhìn thấy được — kẹp chỉ đổi vị trí hiển thị, không đổi quyết
 * định đặt nút (nút fallback vẫn giao vùng như trước khi lề+khe ≤
 * 16px, chỉ là giờ bấm được bằng chuột thật).
 * VÒNG 53 (F5): QUYẾT ĐỊNH X81 — bước 4: khi lề + khe mọi phía vẫn
 * không đủ cho nút 16px (11.987/31.740 combo còn lại sau V51) thì nút
 * `⋯` được che một phần vùng CÓ KIỂM SOÁT: chọn vị trí chồng lấn
 * NHỎ NHẤT (thử cỡ 28→24→20→16px, cỡ lớn nhất trước), không che
 * điểm chạm nào của vùng, diện tích che ≤ 256px² (= 1 nút 16×16,
 * ≤ 0,333% diện tích vùng). Đo thật trên lưới nợ V51: cứu
 * 11.987/11.987 combo (100%) — 16px: 404, 20px: 6.030, 24px: 5.553
 * combo; chồng lấn ở cỡ đã chọn p50 192px² / max 256px² (fallback
 * V49 cũ: nút 28px che trung vị 448px², max 784px²). Hướng nút nhỏ
 * hơn 16px bị loại: bậc 12px chỉ cứu 7.942/11.987 (66,3%) và vi
 * phạm WCAG 2.5.8 (tối thiểu 24×24 CSS px; ngoại lệ Spacing đạt
 * 0/7.942). Trước V53, nút `⋯` 28px đành nằm ở mép ảnh, đặt tại chỗ không che đỉnh nào của vùng (có thể đè lên 1 mép nhỏ của vùng) — nay
 * bước 4 thay bằng nút nhỏ hơn đặt tại chỗ chồng lấn nhỏ nhất (X81 Đầy đủ).
 * VÒNG 54 (F5): bước 4 tính cả chồng lấn sau kẹp V52 theo cửa sổ
 * hiện tại, ưu tiên không che điểm chạm sau kẹp. Nếu không có nghiệm
 * A+ thì thử A (vẫn giữ trần, nới điều kiện điểm chạm sau kẹp), rồi
 * mới dùng vị trí V53 khi cả A không có nghiệm.
 * GIỚI HẠN (ghi rõ): vùng chồng lấn — xoá 1 vùng không khôi phục đúng
 * pixel gốc trong phần giao (hành vi từ V42 giữ nguyên); dời vùng
 * chồng lấn cũng vậy — phần giao sau khi dời được pixel hoá lại từ
 * ảnh đã có vùng kia, không phải từ ảnh gốc. Vùng phủ kín tới mức khe
 * mọi phía < 16px VÀ ảnh lấp kín cả khung quanh nó (không còn khoảng
 * trống nào quanh ảnh, vd. đang zoom to) tới mức lề + khe mọi phía
 * vẫn không đủ cho nút 16px — vùng tự do phủ kín tới tận mép ảnh thì
 * nút chạm mép cũng tính là giao — thì không chỗ nào đặt được nút mà
 * không giao vùng — bước 4 (V53) đặt nút tại chỗ chồng lấn nhỏ nhất
 * (không che điểm chạm, diện tích che ≤ 256px²) thay vì nút 28px ở
 * mép ảnh như trước.
 * Thanh đầy đủ sau khi bấm `⋯` mở rộng thì phủ 1 phần vùng cao gần
 * kín stage (người dùng tự chọn khi bấm mở rộng).
 * Lần đầu chọn vùng cao thì thanh dùng chiều cao mặc định 0,085 để
 * quyết định thu gọn; sau khi mở rộng 1 lần thì đo chiều cao thật.
 */
import { useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import type { MosaicRegion, MosaicShape } from '../../../lib/engine/types';
import { convertRegionShape } from '../../../lib/engine/mosaicTool';

const SHAPES: { key: MosaicShape; label: string; hint: string }[] = [
  {
    key: 'rect',
    label: 'Chữ nhật',
    hint: 'Kéo 1 hình chữ nhật trên ảnh để che vùng đó bằng pixel hoá.',
  },
  {
    key: 'ellipse',
    label: 'Ellipse',
    hint: 'Kéo 1 khung trên ảnh để che vùng ellipse trong khung đó.',
  },
  {
    key: 'triangle',
    label: 'Tam giác',
    hint: 'Kéo để tạo tam giác nội tiếp khung kéo, hoặc chạm 3 điểm trên ảnh để tạo tam giác theo 3 điểm đó.',
  },
  {
    key: 'free',
    label: 'Tự do',
    hint: 'Chạm nhiều điểm trên ảnh để tạo đa giác (tối thiểu 3 điểm) — chạm gần điểm đầu để khép, hoặc bấm “Hoàn tất đa giác” trên ảnh; hoặc kéo 1 đường bao tự do rồi thả tay để khép.',
  },
];

export default function MosaicToolPanel({ state, patch, begin, end, mosaicSelectedId, setMosaicSelectedId }: PanelProps) {
  const mt = state.mosaicTool ?? { regions: [], shape: 'rect' as MosaicShape, block: 16 };
  const regions = mt.regions ?? [];
  // VÒNG 44 (F3): vùng chọn đồng bộ với Editor (chạm trực tiếp trên
  // canvas). Editor truyền mosaicSelectedId là nguồn thật; panel giữ
  // state cục bộ chỉ làm dự phòng khi prop không được truyền.
  const [localSelectedId, setLocalSelectedId] = useState<string | null>(null);
  const selectedId = mosaicSelectedId !== undefined ? mosaicSelectedId : localSelectedId;
  const setSelectedId = (id: string | null) => {
    setLocalSelectedId(id);
    setMosaicSelectedId?.(id);
  };
  const selected = regions.find((r) => r.id === selectedId) ?? null;

  const update = (value: Partial<typeof mt>) => {
    patch({ mosaicTool: { ...mt, ...value } });
  };

  const updateRegion = (id: string, value: Partial<MosaicRegion>) => {
    patch({
      mosaicTool: {
        ...mt,
        regions: regions.map((r) => (r.id === id ? { ...r, ...value } : r)),
      },
    });
  };

  const deleteRegion = (id: string) => {
    begin();
    patch({ mosaicTool: { ...mt, regions: regions.filter((r) => r.id !== id) } });
    if (selectedId === id) setSelectedId(null);
    end();
  };

  const shapeLabel = (s: MosaicShape) => SHAPES.find((x) => x.key === s)?.label ?? 'Chữ nhật';
  const regionLabel = (r: MosaicRegion) => {
    const base = `${shapeLabel(r.shape)} · ô ${r.block}px`;
    if ((r.shape === 'triangle' || r.shape === 'free') && r.points) return `${base} · ${r.points.length} điểm`;
    return base;
  };
  const activeHint = SHAPES.find((x) => x.key === mt.shape)?.hint ?? SHAPES[0]!.hint;

  return (
    <div>
      <GroupTitle>Khảm — che vùng</GroupTitle>
      <p className="mb-2 text-[11px] leading-snug text-text-dark/70">
        {activeHint} Che vùng bằng pixel hoá, không phải AI.
      </p>

      <div className="mb-2 flex flex-wrap gap-2">
        {SHAPES.map((s) => (
          <button
            key={s.key}
            type="button"
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              mt.shape === s.key ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
            }`}
            onClick={() => {
              // VÒNG 76 (feat): đổi dạng vùng khảm là 1 thay đổi rời — 1 mục undo.
              begin();
              update({ shape: s.key });
              end();
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      <Slider
        label="Cỡ ô pixel"
        value={mt.block}
        min={8}
        max={64}
        step={1}
        onStart={begin}
        onEnd={end}
        onChange={(v) => update({ block: Math.round(v) })}
        format={(v) => `${Math.round(v)}px`}
      />
      <p className="mb-3 text-[11px] text-text-dark/60">
        Ô càng lớn càng che kỹ (càng ít chi tiết lộ ra). Vùng lưu theo toạ
        độ tương đối của khung ảnh nên đổi cỡ ảnh không lệch vùng.
      </p>

      {regions.length === 0 ? (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Chưa có vùng nào — kéo hoặc chạm trên ảnh để tạo vùng khảm đầu tiên.
        </p>
      ) : (
        <>
          <GroupTitle>Danh sách vùng ({regions.length})</GroupTitle>
          <p className="mb-2 text-[11px] text-text-dark/60">
            Chạm trực tiếp lên vùng trên ảnh để chọn — vùng chồng lấn thì
            chọn vùng trên cùng (vẽ sau); chạm chỗ trống để bỏ chọn. Kéo
            thả ngay trên vùng đã chọn để dời vùng (pixel hoá dời theo).
            Đang chạm dở đa giác mà chạm vào vùng đã có thì chọn vùng đó
            và tạm dừng vẽ — bấm “Tiếp tục vẽ” trên ảnh để vẽ tiếp, điểm
            đã chạm vẫn giữ; đang tạm dừng mà chạm gần điểm đầu thì khép
            đa giác luôn, không cần bấm “Tiếp tục vẽ” trước; nhưng đang
            tạm dừng mà KÉO (di chuyển ≥ 0,01) từ điểm gần điểm đầu thì
            dời vùng chứ không khép — chỉ chạm (tap, kéo &lt; 0,01) gần
            điểm đầu mới khép. Thanh nổi của vùng đã chọn đặt trên vùng
            nếu đủ chỗ, không thì xuống dưới vùng nên không che điểm chạm
            trong vùng; vùng cao gần kín cả ảnh thì thanh thu gọn thành
            nút `⋯` đặt ra ngoài vùng (khe dọc trên/dưới nếu còn đủ chỗ
            cho nút, không thì lệch ngang ra ngoài vùng), bấm `⋯`
            để mở rộng lại thanh đầy đủ (lúc đó thanh phủ 1 phần vùng).
            Vùng đã chọn tô sáng trên ảnh, có nút Xoá / chỉnh cỡ ô ngay
            tại chỗ. Vùng phủ kín gần hết ảnh thì nút `⋯` quét 4 mép
            ảnh chọn chỗ không giao hình thật của vùng (đa giác lõm hay
            tam giác nhỏ hơn khung bao nên nút vẫn có chỗ đặt mà không
            chạm vùng); khi nút 28px không còn chỗ nào không giao thì
            nút thu nhỏ xuống tới 16px để đặt vừa chỗ trống; không còn
            chỗ nào trong ảnh thì nút dời ra ngoài ảnh (vào khoảng
            trống quanh ảnh), giữ nguyên 28px (khoảng trống hẹp thì
            thu nhỏ tới 16px), kéo dời vùng thì nút dời theo. Khoảng
            trống quanh ảnh cũng hẹp (vd. đang zoom to) thì nút bám vào
            mép ảnh — thò ra ngoài đúng bằng khoảng trống còn lại, chỉ
            che một dải mỏng ở mép ảnh mà không chạm vùng. Đang zoom to
            mà thanh đầy đủ hay nút `⋯` tràn khỏi vùng nhìn thấy thì
            được kẹp về trong vùng nhìn thấy để bấm được bằng chuột
            thật (thanh rộng hơn khung thì căn mép phải để nút thu gọn
            vẫn thấy được). Giới hạn:
            xoá 1 vùng trong phần chồng lấn không khôi phục đúng pixel
            gốc ở phần giao (hành vi từ V42 giữ nguyên); chỉ khi vùng
            phủ kín tới mức khe mọi phía &lt; 16px VÀ ảnh lấp kín cả
            khung quanh nó (không còn khoảng trống nào quanh ảnh, vd.
            đang zoom to) tới mức khoảng trống + khe mọi phía vẫn không
            đủ cho nút 16px — vùng tự do phủ kín tới tận mép ảnh thì
            nút chạm mép cũng tính là giao — thì nút `⋯` được đặt tại
            chỗ chồng lấn nhỏ nhất (không che điểm chạm nào của vùng,
            diện tích che ≤ 256px², tức không quá 1 nút 16×16).
          </p>
          <div className="mb-2 flex flex-col gap-1">
            {regions.map((r, i) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(selectedId === r.id ? null : r.id)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-[11px] font-semibold ${
                  selectedId === r.id ? 'border-pink-400 bg-pink-50 text-pink-600' : 'border-pink-100 bg-white text-text-dark'
                }`}
              >
                <span>
                  Vùng {i + 1} · {regionLabel(r)}
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteRegion(r.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                      deleteRegion(r.id);
                    }
                  }}
                  className="rounded-full bg-pink-100 px-2 py-0.5 text-pink-600"
                >
                  Xoá
                </span>
              </button>
            ))}
          </div>

          {selected && (
            <div className="mb-2 rounded-xl border border-pink-100 bg-white p-2">
              <div className="mb-2 flex flex-wrap gap-2">
                {SHAPES.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                      selected.shape === s.key ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
                    }`}
                    onClick={() => {
                      // VÒNG 76 (feat): đổi dạng vùng đã chọn là 1 thay đổi rời.
                      begin();
                      const converted = convertRegionShape(selected, s.key);
                      updateRegion(selected.id, converted);
                      end();
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <p className="mb-2 text-[11px] text-text-dark/60">
                Đổi dạng vùng giữ nguyên khung bao; sang Tam giác/Tự do thì
                lấy đỉnh từ khung (hoặc giữ đỉnh cũ nếu có).
              </p>
              <Slider
                label="Cỡ ô vùng đã chọn"
                value={selected.block}
                min={8}
                max={64}
                step={1}
                onStart={begin}
                onEnd={end}
                onChange={(v) => updateRegion(selected.id, { block: Math.round(v) })}
                format={(v) => `${Math.round(v)}px`}
              />
              <button
                type="button"
                className="mt-1 rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white"
                onClick={() => deleteRegion(selected.id)}
              >
                Xoá vùng đã chọn
              </button>
            </div>
          )}

          <button
            type="button"
            className="mb-2 rounded-full bg-pink-100 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
            onClick={() => {
              begin();
              patch({ mosaicTool: { ...mt, regions: [] } });
              setSelectedId(null);
              end();
            }}
          >
            Xoá hết {regions.length} vùng
          </button>
        </>
      )}
    </div>
  );
}
