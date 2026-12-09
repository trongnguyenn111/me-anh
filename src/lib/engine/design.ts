/* Thiết kế poster — VÒNG 41 (F5) + VÒNG 43 (F4: thêm 3 bố cục)
 * + VÒNG 45 (F4: thêm 2 bố cục — thiệp sinh nhật, poster du lịch)
 * + VÒNG 46 (F2: thêm 2 bố cục — menu quán cà phê, thiệp cảm ơn;
 *   kiểm chứng headless Chromium 2 bố cục V45).
 * + VÒNG 48 (F2: thêm 2 bố cục — banner Bật Flash, photobooth 4 khung;
 *   kiểm chứng headless Chromium 2 bố cục V47 newyear/album bằng font
 *   thật; trả nợ tofu V47 — xem TOFU-V48 ở cuối file).
 * + VÒNG 49 (F2: thêm 2 bố cục — Trước/Sau chia đôi, lưới 9 ô;
 *   kiểm chứng headless Chromium 2 bố cục V48 flash/photobooth bằng
 *   font thật).
 * + VÒNG 50 (F2: thêm 2 bố cục — cắt ảnh dài 3 dải, ghép đôi 2 ảnh;
 *   kiểm chứng headless Chromium 2 bố cục V49 beforeafter/ninegrid
 *   bằng font thật).
 * + VÒNG 51 (F2: thêm 2 bố cục — ghép 4 ô 2×2, ghép tự do 2 khung
 *   lệch nhau; kiểm chứng headless Chromium 2 bố cục V50
 *   longstrip/diptych bằng font thật).
 * + VÒNG 52 (F2: thêm 2 bố cục — ghép 6 ô 3×2, trang in ảnh ID 2×2;
 *   kiểm chứng headless Chromium 2 bố cục V51 quadgrid/freestyle
 *   bằng font thật).
 * + VÒNG 53 (F3: sửa Story 9:16 để trống lớn — kéo dài vùng ảnh
 *   lấp đầy chiều cao ở 15 bố cục, căn giữa khối ở ninegrid +
 *   idsheet (ô không kéo dài được); chỉ đổi ở poster cao H/W ≥
 *   1,6, cỡ 4:5 giữ nguyên y hệt; ghi rõ idsheet là tính năng
 *   bản PC, không phải app mobile).
 *
 * Meitu có mục "Thiết kế" (MEITU-COMPARISON-39 §2, nguồn thứ cấp A08):
 * chỉ xác minh được TÊN mục, chức năng cụ thể CHƯA xác minh. Bản Mê Ảnh
 * KHÔNG nhận đây là mẫu gốc Meitu — đây là 22 bố cục poster TỔNG HỢP,
 * dựng lại từ hạ tầng sẵn có của app (texttemplates.ts: font + mẫu chữ,
 * templates.ts: cover-fit + roundRect) với ảnh đang sửa làm vùng ảnh.
 * Panel ghi rõ: "mẫu thiết kế tổng hợp — không phải mẫu gốc Meitu".
 * Riêng 2 bố cục V48 dựng THEO BỐ CỤC ĐÃ XÁC MINH từ Meitu thật (không
 * phải mẫu gốc): banner "Bật Flash" theo banner trang chủ Meitu thật
 * (ảnh A06: chữ lớn + dòng "Bắt trọn khoảnh khắc" + nút pill trắng
 * "Thử ngay" — xem work/meitu-screenshots-20261208/06-home-banner.jpg
 * và MEITU-COMPARISON-39 §2); photobooth 4 khung theo bố cục
 * photobooth của Meitu (AI Art — Photo Booth 4 khung, rồi
 * gắn AI Live — nguồn chính thức IG @meitu.app, xem
 * meitu-official-features.md A11). Chỉ mượn BỐ CỤC (ảnh + chữ + nút/
 * khung), mọi màu/chữ/vị trí cụ thể là tự dựng và đo thật bằng harness.
 *
 * Bố cục (tỉ lệ theo W/H của poster, nên cả 2 cỡ xuất đều dùng được):
 *  - quote:    ảnh trên 60% + tiêu đề lớn + dòng phụ dưới.
 *  - portrait: ảnh lớn 76% + tên/tiêu đề dưới.
 *  - promo:    ảnh 52% + khung viền accent chứa tiêu đề + dòng phụ (khung giá).
 *  - sale:     ảnh 50% + dải tiêu đề đỏ nổi bật + dòng phụ dưới (V43).
 *  - greeting: ảnh khung viền đôi lùi vào + tiêu đề/dòng phụ dưới (V43).
 *  - showcase: ảnh phủ kín toàn poster + chữ trái dưới nền mờ (V43).
 *  - birthday: ảnh 50% + 3 bóng bay tròn ở góc trên ảnh + hàng confetti
 *    + tiêu đề/dòng phụ dưới (V45).
 *  - travel:   ảnh phủ 62% trên + chip "CHECK-IN" + tiêu đề/dòng phụ
 *    + dải accent sát đáy poster (V45).
 *  - cafe:     ảnh 50% + gạch accent + tiêu đề/dòng phụ + 3 hạt cà phê
 *    tròn màu nâu sát đáy poster (V46).
 *  - thanks:   ảnh 52% khung viền accent + tiêu đề + dòng phụ trên dải
 *    ruy-băng accent full-width (V46).
 *  - newyear:  ảnh 50% + 3 ngôi sao vàng ở góc trên ảnh + tiêu đề/
 *    dòng phụ + dải vàng sát đáy poster (V47).
 *  - album:    ảnh 55% + 3 cột equalizer + tiêu đề/dòng phụ (V47).
 *  - flash:    ảnh 52% + tiêu đề/dòng phụ + nút pill "THỬ NGAY" dưới
 *    (V48; bố cục theo banner "Bật Flash" trang chủ Meitu thật, A06).
 *  - photobooth: ảnh chia 4 khung dọc (cùng 1 ảnh nguồn) tách bởi
 *    viền trắng + tiêu đề/dòng phụ dưới (V48; theo template
 *    photobooth 4 khung của Meitu, IG chính thức @meitu.app).
 *  - beforeafter: ảnh chia 2 nửa dọc — nửa trái giữ nguyên, nửa phải
 *    sáng hơn (mô phỏng "sau") + đường chia trắng + nhãn "AFTER" ở
 *    góc trên nửa phải + tiêu đề/dòng phụ dưới (V49; theo banner
 *    Before/After trang chủ Meitu thật, ảnh A06: ảnh chia đôi, nửa
 *    phải có nhãn trắng "After" chữ đen).
 *  - ninegrid: ảnh cắt thành 9 ô vuông (3×3, cùng 1 ảnh nguồn, ghép
 *    lại thành đúng ảnh gốc) tách bởi viền trắng + tiêu đề/dòng phụ
 *    dưới (V49; theo tính năng cắt 9 ô của Meitu — Image Slicing,
 *    xem meitu-official-features.md P6, nguồn thứ cấp S3/S4).
 *  - longstrip: ảnh cắt thành 3 dải ngang (cùng 1 ảnh nguồn, ghép
 *    lại thành đúng ảnh gốc) chạm mép trái/phải poster, tách bởi
 *    khe trắng mỏng + tiêu đề/dòng phụ dưới (V50; theo tính năng
 *    cắt ảnh dài của Meitu — Image Slicing, cùng nguồn P6 như
 *    ninegrid: ninegrid là nửa "9 ô", đây là nửa "cắt ảnh dài").
 *    Khác photobooth: không có hộp trắng bao ngoài, dải chạm mép
 *    poster, 3 dải thay vì 4 khung.
 *  - diptych: ảnh chia 2 khung cạnh nhau (cùng 1 ảnh nguồn, ghép
 *    lại thành đúng ảnh gốc) trong hộp trắng, tách bởi viền trắng
 *    + tiêu đề/dòng phụ dưới (V50; theo Collage Maker của Meitu —
 *    O2 Google Play chính thức: ghép ảnh với layout; S1 Wikipedia:
 *    collage tối đa 9 ảnh; bố cục ghép 2 ảnh là dạng lưới ghép cơ
 *    bản của tính năng này). Khác beforeafter: 2 khung tách rời
 *    trong hộp trắng, không đường chia, không nhãn, không phủ sáng.
 *  - quadgrid: ảnh cắt thành 4 ô (2×2, cùng 1 ảnh nguồn, ghép lại
 *    thành đúng ảnh gốc) trong hộp chữ nhật đứng, tách bởi viền
 *    trắng + tiêu đề/dòng phụ dưới (V51; theo Collage Maker của
 *    Meitu — 1 trong 4 loại collage của S1 Wikipedia:
 *    "template" — "Template integrates photos in a vertical
 *    rectangle tightly... different templates according to
 *    number of photos inserted"; bố cục 4 ô là dạng template cơ
 *    bản cho 4 ảnh của tính năng này). Khác ninegrid: 4 ô thay vì
 *    9 ô, hộp chữ nhật đứng thay vì hộp vuông.
 *  - freestyle: ảnh chia 2 khung đặt TỰ DO trên nền poster (không
 *    xếp lưới, không hộp trắng bao ngoài): khung trái-trên và
 *    khung phải-dưới lệch nhau, chồng nhẹ lên nhau, mỗi khung có
 *    viền trắng riêng + tiêu đề/dòng phụ dưới (V51; theo Collage
 *    Maker của Meitu — dạng "freestyle" trong 4 loại collage của
 *    S1 Wikipedia: "Freestyle separates photos on a background
 *    freely"). Khác diptych: 2 khung không bằng hàng, không trong
 *    hộp chung, đặt lệch chéo trên nền.
 *  - sixgrid: ảnh cắt thành 6 ô (3×2, cùng 1 ảnh nguồn, ghép lại
 *    thành đúng ảnh gốc) trong hộp trắng, tách bởi viền trắng
 *    + tiêu đề/dòng phụ dưới (V52; theo dạng "template" trong 4 loại
 *    collage của S1 Wikipedia — "Template integrates photos in a
 *    vertical rectangle tightly... different templates according to
 *    number of photos inserted", tối đa 9 ảnh; bố cục 6 ô là dạng
 *    template khác cho 6 ảnh của cùng tính năng — xem thêm usawire
 *    18/10/2025: "Template puzzle: Multiple layout templates are
 *    preset"). Khác quadgrid: 6 ô thay vì 4 ô, 3 cột × 2 hàng.
 *  - idsheet: 4 ảnh ID giống hệt nhau (cùng 1 ảnh nguồn, mỗi ô là
 *    ảnh đầy đủ tỉ lệ 3:4) xếp 2×2 trên tờ trắng + tiêu đề/dòng phụ
 *    dưới (V52; theo tính năng Smart ID Photo — tự xếp trang in,
 *    xem meitu-official-features.md P11, nguồn thứ cấp S4
 *    changelog bản PC — đây là tính năng BẢN PC, KHÔNG phải app
 *    mobile, đã ghi rõ trong code + panel từ V53). Khác quadgrid: 4 ô là 4 bản đầy đủ giống
 *    nhau (đúng bản chất tờ in ảnh ID), không phải 4 mảnh ghép
 *    thành 1 ảnh; ô đứng tỉ lệ 3:4, tờ trắng rộng hơn cụm ảnh.
 *
 * Nền lưu dạng structured { kind, colors, angle } — KHÔNG parse chuỗi CSS
 * linear-gradient lúc chạy (dễ sai regex với rgba/stop %; góp ý review
 * Kado run 20261208-194349, đã kiểm chứng bằng harness: gradient vẽ ra
 * pixel đầu/cuối khác nhau đúng hướng).
 * Góc gradient theo quy ước CSS: 0deg = lên trên, 90deg = sang phải,
 * 135deg = xuống-phải. Chữ wrap theo TỪ (tiếng Việt có dấu đo đúng bằng
 * measureText); từ đơn dài hơn maxWidth mới cắt theo ký tự.
 * Bố cục mới (V43) giới hạn số dòng tiêu đề/dòng phụ (co chữ nhỏ dần)
 * để chữ dài không tràn khỏi khung poster theo chiều dọc.
 * V44 (F7 — trả nợ V43): nhãn SALE ở bố cục sale thành field nhập được
 * (mức giảm + kiểu nhãn + vị trí 4 góc); mức giảm trống thì ẩn nhãn;
 * chữ quá dài thì co nhỏ dần, còn quá dài thì cắt có dấu … (xem
 * fitSaleBadgeText). Nhãn chỉ vẽ ở bố cục sale, trong vùng ảnh.
 * V45 (F4): thêm bố cục birthday + travel. Cả hai chỉ dùng primitive
 *  đã có trong StubCtx harness (fillRect/arc/fillText/drawImage) nên
 *  đo pixel thật được ở Node; bóng bay + confetti + chip CHECK-IN +
 *  dải đáy đều có helper hình học riêng (birthdayBalloons,
 *  birthdayConfettiRects, travelChipRect, travelBottomBar) để harness
 *  đo đúng vị trí/màu mà không đoán mò.
 * V46 (F2): thêm bố cục cafe + thanks, cùng quy ước — chỉ primitive
 *  StubCtx (fillRect/arc/fillText/drawImage); hạt cà phê + dải ruy-băng
 *  có helper riêng (cafeBeans, cafeRuleRect, thanksBandRect). Kiểm
 *  chứng headless Chromium 2 bố cục V45 (birthday, travel) bằng font
 *  thật Be Vietnam Pro (xem browser-v46-f2.mjs): bóng bay đúng màu/vị
 *  trí, confetti đủ 7 ô, chip CHECK-IN, dải đáy — trên PNG xuất thật.
 * V47 (F2): thêm bố cục newyear + album, cùng quy ước — chỉ primitive
 *  StubCtx (fillRect/arc/fillText/drawImage); ngôi sao + dải vàng đáy
 *  (newyear) và cột equalizer (album) có helper riêng (newyearStars,
 *  newyearBottomStrip, albumBars). Kiểm chứng headless Chromium 2 bố
 *  cục V46 (cafe, thanks) bằng font thật Be Vietnam Pro (xem
 *  browser-v47-f2.mjs): hạt cà phê đúng màu/vị trí sát đáy, dải
 *  ruy-băng chứa dòng phụ — trên PNG xuất thật.
 * V48 (F2): thêm bố cục flash + photobooth, cùng quy ước — chỉ
 *  primitive StubCtx; nút CTA pill (flash) và 4 khung + viền trắng
 *  (photobooth) có helper riêng (flashCtaRect, photoboothFrames).
 *  Trả nợ tofu V47: đo bằng headless Chromium với font thật — chữ
 *  tiêu đề newyear/album/cafe/thanks trên PNG xuất thật đều là chữ
 *  thật đúng dấu tiếng Việt (xem browser-v48-f2.mjs + f2-report.md);
 *  ô tofu trong evidence Node chỉ là glyph khối của StubCtx, KHÔNG
 *  phải lỗi app — không sửa code vì chuyện này.
 * V49 (F2): thêm bố cục beforeafter + ninegrid, cùng quy ước — chỉ
 *  primitive StubCtx (fillRect/fillText/drawImage 9 tham số); đường
 *  chia + nhãn AFTER (beforeafter) và 9 ô vuông + viền trắng
 *  (ninegrid) có helper riêng (beforeAfterSplit, beforeAfterChipRect,
 *  nineGridFrames). Nửa phải beforeafter sáng hơn bằng lớp phủ trắng
 *  mờ rgba(255,255,255,0.12) — StubCtx lẫn trình duyệt thật đều hoà
 *  alpha giống nhau nên đo được ở cả hai nơi. 9 ô ninegrid vẽ đúng
 *  từng phần 1/9 của ảnh gốc (cover-fit toàn vùng trong rồi cắt),
 *  không phải 9 bản sao ảnh đầy đủ.
 * V50 (F2): thêm bố cục longstrip + diptych, cùng quy ước — chỉ
 *  primitive StubCtx; 3 dải ngang + khe trắng (longstrip) và 2 khung
 *  + hộp trắng (diptych) có helper riêng (longStripFrames,
 *  diptychFrames). Cả hai đều vẽ đúng từng phần của ảnh gốc
 *  (cover-fit toàn vùng trong rồi cắt theo vị trí dải/khung), ghép
 *  lại thành đúng ảnh gốc, không phải bản sao. Dải cuối longstrip
 *  hấp thụ phần dư làm tròn (cao hơn các dải trước tối đa 2px) để
 *  vùng ảnh khép kín đúng imgH, không chừa vạch nền ở đáy.
 * V51 (F2): thêm bố cục quadgrid + freestyle, cùng quy ước — chỉ
 *  primitive StubCtx (fillRect/fillText/drawImage 9 tham số, KHÔNG
 *  dùng rotate/transform — StubCtx không có transform nên bố cục
 *  freestyle đặt khung lệch chéo bằng toạ độ, không xoay khung);
 *  4 ô 2×2 + hộp chữ nhật đứng (quadgrid) và 2 khung lệch chéo
 *  chồng nhẹ + viền trắng riêng (freestyle) có helper riêng
 *  (quadGridFrames, freestyleFrames). Cả hai đều vẽ đúng từng phần
 *  của ảnh gốc (cover-fit toàn vùng trong rồi cắt theo vị trí
 *  ô/khung), ghép lại thành đúng ảnh gốc, không phải bản sao.
 *  Khung sau của freestyle vẽ đè lên khung trước ở vùng chồng —
 *  phần khung trước bị che là đúng thiết kế ghép tự do, harness
 *  đo phần khung trước KHÔNG bị che để khẳng định pixel ảnh thật.
 * V52 (F2): thêm bố cục sixgrid + idsheet, cùng quy ước — chỉ
 *  primitive StubCtx (fillRect/fillText/drawImage 9 tham số);
 *  6 ô 3×2 trong hộp trắng (sixgrid) và 4 ảnh ID giống nhau tỉ lệ
 *  3:4 xếp 2×2 trên tờ trắng (idsheet) có helper riêng
 *  (sixGridFrames, idSheetFrames). Sixgrid vẽ đúng từng phần 1/6
 *  của ảnh gốc (cover-fit toàn vùng trong rồi cắt theo vị trí ô),
 *  ghép lại thành đúng ảnh gốc, không phải bản sao. Idsheet vẽ
 *  mỗi ô là ảnh đầy đủ (cover-fit từng ô) — 4 ô giống hệt nhau là
 *  ĐÚNG thiết kế tờ in ảnh ID, harness đo ô 0 vs ô 3 giống nhau
 *  (diff 0) để khẳng định, ngược với quadgrid/sixgrid.
 * V53 (F3): sửa Story 9:16 để trống lớn dưới tiêu đề (nợ V52).
 *  Chỉ poster cao (H/W ≥ 1,6) mới đổi hình học, cỡ 4:5 giữ nguyên
 *  y hệt: 15 bố cục kéo dài vùng ảnh lấp đầy chiều cao (photobooth,
 *  beforeafter, longstrip, diptych, quadgrid, freestyle, sixgrid +
 *  quote, portrait, sale, greeting, birthday, thanks, album,
 *  flash — xem storyFillHeight + posterTextFlowHeight); 2 bố cục
 *  căn giữa khối vì ô không kéo dài được (ninegrid ô vuông,
 *  idsheet ô 3:4 — xem storyCenteredY). Không thêm bố cục mới
 *  (không có bố cục mới nào đã xác minh). Idsheet ghi rõ là tính
 *  năng bản PC, không phải app mobile (xem idsheet + panel).
 * Guard: source rỗng (0×0) thì bỏ qua vùng ảnh, chỉ vẽ nền + chữ.
 */
import { fontFamily } from './texttemplates';

export type DesignLayoutId = 'quote' | 'portrait' | 'promo' | 'sale' | 'greeting' | 'showcase' | 'birthday' | 'travel' | 'cafe' | 'thanks' | 'newyear' | 'album' | 'flash' | 'photobooth' | 'beforeafter' | 'ninegrid' | 'longstrip' | 'diptych' | 'quadgrid' | 'freestyle' | 'sixgrid' | 'idsheet';

export interface DesignLayout {
  id: DesignLayoutId;
  label: string;
  desc: string;
  /** Tỉ lệ chiều cao vùng ảnh (0..1). */
  imgRatio: number;
  /** Cỡ tiêu đề theo tỉ lệ chiều rộng poster. */
  titleSize: number;
  /** Cỡ dòng phụ theo tỉ lệ chiều rộng poster. */
  subSize: number;
}

export const DESIGN_LAYOUTS: DesignLayout[] = [
  {
    id: 'quote',
    label: 'Poster trích dẫn',
    desc: 'Ảnh + tiêu đề lớn + dòng phụ',
    imgRatio: 0.6,
    titleSize: 0.085,
    subSize: 0.038,
  },
  {
    id: 'portrait',
    label: 'Poster chân dung',
    desc: 'Ảnh lớn + tên/tiêu đề dưới',
    imgRatio: 0.76,
    titleSize: 0.062,
    subSize: 0.034,
  },
  {
    id: 'promo',
    label: 'Poster khuyến mãi',
    desc: 'Ảnh + khung giá/tiêu đề',
    imgRatio: 0.52,
    titleSize: 0.075,
    subSize: 0.036,
  },
  {
    id: 'sale',
    label: 'Banner sale',
    desc: 'Ảnh + dải tiêu đề đỏ + dòng phụ',
    imgRatio: 0.5,
    titleSize: 0.08,
    subSize: 0.036,
  },
  {
    id: 'greeting',
    label: 'Thiệp chúc mừng',
    desc: 'Ảnh khung viền đôi + lời chúc',
    imgRatio: 0.52,
    titleSize: 0.07,
    subSize: 0.036,
  },
  {
    id: 'showcase',
    label: 'Bìa sản phẩm',
    desc: 'Ảnh phủ kín + chữ trên nền mờ',
    imgRatio: 1,
    titleSize: 0.075,
    subSize: 0.036,
  },
  {
    id: 'birthday',
    label: 'Thiệp sinh nhật',
    desc: 'Ảnh + bóng bay + lời chúc',
    imgRatio: 0.5,
    titleSize: 0.08,
    subSize: 0.036,
  },
  {
    id: 'travel',
    label: 'Poster du lịch',
    desc: 'Ảnh lớn + thẻ check-in',
    imgRatio: 0.62,
    titleSize: 0.075,
    subSize: 0.036,
  },
  {
    id: 'cafe',
    label: 'Menu quán cà phê',
    desc: 'Ảnh + tiêu đề + hạt cà phê',
    imgRatio: 0.5,
    titleSize: 0.08,
    subSize: 0.036,
  },
  {
    id: 'thanks',
    label: 'Thiệp cảm ơn',
    desc: 'Ảnh khung viền + dải cảm ơn',
    imgRatio: 0.52,
    titleSize: 0.075,
    subSize: 0.036,
  },
  {
    id: 'newyear',
    label: 'Thiệp chúc mừng năm mới',
    desc: 'Ảnh + ngôi sao + dải vàng đáy',
    imgRatio: 0.5,
    titleSize: 0.08,
    subSize: 0.036,
  },
  {
    id: 'album',
    label: 'Bìa album nhạc',
    desc: 'Ảnh + cột equalizer + tên album',
    imgRatio: 0.55,
    titleSize: 0.075,
    subSize: 0.036,
  },
  {
    id: 'flash',
    label: 'Banner Bật Flash',
    desc: 'Ảnh + tiêu đề + nút Thử ngay',
    imgRatio: 0.52,
    titleSize: 0.08,
    subSize: 0.036,
  },
  {
    id: 'photobooth',
    label: 'Photobooth 4 khung',
    desc: 'Ảnh 4 khung dọc + tiêu đề',
    imgRatio: 0.74,
    titleSize: 0.055,
    subSize: 0.03,
  },
  {
    id: 'beforeafter',
    label: 'Trước / Sau chia đôi',
    desc: 'Ảnh chia đôi + nhãn AFTER',
    imgRatio: 0.52,
    titleSize: 0.08,
    subSize: 0.036,
  },
  {
    id: 'ninegrid',
    label: 'Lưới 9 ô',
    desc: 'Ảnh cắt 9 ô vuông + tiêu đề',
    imgRatio: 0.66,
    titleSize: 0.055,
    subSize: 0.03,
  },
  {
    id: 'longstrip',
    label: 'Cắt ảnh dài',
    desc: 'Ảnh cắt 3 dải ngang + tiêu đề',
    imgRatio: 0.66,
    titleSize: 0.055,
    subSize: 0.03,
  },
  {
    id: 'diptych',
    label: 'Ghép đôi 2 ảnh',
    desc: '2 khung cạnh nhau + tiêu đề',
    imgRatio: 0.66,
    titleSize: 0.055,
    subSize: 0.03,
  },
  {
    id: 'quadgrid',
    label: 'Ghép 4 ô',
    desc: '4 ô 2×2 + tiêu đề',
    imgRatio: 0.66,
    titleSize: 0.055,
    subSize: 0.03,
  },
  {
    id: 'freestyle',
    label: 'Ghép tự do',
    desc: '2 khung lệch nhau + tiêu đề',
    imgRatio: 0.66,
    titleSize: 0.055,
    subSize: 0.03,
  },
  {
    id: 'sixgrid',
    label: 'Ghép 6 ô',
    desc: '6 ô 3×2 + tiêu đề',
    imgRatio: 0.66,
    titleSize: 0.055,
    subSize: 0.03,
  },
  {
    id: 'idsheet',
    label: 'Trang in ảnh ID',
    desc: '4 ảnh ID 3:4 giống nhau + tiêu đề',
    imgRatio: 0.66,
    titleSize: 0.055,
    subSize: 0.03,
  },
];

export interface DesignBackground {
  id: string;
  label: string;
  kind: 'solid' | 'gradient';
  colors: string[];
  /** Góc gradient (độ, quy ước CSS); nền đặc không dùng. */
  angle: number;
  /** true = nền tối (chữ trắng), false = nền sáng (chữ tối). */
  dark: boolean;
}

export const DESIGN_BACKGROUNDS: DesignBackground[] = [
  { id: 'sunset', label: 'Hoàng hôn', kind: 'gradient', colors: ['#F97316', '#DB2777'], angle: 135, dark: true },
  { id: 'ocean', label: 'Đại dương', kind: 'gradient', colors: ['#0EA5E9', '#6366F1'], angle: 135, dark: true },
  { id: 'forest', label: 'Rừng xanh', kind: 'gradient', colors: ['#059669', '#065F46'], angle: 135, dark: true },
  { id: 'ink', label: 'Mực đen', kind: 'solid', colors: ['#18181B'], angle: 0, dark: true },
  { id: 'cream', label: 'Kem sáng', kind: 'solid', colors: ['#FEF3C7'], angle: 0, dark: false },
  { id: 'paper', label: 'Giấy trắng', kind: 'solid', colors: ['#FAFAF9'], angle: 0, dark: false },
];

/** Trạng thái Thiết kế trong EditState (vòng 41). */
export interface DesignState {
  layout: DesignLayoutId;
  title: string;
  subtitle: string;
  bgId: string;
  /** Id font trong FONT_OPTIONS (texttemplates.ts): 'sans' | 'serif' | 'mono'. */
  fontId: string;
  /** Mức giảm trên nhãn SALE (bố cục sale, V44): vd '50%', 'GIẢM 50%',
   *  'MUA 1 TẶNG 1'. Chuỗi rỗng / chỉ khoảng trắng thì ẨN nhãn. */
  saleText: string;
  /** Kiểu nhãn SALE: 'circle' = tròn, 'square' = vuông, 'ribbon' = dải ngang. */
  saleShape: SaleBadgeShape;
  /** Góc đặt nhãn SALE trong vùng ảnh: 'tl' | 'tr' | 'bl' | 'br'. */
  saleCorner: SaleBadgeCorner;
}

export type SaleBadgeShape = 'circle' | 'square' | 'ribbon';
export type SaleBadgeCorner = 'tl' | 'tr' | 'bl' | 'br';

export const SALE_BADGE_SHAPES: { id: SaleBadgeShape; label: string }[] = [
  { id: 'circle', label: 'Tròn' },
  { id: 'square', label: 'Vuông' },
  { id: 'ribbon', label: 'Dải' },
];

export const SALE_BADGE_CORNERS: { id: SaleBadgeCorner; label: string }[] = [
  { id: 'tl', label: 'Trên-trái' },
  { id: 'tr', label: 'Trên-phải' },
  { id: 'bl', label: 'Dưới-trái' },
  { id: 'br', label: 'Dưới-phải' },
];

export const DEFAULT_DESIGN_STATE: DesignState = {
  layout: 'quote',
  title: 'KHOẢNH KHẮC',
  subtitle: 'Mê Ảnh',
  bgId: 'sunset',
  fontId: 'sans',
  saleText: 'GIẢM 50%',
  saleShape: 'square',
  saleCorner: 'tr',
};

export type DesignExportSizeId = '4:5' | 'story';

export interface DesignExportSize {
  id: DesignExportSizeId;
  label: string;
  w: number;
  h: number;
}

export const DESIGN_EXPORT_SIZES: DesignExportSize[] = [
  { id: '4:5', label: '4:5 — bài đăng', w: 1080, h: 1350 },
  { id: 'story', label: 'Story — 9:16', w: 1080, h: 1920 },
];

export function posterSize(sizeId: DesignExportSizeId): { w: number; h: number } {
  const found = DESIGN_EXPORT_SIZES.find((s) => s.id === sizeId);
  return found ? { w: found.w, h: found.h } : { w: 1080, h: 1350 };
}

export function designFileName(sizeId: DesignExportSizeId): string {
  return `me-anh-poster-${sizeId === '4:5' ? '4-5' : 'story'}.png`;
}

export function getDesignLayout(layoutId: DesignLayoutId): DesignLayout {
  return DESIGN_LAYOUTS.find((l) => l.id === layoutId) ?? DESIGN_LAYOUTS[0]!;
}

export function getDesignBackground(bgId: string): DesignBackground {
  return DESIGN_BACKGROUNDS.find((b) => b.id === bgId) ?? DESIGN_BACKGROUNDS[0]!;
}

/** Chuỗi CSS chỉ để tô ô swatch trong panel (không dùng để parse lúc vẽ). */
export function backgroundCss(bg: DesignBackground): string {
  if (bg.kind === 'gradient' && bg.colors.length >= 2) {
    return `linear-gradient(${bg.angle}deg, ${bg.colors.join(', ')})`;
  }
  return bg.colors[0] ?? '#888888';
}

function textColors(bg: DesignBackground): { title: string; sub: string } {
  return bg.dark
    ? { title: '#FFFFFF', sub: 'rgba(255,255,255,0.85)' }
    : { title: '#1F2937', sub: 'rgba(31,41,55,0.75)' };
}

/** Cover-fit kiểu templates.ts: cắt nguồn theo đúng khung đích, không méo. */
function drawCoverFit(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  if (source.width <= 0 || source.height <= 0 || width <= 0 || height <= 0) {
    return;
  }
  const scale = Math.max(width / source.width, height / source.height);
  const cropWidth = width / scale;
  const cropHeight = height / scale;
  const cropX = (source.width - cropWidth) / 2;
  const cropY = (source.height - cropHeight) / 2;
  ctx.drawImage(source, cropX, cropY, cropWidth, cropHeight, x, y, width, height);
}

/** Ngắt dòng theo từ; từ đơn dài hơn maxWidth thì cắt theo ký tự. */
export function wrapPosterText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  if (!text) return [];
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const lines: string[] = [];
  let current = '';
  const pushWord = (word: string): void => {
    // Từ dài hơn cả dòng: cắt theo ký tự cho vừa.
    if (ctx.measureText(word).width > maxWidth) {
      if (current) {
        lines.push(current);
        current = '';
      }
      let chunk = '';
      for (const ch of word) {
        const test = chunk + ch;
        if (ctx.measureText(test).width > maxWidth && chunk) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk = test;
        }
      }
      current = chunk;
      return;
    }
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  };
  for (const word of words) pushWord(word);
  if (current) lines.push(current);
  return lines;
}

/** Wrap rồi co chữ nhỏ dần cho vừa tối đa maxLines dòng (bố cục V43).
 *  Trả về { lines, px } — px là cỡ chữ thực dùng. Không đổi wrapPosterText
 *  (bố cục V41 giữ nguyên hành vi). */
export function fitPosterText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  basePx: number,
  font: string,
  weight: number,
  maxLines: number,
): { lines: string[]; px: number } {
  if (!text) return { lines: [], px: basePx };
  const scales = [1, 0.85, 0.7, 0.55, 0.42];
  for (const s of scales) {
    const px = Math.max(1, Math.round(basePx * s));
    ctx.font = `${weight} ${px}px ${font}`;
    const lines = wrapPosterText(ctx, text, maxWidth);
    if (lines.length <= maxLines || s === scales[scales.length - 1]) {
      return { lines, px };
    }
  }
  return { lines: [], px: basePx };
}

/** V53 (F3): lấp đầy poster cao (Story 9:16) — nợ V52: Story để trống
 *  lớn dưới tiêu đề (sixgrid/idsheet Story trống ~473px đo thật; cùng
 *  tính chất photobooth V48, diptych V50). Poster cao = H/W ≥ 1,6
 *  (Story 1920/1080 = 1,78; 4:5 = 1,25 nên KHÔNG đổi gì ở cỡ 4:5 —
 *  mọi số đo V52 ở 4:5 giữ nguyên y hệt). Cơ chế: vùng ảnh kéo dài
 *  xuống để lấp đầy chiều cao (chỉ kéo dài, không thu ngắn — luôn
 *  ≥ chiều cao hộp/ảnh gốc), chữ theo ngay sau vùng ảnh, nên vùng
 *  trống dưới dòng chữ cuối chỉ còn ≈ lề đáy (H*0,02) + phần thừa
 *  do glyph chữ thấp hơn bước dòng. Chiều cao hộp tính từ chiều cao
 *  chữ THỰC ĐÃ FIT (không phải tối đa) nên chữ ngắn hay dài đều lấp
 *  đầy như nhau; chữ quá dài (quote wrap không giới hạn dòng) thì
 *  hộp giữ nguyên chiều cao gốc, không thu ngắn, không tràn.
 *  Ngoại lệ: ninegrid + idsheet KHÔNG kéo dài được — ô vuông 3:4
 *  của chúng bị chặn bởi chiều rộng poster (ô vuông không thể cao
 *  hơn cạnh cho phép; ô ID 3:4 cũng vậy) — thay vào đó căn giữa toàn
 *  bộ khối (hộp + chữ) theo chiều dọc, trống chia đều trên/dưới.
 *  Các bố cục đã lấp đầy đáy sẵn (showcase phủ kín, travel có dải
 *  đáy, newyear có dải vàng đáy, cafe có hạt sát đáy, promo có khung
 *  tới đáy) thì không đổi. */
export function isTallPoster(W: number, H: number): boolean {
  return W > 0 && H / W >= 1.6;
}

/** V53 (F3): số dòng + cỡ chữ thực của tiêu đề/dòng phụ sau khi fit
 *  (dùng đúng fitPosterText của từng nhánh để vị trí tuyệt đối khớp
 *  với chữ vẽ ra). Trả về số dòng và cỡ px thực dùng. */
export function fitPosterTextParts(
  ctx: CanvasRenderingContext2D,
  st: DesignState,
  W: number,
  maxTitleLines: number,
  maxSubLines: number,
): { titleLines: number; titlePx: number; subLines: number; subPx: number } {
  const layout = getDesignLayout(st.layout);
  const family = fontFamily(st.fontId);
  const margin = W * 0.07;
  const maxTextW = W - margin * 2;
  const titlePx = Math.max(1, Math.round(W * layout.titleSize));
  const subPx = Math.max(1, Math.round(W * layout.subSize));
  const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, maxTitleLines);
  const sub = st.subtitle
    ? fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, maxSubLines)
    : { lines: [], px: subPx };
  return { titleLines: title.lines.length, titlePx: title.px, subLines: sub.lines.length, subPx: sub.px };
}

/** V53 (F3): chiều cao dòng chảy của vùng chữ (tiêu đề + dòng phụ) theo
 *  đúng công thức vẽ của các nhánh: tiêu đề mỗi dòng cao px*1,25; dòng
 *  phụ cách tiêu đề subLead*subPx rồi mỗi dòng cao px*1,4. subLead =
 *  0,2 (đa số nhánh) hoặc 0,9 (nhánh có gạch accent giữa tiêu đề và
 *  dòng phụ: birthday, greeting) hoặc 0 (không có khoảng dẫn). */
export function posterTextFlowHeight(
  ctx: CanvasRenderingContext2D,
  st: DesignState,
  W: number,
  maxTitleLines: number,
  maxSubLines: number,
  subLead: number,
): number {
  const parts = fitPosterTextParts(ctx, st, W, maxTitleLines, maxSubLines);
  let h = parts.titleLines * parts.titlePx * 1.25;
  if (st.subtitle) {
    h += subLead * parts.subPx + parts.subLines * parts.subPx * 1.4;
  }
  return h;
}

/** V53 (F3): chiều cao vùng ảnh lấp đầy poster cao. y0 = mép trên vùng
 *  ảnh; belowH = chiều cao mọi thứ dưới vùng ảnh (khe + chữ + trang
 *  trí dưới chữ); bottom = lề đáy. Trả null khi không phải poster cao
 *  (giữ nguyên chiều cao gốc); ngược lại trả max(baseH, H − y0 −
 *  belowH − bottom) — chỉ kéo dài, không thu ngắn. */
export function storyFillHeight(
  W: number,
  H: number,
  y0: number,
  belowH: number,
  bottom: number,
  baseH: number,
): number | null {
  if (!isTallPoster(W, H)) return null;
  return Math.max(baseH, Math.round(H - y0 - belowH - bottom));
}

/** V53 (F3): mép trên của hộp khi căn giữa khối (hộp + vùng dưới hộp)
 *  trên poster cao — dùng cho ninegrid/idsheet (ô không kéo dài được).
 *  belowH = chiều cao mọi thứ dưới hộp (khe + chữ). Trả null khi không
 *  phải poster cao (giữ mép trên gốc). */
export function storyCenteredY(
  W: number,
  H: number,
  boxH: number,
  belowH: number,
): number | null {
  if (!isTallPoster(W, H)) return null;
  return Math.max(0, Math.round((H - boxH - belowH) / 2));
}

/** V44 (F7): co chữ mức giảm vừa chiều rộng tối đa, còn quá dài thì
 *  cắt có dấu … — chọn CẮT (không co vô hạn). Trả về { text, px,
 *  truncated } — text là chuỗi thực vẽ lên nhãn. */
export function fitSaleBadgeText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  basePx: number,
  font: string,
  weight: number,
): { text: string; px: number; truncated: boolean } {
  const trimmed = text.trim();
  if (!trimmed) return { text: '', px: basePx, truncated: false };
  const scales = [1, 0.85, 0.7, 0.55, 0.42];
  for (const s of scales) {
    const px = Math.max(1, Math.round(basePx * s));
    ctx.font = `${weight} ${px}px ${font}`;
    if (ctx.measureText(trimmed).width <= maxWidth) {
      return { text: trimmed, px, truncated: false };
    }
    if (s === scales[scales.length - 1]) {
      // Cỡ nhỏ nhất vẫn không vừa: cắt dần tới khi vừa, giữ dấu …
      let cut = trimmed;
      while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
        cut = cut.slice(0, -1);
      }
      return { text: `${cut}…`, px, truncated: true };
    }
  }
  return { text: trimmed, px: basePx, truncated: false };
}

export interface SaleBadgeRect {
  x: number;
  y: number;
  w: number;
  h: number;
  shape: SaleBadgeShape;
  /** Chuỗi thực vẽ lên nhãn (đã co/cắt nếu cần). */
  text: string;
  /** Cỡ chữ thực dùng. */
  px: number;
  /** true = đã cắt có dấu … */
  truncated: boolean;
}

/** V44 (F7): hộp bao nhãn SALE, hoặc null khi không vẽ nhãn (không phải
 *  bố cục sale, hoặc mức giảm trống). Nhãn nằm gọn trong vùng ảnh
 *  (0..imgH), cách mép W*0.04; chiều rộng tối đa W*0.5. V53: imgH
 *  (tuỳ chọn) = chiều cao ảnh đã lấp đầy Story — góc dưới (bl/br)
 *  bám đáy ảnh mới; không truyền thì dùng chiều cao gốc H*imgRatio. */
export function saleBadgeRect(
  ctx: CanvasRenderingContext2D,
  st: DesignState,
  W: number,
  H: number,
  imgHArg?: number,
): SaleBadgeRect | null {
  if (st.layout !== 'sale' || !st.saleText || !st.saleText.trim()) return null;
  const layout = getDesignLayout('sale');
  const family = fontFamily(st.fontId);
  const subPx = Math.max(1, Math.round(W * layout.subSize));
  const imgH = imgHArg ?? Math.round(H * layout.imgRatio);
  const margin = W * 0.04;
  const maxW = W * 0.5;
  const shape: SaleBadgeShape = st.saleShape === 'circle' || st.saleShape === 'ribbon' ? st.saleShape : 'square';
  const corner: SaleBadgeCorner = st.saleCorner === 'tl' || st.saleCorner === 'bl' || st.saleCorner === 'br' ? st.saleCorner : 'tr';

  let fit: { text: string; px: number; truncated: boolean };
  let w: number;
  let h: number;
  if (shape === 'circle') {
    // Chữ nằm trong hình tròn: bề rộng chữ tối đa ≈ 0.78 × đường kính.
    fit = fitSaleBadgeText(ctx, st.saleText, maxW * 0.78, subPx, family, 900);
    const d = Math.max(Math.ceil(ctx.measureText(fit.text).width + W * 0.03), Math.ceil(fit.px * 1.9));
    w = d;
    h = d;
  } else if (shape === 'ribbon') {
    fit = fitSaleBadgeText(ctx, st.saleText, maxW - W * 0.04, subPx, family, 900);
    w = Math.ceil(ctx.measureText(fit.text).width + W * 0.04);
    h = Math.ceil(fit.px * 1.5);
  } else {
    fit = fitSaleBadgeText(ctx, st.saleText, maxW - W * 0.04, subPx, family, 900);
    w = Math.ceil(ctx.measureText(fit.text).width + W * 0.04);
    h = Math.ceil(fit.px * 1.9);
  }
  const x = corner === 'tl' || corner === 'bl' ? margin : W - margin - w;
  const y = corner === 'tl' || corner === 'tr' ? H * 0.03 : imgH - h - H * 0.02;
  return { x, y, w, h, shape, text: fit.text, px: fit.px, truncated: fit.truncated };
}

/** V44 (F7): vẽ nhãn SALE theo rect đã tính (nền đỏ #DC2626, chữ trắng).
 *  Không vẽ gì khi saleBadgeRect trả null. */
function drawSaleBadge(
  ctx: CanvasRenderingContext2D,
  st: DesignState,
  W: number,
  H: number,
  imgHArg?: number,
): void {
  const rect = saleBadgeRect(ctx, st, W, H, imgHArg);
  if (!rect) return;
  const family = fontFamily(st.fontId);
  ctx.save();
  ctx.fillStyle = '#DC2626';
  if (rect.shape === 'circle') {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rect.w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${rect.px}px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rect.text, cx, cy, rect.w);
  } else {
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${rect.px}px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rect.text, rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w);
  }
  ctx.restore();
}

/** V45 (F4): bóng bay trang trí bố cục birthday — 3 hình tròn ở góc
 *  trên vùng ảnh, nằm gọn trong vùng ảnh (y + r < imgH). */
export const BIRTHDAY_BALLOON_COLORS = ['#F59E0B', '#EC4899', '#8B5CF6'] as const;
export const BIRTHDAY_CONFETTI_COLORS = ['#F59E0B', '#EC4899', '#8B5CF6', '#10B981', '#FBBF24'] as const;

export interface Balloon {
  cx: number;
  cy: number;
  r: number;
  color: string;
}

export function birthdayBalloons(W: number, H: number): Balloon[] {
  const r = W * 0.045;
  return [
    { cx: W * 0.09, cy: H * 0.055, r, color: BIRTHDAY_BALLOON_COLORS[0]! },
    { cx: W * 0.91, cy: H * 0.045, r, color: BIRTHDAY_BALLOON_COLORS[1]! },
    { cx: W * 0.82, cy: H * 0.105, r: r * 0.85, color: BIRTHDAY_BALLOON_COLORS[2]! },
  ];
}

/** V45 (F4): hàng confetti bố cục birthday — 7 ô vuông nhỏ, căn giữa,
 *  nằm giữa ảnh và tiêu đề (y cố định theo imgH/pad để harness đo được).
 *  V53: imgH (tuỳ chọn) = chiều cao ảnh đã lấp đầy Story; không truyền
 *  thì dùng chiều cao gốc H*imgRatio. */
export function birthdayConfettiRects(
  W: number,
  H: number,
  imgHArg?: number,
): { x: number; y: number; w: number; h: number; color: string }[] {
  const layout = getDesignLayout('birthday');
  const imgH = imgHArg ?? Math.round(H * layout.imgRatio);
  const pad = Math.max(2, Math.round(W * 0.012));
  const sq = Math.max(3, Math.round(W * 0.016));
  const gap = Math.max(2, Math.round(W * 0.018));
  const totalW = 7 * sq + 6 * gap;
  const y = imgH + pad + H * 0.01;
  const rects: { x: number; y: number; w: number; h: number; color: string }[] = [];
  for (let i = 0; i < 7; i++) {
    rects.push({
      x: (W - totalW) / 2 + i * (sq + gap),
      y,
      w: sq,
      h: sq,
      color: BIRTHDAY_CONFETTI_COLORS[i % BIRTHDAY_CONFETTI_COLORS.length]!,
    });
  }
  return rects;
}

/** V45 (F4): chip "CHECK-IN" bố cục travel — hộp accent chứa chữ trắng/
 *  tối, căn giữa, nằm giữa ảnh và tiêu đề. */
export function travelChipRect(
  ctx: CanvasRenderingContext2D,
  st: DesignState,
  W: number,
  H: number,
): { x: number; y: number; w: number; h: number; px: number } {
  const layout = getDesignLayout('travel');
  const family = fontFamily(st.fontId);
  const subPx = Math.max(1, Math.round(W * layout.subSize));
  const px = Math.max(1, Math.round(subPx * 0.85));
  ctx.font = `900 ${px}px ${family}`;
  const textW = ctx.measureText('CHECK-IN').width;
  const w = Math.ceil(textW + W * 0.06);
  const h = Math.ceil(px * 1.9);
  const imgH = Math.round(H * layout.imgRatio);
  return { x: (W - w) / 2, y: imgH + H * 0.03, w, h, px };
}

/** V45 (F4): dải accent sát đáy poster bố cục travel. */
export function travelBottomBar(W: number, H: number): { x: number; y: number; w: number; h: number } {
  const h = Math.max(2, Math.round(H * 0.015));
  return { x: 0, y: H - h, w: W, h };
}

/** V46 (F2): 3 hạt cà phê bố cục cafe — hình tròn màu nâu, nằm ngang
 *  căn giữa, sát đáy poster (cy cố định theo H, không phụ thuộc chữ
 *  để harness đo được vị trí tuyệt đối). */
export const CAFE_BEAN_COLORS = ['#92400E', '#B45309', '#78350F'] as const;

export function cafeBeans(W: number, H: number): Balloon[] {
  const r = W * 0.022;
  const cy = H * 0.965;
  const gap = W * 0.09;
  return [
    { cx: W / 2 - gap, cy, r, color: CAFE_BEAN_COLORS[0]! },
    { cx: W / 2, cy, r, color: CAFE_BEAN_COLORS[1]! },
    { cx: W / 2 + gap, cy, r, color: CAFE_BEAN_COLORS[2]! },
  ];
}

/** V46 (F2): gạch accent ngắn trên tiêu đề bố cục cafe — nằm ngay sau
 *  vùng ảnh, căn giữa, vị trí cố định theo imgH/pad. */
export function cafeRuleRect(W: number, H: number): { x: number; y: number; w: number; h: number } {
  const layout = getDesignLayout('cafe');
  const imgH = Math.round(H * layout.imgRatio);
  const pad = Math.max(2, Math.round(W * 0.012));
  const subPx = Math.max(1, Math.round(W * layout.subSize));
  const w = W * 0.12;
  return { x: (W - w) / 2, y: imgH + pad + H * 0.01, w, h: Math.max(2, subPx * 0.12) };
}

export interface ThanksBandRect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Cỡ chữ dòng phụ thực dùng. */
  px: number;
  /** Các dòng dòng phụ đã fit (tối đa 3). */
  lines: string[];
}

/** V46 (F2): dải ruy-băng bố cục thanks — hộp accent full-width chứa
 *  dòng phụ, nằm sau tiêu đề. Trả null khi không có dòng phụ (không vẽ
 *  dải). Chiều cao dải = chiều cao các dòng dòng phụ + đệm trên/dưới;
 *  y0 tính từ cuối tiêu đề (fit lại tiêu đề trong hàm để vị trí tuyệt
 *  đối đúng cả khi tiêu đề dài co nhỏ). V53: imgH (tuỳ chọn) = chiều
 *  cao ảnh đã lấp đầy Story; không truyền thì dùng chiều cao gốc
 *  H*imgRatio. Chiều cao dải (h) không phụ thuộc imgH. */
export function thanksBandRect(
  ctx: CanvasRenderingContext2D,
  st: DesignState,
  W: number,
  H: number,
  imgHArg?: number,
): ThanksBandRect | null {
  if (!st.subtitle) return null;
  const layout = getDesignLayout('thanks');
  const family = fontFamily(st.fontId);
  const margin = W * 0.07;
  const maxTextW = W - margin * 2;
  const titlePx = Math.max(1, Math.round(W * layout.titleSize));
  const subPx = Math.max(1, Math.round(W * layout.subSize));
  const imgH = imgHArg ?? Math.round(H * layout.imgRatio);
  const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
  const titleEnd = imgH + H * 0.03 + title.lines.length * title.px * 1.25;
  const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
  const padY = Math.max(4, Math.round(sub.px * 0.55));
  const h = Math.ceil(sub.lines.length * sub.px * 1.4 + padY * 2);
  const y = titleEnd + H * 0.02;
  return { x: 0, y, w: W, h, px: sub.px, lines: sub.lines };
}

/** V47 (F2): 3 ngôi sao bố cục newyear — hình tròn vàng/đỏ ở góc
 *  trên vùng ảnh, nằm gọn trong vùng ảnh (y + r < imgH). */
export const NEWYEAR_STAR_COLORS = ['#FBBF24', '#F59E0B', '#EF4444'] as const;

export function newyearStars(W: number, H: number): Balloon[] {
  const r = W * 0.04;
  return [
    { cx: W * 0.1, cy: H * 0.05, r, color: NEWYEAR_STAR_COLORS[0]! },
    { cx: W * 0.9, cy: H * 0.06, r: r * 0.85, color: NEWYEAR_STAR_COLORS[1]! },
    { cx: W * 0.82, cy: H * 0.11, r: r * 0.7, color: NEWYEAR_STAR_COLORS[2]! },
  ];
}

/** V47 (F2): dải vàng sát đáy poster bố cục newyear. */
export function newyearBottomStrip(W: number, H: number): { x: number; y: number; w: number; h: number } {
  const h = Math.max(2, Math.round(H * 0.02));
  return { x: 0, y: H - h, w: W, h };
}

/** V47 (F2): 3 cột equalizer bố cục album — hình chữ nhật đứng, đáy
 *  thẳng hàng, chiều cao khác nhau, nằm giữa ảnh và tiêu đề. */
export const ALBUM_BAR_COLORS = ['#EC4899', '#8B5CF6', '#F59E0B'] as const;

export function albumBars(
  W: number,
  H: number,
  imgHArg?: number,
): { x: number; y: number; w: number; h: number; color: string }[] {
  const layout = getDesignLayout('album');
  // V53: imgH (tuỳ chọn) = chiều cao ảnh đã lấp đầy Story; không truyền
  // thì dùng chiều cao gốc H*imgRatio. Chiều cao các cột (h) không
  // phụ thuộc imgH.
  const imgH = imgHArg ?? Math.round(H * layout.imgRatio);
  const pad = Math.max(2, Math.round(W * 0.012));
  const subPx = Math.max(1, Math.round(W * layout.subSize));
  const barW = Math.max(3, Math.round(W * 0.03));
  const gap = Math.max(3, Math.round(W * 0.025));
  const heights = [subPx * 1.2, subPx * 2.1, subPx * 1.6];
  const totalW = 3 * barW + 2 * gap;
  const yBottom = imgH + pad + H * 0.01 + heights[1]!;
  const bars: { x: number; y: number; w: number; h: number; color: string }[] = [];
  for (let i = 0; i < 3; i++) {
    bars.push({
      x: (W - totalW) / 2 + i * (barW + gap),
      y: yBottom - heights[i]!,
      w: barW,
      h: Math.round(heights[i]!),
      color: ALBUM_BAR_COLORS[i % ALBUM_BAR_COLORS.length]!,
    });
  }
  return bars;
}

export interface FlashCtaRect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Cỡ chữ "THỬ NGAY" thực dùng. */
  px: number;
  /** Chữ cố định trên nút (theo banner Meitu thật, ảnh A06). */
  text: string;
  /** Màu nền nút: trắng trên nền tối, tối trên nền sáng. */
  bg: string;
  /** Màu chữ trên nút. */
  fg: string;
}

/** V48 (F2): nút CTA bố cục flash — pill chứa chữ "THỬ NGAY" cố định
 *  (theo banner "Bật Flash" trang chủ Meitu thật, ảnh A06: nút pill
 *  trắng chữ tối "Thử ngay"). Nút căn giữa, nằm sau dòng phụ; y tính
 *  từ cuối tiêu đề/dòng phụ đã fit (tối đa 3 dòng mỗi loại) nên vị trí
 *  tuyệt đối đúng cả khi chữ dài co nhỏ. V53: imgH (tuỳ chọn) = chiều
 *  cao ảnh đã lấp đầy Story; không truyền thì dùng chiều cao gốc
 *  H*imgRatio. Chiều cao nút (h) không phụ thuộc imgH. */
export function flashCtaRect(
  ctx: CanvasRenderingContext2D,
  st: DesignState,
  W: number,
  H: number,
  imgHArg?: number,
): FlashCtaRect {
  const layout = getDesignLayout('flash');
  const bg = getDesignBackground(st.bgId);
  const family = fontFamily(st.fontId);
  const margin = W * 0.07;
  const maxTextW = W - margin * 2;
  const titlePx = Math.max(1, Math.round(W * layout.titleSize));
  const subPx = Math.max(1, Math.round(W * layout.subSize));
  // V53: dùng chiều cao ảnh đã lấp đầy Story khi có (xem flashCtaRect).
  const imgH = imgHArg ?? Math.round(H * layout.imgRatio);
  const pad = Math.max(2, Math.round(W * 0.012));
  const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
  let y = imgH + pad + H * 0.025 + title.lines.length * title.px * 1.25;
  if (st.subtitle) {
    const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
    y += subPx * 0.2 + sub.lines.length * sub.px * 1.4;
  }
  const px = Math.max(1, Math.round(subPx * 0.9));
  ctx.font = `900 ${px}px ${family}`;
  const textW = ctx.measureText('THỬ NGAY').width;
  const w = Math.ceil(textW + W * 0.08);
  const h = Math.ceil(px * 1.9);
  return {
    x: (W - w) / 2,
    y: y + H * 0.02,
    w,
    h,
    px,
    text: 'THỬ NGAY',
    bg: bg.dark ? '#FFFFFF' : '#18181B',
    fg: bg.dark ? '#18181B' : '#FFFFFF',
  };
}

export interface PhotoboothFrames {
  /** Hộp trắng ngoài bao 4 khung. */
  outer: { x: number; y: number; w: number; h: number };
  /** 4 khung ảnh xếp dọc, cùng 1 ảnh nguồn. */
  frames: { x: number; y: number; w: number; h: number }[];
}

/** V48 (F2): 4 khung photobooth bố cục photobooth — dải dọc, khung
 *  cách nhau bằng viền trắng (gap), viền trắng ngoài (border). Theo
 *  bố cục photobooth 4 khung của Meitu (IG chính thức @meitu.app,
 *  meitu-official-features.md A11). V53: outerH (tuỳ chọn) = chiều
 *  cao hộp đã lấp đầy Story (xem storyFillHeight); không truyền thì
 *  giữ chiều cao gốc H*imgRatio. */
export function photoboothFrames(
  W: number,
  H: number,
  outerH?: number,
): PhotoboothFrames {
  const layout = getDesignLayout('photobooth');
  const outer = { x: W * 0.07, y: H * 0.02, w: W * 0.86, h: outerH ?? Math.round(H * layout.imgRatio) };
  const border = Math.max(4, Math.round(W * 0.015));
  const gap = Math.max(4, Math.round(W * 0.02));
  const fw = outer.w - border * 2;
  const fh = Math.floor((outer.h - border * 2 - 3 * gap) / 4);
  const frames: { x: number; y: number; w: number; h: number }[] = [];
  for (let i = 0; i < 4; i++) {
    frames.push({
      x: outer.x + border,
      y: outer.y + border + i * (fh + gap),
      w: fw,
      h: fh,
    });
  }
  return { outer, frames };
}

export interface BeforeAfterSplit {
  /** Chiều cao vùng ảnh. */
  imgH: number;
  /** Đường chia dọc trắng giữa 2 nửa. */
  divider: { x: number; y: number; w: number; h: number };
  /** Nửa trái (trước) / nửa phải (sau) trong poster. */
  left: { x: number; y: number; w: number; h: number };
  right: { x: number; y: number; w: number; h: number };
}

/** V49 (F2): hình học chia đôi bố cục beforeafter — 2 nửa bằng nhau,
 *  đường chia trắng ở giữa, nằm gọn trong vùng ảnh. V53: imgH (tuỳ
 *  chọn) = chiều cao vùng ảnh đã lấp đầy Story (xem storyFillHeight);
 *  không truyền thì giữ chiều cao gốc H*imgRatio. */
export function beforeAfterSplit(W: number, H: number, imgH?: number): BeforeAfterSplit {
  const layout = getDesignLayout('beforeafter');
  const h = imgH ?? Math.round(H * layout.imgRatio);
  const divW = Math.max(2, Math.round(W * 0.006));
  const mid = W / 2;
  return {
    imgH: h,
    divider: { x: mid - divW / 2, y: 0, w: divW, h },
    left: { x: 0, y: 0, w: mid, h },
    right: { x: mid, y: 0, w: W - mid, h },
  };
}

export interface BeforeAfterChip {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Cỡ chữ "AFTER" thực dùng. */
  px: number;
  /** Chữ cố định trên nhãn (Meitu thật ghi "After", ảnh A06). */
  text: string;
}

/** V49 (F2): nhãn "AFTER" bố cục beforeafter — hộp trắng chữ tối, nằm
 *  ở góc trên nửa phải, sát đường chia (đúng vị trí nhãn "After" trên
 *  banner trang chủ Meitu thật, ảnh A06). */
export function beforeAfterChipRect(
  ctx: CanvasRenderingContext2D,
  st: DesignState,
  W: number,
  H: number,
): BeforeAfterChip {
  const split = beforeAfterSplit(W, H);
  const layout = getDesignLayout('beforeafter');
  const family = fontFamily(st.fontId);
  const subPx = Math.max(1, Math.round(W * layout.subSize));
  const px = Math.max(1, Math.round(subPx * 0.9));
  ctx.font = `900 ${px}px ${family}`;
  const textW = ctx.measureText('AFTER').width;
  const w = Math.ceil(textW + W * 0.03);
  const h = Math.ceil(px * 1.7);
  return {
    x: split.right.x + Math.max(4, W * 0.012),
    y: Math.max(4, H * 0.012),
    w,
    h,
    px,
    text: 'AFTER',
  };
}

export interface NineGridFrames {
  /** Hộp trắng ngoài (hình vuông) bao 9 ô. */
  outer: { x: number; y: number; w: number; h: number };
  /** 9 ô vuông, thứ tự hàng-major (hàng trên → dưới, trái → phải). */
  tiles: { x: number; y: number; w: number; h: number }[];
  /** Viền trắng ngoài (border) và khe trắng giữa các ô (gap). */
  border: number;
  gap: number;
}

/** V49 (F2): 9 ô vuông bố cục ninegrid — hộp trắng ngoài hình vuông
 *  (cạnh = min(W*0.86, H*imgRatio)), 9 ô bằng nhau xếp 3×3, tách bởi
 *  khe trắng. Theo tính năng cắt 9 ô của Meitu (Image Slicing).
 *  V53: outerY (tuỳ chọn) = mép trên hộp khi căn giữa khối ở Story
 *  (xem storyCenteredY); ô vuông không kéo dài được nên chỉ căn
 *  giữa, không đổi cạnh hộp. Không truyền thì giữ mép trên gốc. */
export function nineGridFrames(W: number, H: number, outerY?: number): NineGridFrames {
  const layout = getDesignLayout('ninegrid');
  const side = Math.floor(Math.min(W * 0.86, H * layout.imgRatio));
  const outer = { x: (W - side) / 2, y: outerY ?? H * 0.02, w: side, h: side };
  const border = Math.max(4, Math.round(W * 0.015));
  const gap = Math.max(4, Math.round(W * 0.02));
  const inner = side - border * 2;
  const tile = Math.floor((inner - gap * 2) / 3);
  const total = tile * 3 + gap * 2;
  const off = (inner - total) / 2;
  const tiles: { x: number; y: number; w: number; h: number }[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      tiles.push({
        x: outer.x + border + off + c * (tile + gap),
        y: outer.y + border + off + r * (tile + gap),
        w: tile,
        h: tile,
      });
    }
  }
  return { outer, tiles, border, gap };
}

export interface LongStripFrames {
  /** Chiều cao vùng ảnh. */
  imgH: number;
  /** 3 dải ngang, chạm mép trái/phải poster (full-bleed), thứ tự trên → dưới. */
  strips: { x: number; y: number; w: number; h: number }[];
  /** Khe trắng giữa các dải. */
  gap: number;
}

/** V50 (F2): 3 dải ngang bố cục longstrip — ảnh cắt thành 3 dải,
 *  chạm mép trái/phải poster (không hộp trắng bao ngoài như
 *  photobooth), tách bởi khe trắng mỏng. Theo tính năng cắt ảnh dài
 *  của Meitu (Image Slicing, xem meitu-official-features.md P6,
 *  nguồn thứ cấp S3/S4) — ninegrid V49 đã làm nửa "9 ô" của cùng
 *  tính năng này, đây là nửa "cắt ảnh dài" còn lại. Dải cuối hấp thụ
 *  phần dư làm tròn (cao hơn các dải trước tối đa 2px) để vùng ảnh
 *  khép kín đúng imgH. V53: imgH (tuỳ chọn) = chiều cao vùng ảnh đã
 *  lấp đầy Story (xem storyFillHeight); không truyền thì giữ chiều
 *  cao gốc H*imgRatio. */
export function longStripFrames(W: number, H: number, imgH?: number): LongStripFrames {
  const layout = getDesignLayout('longstrip');
  const h = imgH ?? Math.round(H * layout.imgRatio);
  const gap = Math.max(4, Math.round(W * 0.02));
  const sh = Math.floor((h - gap * 2) / 3);
  const strips: { x: number; y: number; w: number; h: number }[] = [];
  for (let i = 0; i < 3; i++) {
    strips.push({
      x: 0,
      y: i * (sh + gap),
      w: W,
      h: i < 2 ? sh : h - 2 * (sh + gap),
    });
  }
  return { imgH: h, strips, gap };
}

export interface DiptychFrames {
  /** Hộp trắng ngoài bao 2 khung. */
  outer: { x: number; y: number; w: number; h: number };
  /** 2 khung cạnh nhau (trái/phải), thứ tự trái → phải. */
  frames: { x: number; y: number; w: number; h: number }[];
  /** Viền trắng ngoài (border) và khe trắng giữa 2 khung (gap). */
  border: number;
  gap: number;
}

/** V50 (F2): 2 khung bố cục diptych — hộp trắng ngoài, 2 khung bằng
 *  nhau xếp cạnh nhau, tách bởi khe trắng. Theo Collage Maker của
 *  Meitu (O2 Google Play chính thức: ghép ảnh với layout; S1
 *  Wikipedia: collage tối đa 9 ảnh) — bố cục ghép 2 ảnh là dạng
 *  lưới ghép cơ bản của tính năng này. V53: outerH (tuỳ chọn) =
 *  chiều cao hộp đã lấp đầy Story (xem storyFillHeight); không
 *  truyền thì giữ chiều cao gốc H*imgRatio. */
export function diptychFrames(W: number, H: number, outerH?: number): DiptychFrames {
  const layout = getDesignLayout('diptych');
  const outer = { x: W * 0.07, y: H * 0.02, w: W * 0.86, h: outerH ?? Math.round(H * layout.imgRatio) };
  const border = Math.max(4, Math.round(W * 0.015));
  const gap = Math.max(4, Math.round(W * 0.02));
  const fw = Math.floor((outer.w - border * 2 - gap) / 2);
  const fh = outer.h - border * 2;
  const frames: { x: number; y: number; w: number; h: number }[] = [];
  for (let i = 0; i < 2; i++) {
    frames.push({
      x: outer.x + border + i * (fw + gap),
      y: outer.y + border,
      w: fw,
      h: fh,
    });
  }
  return { outer, frames, border, gap };
}

export interface QuadGridFrames {
  /** Hộp trắng ngoài (hình chữ nhật đứng) bao 4 ô. */
  outer: { x: number; y: number; w: number; h: number };
  /** 4 ô vuông/chữ nhật, thứ tự hàng-major (trên-trái, trên-phải, dưới-trái, dưới-phải). */
  tiles: { x: number; y: number; w: number; h: number }[];
  /** Viền trắng ngoài (border) và khe trắng giữa các ô (gap). */
  border: number;
  gap: number;
}

/** V51 (F2): 4 ô bố cục quadgrid — hộp trắng ngoài hình chữ nhật
 *  đứng (rộng W*0.86, cao H*imgRatio), 4 ô bằng nhau xếp 2×2, tách
 *  bởi khe trắng. Theo Collage Maker của Meitu — 1 trong 4 loại
 *  collage của S1 Wikipedia: "template" ("Template integrates
 *  photos in a vertical rectangle tightly... different templates
 *  according to number of photos inserted", tối đa 9 ảnh); bố cục
 *  4 ô là dạng template cơ bản cho 4 ảnh của tính năng này. V53:
 *  outerH (tuỳ chọn) = chiều cao hộp đã lấp đầy Story (xem
 *  storyFillHeight); không truyền thì giữ chiều cao gốc H*imgRatio. */
export function quadGridFrames(W: number, H: number, outerH?: number): QuadGridFrames {
  const layout = getDesignLayout('quadgrid');
  const outer = { x: W * 0.07, y: H * 0.02, w: W * 0.86, h: outerH ?? Math.round(H * layout.imgRatio) };
  const border = Math.max(4, Math.round(W * 0.015));
  const gap = Math.max(4, Math.round(W * 0.02));
  const innerW = outer.w - border * 2;
  const innerH = outer.h - border * 2;
  const tileW = Math.floor((innerW - gap) / 2);
  const tileH = Math.floor((innerH - gap) / 2);
  const offX = (innerW - (tileW * 2 + gap)) / 2;
  const offY = (innerH - (tileH * 2 + gap)) / 2;
  const tiles: { x: number; y: number; w: number; h: number }[] = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      tiles.push({
        x: outer.x + border + offX + c * (tileW + gap),
        y: outer.y + border + offY + r * (tileH + gap),
        w: tileW,
        h: tileH,
      });
    }
  }
  return { outer, tiles, border, gap };
}

export interface FreestyleFrames {
  /** Vùng trong bao 2 khung (dùng cover-fit nguồn rồi cắt theo khung). */
  inner: { x: number; y: number; w: number; h: number };
  /** 2 khung lệch chéo, thứ tự vẽ: khung 0 (trái-trên) trước, khung 1 (phải-dưới) sau (đè lên vùng chồng). */
  frames: { x: number; y: number; w: number; h: number }[];
  /** Viền trắng riêng quanh mỗi khung. */
  border: number;
}

/** V51 (F2): 2 khung bố cục freestyle — 2 khung đặt TỰ DO trên nền
 *  poster, không xếp lưới, không hộp trắng bao ngoài: khung 0 ở
 *  trái-trên, khung 1 ở phải-dưới, lệch chéo và chồng nhẹ lên nhau;
 *  mỗi khung có viền trắng riêng. Theo Collage Maker của Meitu —
 *  dạng "freestyle" trong 4 loại collage của S1 Wikipedia
 *  ("Freestyle separates photos on a background freely"). Tỉ lệ
 *  khung 0.55 rộng × 0.62 cao của vùng trong, lệch 0.45 ngang ×
 *  0.38 dọc — khung 1 vừa khít góc dưới-phải vùng trong ở mọi cỡ
 *  poster (0.45+0.55=1.00, 0.38+0.62=1.00). KHÔNG xoay khung:
 *  StubCtx harness không có transform, đặt lệch bằng toạ độ. V53:
 *  innerH (tuỳ chọn) = chiều cao vùng trong đã lấp đầy Story (xem
 *  storyFillHeight); không truyền thì giữ chiều cao gốc H*imgRatio. */
export function freestyleFrames(W: number, H: number, innerH?: number): FreestyleFrames {
  const layout = getDesignLayout('freestyle');
  const inner = { x: W * 0.07, y: H * 0.02, w: W * 0.86, h: innerH ?? Math.round(H * layout.imgRatio) };
  const border = Math.max(4, Math.round(W * 0.015));
  const fw = inner.w * 0.55;
  const fh = inner.h * 0.62;
  const frames: { x: number; y: number; w: number; h: number }[] = [
    { x: inner.x, y: inner.y, w: fw, h: fh },
    { x: inner.x + inner.w * 0.45, y: inner.y + inner.h * 0.38, w: fw, h: fh },
  ];
  return { inner, frames, border };
}

export interface SixGridFrames {
  /** Hộp trắng ngoài bao 6 ô. */
  outer: { x: number; y: number; w: number; h: number };
  /** 6 ô, thứ tự hàng-major (hàng trên 0-2, hàng dưới 3-5). */
  tiles: { x: number; y: number; w: number; h: number }[];
  /** Viền trắng ngoài (border) và khe trắng giữa các ô (gap). */
  border: number;
  gap: number;
}

/** V52 (F2): 6 ô bố cục sixgrid — hộp trắng ngoài, 6 ô bằng nhau
 *  xếp 3 cột × 2 hàng, tách bởi khe trắng. Theo Collage Maker —
 *  1 trong 4 loại collage của S1 Wikipedia: dạng "template"
 *  ("different templates according to number of photos inserted",
 *  tối đa 9 ảnh); bố cục 6 ô là dạng template khác cho 6 ảnh của
 *  cùng tính năng (quadgrid V51 là dạng cho 4 ảnh). Xem thêm
 *  usawire 18/10/2025: "Template puzzle: Multiple layout
 *  templates are preset". V53: outerH (tuỳ chọn) = chiều cao hộp
 *  đã lấp đầy Story (xem storyFillHeight); không truyền thì giữ
 *  chiều cao gốc H*imgRatio. */
export function sixGridFrames(W: number, H: number, outerH?: number): SixGridFrames {
  const layout = getDesignLayout('sixgrid');
  const outer = { x: W * 0.07, y: H * 0.02, w: W * 0.86, h: outerH ?? Math.round(H * layout.imgRatio) };
  const border = Math.max(4, Math.round(W * 0.015));
  const gap = Math.max(4, Math.round(W * 0.02));
  const innerW = outer.w - border * 2;
  const innerH = outer.h - border * 2;
  const tileW = Math.floor((innerW - gap * 2) / 3);
  const tileH = Math.floor((innerH - gap) / 2);
  const offX = (innerW - (tileW * 3 + gap * 2)) / 2;
  const offY = (innerH - (tileH * 2 + gap)) / 2;
  const tiles: { x: number; y: number; w: number; h: number }[] = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      tiles.push({
        x: outer.x + border + offX + c * (tileW + gap),
        y: outer.y + border + offY + r * (tileH + gap),
        w: tileW,
        h: tileH,
      });
    }
  }
  return { outer, tiles, border, gap };
}

export interface IdSheetFrames {
  /** Tờ trắng ngoài bao 4 ô ảnh ID. */
  outer: { x: number; y: number; w: number; h: number };
  /** 4 ô đứng tỉ lệ 3:4, thứ tự hàng-major; mỗi ô là 1 ảnh đầy đủ. */
  cells: { x: number; y: number; w: number; h: number }[];
  /** Viền trắng ngoài (border) và khe trắng giữa các ô (gap). */
  border: number;
  gap: number;
}

/** V52 (F2): 4 ô bố cục idsheet — tờ trắng ngoài, 4 ảnh ID giống
 *  hệt nhau tỉ lệ 3:4 xếp 2×2, tách bởi khe trắng, cụm ảnh căn
 *  giữa tờ theo chiều ngang. Theo tính năng Smart ID Photo —
 *  tự xếp trang in (xem meitu-official-features.md P11, nguồn
 *  thứ cấp S4 changelog bản PC). Đây là tính năng BẢN PC, KHÔNG
 *  phải app mobile — panel + comment ghi rõ như vậy (nợ V53).
 *  Mỗi ô vẽ ảnh đầy đủ bằng
 *  cover-fit riêng (không cắt lát như quadgrid/sixgrid): 4 ô
 *  giống nhau là đúng bản chất tờ in, không phải lỗi bản sao.
 *  Toạ độ ô snap về số nguyên (Math.round): tránh sai số float
 *  (vd. 75.6+16+0.4 = 91.99999999999999) làm StubCtx floor(dx)
 *  lệch 1px nguồn giữa các ô — canvas thật cũng vẽ sắc hơn khi
 *  khung khớp pixel nguyên. V53: outerY (tuỳ chọn) = mép trên tờ
 *  khi căn giữa khối ở Story (xem storyCenteredY); ô ID 3:4
 *  không kéo dài được nên chỉ căn giữa, không đổi chiều cao tờ.
 *  Không truyền thì giữ mép trên gốc. */
export function idSheetFrames(W: number, H: number, outerY?: number): IdSheetFrames {
  const layout = getDesignLayout('idsheet');
  const outer = { x: W * 0.07, y: outerY ?? H * 0.02, w: W * 0.86, h: Math.round(H * layout.imgRatio) };
  const border = Math.max(4, Math.round(W * 0.015));
  const gap = Math.max(4, Math.round(W * 0.02));
  const innerW = outer.w - border * 2;
  const innerH = outer.h - border * 2;
  const cellH = Math.floor((innerH - gap) / 2);
  const cellW = Math.floor(Math.min((innerW - gap) / 2, (cellH * 3) / 4));
  const cellH2 = Math.floor((cellW * 4) / 3);
  const totalW = cellW * 2 + gap;
  const totalH = cellH2 * 2 + gap;
  const offX = (innerW - totalW) / 2;
  const offY = (innerH - totalH) / 2;
  const cells: { x: number; y: number; w: number; h: number }[] = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      cells.push({
        x: Math.round(outer.x + border + offX + c * (cellW + gap)),
        y: Math.round(outer.y + border + offY + r * (cellH2 + gap)),
        w: cellW,
        h: cellH2,
      });
    }
  }
  return { outer, cells, border, gap };
}

/** Vẽ poster lên ctx đã có sẵn (W×H bất kỳ; xuất thật dùng 1080×1350/1920). */
export function drawPoster(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  st: DesignState,
  W: number,
  H: number,
): void {
  if (W <= 0 || H <= 0) return;
  const layout = getDesignLayout(st.layout);
  const bg = getDesignBackground(st.bgId);
  const family = fontFamily(st.fontId);
  const colors = textColors(bg);

  ctx.save();

  // ── Nền ──
  if (bg.kind === 'gradient' && bg.colors.length >= 2) {
    const angleRad = (bg.angle * Math.PI) / 180;
    // Quy ước CSS: 0deg = lên trên, 90deg = sang phải.
    const vx = Math.sin(angleRad);
    const vy = -Math.cos(angleRad);
    const diag = Math.sqrt(W * W + H * H) / 2;
    const cx = W / 2;
    const cy = H / 2;
    const grad = ctx.createLinearGradient(
      cx - vx * diag,
      cy - vy * diag,
      cx + vx * diag,
      cy + vy * diag,
    );
    bg.colors.forEach((c, i) => {
      grad.addColorStop(bg.colors.length === 1 ? 0 : i / (bg.colors.length - 1), c);
    });
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = bg.colors[0] ?? '#18181B';
  }
  ctx.fillRect(0, 0, W, H);

  // ── Vùng ảnh + chữ theo bố cục ──
  const margin = W * 0.07;
  const maxTextW = W - margin * 2;
  const titlePx = Math.max(1, Math.round(W * layout.titleSize));
  const subPx = Math.max(1, Math.round(W * layout.subSize));
  const accent = bg.dark ? '#FBBF24' : '#DB2777';

  if (st.layout === 'showcase') {
    // Ảnh phủ kín toàn poster + nền mờ dưới 42% + chữ trái dưới.
    drawCoverFit(ctx, source, 0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, H * 0.58, W, H * 0.42);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let y = H * 0.72;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, margin, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `500 ${sub.px}px ${family}`;
      for (const line of sub.lines) {
        ctx.fillText(line, margin, y + subPx * 0.2, maxTextW);
        y += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'greeting') {
    // Ảnh lùi vào, khung viền đôi accent + tiêu đề/dòng phụ dưới.
    const imgX = margin + W * 0.01;
    const imgY = H * 0.09;
    const imgW = W - imgX * 2;
    const baseImgH = Math.round(H * layout.imgRatio);
    // V53: Story kéo dài vùng ảnh lấp đầy chiều cao. Dưới ảnh còn
    // tiêu đề/dòng phụ (gạch accent dẫn 0.9*subPx).
    const textH = posterTextFlowHeight(ctx, st, W, 3, 3, 0.9);
    const fillH = storyFillHeight(W, H, imgY, H * 0.03 + textH, H * 0.02, baseImgH);
    const imgH = fillH ?? baseImgH;
    drawCoverFit(ctx, source, imgX, imgY, imgW, imgH);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2, Math.round(W * 0.008));
    ctx.strokeRect(imgX, imgY, imgW, imgH);
    const inset = Math.max(4, Math.round(W * 0.015));
    ctx.lineWidth = Math.max(1, Math.round(W * 0.004));
    ctx.strokeRect(imgX + inset, imgY + inset, imgW - inset * 2, imgH - inset * 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = imgY + imgH + H * 0.03;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const ruleW = W * 0.12;
      ctx.fillStyle = accent;
      ctx.fillRect((W - ruleW) / 2, y + subPx * 0.2, ruleW, Math.max(2, subPx * 0.12));
      y += subPx * 0.9;
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, y, maxTextW);
        y += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'birthday') {
    // Ảnh trên + 3 bóng bay tròn ở góc trên ảnh + hàng confetti +
    // tiêu đề/dòng phụ dưới (V45). Bóng bay + confetti nằm gọn trong
    // vùng của chúng, không đè chữ.
    const baseImgH = Math.round(H * layout.imgRatio);
    const pad = Math.max(2, Math.round(W * 0.012));
    // V53: Story kéo dài vùng ảnh lấp đầy chiều cao. Dưới ảnh còn hàng
    // confetti (cao sq) + tiêu đề/dòng phụ (gạch accent dẫn 0.9*subPx).
    const sq = Math.max(3, Math.round(W * 0.016));
    const textH = posterTextFlowHeight(ctx, st, W, 3, 3, 0.9);
    const fillH = storyFillHeight(W, H, 0, pad + H * 0.01 + sq + H * 0.02 + textH, H * 0.02, baseImgH);
    const imgH = fillH ?? baseImgH;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(0, 0, W, imgH + pad);
    drawCoverFit(ctx, source, 0, 0, W, imgH);
    // Bóng bay: hình tròn + dây mảnh (fillRect 2px) phía dưới mỗi bóng.
    for (const b of birthdayBalloons(W, H)) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(b.cx - 1, b.cy + b.r, 2, H * 0.03);
    }
    // Confetti: 7 ô vuông nhỏ căn giữa, giữa ảnh và tiêu đề.
    for (const c of birthdayConfettiRects(W, H, imgH)) {
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, c.w, c.h);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const confetti = birthdayConfettiRects(W, H, imgH);
    let y = confetti[0]!.y + confetti[0]!.h + H * 0.02;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const ruleW = W * 0.12;
      ctx.fillStyle = accent;
      ctx.fillRect((W - ruleW) / 2, y + subPx * 0.2, ruleW, Math.max(2, subPx * 0.12));
      y += subPx * 0.9;
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, y, maxTextW);
        y += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'travel') {
    // Ảnh phủ 62% trên (không viền trắng) + chip CHECK-IN + tiêu đề/
    // dòng phụ + dải accent sát đáy (V45).
    const imgH = Math.round(H * layout.imgRatio);
    drawCoverFit(ctx, source, 0, 0, W, imgH);
    const chip = travelChipRect(ctx, st, W, H);
    ctx.fillStyle = accent;
    ctx.fillRect(chip.x, chip.y, chip.w, chip.h);
    ctx.fillStyle = bg.dark ? '#18181B' : '#FFFFFF';
    ctx.font = `900 ${chip.px}px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CHECK-IN', chip.x + chip.w / 2, chip.y + chip.h / 2, chip.w);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = chip.y + chip.h + H * 0.025;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, y + subPx * 0.2, maxTextW);
        y += sub.px * 1.4;
      }
    }
    const bar = travelBottomBar(W, H);
    ctx.fillStyle = accent;
    ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
    ctx.restore();
    return;
  }

  if (st.layout === 'newyear') {
    // Ảnh trên + 3 ngôi sao vàng/đỏ ở góc trên ảnh + tiêu đề/dòng phụ
    // + dải vàng sát đáy poster (V47). Ngôi sao nằm gọn trong vùng ảnh,
    // dải vàng ở vị trí cố định gần đáy, không đè chữ.
    const imgH = Math.round(H * layout.imgRatio);
    const pad = Math.max(2, Math.round(W * 0.012));
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(0, 0, W, imgH + pad);
    drawCoverFit(ctx, source, 0, 0, W, imgH);
    for (const s of newyearStars(W, H)) {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = imgH + pad + H * 0.025;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const ruleW = W * 0.12;
      ctx.fillStyle = accent;
      ctx.fillRect((W - ruleW) / 2, y + subPx * 0.2, ruleW, Math.max(2, subPx * 0.12));
      y += subPx * 0.9;
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, y, maxTextW);
        y += sub.px * 1.4;
      }
    }
    const strip = newyearBottomStrip(W, H);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(strip.x, strip.y, strip.w, strip.h);
    ctx.restore();
    return;
  }

  if (st.layout === 'album') {
    // Ảnh trên + 3 cột equalizer căn giữa + tiêu đề/dòng phụ (V47).
    // Cột equalizer nằm giữa ảnh và tiêu đề, đáy thẳng hàng.
    const baseImgH = Math.round(H * layout.imgRatio);
    const pad = Math.max(2, Math.round(W * 0.012));
    // V53: Story kéo dài vùng ảnh lấp đầy chiều cao. Dưới ảnh còn 3 cột
    // equalizer (cao bằng cột cao nhất) + tiêu đề/dòng phụ.
    const barH = Math.max(...albumBars(W, H).map((b) => b.h));
    const textH = posterTextFlowHeight(ctx, st, W, 3, 3, 0.2);
    const fillH = storyFillHeight(W, H, 0, pad + H * 0.01 + barH + H * 0.02 + textH, H * 0.02, baseImgH);
    const imgH = fillH ?? baseImgH;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(0, 0, W, imgH + pad);
    drawCoverFit(ctx, source, 0, 0, W, imgH);
    const bars = albumBars(W, H, imgH);
    for (const b of bars) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = bars.reduce((m, b) => Math.max(m, b.y + b.h), 0) + H * 0.02;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'flash') {
    // Ảnh trên + tiêu đề/dòng phụ + nút pill "THỬ NGAY" căn giữa dưới
    // (V48; bố cục theo banner "Bật Flash" trang chủ Meitu thật, A06).
    // Nút pill vẽ bằng 2 nửa tròn + hình chữ nhật giữa (chỉ dùng
    // primitive StubCtx: arc/fillRect/fillText).
    const baseImgH = Math.round(H * layout.imgRatio);
    const pad = Math.max(2, Math.round(W * 0.012));
    // V53: Story kéo dài vùng ảnh lấp đầy chiều cao. Dưới ảnh còn tiêu
    // đề/dòng phụ + nút pill "THỬ NGAY" (cao cta.h, không phụ thuộc imgH).
    const ctaH = flashCtaRect(ctx, st, W, H).h;
    const textH = posterTextFlowHeight(ctx, st, W, 3, 3, 0.2);
    const fillH = storyFillHeight(W, H, 0, pad + H * 0.025 + textH + H * 0.02 + ctaH, H * 0.02, baseImgH);
    const imgH = fillH ?? baseImgH;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(0, 0, W, imgH + pad);
    drawCoverFit(ctx, source, 0, 0, W, imgH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = imgH + pad + H * 0.025;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    const cta = flashCtaRect(ctx, st, W, H, imgH);
    const r = cta.h / 2;
    ctx.fillStyle = cta.bg;
    ctx.beginPath();
    ctx.arc(cta.x + r, cta.y + r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cta.x + cta.w - r, cta.y + r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cta.x + r, cta.y, cta.w - 2 * r, cta.h);
    ctx.fillStyle = cta.fg;
    ctx.font = `900 ${cta.px}px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cta.text, cta.x + cta.w / 2, cta.y + cta.h / 2, cta.w);
    ctx.restore();
    return;
  }

  if (st.layout === 'photobooth') {
    // 4 khung ảnh dọc (cùng 1 ảnh nguồn) trên nền trắng + tiêu đề/
    // dòng phụ dưới (V48; theo bố cục photobooth 4 khung của Meitu).
    // Chữ tối đa 2 dòng mỗi loại (vùng chữ dưới dải ảnh chỉ còn ~22%).
    // V53: Story kéo dài hộp lấp đầy chiều cao (storyFillHeight).
    const textH = posterTextFlowHeight(ctx, st, W, 2, 2, 0.2);
    const fillH = storyFillHeight(W, H, H * 0.02, H * 0.02 + textH, H * 0.02, Math.round(H * layout.imgRatio));
    const frames = photoboothFrames(W, H, fillH ?? undefined);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(frames.outer.x, frames.outer.y, frames.outer.w, frames.outer.h);
    for (const f of frames.frames) {
      drawCoverFit(ctx, source, f.x, f.y, f.w, f.h);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = frames.outer.y + frames.outer.h + H * 0.02;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 2);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 2);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'beforeafter') {
    // Ảnh chia 2 nửa dọc (V49; theo banner Before/After trang chủ
    // Meitu thật, ảnh A06): nửa trái = nửa trái ảnh gốc, nửa phải =
    // nửa phải ảnh gốc + lớp phủ trắng mờ (sáng hơn, mô phỏng "sau"),
    // đường chia trắng ở giữa, nhãn "AFTER" trắng chữ tối ở góc trên
    // nửa phải. 2 nửa ghép lại thành đúng ảnh gốc (cover-fit toàn vùng
    // ảnh rồi cắt), không cover-fit từng nửa riêng (sẽ zoom lệch).
    // V53: Story kéo dài vùng ảnh lấp đầy chiều cao (storyFillHeight).
    const textH = posterTextFlowHeight(ctx, st, W, 3, 3, 0.2);
    const fillH = storyFillHeight(W, H, 0, H * 0.025 + textH, H * 0.02, Math.round(H * layout.imgRatio));
    const split = beforeAfterSplit(W, H, fillH ?? undefined);
    const imgH = split.imgH;
    if (source.width > 0 && source.height > 0) {
      const scale = Math.max(W / source.width, imgH / source.height);
      const cropW = W / scale;
      const cropH = imgH / scale;
      const cropX = (source.width - cropW) / 2;
      const cropY = (source.height - cropH) / 2;
      ctx.drawImage(source, cropX, cropY, cropW / 2, cropH, split.left.x, split.left.y, split.left.w, split.left.h);
      ctx.drawImage(source, cropX + cropW / 2, cropY, cropW / 2, cropH, split.right.x, split.right.y, split.right.w, split.right.h);
      // Nửa phải sáng hơn: lớp phủ trắng mờ 12%.
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(split.right.x, split.right.y, split.right.w, split.right.h);
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(split.divider.x, split.divider.y, split.divider.w, split.divider.h);
    const chip = beforeAfterChipRect(ctx, st, W, H);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(chip.x, chip.y, chip.w, chip.h);
    ctx.fillStyle = '#18181B';
    ctx.font = `900 ${chip.px}px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(chip.text, chip.x + chip.w / 2, chip.y + chip.h / 2, chip.w);
    // Tiêu đề/dòng phụ dưới vùng ảnh.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = imgH + H * 0.025;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'ninegrid') {
    // 9 ô vuông (V49; theo tính năng cắt 9 ô của Meitu): mỗi ô vẽ đúng
    // phần 1/9 của ảnh gốc — cover-fit nguồn vào toàn vùng trong rồi
    // cắt theo vị trí ô, nên 9 ô ghép lại thành đúng ảnh gốc.
    // V53: Story căn giữa khối (storyCenteredY) — ô vuông không kéo
    // dài được nên không đổi cạnh hộp, chỉ đổi mép trên.
    const textH = posterTextFlowHeight(ctx, st, W, 2, 2, 0.2);
    const gridBase = nineGridFrames(W, H);
    const centerY = storyCenteredY(W, H, gridBase.outer.h, H * 0.02 + textH);
    const grid = centerY == null ? gridBase : nineGridFrames(W, H, centerY);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(grid.outer.x, grid.outer.y, grid.outer.w, grid.outer.h);
    if (source.width > 0 && source.height > 0) {
      const innerX = grid.outer.x + grid.border;
      const innerY = grid.outer.y + grid.border;
      const innerW = grid.outer.w - grid.border * 2;
      const innerH = grid.outer.h - grid.border * 2;
      const scale = Math.max(innerW / source.width, innerH / source.height);
      const cropW = innerW / scale;
      const cropH = innerH / scale;
      const cropX = (source.width - cropW) / 2;
      const cropY = (source.height - cropH) / 2;
      for (const t of grid.tiles) {
        const sx = cropX + ((t.x - innerX) / innerW) * cropW;
        const sy = cropY + ((t.y - innerY) / innerH) * cropH;
        const sw = (t.w / innerW) * cropW;
        const sh = (t.h / innerH) * cropH;
        ctx.drawImage(source, sx, sy, sw, sh, t.x, t.y, t.w, t.h);
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = grid.outer.y + grid.outer.h + H * 0.02;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 2);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 2);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'longstrip') {
    // 3 dải ngang full-bleed (V50; theo tính năng cắt ảnh dài của
    // Meitu): mỗi dải vẽ đúng phần 1/3 chiều cao của ảnh gốc —
    // cover-fit nguồn vào toàn vùng ảnh rồi cắt theo vị trí dải,
    // nên 3 dải ghép lại thành đúng ảnh gốc. Khe trắng mỏng tách
    // các dải; không có hộp trắng bao ngoài (dải chạm mép poster).
    // V53: Story kéo dài vùng ảnh lấp đầy chiều cao (storyFillHeight).
    const textH = posterTextFlowHeight(ctx, st, W, 2, 2, 0.2);
    const fillH = storyFillHeight(W, H, 0, H * 0.02 + textH, H * 0.02, Math.round(H * layout.imgRatio));
    const fr = longStripFrames(W, H, fillH ?? undefined);
    const imgH = fr.imgH;
    if (source.width > 0 && source.height > 0) {
      const scale = Math.max(W / source.width, imgH / source.height);
      const cropW = W / scale;
      const cropH = imgH / scale;
      const cropX = (source.width - cropW) / 2;
      const cropY = (source.height - cropH) / 2;
      for (const s of fr.strips) {
        const sy = cropY + (s.y / imgH) * cropH;
        const sh = (s.h / imgH) * cropH;
        ctx.drawImage(source, cropX, sy, cropW, sh, s.x, s.y, s.w, s.h);
      }
    }
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < fr.strips.length - 1; i++) {
      const s = fr.strips[i]!;
      ctx.fillRect(0, s.y + s.h, W, fr.gap);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = imgH + H * 0.02;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 2);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 2);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'diptych') {
    // 2 khung cạnh nhau (V50; theo Collage Maker của Meitu): mỗi khung
    // vẽ đúng 1 nửa của ảnh gốc — cover-fit nguồn vào toàn vùng trong
    // rồi cắt theo vị trí khung, nên 2 khung ghép lại thành đúng ảnh
    // gốc. Hộp trắng ngoài + khe trắng tách 2 khung.
    // V53: Story kéo dài hộp lấp đầy chiều cao (storyFillHeight).
    const textH = posterTextFlowHeight(ctx, st, W, 2, 2, 0.2);
    const fillH = storyFillHeight(W, H, H * 0.02, H * 0.02 + textH, H * 0.02, Math.round(H * layout.imgRatio));
    const dp = diptychFrames(W, H, fillH ?? undefined);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(dp.outer.x, dp.outer.y, dp.outer.w, dp.outer.h);
    if (source.width > 0 && source.height > 0) {
      const innerX = dp.outer.x + dp.border;
      const innerY = dp.outer.y + dp.border;
      const innerW = dp.outer.w - dp.border * 2;
      const innerH = dp.outer.h - dp.border * 2;
      const scale = Math.max(innerW / source.width, innerH / source.height);
      const cropW = innerW / scale;
      const cropH = innerH / scale;
      const cropX = (source.width - cropW) / 2;
      const cropY = (source.height - cropH) / 2;
      for (const f of dp.frames) {
        const sx = cropX + ((f.x - innerX) / innerW) * cropW;
        const sy = cropY + ((f.y - innerY) / innerH) * cropH;
        const sw = (f.w / innerW) * cropW;
        const sh = (f.h / innerH) * cropH;
        ctx.drawImage(source, sx, sy, sw, sh, f.x, f.y, f.w, f.h);
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = dp.outer.y + dp.outer.h + H * 0.02;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 2);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 2);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'quadgrid') {
    // 4 ô 2×2 (V51; theo Collage Maker — dạng "template", 1 trong
    // 4 loại collage của Meitu): mỗi ô vẽ đúng 1/4 của ảnh gốc — cover-fit nguồn vào toàn vùng
    // trong rồi cắt theo vị trí ô, nên 4 ô ghép lại thành đúng ảnh
    // gốc. Hộp trắng ngoài hình chữ nhật đứng + khe trắng tách 4 ô.
    // V53: Story kéo dài hộp lấp đầy chiều cao (storyFillHeight).
    const textH = posterTextFlowHeight(ctx, st, W, 2, 2, 0.2);
    const fillH = storyFillHeight(W, H, H * 0.02, H * 0.02 + textH, H * 0.02, Math.round(H * layout.imgRatio));
    const qg = quadGridFrames(W, H, fillH ?? undefined);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(qg.outer.x, qg.outer.y, qg.outer.w, qg.outer.h);
    if (source.width > 0 && source.height > 0) {
      const innerX = qg.outer.x + qg.border;
      const innerY = qg.outer.y + qg.border;
      const innerW = qg.outer.w - qg.border * 2;
      const innerH = qg.outer.h - qg.border * 2;
      const scale = Math.max(innerW / source.width, innerH / source.height);
      const cropW = innerW / scale;
      const cropH = innerH / scale;
      const cropX = (source.width - cropW) / 2;
      const cropY = (source.height - cropH) / 2;
      for (const t of qg.tiles) {
        const sx = cropX + ((t.x - innerX) / innerW) * cropW;
        const sy = cropY + ((t.y - innerY) / innerH) * cropH;
        const sw = (t.w / innerW) * cropW;
        const sh = (t.h / innerH) * cropH;
        ctx.drawImage(source, sx, sy, sw, sh, t.x, t.y, t.w, t.h);
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = qg.outer.y + qg.outer.h + H * 0.02;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 2);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 2);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'freestyle') {
    // 2 khung lệch chéo tự do (V51; theo dạng "freestyle" của Collage
    // Maker Meitu): mỗi khung vẽ đúng 1 nửa của ảnh gốc — cover-fit
    // nguồn vào toàn vùng trong rồi cắt theo vị trí khung, nên 2
    // khung ghép lại thành đúng ảnh gốc (trừ vùng chồng, khung sau
    // đè lên khung trước — đúng thiết kế ghép tự do). Không có hộp
    // trắng bao ngoài; mỗi khung có viền trắng riêng, nền poster
    // lộ ra giữa các khung.
    // V53: Story kéo dài vùng trong lấp đầy chiều cao (storyFillHeight).
    const textH = posterTextFlowHeight(ctx, st, W, 2, 2, 0.2);
    const fillH = storyFillHeight(W, H, H * 0.02, H * 0.02 + textH, H * 0.02, Math.round(H * layout.imgRatio));
    const fs = freestyleFrames(W, H, fillH ?? undefined);
    if (source.width > 0 && source.height > 0) {
      const innerX = fs.inner.x;
      const innerY = fs.inner.y;
      const innerW = fs.inner.w;
      const innerH = fs.inner.h;
      const scale = Math.max(innerW / source.width, innerH / source.height);
      const cropW = innerW / scale;
      const cropH = innerH / scale;
      const cropX = (source.width - cropW) / 2;
      const cropY = (source.height - cropH) / 2;
      for (const f of fs.frames) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(f.x - fs.border, f.y - fs.border, f.w + fs.border * 2, f.h + fs.border * 2);
        const sx = cropX + ((f.x - innerX) / innerW) * cropW;
        const sy = cropY + ((f.y - innerY) / innerH) * cropH;
        const sw = (f.w / innerW) * cropW;
        const sh = (f.h / innerH) * cropH;
        ctx.drawImage(source, sx, sy, sw, sh, f.x, f.y, f.w, f.h);
      }
    } else {
      // Source rỗng: vẫn vẽ viền trắng riêng của 2 khung (không crash).
      for (const f of fs.frames) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(f.x - fs.border, f.y - fs.border, f.w + fs.border * 2, f.h + fs.border * 2);
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = fs.inner.y + fs.inner.h + H * 0.02;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 2);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 2);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'sixgrid') {
    // 6 ô 3×2 (V52; theo Collage Maker — dạng "template", 1 trong
    // 4 loại collage của S1 Wikipedia): mỗi ô vẽ đúng 1/6 của ảnh
    // gốc — cover-fit nguồn vào toàn vùng trong rồi cắt theo vị
    // trí ô, nên 6 ô ghép lại thành đúng ảnh gốc. Hộp trắng ngoài
    // + khe trắng tách 6 ô.
    // V53: Story kéo dài hộp lấp đầy chiều cao (storyFillHeight).
    const textH = posterTextFlowHeight(ctx, st, W, 2, 2, 0.2);
    const fillH = storyFillHeight(W, H, H * 0.02, H * 0.02 + textH, H * 0.02, Math.round(H * layout.imgRatio));
    const sg = sixGridFrames(W, H, fillH ?? undefined);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(sg.outer.x, sg.outer.y, sg.outer.w, sg.outer.h);
    if (source.width > 0 && source.height > 0) {
      const innerX = sg.outer.x + sg.border;
      const innerY = sg.outer.y + sg.border;
      const innerW = sg.outer.w - sg.border * 2;
      const innerH = sg.outer.h - sg.border * 2;
      const scale = Math.max(innerW / source.width, innerH / source.height);
      const cropW = innerW / scale;
      const cropH = innerH / scale;
      const cropX = (source.width - cropW) / 2;
      const cropY = (source.height - cropH) / 2;
      for (const t of sg.tiles) {
        const sx = cropX + ((t.x - innerX) / innerW) * cropW;
        const sy = cropY + ((t.y - innerY) / innerH) * cropH;
        const sw = (t.w / innerW) * cropW;
        const sh = (t.h / innerH) * cropH;
        ctx.drawImage(source, sx, sy, sw, sh, t.x, t.y, t.w, t.h);
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = sg.outer.y + sg.outer.h + H * 0.02;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 2);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 2);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'idsheet') {
    // 4 ảnh ID giống nhau 2×2 (V52; theo Smart ID Photo — tự xếp
    // trang in; tính năng BẢN PC, không phải app mobile): mỗi ô là
    // ảnh đầy đủ tỉ lệ 3:4, cover-fit riêng
    // từng ô (không cắt lát). Tờ trắng ngoài + khe trắng tách 4 ô.
    // Source rỗng: tờ trắng vẫn vẽ, không crash.
    // V53: Story căn giữa khối (storyCenteredY) — ô 3:4 không kéo
    // dài được nên không đổi chiều cao tờ, chỉ đổi mép trên.
    const textH = posterTextFlowHeight(ctx, st, W, 2, 2, 0.2);
    const idsBase = idSheetFrames(W, H);
    const centerY = storyCenteredY(W, H, idsBase.outer.h, H * 0.02 + textH);
    const ids = centerY == null ? idsBase : idSheetFrames(W, H, centerY);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(ids.outer.x, ids.outer.y, ids.outer.w, ids.outer.h);
    if (source.width > 0 && source.height > 0) {
      for (const c of ids.cells) {
        drawCoverFit(ctx, source, c.x, c.y, c.w, c.h);
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = ids.outer.y + ids.outer.h + H * 0.02;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 2);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 2);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'cafe') {
    // Ảnh trên + gạch accent + tiêu đề/dòng phụ + 3 hạt cà phê tròn
    // màu nâu sát đáy poster (V46). Hạt cà phê ở vị trí cố định gần
    // đáy, không đè chữ (dòng phụ kết thúc trước nhờ fit tối đa 3 dòng).
    const imgH = Math.round(H * layout.imgRatio);
    const pad = Math.max(2, Math.round(W * 0.012));
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(0, 0, W, imgH + pad);
    drawCoverFit(ctx, source, 0, 0, W, imgH);
    const rule = cafeRuleRect(W, H);
    ctx.fillStyle = accent;
    ctx.fillRect(rule.x, rule.y, rule.w, rule.h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = rule.y + rule.h + H * 0.015;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = y + subPx * 0.2;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    for (const b of cafeBeans(W, H)) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'thanks') {
    // Ảnh trên khung viền accent đơn + tiêu đề + dòng phụ trên dải
    // ruy-băng accent full-width (V46). Không có dòng phụ thì chỉ vẽ
    // gạch accent ngắn dưới tiêu đề, không vẽ dải.
    const baseImgH = Math.round(H * layout.imgRatio);
    // V53: Story kéo dài vùng ảnh lấp đầy chiều cao. Dưới ảnh còn tiêu
    // đề + dải ruy-băng (cao band.h, không phụ thuộc imgH) hoặc gạch
    // accent khi không có dòng phụ.
    const band0 = thanksBandRect(ctx, st, W, H);
    const parts = fitPosterTextParts(ctx, st, W, 3, 3);
    const titleH = parts.titleLines * parts.titlePx * 1.25;
    const belowH = band0
      ? H * 0.03 + titleH + H * 0.02 + band0.h
      : H * 0.03 + titleH + parts.subPx * 0.2 + Math.max(2, parts.subPx * 0.12);
    const fillH = storyFillHeight(W, H, 0, belowH, H * 0.02, baseImgH);
    const imgH = fillH ?? baseImgH;
    drawCoverFit(ctx, source, 0, 0, W, imgH);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2, Math.round(W * 0.008));
    ctx.strokeRect(0, 0, W, imgH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let y = imgH + H * 0.03;
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${title.px}px ${family}`;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    const band = thanksBandRect(ctx, st, W, H, imgH);
    if (band) {
      ctx.fillStyle = accent;
      ctx.fillRect(band.x, band.y, band.w, band.h);
      ctx.fillStyle = bg.dark ? '#18181B' : '#FFFFFF';
      ctx.font = `500 ${band.px}px ${family}`;
      const padY = Math.max(4, Math.round(band.px * 0.55));
      let sy = band.y + padY;
      for (const line of band.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += band.px * 1.4;
      }
    } else {
      const ruleW = W * 0.12;
      ctx.fillStyle = accent;
      ctx.fillRect((W - ruleW) / 2, y + subPx * 0.2, ruleW, Math.max(2, subPx * 0.12));
    }
    ctx.restore();
    return;
  }

  // quote / portrait / promo / sale: ảnh trên, viền trắng mảnh tách khỏi nền.
  // V53: Story kéo dài vùng ảnh lấp đầy chiều cao (quote/portrait/sale);
  // promo đã có khung viền tới đáy nên không đổi.
  const baseImgH = Math.round(H * layout.imgRatio);
  const pad = Math.max(2, Math.round(W * 0.012));
  let imgH = baseImgH;
  // V54 (F3): fit tiêu đề/dòng phụ của quote/portrait (tính 1 lần ở
  // nhánh belowH, vẽ lại ở nhánh chữ dưới) — xem nhánh else bên dưới.
  let qpTitleFit: { lines: string[]; px: number } | null = null;
  let qpSubFit: { lines: string[]; px: number } | null = null;
  if (st.layout === 'quote' || st.layout === 'portrait' || st.layout === 'sale') {
    let belowH: number;
    if (st.layout === 'sale') {
      // Dải tiêu đề đỏ (cao bandH) + dòng phụ dưới.
      const saleTitle = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 2);
      const bandH = Math.max(titlePx * 1.9, saleTitle.lines.length * saleTitle.px * 1.25 + H * 0.02);
      const saleSub = st.subtitle
        ? fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3)
        : { lines: [], px: subPx };
      belowH = pad + bandH + H * 0.02 + saleSub.lines.length * saleSub.px * 1.4;
    } else {
      // V54 (F3): tiêu đề/dòng phụ co chữ cho vừa tối đa 3 dòng mỗi
      // loại (fitPosterText — cùng cơ chế 13 bố cục fit khác), thay
      // cho wrap không giới hạn dòng có sẵn từ V52 (chữ LONG tràn
      // khỏi khung: 4:5 tràn 5 dòng, Story tràn 3 dòng — đo thật).
      // Chữ ngắn (≤3 dòng ở cỡ gốc) vẽ y hệt cũ: fit trả scale 1,
      // belowH + vị trí vẽ không đổi, 4:5 giữ nguyên số V53.
      // Chữ dài co dần tới 0,42 rồi vẫn giữ đủ dòng (không cắt …);
      // belowH tính từ cỡ/dòng THỰC ĐÃ FIT nên Story vẫn lấp đầy.
      qpTitleFit = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
      qpSubFit = st.subtitle
        ? fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3)
        : { lines: [], px: subPx };
      belowH =
        pad + H * 0.025 + qpTitleFit.lines.length * qpTitleFit.px * 1.25 +
        (st.subtitle ? (st.layout === 'quote' ? qpSubFit.px * 0.9 : 0) + qpSubFit.lines.length * qpSubFit.px * 1.4 : 0);
      // V54 (F3) — co thêm theo chiều cao khả dụng ở poster KHÔNG cao:
      // giới hạn 3 dòng chưa đủ khi ảnh chiếm phần lớn chiều cao
      // (portrait imgRatio 0,76: 4:5 chỉ còn 297px cho chữ, LONG cần
      // 378px sau bước co dòng — đo thật, vẫn tràn 1 dòng). Ở poster
      // không cao ảnh cố định baseImgH nên chữ phải vừa trong
      // H − baseImgH − lề đáy (H*0,02, cùng chuẩn Story); co cả 2 cỡ
      // thêm 0,85/lượt rồi wrap lại (số dòng chỉ giảm hoặc giữ nguyên
      // nên vẫn ≤ 3 dòng). Ở Story ảnh kéo dài nên không cần bước này.
      if (!isTallPoster(W, H)) {
        const availBelow = H - baseImgH - H * 0.02;
        let guard = 0;
        while (belowH > availBelow && guard < 8) {
          const tPx = Math.max(8, Math.floor(qpTitleFit.px * 0.85));
          const sPx = Math.max(8, Math.floor(qpSubFit.px * 0.85));
          if (tPx === qpTitleFit.px && sPx === qpSubFit.px) break;
          ctx.font = `900 ${tPx}px ${family}`;
          const tLines = wrapPosterText(ctx, st.title, maxTextW);
          let sLines: string[] = [];
          if (st.subtitle) {
            ctx.font = `500 ${sPx}px ${family}`;
            sLines = wrapPosterText(ctx, st.subtitle, maxTextW);
          }
          qpTitleFit = { lines: tLines, px: tPx };
          qpSubFit = { lines: sLines, px: sPx };
          belowH =
            pad + H * 0.025 + tLines.length * tPx * 1.25 +
            (st.subtitle ? (st.layout === 'quote' ? sPx * 0.9 : 0) + sLines.length * sPx * 1.4 : 0);
          guard++;
        }
      }
    }
    imgH = storyFillHeight(W, H, 0, belowH, H * 0.02, baseImgH) ?? baseImgH;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(0, 0, W, imgH + pad);
  drawCoverFit(ctx, source, 0, 0, W, imgH);

  // ── Chữ ──
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  if (st.layout === 'sale') {
    // Nhãn SALE nhập được mức giảm (V44): kiểu + góc do user chọn,
    // trống thì ẩn nhãn; dải tiêu đề đỏ + dòng phụ dưới như V43.
    // V53: nhãn bám chiều cao ảnh đã lấp đầy Story (imgH mới).
    drawSaleBadge(ctx, st, W, H, imgH);
    const title = fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 2);
    const bandY = imgH + pad;
    const bandH = Math.max(titlePx * 1.9, title.lines.length * title.px * 1.25 + H * 0.02);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, bandY, W, bandH);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${title.px}px ${family}`;
    let y = bandY + (bandH - title.lines.length * title.px * 1.25) / 2;
    for (const line of title.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += title.px * 1.25;
    }
    if (st.subtitle) {
      const sub = fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3);
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${sub.px}px ${family}`;
      let sy = bandY + bandH + H * 0.02;
      for (const line of sub.lines) {
        ctx.fillText(line, W / 2, sy, maxTextW);
        sy += sub.px * 1.4;
      }
    }
    ctx.restore();
    return;
  }

  if (st.layout === 'promo') {
    // Khung viền accent chứa tiêu đề + dòng phụ.
    const boxX = margin;
    const boxY = imgH + pad + H * 0.02;
    const boxW = W - margin * 2;
    const boxH = H - boxY - H * 0.025;
    ctx.strokeStyle = bg.dark ? '#FBBF24' : '#DB2777';
    ctx.lineWidth = Math.max(2, Math.round(W * 0.006));
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    // V55 (F3): tiêu đề/dòng phụ co chữ cho vừa tối đa 3 dòng mỗi loại
    // (fitPosterText — cùng cơ chế quote/portrait V54 + 13 bố cục fit
    // khác), thay cho wrap không giới hạn dòng (LONG tràn 4 dòng ở 4:5
    // = 230px khỏi đáy poster ở 1080 / 116px ở W=540, 1 dòng ở Story
    // = 2px ở 1080 / 3px ở W=540 — đo thật). Chữ ngắn (≤3 dòng ở cỡ
    // gốc) vẽ y hệt cũ: fit trả scale 1. Khung promo KHÔNG đổi hình
    // học (boxY/boxH/boxBottom giữ nguyên) — chỉ chữ trong khung co.
    const textW = boxW - margin;
    let titleFit = fitPosterText(ctx, st.title, textW, titlePx, family, 900, 3);
    let subFit = st.subtitle
      ? fitPosterText(ctx, st.subtitle, textW, subPx, family, 500, 3)
      : { lines: [], px: subPx };
    // Bước 2 — co thêm theo chiều cao khung: khối chữ phải vừa trong
    // khung với cùng lề 14% boxH trên/dưới (lề trên có sẵn của thiết
    // kế, lấy đối xứng làm lề dưới — khác quote/portrait V54 ở chỗ
    // khung promo cố định tới đáy nên không có "chiều cao khả dụng
    // dưới ảnh" mà có "chiều cao khả dụng trong khung"); co cả 2 cỡ
    // 0,85/lượt, tối đa 8 lượt, sàn 8px; wrap lại mỗi lượt (số dòng
    // chỉ giảm hoặc giữ nguyên nên vẫn ≤ 3 dòng). Với LONG: bước 1
    // đã đủ (textH 303px < 413,5px ở 4:5/1080) — bước này chỉ là
    // lưới an toàn cho chữ dài hơn LONG.
    const textTop = boxY + boxH * 0.14;
    const availTextH = boxH * 0.72;
    const textH = () =>
      titleFit.lines.length * titleFit.px * 1.25 +
      (st.subtitle ? subFit.px * 0.3 + subFit.lines.length * subFit.px * 1.4 : 0);
    let guard = 0;
    while (textH() > availTextH && guard < 8) {
      const tPx = Math.max(8, Math.floor(titleFit.px * 0.85));
      const sPx = Math.max(8, Math.floor(subFit.px * 0.85));
      if (tPx === titleFit.px && sPx === subFit.px) break;
      ctx.font = `900 ${tPx}px ${family}`;
      const tLines = wrapPosterText(ctx, st.title, textW);
      let sLines: string[] = [];
      if (st.subtitle) {
        ctx.font = `500 ${sPx}px ${family}`;
        sLines = wrapPosterText(ctx, st.subtitle, textW);
      }
      titleFit = { lines: tLines, px: tPx };
      subFit = { lines: sLines, px: sPx };
      guard++;
    }
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${titleFit.px}px ${family}`;
    let y = textTop;
    for (const line of titleFit.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += titleFit.px * 1.25;
    }
    if (st.subtitle) {
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${subFit.px}px ${family}`;
      for (const line of subFit.lines) {
        ctx.fillText(line, W / 2, y + subFit.px * 0.3, maxTextW);
        y += subFit.px * 1.4;
      }
    }
  } else {
    // V54 (F3): vẽ bằng đúng fit đã tính ở trên (cùng cỡ/dòng với
    // belowH) — chữ LONG co nhỏ thay vì tràn khỏi khung.
    const titleFit = qpTitleFit ?? fitPosterText(ctx, st.title, maxTextW, titlePx, family, 900, 3);
    const subFit = qpSubFit ?? (st.subtitle ? fitPosterText(ctx, st.subtitle, maxTextW, subPx, family, 500, 3) : { lines: [], px: subPx });
    let y = imgH + pad + H * 0.025;
    ctx.fillStyle = colors.title;
    ctx.font = `900 ${titleFit.px}px ${family}`;
    for (const line of titleFit.lines) {
      ctx.fillText(line, W / 2, y, maxTextW);
      y += titleFit.px * 1.25;
    }
    if (st.subtitle) {
      // Dấu gạch accent ngắn trên dòng phụ (quote) / sát tiêu đề (portrait).
      if (st.layout === 'quote') {
        const ruleW = W * 0.12;
        ctx.fillStyle = bg.dark ? '#FBBF24' : '#DB2777';
        ctx.fillRect((W - ruleW) / 2, y + subFit.px * 0.2, ruleW, Math.max(2, subFit.px * 0.12));
        y += subFit.px * 0.9;
      }
      ctx.fillStyle = colors.sub;
      ctx.font = `500 ${subFit.px}px ${family}`;
      for (const line of subFit.lines) {
        ctx.fillText(line, W / 2, y, maxTextW);
        y += subFit.px * 1.4;
      }
    }
  }

  ctx.restore();
}

/** Tạo canvas poster cỡ xuất (browser-only: dùng document.createElement). */
export function exportPoster(
  source: HTMLCanvasElement,
  st: DesignState,
  sizeId: DesignExportSizeId,
): HTMLCanvasElement {
  const { w, h } = posterSize(sizeId);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Không thể tạo poster.');
  }
  drawPoster(ctx, source, st, w, h);
  return canvas;
}
