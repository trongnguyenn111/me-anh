/* VÒNG 42 (F5) — Thay chữ trên ảnh (Seamless Text Replacement, bản gần đúng).
 * Nguồn đã xác minh: Meitu có "Seamless Text Replacement — sửa chữ không
 * dấu" (MEITU-COMPARISON-39.md dòng 97, nguồn W S3/S4 thứ cấp, bản PC).
 * Mê Ảnh đã có chèn chữ (text overlay) + inpaint xoá vật, nhưng chưa có flow
 * thay chữ. Flow ở đây: khoanh hình chữ nhật quanh chữ cũ → inpaint xoá
 * chữ cũ (tái dùng inpaint.ts) → gõ chữ mới → vẽ chữ mới đè đúng ô đó
 * (tái dùng font của texttemplates.ts).
 *
 * VÒNG 43 (F3) — trả nợ V42: nhiều dòng + font tiếng Việt + kiểm tràn dọc
 * dấu tiếng Việt.
 *  (a) Nhiều dòng: newText xuống dòng (\n), mỗi dòng vẽ riêng trong hộp,
 *      căn trái/giữa (item.align), giãn dòng item.lineGap (1..2, mặc định 1.2).
 *  (b) Font tiếng Việt: thêm lựa chọn 'bevn' = Be Vietnam Pro.
 *      V43: load từ Google Fonts trong src/index.css, đã đo thật bằng
 *      headless Chromium: document.fonts.check('700 40px "Be Vietnam
 *      Pro"') = true, chữ Ế vẽ ra pixel thật cao hơn E 8px (dấu mũ +
 *      dấu sắc hiện, không tofu). Mặc định mục mới dùng 'bevn'.
 *      V44 (F5): font ĐÃ BUNDLE OFFLINE — 2 weight 400/700 (subset
 *      vietnamese + latin, 67.320 byte) trong public/fonts/, khai báo
 *      @font-face local trong src/index.css (SIL OFL 1.1, xem
 *      public/fonts/OFL.txt). Thay chữ vẽ đúng dấu cả khi không mạng;
 *      các weight 300/500/600 của giao diện vẫn cần mạng (xem panel).
 *      V45 (F6): bundle THÊM 3 weight 300/500/600 (subset vietnamese +
 *      latin, 102.432 byte) — giờ cả 5 weight Be Vietnam Pro trong
 *      @import (300–700) đều offline. Thay chữ có chọn độ đậm
 *      (item.weight 300/400/500/600/700, xem TEXT_WEIGHT_OPTIONS);
 *      drawTextReplace vẽ bằng đúng weight đó thay vì chỉ bold?700:400.
 *      V46 (F4): bundle THÊM weight 900 (latin 21.760 + vietnamese
 *      12.072 = 33.832 byte) — mẫu chữ overlay 'magazine'
 *      (texttemplates.ts) VÀ mẫu thiết kế design.ts (poster/sale badge,
 *      khi font = bevn) đều vẽ tiêu đề bằng `900 ...px` nên 900 là
 *      weight dùng thật, không chỉ Thay chữ; panel Thay chữ cho chọn
 *      thêm 'Rất đậm 900'. Estimator Node giờ phân biệt được weight
 *      (xem weightWidthFactor — hiệu chuẩn bằng measureText thật,
 *      40px 'TIẾNG VIỆT': 219/219/223/228/231/234 cho 300–900).
 *      V48 (F4): HIỆU CHUẨN LẠI estimator chiều rộng tuyệt đối (trả nợ
 *      V47) — estimator cũ đánh giá THẤP thật: 'TIẾNG VIỆT' 40px chỉ
 *      190px vs canvas thật 219px (probe V46, Chromium headless-shell)
 *      / 221,08px (đo lại V48, Chromium 1187 — lệch 1% do build
 *      Chromium khác, không phải do đo sai; xem work/v48/f4). Nguyên
 *      nhân: hệ số mặc định 0,55 đúng cho chữ thường (trung bình thật
 *      0,558) nhưng thấp cho chữ HOA (thật 0,692) và số (0,633), còn
 *      space 0,30 thì cao hơn thật (0,230) — nên chuỗi càng nhiều chữ
 *      hoa càng lệch (tệ nhất 'XIN CHAO' −21%). Giờ estimator phân
 *      nhóm ký tự theo số đo thật từng ký tự đơn (xem weightWidthFactor
 *      / estimateTextWidth): sai số trung bình trên 18 chuỗi thực tế
 *      × 6 weight × 3 cỡ còn 1,94% (cũ 7,69%), lớn nhất 5,6% (cũ
 *      21,2%); 'TIẾNG VIỆT' 40px w400: 226,8px vs thật 221,08px
 *      (+2,6%, cũ −14,1%). Hệ số weight cũng hiệu chuẩn lại theo tỉ lệ
 *      thật trung bình (lệch tỉ lệ lớn nhất 0,0063 ≤ 0,032 như V46).
 *      Vẫn là ƯỚC LƯỢNG (mỗi nhóm 1 hệ số — glyph trong nhóm vẫn lệch
 *      nhau, vd. 'O' 0,826 vs 'I' 0,258 đều tính 0,70/0,27) — đường
 *      canvas thật dùng ctx.measureText.
 *      V49 (F4): NỐI ESTIMATOR VÀO PANEL — trả nợ V48: estimator trước
 *      đây không có caller trong app nên bị tree-shake khỏi bundle
 *      (build byte-identical sau khi hiệu chuẩn). Giờ panel Thay chữ
 *      gọi estimateTextFit (dưới đây) để kiểm tra fit NGAY KHI GÕ
 *      (không cần ctx.measureText — panel không có canvas): báo khi
 *      chữ vượt khung / cỡ cố định quá to (chữ sẽ bị thu nhỏ khi vẽ).
 *      Ước lượng chỉ đúng cho font Be Vietnam Pro (đã hiệu chuẩn trên
 *      font đó) nên panel chỉ hiện kiểm tra khi font = 'bevn'. Kèm
 *      theo: HIỆU CHUẨN LẠI CHIỀU CAO estimator (trả nợ V43 — ghi chú
 *      V43 ghi ascent 'TIẾNG VIỆT' 37px là SAI, đo lại V49 là 45–46px;
 *      xem estimateTextMetrics): fit ước cho chữ hoa có dấu kép giờ
 *      khớp canvas thật trong 1px (trước lệch 4px).
 *      V50 (F4): HIỆU CHUẨN LẠI CHIỀU RỘNG estimator (trả nợ V49 —
 *      probe ma trận fit V50 tìm được 184/1548 ca lệch fit > 2px, 39
 *      verdict tràn/vừa sai, tệ nhất 12px ở chuỗi dấu câu w900):
 *      bỏ bảng nhóm V48, thay bằng bảng tra từng ký tự [w300, w400,
 *      w900] đo thật + nội suy weight từng đoạn (lệch nội suy ≤ 0,21%);
 *      descent ogonek (ą/ę) 0,20 thay vì 0,25 (đo thật 0,175–0,20,
 *      cũ ước 10px vs thật 7px — vượt ngưỡng ±2,4px của V49).
 *      Subset latin-ext CÓ trên Google Fonts (đã kiểm tra css2 ngày
 *      09/12/2026: đủ 3 subset latin/latin-ext/vietnamese cho cả 6
 *      weight) nhưng KHÔNG bundle — tiếng Việt dùng subset vietnamese,
 *      latin-ext chỉ chứa ký tự châu Âu khác (xem report V46-F4).
 *  (c) Kiểm tràn dọc dấu tiếng Việt: fit 2 chiều — không chỉ chiều rộng
 *      mà cả chiều cao THỰC của từng dòng (actualBoundingBoxAscent +
 *      actualBoundingBoxDescent đo bằng ctx.measureText). Đo thật 40px:
 *      'TIẾNG VIỆT' bold cao 37 + dưới 8 = 45px (1.125×cỡ chữ), trong khi
 *      'XIN CHAO' chỉ 28 + 0 = 28px (0.7×cỡ) — fit chỉ theo cỡ chữ
 *      (≤ 85% chiều cao ô như V42) sẽ cắt dấu. Vẽ bằng textBaseline
 *      'alphabetic' + baseline tính tay từ ascent từng dòng nên mép trên
 *      glyph = đúng mép trên khối đã fit (không lệch như 'middle' — 'middle'
 *      căn theo em-box, lệch khỏi tâm ascent/descent thật).
 *
 * GIỚI HẠN GHI RÕ (panel cũng ghi): chữ cũ xoá bằng LẤP NỀN (inpaint),
 * không phải AI sinh chữ; chữ mới là chữ VẼ ĐÈ, font có thể khác font gốc.
 *
 * File này thuần logic (không DOM): boxToStrokes / fitFontSize / estimator
 * chạy được bằng Node để harness kiểm chứng; chỉ drawTextReplace cần
 * CanvasRenderingContext2D (app thật) và được harness chạy qua SoftCtx.
 */
import { inpaintImageData, type InpaintStroke } from './inpaint';
import { fontFamily } from './texttemplates';
import {
  KERN_ATOMIC_V51,
  KERN_EXCEPTIONS_V51,
  KERN_TABLE_V51,
  KERN_VIET_V51,
} from './textreplace-kern';

/** Hộp bao chữ cũ — toạ độ tương đối 0..1 theo ảnh (đã crop/xoay). */
export interface TextReplaceBox {
  x: number; // 0..1, mép trái
  y: number; // 0..1, mép trên
  w: number; // 0..1, chiều rộng
  h: number; // 0..1, chiều cao
}

/** Căn dòng của chữ mới (V43). */
export type TextReplaceAlign = 'left' | 'center';

/** 1 mục thay chữ trong EditState. size = 0 → tự fit theo ô (mặc định);
 *  size > 0 = cỡ chữ tối đa, tính theo chiều rộng ảnh (cùng quy ước với
 *  overlay text: size * w = px) — fit vẫn kẹp xuống nếu chữ dài hơn ô.
 *  newText nhiều dòng: tách bằng \n (tối đa 10 dòng, xem normalize).
 *  lineGap = hệ số giãn dòng (1..2, mặc định 1.2). */
export interface TextReplaceItem {
  box: TextReplaceBox;
  newText: string;
  font: string; // id trong FONT_OPTIONS ('sans' | 'bevn' | 'serif' | 'mono')
  size: number; // 0 = tự fit, >0 = cỡ tối đa (phần của chiều rộng ảnh)
  color: string; // hex
  bold: boolean; // V45 (F6): giữ để tương thích bản ghi cũ — luôn đồng bộ với weight (bold = weight >= 700); đường vẽ dùng weight, không dùng bold trực tiếp
  weight: number; // V46 (F4): độ đậm chữ Thay chữ — 300 | 400 | 500 | 600 | 700 | 900 (mặc định 400); cả 6 weight Be Vietnam Pro đã bundle offline (xem TEXT_WEIGHT_OPTIONS)
  italic: boolean;
  align: TextReplaceAlign; // V43: căn dòng — 'center' mặc định
  lineGap: number; // V43: hệ số giãn dòng, 1..2, mặc định 1.2
}

/** Độ đậm chữ Thay chữ (V45 F6, mở rộng 900 ở V46 F4) — 6 lựa chọn,
 *  cả 6 weight Be Vietnam Pro đã bundle offline (public/fonts/,
 *  @font-face trong src/index.css). Weight 900: mẫu chữ overlay
 *  'magazine' (texttemplates.ts) + mẫu thiết kế design.ts (poster/sale
 *  badge, khi font = bevn) đều vẽ bằng `900 ...px` nên là weight dùng
 *  thật — từ V46 panel Thay chữ cũng cho chọn. */
export type TextReplaceWeight = 300 | 400 | 500 | 600 | 700 | 900;
export const TEXT_WEIGHT_OPTIONS: { weight: TextReplaceWeight; label: string }[] = [
  { weight: 300, label: 'Nhẹ 300' },
  { weight: 400, label: 'Thường 400' },
  { weight: 500, label: 'Vừa 500' },
  { weight: 600, label: 'Đậm vừa 600' },
  { weight: 700, label: 'Đậm 700' },
  { weight: 900, label: 'Rất đậm 900' },
];
const VALID_WEIGHTS: readonly number[] = [300, 400, 500, 600, 700, 900];

/** Weight thực tế để vẽ 1 mục: weight hợp lệ thì dùng nó, không thì suy
 *  ra từ cờ bold của bản ghi cũ (bold → 700, còn lại 400). */
export function resolveTextWeight(item: TextReplaceItem): TextReplaceWeight {
  if (typeof item.weight === 'number' && VALID_WEIGHTS.includes(item.weight)) {
    return item.weight as TextReplaceWeight;
  }
  return item.bold ? 700 : 400;
}

export const DEFAULT_TEXT_REPLACE_ITEM: TextReplaceItem = {
  box: { x: 0.3, y: 0.4, w: 0.4, h: 0.12 },
  newText: '',
  font: 'bevn', // V43: mặc định font tiếng Việt (Be Vietnam Pro, app đã có)
  size: 0,
  color: '#111111',
  bold: false,
  weight: 400, // V45 (F6): mặc định Thường
  italic: false,
  align: 'center',
  lineGap: 1.2,
};

/** Tối đa 10 dòng chữ mới (V43) — quá thì chỉ giữ 10 dòng đầu. */
export const TEXT_REPLACE_MAX_LINES = 10;

const clamp01 = (v: number): number => (v <= 0 ? 0 : v >= 1 ? 1 : v);

/** Tách chữ mới thành các dòng (V43): \n / \r\n / \r. Bỏ các dòng trống ở
 *  cuối (gõ thừa Enter không tạo dòng trống vô ích), giữ dòng trống ở giữa
 *  (ngắt đoạn có chủ ý). Tối đa TEXT_REPLACE_MAX_LINES dòng. */
export function splitTextLines(text: string): string[] {
  const lines = text.split(/\r\n|\r|\n/);
  while (lines.length > 1 && lines[lines.length - 1]!.trim() === '') lines.pop();
  return lines.slice(0, TEXT_REPLACE_MAX_LINES);
}

/** Chuẩn hoá 1 mục thay chữ từ bản ghi cũ — mục sai kiểu thì bỏ (trả null).
 *  Box suy biến (w/h <= 0 sau khi kẹp) cũng bỏ. newText cắt tối đa 200 ký tự.
 *  V43: align lạ → 'center', lineGap lạ/vượt biên → kẹp 1..2 (mặc định 1.2). */
export function normalizeTextReplaceItem(raw: unknown): TextReplaceItem | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const boxRaw = r.box;
  if (typeof boxRaw !== 'object' || boxRaw === null || Array.isArray(boxRaw)) return null;
  const b = boxRaw as Record<string, unknown>;
  const nums = ['x', 'y', 'w', 'h'].map((k) => b[k]);
  if (nums.some((v) => typeof v !== 'number' || !Number.isFinite(v))) return null;
  const box: TextReplaceBox = {
    x: clamp01(b.x as number),
    y: clamp01(b.y as number),
    w: clamp01(b.w as number),
    h: clamp01(b.h as number),
  };
  if (box.w <= 0.005 || box.h <= 0.005) return null;
  if (typeof r.newText !== 'string') return null;
  if (typeof r.color !== 'string' || r.color.length === 0) return null;
  const size = typeof r.size === 'number' && Number.isFinite(r.size) ? Math.max(0, Math.min(0.5, r.size)) : 0;
  const align: TextReplaceAlign = r.align === 'left' ? 'left' : 'center';
  const lineGapRaw = typeof r.lineGap === 'number' && Number.isFinite(r.lineGap) ? r.lineGap : 1.2;
  const lineGap = Math.max(1, Math.min(2, lineGapRaw));
  // Cắt 200 ký tự rồi cắt tiếp 10 dòng đầu (V43).
  const text = splitTextLines(r.newText.slice(0, 200)).join('\n');
  // V45 (F6): weight hợp lệ (300/400/500/600/700/900) thì dùng; không thì suy
  // ra từ cờ bold của bản ghi cũ (bold → 700, còn lại 400) để mục cũ giữ
  // nguyên độ đậm sau khi nâng cấp. bold luôn đồng bộ: weight >= 700.
  const wRaw = typeof r.weight === 'number' && Number.isFinite(r.weight) ? Math.round(r.weight) : NaN;
  const weight = VALID_WEIGHTS.includes(wRaw) ? wRaw : (r.bold === true ? 700 : 400);
  return {
    box,
    newText: text,
    font: typeof r.font === 'string' && r.font.length > 0 ? r.font : 'sans',
    size,
    color: r.color,
    bold: weight >= 700,
    weight,
    italic: r.italic === true,
    align,
    lineGap,
  };
}

/** Chuẩn hoá mảng thay chữ — không phải mảng → []; tối đa 20 mục. */
export function normalizeTextReplacements(raw: unknown): TextReplaceItem[] {
  if (!Array.isArray(raw)) return [];
  const out: TextReplaceItem[] = [];
  for (const entry of raw) {
    const item = normalizeTextReplaceItem(entry);
    if (item) out.push(item);
    if (out.length >= 20) break;
  }
  return out;
}

/**
 * Phủ kín hộp chữ bằng các nét tròn inpaint (InpaintStroke: x/y 0..1,
 * r = bán kính theo cạnh nhỏ của ảnh).
 *
 * Lỗ hổng lưới tròn (Kado chỉ đúng ở V42): lưới vuông cạnh s, tròn r = s/2
 * thì góc ô hở tới 0.207·s. Khắc phục bằng 2 lớp: (1) bước lưới = r (không
 * phải 2r) → điểm xa tâm gần nhất ≤ r/√2 ≈ 0.707r < r, phủ kín tuyệt đối
 * kể cả góc trong; (2) tâm lưới trải từ mép này tới mép kia của box (kể cả
 * 4 góc box) + bán kính phình 5% để che viền chữ sát mép. inpaint.ts còn
 * tự dilate mask thêm 2px. Harness đo phủ kín 100% pixel trong box.
 * Box suy biến → [].
 */
export function boxToStrokes(item: TextReplaceItem, w: number, h: number): InpaintStroke[] {
  const { box } = item;
  if (w <= 0 || h <= 0 || box.w <= 0 || box.h <= 0) return [];
  const x0 = box.x * w;
  const y0 = box.y * h;
  const x1 = (box.x + box.w) * w;
  const y1 = (box.y + box.h) * h;
  const minSide = Math.min(w, h);
  const rPx = Math.max(2, (box.h * h) / 2) * 1.05;
  const step = rPx; // ≤ r → phủ kín (xem ghi chú trên)
  // Tâm lưới LÙI VÀO trong r/2 khỏi mép box (VÒNG 42, sau đo halo):
  // góc box cách tâm gần nhất r/√2 ≈ 0.707r < r nên vẫn phủ kín 100%,
  // nhưng mask chỉ tràn ra ngoài ô ~r/2 (+ dilate 2px của inpaint) thay
  // vì cả r như khi đặt tâm trên mép — dải lấp mờ ngoài ô thu hẹp một nửa.
  const axis = (a0: number, a1: number): number[] => {
    if (a1 - a0 <= rPx) return [(a0 + a1) / 2];
    // Tâm từ a0+r/2 tới a1-r/2, chia đều sao cho bước ≤ r (phủ kín, xem trên).
    const span = (a1 - a0) - rPx;
    const intervals = Math.max(1, Math.ceil(span / step));
    const gap = span / intervals;
    const pts: number[] = [];
    for (let i = 0; i <= intervals; i++) pts.push(a0 + rPx / 2 + i * gap);
    return pts;
  };
  const xs = axis(x0, x1);
  const ys = axis(y0, y1);
  const strokes: InpaintStroke[] = [];
  for (const cy of ys) {
    for (const cx of xs) {
      strokes.push({ x: cx / w, y: cy / h, r: rPx / minSide });
    }
  }
  return strokes;
}

/** Hệ số rộng theo weight (V48 F4 — hiệu chuẩn lại từ V46) — đo bằng
 *  measureText THẬT (headless Chromium 1187, Be Vietnam Pro 40px, 18/18
 *  face loaded; xem work/v48/f4/scratch/measure-v48-f4.json). Tỉ lệ rộng
 *  so với weight 400, TRUNG BÌNH trên 18 chuỗi thực tế (tiếng Việt có
 *  dấu + latin-ext + tiếng Anh + số): 300 ≈ 0,984, 500 ≈ 1,011,
 *  600 ≈ 1,022, 700 ≈ 1,034, 900 ≈ 1,056 — làm tròn 2 chữ số. Lệch tỉ lệ
 *  lớn nhất vs trung bình thật = 0,0063 (≤ 0,032 như V46; bảng cũ
 *  0,99/1,02/1,04/1,08/1,10 lệch tới 0,046 vì chỉ hiệu chuẩn trên 5
 *  chuỗi, riêng 700/900 lệch 0,045/0,042). Vẫn là ƯỚC LƯỢNG (1 hệ số
 *  nhân chung cho mọi ký tự — chữ thật có glyph bằng nhau mọi weight,
 *  vd. 'mmmm' = 142,88px ở cả 6 weight, và 'iiii' nhảy bậc) — đường
 *  canvas thật dùng ctx.measureText. Hệ số tăng đơn điệu theo weight
 *  nên estimator cho cùng chuỗi ở 6 weight ra 6 chiều rộng khác nhau
 *  theo đúng thứ tự 300 < 400 < 500 < 600 < 700 < 900. */
export const TEXT_WEIGHT_WIDTH_FACTORS: Readonly<Record<number, number>> = {
  300: 0.99,
  400: 1.0,
  500: 1.01,
  600: 1.02,
  700: 1.04,
  900: 1.06,
};

/** Hệ số rộng cho 1 weight: weight hợp lệ thì tra bảng; weight lạ thì
 *  kẹp về gần nhất (≤ 400 → 1,0; ≥ 900 → 1,06). */
export function weightWidthFactor(weight: number): number {
  if (typeof weight !== 'number' || !Number.isFinite(weight)) return 1;
  if (TEXT_WEIGHT_WIDTH_FACTORS[weight] !== undefined) return TEXT_WEIGHT_WIDTH_FACTORS[weight]!;
  if (weight <= 400) return 1;
  if (weight >= 900) return 1.06;
  // Nội suy tuyến tính giữa 2 mốc gần nhất (vd. 800 → giữa 700 và 900).
  const keys = Object.keys(TEXT_WEIGHT_WIDTH_FACTORS).map(Number).sort((a, b) => a - b);
  let lo = keys[0]!;
  let hi = keys[keys.length - 1]!;
  for (const k of keys) {
    if (k <= weight) lo = k;
    if (k >= weight) { hi = k; break; }
  }
  if (lo === hi) return TEXT_WEIGHT_WIDTH_FACTORS[lo]!;
  const fLo = TEXT_WEIGHT_WIDTH_FACTORS[lo]!;
  const fHi = TEXT_WEIGHT_WIDTH_FACTORS[hi]!;
  return fLo + ((fHi - fLo) * (weight - lo)) / (hi - lo);
}

/** Hệ số rộng theo ký tự — V50 (F4) HIỆU CHUẨN LẠI TỪ ĐẦU (trả nợ V49):
 *  Bảng nhóm V48 (space 0,23 / hẹp 0,27 / rộng 0,90 / số 0,63 / hoa 0,70 /
 *  mặc định 0,58) SAI NHIỀU ở chuỗi lệch nhóm: đo thật từng ký tự đơn
 *  (probe-chars-v50-f4.mjs, Chromium 1187, Be Vietnam Pro 40px, 6 weight,
 *  288 ký tự — xem work/v50/f4/scratch/chars-v50-f4.json) cho thấy rộng
 *  ký tự gần như chỉ do CHỮ GỐC quyết định (dấu thêm ~0,01: E 0,620 →
 *  Ế 0,630; a 0,642 → á 0,653), tuyến tính tuyệt đối theo cỡ chữ
 *  (hệ số 20px = 80px = 40px), NHƯNG nở theo weight rất khác nhau theo
 *  từng glyph: chữ hẹp nở mạnh (i 0,248→0,317, '.' 0,269→0,368, '`'
 *  0,202→0,346 từ w300 lên w900) trong khi chữ tròn/rộng gần như không
 *  đổi (m 0,895→0,898, O 0,821→0,830) — nên 1 hệ số weight chung (bảng
 *  V48: 0,99/1,01/1,02/1,04/1,06) không thể đúng cho mọi ký tự.
 *  Hệ quả đo được ở probe ma trận fit V50 (1548 ca, trước sửa): lệch
 *  fit lớn nhất 12px ('....,,,,::::' w900), 184 ca lệch > 2px, 39
 *  verdict tràn/vừa sai, sai số rộng TB 5,22% trên bộ chuỗi đối kháng.
 *  MÔ HÌNH MỚI: mỗi ký tự có bộ 3 hệ số [w300, w400, w900] đo thật;
 *  weight khác nội suy tuyến tính từng đoạn (300–400, 400–900) — kiểm
 *  chứng trên toàn bộ 288 ký tự: lệch nội suy lớn nhất ở 500/600/700
 *  chỉ 0,21%. Ký tự không ASCII: tra chữ gốc sau NFD (Ế→E, Ồ→O),
 *  trừ 58 ký tự lệch khỏi chữ gốc > 2% hoặc không phân tích được
 *  bằng NFD (ł/Ł/đ/Đ/ß/Ø/ø + Ì/Í/Ỉ/Ĩ/Ị/Ī/ř/ŕ/ť/ď/ĺ/ľ + 39 biến
 *  thể dấu của i/u/n/s/N/U — V50b hạ ngưỡng từ 5% xuống 2% vì F4-83
 *  phát hiện 'ì' lệch 4,5% ở w400) thì có mục riêng trong
 *  CHAR_WIDTH_OVERRIDES. Ký tự chưa đo (vd. ħ, ı):
 *  rơi về nhóm cũ (hoa 0,70 / thường 0,58 / số 0,63) nhân hệ số
 *  weight chung weightWidthFactor (giữ để tương thích ngược).
 *  Đây vẫn là ƯỚC LƯỢNG (kerning không đáng kể với font này — V48 đo
 *  tổng ký tự đơn dự đoán chuỗi thật trong 0–1,2%) — đường canvas thật
 *  dùng ctx.measureText. */
type CharWidthTriplet = readonly [number, number, number]; // [w300, w400, w900]
const CHAR_WIDTH_TABLE: Readonly<Record<string, CharWidthTriplet>> = {
  "a": [0.636, 0.642, 0.668],
  "b": [0.645, 0.652, 0.678],
  "c": [0.609, 0.613, 0.640],
  "d": [0.645, 0.652, 0.678],
  "e": [0.594, 0.599, 0.630],
  "f": [0.383, 0.386, 0.424],
  "g": [0.635, 0.643, 0.670],
  "h": [0.579, 0.583, 0.625],
  "i": [0.248, 0.264, 0.317],
  "j": [0.259, 0.274, 0.319],
  "k": [0.534, 0.555, 0.628],
  "l": [0.242, 0.255, 0.310],
  "m": [0.895, 0.893, 0.898],
  "n": [0.570, 0.573, 0.615],
  "o": [0.635, 0.642, 0.668],
  "p": [0.645, 0.652, 0.678],
  "q": [0.645, 0.652, 0.678],
  "r": [0.384, 0.392, 0.453],
  "s": [0.494, 0.508, 0.556],
  "t": [0.413, 0.428, 0.444],
  "u": [0.562, 0.566, 0.603],
  "v": [0.560, 0.576, 0.606],
  "w": [0.856, 0.870, 0.893],
  "x": [0.550, 0.559, 0.640],
  "y": [0.568, 0.583, 0.606],
  "z": [0.502, 0.502, 0.533],
  "A": [0.712, 0.736, 0.791],
  "B": [0.661, 0.674, 0.733],
  "C": [0.768, 0.775, 0.783],
  "D": [0.721, 0.728, 0.766],
  "E": [0.609, 0.620, 0.656],
  "F": [0.619, 0.633, 0.651],
  "G": [0.779, 0.783, 0.795],
  "H": [0.691, 0.709, 0.748],
  "I": [0.244, 0.258, 0.312],
  // V65 (F4): 'İ' (U+0130) render BVP latin-ext — rộng đo thật @200:
  // w300 51,4 / w400 55,6 / w900 62,4 (probe width-w-v65; nội suy
  // triplet kiểm chứng w600 58,32 vs thật 58,4, w700 59,68 vs 59,6).
  // Không dùng rộng 'I' (51,6 @w400 — sai +4,0px) vì glyph İ rộng hơn.
  "İ": [0.257, 0.278, 0.312],
  "J": [0.447, 0.465, 0.508],
  "K": [0.654, 0.679, 0.740],
  "L": [0.615, 0.624, 0.656],
  "M": [0.852, 0.853, 0.912],
  "N": [0.727, 0.732, 0.760],
  "O": [0.821, 0.826, 0.830],
  "P": [0.631, 0.644, 0.702],
  "Q": [0.810, 0.822, 0.829],
  "R": [0.658, 0.668, 0.741],
  "S": [0.625, 0.635, 0.687],
  "T": [0.643, 0.650, 0.710],
  "U": [0.715, 0.725, 0.746],
  "V": [0.695, 0.706, 0.771],
  "W": [1.007, 1.005, 1.091],
  "X": [0.696, 0.720, 0.802],
  "Y": [0.664, 0.665, 0.754],
  "Z": [0.647, 0.660, 0.671],
  "0": [0.656, 0.676, 0.716],
  "1": [0.364, 0.385, 0.461],
  "2": [0.629, 0.651, 0.673],
  "3": [0.647, 0.660, 0.694],
  "4": [0.676, 0.710, 0.726],
  "5": [0.657, 0.660, 0.696],
  "6": [0.669, 0.680, 0.713],
  "7": [0.586, 0.594, 0.600],
  "8": [0.631, 0.634, 0.690],
  "9": [0.669, 0.680, 0.713],
  ".": [0.269, 0.286, 0.368],
  ",": [0.283, 0.303, 0.375],
  ":": [0.269, 0.286, 0.368],
  ";": [0.283, 0.303, 0.375],
  "!": [0.264, 0.280, 0.381],
  "?": [0.575, 0.573, 0.653],
  "'": [0.171, 0.179, 0.251],
  "\"": [0.296, 0.318, 0.440],
  "`": [0.202, 0.202, 0.346],
  "-": [0.608, 0.608, 0.606],
  "–": [0.670, 0.682, 0.718],
  "—": [0.843, 0.868, 0.869],
  "_": [0.702, 0.702, 0.758],
  "(": [0.422, 0.439, 0.463],
  ")": [0.422, 0.439, 0.463],
  "[": [0.446, 0.459, 0.534],
  "]": [0.446, 0.459, 0.534],
  "{": [0.414, 0.426, 0.516],
  "}": [0.414, 0.426, 0.516],
  "/": [0.500, 0.503, 0.566],
  "\\": [0.485, 0.485, 0.561],
  "|": [0.397, 0.408, 0.452],
  "@": [0.981, 1.005, 1.027],
  "#": [0.784, 0.807, 0.871],
  "$": [0.635, 0.645, 0.652],
  "%": [0.822, 0.849, 0.885],
  "^": [0.538, 0.559, 0.647],
  "&": [0.724, 0.740, 0.778],
  "*": [0.496, 0.497, 0.524],
  "+": [0.608, 0.608, 0.681],
  "=": [0.719, 0.726, 0.770],
  "~": [0.455, 0.468, 0.505],
  "<": [0.552, 0.556, 0.585],
  ">": [0.552, 0.556, 0.585],
};
/** Ký tự không ASCII lệch khỏi chữ gốc > 5% hoặc không phân tích được
 *  bằng NFD (ł/Ł/đ/Đ/ß/Ø/ø không có dạng phân tích chuẩn) — đo thật
 *  riêng từng ký tự, cùng dạng [w300, w400, w900]. */
const CHAR_WIDTH_OVERRIDES: Readonly<Record<string, CharWidthTriplet>> = {
  "Ì": [0.257, 0.278, 0.312],
  "Í": [0.257, 0.278, 0.312],
  "Ỉ": [0.257, 0.278, 0.312],
  "Ĩ": [0.257, 0.278, 0.312],
  "Ị": [0.257, 0.278, 0.312],
  "Ī": [0.257, 0.278, 0.312],
  // V54: hình đơn (macron/chấm) có trong BeVN nhưng dấu thêm ~+2px @200
  // so với chữ gốc (đo tươi 6 weight @40/200, measure-v54-widths.mjs):
  // 'Ē'/'Ė' thật [0,616, 0,630, 0,656] vs E [0,609, 0,620, 0,656];
  // 'ē'/'ė' thật [0,604, 0,609, 0,624] vs e [0,594, 0,599, 0,630];
  // 'ō' thật [0,645, 0,652, 0,662] vs o [0,635, 0,642, 0,668].
  // Triplet nội suy tuyến tính khớp mọi weight trong ~0,1px.
  // 'Ō' đã đúng (d=0 mọi weight) nên không thêm.
  "Ē": [0.616, 0.630, 0.656],
  "Ė": [0.616, 0.630, 0.656],
  "ē": [0.604, 0.609, 0.624],
  "ė": [0.604, 0.609, 0.624],
  "ō": [0.645, 0.652, 0.662],
  // V54: 'Ṻ'/'ṻ' (macron+diaeresis) CÓ trong BeVN — rộng trơn theo
  // weight, khớp triplet chữ gốc U/u có dấu (đo tươi 6 weight @40/200,
  // measure-v54-widths2.mjs): 'Ṻ' [0,728, 0,745, 0,746] = triplet của
  // 'Ù'/'Ứ' (không thêm thì sai +4px @200 w400); 'ṻ' [0,58, 0,591,
  // 0,608] (sai +5px @200 w400 nếu thiếu).
  "Ṻ": [0.728, 0.745, 0.746],
  "ṻ": [0.58, 0.591, 0.608],
  "ř": [0.406, 0.422, 0.463],
  "ŕ": [0.406, 0.422, 0.463],
  "ť": [0.368, 0.391, 0.479],
  "ď": [0.677, 0.702, 0.787],
  "ĺ": [0.255, 0.275, 0.310],
  "ľ": [0.281, 0.316, 0.418],
  "ł": [0.402, 0.421, 0.410],
  "Ł": [0.639, 0.649, 0.667],
  "đ": [0.655, 0.662, 0.699],
  "Đ": [0.776, 0.788, 0.782],
  "ß": [0.652, 0.676, 0.738],
  "Ø": [0.821, 0.826, 0.830],
  "ø": [0.635, 0.642, 0.668],
  // V50b (F4): thêm 39 ký tự lệch khỏi chữ gốc > 2% (ngưỡng cũ 5% bỏ sót
  // các biến thể dấu của i/u/n/s — vd. 'ì' rộng hơn 'i' 4,5% ở w400 vì
  // glyph precomposed dùng thân không chấm + dấu, 'Ù' rộng hơn 'U' 2,8% —
  // đo thật probe-chars; không thêm thì chuỗi 'thì thì thì' ước thiếu
  // ~0,5px/ký tự ở 40px. 'ơ'/'Ư' ở đây cũng sửa luôn các biến thể qua
  // chữ gốc NFD (ớ→ơ, Ứ→Ư — xem charWidthFactorAt).
  "Ń": [0.740, 0.752, 0.760], // lệch khỏi N 2.7%
  "Ň": [0.740, 0.752, 0.760], // lệch khỏi N 2.7%
  "Ù": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ú": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ủ": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ũ": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ụ": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ů": [0.728, 0.745, 0.746], // V72 (F4): ring Ext-A CÓ trong BVP — rộng họ U gộp sẵn (thật 145,6/149 = 'Ụ', không phải U trơn 143/145)
  "Ư": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ứ": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ừ": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ử": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ữ": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ự": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ū": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "Ü": [0.728, 0.745, 0.746], // lệch khỏi U 2.8%
  "ì": [0.256, 0.276, 0.320], // lệch khỏi i 4.5%
  "í": [0.256, 0.276, 0.320], // lệch khỏi i 4.5%
  "ỉ": [0.256, 0.276, 0.320], // lệch khỏi i 4.5%
  "ĩ": [0.256, 0.276, 0.320], // lệch khỏi i 4.5%
  "ị": [0.256, 0.276, 0.320], // lệch khỏi i 4.5%
  "ī": [0.256, 0.276, 0.320], // lệch khỏi i 4.5%
  "ń": [0.589, 0.598, 0.620], // lệch khỏi n 4.4%
  "ň": [0.589, 0.598, 0.620], // lệch khỏi n 4.4%
  "ơ": [0.635, 0.642, 0.687], // lệch khỏi o 2.8%
  "ỡ": [0.645, 0.652, 0.650], // lệch khỏi o 2.7%
  "š": [0.507, 0.519, 0.556], // lệch khỏi s 2.6%
  "ś": [0.507, 0.519, 0.556], // lệch khỏi s 2.6%
  "ù": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ú": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ủ": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ũ": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ụ": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ů": [0.580, 0.591, 0.608], // V72 (F4): ring Ext-A CÓ trong BVP — rộng họ u gộp sẵn (thật 116/118,2 = 'ụ', không phải u trơn 112,4/113,2)
  "ứ": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ừ": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ử": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ữ": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ự": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ū": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  "ü": [0.580, 0.591, 0.608], // lệch khỏi u 4.4%
  // V51 (F4): thêm 101 ký tự lệch khỏi chữ gốc >= 1% (ngưỡng V50 là 2%
  // bỏ sót các biến thể dấu — đo thật kern2 + latin1, w200/w40, 3 weight;
  // gồm các nhóm a/e/o/y/ư/E biến thể, č/Ď/Ĺ/Ř/į/ų/ñ/Ñ, và Latin-1/
  // nguyên tử ä/ë/ï/ö/ü/ÿ/ç/ş/ğ/æ/ð/þ/œ/Æ/Ð/Þ/Œ/Ŀ. Ký tự đã có trong
  // bảng thì không thêm lại (58 override cũ kiểm tra lại bằng số tươi
  // vẫn đúng — xem scratch/gen-widths-v51.mjs).
  'à': [0.641, 0.653, 0.67],
  'á': [0.641, 0.653, 0.67],
  'ả': [0.641, 0.653, 0.67],
  'ã': [0.641, 0.653, 0.67],
  'ạ': [0.641, 0.653, 0.67],
  'ầ': [0.641, 0.653, 0.67],
  'ấ': [0.641, 0.653, 0.67],
  'ẩ': [0.641, 0.653, 0.67],
  'ẫ': [0.641, 0.653, 0.67],
  'ậ': [0.641, 0.653, 0.67],
  'ă': [0.641, 0.653, 0.67],
  'ắ': [0.641, 0.653, 0.67],
  'ằ': [0.641, 0.653, 0.67],
  'ẳ': [0.641, 0.653, 0.67],
  'ẵ': [0.641, 0.653, 0.67],
  'ặ': [0.641, 0.653, 0.67],
  'â': [0.641, 0.653, 0.67],
  'å': [0.641, 0.653, 0.67],
  'ā': [0.641, 0.653, 0.67],
  'ą': [0.641, 0.653, 0.67],
  'ä': [0.641, 0.653, 0.67],
  'è': [0.604, 0.609, 0.624],
  'é': [0.604, 0.609, 0.624],
  'ẻ': [0.604, 0.609, 0.624],
  'ẽ': [0.604, 0.609, 0.624],
  'ẹ': [0.604, 0.609, 0.624],
  'ề': [0.604, 0.609, 0.624],
  'ế': [0.604, 0.609, 0.624],
  'ể': [0.604, 0.609, 0.624],
  'ễ': [0.604, 0.609, 0.624],
  'ệ': [0.604, 0.609, 0.624],
  'ê': [0.604, 0.609, 0.624],
  'ě': [0.604, 0.609, 0.624],
  'ę': [0.604, 0.609, 0.624],
  'ë': [0.604, 0.609, 0.624],
  'ò': [0.645, 0.652, 0.662],
  'ó': [0.645, 0.652, 0.662],
  'ỏ': [0.645, 0.652, 0.662],
  'õ': [0.645, 0.652, 0.662],
  'ọ': [0.645, 0.652, 0.662],
  'ồ': [0.645, 0.652, 0.662],
  'ố': [0.645, 0.652, 0.662],
  'ổ': [0.645, 0.652, 0.662],
  'ỗ': [0.645, 0.652, 0.662],
  'ộ': [0.645, 0.652, 0.662],
  'ờ': [0.645, 0.652, 0.662],
  'ớ': [0.645, 0.652, 0.662],
  'ở': [0.645, 0.652, 0.662],
  'ợ': [0.645, 0.652, 0.662],
  'ô': [0.645, 0.652, 0.662],
  'ö': [0.645, 0.652, 0.662],
  'ỳ': [0.575, 0.583, 0.606],
  'ý': [0.575, 0.583, 0.606],
  'ỷ': [0.575, 0.583, 0.606],
  'ỹ': [0.575, 0.583, 0.606],
  'ỵ': [0.575, 0.583, 0.606],
  'ÿ': [0.575, 0.583, 0.606],
  'ư': [0.57, 0.576, 0.603],
  'È': [0.616, 0.63, 0.656],
  'É': [0.616, 0.63, 0.656],
  'Ẻ': [0.616, 0.63, 0.656],
  'Ẽ': [0.616, 0.63, 0.656],
  'Ẹ': [0.616, 0.63, 0.656],
  'Ề': [0.616, 0.63, 0.656],
  'Ế': [0.616, 0.63, 0.656],
  'Ể': [0.616, 0.63, 0.656],
  'Ễ': [0.616, 0.63, 0.656],
  'Ệ': [0.616, 0.63, 0.656],
  'Ê': [0.616, 0.63, 0.656],
  'Ě': [0.616, 0.63, 0.656],
  'Ę': [0.616, 0.63, 0.656],
  'Ë': [0.616, 0.63, 0.656],
  'č': [0.619, 0.623, 0.634],
  'ç': [0.619, 0.623, 0.634],
  'Ď': [0.728, 0.738, 0.766],
  'Ĺ': [0.622, 0.634, 0.656],
  'Ř': [0.665, 0.678, 0.741],
  'Ŕ': [0.665, 0.678, 0.741],
  'į': [0.256, 0.276, 0.32],
  'ï': [0.256, 0.276, 0.32],
  'î': [0.256, 0.276, 0.32],
  'Į': [0.257, 0.278, 0.312],
  'Ï': [0.257, 0.278, 0.312],
  'Î': [0.257, 0.278, 0.312],
  'ų': [0.58, 0.591, 0.608],
  'û': [0.58, 0.591, 0.608],
  'Ų': [0.728, 0.745, 0.746],
  'Û': [0.728, 0.745, 0.746],
  'ñ': [0.589, 0.598, 0.62],
  'Ñ': [0.74, 0.752, 0.76],
  'æ': [0.963, 0.966, 0.95],
  'ð': [0.63, 0.64, 0.672],
  'þ': [0.645, 0.652, 0.678],
  'œ': [1.03, 1.025, 1.007],
  'ş': [0.507, 0.519, 0.556],
  'ğ': [0.647, 0.658, 0.667],
  'Æ': [0.994, 1.02, 1.056],
  'Ð': [0.776, 0.788, 0.782],
  'Þ': [0.631, 0.644, 0.702],
  'Œ': [0.987, 1, 1.07],
  // V74 (F4): 15 ký tự P1 = NFC(base+m1) trong bảng R1/R2 rộng lệch
  // khỏi chữ gốc (không entry nên rơi về rộng base) — đo tươi 6 weight
  // @200 + @40 w400 (probe-v74-task1b, 147 ký tự P1, 132/147 đúng sẵn):
  // 'ć'/'ċ' [0,619, 0,623, 0,634] (như 'č'/'ç' sẵn có); 'ḡ'/'ǧ'/'ġ'
  // [0,647, 0,658, 0,667] (như 'ğ' sẵn có); 'Ľ' [0,622, 0,634, 0,656]
  // (như 'Ĺ' sẵn có); 'Ẃ'/'Ẁ'/'Ŵ'/'Ẅ' [0,96, 0,975, 1,071] (W trơn
  // 1,007/1,005/1,091 — glyph có dấu HẸP hơn hẳn); 'ŵ'/'ẃ'/'ẁ'/'ẅ'
  // [0,863, 0,87, 0,893] (chỉ w300 lệch +1,4px khỏi w trơn); 'ŷ'
  // [0,575, 0,583, 0,606] (chỉ w300 lệch +1,4px khỏi y trơn). Nội suy
  // triplet khớp 500/600/700 trong ~0,1px, @40 w400 khớp hệt.
  'ć': [0.619, 0.623, 0.634],
  'ċ': [0.619, 0.623, 0.634],
  'ḡ': [0.647, 0.658, 0.667],
  'ǧ': [0.647, 0.658, 0.667],
  'ġ': [0.647, 0.658, 0.667],
  'Ľ': [0.622, 0.634, 0.656],
  'Ẃ': [0.96, 0.975, 1.071],
  'Ẁ': [0.96, 0.975, 1.071],
  'Ŵ': [0.96, 0.975, 1.071],
  'Ẅ': [0.96, 0.975, 1.071],
  'ŵ': [0.863, 0.87, 0.893],
  'ẃ': [0.863, 0.87, 0.893],
  'ẁ': [0.863, 0.87, 0.893],
  'ẅ': [0.863, 0.87, 0.893],
  'ŷ': [0.575, 0.583, 0.606],
};

/** Nội suy tuyến tính từng đoạn với 3 mốc [w300, w400, w900] — lệch
 *  lớn nhất 0,21% ở weight giữa (kiểm chứng trên 288 ký tự, xem ghi
 *  chú trên). Ngoài [300, 900] thì kẹp về mốc biên. */
function interpWidthTriplet(t: CharWidthTriplet, weight: number): number {
  if (weight <= 300) return t[0]!;
  if (weight < 400) return t[0]! + ((t[1]! - t[0]!) * (weight - 300)) / 100;
  if (weight === 400) return t[1]!;
  if (weight < 900) return t[1]! + ((t[2]! - t[1]!) * (weight - 400)) / 500;
  return t[2]!;
}

/** Nội suy BƯỚC với 2 mốc [thường (w≤500), đậm (w≥600)] — cho ký tự
 *  thiếu glyph trong Be Vietnam Pro nên trình duyệt fallback sang
 *  Liberation Sans (đo thật — xem CHAR_WIDTH_STEP_V53): rộng nhảy
 *  bước giữa w500 và w600, nội suy tuyến tính KHÔNG đúng (vd. 'ŭ'
 *  w600 thật 24,43px nhưng nội suy tuyến tính từ triplet cho 23,12px).
 *  Dùng chung cho bảng bước và NFD_FALLBACK_WIDTH_V52. */
function interpStepPair(pair: readonly [number, number], weight: number): number {
  if (weight <= 500) return pair[0]!;
  if (weight >= 600) return pair[1]!;
  return pair[0]! + ((pair[1]! - pair[0]!) * (weight - 500)) / 100;
}

/** Rộng BƯỚC (đo thật 40px/200px, 6 weight — xem f4-report.md §(a) V53):
 *  9 ký tự thiếu glyph trong Be Vietnam Pro → trình duyệt fallback sang
 *  Liberation Sans: rộng phẳng hoặc nhảy bước ở ngưỡng w500/600 (quét
 *  toàn bộ 262 ký tự audit chỉ có 9 ký tự này — bảng đã đóng, không còn
 *  ký tự bước nào khác). 'ŭ'/'ŏ'/'Ŀ' bước [0,556, 0,611]; 'Ŭ' phẳng
 *  0,722; 'Ĭ'/'ĭ' phẳng 0,278; 'ĕ' phẳng 0,556; 'Ĕ' phẳng 0,667; 'Ŏ'
 *  phẳng 0,778. Tra TRƯỚC bảng thường trong charWidthFactorAt (Ŀ từng
 *  nằm trong CHAR_WIDTH_OVERRIDES với triplet nội suy tuyến tính nên sai
 *  −1,31px ở w600; các ký tự còn lại trước đây rơi về rộng chữ gốc NFD
 *  nên sai tới +17px ở 200px).
 *  V54: +6 ký tự gộp sẵn hình+tone (vòng/macron + sắc/huyền) CŨNG thiếu
 *  glyph trong BeVN → fallback Liberation (đo tươi 6 weight @40/200,
 *  measure-v54-widths.mjs): 'Ǻ' bước [0,667, 0,722] (A Liberation),
 *  'ǻ'/'ḗ'/'ḕ' phẳng 0,556 (a/e Liberation), 'Ḗ'/'Ḕ' phẳng 0,667 (E
 *  Liberation) — trước đây rơi về rộng chữ gốc BeVN nên sai tới −22px
 *  @200 (ǻ w900: thật 111,23px vs ước 133,6px). Audit V53 (262 ký tự)
 *  không gồm 6 ký tự này (hình+tone gộp sẵn, U+01FA–U+01FB /
 *  U+1E14–U+1E17) nên bảng V53 tưởng đã đóng — V54 quét lại lớp
 *  gộp sẵn đa dấu (xem f4-report.md §(b)). */
const CHAR_WIDTH_STEP_V53: Readonly<Record<string, readonly [number, number]>> = {
  'ŭ': [0.556, 0.611], 'ŏ': [0.556, 0.611], 'Ŀ': [0.556, 0.611],
  'Ŭ': [0.722, 0.722], 'Ĭ': [0.278, 0.278], 'ĭ': [0.278, 0.278],
  'ĕ': [0.556, 0.556], 'Ĕ': [0.667, 0.667], 'Ŏ': [0.778, 0.778],
  // V54: hình+tone gộp sẵn thiếu glyph (đo tươi 6 weight @40/200).
  'Ǻ': [0.667, 0.722], 'ǻ': [0.556, 0.556],
  'Ḗ': [0.667, 0.667], 'ḗ': [0.556, 0.556],
  'Ḕ': [0.667, 0.667], 'ḕ': [0.556, 0.556],
  // V54 (quét sweep-v54-multimark.mjs: mọi chữ cái U+0100–U+024F /
  // U+1E00–U+1EFF có ≥2 dấu trong NFD): +40 ký tự gộp sẵn đa dấu CŨNG
  // thiếu glyph → fallback Liberation (đo tươi 6 weight @40/200,
  // measure-v54-widths2.mjs — mọi ký tự đều phẳng hoặc nhảy bước ở
  // ngưỡng w500/600, khớp advance Liberation của chữ gốc: A 0,667/
  // 0,722; a 0,556 phẳng; O 0,778 phẳng; o/u 0,556/0,611; U 0,722
  // phẳng; S 0,667 phẳng; s 0,5/0,556; C/R 0,722 phẳng; r 0,333/
  // 0,389; L 0,556/0,611; l 0,222/0,278; I/i 0,278 phẳng; E 0,667
  // phẳng; e 0,556 phẳng). Trước đây rơi về rộng chữ gốc BeVN nên
  // sai tới −23px @200 (ḉ w500: thật 100px vs ước 123,68px).
  'Ṥ': [0.667, 0.667], 'ṥ': [0.5, 0.556],
  'Ṧ': [0.667, 0.667], 'ṧ': [0.5, 0.556],
  'Ṩ': [0.667, 0.667], 'ṩ': [0.5, 0.556],
  'Ṍ': [0.778, 0.778], 'ṍ': [0.556, 0.611],
  'Ṏ': [0.778, 0.778], 'ṏ': [0.556, 0.611],
  'Ṑ': [0.778, 0.778], 'ṑ': [0.556, 0.611],
  'Ṓ': [0.778, 0.778], 'ṓ': [0.556, 0.611],
  'Ȭ': [0.778, 0.778], 'ȭ': [0.556, 0.611],
  'Ȱ': [0.778, 0.778], 'ȱ': [0.556, 0.611],
  'Ȫ': [0.778, 0.778], 'ȫ': [0.556, 0.611],
  'Ǭ': [0.778, 0.778], 'ǭ': [0.556, 0.611],
  'Ǡ': [0.667, 0.722], 'ǡ': [0.556, 0.556],
  'Ǟ': [0.667, 0.722], 'ǟ': [0.556, 0.556],
  'Ṹ': [0.722, 0.722], 'ṹ': [0.556, 0.611],
  'Ǖ': [0.722, 0.722], 'ǖ': [0.556, 0.611],
  'Ǘ': [0.722, 0.722], 'ǘ': [0.556, 0.611],
  'Ǚ': [0.722, 0.722], 'ǚ': [0.556, 0.611],
  'Ǜ': [0.722, 0.722], 'ǜ': [0.556, 0.611],
  'Ḯ': [0.278, 0.278], 'ḯ': [0.278, 0.278],
  'Ḉ': [0.722, 0.722], 'ḉ': [0.5, 0.556],
  'Ḝ': [0.667, 0.667], 'ḝ': [0.556, 0.556],
  'Ṝ': [0.722, 0.722], 'ṝ': [0.333, 0.389],
  'Ḹ': [0.556, 0.611], 'ḹ': [0.222, 0.278],
  // V65 (F4): caron đơn trên i/I thiếu glyph BVP → fallback Liberation
  // (đo tươi 5 weight @200: 'ǐ' w300/400 → 44,43, w600/700/900 → 55,57;
  // 'Ǐ' phẳng 55,57 — khớp hmtx Liberation: 'ǐ' 455/2048 = 0,22217,
  // 'Ǐ' 569/2048 = 0,27783).
  'ǐ': [0.222, 0.278], 'Ǐ': [0.278, 0.278],
  // V69 (F4): ký tự gộp sẵn dấu dưới render Liberation (đo tươi 6 weight
  // @40/200, preload đúng weight, probe-v69-cedilla-all +
  // probe-v69-cedilla-supp): rộng = advance Liberation của chữ gốc
  // (khớp NFD_FALLBACK_WIDTH_V52 từng ô, max|dW| ≤ 0,03). 'ų' KHÔNG
  // có ở đây — rộng BVP của nó đã đúng (118,2px @200, CHAR_WIDTH_
  // OVERRIDES); 'ç'/'Ç'/'ą'/'ę'/'į'/'ş'/'ţ'/'Ų' cũng không (BVP).
  'ģ': [0.556, 0.611], 'Ģ': [0.778, 0.778],
  'ķ': [0.5, 0.556], 'Ķ': [0.667, 0.722],
  'ļ': [0.222, 0.278], 'Ļ': [0.556, 0.611],
  'ņ': [0.556, 0.611], 'Ņ': [0.722, 0.722],
  'Ǫ': [0.778, 0.778], 'ǫ': [0.556, 0.611],
  'Ȩ': [0.667, 0.667], 'ȩ': [0.556, 0.556],
  'Ḑ': [0.722, 0.722], 'ḑ': [0.556, 0.611],
  'Ḅ': [0.667, 0.722], 'ḅ': [0.556, 0.611],
  'Ḍ': [0.722, 0.722], 'ḍ': [0.556, 0.611],
  'Ḥ': [0.722, 0.722], 'ḥ': [0.556, 0.611],
  'Ḳ': [0.667, 0.722], 'ḳ': [0.5, 0.556],
  'Ḷ': [0.556, 0.611], 'ḷ': [0.222, 0.278],
  'Ṃ': [0.833, 0.833], 'ṃ': [0.833, 0.889],
  'Ṇ': [0.722, 0.722], 'ṇ': [0.556, 0.611],
  'Ṛ': [0.722, 0.722], 'ṛ': [0.333, 0.389],
  'Ṣ': [0.667, 0.667], 'ṣ': [0.5, 0.556],
  'Ṭ': [0.611, 0.611], 'ṭ': [0.278, 0.333],
  'Ẉ': [0.944, 0.944], 'ẉ': [0.722, 0.778],
  'Ẓ': [0.611, 0.611], 'ẓ': [0.5, 0.5],
  // V72 (F4): caron/dot-above Latin Ext-B thiếu glyph BVP → fallback
  // Liberation (đo tươi 6 weight @40/200, probe-v69-precomp-weights:
  // thật = advance Liberation của chữ gốc: a 0,556 phẳng; A [0,667,
  // 0,722]; o/u [0,556, 0,611]; O 0,778 phẳng; U 0,722 phẳng).
  'ǎ': [0.556, 0.556], 'ȧ': [0.556, 0.556],
  'ǒ': [0.556, 0.611], 'ȯ': [0.556, 0.611], 'ǔ': [0.556, 0.611],
  'Ǎ': [0.667, 0.722], 'Ȧ': [0.667, 0.722],
  'Ǒ': [0.778, 0.778], 'Ȯ': [0.778, 0.778], 'Ǔ': [0.722, 0.722],
};

/** Hệ số rộng (đơn vị = phần của cỡ chữ) cho 1 ký tự Ở ĐÚNG WEIGHT ĐÓ.
 *  Tra bảng đo thật → chữ gốc NFD → nhóm dự phòng × hệ số weight chung.
 *  V51 (F4): ký tự đặc biệt đo thật — dấu kết hợp (U+0300–U+036F) rộng 0
 *  (nó bám vào chữ gốc, không chiếm chỗ); ký tự điều khiển (\n \t \r…)
 *  và NBSP đo bằng space 0,23; zero-width space / BOM rộng 0. Trước V51
 *  cả 4 nhóm này đều rơi về dự phòng 0,58×k (vd. 'Ế' nhập rời
 *  E+U+0302+U+0301 ước 71,2px ở 40px trong khi thật ~25,2px). */
function charWidthFactorAt(ch: string, weight: number): number {
  const code = ch.codePointAt(0) ?? 0;
  if (code >= 0x0300 && code <= 0x036f) return 0; // dấu kết hợp
  if (code < 0x20 || code === 0x7f) return 0.23; // ký tự điều khiển = space
  if (code === 0x200b || code === 0xfeff) return 0; // zero-width space / BOM
  if (code === 0x00a0) return 0.23; // NBSP = space
  if (ch === ' ') return 0.23; // space không đổi theo weight (đo thật)
  // V53: ký tự thiếu glyph (bảng bước) tra trước bảng thường.
  const step = CHAR_WIDTH_STEP_V53[ch];
  if (step) return interpStepPair(step, weight);
  const entry = CHAR_WIDTH_TABLE[ch] ?? CHAR_WIDTH_OVERRIDES[ch];
  if (entry) return interpWidthTriplet(entry, weight);
  const base = ch.normalize('NFD')[0];
  if (base && base !== ch) {
    const be = CHAR_WIDTH_TABLE[base] ?? CHAR_WIDTH_OVERRIDES[base];
    if (be) return interpWidthTriplet(be, weight);
  }
  // Ký tự chưa đo: nhóm cũ V48 × hệ số weight chung.
  const k = weightWidthFactor(weight);
  if (ch >= '0' && ch <= '9') return 0.63 * k;
  if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) return 0.7 * k;
  return 0.58 * k;
}

/** Ký tự có kern đo thật với ký tự Latin (cp < U+0100) không — œ/Œ
 *  (U+0152/0153) hành xử như chữ Latin dù cp ≥ U+0100 (đo thật). */
function isKernLat(ch: string): boolean {
  const cp = ch.codePointAt(0) ?? 0;
  return cp < 0x100 || ch === 'œ' || ch === 'Œ';
}

/** Chữ gốc để tra kern: ký tự Latin có dấu → base NFD; ký tự nguyên tử
 *  (ß Ø æ œ ð þ Æ Œ Ð Þ) → chính nó (tra bảng cặp riêng). */
function kernKeyOf(ch: string): string {
  const base = ch.normalize('NFD')[0];
  return base && base !== ch ? base : ch;
}

/** Kerning đo thật giữa 2 ký tự gốc kề nhau (đơn vị = phần của cỡ chữ),
 *  nội suy theo weight. Quy tắc đã kiểm chứng trên toàn bộ 97.604 cặp đo
 *  được (0 mismatch >= 0,005 — xem textreplace-kern.ts):
 *  lat×lat = bảng gốc + ngoại lệ + cặp riêng nguyên tử; viet×viet = tra
 *  trực tiếp bảng đo; lat×viet / viet×lat = 0. */
function kernPairAt(a: string, b: string, weight: number): number {
  const la = isKernLat(a);
  const lb = isKernLat(b);
  if (la && lb) {
    const pair = a + b;
    const atomic = KERN_ATOMIC_V51[pair];
    if (atomic) return interpWidthTriplet(atomic, weight);
    const exc = KERN_EXCEPTIONS_V51[pair];
    if (exc) return interpWidthTriplet(exc, weight);
    const base = KERN_TABLE_V51[kernKeyOf(a) + kernKeyOf(b)];
    return base ? interpWidthTriplet(base, weight) : 0;
  }
  if (!la && !lb) {
    const v = KERN_VIET_V51[a + b];
    return v ? interpWidthTriplet(v, weight) : 0;
  }
  return 0;
}

/** Ký tự làm đứt cặp kern (khoảng trắng / điều khiển / zero-width):
 *  kern chỉ tính giữa 2 ký tự gốc kề nhau không bị các ký tự này chen
 *  giữa. Dấu kết hợp KHÔNG đứt cặp (nó bám vào chữ gốc trước nó). */
function isKernBreak(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0;
  return code === 0x20 || code < 0x20 || code === 0x7f || code === 0x00a0 || code === 0x200b || code === 0xfeff;
}
/** Ước lượng chiều rộng chuỗi ở cỡ sizePx (dùng cho fit khi không có
 *  ctx.measureText — harness Node — và làm điểm bắt đầu cho binary search).
 *  V50 (F4): mỗi ký tự tra bảng đo thật theo ĐÚNG weight (xem
 *  charWidthFactorAt) — không còn nhân 1 hệ số weight chung cho cả chuỗi
 *  (bảng V48 sai tới 17,5% ở chuỗi dấu câu, 15% ở 'Ồ' đơn — xem ghi chú
 *  trên). Tham số thứ 3 tương thích ngược: `true` = đậm 700, `false` =
 *  thường 400; truyền số weight (300–900) thì dùng đúng weight đó. Đây
 *  là ƯỚC LƯỢNG, không phải đo font thật — đường canvas thật dùng
 *  ctx.measureText.
 *  V51 (F4): cộng kerning đo thật từng cặp kề nhau (kernPairAt) — chuỗi
 *  chỉ dấu câu ở w900 trước đây ước cao tới +6,7% vì thiếu kern âm
 *  (vd. '....' −0,04 đơn vị, '....,,,,::::' −0,28 đơn vị ở w900). Dấu
 *  kết hợp không chiếm rộng và không đứt cặp kern; khoảng trắng / ký tự
 *  điều khiển / zero-width đứt cặp.
 *  V51 (F4, bổ sung): chữ nhập rời (base + dấu kết hợp) lấy rộng của ký
 *  tự GHÉP (NFC) khi ký tự ghép có override đo thật — trình duyệt cũng
 *  compose base+dấu thành glyph ghép khi đo (vd. 'É' rời thật 25,2px =
 *  'É' gộp, trong khi E trơn chỉ 24,8px; 'á' rời thật 26,12px = 'á'
 *  gộp, a trơn chỉ 25,68px). Không có override thì dùng rộng chữ gốc
 *  như cũ.
 *  V52 (F4): cụm NFD 2 dấu trên phân loại theo classifyNfdCluster —
 *  fallback (E+mũ+sắc thật 26,68px) dùng rộng bảng Liberation theo
 *  base, partial (E+sắc+chấm dưới thật 25,2px) dùng rộng ký tự NFC[0];
 *  xem f4-report.md §(a) và giới hạn còn lại (cụm 3 dấu thừa trên base
 *  gộp, diaeresis/vòng — ascent fallback chưa đo đủ). */
export function estimateTextWidth(text: string, sizePx: number, boldOrWeight: boolean | number = false): number {
  if (!text || sizePx <= 0) return 0;
  const weight = typeof boldOrWeight === 'number' ? boldOrWeight : boldOrWeight ? 700 : 400;
  let units = 0;
  let prev: string | null = null; // ký tự gốc kề trước (để tính kern)
  const cps = [...text]; // code points (for...of tách surrogate pairs sai)
  for (let i = 0; i < cps.length; i++) {
    const ch = cps[i]!;
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x0300 && code <= 0x036f) continue; // dấu kết hợp: rộng 0, không đứt cặp
    // Nhìn trước các dấu kết hợp đi kèm chữ gốc này để phân loại cụm NFD
    // (V52-F4, xem classifyNfdCluster): cụm fallback dùng rộng bảng
    // Liberation, cụm partial dùng rộng ký tự NFC[0], còn lại giữ hành vi
    // cũ (compose nếu NFC 1 ký tự có override, else rộng chữ gốc).
    // Chỉ gọi classifier khi có dấu đi kèm — chuỗi thường không dấu giữ
    // nguyên đường cũ, không tốn normalize thêm.
    let eff = ch;
    let j = i + 1;
    while (j < cps.length) {
      const cj = cps[j]!.codePointAt(0) ?? 0;
      if (cj >= 0x0300 && cj <= 0x036f) j++;
      else break;
    }
    if (j > i + 1) {
      const marks = cps.slice(i + 1, j).map((m) => m.codePointAt(0) ?? 0);
      const info = classifyNfdCluster(ch, marks, weight);
      if (info.kind === 'fallback') {
        units += info.widthFactor ?? charWidthFactorAt(info.eff, weight);
        eff = info.baseLetter;
      } else if (info.kind === 'partial') {
        units += charWidthFactorAt(info.eff, weight);
        eff = info.eff;
      } else if (info.widthFactor !== undefined) {
        // plain nhưng rộng ghi đè (ngoại lệ i+sừng).
        units += info.widthFactor;
        eff = ch;
      } else {
        const composed = cps.slice(i, j).join('').normalize('NFC');
        // V53: tra cả bảng bước (ký tự thiếu glyph như 'ŭ'/'Ĭ'/'ĭ' chỉ
        // có trong CHAR_WIDTH_STEP_V53 — trước đây rơi về rộng chữ gốc).
        if (composed.length === 1 && (CHAR_WIDTH_TABLE[composed] ?? CHAR_WIDTH_OVERRIDES[composed] ?? CHAR_WIDTH_STEP_V53[composed])) eff = composed;
        units += charWidthFactorAt(eff, weight);
      }
    } else {
      units += charWidthFactorAt(eff, weight);
    }
    if (isKernBreak(ch)) {
      prev = null;
      continue;
    }
    if (prev !== null) units += kernPairAt(prev, eff, weight);
    prev = eff;
  }
  return units * sizePx;
}

// ── V43: ước lượng chiều cao thực của 1 dòng (ascent/descent) ──────────
// Đo thật bằng headless Chromium, Be Vietnam Pro 40px (actualBoundingBox):
//   'XIN CHAO': ascent 30 (0,75×), descent 0.
//   'TIẾNG VIỆT': ascent 45 (1,125×), descent 10 (0,25×) — dấu mũ + dấu
//     sắc đẩy đỉnh lên cao, dấu chấm dưới đẩy đáy xuống.
//   'giọng nói': ascent 33 (0,825×), descent 10 (0,25×).
//   V49 (F4) — HIỆU CHUẨN LẠI CHIỀU CAO (trả nợ V43): ghi chú V43 ghi
//   'TIẾNG VIỆT' bold ascent 37 + descent 8 = 45px là SAI — đo lại V49
//   bằng Chromium 1187 (probe-height/probe-height3, 40px, w400/w700 gần
//   như giống nhau): ascent thật 45–46px (1,125–1,15×), descent 10px
//   (0,25×), tổng 55–56px (1,375–1,40×). Hệ số cũ (dấu trên → 0,93,
//   hoa trơn → 0,72, thường trơn → 0,55) đánh giá THẤP chiều cao chữ hoa
//   có dấu kép (fit ước 39px trong khi canvas thật chỉ 35px — B10 V49
//   đo được) VÀ chữ thường có ascender ('xin chao' thật 0,775–0,80×,
//   cũ tính 0,55). Hệ số mới — phân tích NFD từng ký tự (xem
//   estimateTextMetrics), lấy TRẦN an toàn (hệ số = max đo được, làm
//   tròn lên 0,01–0,03) nên fit ước hơi nhỏ hơn fit thật — panel báo
//   thận trọng hơn chứ không báo thiếu:
//     hoa Â/Ê/Ô + dấu thanh (Ế Ề Ố Ồ — đo 1,125–1,15) → 1,15
//     hoa 1 dấu trên, kể cả Ơ/Ư + dấu thanh (É Á Ô, Ứ Ừ — đo 1,00–1,025;
//       Ž Š latin-ext — đo 0,975–1,00) → 1,03
//     hoa chỉ có sừng (Ơ Ư — đo 0,85–0,875) → 0,88; hoa chỉ có vòng
//       (Å — đo 1,10) → 1,13; hoa chỉ có macron (Ā — đo 0,925) → 0,95
//     hoa trơn / số (XIN CHAO, 0123456789 — đo 0,75) → 0,75
//     thường â/ê/ô + dấu thanh (ế ố ồ — đo 0,925) → 0,93
//     thường ă + dấu thanh (ắ — đo 0,975) → 0,98
//     thường 1 dấu trên (á, 'giọng nói' — đo 0,825) → 0,83; riêng
//       caron thường (š — đo 0,75–0,775) → 0,78
//     thường chỉ có sừng (ơ ư — đo 0,65–0,675) → 0,68; thường chỉ có
//       vòng (å — đo 0,875–0,90) → 0,90; thường chỉ có macron (ā — đo
//       0,70–0,725) → 0,73
//     thường trơn: ascender b/d/f/h/k/l/t/i/j/đ (đo 0,775–0,80) → 0,80;
//       chữ thấp x-height a/c/e/m/n/o… (đo 0,55) → 0,55; số → 0,75
//     descent 0,25 nếu có dấu dưới/descender (đo 0,20–0,25), còn lại 0.
//     V50 (F4): riêng ogonek (U+0328, ą/ę Ba Lan — đo thật 0,175–0,20)
//     → 0,20 (cũ tính chung 0,25 cho ước 10px vs thật 7px ở 40px,
//     lệch +3px vượt ngưỡng ±2,4px của V49 — xem probe-v50-f4.mjs).
//   V50 (F4) — TÁCH 3 TRƯỜNG HỢP CHIỀU CAO (probe-height3-v50.mjs,
//   từng ký tự đơn tổ hợp dấu, 40px, w400/w900 — xem ghi chú trong
//   estimateTextMetrics): V49 gộp tone-only + shape-only chung 1,03 /
//   0,83 nên tính thừa 'Ê' (thật 1,00) và 'Ệ' (thật 0,975); shapeDouble
//   hoa trả 1,03 cho breve + thanh trong khi 'Ắ' thật 1,175–1,20
//   (THIẾU 5,8px ở 40px — case V49 bỏ sót vì không đo Ắ/Ằ/Ẳ/Ẵ);
//   dấu hỏi xếp cao hơn sắc/huyền 1–2px (Ẳ 48–50px, Ể 47px). Hệ số
//   mới: tone-only hoa hỏi 1,05 / còn lại 1,03, thường hỏi 0,85 /
//   ngã 0,80 / còn lại 0,83; shape-only hoa mũ 1,01 / breve 0,98 /
//   sừng 0,88 / vòng 1,13 / macron 0,95 / caron 1,01, thường mũ 0,81
//   / breve 0,80 / sừng 0,68 / vòng 0,90 / macron 0,73 / caron 0,78;
//   shape+tone hoa mũ sắc/huyền 1,15 / hỏi/ngã 1,18, breve sắc/huyền/
//   ngã 1,20 / hỏi 1,25, sừng 1,05; thường mũ sắc/huyền 0,93 / hỏi/
//   ngã 0,95, breve sắc/huyền/ngã 0,98 / hỏi 1,05, sừng sắc/huyền/
//   ngã 0,80 / hỏi 0,85. Hình + dấu DƯỚI dùng hệ số shape-only
//   (dấu dưới không đẩy đỉnh: 'Ệ' 39px = 'Ê' 40px).
//   Đường canvas thật vẫn dùng actualBoundingBoxAscent/Descent đo bằng
//   measureText.
/** Dấu kết hợp TRÊN (NFD): dấu thanh (sắc/huyền/hỏi/ngã). */
const NFD_TONE = new Set([0x0300, 0x0301, 0x0309, 0x0303]);
/** Dấu kết hợp TRÊN (NFD): dấu hình (mũ/breve/sừng/umlaut/caron/vòng/macron/
 *  chấm trên) — tạo "hình" trên nguyên âm; dấu thanh đi sau hình thành 2 dấu
 *  chồng. V51 (F4): thêm U+0307 chấm trên (Ż/ż/İ — trước đây rơi về 0,75
 *  trong khi 'Ż' thật 0,965–1,0×). */
const NFD_SHAPE = new Set([0x0302, 0x0306, 0x031b, 0x0308, 0x030c, 0x030a, 0x0304, 0x0307]);
/** Dấu kết hợp DƯỚI (NFD): chấm dưới/cedilla/ogonek/gạch dưới. */
const NFD_BELOW = new Set([0x0323, 0x0327, 0x0328, 0x0331, 0x0330]);
/** Chữ có phần thò xuống (descender) — kiểm tra cả chữ gộp lẫn chữ gốc
 *  NFD. V51 (F4): thêm 'þ' (thorn — desc thật 0,2031×, desc40 = 8px). */
const DESCENDERS = 'gjpqyþ';
/** Chữ có ascender — kiểm tra cả chữ gộp lẫn chữ gốc NFD. V51 (F4): thêm
 *  'ł' và 'þ' (cả hai đều atomic, không phân rã NFD — 'ł' thật 0,76×,
 *  'þ' thật 0,76×; trước đây 'ł' rơi về 0,55×, sai −17px ở 80px). */
const ASCENDERS = 'bdfhkltijđłþ';
/** Chữ có desc40 = 1px nhưng không có dấu dưới/descender/ogonek/slash —
 *  overshoot ~0,01× của outline (đo thật 282 + 53 ký tự, V51-F4): descent
 *  tối thiểu 1px ở mọi cỡ (max(1, round(0,01×size))). */
const X_SET = 'āăČčďđěĞŚśŠšťŨũŪūƠơƯưảấầẩẫắằẳẵẻẽếềểễỎỏỐốỒồỔổỖỗỚớỜờỞởỠỡỦủỨứỪừỬửỮữ';
/** V58: chữ đáy TRÒN có descent overshoot round(0,01×size) — đo lại độc
 *  lập toàn bộ 22 ký tự plain @40/60/80/100/120/160/200 × w300/400/600/
 *  900 trên base V57 (probe-round-v58, round-v58-baseline.json): thật
 *  0 @40, 1 @60–120, 2 @160–200 ở MỌI weight (chênh ±1 hinting rời rạc
 *  ở b/d @80/@160 và C/G/O/Q/S/0/3/6/8/9 @120 — 0 hàng |d|>1 trên 616
 *  hàng plain); chữ đáy phẳng đối chứng thật 0–1px nên KHÔNG có trong
 *  tập này. Overshoot thuộc về CHỮ GỐC nên kiểm tra cả base NFD lẫn
 *  chữ gộp (vd. 'á' base 'a' cũng có) — khác X_SET ở chỗ KHÔNG có sàn
 *  1px (ở ≤40px thật = 0). Gốc: prior-worker-patch-reference.diff V56
 *  (ROUND_BOTTOM_V56), đo lại khớp nên áp nguyên tập 22 ký tự. Sửa
 *  desc bad 720/864 của matrix NFD @200 (cụm NFD 2 dấu trên base tròn
 *  thật 2px @200 trong khi ước 0 — không phải do 2 dấu, do chính base
 *  tròn: base trơn/+1 dấu cũng 2px, xem desc-v56.json). */
const ROUND_BOTTOM_V58 = 'abcdeostuCGJOQSU035689ß'; // V72 (F4): + 'ß' (đo tươi plain-mid: thật 2 @200, 0 @40 = round(0,01×size), như đáy tròn)
/** Rộng fallback (advance của Liberation Sans, đơn vị = phần của cỡ chữ)
 *  cho cụm NFD mà trình duyệt không compose được (V52-F4, đo thật 40px/
 *  200px, w400/w900 — xem f4-report.md §(a)): rộng thật chỉ phụ thuộc
 *  base (không phụ thuộc dấu), dạng [thường (w≤500), đậm (w≥600)]; giữa
 *  500–600 nội suy tuyến tính. Chỉ dùng cho base Latin A–Z/a–z + Đ/đ;
 *  base khác → giữ hành vi cũ. */
const NFD_FALLBACK_WIDTH_V52: Readonly<Record<string, readonly [number, number]>> = {
  A: [0.667, 0.722], B: [0.667, 0.722], C: [0.722, 0.722], D: [0.722, 0.722],
  E: [0.667, 0.667], F: [0.611, 0.611], G: [0.778, 0.778], H: [0.722, 0.722],
  I: [0.278, 0.278], J: [0.5, 0.556], K: [0.667, 0.722], L: [0.556, 0.611],
  M: [0.833, 0.833], N: [0.722, 0.722], O: [0.778, 0.778], P: [0.667, 0.667],
  Q: [0.778, 0.778], R: [0.722, 0.722], S: [0.667, 0.667], T: [0.611, 0.611],
  U: [0.722, 0.722], V: [0.667, 0.667], W: [0.944, 0.944], X: [0.667, 0.667],
  Y: [0.667, 0.667], Z: [0.611, 0.611],
  a: [0.556, 0.556], b: [0.556, 0.611], c: [0.5, 0.556], d: [0.556, 0.611],
  e: [0.556, 0.556], f: [0.278, 0.333], g: [0.556, 0.611], h: [0.556, 0.611],
  i: [0.278, 0.278], j: [0.222, 0.278], k: [0.5, 0.556], l: [0.222, 0.278],
  m: [0.833, 0.889], n: [0.556, 0.611], o: [0.556, 0.611], p: [0.556, 0.611],
  q: [0.556, 0.611], r: [0.333, 0.389], s: [0.5, 0.556], t: [0.278, 0.333],
  u: [0.556, 0.611], v: [0.5, 0.556], w: [0.722, 0.778], x: [0.5, 0.556],
  y: [0.5, 0.556], z: [0.5, 0.5],
  'Đ': [0.722, 0.722], 'đ': [0.556, 0.611],
};
/** Cặp (base, shape) mà cụm 1 dấu KHÔNG compose được (đo thật, 10 base
 *  nguyên âm a/e/o/u/i/A/E/O/U/I ở 40px/200px — xem f4-report.md §(a)):
 *  breve chỉ compose trên a/u/A/U/I (ă/ŭ), sừng chỉ compose trên o/u/
 *  O/U/I (ơ/ư); trên base khác, trình duyệt fallback shaping → rộng =
 *  rộng bảng Liberation (NFD_FALLBACK_WIDTH_V52). Mũ compose trên mọi
 *  base trừ i (i+mũ → dotless, xem dưới). Các shape khác (umlaut/
 *  caron/vòng/macron/chấm trên) + 1 dấu đều đúng sẵn (rộng = rộng base).
 *  Chỉ áp cho cặp ĐÃ ĐO — base chưa đo giữ hành vi cũ (không đoán).
 *  V53: thêm ring {e,o,u,E,U,I} — vòng đơn KHÔNG compose (trừ a/A →
 *  å/Å): e/o/u/E/U/I về Liberation (đo thật 40px/200px, 6 weight);
 *  thêm 'I' vào horn (I+sừng thật 11,11px = Liberation I 0,278).
 *  Riêng sừng đơn trên o/u/O/U KHÔNG về Liberation mà có rộng riêng
 *  (xem NFD_HORN_SINGLE_WIDTH_V53) — nên horn trong bảng này chỉ còn
 *  a/e/A/E/I. */
const NFD_SINGLE_FALLBACK_V52: Readonly<Record<string, ReadonlySet<string>>> = {
  breve: new Set(['e', 'o', 'E', 'O']),
  horn: new Set(['a', 'e', 'A', 'E', 'I']),
  ring: new Set(['e', 'o', 'u', 'E', 'U', 'I']),
};
/** Rộng cụm sừng ĐƠN (base + U+031B, không thanh — đo thật 40px/200px,
 *  6 weight, V53-F4): ccmp của Be Vietnam Pro KHÔNG compose o/u/O/U +
 *  sừng thành ơ/ư/Ơ/Ư (NFD ≠ NFC: o+sừng thật 26,23px vs ơ 25,68px;
 *  u+sừng 26,78px vs ư 23,04px), mà render sừng rời với advance riêng
 *  — rộng nhảy bước ở w500/600 như fallback Liberation nhưng giá trị
 *  khác hẳn (o [0,656, 0,711], u [0,670, 0,724], U [0,854, 0,830],
 *  O [0,858, 0,853]). Chỉ áp cho cụm 1 dấu sừng (có thanh đi kèm thì
 *  compose được như thường: O+sừng+sắc = Ớ 33,04px; có chấm dưới thì
 *  compose thành ợ/ự/Ợ/Ự nên KHÔNG áp ở nhánh shape+below). */
const NFD_HORN_SINGLE_WIDTH_V53: Readonly<Record<string, readonly [number, number]>> = {
  o: [0.656, 0.711], u: [0.67, 0.724], U: [0.854, 0.83], O: [0.858, 0.853],
};
/** Nhóm hệ số ascent fallback (đo @200px, w400, mũ+sắc — xem
 *  f4-report.md §(a)): cao 0,90 (mặc định), giữa 0,765 (a/e/o), thấp
 *  0,735 (c/g/s/y/z); sừng −0,03; sừng+dấu dưới → 0,73; ≥3 dấu trên →
 *  max(nhóm, 0,90). */
const NFD_FALLBACK_ASC_MID = new Set(['a', 'e', 'o']);
const NFD_FALLBACK_ASC_LOW = new Set(['c', 'g', 's', 'y', 'z']);
type NfdClusterKind = 'plain' | 'partial' | 'fallback';
interface NfdClusterInfo {
  kind: NfdClusterKind;
  /** Ký tự dùng cho rộng/kern: partial → ký tự NFC[0]; còn lại → base. */
  eff: string;
  /** Chữ gốc NFD (để tra bảng fallback). */
  baseLetter: string;
  /** Rộng ghi đè (ngoại lệ i+sừng — xem classifyNfdCluster): hệ số
   *  phần của cỡ chữ. */
  widthFactor?: number;
  /** true nếu cụm fallback có dấu dưới (desc = round(0,15×size)). */
  hasBelow?: boolean;
  /** V53: true nếu cụm fallback có umlaut + dấu dưới — desc sâu hơn
   *  (ceil(0,23×size) thay vì round(0,15×size); đo thật A/E/O/a/e/o +
   *  umlaut + chấm dưới: desc 10px @40 / 46px @200). */
  diaBelow?: boolean;
  /** Hệ số ascent fallback (chỉ kind === 'fallback' và có ≥1 dấu
   *  trên; undefined → ascent = ascent của base trơn). */
  ascFactor?: number;
  /** V54: true nếu cụm fallback có dấu móc (U+0309) — hoặc là tone hiệu
   *  dụng, hoặc là dấu thừa sau tone khác (vd. vòng+[sắc, móc]) — đỉnh
   *  thật ở cỡ nhỏ đội lên ~+2px so với outline (hinting snap, đo tươi
   *  nfdAsc: real@40 − real@200/5 = +1,4..+2,0px, median +2,0 —
   *  riêng hook; acute/grave chỉ +1,0, tilde +0,56; stackOther @40:
   *  vòng/macron/caron/chấm + [sắc, móc] thật 38px trong khi mô hình
   *  H cho 36–37px); dùng để cộng HOOK_FALLBACK_BOOST_V54 khi cụm này
   *  là max và cỡ ≤ 40px. */
  hookTone?: boolean;
}
const nfdShapeKindOfMark = (c: number): 'circumflex' | 'breve' | 'horn' | 'ring' | 'macron' | 'caron' | 'dot' | 'diaeresis' | 'other' | null => {
  if (c === 0x0302) return 'circumflex';
  if (c === 0x0306) return 'breve';
  if (c === 0x031b) return 'horn';
  if (c === 0x030a) return 'ring';
  if (c === 0x0304) return 'macron';
  if (c === 0x030c) return 'caron';
  if (c === 0x0307) return 'dot';
  if (c === 0x0308) return 'diaeresis'; // V53: tách khỏi 'other' để floor dia/vòng dùng được
  if (NFD_SHAPE.has(c)) return 'other';
  return null;
};
const nfdToneKindOfMark = (c: number): 'hook' | 'tilde' | 'other' | null => {
  if (!NFD_TONE.has(c)) return null;
  return c === 0x0309 ? 'hook' : c === 0x0303 ? 'tilde' : 'other';
};
const nfdBelowKindOfMark = (c: number): 'dot' | 'cedilla' | 'ogonek' | null => {
  if (!NFD_BELOW.has(c)) return null;
  return c === 0x0327 ? 'cedilla' : c === 0x0328 ? 'ogonek' : 'dot';
};
/** Hệ số ascent cho cụm fallback (đo thật — xem f4-report.md §(a) V52
 *  và §(b) V53). V53 bổ sung (đo @200px, w400, trên nfdasc-v53.json):
 *  - Mũ trên h/j/l/r cao hơn hẳn nhóm cao (mũ+sắc: h 0,910, j 0,9195,
 *    l/r 0,9205; mũ+móc/ngã trên l cũng 0,9206) — chỉ khi có mũ.
 *  - Mô hình H(shape, base): mỗi (hình, base) có chiều cao H riêng do
 *    anchor của font (đo bằng tone sắc/huyền @200px); tone chỉ cộng
 *    delta — móc +0,032, ngã −0,014 — trừ ngoại lệ đã đo (xem
 *    nfdShapeHeight / nfdHookDelta / nfdTildeValue). Áp khi đúng 1 hình
 *    + có thanh; nhiều hình / không thanh / có dấu dưới giữ luật nhóm.
 *  - Móc trên mũ: A/E/O/l +0,000 khi CÓ hình (móc nằm trong chiều cao
 *    hình); không hình (base chỉ có thanh + móc thừa, vd. É+móc thật
 *    0,9322 vs É+sắc 0,9000) thì móc luôn cộng +0,03.
 *  - Vòng/umlaut + chấm dưới (không thanh): vòng cao 0,945 / giữa 0,78;
 *    umlaut cao 0,945 / giữa 0,735 (thấp lấy bằng giữa, chưa đo riêng).
 *  - Sừng trên O/U + móc/ngã xếp chồng cao hẳn: móc 1,035, ngã 0,965.
 *  - Mũ+ngã nhóm giữa thật 0,870 @200 (a/e/o), cao hơn hệ số nhóm 0,765. */
/** Chiều cao H(shape, base) của cụm fallback 1 hình + thanh (đo thật
 *  @200px, w400, tone sắc/huyền — nfdasc-v53.json). Trả undefined nếu
 *  (shape, base) không có trong bảng đo (vd. mũ → dùng luật nhóm cũ). */
function nfdShapeHeight(shape: string, base: string): number | undefined {
  switch (shape) {
    case 'breve':
      if (base === 'a') return 0.96;
      if (base === 'g' || base === 'u') return 0.74;
      if (base === 'l') return 0.906;
      return 0.9;
    case 'horn':
      if (base === 'A' || base === 'E') return 0.87;
      if (base === 'O' || base === 'U') return 1.005;
      if (base === 'o' || base === 'u') return 0.795;
      if (base === 'l') return 0.91;
      return 0.74;
    case 'diaeresis':
      if (base === 'a' || base === 'y') return 0.92;
      // u/i: H = 0,90 cho móc/ngã (0,932/0,886 đo thật); sắc/huyền thấp
      // hơn — xem override 'other' bên dưới (u 0,875; i+sắc 0,87).
      return 0.9;
    case 'ring':
      if (base === 'E' || base === 'O' || base === 'e') return 0.947;
      if (base === 'l' || base === 'i') return 0.966;
      if (base === 'I') return 0.9465; // V54: vòng+móc/sắc trên I = 189,3px @200 (đo tươi; trước đây rơi về 0,9 → sai −9,3px)
      if (base === 'u' || base === 'y') return 0.81;
      if (base === 'A' || base === 'U' || base === 'a') return 0.91;
      return 0.9;
    case 'macron':
      if (base === 'e' || base === 'o') return 0.875;
      if (base === 'a' || base === 'u' || base === 'g' || base === 'y') return 0.734;
      return 0.9;
    case 'caron':
      if (base === 'a' || base === 'u' || base === 'c' || base === 'g' || base === 's' || base === 'z') return 0.734;
      if (base === 'l' || base === 'i') return 0.92;
      return 0.9;
    case 'dot':
      if (base === 'a' || base === 'c' || base === 'g' || base === 's' || base === 'y' || base === 'z') return 0.734;
      return 0.9;
    default:
      return undefined; // mũ → luật nhóm cũ
  }
}
/** Delta ascent khi tone là móc (U+0309) trên cụm 1 hình + thanh.
 *  Mặc định +0,032; các (hình, base) đã đo là không cộng (móc nằm
 *  trong chiều cao hình) hoặc cộng khác thì trả giá trị đo thật. */
function nfdHookDelta(shape: string, base: string, h: number): number {
  switch (shape) {
    case 'diaeresis':
      if (base === 'l' || base === 'c' || base === 'g' || base === 's' || base === 'z') return 0;
      return 0.032;
    case 'ring':
      if (base === 'A' || base === 'U') return 0.022;
      if (base === 'a') return 0.042; // vòng+móc trên a = 0,952 (A/U 0,932)
      return 0;
    case 'macron':
      if (base === 'l' || base === 'c' || base === 's' || base === 'z') return 0;
      if (base === 'e' || base === 'o') return 0.932 - h; // 0,875 → 0,932 đo thật
      return 0.032;
    case 'caron':
      if (base === 'y') return 0;
      return 0.032;
    case 'dot':
      if (base === 'U' || base === 'u' || base === 'l' || base === 'i') return 0;
      return 0.032;
    case 'breve':
      if (base === 'l' || base === 'c' || base === 's' || base === 'y' || base === 'z') return 0;
      if (base === 'u' || base === 'g') return 0.026; // breve+móc trên u/g = 0,766 (H 0,74)
      return 0.032;
    default:
      return 0.032;
  }
}
/** Giá trị ascent khi tone là ngã (U+0303) trên cụm 1 hình + thanh.
 *  Mặc định H − 0,014; các (hình, base) đã đo lệch thì trả giá trị đo. */
function nfdTildeValue(shape: string, base: string, h: number): number {
  switch (shape) {
    case 'diaeresis':
      if (base === 'c' || base === 'g' || base === 's' || base === 'z') return 0.72;
      if (base === 'l') return 0.871;
      return h - 0.014;
    case 'ring':
      if (base === 'E' || base === 'O' || base === 'e' || base === 'l' || base === 'i' || base === 'u' || base === 'y' || base === 'U' || base === 'a') return h;
      if (base === 'A') return 0.886;
      return 0.78; // o/c/g/s/z
    case 'macron':
      if (base === 'l') return 0.841;
      if (base === 'e' || base === 'o') return 0.886;
      if (base === 'c' || base === 's' || base === 'z') return 0.72; // macron+ngã trên c/s/z = 0,72 (H 0,90)
      return h - 0.014;
    case 'caron':
      if (base === 'y') return 0.735;
      if (base === 'a' || base === 'u' || base === 'c' || base === 'g' || base === 's' || base === 'z') return 0.73; // caron+ngã = 0,73 (≈ H 0,734, không trừ)
      return h - 0.014;
    case 'dot':
      if (base === 'U') return 0.841;
      if (base === 'u') return 0.72;
      if (base === 'l' || base === 'i') return 0.861;
      return h - 0.014;
    case 'breve':
      if (base === 'c' || base === 's' || base === 'y' || base === 'z') return 0.72;
      if (base === 'a') return 0.93;
      if (base === 'g' || base === 'u' || base === 'l') return h; // breve+ngã trên g/u/l = H (0,74/0,906), không trừ
      return h - 0.014;
    default:
      return h - 0.014;
  }
}
function nfdFallbackAscFactor(baseLetter: string, shapeKinds: (string | null)[], aboveCount: number, hasBelow: boolean, toneKind: string | null, toneCode: number | null = null): number {
  // V54: vòng ĐƠN trên i/I (không thanh, không dưới — đo tươi @200px
  // w400): i+vòng thật 193,2px = 0,966× (không phải shapeOnly vòng
  // thường 0,86×), I+vòng thật 189,3px = 0,9465× (không phải shapeOnly
  // vòng hoa 1,075×). Chỉ áp khi đúng 1 dấu vòng đơn (aboveCount=1,
  // không thanh/dưới) — vòng+thanh đi mô hình H bên dưới.
  if (shapeKinds.length === 1 && shapeKinds[0] === 'ring' && toneKind === null && !hasBelow && aboveCount === 1) {
    if (baseLetter === 'i') return 0.966;
    if (baseLetter === 'I') return 0.9465;
  }
  if (shapeKinds.includes('horn') && hasBelow) return 0.73; // đo trên base A
  // Mũ trên h/j/l/r (chỉ khi có mũ; mũ+móc/ngã trên l cũng 0,9206).
  if (shapeKinds.includes('circumflex')) {
    if (baseLetter === 'h') return 0.91;
    if (baseLetter === 'j') return 0.9195;
    if (baseLetter === 'l' || baseLetter === 'r') return 0.9205;
  }
  const shapes = shapeKinds.filter((s): s is string => s !== null);
  // Sừng 1 hình + thanh: bảng trực tiếp theo base (đo @200; móc/ngã
  // không theo delta chung — vd. sừng+móc trên c/g/s/z = 0,90 trong khi
  // trên a/e chỉ 0,75; sừng+móc/ngã trên O/U xếp chồng cao hẳn: 1,035 /
  // 0,965 — O và U giống hệt nhau).
  if (shapes.length === 1 && shapes[0] === 'horn' && toneKind !== null) {
    if (toneKind === 'hook') {
      const t: Record<string, number> = { A: 0.9, E: 0.9, O: 1.035, U: 1.035, a: 0.75, e: 0.75, o: 0.825, u: 0.825, l: 0.916, c: 0.9, g: 0.9, s: 0.9, y: 0.76, z: 0.9, i: 0.76 };
      if (t[baseLetter] !== undefined) return t[baseLetter];
    } else if (toneKind === 'tilde') {
      const t: Record<string, number> = { A: 0.88, E: 0.88, O: 0.965, U: 0.965, a: 0.73, e: 0.73, o: 0.75, u: 0.755, l: 0.916, c: 0.72, g: 0.72, s: 0.72, y: 0.73, z: 0.72, i: 0.73 };
      if (t[baseLetter] !== undefined) return t[baseLetter];
    }
  }
  // Mô hình H(shape, base) + delta tone — chỉ khi đúng 1 hình + có thanh.
  if (toneKind !== null && shapes.length === 1 && shapes[0] !== 'circumflex') {
    const h = nfdShapeHeight(shapes[0], baseLetter);
    if (h !== undefined) {
      let v: number;
      if (toneKind === 'hook') v = h + nfdHookDelta(shapes[0], baseLetter, h);
      else if (toneKind === 'tilde') v = nfdTildeValue(shapes[0], baseLetter, h);
      else if (shapes[0] === 'horn' && toneCode === 0x0300 && (baseLetter === 'c' || baseLetter === 'g' || baseLetter === 's' || baseLetter === 'z')) v = 0.9; // sừng+huyền trên c/g/s/z = 0,90 (sắc 0,74)
      else if (shapes[0] === 'horn' && baseLetter === 'l' && toneCode === 0x0300) v = 0.916; // sừng+huyền trên l = 0,916 (sắc 0,910)
      else if (shapes[0] === 'diaeresis' && baseLetter === 'u') v = 0.875; // umlaut+sắc/huyền trên u = 0,875 (móc/ngã dùng H 0,90)
      else if (shapes[0] === 'diaeresis' && baseLetter === 'i' && toneCode === 0x0301) v = 0.87; // umlaut+sắc trên i = 0,87 (huyền 0,90)
      else if (shapes[0] === 'ring' && baseLetter === 'A' && toneCode === 0x0300) v = 0.9; // vòng+huyền trên A = 0,90 (sắc 0,91)
      else if (shapes[0] === 'ring' && baseLetter === 'a' && toneCode === 0x0300) v = 0.9195; // vòng+huyền trên a = 0,9195 (sắc 0,91)
      else v = h; // sắc/huyền = H
      // V54: ≥3 dấu trên (hình + ≥2 thanh, vd. base gộp vòng/macron/
      // caron/chấm + 2 thanh thừa) → trần 0,90 như luật nhóm cũ (đo
      // tươi @200: ā+2 sắc thật 180px = 0,90×, không phải H 0,734×;
      // å+2 sắc thật 182px = max(0,91, 0,90); +2 móc trên å thật
      // 190,35px = max(H+móc 0,952, 0,90)). Với aboveCount ≤ 2 giữ y
      // hệ số H cũ (mọi ca V53 đều aboveCount=2 nên không đổi).
      return aboveCount >= 3 ? Math.max(v, 0.9) : v;
    }
  }
  let f = NFD_FALLBACK_ASC_MID.has(baseLetter) ? 0.765 : NFD_FALLBACK_ASC_LOW.has(baseLetter) ? 0.735 : 0.9;
  if (shapeKinds.includes('horn')) f -= 0.03;
  const hasDiaRing = shapeKinds.includes('diaeresis') || shapeKinds.includes('ring');
  if (hasDiaRing && toneKind !== 'tilde') f = Math.max(f, 0.9);
  if (shapeKinds.includes('circumflex') && toneKind === 'tilde' && NFD_FALLBACK_ASC_MID.has(baseLetter)) f = 0.87;
  // Mũ+huyền nhóm giữa thật 0,775 (mũ+sắc 0,765) — đo @200.
  if (shapeKinds.includes('circumflex') && toneCode === 0x0300 && NFD_FALLBACK_ASC_MID.has(baseLetter)) f = 0.775;
  if (hasBelow && toneKind === null && hasDiaRing) {
    if (shapeKinds.includes('ring')) f = NFD_FALLBACK_ASC_MID.has(baseLetter) || NFD_FALLBACK_ASC_LOW.has(baseLetter) ? 0.78 : 0.945;
    else f = NFD_FALLBACK_ASC_MID.has(baseLetter) || NFD_FALLBACK_ASC_LOW.has(baseLetter) ? 0.735 : 0.945;
  }
  if (toneKind === 'hook') {
    const hasShape = shapeKinds.some((s) => s !== null);
    if (!(hasShape && (baseLetter === 'A' || baseLetter === 'E' || baseLetter === 'O' || baseLetter === 'l'))) {
      f += NFD_FALLBACK_ASC_MID.has(baseLetter) ? 0.04 : 0.03;
    }
  }
  if (aboveCount >= 3) f = Math.max(f, 0.9);
  return f;
}
/** V59: mô hình THÀNH PHẦN (compositional) cho cụm NFD 2 dấu TRÊN ở chế
 *  độ compose — tức Be Vietnam Pro shape được cả cụm (không fallback
 *  sang Liberation). Ý tưởng: đỉnh cụm = ascent 1 dấu của (base, m1)
 *  + độ dời xếp chồng d(m1) + chiều cao xếp chồng h(m2), với d/h là
 *  hằng số THEO DẤU (không theo cặp, không theo base — trừ mũ).
 *  Bằng chứng đo thật (matrix NFD 864 cặp + singles 78 + Liberation
 *  942, headless Chromium + Be Vietnam Pro, w400 — xem
 *  work/v59/f4/f4-verdict.md §1):
 *  - Ma trận chia 2 chế độ theo RỘNG: w≈130,6 (BVP, 228 hàng) vs
 *    w≈111,2 (Liberation, 636 hàng); chế độ F khớp Liberation từng
 *    hàng 0/636 lệch >1px ở cả @200/@40 — nên mô hình này CHỈ áp
 *    chế độ compose, không chạm chế độ fallback.
 *  - Ở chế độ compose, pair(m1,m2) − pair(m1,DIA) là hằng số theo m2
 *    (stdev 0,5px): h rel DIA = sắc/huyền +12, móc +18, ngã +4,
 *    macron −7, dia 0 — chiều cao xếp chồng của m2 không phụ thuộc
 *    m1/base. Và pair(m1,DIA) − single(base,m1) = d(m1) cũng hằng số
 *    theo base (stdev 0,1–0,5px) với m1 ∈ {sắc, huyền, móc, ngã,
 *    dia, macron}: 39,1 / 42,7 / 41,6 / 38,9 / 40,8 / 47,2 px @200.
 *  - Ngoại lệ duy nhất: mũ (CIRC) — d phụ thuộc base (a/o/u 18,8–
 *    19,0; A 21,8; O 20,8; U 18,8), nên d(CIRC) tra theo base.
 *  - Tập áp: base trơn ∈ {a, A, o, O, u, U} + đúng 2 dấu trên, với
 *    m1 ∈ {sắc, huyền, móc, ngã, dia, macron, mũ} và
 *    (m2 ∈ {dia, macron} hoặc (m1 = móc và m2 là thanh)) — đúng
 *    các cặp mà chế độ compose xảy ra ở MỌI base (đo từ rộng ma
 *    trận: m2 dia/macron + m1 ∈ tập trên = 12/12 mọi base; móc +
 *    thanh = 24/24). Ngoài tập này giữ luật fallback cũ.
 *  - Kiểm chứng held-out (không phải ghi nhớ theo cặp): d/h học trên
 *    base a/A, test trên o/O/u/U → bad 6/72 @200, 6/72 @40 (toàn
 *    hàng mũ — d(CIRC) theo base đã xử lý); học @200, test @40 →
 *    bad 0/108. Trong mẫu: bad 104/108 → 0/108 @200, 100/108 → 0/108
 *    @40 (mô phỏng; đo thật bằng matrix probe sau patch).
 *  - Hệ số S1 = ascent thật 1 dấu @200 w400 (singles-v59.json);
 *    d/h tính bằng px @200 rồi chia 200 thành hệ số (tuyến tính
 *    theo cỡ, đã kiểm chứng chéo @40). Trừ 0,3px (0,0015 hệ số) để
 *    bù bias +0,3px ở cuối estimateTextMetrics — hệ số ở đây đã là
 *    số đo thật, không phải outline.
 *  - Giới hạn: bảng S1/d/h đo ở w400 — weight khác dùng chung hệ số
 *    (chưa đo riêng); chế độ fallback (636 hàng) và các cặp có sừng/
 *    breve/caron/chấm/vòng làm m2 vẫn dùng luật cũ. */
const NFD_STACK_SINGLE_V59: Readonly<Record<string, Readonly<Record<number, number>>>> = {
  a: { 0x0301: 0.79, 0x0300: 0.79, 0x0309: 0.825, 0x0303: 0.75, 0x0304: 0.7, 0x0308: 0.735, 0x0302: 0.775 },
  A: { 0x0301: 1.0, 0x0300: 1.0, 0x0309: 1.035, 0x0303: 0.96, 0x0304: 0.91, 0x0308: 0.945, 0x0302: 0.96 },
  o: { 0x0301: 0.795, 0x0300: 0.795, 0x0309: 0.825, 0x0303: 0.755, 0x0304: 0.7, 0x0308: 0.735, 0x0302: 0.775 },
  O: { 0x0301: 1.01, 0x0300: 1.01, 0x0309: 1.045, 0x0303: 0.97, 0x0304: 0.92, 0x0308: 0.955, 0x0302: 0.975 },
  u: { 0x0301: 0.79, 0x0300: 0.79, 0x0309: 0.825, 0x0303: 0.755, 0x0304: 0.7, 0x0308: 0.735, 0x0302: 0.775 },
  U: { 0x0301: 1.0, 0x0300: 1.0, 0x0309: 1.035, 0x0303: 0.965, 0x0304: 0.91, 0x0308: 0.945, 0x0302: 0.985 },
  // V76 (F4): mở rộng S1 sang 26 base ngoài matrix — S1 = realAsc 1 dấu
  // @200 w400 / 200, đo tươi probe-v74-task1 (P1, 147 cặp base×m1 trong
  // tập R1/R2 của task4f-R1R2.json; chỉ các cặp đã đo mới có khóa).
  // d/h khái quát theo base (xem ghi chú V76 trên NFD_STACK_D_V59):
  // d(m1) stdev ≤ 0,5px với 7 dấu V59; chấm 39,4 (38,8–39,4), breve 30
  // đúng hệt, vòng 40 (39,6–40,6). Chỉ w400 như mô hình V59.
  C: { 0x0301: 1.005, 0x0307: 0.965, 0x030c: 0.975 },
  c: { 0x0301: 0.795, 0x0307: 0.755, 0x030c: 0.765 },
  D: { 0x030c: 0.975 },
  d: { 0x030c: 0.76 },
  E: { 0x0301: 1, 0x0300: 1, 0x0309: 1.035, 0x0303: 0.965, 0x0304: 0.91, 0x0308: 0.945, 0x0302: 0.965, 0x0307: 0.965, 0x030c: 0.975 },
  e: { 0x0301: 0.79, 0x0300: 0.79, 0x0309: 0.825, 0x0303: 0.755, 0x0304: 0.7, 0x0308: 0.735, 0x0302: 0.775, 0x0307: 0.755, 0x030c: 0.765 },
  G: { 0x0304: 0.91, 0x0307: 0.965, 0x0306: 0.97, 0x030c: 0.975 },
  g: { 0x0304: 0.7, 0x0307: 0.755, 0x0306: 0.76, 0x030c: 0.765 },
  I: { 0x0301: 1, 0x0300: 1, 0x0309: 1.035, 0x0303: 0.965, 0x0304: 0.91, 0x0308: 0.945, 0x0302: 0.985, 0x0307: 0.965 },
  i: { 0x0301: 0.79, 0x0300: 0.79, 0x0309: 0.825, 0x0303: 0.755, 0x0304: 0.7, 0x0308: 0.735, 0x0302: 0.775 },
  L: { 0x0301: 1.005, 0x030c: 0.975 },
  l: { 0x0301: 1.025, 0x030c: 0.76 },
  N: { 0x0301: 1.005, 0x0303: 0.96, 0x030c: 0.975 },
  n: { 0x0301: 0.795, 0x0303: 0.75, 0x030c: 0.765 },
  R: { 0x0301: 1.005, 0x030c: 0.975 },
  r: { 0x0301: 0.795, 0x030c: 0.765 },
  S: { 0x0301: 1.005, 0x030c: 0.975 },
  s: { 0x0301: 0.795, 0x030c: 0.745 },
  T: { 0x030c: 0.97 },
  t: { 0x030c: 0.82 },
  W: { 0x0301: 1.005, 0x0300: 1.005, 0x0308: 0.945, 0x0302: 0.985 },
  w: { 0x0301: 0.795, 0x0300: 0.795, 0x0308: 0.735, 0x0302: 0.775 },
  Y: { 0x0301: 1, 0x0300: 1, 0x0309: 1.035, 0x0303: 0.96, 0x0308: 0.945, 0x0302: 0.98 },
  y: { 0x0301: 0.79, 0x0300: 0.795, 0x0309: 0.825, 0x0303: 0.755, 0x0308: 0.735, 0x0302: 0.775 },
  Z: { 0x0301: 1.005, 0x0307: 0.965, 0x030c: 0.975 },
  z: { 0x0301: 0.79, 0x0307: 0.755, 0x030c: 0.76 },
};
/** Độ dời xếp chồng d(m1) theo dấu thứ nhất, px @200 (xem ghi chú V59
 *  trên NFD_STACK_SINGLE_V59). Mũ (0x0302) không có ở đây — tra theo
 *  base ở NFD_STACK_D_CIRC_V59. */
const NFD_STACK_D_V59: Readonly<Record<number, number>> = {
  0x0301: 39.1, 0x0300: 42.7, 0x0309: 41.6, 0x0303: 38.9, 0x0304: 47.2, 0x0308: 40.8,
  // V76: chấm 39,4, breve 30, vòng 40 — đo tươi probe-v74-task1 trên 26
  // base mới (d = pairDIA − S1; chấm 38,8–39,4, breve đúng hệt 30,
  // vòng 39,6–40,6; sai số ≤ 0,6px với d chung). Caron KHÔNG có ở đây
  // (d không hằng: 0 trên d/t, 40 phần lớn, 41,6 l, 44 s — đi đường
  // T-ref V60, xem NFD_STACK_REF_V60; huyền có ngoại lệ theo base,
  // xem NFD_STACK_D_BY_BASE_V76).
  0x0307: 39.4, 0x0306: 30, 0x030a: 40,
};
/** V76: d(m1) theo từng base cho các ngoại lệ đã đo — huyền 41,8 trên
 *  W/w/y (đo tươi: W/w/y 41,8; Y 42,2; e 42,6; còn lại 42,8; d chung
 *  42,7 cho sai +1,2px @200 trên W/w/y nên phải tra riêng; base khác
 *  giữ d chung V59). */
const NFD_STACK_D_BY_BASE_V76: Readonly<Record<number, Readonly<Record<string, number>>>> = {
  0x0300: { W: 41.8, w: 41.8, y: 41.8 },
};
/** V76: m1 được phép xếp chồng với m2 là thanh trên base mới — CHỈ các
 *  cặp trong R2 của task4f-R1R2.json mà h(thanh) đo tươi khớp bảng V59
 *  (+12/+12/+18/+4 đúng hệt): móc E/e/I/i/Y/y, ngã E/e/I/i/Y/y, huyền
 *  Y/y. KHÔNG mở: breve+thanh (h lệch, hiện đang đúng — vd. A+breve+
 *  sắc est 234 = thật), sắc+thanh (không xếp chồng, vd. A+sắc+sắc
 *  thật 180), sừng+thanh làm m1 (hiện đang đúng). Base matrix giữ
 *  luật cũ (móc+thanh mọi base, ngã+thanh chỉ u/U). */
const NFD_STACK_TONE_V76: Readonly<Record<string, readonly number[]>> = {
  E: [0x0309, 0x0303], e: [0x0309, 0x0303],
  I: [0x0309, 0x0303], i: [0x0309, 0x0303],
  Y: [0x0300, 0x0309, 0x0303], y: [0x0300, 0x0309, 0x0303],
};
/** Độ dời xếp chồng của mũ theo base, px @200 (a/o/u 18,8–19,0; A 21,8;
 *  O 20,8; U 18,8 — anchor mũ cao thấp khác nhau theo glyph base).
 *  V76: thêm 8 base mới đo tươi (E 20,8; Y 19,2; e 18,6; I/W/i/w/y
 *  18,8). */
const NFD_STACK_D_CIRC_V59: Readonly<Record<string, number>> = {
  a: 18.8, A: 21.8, o: 19.0, O: 20.8, u: 18.8, U: 18.8,
  E: 20.8, I: 18.8, W: 18.8, Y: 19.2, e: 18.6, i: 18.8, w: 18.8, y: 18.8,
};
/** Chiều cao xếp chồng h(m2) theo dấu thứ hai, px @200, lấy DIA làm mốc
 *  0 (xem ghi chú V59 trên NFD_STACK_SINGLE_V59). */
const NFD_STACK_H_V59: Readonly<Record<number, number>> = {
  0x0301: 12, 0x0300: 12, 0x0309: 18, 0x0303: 4, 0x0304: -7, 0x0308: 0,
};
/** V60: mốc tham chiếu T(m1, base) = đỉnh thật @200px của cặp (m1, DIA)
 *  ở chế độ compose — dùng khi d(m1) KHÔNG hằng số theo base nên không
 *  tách được thành S1+d như V59 (sừng: d = 39/49/41/51 theo o/O/u/U;
 *  vòng: 39,6/40,6/49,6/71,6 theo a/A/u/U; breve: 34/48 theo a/A).
 *  T chỉ phụ thuộc hoa/thường (sừng 147/189; vòng 211,6/253,6) hoặc
 *  từng base (breve a 182 / A 222); h(m2) vẫn dùng chung bảng V59.
 *  Khóa bảng = đúng các base compose của cặp (m1, DIA) — base khác
 *  (fallback) không có khóa nên giữ luật cũ. */
const NFD_STACK_REF_V60: Readonly<Record<number, Readonly<Record<string, number>>>> = {
  0x031b: { o: 147, O: 189, u: 147, U: 189 },
  0x030a: { a: 211.6, A: 253.6, u: 211.6, U: 253.6 },
  0x0306: { a: 182, A: 222 },
  // V76: caron — d(pairDIA − S1) không hằng theo base (0 trên d/t;
  // 39,8–40,4 phần lớn; l 41,6; s 44) nên không tách S1+d được, dùng
  // T = đỉnh thật cặp (caron, DIA) @200 w400 đo tươi probe-v74-task1
  // (h(macron) = −7 đúng hệt mọi base như V59). Không có khóa d/t
  // (không xếp chồng: pairDIA = pairMACRON = S1 — xem nhánh riêng
  // trong nfdStackAscFactor) nên giữ luật cũ ở đó.
  0x030c: { C: 235, D: 235, E: 235, G: 235, L: 235, N: 235, R: 235, S: 235, T: 234.4, Z: 235, c: 193, e: 192.8, g: 193, l: 193.6, n: 193, r: 193, s: 193, z: 192.4 },
};
/** V61 (F4): bảng mô hình Liberation cho cụm NFD fallback (sinh bằng script
 *  từ LiberationSans-Regular.ttf qua fontTools — KHÔNG gõ tay. upm 2048.
 *  yMax/anchor trích từ glyphBBox + GPOS lk26 (MarkBasePos, class 2) và
 *  lk29 (sừng). K = median(Chromium realAsc − HarfBuzz top) trên tập chạy
 *  (680 cặp), làm tròn 2 chữ số; xem scratch/gen_lib_tables.py. */
const NFD_LIB_MARK_V61: Readonly<Record<number, { anchorY: number; yMax: number; k40: number; k200: number }>> = {
  0x0301: { anchorY: 1540, yMax: 1827, k40: 1.32, k200: 1.58 }, // ACUTE
  0x0300: { anchorY: 1540, yMax: 1827, k40: 1.32, k200: 1.58 }, // GRAVE
  0x0309: { anchorY: 1474, yMax: 1835, k40: 2.16, k200: 0.81 }, // HOOK
  0x0303: { anchorY: 1200, yMax: 1469, k40: 0.31, k200: 0.54 }, // TILDE
  0x0304: { anchorY: 1230, yMax: 1363, k40: 1.37, k200: 0.89 }, // MACRON
  0x0306: { anchorY: 1200, yMax: 1466, k40: 0.37, k200: 0.83 }, // BREVE
  0x030c: { anchorY: 1200, yMax: 1491, k40: 0.88, k200: 1.39 }, // CARON
  0x0307: { anchorY: 1230, yMax: 1409, k40: 1.48, k200: 0.4 }, // DOT
  0x0308: { anchorY: 1210, yMax: 1403, k40: 0.6, k200: 0.99 }, // DIA
  0x030a: { anchorY: 1240, yMax: 1634, k40: 1.09, k200: 0.43 }, // RING
  0x031b: { anchorY: 1020, yMax: 1484, k40: 1.02, k200: 1.08 }, // HORN
  0x0302: { anchorY: 1200, yMax: 1491, k40: 0.88, k200: 1.39 }, // CIRC
};
/** Hiệu chỉnh chung khi glyph thắng là ký tự gốc (không phải dấu): [k40, k200]. */
const NFD_LIB_CBASE_V61: readonly [number, number] = [1.2, 0.73];
/** V62 (F4): hiệu chỉnh chung khi glyph thắng là ký tự gốc, theo chữ gốc
 *  — median K trên các hàng BASE-winner của từng base (matrix V62 đo tươi,
 *  winner xác định theo đỉnh đã hiệu chỉnh, xem nfdLiberationAscFactor;
 *  [k40, k200] làm tròn 2 chữ số). Base không có trong bảng (vd. i/I) dùng
 *  NFD_LIB_CBASE_V61 chung — median riêng cho i/I không ổn định (n=16
 *  hàng BASE, split-half không cải thiện so với chung; xem f4-verdict.md §2). */
const NFD_LIB_CBASE_BY_BASE_V62: Readonly<Record<string, readonly [number, number]>> = {
  a: [1.2, 0.62],
  A: [1.16, 0.49],
  o: [1.22, 0.62],
  O: [1.16, 0.8],
  u: [1.51, 0.54],
  U: [1.25, 0.95],
};
/** V63 (F4) — K theo glyph thắng (stage 2, task 2/3): K[glyph, size] =
 *  ceil(đỉnh hinted nhẹ của glyph) − đỉnh không hinted, [k40, k200],
 *  sinh bằng script từ LiberationSans-Regular.ttf (xem
 *  scratch/light-k-g0.json; đỉnh hinted nhẹ = FreeType FT_LOAD_TARGET_LIGHT,
 *  tức bytecode TrueType hinting ở chế độ light — chính là hintstyle=hintslight
 *  của fontconfig hệ thống mà Chromium dùng). Cơ chế đã kiểm chứng: dùng
 *  ceil(đỉnh light) thay cho (đỉnh không hinted + K) thì residual = 0,00
 *  trên 1872 hàng Liberation-baseline, và bảng mark K V61 khớp đúng giá trị
 *  này trên 10/12 dấu (2 dấu còn lại lệch 0,01 do làm tròn median).
 *  Chỉ dùng khi glyph thắng là ký tự gốc trong mô hình Liberation
 *  (nfdLiberationAscFactor); dấu thắng giữ bảng mark K V61 (đã chính xác).
 *  Nội suy tuyến tính theo cỡ như cBase cũ. */
const NFD_LIB_K_G0_V63: Readonly<Record<string, readonly [number, number]>> = {
  'A': [0.48, 0.4], 'I': [0.48, 0.4], 'O': [0.07, 0.35], 'U': [0.48, 0.4],
  'a': [0.48, 0.38], 'i': [1.02, 0.08], 'o': [0.48, 0.38], 'u': [0.87, 0.34],
  'À': [1.31, 0.56], 'Á': [1.31, 0.56], 'Â': [1.04, 0.2], 'Ã': [0.88, 0.41],
  'Ä': [0.52, 0.62], 'Å': [1.1, 0.49], 'Ì': [1.31, 0.56], 'Í': [1.31, 0.56],
  'Î': [1.04, 1.2], 'Ï': [0.52, 1.62], 'Ò': [1.31, 0.56], 'Ó': [1.31, 0.56],
  'Ô': [1.04, 1.2], 'Õ': [0.88, 0.41], 'Ö': [1.52, 0.62], 'Ù': [1.31, 0.56],
  'Ú': [1.31, 0.56], 'Û': [1.04, 1.2], 'Ü': [1.52, 0.62], 'à': [1.55, 0.73],
  'á': [1.55, 0.73], 'â': [0.88, 0.39], 'ã': [1.31, 0.54], 'ä': [0.6, 0.99],
  'å': [1.75, 0.77], 'ì': [0.55, 0.73], 'í': [0.55, 0.73], 'î': [0.88, 0.39],
  'ï': [0.6, 0.99], 'ò': [1.55, 0.73], 'ó': [1.55, 0.73], 'ô': [0.88, 0.39],
  'õ': [1.31, 0.54], 'ö': [0.6, 0.99], 'ù': [1.55, 0.73], 'ú': [1.55, 0.73],
  'û': [0.88, 0.39], 'ü': [0.6, 0.99], 'Ā': [0.95, 0.77], 'ā': [1.38, 0.89],
  'Ă': [1.25, 0.27], 'ă': [1.51, 0.54], 'Ĩ': [0.88, 0.41], 'ĩ': [1.31, 0.54],
  'Ī': [0.95, 0.77], 'ī': [0.38, 0.89], 'Ĭ': [1.25, 1.27], 'ĭ': [0.51, 0.54],
  'İ': [1.29, 0.46], 'Ō': [0.95, 0.77], 'ō': [1.38, 0.89], 'Ŏ': [1.25, 1.27],
  'ŏ': [1.51, 0.54], 'Ũ': [0.88, 0.41], 'ũ': [1.31, 0.54], 'Ū': [0.95, 0.77],
  'ū': [1.38, 0.89], 'Ŭ': [1.25, 1.27], 'ŭ': [1.51, 0.54], 'Ů': [1.79, 0.95],
  'ů': [1.75, 0.77], 'Ơ': [0.07, 0.35], 'ơ': [0.48, 0.38], 'Ư': [0.48, 0.4],
  'ư': [0.87, 0.34], 'Ǎ': [1.04, 0.2], 'ǎ': [0.88, 0.39], 'Ǐ': [1.04, 1.2],
  'ǐ': [0.88, 0.39], 'Ǒ': [1.04, 1.2], 'ǒ': [0.88, 0.39], 'Ǔ': [1.04, 1.2],
  'ǔ': [0.88, 0.39], 'Ǘ': [1.16, 0.8], 'ǘ': [1.08, 0.39], 'Ǚ': [2.16, 0.8],
  'ǚ': [1.41, 1.05], 'Ǜ': [1.16, 0.8], 'ǜ': [1.08, 0.39], 'Ǡ': [1.16, 0.8],
  'ǡ': [0.91, 0.55], 'Ǻ': [0.79, 0.95], 'ǻ': [1.79, 0.95], 'Ȧ': [1.29, 0.46],
  'ȧ': [1.02, 0.08], 'Ȯ': [1.29, 0.46], 'ȯ': [1.02, 0.08], 'Ȱ': [1.16, 0.8],
  'ȱ': [0.91, 0.55], 'Ḯ': [1.16, 0.8], 'ḯ': [1.47, 1.34], 'Ṍ': [1.16, 0.8],
  'ṍ': [1.12, 0.59], 'Ṑ': [1.16, 0.8], 'ṑ': [1.18, 0.88], 'Ṓ': [1.16, 0.8],
  'ṓ': [1.18, 0.88], 'Ả': [1.16, 0.8], 'ả': [1.2, 0.98], 'Ấ': [1.16, 0.8],
  'ấ': [1.26, 0.29], 'Ầ': [1.16, 0.8], 'ầ': [1.26, 1.29], 'Ẩ': [2.16, 0.8],
  'ẩ': [1.71, 0.57], 'Ẫ': [1.16, 0.8], 'ẫ': [1.33, 0.66], 'Ỉ': [1.16, 0.8],
  'ỉ': [0.79, 0.93], 'Ỏ': [1.16, 0.8], 'ỏ': [1.79, 0.93], 'Ố': [1.16, 0.8],
  'ố': [1.26, 0.29], 'Ồ': [1.16, 0.8], 'ồ': [1.26, 1.29], 'Ổ': [2.16, 0.8],
  'ổ': [1.71, 0.57], 'Ỗ': [1.16, 0.8], 'ỗ': [1.33, 0.66], 'Ủ': [1.16, 0.8],
  'ủ': [1.79, 0.93],
};
/** V63 (F4): hình học BVP-native cho cụm i/I xếp chồng native (xem
 *  nfdBvpNativeAscFactor) — anchor class-0 (GPOS MarkBasePos, lookup 1)
 *  và yMax của ký tự gộp sẵn G0 = NFC(i/I + dấu thứ nhất), đơn vị font
 *  BVP (upm 1000). Sinh bằng script từ 3 subset woff2 w400
 *  (src-copy/public/fonts/BeVietnamPro-400-{latin,latin-ext,vietnamese}.woff2,
 *  xem scratch/gpos-bvp-merged.json); giá trị trùng nhau giữa các subset
 *  chứa cùng glyph. Chỉ 15 glyph có trong BVP — ĭ/ǐ/Ḯ/ḯ/Ǐ/Ǐ KHÔNG có
 *  glyph BVP nên vắng mặt (cụm đó về Liberation, đúng như đo thật). */
const NFD_BVP_ANCHOR_V63: Readonly<Record<string, number>> = {
  'ì': 799, 'í': 781, 'î': 664, 'ï': 734, 'ĩ': 742,
  'Ī': 941, 'ī': 731, 'İ': 957, 'Ỉ': 1038, 'ỉ': 828,
  'Ì': 1009, 'Í': 991, 'Î': 874, 'Ï': 944, 'Ĩ': 952,
};
const NFD_BVP_YMAX_V63: Readonly<Record<string, number>> = {
  'ì': 791, 'í': 791, 'î': 773, 'ï': 734, 'ĩ': 752,
  'Ī': 908, 'ī': 698, 'İ': 964, 'Ỉ': 1034, 'ỉ': 824,
  'Ì': 1001, 'Í': 1001, 'Î': 983, 'Ï': 944, 'Ĩ': 962,
};
/** V63 (F4): dấu thứ hai trên đường BVP-native — anchorY/yMax (GPOS,
 *  upm 1000) + K_BVP [k40, k200]. K_BVP = K_lib (bảng V61) + median
 *  residual (real − (top hình học + K_lib)) trên 46 hàng native
 *  (matrix-i đo tươi; residual HẰNG SỐ theo từng dấu — vd. DIA @200
 *  −0,79 trên cả 15 hàng, HOOK @40 −2,12 trên cả 4 hàng — nên median
 *  là hằng số thật, không phải fit nhiễu; held-out split-half phân tầng
 *  theo dấu: 0 hàng xấu cả 2 chiều, xem f4-verdict.md §1). */
const NFD_BVP_MARK_V63: Readonly<Record<number, { anchorY: number; yMax: number; k40: number; k200: number }>> = {
  0x0301: { anchorY: 530, yMax: 791, k40: 0.36, k200: 0.8 }, // ACUTE
  0x0300: { anchorY: 530, yMax: 791, k40: 0.36, k200: 0.8 }, // GRAVE
  0x0309: { anchorY: 530, yMax: 824, k40: 0.04, k200: 0.2 }, // HOOK
  0x0303: { anchorY: 530, yMax: 752, k40: 0.92, k200: 0.6 }, // TILDE
  0x0304: { anchorY: 545, yMax: 713, k40: 0.48, k200: 0.4 }, // MACRON
  0x0308: { anchorY: 530, yMax: 734, k40: 0.64, k200: 0.2 }, // DIA
};
/** V64 (F4): hệ số ascent cho cụm NFD ĐƠN i/I — base trơn i/I + đúng 1 dấu
 *  trên, weight 400, [f40, f200] nội suy tuyến tính ở cỡ giữa (như
 *  nfdLibCorrV61). Sinh bằng script từ font, KHÔNG fit từ số đo
 *  (scratch/gen_single_ii_v64.py): đỉnh = ceil(đỉnh light TARGET_LIGHT)
 *  của glyph render — BVP (theo cmap + unicode-range trong src/index.css)
 *  hoặc Liberation (glyph gộp khi có, cụm base+mark theo GPOS attach khi
 *  không: i+chấm, i/I+sừng, i/I+vòng) — rồi hệ số = (đỉnh − 0,3)/size.
 *  Validation trên 48 hàng đo tươi matrix-i: dự báo khớp thật đúng 0,00px
 *  trên 24/24 hàng (bad 0/0, trước đó est xấu 19/6); split-half theo dấu
 *  (A: sắc/móc/macron/chấm/vòng/mũ, B: huyền/ngã/breve/caron/dia/sừng)
 *  mỗi nửa bad 0/0 cả 2 cỡ — bảng không có tham số nào fit từ số đo nên
 *  đây là kiểm chứng thuần, không phải ghi nhớ.
 *  Cơ chế (đo thật): dấu đơn THAY chấm của i/I (glyph gộp) nên đỉnh =
 *  đỉnh glyph gộp, không phải max(chấm i 0,755×, dấu) như luật class cũ
 *  (vd. i+macron thật 140 = ī 0,70×, luật cũ max → 151; I+breve thật 175
 *  = Ĭ Liberation 0,875×, luật cũ 0,97× → 194; i+chấm thật 172,18 = chấm
 *  chồng lên chấm i, luật cũ 151). Nhóm A (sắc/huyền/móc/ngã/macron/dia
 *  trên I, sắc/huyền/mũ trên i): cùng lệch −2/−3px như base a/A — hệ số
 *  class cao hơn đỉnh glyph BVP đúng ~0,01×, bảng sửa luôn.
 *  Ngoại lệ: VÒNG (0x030A) KHÔNG có trong bảng — giữ đường V54
 *  (nfdFallbackAscFactor 0,966/0,9465) vì F4-120 pin est chính xác
 *  (i+vòng 194@200/39@40, I+vòng 190@200/38@40); dự báo font cho vòng
 *  cũng khớp thật nhưng đổi est sẽ vỡ pin.
 *  I+chấm: cụm NFD render Liberation İ (đo probe-idot-nfd-v64: NFD 174
 *  cả trước/sau khi load latin-ext, trong khi NFC 'İ' render BVP 193)
 *  nên lấy glyph İ của Liberation — NFD≠NFC đã đo, không giả định.
 *  Chỉ áp cho chuỗi NFD rời (dấu là code point riêng) — ký tự gộp sẵn
 *  (í/ī/Ī…) giữ luật class cũ: NFD và NFC render khác nhau ở I+chấm
 *  nên không thể dùng chung một hệ số, và đường gộp sẵn chia sẻ với
 *  screen replay (F4-118/127) nên không chạm khi chưa đo riêng. */
const NFD_SINGLE_II_V64: Readonly<Record<string, Readonly<Record<number, readonly [number, number]>>>> = {
  i: { 0x0301: [0.7925, 0.7885], 0x0300: [0.7925, 0.7885], 0x0309: [0.8175, 0.8235], 0x0303: [0.7675, 0.7535], 0x0304: [0.6925, 0.6985], 0x0306: [0.7425, 0.7385], 0x030c: [0.7425, 0.7285], 0x0307: [0.8884, 0.8594], 0x0308: [0.7425, 0.7335], 0x031b: [0.7425, 0.7235], 0x0302: [0.7925, 0.7735] },
  I: { 0x0301: [1.0175, 0.9985], 0x0300: [1.0175, 0.9985], 0x0309: [1.0425, 1.0335], 0x0303: [0.9675, 0.9635], 0x0304: [0.9175, 0.9085], 0x0306: [0.8925, 0.8735], 0x030c: [0.8925, 0.8785], 0x0307: [0.8925, 0.8685], 0x0308: [0.9675, 0.9435], 0x031b: [0.8792, 0.8652], 0x0302: [0.9925, 0.9835] },
};
/** V66 (F4): hệ số ascent cho cụm NFD ĐƠN a/A/o/O/u/U (base trơn + đúng
 *  1 dấu trên, weight 400, [f40, f200] nội suy tuyến tính như bảng i/I).
 *  Sinh bằng script từ font, KHÔNG fit từ số đo
 *  (scratch/gen_single_6_v66.py): đỉnh = ceil(đỉnh light TARGET_LIGHT)
 *  của glyph render — BVP (dấu có glyph kết hợp trong cmap BVP:
 *  sắc/huyền/móc/ngã/macron/dia; mũ mọi base; vòng chỉ trên a/A) hoặc
 *  Liberation (breve/caron/chấm/sừng/vòng trên o/O/u/U: cụm NFD render
 *  Liberation — dấu không có glyph BVP nên cả cụm fallback; đỉnh =
 *  đỉnh glyph gộp Liberation khi NFC có trong cmap Liberation, còn lại
 *  cụm base+dấu theo GPOS attach V61). Validation: dự báo khớp thật
 *  đúng 0,00px trên 72/72 ký tự × 2 cỡ (probe-singles-v66 tươi;
 *  baseline xấu 49 @200 / 20 @40 — chưa tính 'u' trơn, xem dưới).
 *  'u' trơn (thật 106 vs luật x-height 108 @200) KHÔNG có trong bảng
 *  này — đó là hệ số chữ gốc, không phải dấu; V67 sửa riêng bằng
 *  ASCENT_SPECIAL ['u'/'x'/'z' = 0,53] (yMax BVP 530/1000, phẳng mọi
 *  weight — xem ghi chú ở ASCENT_SPECIAL). */
const NFD_SINGLE_6_V66: Readonly<Record<string, Readonly<Record<number, readonly [number, number]>>>> = {
  a: { 0x0301: [0.8175, 0.7885], 0x0300: [0.8175, 0.7885], 0x0309: [0.8175, 0.8235], 0x0303: [0.7425, 0.7485], 0x0304: [0.6925, 0.6985], 0x0306: [0.7675, 0.7385], 0x030c: [0.7425, 0.7285], 0x0307: [0.7425, 0.7235], 0x0308: [0.7425, 0.7335], 0x030a: [0.8675, 0.8585], 0x031b: [0.6351, 0.6211], 0x0302: [0.7925, 0.7735] },
  A: { 0x0301: [1.0175, 0.9985], 0x0300: [1.0175, 0.9985], 0x0309: [1.0425, 1.0335], 0x0303: [0.9675, 0.9585], 0x0304: [0.9175, 0.9085], 0x0306: [0.8925, 0.8685], 0x030c: [0.8925, 0.8735], 0x0307: [0.8925, 0.8685], 0x0308: [0.9675, 0.9435], 0x030a: [1.0925, 1.0635], 0x031b: [0.8792, 0.8652], 0x0302: [0.9925, 0.9585] },
  o: { 0x0301: [0.8175, 0.7935], 0x0300: [0.8175, 0.7935], 0x0309: [0.8175, 0.8235], 0x0303: [0.7425, 0.7535], 0x0304: [0.6925, 0.6985], 0x0306: [0.7675, 0.7385], 0x030c: [0.7425, 0.7285], 0x0307: [0.7425, 0.7235], 0x0308: [0.7425, 0.7335], 0x030a: [0.7980, 0.7790], 0x031b: [0.5425, 0.5385], 0x0302: [0.7925, 0.7735] },
  O: { 0x0301: [1.0425, 1.0085], 0x0300: [1.0425, 1.0085], 0x0309: [1.0425, 1.0435], 0x0303: [0.9925, 0.9685], 0x0304: [0.9175, 0.9185], 0x0306: [0.8925, 0.8735], 0x030c: [0.8925, 0.8785], 0x0307: [0.8925, 0.8685], 0x0308: [0.9925, 0.9535], 0x030a: [0.9640, 0.9450], 0x031b: [0.6925, 0.6985], 0x0302: [0.9925, 0.9735] },
  u: { 0x0301: [0.8175, 0.7885], 0x0300: [0.8175, 0.7885], 0x0309: [0.8175, 0.8235], 0x0303: [0.7675, 0.7535], 0x0304: [0.6925, 0.6985], 0x0306: [0.7675, 0.7385], 0x030c: [0.7425, 0.7285], 0x0307: [0.7029, 0.6739], 0x0308: [0.7425, 0.7335], 0x030a: [0.8425, 0.8085], 0x031b: [0.5425, 0.5285], 0x0302: [0.7925, 0.7735] },
  U: { 0x0301: [1.0175, 0.9985], 0x0300: [1.0175, 0.9985], 0x0309: [1.0425, 1.0335], 0x0303: [0.9675, 0.9635], 0x0304: [0.9175, 0.9085], 0x0306: [0.8925, 0.8735], 0x030c: [0.8925, 0.8785], 0x0307: [0.8689, 0.8399], 0x0308: [0.9675, 0.9435], 0x030a: [0.9425, 0.9085], 0x031b: [0.6925, 0.6885], 0x0302: [1.0175, 0.9835] },
};
/** V67 (F4): bảng NFD_SINGLE_6 theo weight — cùng phương pháp sinh từ
 *  font như V66 (scratch/gen_single_6_v67.py, BVP-{w} + Liberation),
 *  KHÔNG fit từ số đo. Quy tắc render giữ nguyên V66 (BVP iff mark ∈
 *  COVERED {0300,0301,0303,0304,0308,0309} hoặc CIRC, hoặc RING trên
 *  a/A; còn lại Liberation); khác ở chỗ face Liberation theo weight:
 *  Regular ở w≤500, Bold ở w≥600 (nhảy bước như rộng cặp V66 §2.1 —
 *  vd. a+HORN thật 124,52 @400 → 148,77 @600; u+DOT 135,07 → 173,32;
 *  U+RING 182 → 194; mô hình Regular ở w600 sai tới −24px, mô hình
 *  Bold khớp 0,00px). 400 trỏ lại bảng V66 (không chép lại).
 *  Validation (đo tươi browser preload đúng mọi weight,
 *  scratch/singles-weights-v67.json — 72 ô × 6 weight × 2 cỡ = 864
 *  hàng, KHÔNG dùng số nào trong lúc sinh bảng): dự báo khớp thật
 *  0/864 xấu ở mọi weight (w300 0/0, w400 0/0, w500 0/0, w600 0/0,
 *  w700 0/0, w900 0/0 — cả 2 cỡ; từng base 0 xấu; ô BVP 44/44 và ô
 *  Liberation 28/28 đều 0 xấu ở w600/w900). Bảng phẳng w400 áp mọi
 *  weight đã BÁC có số (w900 @200 xấu hơn cả luật cũ: 53 vs 48).
 *  Weight ngoài 6 mức này → lookup miss → luật class cũ (không đổi).
 *  Bảng precomp 8 ô NFD≠NFC theo weight: đỉnh glyph NFC BVP đo bằng
 *  light_top trên face BVP-{w} (w400 tái hiện đúng hệt giá trị V66);
 *  58 ô còn lại dùng chung bảng NFD này. Validation precomp
 *  (scratch/precomp-6-weights-v67.json, 66 ký tự × 6 weight × 2 cỡ =
 *  792 hàng): 0 xấu ở mọi weight. */
const NFD_SINGLE_6_BY_WEIGHT_V67: Readonly<Record<number, Readonly<Record<string, Readonly<Record<number, readonly [number, number]>>>>>> = {
  300: {
    a: { 0x0301: [0.8175, 0.7835], 0x0300: [0.8175, 0.7835], 0x0309: [0.8175, 0.8135], 0x0303: [0.7425, 0.7435], 0x0304: [0.6925, 0.6885], 0x0306: [0.7675, 0.7385], 0x030c: [0.7425, 0.7285], 0x0307: [0.7425, 0.7235], 0x0308: [0.7425, 0.7235], 0x030a: [0.8675, 0.8385], 0x031b: [0.6351, 0.6211], 0x0302: [0.7925, 0.7685] },
    A: { 0x0301: [1.0175, 0.9935], 0x0300: [1.0175, 0.9935], 0x0309: [1.0175, 1.0235], 0x0303: [0.9675, 0.9535], 0x0304: [0.8925, 0.8985], 0x0306: [0.8925, 0.8685], 0x030c: [0.8925, 0.8735], 0x0307: [0.8925, 0.8685], 0x0308: [0.9425, 0.9335], 0x030a: [1.0675, 1.0485], 0x031b: [0.8792, 0.8652], 0x0302: [0.9675, 0.9585] },
    o: { 0x0301: [0.8175, 0.7835], 0x0300: [0.8175, 0.7835], 0x0309: [0.8175, 0.8135], 0x0303: [0.7425, 0.7485], 0x0304: [0.6925, 0.6885], 0x0306: [0.7675, 0.7385], 0x030c: [0.7425, 0.7285], 0x0307: [0.7425, 0.7235], 0x0308: [0.7425, 0.7235], 0x030a: [0.7980, 0.7790], 0x031b: [0.5425, 0.5385], 0x0302: [0.7925, 0.7685] },
    O: { 0x0301: [1.0425, 1.0035], 0x0300: [1.0425, 1.0035], 0x0309: [1.0425, 1.0335], 0x0303: [0.9925, 0.9635], 0x0304: [0.9175, 0.9085], 0x0306: [0.8925, 0.8735], 0x030c: [0.8925, 0.8785], 0x0307: [0.8925, 0.8685], 0x0308: [0.9675, 0.9435], 0x030a: [0.9640, 0.9450], 0x031b: [0.6925, 0.6985], 0x0302: [0.9925, 0.9735] },
    u: { 0x0301: [0.8175, 0.7835], 0x0300: [0.8175, 0.7835], 0x0309: [0.8175, 0.8135], 0x0303: [0.7425, 0.7435], 0x0304: [0.6925, 0.6885], 0x0306: [0.7675, 0.7385], 0x030c: [0.7425, 0.7285], 0x0307: [0.7029, 0.6739], 0x0308: [0.7425, 0.7235], 0x030a: [0.8425, 0.8085], 0x031b: [0.5425, 0.5285], 0x0302: [0.7925, 0.7685] },
    U: { 0x0301: [1.0175, 0.9935], 0x0300: [1.0175, 0.9935], 0x0309: [1.0175, 1.0235], 0x0303: [0.9675, 0.9535], 0x0304: [0.8925, 0.8985], 0x0306: [0.8925, 0.8735], 0x030c: [0.8925, 0.8785], 0x0307: [0.8689, 0.8399], 0x0308: [0.9675, 0.9335], 0x030a: [0.9425, 0.9085], 0x031b: [0.6925, 0.6885], 0x0302: [1.0175, 0.9785] },
  },
  400: NFD_SINGLE_6_V66,
  500: {
    a: { 0x0301: [0.8175, 0.7885], 0x0300: [0.8175, 0.7885], 0x0309: [0.8425, 0.8285], 0x0303: [0.7675, 0.7585], 0x0304: [0.6925, 0.6985], 0x0306: [0.7675, 0.7385], 0x030c: [0.7425, 0.7285], 0x0307: [0.7425, 0.7235], 0x0308: [0.7425, 0.7435], 0x030a: [0.8675, 0.8585], 0x031b: [0.6351, 0.6211], 0x0302: [0.7925, 0.7735] },
    A: { 0x0301: [1.0175, 0.9985], 0x0300: [1.0175, 0.9985], 0x0309: [1.0425, 1.0385], 0x0303: [0.9925, 0.9685], 0x0304: [0.9175, 0.9085], 0x0306: [0.8925, 0.8685], 0x030c: [0.8925, 0.8735], 0x0307: [0.8925, 0.8685], 0x0308: [0.9675, 0.9485], 0x030a: [1.0925, 1.0685], 0x031b: [0.8792, 0.8652], 0x0302: [0.9675, 0.9585] },
    o: { 0x0301: [0.8175, 0.7885], 0x0300: [0.8175, 0.7885], 0x0309: [0.8425, 0.8285], 0x0303: [0.7675, 0.7585], 0x0304: [0.7175, 0.7035], 0x0306: [0.7675, 0.7385], 0x030c: [0.7425, 0.7285], 0x0307: [0.7425, 0.7235], 0x0308: [0.7425, 0.7435], 0x030a: [0.7980, 0.7790], 0x031b: [0.5425, 0.5385], 0x0302: [0.7925, 0.7735] },
    O: { 0x0301: [1.0425, 1.0085], 0x0300: [1.0425, 1.0085], 0x0309: [1.0425, 1.0485], 0x0303: [1.0175, 0.9785], 0x0304: [0.9175, 0.9185], 0x0306: [0.8925, 0.8735], 0x030c: [0.8925, 0.8785], 0x0307: [0.8925, 0.8685], 0x0308: [0.9925, 0.9635], 0x030a: [0.9640, 0.9450], 0x031b: [0.6925, 0.6985], 0x0302: [0.9925, 0.9735] },
    u: { 0x0301: [0.8175, 0.7885], 0x0300: [0.8175, 0.7885], 0x0309: [0.8425, 0.8285], 0x0303: [0.7675, 0.7585], 0x0304: [0.6925, 0.6985], 0x0306: [0.7675, 0.7385], 0x030c: [0.7425, 0.7285], 0x0307: [0.7029, 0.6739], 0x0308: [0.7425, 0.7435], 0x030a: [0.8425, 0.8085], 0x031b: [0.5425, 0.5285], 0x0302: [0.7925, 0.7735] },
    U: { 0x0301: [1.0175, 0.9985], 0x0300: [1.0175, 0.9985], 0x0309: [1.0425, 1.0385], 0x0303: [0.9675, 0.9685], 0x0304: [0.9175, 0.9085], 0x0306: [0.8925, 0.8735], 0x030c: [0.8925, 0.8785], 0x0307: [0.8689, 0.8399], 0x0308: [0.9675, 0.9535], 0x030a: [0.9425, 0.9085], 0x031b: [0.6925, 0.6885], 0x0302: [1.0175, 0.9835] },
  },
  600: {
    a: { 0x0301: [0.8175, 0.7835], 0x0300: [0.8175, 0.7835], 0x0309: [0.8425, 0.8285], 0x0303: [0.7675, 0.7585], 0x0304: [0.7175, 0.7035], 0x0306: [0.7425, 0.7385], 0x030c: [0.7675, 0.7485], 0x0307: [0.7425, 0.7235], 0x0308: [0.7425, 0.7485], 0x030a: [0.8925, 0.8585], 0x031b: [0.7663, 0.7423], 0x0302: [0.7925, 0.7735] },
    A: { 0x0301: [1.0175, 0.9935], 0x0300: [1.0175, 0.9935], 0x0309: [1.0425, 1.0385], 0x0303: [0.9925, 0.9685], 0x0304: [0.9175, 0.9135], 0x0306: [0.8925, 0.8835], 0x030c: [0.9175, 0.8985], 0x0307: [0.8675, 0.8585], 0x0308: [0.9925, 0.9585], 0x030a: [1.0925, 1.0685], 0x031b: [0.9128, 0.8888], 0x0302: [0.9675, 0.9585] },
    o: { 0x0301: [0.8175, 0.7885], 0x0300: [0.8175, 0.7885], 0x0309: [0.8425, 0.8285], 0x0303: [0.7675, 0.7635], 0x0304: [0.7175, 0.7035], 0x0306: [0.7425, 0.7385], 0x030c: [0.7675, 0.7485], 0x0307: [0.7425, 0.7235], 0x0308: [0.7425, 0.7485], 0x030a: [0.7870, 0.7730], 0x031b: [0.5425, 0.5385], 0x0302: [0.7925, 0.7735] },
    O: { 0x0301: [1.0425, 1.0035], 0x0300: [1.0425, 1.0035], 0x0309: [1.0425, 1.0485], 0x0303: [1.0175, 0.9785], 0x0304: [0.9175, 0.9235], 0x0306: [0.9175, 0.8835], 0x030c: [0.9175, 0.8985], 0x0307: [0.8925, 0.8585], 0x0308: [0.9925, 0.9685], 0x030a: [0.9530, 0.9390], 0x031b: [0.6925, 0.6985], 0x0302: [0.9925, 0.9685] },
    u: { 0x0301: [0.8175, 0.7835], 0x0300: [0.8175, 0.7835], 0x0309: [0.8425, 0.8285], 0x0303: [0.7675, 0.7635], 0x0304: [0.7175, 0.7035], 0x0306: [0.7425, 0.7385], 0x030c: [0.7675, 0.7485], 0x0307: [0.8841, 0.8651], 0x0308: [0.7425, 0.7485], 0x030a: [0.8175, 0.8035], 0x031b: [0.5425, 0.5285], 0x0302: [0.7925, 0.7735] },
    U: { 0x0301: [1.0175, 0.9935], 0x0300: [1.0175, 0.9935], 0x0309: [1.0425, 1.0385], 0x0303: [0.9675, 0.9735], 0x0304: [0.9175, 0.9135], 0x0306: [0.9175, 0.8835], 0x030c: [0.9175, 0.8985], 0x0307: [0.8841, 0.8651], 0x0308: [0.9925, 0.9585], 0x030a: [0.9925, 0.9685], 0x031b: [0.6925, 0.6885], 0x0302: [1.0175, 0.9835] },
  },
  700: {
    a: { 0x0301: [0.8175, 0.7835], 0x0300: [0.8175, 0.7835], 0x0309: [0.8425, 0.8335], 0x0303: [0.7675, 0.7685], 0x0304: [0.7175, 0.7035], 0x0306: [0.7425, 0.7385], 0x030c: [0.7675, 0.7485], 0x0307: [0.7425, 0.7235], 0x0308: [0.7675, 0.7585], 0x030a: [0.8925, 0.8585], 0x031b: [0.7663, 0.7423], 0x0302: [0.7925, 0.7735] },
    A: { 0x0301: [1.0175, 0.9935], 0x0300: [1.0175, 0.9935], 0x0309: [1.0425, 1.0435], 0x0303: [0.9925, 0.9785], 0x0304: [0.9175, 0.9135], 0x0306: [0.8925, 0.8835], 0x030c: [0.9175, 0.8985], 0x0307: [0.8675, 0.8585], 0x0308: [0.9925, 0.9685], 0x030a: [1.0925, 1.0685], 0x031b: [0.9128, 0.8888], 0x0302: [0.9675, 0.9585] },
    o: { 0x0301: [0.8175, 0.7835], 0x0300: [0.8175, 0.7835], 0x0309: [0.8425, 0.8335], 0x0303: [0.7675, 0.7685], 0x0304: [0.7175, 0.7085], 0x0306: [0.7425, 0.7385], 0x030c: [0.7675, 0.7485], 0x0307: [0.7425, 0.7235], 0x0308: [0.7675, 0.7585], 0x030a: [0.7870, 0.7730], 0x031b: [0.5425, 0.5385], 0x0302: [0.7925, 0.7735] },
    O: { 0x0301: [1.0425, 1.0035], 0x0300: [1.0425, 1.0035], 0x0309: [1.0675, 1.0535], 0x0303: [1.0175, 0.9885], 0x0304: [0.9175, 0.9235], 0x0306: [0.9175, 0.8835], 0x030c: [0.9175, 0.8985], 0x0307: [0.8925, 0.8585], 0x0308: [0.9925, 0.9785], 0x030a: [0.9530, 0.9390], 0x031b: [0.6925, 0.6985], 0x0302: [0.9925, 0.9685] },
    u: { 0x0301: [0.8175, 0.7835], 0x0300: [0.8175, 0.7835], 0x0309: [0.8425, 0.8335], 0x0303: [0.7675, 0.7685], 0x0304: [0.7175, 0.7035], 0x0306: [0.7425, 0.7385], 0x030c: [0.7675, 0.7485], 0x0307: [0.8841, 0.8651], 0x0308: [0.7675, 0.7585], 0x030a: [0.8175, 0.8035], 0x031b: [0.5425, 0.5285], 0x0302: [0.7925, 0.7735] },
    U: { 0x0301: [1.0175, 0.9935], 0x0300: [1.0175, 0.9935], 0x0309: [1.0425, 1.0435], 0x0303: [0.9925, 0.9785], 0x0304: [0.9175, 0.9135], 0x0306: [0.9175, 0.8835], 0x030c: [0.9175, 0.8985], 0x0307: [0.8841, 0.8651], 0x0308: [0.9925, 0.9685], 0x030a: [0.9925, 0.9685], 0x031b: [0.6925, 0.6885], 0x0302: [1.0175, 0.9835] },
  },
  900: {
    a: { 0x0301: [0.7925, 0.7785], 0x0300: [0.7925, 0.7785], 0x0309: [0.8425, 0.8385], 0x0303: [0.7925, 0.7735], 0x0304: [0.7175, 0.7085], 0x0306: [0.7425, 0.7385], 0x030c: [0.7675, 0.7485], 0x0307: [0.7425, 0.7235], 0x0308: [0.7925, 0.7735], 0x030a: [0.8925, 0.8585], 0x031b: [0.7663, 0.7423], 0x0302: [0.7925, 0.7785] },
    A: { 0x0301: [1.0175, 0.9885], 0x0300: [1.0175, 0.9885], 0x0309: [1.0425, 1.0485], 0x0303: [0.9925, 0.9885], 0x0304: [0.9175, 0.9185], 0x0306: [0.8925, 0.8835], 0x030c: [0.9175, 0.8985], 0x0307: [0.8675, 0.8585], 0x0308: [0.9925, 0.9835], 0x030a: [1.0925, 1.0685], 0x031b: [0.9128, 0.8888], 0x0302: [0.9675, 0.9585] },
    o: { 0x0301: [0.7925, 0.7785], 0x0300: [0.7925, 0.7785], 0x0309: [0.8425, 0.8385], 0x0303: [0.7925, 0.7735], 0x0304: [0.7175, 0.7085], 0x0306: [0.7425, 0.7385], 0x030c: [0.7675, 0.7485], 0x0307: [0.7425, 0.7235], 0x0308: [0.7925, 0.7735], 0x030a: [0.7870, 0.7730], 0x031b: [0.5425, 0.5385], 0x0302: [0.7925, 0.7785] },
    O: { 0x0301: [1.0175, 0.9985], 0x0300: [1.0175, 0.9985], 0x0309: [1.0675, 1.0585], 0x0303: [1.0175, 0.9935], 0x0304: [0.9425, 0.9285], 0x0306: [0.9175, 0.8835], 0x030c: [0.9175, 0.8985], 0x0307: [0.8925, 0.8585], 0x0308: [1.0175, 0.9935], 0x030a: [0.9530, 0.9390], 0x031b: [0.6925, 0.6985], 0x0302: [0.9925, 0.9685] },
    u: { 0x0301: [0.7925, 0.7785], 0x0300: [0.7925, 0.7785], 0x0309: [0.8425, 0.8385], 0x0303: [0.7925, 0.7785], 0x0304: [0.7175, 0.7085], 0x0306: [0.7425, 0.7385], 0x030c: [0.7675, 0.7485], 0x0307: [0.8841, 0.8651], 0x0308: [0.7925, 0.7735], 0x030a: [0.8175, 0.8035], 0x031b: [0.5425, 0.5285], 0x0302: [0.7925, 0.7785] },
    U: { 0x0301: [1.0175, 0.9885], 0x0300: [1.0175, 0.9885], 0x0309: [1.0425, 1.0485], 0x0303: [0.9925, 0.9885], 0x0304: [0.9175, 0.9185], 0x0306: [0.9175, 0.8835], 0x030c: [0.9175, 0.8985], 0x0307: [0.8841, 0.8651], 0x0308: [0.9925, 0.9835], 0x030a: [0.9925, 0.9685], 0x031b: [0.6925, 0.6885], 0x0302: [1.0175, 0.9885] },
  },
};

/** yMax (font units, upm 2048) của ký tự đầu R = NFC(base + dấu). */
const NFD_LIB_YMAX_V61: Readonly<Record<string, number>> = {
  "A": 1409,
  "O": 1430,
  "U": 1409,
  "a": 1102,
  "o": 1102,
  "u": 1082,
  "À": 1776,
  "Á": 1776,
  "Â": 1790,
  "Ã": 1798,
  "Ä": 1714,
  "Å": 1787,
  "Ò": 1776,
  "Ó": 1776,
  "Ô": 1790,
  "Õ": 1798,
  "Ö": 1714,
  "Ù": 1776,
  "Ú": 1776,
  "Û": 1790,
  "Ü": 1714,
  "à": 1508,
  "á": 1508,
  "â": 1491,
  "ã": 1469,
  "ä": 1403,
  "å": 1651,
  "ò": 1508,
  "ó": 1508,
  "ô": 1491,
  "õ": 1469,
  "ö": 1403,
  "ù": 1508,
  "ú": 1508,
  "û": 1491,
  "ü": 1403,
  "Ā": 1692,
  "ā": 1363,
  "Ă": 1779,
  "ă": 1510,
  "Ō": 1692,
  "ō": 1363,
  "Ŏ": 1779,
  "ŏ": 1510,
  "Ũ": 1798,
  "ũ": 1469,
  "Ū": 1692,
  "ū": 1363,
  "Ŭ": 1779,
  "ŭ": 1510,
  "Ů": 1854,
  "ů": 1651,
  "Ơ": 1430,
  "ơ": 1102,
  "Ư": 1409,
  "ư": 1082,
  "Ǎ": 1790,
  "ǎ": 1491,
  "Ǒ": 1790,
  "ǒ": 1491,
  "Ǔ": 1790,
  "ǔ": 1491,
  "Ǘ": 1835,
  "ǘ": 1788,
  "Ǚ": 1835,
  "ǚ": 1771,
  "Ǜ": 1835,
  "ǜ": 1788,
  "Ǡ": 1835,
  "ǡ": 1643,
  "Ǻ": 1854,
  "ǻ": 1854,
  "Ȧ": 1777,
  "ȧ": 1484,
  "Ȯ": 1777,
  "ȯ": 1484,
  "Ȱ": 1835,
  "ȱ": 1643,
  "Ṍ": 1835,
  "ṍ": 1786,
  "Ṑ": 1835,
  "ṑ": 1783,
  "Ṓ": 1835,
  "ṓ": 1783,
  "Ả": 1835,
  "ả": 1526,
  "Ấ": 1835,
  "ấ": 1574,
  "Ầ": 1835,
  "ầ": 1574,
  "Ẩ": 1835,
  "ẩ": 1653,
  "Ẫ": 1835,
  "ẫ": 1775,
  "Ỏ": 1835,
  "ỏ": 1547,
  "Ố": 1835,
  "ố": 1574,
  "Ồ": 1835,
  "ồ": 1574,
  "Ổ": 1835,
  "ổ": 1653,
  "Ỗ": 1835,
  "ỗ": 1775,
  "Ủ": 1835,
  "ủ": 1547,
  // V62 (F4): họ i — yMax sinh bằng script từ LiberationSans-Regular.ttf
  // (fontTools glyf yMax; xem scratch/v62-i-tables.txt).
  "I": 1409,
  "i": 1484,
  "Ì": 1776,
  "Í": 1776,
  "Î": 1790,
  "Ï": 1714,
  "ì": 1508,
  "í": 1508,
  "î": 1491,
  "ï": 1403,
  "Ĩ": 1798,
  "ĩ": 1469,
  "Ī": 1692,
  "ī": 1363,
  "Ĭ": 1779,
  "ĭ": 1510,
  "İ": 1777,
  "Ǐ": 1790,
  "ǐ": 1491,
  "Ḯ": 1835,
  "ḯ": 1768,
  "Ỉ": 1835,
  "ỉ": 1547,
  // V75 (F4): yMax Liberation của ký tự chấm dưới — chỉ cho nhánh
  // hình+chấm dưới trong nfdLiberationAscFactor (sinh bằng script từ
  // LiberationSans-Regular.ttf qua fontTools, như bảng V61: ẹ/ọ 1102,
  // ụ 1082, Ẹ 1409, Ọ 1430, Ụ 1409).
  "ẹ": 1102,
  "ọ": 1102,
  "ụ": 1082,
  "Ẹ": 1409,
  "Ọ": 1430,
  "Ụ": 1409,
};
/** Anchor class 2 (lk26) của ký tự đầu R — chỉ các ký tự cần gắn dấu. */
const NFD_LIB_ANCHOR2_V61: Readonly<Record<string, number>> = {
  "A": 1540,
  "O": 1540,
  "U": 1540,
  "a": 1200,
  "o": 1200,
  "u": 1200,
  "À": 1540,
  "Á": 1540,
  "Â": 1540,
  "Ã": 1540,
  "Ä": 1540,
  "Å": 1540,
  "Ò": 1540,
  "Ó": 1540,
  "Ô": 1540,
  "Õ": 1540,
  "Ö": 1540,
  "Ù": 1540,
  "Ú": 1540,
  "Û": 1540,
  "Ü": 1540,
  "à": 1580,
  "á": 1200,
  "â": 1580,
  "ã": 1580,
  "ä": 1580,
  "å": 1580,
  "ò": 1540,
  "ó": 1540,
  "ô": 1540,
  "õ": 1540,
  "ö": 1540,
  "ù": 1540,
  "ú": 1540,
  "û": 1540,
  "ü": 1540,
  "Ā": 1540,
  "ā": 1200,
  "Ă": 1540,
  "ă": 1200,
  "Ō": 1540,
  "ō": 1540,
  "Ŏ": 1540,
  "ŏ": 1540,
  "Ũ": 1540,
  "ũ": 1200,
  "Ū": 1540,
  "ū": 1200,
  "Ŭ": 1540,
  "ŭ": 1200,
  "Ů": 1540,
  "ů": 1200,
  "Ơ": 1540,
  "ơ": 1540,
  "Ư": 1540,
  "ư": 1200,
  "Ǎ": 1540,
  "ǎ": 1200,
  "Ǒ": 1540,
  "ǒ": 1540,
  "Ǔ": 1540,
  "ǔ": 1200,
  "Ȧ": 1540,
  "ȧ": 1200,
  "Ȯ": 1540,
  "ȯ": 1540,
  "Ả": 1540,
  "ả": 1200,
  "Ỏ": 1880,
  "ỏ": 1540,
  "Ủ": 1540,
  "ủ": 1580,
  // V62 (F4): họ i — anchor class 2 (lk26) sinh bằng script từ font.
  "I": 1540,
  "i": 1580,
  "Ì": 1540,
  "Í": 1540,
  "Î": 1540,
  "Ï": 1540,
  "ì": 1540,
  "í": 1540,
  "î": 1540,
  "ï": 1540,
  "Ĩ": 1540,
  "ĩ": 1540,
  "Ī": 1540,
  "ī": 1540,
  "Ĭ": 1540,
  "ĭ": 1540,
  "İ": 1540,
  "Ǐ": 1540,
  "ǐ": 1580,
  "Ỉ": 1540,
  "ỉ": 1580,
  // V75 (F4): anchor class 2 (lk26) Liberation của ký tự chấm dưới —
  // chỉ cho nhánh hình+chấm dưới trong nfdLiberationAscFactor (sinh
  // bằng script từ LiberationSans-Regular.ttf, như bảng V61: thường
  // 1200, hoa 1540).
  "ẹ": 1200,
  "ọ": 1200,
  "ụ": 1200,
  "Ẹ": 1540,
  "Ọ": 1540,
  "Ụ": 1540,
};
/** Anchor sừng (lk29) của ký tự đầu R — chỉ các ký tự có anchor sừng. */
const NFD_LIB_ANCHOR_HORN_V61: Readonly<Record<string, number>> = {
  "A": 1300,
  "O": 1300,
  "U": 1300,
  "a": 800,
  "o": 800,
  "u": 1000,
  "Ò": 1300,
  "Ó": 1300,
  "Õ": 1300,
  "Ù": 1300,
  "Ú": 1300,
  "ò": 800,
  "ó": 800,
  "õ": 800,
  "ù": 1000,
  "ú": 1000,
  "Ũ": 1300,
  "ũ": 1000,
  "Ỏ": 1300,
  "ỏ": 800,
  "Ủ": 1300,
  "ủ": 1000,
  // V62 (F4): họ i — anchor sừng (lk29) sinh bằng script từ font; các ký
  // tự gộp sẵn họ i khác không có anchor sừng (yoff = 0 như luật cũ).
  "I": 1300,
  "i": 1000,
};

/** V61 (F4): cụm (base, m1, m2) có phải compose (BVP render khác Liberation)
 *  — tức mô hình Liberation KHÔNG được áp. Quy tắc đo thật trên matrix
 *  (khớp tập fallback thực nghiệm 680/680 @200; 8 hàng o-HORN @40 lệch do
 *  hinting nhưng stackFactor đã lo, hàm này không bao giờ chạy vào đó).
 *  V62: giữ nguyên quy tắc cho base i/I (không sửa) — khớp oracle fallback
 *  278/288 @200, 276/288 @40 (10 hàng lệch là BVP xếp chồng native
 *  ngã+thanh / I+chấm+macron/dia, libPred ≈ est cũ nên không xấu thêm quá
 *  1 hàng biên; xem f4-verdict.md §5):
 *  - m2 là shape (breve/caron/circ/dot/ring) → luôn fallback.
 *  - m2 ∈ {dia, macron}: compose nếu m1 ∈ {tone, macron, dia, circ}, hoặc
 *    breve chỉ trên a/A, vòng chỉ trên a/A/u/U, sừng chỉ trên o/O/u/U.
 *  - m2 là tone: compose nếu m1 là móc, hoặc ngã chỉ trên u/U, breve chỉ
 *    trên a/A, sừng chỉ trên o/O/u/U.
 *  - m2 là sừng: compose chỉ khi m1 là móc trên o/O/u/U. */
function nfdLiberationIsCompose(baseLetter: string, m1: number, m2: number): boolean {
  const isTone = (c: number): boolean => c === 0x0301 || c === 0x0300 || c === 0x0309 || c === 0x0303;
  const isShape = (c: number): boolean => c === 0x0306 || c === 0x030c || c === 0x0302 || c === 0x0307 || c === 0x030a;
  if (isShape(m2)) return false;
  if (m2 === 0x0308 || m2 === 0x0304) {
    if (isTone(m1) || m1 === 0x0304 || m1 === 0x0308 || m1 === 0x0302) return true;
    if (m1 === 0x0306 && (baseLetter === 'a' || baseLetter === 'A')) return true;
    if (m1 === 0x030a && (baseLetter === 'a' || baseLetter === 'A' || baseLetter === 'u' || baseLetter === 'U')) return true;
    if (m1 === 0x031b && (baseLetter === 'o' || baseLetter === 'O' || baseLetter === 'u' || baseLetter === 'U')) return true;
    return false;
  }
  if (isTone(m2)) {
    if (m1 === 0x0309) return true;
    if (m1 === 0x0303 && (baseLetter === 'u' || baseLetter === 'U')) return true;
    if (m1 === 0x0306 && (baseLetter === 'a' || baseLetter === 'A')) return true;
    if (m1 === 0x031b && (baseLetter === 'o' || baseLetter === 'O' || baseLetter === 'u' || baseLetter === 'U')) return true;
    return false;
  }
  if (m2 === 0x031b) {
    return m1 === 0x0309 && (baseLetter === 'o' || baseLetter === 'O' || baseLetter === 'u' || baseLetter === 'U');
  }
  return false;
}
/** Nội suy tuyến tính hiệu chỉnh K theo cỡ, kẹp ngoài [40, 200] (chưa đo
 *  ngoài khoảng; @400 đo thử cho thấy K lớn hơn nhiều nên không ngoại suy).
 *  V62: khi glyph thắng là ký tự gốc thì K theo chữ gốc (bảng
 *  NFD_LIB_CBASE_BY_BASE_V62); base không có trong bảng dùng chung V61. */
function nfdLibCorrV61(winMark: number | null, sizePx: number, baseLetter?: string, g0?: string): number {
  const t = sizePx <= 40 ? 0 : sizePx >= 200 ? 1 : (sizePx - 40) / 160;
  if (winMark === null) {
    // V63: K theo glyph gốc thắng (bảng NFD_LIB_K_G0_V63, sinh từ font);
    // G0 nào vắng mặt thì về cBase theo chữ gốc như cũ.
    const byG0 = g0 !== undefined ? NFD_LIB_K_G0_V63[g0] : undefined;
    const byBase = baseLetter !== undefined ? NFD_LIB_CBASE_BY_BASE_V62[baseLetter] : undefined;
    const cb = byG0 ?? byBase ?? NFD_LIB_CBASE_V61;
    return cb[0] + (cb[1] - cb[0]) * t;
  }
  const rec = NFD_LIB_MARK_V61[winMark];
  if (!rec) {
    const byBase = baseLetter !== undefined ? NFD_LIB_CBASE_BY_BASE_V62[baseLetter] : undefined;
    const cb = byBase ?? NFD_LIB_CBASE_V61;
    return cb[0] + (cb[1] - cb[0]) * t;
  }
  return rec.k40 + (rec.k200 - rec.k40) * t;
}
/** V61 (F4): mô hình Liberation cho cụm NFD fallback — base trơn + đúng 2 dấu
 *  trên, khi stackFactor không áp. Cơ chế đo thật (Chromium headless +
 *  HarfBuzz + fontTools trên LiberationSans-Regular.ttf, upm 2048):
 *  - Blink chuẩn hoá NFD→NFC trước khi shape: NFD(base+m1+m2) cho ascent
 *    giống hệt NFC(base+m1)+m2 trong 1px trên 936/936 hàng.
 *  - Sau chuẩn hoá, R = baseChar + dấu thừa (0–2 dấu). Đỉnh = max(yMax(G0),
 *    attach(G0,m1)+yMax(m1), yMax(m2)): dấu thứ hai ở offset mặc định 0
 *    (quy tắc 3-glyph — HarfBuzz không áp mkmk khi render 3 glyph; kiểm
 *    chứng 46/46 hàng trong miền + 8 chuỗi ngoài miền). Mô phỏng R-space
 *    khớp HarfBuzz top trong 1px @200 trên 936/936 hàng.
 *  - Hiệu chỉnh K = Chromium realAsc − HarfBuzz top: hằng số rất chặt theo
 *    từng glyph thắng (±0,01), nội suy tuyến tính theo cỡ giữa @40 và @200.
 *    K theo dấu thắng, K chung cBase khi glyph thắng là ký tự gốc.
 *  V62 (F4) — 3 thay đổi, xem f4-verdict.md §2 (đo tươi, held-out split-half):
 *  - Chọn glyph thắng theo đỉnh ĐÃ HIỆU CHỈNH (top + K), không phải top thô:
 *    dấu thắng có K lớn (vd. sắc 1,58) có thể vượt ký tự gốc dù top thô thấp
 *    hơn ~0,4px (vd. ǎ+sắc: top dấu 145,22 < top gốc 145,61 nhưng thật 146,8
 *    = top dấu + K sắc; sửa 4 hàng đứng biên @200, 0 hàng mới xấu).
 *  - K chung cBase tách theo chữ gốc (6 base cũ; i/I dùng chung — median
 *    riêng cho i/I không ổn định, split-half không cải thiện): border lib
 *    @200 24→8, @40 26→22 (full-fit), held-out bad 0/340 cả 4 lần.
 *  - Mở rộng tập base sang i/I (bảng yMax/anchor họ i sinh bằng script từ
 *    font; predicate compose giữ nguyên — khớp oracle fallback 278/288
 *    @200, 276/288 @40; các hàng BVP xếp chồng native (ngã+thanh,
 *    I+chấm+macron/dia) vẫn xấu như trước, không xấu thêm quá 1 hàng biên):
 *    i/I bad @200 174→44, @40 107→42 (đo tươi matrix-i); (i, CIRC, TILDE)
 *    180→177 @200 (thật 177,2).
 *  Trả factor sao cho round(factor·sizePx + 0,3) = round(topPx + corr)
 *  (0,3 là bias có sẵn của estimator), hoặc undefined nếu cụm không thuộc
 *  tập chạy (compose/stack, base ngoài 8 chữ, dấu ngoài 12 dấu trên). */
function nfdLiberationAscFactor(baseLetter: string, marks: number[], sizePx: number): number | undefined {
  if (marks.length !== 2) return undefined;
  // V75 (F4): cụm hình+chấm dưới KHÔNG gộp được (vd. e+breve+dot,
  // u+mũ+dot) — render fallback Liberation, đỉnh = đỉnh R-space của
  // G0 = NFC(base+chấm dưới) + dấu hình gắn trên G0 (cùng công thức
  // V61: max(yMax(G0), anchor(G0)+yMax(hình)) + K theo dấu thắng,
  // nội suy theo cỡ). Đo tươi probe-v74-task2 (24 hàng xấu V74):
  // e/o+breve+dot 144/29, E/O/U+breve+dot 177,2, u+mũ+dot 147/30,
  // u+breve+dot 144/29 — mô hình dự đoán đúng hệt cả 22 hàng (d ≤
  // 0,2), dùng đúng K dấu V61 có sẵn + yMax/anchor 6 glyph chấm dưới
  // trích từ font (không hệ số mới). Chỉ hình ∈ {breve, mũ, sừng}
  // (đã đo đủ 48 hàng task2: 24 xấu + 24 tốt giữ đúng); hình khác
  // (caron/chấm/vòng/…) → undefined, giữ luật cũ. Chỉ w400 (nhờ
  // guard weight === 400 ở nơi gọi, như mô hình V61). Cụm gộp được
  // thành 1 ký tự (NFC 1 ký tự, vd. ệ/ộ/Ợ) là plain nên không tới
  // đây; chars.length !== 2 → undefined cho chắc.
  const dotIdx = marks.indexOf(0x0323);
  if (dotIdx >= 0) {
    const shapeCp = marks[1 - dotIdx]!;
    if (shapeCp !== 0x0306 && shapeCp !== 0x0302 && shapeCp !== 0x031b) return undefined;
    if (baseLetter !== 'a' && baseLetter !== 'A' && baseLetter !== 'e' && baseLetter !== 'E' && baseLetter !== 'o' && baseLetter !== 'O' && baseLetter !== 'u' && baseLetter !== 'U') return undefined;
    const r = (baseLetter + String.fromCodePoint(0x0323, shapeCp)).normalize('NFC');
    const chars = [...r];
    if (chars.length !== 2) return undefined;
    const g0 = chars[0]!;
    const y0 = NFD_LIB_YMAX_V61[g0];
    if (y0 === undefined) return undefined;
    const rec = NFD_LIB_MARK_V61[shapeCp];
    if (!rec) return undefined;
    const anchor = shapeCp === 0x031b ? NFD_LIB_ANCHOR_HORN_V61[g0] : NFD_LIB_ANCHOR2_V61[g0];
    const yoff = anchor === undefined ? 0 : anchor - rec.anchorY;
    const best = Math.max(
      (y0 * sizePx) / 2048 + nfdLibCorrV61(null, sizePx, baseLetter, g0),
      ((yoff + rec.yMax) * sizePx) / 2048 + nfdLibCorrV61(shapeCp, sizePx),
    );
    return (best - 0.3) / sizePx;
  }
  if (baseLetter !== 'a' && baseLetter !== 'A' && baseLetter !== 'o' && baseLetter !== 'O' && baseLetter !== 'u' && baseLetter !== 'U' && baseLetter !== 'i' && baseLetter !== 'I') return undefined;
  const m1 = marks[0]!;
  const m2 = marks[1]!;
  const rec1 = NFD_LIB_MARK_V61[m1];
  const rec2 = NFD_LIB_MARK_V61[m2];
  if (!rec1 || !rec2) return undefined; // dấu ngoài 12 dấu trên (vd. dấu dưới) → giữ luật cũ
  if (nfdLiberationIsCompose(baseLetter, m1, m2)) return undefined;
  const r = (baseLetter + String.fromCodePoint(m1, m2)).normalize('NFC');
  const chars = [...r];
  const g0 = chars[0]!;
  const y0 = NFD_LIB_YMAX_V61[g0];
  if (y0 === undefined) return undefined;
  // V62: ứng viên thắng = đỉnh đã hiệu chỉnh (topPx + K ứng viên); lấy max.
  // V63: K của ứng viên ký tự gốc lấy theo glyph G0 (bảng NFD_LIB_K_G0_V63).
  let best = (y0 * sizePx) / 2048 + nfdLibCorrV61(null, sizePx, baseLetter, g0);
  if (chars.length >= 2) {
    const mc = chars[1]!.codePointAt(0) ?? 0;
    const rec = NFD_LIB_MARK_V61[mc];
    if (rec) {
      const anchor = mc === 0x031b ? NFD_LIB_ANCHOR_HORN_V61[g0] : NFD_LIB_ANCHOR2_V61[g0];
      const yoff = anchor === undefined ? 0 : anchor - rec.anchorY;
      const t = ((yoff + rec.yMax) * sizePx) / 2048 + nfdLibCorrV61(mc, sizePx);
      if (t > best) best = t;
    }
  }
  if (chars.length >= 3) {
    const mc = chars[2]!.codePointAt(0) ?? 0;
    const rec = NFD_LIB_MARK_V61[mc];
    if (rec) {
      const t = (rec.yMax * sizePx) / 2048 + nfdLibCorrV61(mc, sizePx);
      if (t > best) best = t;
    }
  }
  return (best - 0.3) / sizePx;
}
/** V63 (F4): mô hình BVP-native cho cụm i/I xếp chồng native — base
 *  trơn i/I + đúng 2 dấu trên, khi trình duyệt render cụm bằng Be
 *  Vietnam Pro (không fallback sang Liberation). Cơ chế (đo thật +
 *  đối chiếu font, xem f4-verdict.md §1):
 *  - Blink chuẩn hoá NFD→NFC: R = NFC(i/I+m1)+m2. Cụm render bằng BVP
 *    khi và chỉ khi face BVP chọn cho G0 (theo unicode-range trong
 *    src/index.css) cũng phủ được m2: face vietnamese (G0 ∈ {ĩ, Ĩ, ỉ, Ỉ})
 *    phủ cả 6 dấu GPOS (U+0300-0301, U+0303-0304, U+0308-0309); face
 *    latin/latin-ext (G0 còn lại) chỉ phủ U+0304/U+0308. M2 ngoài 6 dấu
 *    GPOS (breve/caron/dot/ring/horn/circ) không face nào phủ → Liberation.
 *  - R phải đúng 2 ký tự (base+m1 compose được); G0 phải có glyph BVP
 *    (tra bảng anchor — ĭ/ǐ/Ḯ/ḯ vắng mặt → Liberation).
 *  - Đỉnh = max(yMax(G0), anchor0(G0) + (yMax(m2) − anchorY(m2))) theo
 *    GPOS MarkBasePos của BVP (upm 1000) + K_BVP theo dấu thắng (bảng
 *    V63; K chung cBase khi glyph thắng là ký tự gốc — base i/I dùng
 *    chung V61 [1,2, 0,73] như mô hình Liberation).
 *  Trả factor cùng quy ước (best − 0,3)/sizePx, hoặc undefined nếu cụm
 *  không thuộc tập native (giữ luật cũ: Liberation/stack/fallback). */
/** V63 (F4): ký tự gốc G0 = NFC(base + dấu thứ nhất) khi cụm 2 dấu
 *  trên render BVP — tách từ nfdBvpNativeAscFactor để dùng chung cho
 *  ascent V63 và rộng cặp V66 (cùng điều kiện defined-ness: m2 ∈ 6 dấu
 *  GPOS; G0 1 ký tự có glyph BVP; face vietnamese {ĩ,ỉ} phủ cả 6 dấu,
 *  face còn lại chỉ {macron, dia}). Trả undefined khi cụm render
 *  Liberation. G0 = NFC(base+m1) — CHỈ dấu thứ nhất gộp với base.
 *  KHÔNG dùng NFC(base+m1+m2): NFC sắp xếp lại dấu theo canonical
 *  class (sừng 0x031b class 232 đứng sau các dấu class 230) nên với
 *  m1=sừng, NFC cả cụm gộp base với m2 thay vì m1 (vd. i+sừng+móc →
 *  ỉ+sừng), G0 lấy nhầm thành ỉ và mô hình áp sai (V63 lỗi lần 1:
 *  i+sừng+móc @200 est 225 thay vì 152 thật — xem f4-verdict.md §6). */
function nfdBvpNativeG0(baseLetter: string, marks: number[]): string | undefined {
  if (marks.length !== 2) return undefined;
  if (baseLetter !== 'i' && baseLetter !== 'I') return undefined;
  const m1 = marks[0]!;
  const m2 = marks[1]!;
  const rec2 = NFD_BVP_MARK_V63[m2];
  if (!rec2) return undefined; // dấu thứ hai ngoài 6 dấu GPOS → Liberation
  const g0s = (baseLetter + String.fromCodePoint(m1)).normalize('NFC');
  const g0chars = [...g0s];
  if (g0chars.length !== 1) return undefined; // base+m1 không compose → Liberation
  const g0 = g0chars[0]!;
  const anchor = NFD_BVP_ANCHOR_V63[g0];
  const y0 = NFD_BVP_YMAX_V63[g0];
  if (anchor === undefined || y0 === undefined) return undefined; // G0 không có glyph BVP → Liberation
  // Face của G0 phủ được m2 khi: m2 ∈ {macron, dia} (cả 3 face đều phủ
  // U+0304/U+0308), hoặc G0 thuộc face vietnamese (ĩ/Ĩ/ỉ/Ỉ — tức m1 là
  // móc/ngã) thì phủ cả 6 dấu GPOS.
  const vnFace = g0 === 'ĩ' || g0 === 'Ĩ' || g0 === 'ỉ' || g0 === 'Ỉ';
  if (!vnFace && m2 !== 0x0304 && m2 !== 0x0308) return undefined;
  return g0;
}
/** V66 (F4): rộng cặp 2 dấu trên base i/I — đo bằng fontTools trên
 *  Liberation Sans Regular (upm 2048): advance 'i'=455 (0,222),
 *  'I'=569 (0,278), dotlessi 'ı'=569, 'ỉ'='ǐ'=455, các glyph i có dấu
 *  còn lại đều 569; mọi dấu kết hợp advance 0; GSUB ccmp của
 *  Liberation KHÔNG có quy tắc nào cho i → cơ chế là Blink chuẩn hoá
 *  NFD→NFC rồi lấy advance của ký tự đầu NFC (khớp 0/144 với libW
 *  cặp base i — xem f4-verdict.md §1). BVP-native → rộng glyph G0
 *  (CHAR_WIDTH_TABLE triplet [w300, w400, w900], vd. 'ỉ'
 *  [0,256, 0,276, 0,32] khớp quỹ đạo đo 51,2/55,2/57/58,8/60,4/64
 *  trong 0,08px). Liberation → 0,222 khi NFC[0] ∈ {'i','ỉ','ǐ'}
 *  (nhảy bước ở w500/600 như iDotlessWidth vì Liberation Bold
 *  'i'/'ỉ'/'ǐ' cũng 569), còn lại 0,278. Base I: 0,278 mọi trường
 *  hợp. Validation: badW cặp 72 → 0 trên toàn bộ 576 hàng
 *  (validate-pairs-width-v66.py), split-half theo dấu sạch.
 *  Chỉ gọi khi marks là đúng 2 dấu trên (không dấu dưới). */
const NFD_PAIR_MARKS_V66 = new Set([0x0301, 0x0300, 0x0309, 0x0303, 0x0304, 0x0306, 0x030c, 0x0307, 0x0308, 0x030a, 0x031b, 0x0302]);
function nfdPairWidthII(baseLetter: string, marks: number[], weight: number): number | undefined {
  if (baseLetter !== 'i' && baseLetter !== 'I') return undefined;
  if (marks.length !== 2) return undefined;
  const m1 = marks[0]!;
  const m2 = marks[1]!;
  if (!NFD_PAIR_MARKS_V66.has(m1) || !NFD_PAIR_MARKS_V66.has(m2)) return undefined;
  const g0 = nfdBvpNativeG0(baseLetter, marks);
  if (g0 !== undefined) return charWidthFactorAt(g0, weight);
  const nfc0 = (baseLetter + String.fromCodePoint(m1, m2)).normalize('NFC')[0]!;
  if (baseLetter === 'i' && (nfc0 === 'i' || nfc0 === 'ỉ' || nfc0 === 'ǐ')) {
    return interpStepPair([0.222, 0.278], weight);
  }
  return 0.278;
}
function nfdBvpNativeAscFactor(baseLetter: string, marks: number[], sizePx: number): number | undefined {
  if (marks.length !== 2) return undefined;
  const m2 = marks[1]!;
  const rec2 = NFD_BVP_MARK_V63[m2];
  if (!rec2) return undefined; // dấu thứ hai ngoài 6 dấu GPOS → Liberation
  const g0 = nfdBvpNativeG0(baseLetter, marks);
  if (g0 === undefined) return undefined;
  const anchor = NFD_BVP_ANCHOR_V63[g0]!;
  const y0 = NFD_BVP_YMAX_V63[g0]!;
  const t = sizePx <= 40 ? 0 : sizePx >= 200 ? 1 : (sizePx - 40) / 160;
  const kBase = 1.2 + (0.73 - 1.2) * t;
  const kMark = rec2.k40 + (rec2.k200 - rec2.k40) * t;
  const best = Math.max((y0 * sizePx) / 1000 + kBase, ((anchor + (rec2.yMax - rec2.anchorY)) * sizePx) / 1000 + kMark);
  return (best - 0.3) / sizePx;
}
/** V64 (F4): hệ số ascent cho cụm NFD đơn i/I (bảng NFD_SINGLE_II_V64,
 *  sinh từ font) — nội suy tuyến tính [f40, f200] theo cỡ, kẹp ngoài
 *  [40, 200]. Trả undefined khi base/dấu không có trong bảng (vòng —
 *  giữ đường V54; dấu dưới — không phải dấu trên). */
function nfdSingleIIFactor(baseLetter: string, mark: number, sizePx: number): number | undefined {
  const rec = NFD_SINGLE_II_V64[baseLetter]?.[mark];
  if (!rec) return undefined;
  const t = sizePx <= 40 ? 0 : sizePx >= 200 ? 1 : (sizePx - 40) / 160;
  return rec[0] + (rec[1] - rec[0]) * t;
}
/** V65 (F4): hệ số ascent cho ký tự GỘP SẴN đơn i/I — cùng bảng
 *  NFD_SINGLE_II_V64, trừ İ (U+0130): NFC 'İ' render BVP latin-ext
 *  (đỉnh light Idotaccent ceil 193 @200 / 39 @40 — đo tươi
 *  probe-precomp-v65 + fontTools; est cũ 193/39 đã đúng nên giá trị
 *  này giữ nguyên), KHÔNG dùng giá trị Liberation của bảng NFD
 *  (cụm NFD I+chấm render Liberation 174 — xem ghi chú bảng V64).
 *  Validation: dự báo khớp thật đúng 0,00px trên 19/19 ký tự × 2 cỡ
 *  (probe-precomp-v65 tươi, baseline: 14 xấu @200 / 3 @40 → 0/0
 *  theo mô phỏng — xem f4-verdict.md §1). */
function nfdSingleIIFactorPrecomp(baseLetter: string, mark: number, sizePx: number): number | undefined {
  if (baseLetter === 'I' && mark === 0x0307) {
    const t = sizePx <= 40 ? 0 : sizePx >= 200 ? 1 : (sizePx - 40) / 160;
    return 0.9675 + (0.9635 - 0.9675) * t;
  }
  return nfdSingleIIFactor(baseLetter, mark, sizePx);
}
/** V66 (F4): hệ số ascent cho cụm NFD đơn a/A/o/O/u/U (bảng
 *  NFD_SINGLE_6_V66, sinh từ font). Nội suy theo cỡ bằng mô hình
 *  f(size) = a + b/size qua đúng 2 điểm đo (40, f40), (200, f200),
 *  kẹp f40 dưới 40px và f200 trên 200px — KHÔNG nội suy tuyến tính
 *  hệ số như V64 (xem dưới). Trả undefined khi base/dấu không có
 *  trong bảng.
 *  Vì sao không tuyến tính: giá trị f40 nhiễm hinting (+~1px ở 40px
 *  cho các ô thanh, vd. a+sắc thật 33 = 0,825× trong khi đỉnh hình
 *  học 0,791×); nội suy tuyến tính kéo phần nhiễm đó lên tới cỡ
 *  80–120px và ước vượt thật 1px trên 7 hàng screen replay (bad
 *  61→68, trong ngưỡng ≤70 nhưng là xấu đi). Mô hình a+b/size
 *  (đỉnh hình học + offset pixel hằng số — snap hinting suy theo
 *  1/size) qua đúng 2 điểm đo, giữ nguyên dự báo ở 40/200
 *  (0/72 xấu cả hai cỡ) và khớp screen tốt hơn: trên 536 hàng đơn
 *  a/A/o/O/u/U của screen replay, bad 7→1, exact 370→373,
 *  mean|d| 0,323→0,306 (baseline luật class: bad 2, exact 372,
 *  mean 0,310). */
function nfdSingle6Factor(baseLetter: string, mark: number, sizePx: number, weight: number): number | undefined {
  // V67: bảng theo weight (NFD_SINGLE_6_BY_WEIGHT_V67); weight ngoài 6
  // mức đã đo → undefined → luật class cũ (không đổi hành vi).
  // V67-guard: bảng theo weight chỉ đo ở @40/@200; dưới 40px (trừ
  // w400 đã đo màn hình ở V66) ngoại suy f40-clamp đội đỉnh thêm ~1px
  // so với luật class (đo màn hình: 169 hàng xấu đi vs 84 tốt lên
  // trong 253 hàng <40px ở w≠400) nên giữ luật cũ dưới 40px.
  if (weight !== 400 && sizePx < 40) return undefined;
  const table = NFD_SINGLE_6_BY_WEIGHT_V67[weight];
  if (!table) return undefined;
  const rec = table[baseLetter]?.[mark];
  if (!rec) return undefined;
  return nfdSingle6Interp(rec, sizePx);
}
/** Nội suy a+b/size qua (40, f40), (200, f200): a = (200·f200 −
 *  40·f40)/160, b = 40·(f40 − a). Ngoài [40, 200] kẹp về đầu mút. */
function nfdSingle6Interp(rec: readonly [number, number], sizePx: number): number {
  if (sizePx <= 40) return rec[0];
  if (sizePx >= 200) return rec[1];
  const a = (200 * rec[1] - 40 * rec[0]) / 160;
  const b = 40 * (rec[0] - a);
  return a + b / sizePx;
}
/** V66 (F4): hệ số ascent cho ký tự GỘP SẴN đơn a/A/o/O/u/U — cùng
 *  bảng NFD_SINGLE_6_V66, trừ 8 ô NFD≠NFC (đo tươi probe-singles-
 *  nfc-v66: chuỗi NFD render Liberation nhưng ký tự gộp sẵn render
 *  BVP, đỉnh = đỉnh glyph NFC BVP): ă [0,7675, 0,7585], Ă
 *  [0,9675, 0,9585], ơ [0,6425, 0,6435], Ơ [0,8675, 0,8535], ů
 *  [0,8675, 0,8585], ư [0,6425, 0,6335], Ů [1,0675, 1,0685], Ư
 *  [0,8425, 0,8435]. 64 ô còn lại NFD==NFC nên dùng chung bảng. */
const NFD_SINGLE_6_PRECOMP_V66: Readonly<Record<string, Readonly<Record<number, readonly [number, number]>>>> = {
  a: { 0x0306: [0.7675, 0.7585] },
  A: { 0x0306: [0.9675, 0.9585] },
  o: { 0x031b: [0.6425, 0.6435] },
  O: { 0x031b: [0.8675, 0.8535] },
  u: { 0x030a: [0.8675, 0.8585], 0x031b: [0.6425, 0.6335] },
  U: { 0x030a: [1.0675, 1.0685], 0x031b: [0.8425, 0.8435] },
};
/** V67 (F4): bảng precomp 8 ô NFD≠NFC theo weight — 400 trỏ lại bảng
 *  V66; các weight khác sinh từ font như bảng NFD (đỉnh glyph NFC BVP
 *  trên face BVP-{w}, xem ghi chú ở NFD_SINGLE_6_BY_WEIGHT_V67). */
const NFD_SINGLE_6_PRECOMP_BY_WEIGHT_V67: Readonly<Record<number, Readonly<Record<string, Readonly<Record<number, readonly [number, number]>>>>>> = {
  300: {
    a: { 0x0306: [0.7675, 0.7535] },
    A: { 0x0306: [0.9425, 0.9485] },
    o: { 0x031b: [0.6425, 0.6385] },
    O: { 0x031b: [0.8425, 0.8485] },
    u: { 0x030a: [0.8425, 0.8385], 0x031b: [0.6425, 0.6285] },
    U: { 0x030a: [1.0425, 1.0485], 0x031b: [0.8425, 0.8385] },
  },
  400: NFD_SINGLE_6_PRECOMP_V66,
  500: {
    a: { 0x0306: [0.7675, 0.7635] },
    A: { 0x0306: [0.9675, 0.9585] },
    o: { 0x031b: [0.6425, 0.6435] },
    O: { 0x031b: [0.8675, 0.8535] },
    u: { 0x030a: [0.8675, 0.8585], 0x031b: [0.6425, 0.6335] },
    U: { 0x030a: [1.0675, 1.0685], 0x031b: [0.8425, 0.8435] },
  },
  600: {
    a: { 0x0306: [0.7675, 0.7635] },
    A: { 0x0306: [0.9675, 0.9635] },
    o: { 0x031b: [0.6425, 0.6485] },
    O: { 0x031b: [0.8675, 0.8585] },
    u: { 0x030a: [0.8675, 0.8585], 0x031b: [0.6425, 0.6385] },
    U: { 0x030a: [1.0675, 1.0685], 0x031b: [0.8425, 0.8485] },
  },
  700: {
    a: { 0x0306: [0.7675, 0.7685] },
    A: { 0x0306: [0.9675, 0.9635] },
    o: { 0x031b: [0.6675, 0.6535] },
    O: { 0x031b: [0.8675, 0.8635] },
    u: { 0x030a: [0.8675, 0.8585], 0x031b: [0.6425, 0.6435] },
    U: { 0x030a: [1.0675, 1.0685], 0x031b: [0.8675, 0.8535] },
  },
  900: {
    a: { 0x0306: [0.7925, 0.7785] },
    A: { 0x0306: [0.9675, 0.9685] },
    o: { 0x031b: [0.6675, 0.6585] },
    O: { 0x031b: [0.8675, 0.8685] },
    u: { 0x030a: [0.8675, 0.8585], 0x031b: [0.6425, 0.6485] },
    U: { 0x030a: [1.0675, 1.0685], 0x031b: [0.8675, 0.8585] },
  },
};
function nfdSingle6FactorPrecomp(baseLetter: string, mark: number, sizePx: number, weight: number): number | undefined {
  // V67-guard: như nfdSingle6Factor (giữ luật cũ dưới 40px ở w≠400).
  if (weight !== 400 && sizePx < 40) return undefined;
  const overTable = NFD_SINGLE_6_PRECOMP_BY_WEIGHT_V67[weight];
  const over = overTable?.[baseLetter]?.[mark];
  if (over) return nfdSingle6Interp(over, sizePx);
  return nfdSingle6Factor(baseLetter, mark, sizePx, weight);
}
/** V69 (F4): hệ số ascent cho cụm NFD ĐƠN dấu dưới (base trơn + đúng 1
 *  dấu chấm dưới U+0323 / cedilla U+0327 / ogonek U+0328) và ký tự gộp
 *  sẵn tương ứng — đo tươi (probe-v69-cedilla-all: dot/ced/ogo ×
 *  a–z/A–Z × 6 weight × 2 cỡ, preload đúng weight; probe-v69-cedilla-
 *  supp: Đ/đ/ł/þ + precomp dot-below U+1E00):
 *  - Cụm đơn dấu dưới KHÔNG compose trong BVP nên render TOÀN CỤM bằng
 *    Liberation Sans: realAsc == libAsc trên 2019/2208 hàng chính +
 *    257/432 hàng bổ sung; 0 hàng không khớp cả Liberation lẫn BVP.
 *  - Ngoại lệ BVP (compose được, giữ luật cũ — real == est BVP):
 *    chấm dưới trên nguyên âm a/e/i/o/u/y/A/E/I/O/U/Y/Đ/đ (ạ/ẹ/ị/ọ/ụ/
 *    ỵ/Ạ/Ẹ/Ị/Ọ/Ụ/Ỵ/Đ̣/đ̣) và cedilla trên c/C (ç/Ç).
 *  - Hệ số = yMax Liberation của base (cùng bộ số floor V68 — hoa
 *    phẳng 0,69, hoa tròn C/G/O/Q/S 0,70, ascender+i/j 0,725, t 0,65,
 *    thấp-540 0,54, thấp-530 0,53; Đ hoa phẳng 0,69; đ/ł/þ ascender
 *    0,725): áp cho 1704/1704 hàng không-miễn (chính) + 120/120 hàng
 *    không-miễn (bổ sung) đều 0 xấu, max|d| = 1 (chỉ @40 nhóm
 *    ascender: 0,725×40+0,3 = 29,3 → 29 vs thật 30).
 *  - Riêng 'g' + cedilla: bước [0,77, 0,785] (compose thành 'ģ',
 *    comma-above — như ngoại lệ floor V68; thật 154 @200 w≤500 /
 *    157 w≥600, 32/33 @40).
 *  - Hệ số phẳng mọi weight (real @200/@40 phẳng) nên KHÔNG cần guard
 *    cỡ < 40px như bảng V67 (không ngoại suy [f40, f200]).
 *  - Chỉ áp cho base đã đo (A–Z/a–z/Đ/đ/ł/þ); base khác → undefined
 *    → luật class cũ (không đoán). */
function nfdSingleBelowFactor(baseLetter: string, mark: number, weight: number): number | undefined {
  if (mark !== 0x0323 && mark !== 0x0327 && mark !== 0x0328) return undefined;
  if (mark === 0x0323 && 'aeiouyAEIOUYĐđ'.includes(baseLetter)) return undefined;
  if (mark === 0x0327 && (baseLetter === 'c' || baseLetter === 'C')) return undefined;
  if (baseLetter === 'g' && mark === 0x0327) return interpStepPair([0.77, 0.785], weight);
  if (baseLetter === 'Đ') return 0.69;
  if (baseLetter === 'đ' || baseLetter === 'ł' || baseLetter === 'þ') return 0.725;
  if (baseLetter >= 'A' && baseLetter <= 'Z') return 'CGOQS'.includes(baseLetter) ? 0.70 : 0.69;
  if ('bdfhkl'.includes(baseLetter) || baseLetter === 'i' || baseLetter === 'j') return 0.725;
  if (baseLetter === 't') return 0.65;
  if ('uvwxyz'.includes(baseLetter)) return 0.53;
  if (baseLetter >= 'a' && baseLetter <= 'z') return 0.54;
  return undefined;
}
/** V70 (F4): hệ số DESCENT cho cụm đơn dấu dưới render Liberation
 *  (đo tươi probe-v70-cedilla-all/supp, preload đúng weight, 6 weight
 *  × 40/200 + held-out cỡ giữa 60–160 — xem f4-verdict.md V70 §1).
 *  Cơ chế như ascent V69: cụm KHÔNG compose trong BVP → toàn cụm
 *  render Liberation, descent = độ sâu dấu dưới của Liberation theo
 *  nhóm chữ gốc × dấu (không phải triplet BVP cũ — chấm dưới BVP
 *  ceil 0,227× cho 46 trong khi Liberation chỉ 30; cedilla BVP 52
 *  trong khi Liberation 41–45; ogonek BVP 34 trong khi Liberation
 *  41–42). Trả undefined cho tổ hợp compose BVP (giữ luật cũ) và
 *  base chưa đo.
 *  - Chấm dưới: thường [0,15, 0,18]; ascender b/d/h/k/l [0,155,
 *    0,185]; Q [0,19, 0,195] (đuôi Q thò xuống); descender g/j/p/q/
 *    y/þ [0,35, 0,38] (dấu nằm dưới descender).
 *  - Cedilla: {a,i,o,u,A,I,O,U} [0,2273, 0,205]; {d,D} [0,225, 0,225];
 *    g [0,21, 0,215]; descender {j,p,q,y,þ} [0,22, 0,21]; {k,l,n,r,
 *    G,K,L,N,R} [0,215, 0,225]; nhóm 44 {b,f,m,v,w,x,z,B,F,J,M,V,W,
 *    X,Y,Z,Đ,đ,ł} [0,22, 0,205]; còn lại {e,h,s,t,E,H,S,T} [0,215,
 *    0,21]. Cặp bước [w≤500, w≥600] như interpStepPair (nhảy bước,
 *    nội suy tuyến tính sai — vd. nhóm 45,46 w500 = 45,46 nhưng w600
 *    = 41).
 *  - Ogonek: descender g/j/p/q/y/þ 0,40 phẳng; e bước [0,21, 0,20];
 *    nguyên âm {a,i,o,u,E,I,O,U} 0,21; còn lại (kể cả A) 0,205.
 *  Làm tròn ở nơi dùng: Math.round(f × size) — validate 2910 hàng
 *  (all/supp/mid): 0 xấu, mean|d| = 0,197 (ceil cho 152 xấu, floor
 *  +0,3 cho 2 xấu ở cỡ giữa g/þ+dot w700). */
function nfdSingleBelowDescFactor(baseLetter: string, mark: number, weight: number): number | undefined {
  if (mark !== 0x0323 && mark !== 0x0327 && mark !== 0x0328) return undefined;
  if (!'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzĐđłþ'.includes(baseLetter)) return undefined;
  if (mark === 0x0323 && 'aeiouyAEIOUYĐđ'.includes(baseLetter)) return undefined;
  if (mark === 0x0327 && (baseLetter === 'c' || baseLetter === 'C')) return undefined;
  if (mark === 0x0323) {
    if ('gjpqyþ'.includes(baseLetter)) return interpStepPair([0.35, 0.38], weight);
    if (baseLetter === 'Q') return interpStepPair([0.19, 0.195], weight);
    if ('bdhkl'.includes(baseLetter)) return interpStepPair([0.155, 0.185], weight);
    return interpStepPair([0.15, 0.18], weight);
  }
  if (mark === 0x0327) {
    if ('aiouAIOU'.includes(baseLetter)) return interpStepPair([0.2273, 0.205], weight);
    if (baseLetter === 'd' || baseLetter === 'D') return 0.225;
    if (baseLetter === 'g') return interpStepPair([0.21, 0.215], weight);
    if ('jpqyþ'.includes(baseLetter)) return interpStepPair([0.22, 0.21], weight);
    if ('klnrGKNLR'.includes(baseLetter)) return interpStepPair([0.215, 0.225], weight);
    if ('bfjmvwxyzBFMJQVWXYZĐđł'.includes(baseLetter)) return interpStepPair([0.22, 0.205], weight);
    return interpStepPair([0.215, 0.21], weight);
  }
  // Ogonek (0x0328): mọi base đều Liberation (kể cả nguyên âm — NFD
  // a+ogo thật == lib, khác NFC ą render BVP).
  if ('gjpqyþ'.includes(baseLetter)) return 0.40;
  if (baseLetter === 'e') return interpStepPair([0.21, 0.20], weight);
  if ('aiouEIOU'.includes(baseLetter)) return 0.21;
  return 0.205;
}
/** V71 (F4): nội suy tuyến tính từng đoạn trên 6 mốc weight
 *  [300, 400, 500, 600, 700, 900] — cho bảng descent cụm 2 dấu chấm
 *  trên nguyên âm (BVP variable font: hệ số đổi mượt theo weight, vd.
 *  dot+dot trên 'a' 0,448→0,534; KHÔNG dùng interpStepPair ở đây vì
 *  bước nhảy sẽ sai giữa các mốc). */
function interpWeight6(vals: readonly [number, number, number, number, number, number], weight: number): number {
  const knots = [300, 400, 500, 600, 700, 900];
  if (weight <= 300) return vals[0]!;
  if (weight >= 900) return vals[5]!;
  for (let i = 0; i < 5; i++) {
    if (weight <= knots[i + 1]!) return vals[i]! + ((vals[i + 1]! - vals[i]!) * (weight - knots[i]!)) / (knots[i + 1]! - knots[i]!);
  }
  return vals[5]!;
}
/** V72 (F4): hệ số descent RIÊNG theo chữ có descender (đo tươi
 *  plain-mid + desc2/fbfloor @40–200 × 6 weight, probe-v72-mid):
 *  g giữ [0,21, 0,21, 0,215] (thật 42/43 @200); p/q/y/þ phẳng 0,195
 *  (thật 39 @200 mọi weight, 8 @40); j nội suy 6 mốc [0,20, 0,19,
 *  0,195, 0,20, 0,205, 0,215] (thật @200: 40/38/39/40/41/43). Trước
 *  đây mọi chữ dùng chung [0,21, 0,21, 0,215] nên p/q/y/þ sai +3px,
 *  j sai ±2px @200. Trả undefined nếu không phải chữ descender. */
function descenderFactorFor(ch: string, weight: number): number | undefined {
  if (ch === 'g') return interpWidthTriplet([0.21, 0.21, 0.215], weight);
  if (ch === 'j') return interpWeight6([0.20, 0.19, 0.195, 0.20, 0.205, 0.215], weight);
  if ('pqyþ'.includes(ch)) return 0.195;
  return undefined;
}
/** V71 (F4): hệ số DESCENT cho CẶP dấu dưới (m1, m2) xếp chồng theo
 *  chữ gốc (đo tươi probe-v71-desc2/desc2-supp/desc2-mid + fbfloor/
 *  fbfloor2/midw, preload đúng weight, 6 weight × 40/200 + held-out
 *  cỡ giữa 60–160; validator offline scratch/validate-double-desc-
 *  v71.mjs: 0 xấu trên mọi hàng cụm 2 dấu trừ plain controls).
 *  Cơ chế: cụm 2 dấu dưới KHÔNG compose trong BVP → render Liberation;
 *  dấu thứ hai xếp chồng dưới dấu thứ nhất (GPOS Liberation: chỉ
 *  dotbelowcomb có mkmk L36, cedilla/ogonek không có — dấu thứ hai đi
 *  fallback positioning; xem f4-verdict.md V71 §1). Thứ tự cặp CÓ
 *  quan trọng với ced+ogo ≠ ogo+ced, KHÔNG quan trọng với cặp có dot
 *  (dot+ced ≡ ced+dot, dot+ogo ≡ ogo+dot — đo đủ 6 weight). Trả
 *  undefined cho cặp chưa đo (giữ luật cũ).
 *  - dot+dot: nguyên âm/Đ/đ bảng 6-weight mượt [0,448, 0,48, 0,49,
 *    0,50, 0,514, 0,534]; c/f/x/C/F/G/J/P/X/ł [0,15, 0,18]; Q [0,19,
 *    0,195]; g/j/p/q/þ [0,3502, 0,3802]; còn lại [0,30135, 0,33135].
 *  - dot+ced: c/d/e/g/k/l/n/r/s/t + hoa [0,3502, 0,3802]; h/H
 *    [0,30135, 0,3802]; j/p/q/y/þ [0,22, 0,21]; còn lại [0,22, 0,205].
 *  - dot+ogo: a/e/i/o/u/A/I/O/U [0,3502, 0,3802]; b/l/r/s/t/v/B/D/S/
 *    T/V/Y [0,3565, 0,3906] (0,3906 thay vì 0,39065 đo được: knife-
 *    edge — round(0,39065×160)=63 vs thật 61,91, held-out cỡ giữa
 *    60–160 phân xử); g/j/p/q/y/þ 0,40045 phẳng; E [0,21, 0,3802];
 *    còn lại 0,2051 phẳng.
 *  - ced+ced: a/i/o/u/A/I/O/U [0,2273, 0,205]; d/D 0,225 phẳng; g
 *    [0,22, 0,215]; k/l/n/r/G/K/L/N/R [0,22, 0,225]; c/e/h/j/p/q/s/
 *    t/y/C/E/H/S/T/þ [0,22, 0,21]; còn lại [0,22, 0,205].
 *  - ced+ogo: c/e/g/l/r/s/t + hoa [0,40045] phẳng; d 0,225 phẳng; h/H
 *    [0,215, 0,21]; k/n/K/N/R [0,215, 0,225]; a/i/o/u/A/I/O/U
 *    [0,2273, 0,21]; còn lại [0,22, 0,21].
 *  - ogo+ced: g/j/p/q/y/þ 0,40045 phẳng; e/A [0,22, 0,205]; a/i/o/u/
 *    E/I/O/U [0,22, 0,21]; còn lại [0,22, 0,2051].
 *  - ogo+ogo: a/e/g/i/j/o/p/q/u/y/A/E/I/O/U/þ 0,40045 phẳng; còn lại
 *    0,21 phẳng.
 *  Làm tròn ở nơi dùng: Math.round(f × size) như V70. */
function nfdDoubleBelowPairFactor(baseLetter: string, m1: number, m2: number, weight: number): number | undefined {
  const DOT = 0x0323, CED = 0x0327, OGO = 0x0328;
  if (m1 === DOT && m2 === DOT) {
    if ('aeiouyAEIOUYĐđ'.includes(baseLetter)) return interpWeight6([0.448, 0.48, 0.49, 0.50, 0.514, 0.534], weight);
    if ('cfxCFGJPXł'.includes(baseLetter)) return interpStepPair([0.15, 0.18], weight);
    if (baseLetter === 'Q') return interpStepPair([0.19, 0.195], weight);
    if ('gjpqþ'.includes(baseLetter)) return interpStepPair([0.3502, 0.3802], weight);
    return interpStepPair([0.30135, 0.33135], weight);
  }
  if ((m1 === DOT && m2 === CED) || (m1 === CED && m2 === DOT)) {
    if ('cdegklnrstCDEGKLNRST'.includes(baseLetter)) return interpStepPair([0.3502, 0.3802], weight);
    if (baseLetter === 'h' || baseLetter === 'H') return interpStepPair([0.30135, 0.3802], weight);
    if ('jpqyþ'.includes(baseLetter)) return interpStepPair([0.22, 0.21], weight);
    return interpStepPair([0.22, 0.205], weight);
  }
  if ((m1 === DOT && m2 === OGO) || (m1 === OGO && m2 === DOT)) {
    if ('aeiouAIOU'.includes(baseLetter)) return interpStepPair([0.3502, 0.3802], weight);
    if ('blrstvBDSTVY'.includes(baseLetter)) return interpStepPair([0.3565, 0.3906], weight);
    if ('gjpqyþ'.includes(baseLetter)) return 0.40045;
    if (baseLetter === 'E') return interpStepPair([0.21, 0.3802], weight);
    return 0.2051;
  }
  if (m1 === CED && m2 === CED) {
    if ('aiouAIOU'.includes(baseLetter)) return interpStepPair([0.2273, 0.205], weight);
    if (baseLetter === 'd' || baseLetter === 'D') return 0.225;
    if (baseLetter === 'g') return interpStepPair([0.22, 0.215], weight);
    if ('klnrGKLNR'.includes(baseLetter)) return interpStepPair([0.22, 0.225], weight);
    if ('cehjpqstyCEHSTþ'.includes(baseLetter)) return interpStepPair([0.22, 0.21], weight);
    return interpStepPair([0.22, 0.205], weight);
  }
  if (m1 === CED && m2 === OGO) {
    if ('ceglrstCDEGLST'.includes(baseLetter)) return 0.40045;
    if (baseLetter === 'd') return 0.225;
    if (baseLetter === 'h' || baseLetter === 'H') return interpStepPair([0.215, 0.21], weight);
    if ('knKNR'.includes(baseLetter)) return interpStepPair([0.215, 0.225], weight);
    if ('aiouAIOU'.includes(baseLetter)) return interpStepPair([0.2273, 0.21], weight);
    return interpStepPair([0.22, 0.21], weight);
  }
  if (m1 === OGO && m2 === CED) {
    if ('gjpqyþ'.includes(baseLetter)) return 0.40045;
    if (baseLetter === 'e' || baseLetter === 'A') return interpStepPair([0.22, 0.205], weight);
    if ('aiouEIOU'.includes(baseLetter)) return interpStepPair([0.22, 0.21], weight);
    return interpStepPair([0.22, 0.2051], weight);
  }
  if (m1 === OGO && m2 === OGO) {
    if ('aegijopquyAEIOUþ'.includes(baseLetter)) return 0.40045;
    return 0.21;
  }
  return undefined;
}
/** V71 (F4): hệ số DESCENT cho cụm 2+ dấu dưới (full mark list =
 *  dấu trong base gộp sẵn + dấu thừa, theo thứ tự chuỗi). Quy tắc
 *  "2 dấu cuối": descent = F(chữ gốc NFD, 2 dấu dưới CUỐI của full
 *  list) — kiểm chứng trên mọi hàng pre/preco/latext (vd. ạ+ced =
 *  a+dot+ced 70,04; ç+dot = c+dot+ced 70,04; ą+dot = a+dot+ogo 70,04).
 *  Ngoại lệ đo tươi (xem f4-verdict.md V71 §1, V72 §3):
 *  - Toàn dấu chấm: nguyên âm/Đ/đ 2 dấu → bảng mượt SMOOTH2, 3 dấu
 *    → bảng mượt SMOOTH3 [0,681, 0,73, 0,745, 0,76, 0,778, 0,808],
 *    ≥4 dấu → SMOOTH3 + (n−3)×STEP [0,233, 0,25, 0,255, 0,26, 0,264,
 *    0,274] (tuyến tính theo số chấm, đo tươi probe-v72-task3 /
 *    task3pre: 4 chấm @200 = 182,8–216,4; 5 chấm = 229,4–271,2);
 *    base khác → F(dot,dot) theo nhóm (b+dot+dot+dot = 60,27 —
 *    Liberation chỉ xếp 2 tầng).
 *  - Tập phân biệt {dot,ced,ogo} (≥3 dấu, mọi thứ tự/số lượng) →
 *    cặp (ced,ogo) theo THỨ TỰ XUẤT HIỆN (dot bị bỏ qua); base
 *    aiouAIOU → F(ogo,ced) bất kể thứ tự; base blrstv + ogo trước
 *    ced → F(dot,ogo) = [0,3565, 0,3906] (đo tươi probe-v72-task3:
 *    29 base × 2 thứ tự @40/200; thay nhánh CEO V71 chỉ 3 dấu).
 *  - 3 dấu [dot,ogo,X] trên base blrstv (b/l/r/s/t/v/B/D/S/T/V/Y) →
 *    F(dot,ogo) = [0,3565, 0,3906] (71,3/78,13; đo Y + b/D/t/l/s/v,
 *    cả [dot,ogo,ogo] và [dot,ogo,ced]; các nhóm khác giữ last-two:
 *    a=80,09, E=80,09/44→42, middle=42/44→41,02).
 *  - V73 (F4): cụm ≥3 dấu CÓ LẶP (ced/ogo lặp) → quy tắc cặp hiệu
 *    dụng theo N = dấu không-dot (xem nhánh V73 trong thân hàm);
 *    đặt trước nhánh distinct-3 V72, chỉ giữ V72 khi ced==1 &&
 *    ogo==1 (đo tươi probe-v73-task2/task2supp, badDesc 3.615 → 0).
 *  Trả undefined nếu <2 dấu, có dấu không phải dot/ced/ogo, hoặc
 *  base chưa đo — giữ luật cũ. */
function nfdDoubleBelowDescFactor(baseLetter: string, marks: number[], weight: number): number | undefined {
  if (marks.length < 2) return undefined;
  const DOT = 0x0323, CED = 0x0327, OGO = 0x0328;
  for (const m of marks) if (m !== DOT && m !== CED && m !== OGO) return undefined;
  if (!'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzĐđłþ'.includes(baseLetter)) return undefined;
  if (marks.every((m) => m === DOT)) {
    if ('aeiouyAEIOUYĐđ'.includes(baseLetter)) {
      if (marks.length === 2) return interpWeight6([0.448, 0.48, 0.49, 0.50, 0.514, 0.534], weight);
      const smooth3 = interpWeight6([0.681, 0.73, 0.745, 0.76, 0.778, 0.808], weight);
      if (marks.length === 3) return smooth3;
      return smooth3 + (marks.length - 3) * interpWeight6([0.233, 0.25, 0.255, 0.26, 0.264, 0.274], weight);
    }
    return nfdDoubleBelowPairFactor(baseLetter, DOT, DOT, weight);
  }
  // V73 (F4): cụm ≥3 dấu dưới CÓ LẶP (đo tươi probe-v73-task2 /
  // task2supp: 21 bộ ba lặp + 13 combo 4 dấu, 35 base, @40/200 × 6
  // weight = 14.280 hàng; prototype offline badDesc 3.615 → 0,
  // good→bad = 0; exactLoss 291 hàng exact→d=1, vẫn trong dung sai).
  // Đặt TRƯỚC nhánh distinct-3 V72: với cụm lặp, quy tắc này thắng
  // (vd. [ced,ced,ogo,dot] trên base thường → F(ced,ced), không phải
  // F(ced,ogo) của V72); chỉ giữ V72 khi ced==1 && ogo==1.
  // N = các dấu khác dot theo thứ tự. |N|==1 → (N[0], DOT). |N|>=2:
  // base aiouAIOU: đủ 3 loại dấu → (OGO,CED), trừ N bắt đầu (OGO,OGO)
  // → (OGO,OGO); <3 loại → 2 dấu không-dot đầu tiên. Base ngoài
  // aiou: N[0]==CED → (N[0],N[1]); N[0]==OGO và ogo==1 → (OGO,N[1]);
  // N[0]==OGO và ogo>=2 → N[1]==OGO và base ∈ tập tall → (OGO,OGO);
  // base blrstv → dot?(DOT,OGO):ced?(OGO,CED):(OGO,OGO); base khác
  // → ced?(OGO,CED):(OGO,OGO).
  {
    const distinct = new Set(marks);
    const cedCount = marks.filter((m) => m === CED).length;
    const ogoCount = marks.filter((m) => m === OGO).length;
    if (marks.length >= 3 && distinct.size < marks.length
      && !(distinct.size === 3 && cedCount === 1 && ogoCount === 1)) {
      const N = marks.filter((m) => m !== DOT);
      if (N.length === 1) return nfdDoubleBelowPairFactor(baseLetter, N[0]!, DOT, weight);
      if (N.length >= 2) {
        const n1 = N[0]!;
        const dotCount = marks.filter((m) => m === DOT).length;
        let p: [number, number] | undefined;
        if ('aiouAIOU'.includes(baseLetter)) {
          if (distinct.size === 3) p = (n1 === OGO && N[1] === OGO) ? [OGO, OGO] : [OGO, CED];
          else p = [N[0]!, N[1]!];
        } else if (n1 === CED) {
          p = [n1, N[1]!];
        } else if (ogoCount === 1) {
          p = [OGO, N[1]!];
        } else if (N[1] === OGO && 'aegijopquyAEIOUþ'.includes(baseLetter)) {
          p = [OGO, OGO];
        } else if ('blrstvBDSTVY'.includes(baseLetter)) {
          if (dotCount > 0) p = [DOT, OGO];
          else if (cedCount > 0) p = [OGO, CED];
          else p = [OGO, OGO];
        } else if (cedCount > 0) {
          p = [OGO, CED];
        } else {
          p = [OGO, OGO];
        }
        if (p) return nfdDoubleBelowPairFactor(baseLetter, p[0], p[1], weight);
      }
    }
  }
  // V72 (F4): tập phân biệt {dot,ced,ogo} (≥3 dấu, mọi thứ tự/số
  // lượng — đo tươi probe-v72-task3, 29 base × 2 thứ tự @40/200):
  // cặp hiệu dụng = (ced,ogo) theo THỨ TỰ XUẤT HIỆN (dot bị bỏ qua);
  // base aiouAIOU → F(ogo,ced) bất kể thứ tự; base blrstv + ogo
  // trước ced → F(dot,ogo); còn lại → F(ced,ogo) / F(ogo,ced) theo
  // thứ tự. Thay nhánh CEO V71 (chỉ 3 dấu, chỉ aiouAIOU).
  {
    const distinct = new Set(marks);
    if (marks.length >= 3 && distinct.size === 3 && distinct.has(DOT) && distinct.has(CED) && distinct.has(OGO)) {
      if ('aiouAIOU'.includes(baseLetter)) return nfdDoubleBelowPairFactor(baseLetter, OGO, CED, weight);
      const cedIdx = marks.indexOf(CED);
      const ogoIdx = marks.indexOf(OGO);
      if (ogoIdx < cedIdx && 'blrstvBDSTVY'.includes(baseLetter)) return interpStepPair([0.3565, 0.3906], weight);
      return nfdDoubleBelowPairFactor(baseLetter, cedIdx < ogoIdx ? CED : OGO, cedIdx < ogoIdx ? OGO : CED, weight);
    }
  }
  if (marks.length === 3 && marks[0] === DOT && marks[1] === OGO && 'blrstvBDSTVY'.includes(baseLetter)) {
    return interpStepPair([0.3565, 0.3906], weight);
  }
  const m1 = marks[marks.length - 2]!;
  const m2 = marks[marks.length - 1]!;
  return nfdDoubleBelowPairFactor(baseLetter, m1, m2, weight);
}
/** V69 (F4): hệ số ascent cho ký tự GỘP SẴN dấu dưới render Liberation
 *  (đo tươi như trên, 12/12 hàng real==lib mỗi ký tự). Chỉ các ký tự
 *  đã đo và đang sai (>1px): 'ņ'/'ǫ'/'ȩ'/'ṃ'/'ṇ'/'ṛ'/'ṣ' ascent đã
 *  đúng sẵn (0,54×) nên KHÔNG có ở đây (rộng của chúng vẫn sửa qua
 *  CHAR_WIDTH_STEP_V53); ký tự gộp sẵn dấu dưới khác (ç/Ç/ą/ę/į/ş/ţ/
 *  Ų…) render BVP nên giữ luật cũ. Giá trị số = bước/phẳng như
 *  nfdSingleBelowFactor theo chữ gốc (ģ bước [0,77, 0,785]). */
const SINGLE_BELOW_PRECOMP_ASC_V69: Readonly<Record<string, number | readonly [number, number]>> = {
  'ģ': [0.77, 0.785], 'Ģ': 0.70,
  'ķ': 0.725, 'Ķ': 0.69, 'ļ': 0.725, 'Ļ': 0.69, 'Ņ': 0.69,
  'Ǫ': 0.70, 'Ȩ': 0.69, 'Ḑ': 0.69, 'ḑ': 0.725, 'ų': 0.53,
  'Ḅ': 0.69, 'ḅ': 0.725, 'Ḍ': 0.69, 'ḍ': 0.725,
  'Ḥ': 0.69, 'ḥ': 0.725, 'Ḳ': 0.69, 'ḳ': 0.725,
  'Ḷ': 0.69, 'ḷ': 0.725, 'Ṃ': 0.69, 'Ṇ': 0.69, 'Ṛ': 0.69,
  'Ṣ': 0.70, 'Ṭ': 0.69, 'ṭ': 0.65, 'Ẉ': 0.69, 'ẉ': 0.53, 'Ẓ': 0.69, 'ẓ': 0.53,
  // V72 (F4): + 'ụ' 0,53 (đo tươi desc2: thật 106 @200, ước cũ 0,54
  // → 108; như 'ų' 0,53).
  'ụ': 0.53,
};
/** V69 (F4): rộng Liberation cho base KHÔNG có trong
 *  NFD_FALLBACK_WIDTH_V52 nhưng cụm dấu dưới đơn vẫn render Liberation
 *  (đo tươi như trên, max|dW| ≤ 0,03): 'ł' 0,222/0,278, 'þ' 0,556/0,611
 *  (advance Liberation của chữ gốc). Chỉ dùng cho cụm 1 dấu dưới
 *  (xem classifyNfdCluster) — không gộp vào bảng V52 để khỏi đổi hành
 *  vi cụm 2 dấu trên base này (chưa đo). */
const SINGLE_BELOW_EXTRA_WIDTH_V69: Readonly<Record<string, readonly [number, number]>> = {
  'ł': [0.222, 0.278], 'þ': [0.556, 0.611],
};
/** V70 (F4): ký tự GỘP SẴN dấu dưới render Liberation (descent) — tập
 *  38 ký tự = tập 39 ký tự V69 trừ 'ų' (ų render BVP, descent 34 đã
 *  đúng). Descent tra qua nfdSingleBelowDescFactor theo chữ gốc NFD
 *  (đo tươi: cedilla-precomp 42–45, dot-precomp 30–31, ǫ/Ǫ 42 @200
 *  w400 — khớp hệ số NFD cùng chữ gốc; BVP ç/ş/ţ/ą/ę/į/ų KHÔNG có
 *  ở đây, giữ luật cũ). 0 ký tự trong tập nằm trong
 *  DESC_PRECOMPOSED_MULTI_V55 / HEAVY (kiểm tra trước khi áp). */
const SINGLE_BELOW_PRECOMP_DESC_V70: ReadonlySet<string> = new Set([
  'ģ', 'Ģ', 'ķ', 'Ķ', 'ļ', 'Ļ', 'ņ', 'Ņ', 'Ǫ', 'ǫ', 'Ȩ', 'ȩ',
  'Ḑ', 'ḑ', 'Ḅ', 'ḅ', 'Ḍ', 'ḍ', 'Ḥ', 'ḥ', 'Ḳ', 'ḳ', 'Ḷ', 'ḷ',
  'Ṃ', 'ṃ', 'Ṇ', 'ṇ', 'Ṛ', 'ṛ', 'Ṣ', 'ṣ', 'Ṭ', 'ṭ', 'Ẉ', 'ẉ',
  'Ẓ', 'ẓ',
]);
/** Hệ số ascent theo mô hình xếp chồng V59 cho cụm base trơn + đúng 2 dấu
 *  trên (marks theo thứ tự chuỗi). Trả undefined nếu cụm không thuộc tập
 *  áp (giữ luật fallback cũ). Chỉ gọi khi base là chữ trơn (NFD của
 *  ký tự gốc dài 1) — base gộp sẵn + dấu thừa đi đường khác.
 *  V60 mở rộng (xem work/v60/f4/f4-verdict.md §2):
 *  - E1: ngã + thanh chỉ trên base u/U (chỉ 2 base này compose).
 *  - E2/E3/E4: m1 ∈ {sừng, vòng, breve} + m2 ∈ {dia, macron} trên các
 *    base trong NFD_STACK_REF_V60 — đỉnh cụm = T + h(m2).
 *  - E5: sừng làm dấu thứ hai trên base o/O/u/U — sừng gắn bên, không
 *    đội đỉnh lên trên dấu thứ nhất: đỉnh cụm = đỉnh 1 dấu S1.
 *  KHÔNG mở: breve+thanh (h lệch ±2px trên a/A, phá 4 ô đang đúng);
 *  sừng+thanh đường plain (shapeDouble đã ghim F4-119/sweep 34).
 *  V76 (F4): mở rộng sang 26 base ngoài matrix (xem ghi chú V76 trên
 *  NFD_STACK_SINGLE_V59 / NFD_STACK_D_V59 / NFD_STACK_REF_V60):
 *  S1 đo tươi cho 95 cặp (base, m1) trong tập R1/R2; d/h V59 khái quát
 *  theo base (d stdev ≤ 0,5px; h(macron) = −7, h(thanh) = +12/+12/+18/
 *  +4 đúng hệt); caron đi đường T-ref V60 (d không hằng), caron trên
 *  d/t không xếp chồng (đỉnh = S1), huyền W/w/y tra d riêng 41,8,
 *  thanh chỉ mở cho cặp R2 đã đo (bảng NFD_STACK_TONE_V76). Mô phỏng
 *  trên số tươi task1: bad NFD 388 → 0, g2b = 0 (cả @200 lẫn @40). */
function nfdStackAscFactor(baseLetter: string, marks: number[]): number | undefined {
  if (marks.length !== 2) return undefined;
  const m1 = marks[0]!;
  const m2 = marks[1]!;
  // V60-E5: sừng làm dấu thứ hai trên base o/O/u/U (24 ô compose) —
  // đỉnh cụm = đỉnh 1 dấu S1; ngoại lệ O+macron/dia+sừng thật = S1−2px
  // (V61: đã sửa — trừ 0,01×; o/u/U đúng S1). Mũ làm m1 không áp (CIRC+HORN
  // toàn fallback).
  if (m2 === 0x031b && (baseLetter === 'o' || baseLetter === 'O' || baseLetter === 'u' || baseLetter === 'U')) {
    const s1e5 = NFD_STACK_SINGLE_V59[baseLetter]?.[m1];
    if (s1e5 !== undefined && m1 !== 0x0302) {
      // V61: O+macron/dia+sừng thật = S1−2px @200 (O+macron+sừng 182
      // vs S1 184; O+dia+sừng 189 vs S1 191; o/u/U đúng S1) — trừ 0,01×
      // (≈2px @200, 0,4px @40; @40 vẫn trong ±1px: 37/36,8 và 38/38,4).
      if (baseLetter === 'O' && (m1 === 0x0304 || m1 === 0x0308)) return s1e5 - 0.01;
      return s1e5;
    }
    return undefined;
  }
  const h = NFD_STACK_H_V59[m2];
  if (h === undefined) return undefined;
  // V60-E2/E3/E4: mốc T + h(m2) cho m1 ∈ {sừng, vòng, breve}.
  if (m2 === 0x0308 || m2 === 0x0304) {
    const ref = NFD_STACK_REF_V60[m1]?.[baseLetter];
    if (ref !== undefined) return (ref + h - 0.3) / 200;
  }
  const s1 = NFD_STACK_SINGLE_V59[baseLetter]?.[m1];
  if (s1 === undefined) return undefined;
  // V76: caron trên d/t KHÔNG xếp chồng (đo tươi probe-v74-task1:
  // pairDIA = pairMACRON = S1 đúng hệt: ď 152, ť 164 — dấu thứ hai
  // không đội đỉnh lên; h(macron) = 0 ở đây, không phải −7) nên đỉnh
  // cụm = S1. Chỉ 2 base này; caron trên base khác đi đường T-ref V60.
  if (m1 === 0x030c && (baseLetter === 'd' || baseLetter === 't') && (m2 === 0x0308 || m2 === 0x0304)) return s1;
  const m2IsTone = NFD_TONE.has(m2);
  // m2 là dia/macron (xếp chồng trên mọi m1 trong tập), hoặc m2 là thanh
  // và m1 là móc (móc + thanh xếp chồng ở mọi base) — V60-E1 thêm ngã +
  // thanh chỉ trên base u/U. V76 thêm thanh trên base mới theo bảng
  // NFD_STACK_TONE_V76 (chỉ cặp R2 đã đo tươi khớp h V59).
  if (!(m2 === 0x0308 || m2 === 0x0304 || (m1 === 0x0309 && m2IsTone) || (m1 === 0x0303 && (baseLetter === 'u' || baseLetter === 'U') && m2IsTone) || (m2IsTone && (NFD_STACK_TONE_V76[baseLetter] ?? []).includes(m1)))) return undefined;
  // V76: d theo từng base cho ngoại lệ đã đo (huyền W/w/y 41,8),
  // rồi mới tới d theo dấu (mũ tra theo base, còn lại tra bảng V59).
  const d = NFD_STACK_D_BY_BASE_V76[m1]?.[baseLetter] ?? (m1 === 0x0302 ? NFD_STACK_D_CIRC_V59[baseLetter] : NFD_STACK_D_V59[m1]);
  if (d === undefined) return undefined;
  return s1 + (d + h - 0.3) / 200;
}
/** V73 (F4): rộng cặp 2 dấu TRÊN cho cụm NFD base trơn — trình duyệt
 *  compose (base+m1) thay vì fallback Liberation trong các trường hợp
 *  sau (đo tươi matrix NFD 864 ô @40/200 w400; prototype offline
 *  badW 188→0 @200, 156→0 @40, good→bad = 0):
 *  - R1: m2 ∈ {macron, dia} → rộng = rộng NFC(base+m1) nếu glyph gộp
 *    đó có trong BVP (bảng sinh từ cmap 3 subset woff2 bằng fontTools
 *    — vd. 'ă' có, 'ŏ'/'ŭ' không; 'ȧ'/'ǎ' không).
 *  - R2: m2 là tone → rộng = rộng NFC(base+m1) chỉ khi glyph gộp đó
 *    có trong subset vietnamese và KHÔNG trong subset latin (vd. 'ả'
 *    chỉ vietnamese → compose; 'á' có trong latin → không; 'ũ' có
 *    trong vietnamese + latin-ext → compose; 'ã' latin → không).
 *  - R3: m2 là sừng (base o/O/u/U): m1 ∈ {macron, dia} → rộng 'ơ'/
 *    'ư'; m1 là hình khác → rộng cụm NFD base+sừng đơn
 *    (NFD_HORN_SINGLE_WIDTH_V53); m1 là tone → giữ fallback.
 *  - R4: m1 là sừng, m2 là hình (trừ macron/dia → R1 lo) → rộng cụm
 *    NFD base+sừng đơn (base o/O/u/U).
 *  Chỉ áp cho 6 base đã đo trong matrix (a/A/o/O/u/U); base khác giữ
 *  fallback (chưa đo). Chỉ ghi đè rộng — kind vẫn 'fallback' để
 *  ascent/descent cụm không đổi (đang đúng, badAsc/badDesc = 0). */
const NFD_PAIR_ABOVE_COMPOSE_V73: Readonly<Record<string, readonly number[]>> = {
  // R1: m1 mà NFC(base+m1) có glyph trong BVP (bất kỳ subset).
  a: [0x0301, 0x0300, 0x0309, 0x0303, 0x0304, 0x0308, 0x0306, 0x030a, 0x0302],
  A: [0x0301, 0x0300, 0x0309, 0x0303, 0x0304, 0x0308, 0x0306, 0x030a, 0x0302],
  o: [0x0301, 0x0300, 0x0309, 0x0303, 0x0304, 0x0308, 0x0302, 0x031b],
  O: [0x0301, 0x0300, 0x0309, 0x0303, 0x0304, 0x0308, 0x0302, 0x031b],
  u: [0x0301, 0x0300, 0x0309, 0x0303, 0x0304, 0x0308, 0x030a, 0x0302, 0x031b],
  U: [0x0301, 0x0300, 0x0309, 0x0303, 0x0304, 0x0308, 0x030a, 0x0302, 0x031b],
  // V74 (F4): mở rộng R1 cho 21 base đo tươi (probe-v74-task1, 410 ô
  // NFD @200/@40 w400: badW 162/156 → 0 sau khi áp + sửa triplet P1 —
  // chỉ áp nhóm nào đo tươi khớp, g2b = 0; xem analyze-v74-task1c).
  // Nhóm SKIP có lý do (không thêm): A|ACUTE|R2, o|HORN|R2, u|HORN|R2
  // (áp sẽ phá ô good — dự đoán cmap SAI ở đó); G/I/Y/Z và 6 base
  // matrix đã đúng sẵn nên không cần thêm.
  C: [0x0301, 0x030c, 0x0307],
  D: [0x030c],
  E: [0x0301, 0x030c, 0x0302, 0x0308, 0x0307, 0x0300, 0x0309, 0x0304, 0x0303],
  L: [0x0301, 0x030c],
  N: [0x0301, 0x030c, 0x0303],
  R: [0x0301, 0x030c],
  S: [0x0301, 0x030c],
  T: [0x030c],
  W: [0x0301, 0x0302, 0x0308, 0x0300],
  Z: [0x0301, 0x030c, 0x0307],
  c: [0x0301, 0x030c, 0x0307],
  d: [0x030c],
  e: [0x0301, 0x030c, 0x0302, 0x0308, 0x0307, 0x0300, 0x0309, 0x0304, 0x0303],
  g: [0x0306, 0x030c, 0x0307, 0x0304],
  l: [0x0301, 0x030c],
  n: [0x0301, 0x030c, 0x0303],
  r: [0x0301, 0x030c],
  s: [0x0301, 0x030c],
  t: [0x030c],
  w: [0x0301, 0x0302, 0x0308, 0x0300],
  y: [0x0301, 0x0302, 0x0308, 0x0300, 0x0309, 0x0303],
};
const NFD_PAIR_ABOVE_COMPOSE_VN_V73: Readonly<Record<string, readonly number[]>> = {
  // R2: m1 mà NFC(base+m1) có glyph trong subset vietnamese và KHÔNG
  // trong subset latin (chỉ phần chưa xử lý bởi nhánh breve/horn).
  a: [0x0309], A: [0x0309], o: [0x0309], O: [0x0309],
  u: [0x0309, 0x0303], U: [0x0309, 0x0303],
  // V74 (F4): mở rộng R2 cho E/e/y đo tươi (probe-v74-task1 — chỉ áp
  // nhóm đo tươi khớp, g2b = 0).
  E: [0x0309, 0x0303], e: [0x0309, 0x0303], y: [0x0300, 0x0309, 0x0303],
};
function nfdPairAboveWidthOverride(baseLetter: string, marks: number[], weight: number): number | undefined {
  if (marks.length !== 2) return undefined;
  const m1 = marks[0]!, m2 = marks[1]!;
  const isTone = (m: number): boolean => m === 0x0301 || m === 0x0300 || m === 0x0309 || m === 0x0303;
  const isAbove = (m: number): boolean => m >= 0x0300 && m <= 0x031b;
  if (!isAbove(m1) || !isAbove(m2)) return undefined;
  const HORN_BASES = 'oOuU';
  const compose1 = (m: number): number | undefined => {
    const p = (baseLetter + String.fromCodePoint(m)).normalize('NFC');
    return p.length === 1 ? charWidthFactorAt(p, weight) : undefined;
  };
  // R3: m2 là sừng.
  if (m2 === 0x031b && HORN_BASES.includes(baseLetter)) {
    if (m1 === 0x0304 || m1 === 0x0308) return compose1(0x031b);
    if (m1 === 0x0306 || m1 === 0x030c || m1 === 0x0307 || m1 === 0x030a || m1 === 0x0302 || m1 === 0x031b) {
      const hw = NFD_HORN_SINGLE_WIDTH_V53[baseLetter];
      return hw ? interpStepPair(hw, weight) : undefined;
    }
    return undefined; // m1 là tone → giữ fallback
  }
  // R4: m1 là sừng, m2 là hình (trừ macron/dia → R1 lo).
  if (m1 === 0x031b && HORN_BASES.includes(baseLetter)
    && (m2 === 0x0306 || m2 === 0x030c || m2 === 0x0307 || m2 === 0x030a || m2 === 0x0302 || m2 === 0x031b)) {
    const hw = NFD_HORN_SINGLE_WIDTH_V53[baseLetter];
    return hw ? interpStepPair(hw, weight) : undefined;
  }
  // R1: m2 ∈ {macron, dia}.
  if ((m2 === 0x0304 || m2 === 0x0308) && (NFD_PAIR_ABOVE_COMPOSE_V73[baseLetter] ?? []).includes(m1)) {
    return compose1(m1);
  }
  // R2: m2 là tone.
  if (isTone(m2) && (NFD_PAIR_ABOVE_COMPOSE_VN_V73[baseLetter] ?? []).includes(m1)) {
    return compose1(m1);
  }
  return undefined;
}
/** V74 (F4): đỉnh ký tự hình+chấm dưới (không thanh) — đo tươi sweep
 *  (V73: 5 hàng xấu d=-2 @200 w400) + weights-full 6 weight + probe-
 *  v74-task2 (cụm NFD gộp được khớp hệt ký tự gộp sẵn). Hình+chấm dưới
 *  nén đỉnh xuống dưới shapeOnly đúng lượng theo (chữ gốc, hình) —
 *  triplet [w300, w400, w900], nội suy như shapeOnly (Math.round(f×size
 *  + 0,3) ở nơi dùng): mũ thường a/e/o [0,77, 0,775, 0,78] (thật
 *  154/155/155/156/156/156); mũ hoa A/E [0,965, 0,965, 0,96] (thật
 *  193 phang, 192 ở w700/900); mũ hoa O [0,975, 0,975, 0,97] (thật
 *  195/195/195/195/194/194); sừng thường u [0,63, 0,635, 0,65] (thật
 *  126/127/127/128/129/130); breve hoa A [0,95, 0,96, 0,97] (thật
 *  190/192/192/193/193/194). KHÔNG áp: breve thường (ặ đúng sẵn),
 *  sừng trên o/O/U (ợ/Ợ/Ự đúng sẵn), breve hoa E (không có ký tự),
 *  cụm NFD không gộp được (e+breve+dot, u+mũ+dot render Liberation —
 *  mô hình fallback khác, chưa đo). Chỉ khi hình+chấm dưới U+0323,
 *  không thanh (tone+shape+below chưa có ký tự gộp sẵn nào — giữ
 *  luật cũ); shapeOnlyFactor giữ nguyên cho hình đơn/không dưới. */
const BELOW_SHAPE_ASC_V74: Readonly<Record<string, CharWidthTriplet>> = {
  'a|circumflex': [0.77, 0.775, 0.78],
  'e|circumflex': [0.77, 0.775, 0.78],
  'o|circumflex': [0.77, 0.775, 0.78],
  'A|circumflex': [0.965, 0.965, 0.96],
  'E|circumflex': [0.965, 0.965, 0.96],
  'O|circumflex': [0.975, 0.975, 0.97],
  'u|horn': [0.63, 0.635, 0.65],
  'A|breve': [0.95, 0.96, 0.97],
  // V75 (F4): sừng hoa O + chấm dưới (Ợ) — NFD O+sừng+dot xấu d=+2
  // @200 w400 (est 169 vs thật 171) vì đường NFD không lấy được hệ số
  // gộp sẵn như precomp (171/35); triplet đo tươi 6 weight (precomp
  // Ợ: thật @200 170/171/171/172/173/174, @40 34/35/35/35/35/35):
  // [0,85, 0,855, 0,868] cho @200 đúng hệt mọi weight, @40 đúng hệt
  // (w400: round(0,855×40+0,3)=35), nội suy w500/600/700 trong ±1.
  'O|horn': [0.85, 0.855, 0.868],
};
function belowShapeAscFactor(baseLetter: string, shapeKind: string | null, weight: number): number | undefined {
  if (!shapeKind) return undefined;
  const t = BELOW_SHAPE_ASC_V74[`${baseLetter}|${shapeKind}`];
  return t ? interpWidthTriplet(t, weight) : undefined;
}
/** Phân loại 1 cụm NFD: chữ gốc baseCh + các dấu kết hợp đi sau nó
 *  (marks, theo thứ tự trong chuỗi). Quy tắc đo thật (V52-F4, xem
 *  f4-report.md §(a)) — phân biệt theo multiset dấu, KHÔNG phụ thuộc
 *  thứ tự dấu:
 *  - Base trơn, 0–1 dấu → plain (hành vi cũ).
 *  - Base trơn, ≥2 dấu: tone+dấu dưới → partial (rộng = ký tự NFC[0]);
 *    shape+dấu dưới → compose nếu NFC 1 ký tự, else fallback;
 *    shape+tone → compose CHỈ khi shape ∈ {breve, horn} và NFC 1 ký tự,
 *    còn lại fallback (mũ luôn fallback kể cả khi có NFC như Ế/Ố/ấ);
 *    shape+dưới+tone → partial (rộng = NFC[0]); còn lại fallback.
 *  - Base gộp sẵn + dấu thừa: trình duyệt KHÔNG tách base để compose
 *    lại — toàn tone trên base hình+thanh → plain (xếp chồng, xem
 *    estimateTextMetrics); base chỉ có thanh + thanh thừa → fallback
 *    (V53: É+sắc rộng Liberation, asc 0,90×); có shape (trừ sừng) →
 *    fallback; chỉ sừng → plain (ngoại lệ Ó/Ú+sừng); có dấu dưới →
 *    partial khi base đã có shape+tone (V53: Ế+sắc+chấm dưới → 'Ệ'),
 *    còn lại fallback (É+chấm dưới → 26,68).
 *  - Ngoại lệ i dotless (đo thật): sừng đơn thay chấm của i → rộng
 *    dotless ı 0,222 (w≤500) / 0,278 (w≥600); sừng+hỏi cũng dotless,
 *    còn mũ/breve+thanh thì không. V53: i+mũ/i+breve ĐƠN không dotless
 *    (î/ĭ), nhưng i+hình+chấm dưới (mũ/breve/sừng) lại dotless 8,89px.
 *  - Cụm 1 dấu: (base, shape) đã đo là fallback (breve trên e/o/E/O,
 *    sừng trên a/e/A/E — xem NFD_SINGLE_FALLBACK_V52) → rộng bảng
 *    Liberation, chỉ sửa rộng (ascent giữ luật thường vì chưa đo). */
function classifyNfdCluster(baseCh: string, marks: number[], weight: number): NfdClusterInfo {
  const baseNfd = baseCh.normalize('NFD');
  const baseLetter = baseNfd[0] ?? '';
  const baseMarks: number[] = [];
  for (let i = 1; i < baseNfd.length; i++) baseMarks.push(baseNfd.codePointAt(i) ?? 0);
  const plain: NfdClusterInfo = { kind: 'plain', eff: baseCh, baseLetter };
  // V69 (F4): dấu dưới đơn trên ł/þ (không có trong bảng V52) — rộng
  // Liberation (đo tươi probe-v69-cedilla-supp, max|dW| ≤ 0,03). Đặt
  // trước return sớm bên dưới để khỏi rơi về hành vi cũ (rộng BVP sai
  // tới −40px @200). Chỉ cụm 1 dấu dưới; cụm khác trên ł/þ giữ nguyên.
  if (baseMarks.length === 0 && marks.length === 1
    && (baseLetter === 'ł' || baseLetter === 'þ')
    && (marks[0] === 0x0323 || marks[0] === 0x0327 || marks[0] === 0x0328)) {
    return { ...plain, widthFactor: interpStepPair(SINGLE_BELOW_EXTRA_WIDTH_V69[baseLetter]!, weight) };
  }
  // V71 (F4): 2+ dấu dưới trên ł/þ (không có trong bảng V52) — rộng +
  // ascent Liberation (đo tươi probe-v71-desc2, 108 hàng mỗi base ở
  // mức 2 dấu: thật = advance Liberation ł 44,43/þ 111,23 @200 w400,
  // asc 145 = 0,725×; mức 3 dấu đo thêm ở probe blrstv3b: þ+dot+ogo+
  // ogo/ced thật 80,09 desc — cụm 3 dấu trên þ KHÔNG vào nhánh này
  // nếu chỉ ghi marks.length === 2 sẽ rơi về plain (est desc 43–52,
  // asc 152, rộng BVP). Trả kind 'fallback' với widthFactor ghi đè
  // (KHÔNG trả 'plain' — bài học V70: plain phá ascent cụm) và
  // ascFactor undefined để nhánh V68 tự tính fbFactor 0,725 từ
  // ASCENDERS (ł/þ đều trong ASCENDERS). Chỉ khi mọi dấu đều là
  // dot/ced/ogo trên base trơn.
  if (baseMarks.length === 0 && marks.length >= 2
    && (baseLetter === 'ł' || baseLetter === 'þ')
    && marks.every((m) => m === 0x0323 || m === 0x0327 || m === 0x0328)) {
    return { kind: 'fallback', eff: baseLetter, baseLetter, widthFactor: interpStepPair(SINGLE_BELOW_EXTRA_WIDTH_V69[baseLetter]!, weight), hasBelow: true, ascFactor: undefined };
  }
  const table = NFD_FALLBACK_WIDTH_V52[baseLetter];
  if (!table) return plain; // base không có trong bảng đo → giữ hành vi cũ
  const fallbackWidth = (): number => interpStepPair(table, weight);
  const fallback = (shapeKinds: (string | null)[], aboveCount: number, hasBelow: boolean, toneKind: string | null, toneCode: number | null = null, hookPresent = false): NfdClusterInfo => {
    // V54: vòng trên i dotless — i+vòng/i+vòng+thanh render bằng ı
    // không chấm (đo tươi: rộng 8,89px @40 w≤500 = 0,222×, 11,11px
    // w≥600 = 0,278×; không phải Liberation i 0,278× phẳng).
    const dotlessRingI = baseLetter === 'i' && shapeKinds.includes('ring');
    return {
      kind: 'fallback', eff: baseLetter, baseLetter,
      widthFactor: dotlessRingI ? interpStepPair([0.222, 0.278], weight) : fallbackWidth(), hasBelow,
      diaBelow: hasBelow && shapeKinds.includes('diaeresis') ? true : undefined,
      ascFactor: aboveCount >= 1 ? nfdFallbackAscFactor(baseLetter, shapeKinds, aboveCount, hasBelow, toneKind, toneCode) : undefined,
      hookTone: toneKind === 'hook' || hookPresent ? true : undefined,
    };
  };
  // Ngoại lệ i dotless (đo thật): sừng đơn thay chấm của i → rộng dotless
  // ı 0,222 khi trên hình không có sắc/huyền/ngã — tức là hình đơn
  // (không dấu thanh), hoặc sừng+hỏi (riêng sừng+hỏi vẫn dotless, còn
  // mũ/breve+hỏi thì không); chỉ ở w≤500, w≥600 về 0,278.
  // V53 SỬA: i+mũ/i+breve ĐƠN KHÔNG dotless (đo tươi nfd1/nfd2: i+mũ
  // đơn thật 11,04px @40 = î, i+breve đơn thật 11,11px = ĭ fallback —
  // quy tắc V52 đo nhầm; chỉ i+sừng đơn và i+hình+chấm dưới mới dotless).
  const iDotlessWidth = (shape: string | null, toneKind: string | null): number | undefined => {
    if (baseLetter !== 'i' || !shape) return undefined;
    if (shape === 'horn' && (toneKind === null || toneKind === 'hook')) return weight <= 500 ? 0.222 : 0.278;
    return undefined;
  };
  const countMarks = (ms: number[]) => {
    let nTone = 0, nShape = 0, nBelow = 0;
    const shapes: (string | null)[] = [];
    let toneKind: string | null = null;
    let toneCode: number | null = null; // V53: mã dấu thanh (sắc 0x0301 ≠ huyền 0x0300 — vài cụm đo khác nhau, vd. sừng+huyền trên c/g/s/z = 0,90 trong khi sừng+sắc = 0,74)
    // V54: tone ĐẦU TIÊN trong cụm (theo thứ tự chuỗi) — mô hình
    // H(shape, base) dùng tone đầu (đo tươi: base vòng + [sắc, móc]
    // thật = H sắc, không phải H+móc; base vòng+thanh + móc thừa thật
    // = H thanh gốc, móc thừa không cộng). toneKind/toneCode (tone
    // CUỐI) giữ nguyên cho các nhánh cũ (tone+tone, i-dotless).
    let firstToneKind: string | null = null;
    let firstToneCode: number | null = null;
    // V54: cụm có chứa dấu móc ở bất kỳ vị trí nào (kể cả khi tone hiệu
    // dụng — tone đầu — không phải móc, vd. vòng+[sắc, móc]) — đỉnh
    // thật @40 vẫn đội lên 38px (đo tươi stackOther), nên boost móc
    // phải cộng cho cả cụm này (xem fallback()).
    let hasHook = false;
    for (const m of ms) {
      const sk = nfdShapeKindOfMark(m);
      if (sk) { nShape++; shapes.push(sk); continue; }
      const tk = nfdToneKindOfMark(m);
      if (tk) { nTone++; if (tk === 'hook') hasHook = true; if (toneKind === null) { firstToneKind = tk; firstToneCode = m; } toneKind = tk; toneCode = m; continue; }
      if (nfdBelowKindOfMark(m)) nBelow++;
    }
    return { nTone, nShape, nBelow, shapes, toneKind, toneCode, firstToneKind, firstToneCode, hasHook };
  };
  const hasMeasuredWidth = (ch: string): boolean => {
    // Rộng đo thật (trực tiếp hoặc qua chữ gốc NFD — vd. 'Ắ' không có
    // entry riêng nhưng rộng = rộng 'A' đo thật 0,736×; KHÔNG tính nhóm
    // dự phòng 0,7×/0,58× vì đó là ước lượng, không phải đo).
    if (CHAR_WIDTH_TABLE[ch] ?? CHAR_WIDTH_OVERRIDES[ch]) return true;
    const base = ch.normalize('NFD')[0];
    if (base && base !== ch) {
      const be = CHAR_WIDTH_TABLE[base] ?? CHAR_WIDTH_OVERRIDES[base];
      if (be) return true;
    }
    return false;
  };
  const nfcSingle = (s: string): string | null => {
    // NFC đúng 1 ký tự có rộng đo thật (vd. A+breve+sắc → 'Ắ').
    const nfc = s.normalize('NFC');
    if (nfc.length === 1 && hasMeasuredWidth(nfc)) return nfc;
    return null;
  };
  const nfcHead = (s: string): string | null => {
    // NFC = ký tự ghép + toàn dấu kết hợp thừa (vd. E+sắc+chấm dưới →
    // 'Ẹ'+sắc; Ế+chấm dưới → 'Ệ'+sắc): partial, rộng = rộng ký tự ghép.
    // Đầu phải khác chữ gốc (tức là đã compose được gì đó) — nếu đầu
    // vẫn là chữ gốc thì cụm không compose được (vd. x+breve+sắc).
    const nfc = s.normalize('NFC');
    const cps = [...nfc];
    if (cps.length === 0) return null;
    const head = cps[0]!;
    if (head === s[0]) return null;
    for (let i = 1; i < cps.length; i++) {
      const cp = cps[i]!.codePointAt(0) ?? 0;
      if (!(cp >= 0x0300 && cp <= 0x036f)) return null;
    }
    if (!hasMeasuredWidth(head)) return null;
    return head;
  };
  const clusterStr = baseCh + marks.map((m) => String.fromCodePoint(m)).join('');
  if (baseMarks.length === 0) {
    // Base trơn + dấu rời.
    if (marks.length === 0) return plain;
    const c = countMarks(marks);
    // V66 (F4): rộng cặp 2 dấu trên base i/I — nfdPairWidthII (đo
    // bằng fontTools; BVP-native → rộng glyph G0, Liberation →
    // advance ký tự đầu NFC). Chỉ định nghĩa khi đúng 2 dấu trên;
    // mọi nhánh khác pairW66 = undefined và giữ hành vi cũ.
    const pairW66 = nfdPairWidthII(baseLetter, marks, weight);
    if (marks.length === 1) {
      // 1 dấu: bình thường, trừ (a) i+sừng đơn → dotless, (b) sừng đơn
      // trên o/u/O/U → rộng bảng sừng riêng (V53, đo thật), (c) cặp
      // (base, shape) đã đo là fallback → rộng bảng Liberation (chỉ
      // rộng — ascent giữ luật thường vì chưa đo ascent cụm 1 dấu
      // fallback). Base chưa đo giữ hành vi cũ.
      // V54 (d): vòng đơn trên i/I → fallback (đo tươi: i+vòng asc
      // 0,966× / I+vòng 0,9465× @200 — không đi luật shapeOnly vòng
      // thường 0,86× / hoa 1,075×; rộng dotless/Liberation qua
      // fallback(), xem ghi chú trong đó).
      const shape1 = c.shapes[0] ?? null;
      if (shape1 === 'ring' && (baseLetter === 'i' || baseLetter === 'I')) {
        return fallback(c.shapes, 1, false, null);
      }
      const dw = shape1 ? iDotlessWidth(shape1, null) : undefined;
      if (dw !== undefined) return { ...plain, widthFactor: dw };
      if (shape1 === 'horn') {
        const hw = NFD_HORN_SINGLE_WIDTH_V53[baseLetter];
        if (hw) return { ...plain, widthFactor: interpStepPair(hw, weight) };
      }
      if (shape1 && NFD_SINGLE_FALLBACK_V52[shape1]?.has(baseLetter)) {
        return { ...plain, widthFactor: fallbackWidth() };
      }
      // V65 (F4): caron/chấm đơn trên i/I → rộng Liberation (đo tươi
      // matrix-i-v65 + width-w-v65: i+CARON/DOT realW 44,43 = libW,
      // est cũ 52,80 = rộng BVP 'i'; I+CARON/DOT realW 55,57 = libW,
      // est cũ 51,60 = rộng BVP 'I'). Giá trị từ hmtx Liberation Sans
      // (upm 2048): 'i'/'ǐ' 455 → 0,22217 ≈ 0,222; 'I'/'Ǐ'/'İ' 569 →
      // 0,27783 ≈ 0,278 (quy ước 3 chữ số như iDotlessWidth/bảng
      // fallback). i nhảy bước ở w500/600 (Liberation Bold 'i' cũng
      // 569 — đo 5 weight: w300/400 → 44,43, w600/700/900 → 55,57);
      // I phẳng 0,278 mọi weight (đo 5 weight đều 55,57).
      if ((baseLetter === 'i' || baseLetter === 'I') && (shape1 === 'caron' || shape1 === 'dot')) {
        return { ...plain, widthFactor: baseLetter === 'i' ? (weight <= 500 ? 0.222 : 0.278) : 0.278 };
      }
      // V69 (F4): dấu dưới ĐƠN trên base trơn — cụm không compose trong
      // BVP nên render Liberation: rộng = advance Liberation của base
      // (NFD_FALLBACK_WIDTH_V52; đo tươi probe-v69-cedilla-all, 1704
      // hàng không-miễn, max|dW| ≤ 0,03 sau khi trừ ngoại lệ i dưới
      // đây). Trừ 14 tổ hợp compose BVP (chấm dưới trên nguyên âm,
      // cedilla trên c/C — giữ hành vi cũ, rộng BVP đã đúng). Riêng
      // i+cedilla/ogonek: dotless ı [0,222, 0,278] như i+caron/chấm
      // V65 (thật 44,43px @200 w≤500, không phải Liberation i 0,278×).
      if (c.nBelow === 1) {
        const mBelow = marks[0]!;
        const bvpCompose69 = (mBelow === 0x0323 && 'aeiouyAEIOUYĐđ'.includes(baseLetter))
          || (mBelow === 0x0327 && (baseLetter === 'c' || baseLetter === 'C'));
        if (!bvpCompose69) {
          if (baseLetter === 'i' && mBelow !== 0x0323) return { ...plain, widthFactor: weight <= 500 ? 0.222 : 0.278 };
          return { ...plain, widthFactor: fallbackWidth() };
        }
      }
      return plain;
    }
    const aboveCount = c.nTone + c.nShape;
    if (c.nShape === 0 && c.nTone === 1 && c.nBelow >= 1) {
      // tone+dấu dưới → partial: rộng = ký tự NFC[0].
      const nfc = nfcHead(clusterStr);
      if (nfc) return { kind: 'partial', eff: nfc, baseLetter };
      return fallback(c.shapes, aboveCount, true, c.toneKind, c.toneCode);
    }
    if (c.nShape > 0 && c.nBelow > 0) {
      // shape+dấu dưới (+tone) → compose nếu NFC 1 ký tự, else
      // fallback; shape+dưới+tone → partial (rộng = NFC[0]).
      const nfc = c.nTone > 0 ? nfcHead(clusterStr) : nfcSingle(clusterStr);
      if (nfc) return { kind: c.nTone > 0 ? 'partial' : 'plain', eff: nfc, baseLetter };
      // V53: i+hình+chấm dưới (không thanh) → dotless (đo thật: 8,89px
      // @40 w≤500 / 11,11px w≥600 — khác i+mũ/breve đơn vốn compose).
      if (baseLetter === 'i' && c.nTone === 0) {
        const fb = fallback(c.shapes, aboveCount, true, c.toneKind, c.toneCode);
        return { ...fb, widthFactor: weight <= 500 ? 0.222 : 0.278 };
      }
      return fallback(c.shapes, aboveCount, true, c.toneKind, c.toneCode);
    }
    if (c.nShape > 0 && c.nTone > 0) {
      // shape+tone → compose CHỈ khi shape ∈ {breve, horn} và NFC 1 ký
      // tự (Ắ/Ớ/Ứ…); mũ luôn fallback kể cả khi có NFC (Ế/Ố/ấ).
      const onlyBreveHorn = c.shapes.every((s) => s === 'breve' || s === 'horn');
      const nfc = onlyBreveHorn ? nfcSingle(clusterStr) : null;
      if (nfc) return { kind: 'plain', eff: nfc, baseLetter };
      const w = c.shapes.includes('horn') ? iDotlessWidth('horn', c.toneKind) : undefined;
      // V54: mô hình H dùng tone ĐẦU TIÊN (xem countMarks) — cụm
      // shape+2 tone thật = H theo tone đầu, không phải tone cuối.
      // hookPresent: móc thừa sau tone đầu vẫn làm đỉnh @40 đội lên
      // (đo tươi stackOther: vòng+[sắc, móc] thật 38px @40) nên boost
      // móc phải cộng cho cả cụm này.
      const fb = fallback(c.shapes, aboveCount, false, c.firstToneKind, c.firstToneCode, c.hasHook);
      // V66 (F4): rộng cặp i/I thắng override sừng (hai quy tắc đồng ý
      // ở mọi weight đã đo; chỉ khác ở w550 chưa đo, weight không dùng
      // trong app — xem f4-verdict.md §1).
      // V73 (F4): rộng cặp 2 dấu trên (R1/R2/R3/R4) thắng fallback
      // Liberation khi trình duyệt compose (base+m1) — chỉ ghi đè
      // rộng, kind vẫn fallback (ascent/descent không đổi).
      const ov = nfdPairAboveWidthOverride(baseLetter, marks, weight);
      if (ov !== undefined) return { ...fb, widthFactor: ov };
      return pairW66 !== undefined ? { ...fb, widthFactor: pairW66 } : w !== undefined ? { ...fb, widthFactor: w } : fb;
    }
    // V70 (F4): cụm 2 dấu dưới trên base trơn, dấu đầu là chấm dưới —
    // rộng = rộng cụm 1 dấu với dấu CUỐI (đo tươi fbfloor-v70,
    // preload đúng weight: dot+dot 648/648, dot+ogo 648/648, dot+ced
    // 624/648 khớp rộng 1 dấu dấu cuối; 24 hàng còn lại là c/C+dot+
    // ced — thật = rộng chấm dưới đơn = Liberation, không phải rộng
    // ç BVP; i+dot+ced/ogo thật = dotless ı 44,43 như i+ced/ogo đơn).
    // Chỉ áp khi cả 2 dấu đều là dot/ced/ogo đã đo; dấu dưới khác
    // (0331/0330) hoặc dấu đầu không phải chấm dưới thì giữ fallback.
    // Trả kind 'fallback' với widthFactor ghi đè (KHÔNG trả 'plain'):
    // estimateTextMetrics dùng kind fallback cho ascent/descent cụm
    // (đang đúng, badAsc 0) — trả plain sẽ đổi ascent của cả cụm.
    if (c.nShape === 0 && c.nTone === 0 && c.nBelow === 2 && marks[0] === 0x0323
      && (marks[1] === 0x0323 || marks[1] === 0x0327 || marks[1] === 0x0328)) {
      const m2 = marks[1]!;
      const fb70 = fallback(c.shapes, aboveCount, true, c.toneKind, c.toneCode);
      // i + dấu dưới thứ hai là ced/ogo → dotless ı (như i+ced/ogo
      // đơn V69); i+dot+dot đi nhánh BVP dưới (rộng 'ị').
      if (baseLetter === 'i' && m2 !== 0x0323) {
        return { ...fb70, widthFactor: interpStepPair([0.222, 0.278], weight) };
      }
      // c/C + cedilla cuối → Liberation (cụm 2 dấu không compose
      // thành ç BVP; thật = advance Liberation c/C = rộng chấm dưới
      // đơn trên c/C).
      if (m2 === 0x0327 && (baseLetter === 'c' || baseLetter === 'C')) {
        return { ...fb70, widthFactor: fallbackWidth() };
      }
      // Dấu cuối compose BVP (chấm dưới trên nguyên âm/Đ/đ) → rộng
      // ký tự gộp NFC ('ạ' 130,6 / 'Đ' 157,6 @200 w400); còn lại
      // Liberation = fallbackWidth() (đã đúng từ trước).
      if (m2 === 0x0323 && 'aeiouyAEIOUYĐđ'.includes(baseLetter)) {
        const composed = (baseLetter + String.fromCodePoint(0x0323)).normalize('NFC');
        const wCh = composed.length === 1 ? composed : baseLetter;
        return { ...fb70, widthFactor: charWidthFactorAt(wCh, weight) };
      }
      return { ...fb70, widthFactor: fallbackWidth() };
    }
    // V70 (F4): i + 2 dấu dưới đều là cedilla/ogonek (không có chấm
    // dưới) → dotless ı (đo tươi fbfloor2-v70: 4 combo × 2 cỡ, thật
    // 44,43px @200 w400 = 0,222×, w700 = 55,57 = 0,278×; est cũ
    // 0,278 phẳng sai 8 hàng w400). Giữ kind fallback như cũ (chỉ
    // ghi đè rộng).
    if (baseLetter === 'i' && marks.length === 2
      && (marks[0] === 0x0327 || marks[0] === 0x0328)
      && (marks[1] === 0x0327 || marks[1] === 0x0328)) {
      const fb70i = fallback(c.shapes, aboveCount, true, c.toneKind, c.toneCode);
      return { ...fb70i, widthFactor: interpStepPair([0.222, 0.278], weight) };
    }
    // V71 (F4): i + ≥2 dấu dưới TOÀN dấu dưới, có ced/ogo trong cụm →
    // dotless ı (đo tươi probe-v71-desc2/supp: i+ced+dot, i+ogo+dot
    // thật 44,43/55,57 = [0,222, 0,278]; i+dot+ced+ogo 3 dấu cũng
    // dotless). Đặt sau 2 nhánh V70 (đã bao i+dot+ced/ogo và i+ced/
    // ogo thuần); nhánh này bao các hoán vị còn lại (i+ced+dot,
    // i+ogo+dot, i+3 dấu có ced/ogo). Toàn chấm dưới (i+dot+dot…)
    // KHÔNG vào đây — giữ đường BVP 'ị' của nhánh V70 số 1.
    if (baseLetter === 'i' && c.nBelow >= 2 && marks.length === c.nBelow
      && marks.every((m) => m === 0x0323 || m === 0x0327 || m === 0x0328)
      && marks.some((m) => m === 0x0327 || m === 0x0328)) {
      const fb71i = fallback(c.shapes, aboveCount, true, c.toneKind, c.toneCode);
      return { ...fb71i, widthFactor: interpStepPair([0.222, 0.278], weight) };
    }
    // V71 (F4): base trơn nguyên âm/Đ/đ + 3 chấm dưới → rộng = rộng ký
    // tự gộp NFC ('ạ'/'ẹ'…; đo tươi supp-plain3: a+dot+dot+dot thật
    // 130,6 @200 w400 = rộng 'ạ', không phải Liberation 'a' 111,2;
    // e+dot+dot+dot thật 121,8 = rộng 'ẹ'. Base không phải nguyên âm
    // (b+dot+dot+dot thật = Liberation b) giữ fallback. i+3 chấm theo
    // cùng suy luận (chỉ a/e đo ở mức 3 dấu; i+2 chấm đã theo 'ị').
    // V72 (F4): mở rộng cho ≥3 chấm (đo tươi probe-v72-task3: 4/5
    // chấm thật = rộng ký tự gộp NFC 1 chấm, như 3 chấm — vd. a×4
    // 130,6 @200 w400 = 'ạ'; Y×4 133 = 'Ỵ'/Y; Đ×4 157,6 = 'Đ').
    if (marks.length >= 3 && marks.every((m) => m === 0x0323)
      && 'aeiouyAEIOUYĐđ'.includes(baseLetter)) {
      const composed = (baseLetter + String.fromCodePoint(0x0323)).normalize('NFC');
      const wCh = composed.length === 1 ? composed : baseLetter;
      const fb71d3 = fallback(c.shapes, aboveCount, true, c.toneKind, c.toneCode);
      return { ...fb71d3, widthFactor: charWidthFactorAt(wCh, weight) };
    }
    // tone+tone, shape+shape, below+below, còn lại → fallback.
    const fb66 = fallback(c.shapes, aboveCount, c.nBelow > 0, c.toneKind, c.toneCode);
    // V73 (F4): rộng cặp 2 dấu trên (xem nhánh shape+tone).
    const ov66 = nfdPairAboveWidthOverride(baseLetter, marks, weight);
    if (ov66 !== undefined) return { ...fb66, widthFactor: ov66 };
    return pairW66 !== undefined ? { ...fb66, widthFactor: pairW66 } : fb66;
  }
  // Base gộp sẵn + dấu thừa: trình duyệt KHÔNG tách base để compose lại.
  const bc = countMarks(baseMarks);
  const ec = countMarks(marks);
  const allShapes = [...bc.shapes, ...ec.shapes];
  const aboveCount = bc.nTone + bc.nShape + ec.nTone + ec.nShape;
  const hasBelow = bc.nBelow > 0 || ec.nBelow > 0;
  // M có shape (không phải sừng) → fallback.
  if (ec.shapes.some((s) => s !== 'horn')) return fallback(allShapes, aboveCount, hasBelow, ec.toneKind ?? bc.toneKind, ec.toneCode ?? bc.toneCode);
  // M có dấu dưới: compose khi base đã có shape+tone (Ế+chấm dưới → Ệ;
  // V53: Ế+sắc+chấm dưới → đầu 'Ệ' rồi nhánh stacking lo asc — trước
  // đây ép fallback nên sai −9px); còn lại fallback (É+chấm dưới → 26,68).
  if (ec.nBelow > 0) {
    if (bc.nShape > 0 && bc.nTone > 0) {
      const nfc = nfcHead(clusterStr);
      if (nfc) return { kind: 'partial', eff: nfc, baseLetter };
    }
    // V70 (F4): base gộp sẵn chấm dưới BVP (ạ/ẹ/ọ/ụ/Ạ/Ẹ/Ọ/Ụ — chấm
    // dưới trên nguyên âm) + chấm dưới thừa → rộng = rộng ký tự gốc
    // (đo tươi fbfloor-v70: pre+dot 96/96 khớp rộng ký tự gốc, vd. ạ
    // 130,6 @200 w400; ạ+ogo giữ fallback — đã đúng 0 xấu). Giữ kind
    // fallback như cũ (chỉ ghi đè rộng) để ascent/descent cụm không
    // đổi.
    // V71 (F4): mở rộng cho 2 chấm thừa (ạ+dot+dot, ị+dot+dot, ỵ+dot+
    // dot… thật = rộng ký tự gốc, đo tươi probe-v71-desc2/supp: 83
    // hàng pre+dot+dot + 31 hàng ị/ỵ/Ị/Ỵ+dot+dot). Chỉ cả 2 đều là
    // chấm dưới — combo 2 extra khác (dot+ced, dot+ogo…) đã đúng với
    // fallback Liberation, KHÔNG chạm.
    // V72 (F4): mở rộng cho ≥3 chấm thừa (đo tươi probe-v72-
    // task3pre: ạ+3 chấm thừa thật 130,6 = rộng 'ạ', +4 chấm thừa
    // cũng 130,6; descent 4/5 dấu tổng theo STEP tuyến tính — xem
    // nfdDoubleBelowDescFactor).
    if (baseMarks.length === 1 && baseMarks[0] === 0x0323
      && 'aeiouyAEIOUY'.includes(baseLetter)
      && marks.length >= 1 && marks.every((m) => m === 0x0323)) {
      const fb70pre = fallback(allShapes, aboveCount, hasBelow, ec.toneKind ?? bc.toneKind, ec.toneCode ?? bc.toneCode);
      return { ...fb70pre, widthFactor: charWidthFactorAt(baseCh, weight) };
    }
    // V71 (F4): base gộp sẵn gốc 'i' + dấu dưới thừa → dotless ı
    // (đo tươi probe-v71-desc2/supp: į+dot/ced/ogo thật 44,43 =
    // [0,222, 0,278], không phải BVP 'į' 55,6; ị + dấu thừa chứa
    // ced/ogo thật 44,43 — 8 combo × 6 hàng). Chỉ chữ thường 'i':
    // Ị/Ỵ/ỵ đã đúng, không chạm. ị+dot / ị+dot+dot giữ nhánh V70
    // trên (rộng BVP 'ị'); į+dot+dot theo cùng suy luận (chỉ đo 1
    // dấu thừa trên į).
    if (baseLetter === 'i' && marks.length >= 1
      && marks.every((m) => m === 0x0323 || m === 0x0327 || m === 0x0328)) {
      const isOgoBase = baseMarks.length === 1 && baseMarks[0] === 0x0328;
      const isDotBaseWithCedOgo = baseMarks.length === 1 && baseMarks[0] === 0x0323
        && marks.some((m) => m === 0x0327 || m === 0x0328);
      if (isOgoBase || isDotBaseWithCedOgo) {
        const fb71pre = fallback(allShapes, aboveCount, hasBelow, ec.toneKind ?? bc.toneKind, ec.toneCode ?? bc.toneCode);
        return { ...fb71pre, widthFactor: interpStepPair([0.222, 0.278], weight) };
      }
    }
    return fallback(allShapes, aboveCount, hasBelow, ec.toneKind ?? bc.toneKind, ec.toneCode ?? bc.toneCode);
  }
  // V54: base hình vòng/macron/caron/chấm + thanh thừa → trình duyệt
  // KHÔNG xếp chồng thanh lên hình mà fallback shaping toàn cụm
  // (đo tươi @200px w400: Å+sắc rộng 133,4px = Liberation A, không
  // phải 147,2px của base; asc theo mô hình H(shape, base) qua
  // fallback() — vd. Å+sắc 0,91×, ā+sắc 0,734×, Å+móc 0,932×;
  // +2 thanh thừa thì trần 0,90×, xem nfdFallbackAscFactor).
  // Chỉ áp khi thanh thừa là tone thuần (không hình/dưới đi kèm) và
  // base KHÔNG phải mũ/breve/sừng (3 hình đó xếp chồng thật, giữ
  // đường stacking V53). Có dấu dưới đi kèm thì nhánh dưới trên đã
  // xử lý; có hình thừa thì nhánh shape trên đã fallback.
  if (ec.nTone > 0 && ec.nShape === 0 && ec.nBelow === 0
    && bc.shapes.some((s) => s === 'ring' || s === 'macron' || s === 'caron' || s === 'dot')) {
    // V54: tone hiệu dụng = tone GỐC của base (nếu có), không thì tone
    // thừa ĐẦU TIÊN (xem countMarks) — móc thừa sau base đã có thanh
    // không cộng delta (đo tươi: Ǻ+móc thật 182px = H 0,91×, không
    // phải H+móc 0,932×; Å+[sắc, móc] thật 182px = H sắc). hookPresent:
    // móc thừa vẫn làm đỉnh @40 đội lên 38px nên boost móc phải cộng.
    return fallback(allShapes, aboveCount, hasBelow, bc.toneKind ?? ec.firstToneKind, bc.toneCode ?? ec.firstToneCode, bc.hasHook || ec.hasHook);
  }
  // M chỉ có sừng → rộng sừng đơn trên chữ gốc (V53, đo thật:
  // 'Ó'+sừng thật 34,30px @40 w400 = rộng 'O'+sừng đơn, KHÔNG phải
  // 'Ớ' 33,04px — trình duyệt không compose sừng rời lên base đã có
  // thanh; giữ compose (ghi chú V52) hoá ra sai −1,26px). Base không
  // có trong bảng sừng đơn thì giữ plain (compose nếu NFC 1 ký tự).
  if (ec.shapes.includes('horn')) {
    const hw = NFD_HORN_SINGLE_WIDTH_V53[baseLetter];
    if (hw) return { ...plain, widthFactor: interpStepPair(hw, weight) };
    // V54: base chỉ có thanh (É/Á) + sừng rời → rộng Liberation
    // (đo tươi @40 w400: É+sừng 26,68px, Á+sừng 26,68px = 0,667×;
    // trước đây rơi về rộng ký tự gộp 25,2px/29,44px).
    if (bc.nShape === 0 && bc.nTone > 0) return { ...plain, widthFactor: fallbackWidth() };
    return plain;
  }
  // V53: base chỉ có thanh (É/Á/Ó) + thanh thừa → fallback shaping
  // (đo thật: É+sắc rộng 26,68px = Liberation E, asc 0,90× — trình duyệt
  // không xếp chồng thanh lên thanh mà fallback cả cụm; É+móc asc 0,932).
  if (bc.nShape === 0 && bc.nTone > 0 && ec.nTone > 0) return fallback(allShapes, aboveCount, hasBelow, ec.toneKind ?? bc.toneKind, ec.toneCode ?? bc.toneCode);
  // M toàn tone trên base hình+thanh → xếp chồng, rộng = rộng base
  // (ascent cộng delta stacking — xem estimateTextMetrics).
  return plain;
}
/** Ascent riêng cho ký tự không theo được luật class (đo thật 200px,
 *  [w300, w400, w900]): 'ĺ' (l + sắc — sắc cộng dồn lên ascender l),
 *  'ť' (t + caron), 'ð' (eth — cao hơn ascender thường), 'ß' (eszett).
 *  V53 (F4): thêm 'Ơ' [0,85, 0,855, 0,87] (sừng hoa thật cao hơn hệ số
 *  class sừng hoa [0,84, 0,845, 0,86] đúng +0,01 mọi weight — sửa Ơ
 *  @40/80/120px), 'Ợ' cùng hệ số (O+sừng+chấm dưới thật 35px @40 /
 *  171px @200), 'š' [0,74, 0,745, 0,76] (caron thường thật thấp hơn hệ
 *  số class [0,75, 0,77, 0,78] — sửa š @120px +4px). Chỉ áp cho ký tự
 *  gộp sẵn; NFD rời (O+sừng, s+caron) vẫn đi luật class — residual −1px
 *  đã biết, xem f4-report.md §(d). */
const ASCENT_SPECIAL: Readonly<Record<string, CharWidthTriplet>> = {
  'ĺ': [1.02, 1.025, 1.01],
  'ť': [0.805, 0.82, 0.82],
  'ð': [0.825, 0.83, 0.855],
  'ß': [0.75, 0.75, 0.77],
  'Ơ': [0.85, 0.855, 0.87],
  'Ợ': [0.85, 0.855, 0.87],
  'š': [0.74, 0.745, 0.76],
  // V67 (F4): 'u'/'x'/'z' trơn — yMax BVP 530/1000 (đo fontTools trên
  // cả 6 file woff2 300–900, phẳng mọi weight), trong khi luật class
  // x-height 0,54× đúng cho nhóm yMax 540 (a/c/e/m/n/o/s). Thật @200:
  // 106 vs est cũ 108 ở MỌI weight; @80: 42 vs 44; @160: 85 vs 87.
  // Hệ số 0,53 = đỉnh hình học 530/1000 (KHÔNG fit từ số đo) —
  // validation browser preload đúng (scratch/plain-low-v67.json,
  // 7 cỡ × 6 weight = 42 hàng/chữ): xấu 18/6/12 → 0/0/0 cho u/x/z,
  // max|d| = 1; áp 0,53 cho nhóm 540 sẽ PHÁ 12–15 hàng mỗi chữ nên
  // ranh giới là đúng yMax. Chỉ áp cho ký tự trơn đúng nghĩa (lookup
  // theo ch chính xác — ký tự gộp sẵn 'ú'/'ẍ'… không chạm; cụm NFD
  // có dấu đi pendingSingle6/stack/luật class như cũ vì hệ số dấu
  // ≥ 0,62× luôn thắng max()).
  'u': [0.53, 0.53, 0.53],
  'x': [0.53, 0.53, 0.53],
  'z': [0.53, 0.53, 0.53],
  // V68 (F4): 'v'/'w'/'y' trơn — cùng nhóm yMax BVP 530/1000 như
  // u/x/z (fontTools, phẳng mọi weight; V67 chỉ đo u/x/z nên sót).
  // Đo tươi preload đúng (scratch/plain-asc-v68.json, 7 cỡ × 6 weight
  // = 42 hàng/chữ): 0,54 cũ xấu 12/42 mỗi chữ (d=−2 @80/@200, thật 106
  // vs est 108 @200); 0,53 → 0 xấu, max|d| = 1 (vd. @80: 43 vs thật 42).
  // Chỉ áp cho ký tự trơn đúng nghĩa (lookup theo ch chính xác).
  'v': [0.53, 0.53, 0.53],
  'w': [0.53, 0.53, 0.53],
  'y': [0.53, 0.53, 0.53],
};
/** V55: ascent ký tự GỘP SẴN đa dấu Latin Extended (U+01D5–U+1E7B)
 *  không thuộc tiếng Việt — bảng tra theo TỪNG KÝ TỰ, giá trị = realAsc
 *  @200 / 200 (w400) lấy nguyên từ sweep-v54-multimark.json. Không dùng
 *  công thức (dấu1, dấu2): cùng cặp dấu nhưng khác base cho giá trị khác
 *  (vd. dia+macron thường 0,805× nhưng macron+dia 'ṻ' 0,936×; caron+dot
 *  thường 0,745× trong khi dot-below+macron 'ṝ' 0,67× và 'ḹ' 0,83× vì
 *  ascender l) nên bảng là mô hình sạch duy nhất từ dữ liệu có sẵn.
 *  Kiểm tra @40 (round(f×40+0,3)): mọi ký tự |d| ≤ 1 trừ 'Ǚ' (thật 38,
 *  ước 36 — hinting snap như ghi chú hook-boost V54) và 'Ǭ' (thật 35,
 *  ước 33 — 0,83×40+0,3 = 33,4999… do float nên round ra 33, không phải
 *  34 như Opus tính tay; PARITY-55 ghi đúng 33). Cả 2 được bù +1px trong
 *  cửa 35–42px từ V56 (TABLE_SNAP_BOOST_V56, xem dưới).
 *  GIỚI HẠN (V55): chỉ đo w400 → áp phẳng mọi weight (chưa có số w300/w900).
 *  V57: giới hạn này đã gỡ cho 24+2 ký tự (hệ số nặng/triplet, xem
 *  ASCENT_PRECOMPOSED_MULTI_HEAVY_V57); các ký tự còn lại trong bảng đã
 *  đo thật 6 weight (300/400/500/600/700/900, @200/@40, weights-full-v57)
 *  và phẳng (|d| ≤ 1 ở mọi weight) nên giữ hệ số nhẹ mọi weight.
 *  Ký tự tiếng Việt (Ấ…Ự) và ký tự đã đúng (Ǻ ǻ Ḕ ḕ Ḗ ḗ Ṑ ṑ Ṓ ṓ ṥ —
 *  mô hình H V54) KHÔNG có trong bảng — trừ 6 ký tự H được đưa vào ở
 *  V57 để gắn hệ số nặng (xem ghi chú cuối bảng). */
const ASCENT_PRECOMPOSED_MULTI_V55: Readonly<Record<string, number>> = {
  // dia/tilde/dot + tone/caron/macron, hoa: 180 (0,90×)
  'Ǖ': 0.9, 'Ǘ': 0.9, 'Ǚ': 0.9, 'Ǜ': 0.9, 'Ǟ': 0.9, 'Ǡ': 0.9,
  'Ȫ': 0.9, 'Ȭ': 0.9, 'Ȱ': 0.9, 'Ḯ': 0.9, 'Ṍ': 0.9, 'Ṏ': 0.9,
  'Ṧ': 0.9, 'Ṹ': 0.9,
  'Ṥ': 0.89, // acute+dot hoa 178
  'ǘ': 0.875, 'ǜ': 0.875, 'ṍ': 0.875, 'ṹ': 0.875, // dia/tilde + sắc/huyền thường 175
  'ǚ': 0.87, 'ḯ': 0.87, // dia+caron thường / i+dia+sắc 174
  'ṏ': 0.845, // tilde+dia thường 169
  'ǖ': 0.805, 'ǟ': 0.805, 'ǡ': 0.805, 'ȫ': 0.805, 'ȱ': 0.805, // dấu2 = macron, thường 161
  'ȭ': 0.83, // tilde+macron thường 166
  'ṧ': 0.745, // caron+dot thường 149
  'Ṻ': 1.146, 'ṻ': 0.936, // macron+dia (thứ tự ngược) 229,2 / 187,2
  // Nhóm 2 — hình trên + dấu dưới (realAsc @200 / 200)
  'Ḹ': 0.835, 'ḹ': 0.83, 'Ṝ': 0.835, 'ṝ': 0.67, // chấm dưới + macron 167/166/167/134
  'Ṩ': 0.875, 'ṩ': 0.725, // chấm dưới + chấm 175/145
  'Ḉ': 0.87, 'ḉ': 0.74, // cedilla + sắc 174/148
  'Ḝ': 0.915, 'ḝ': 0.74, // cedilla + breve 183/148
  'Ǭ': 0.83, 'ǭ': 0.67, // ogonek + macron 166/134
  // V57: +6 ký tự mô hình H đưa vào bảng để gắn hệ số nặng (giá trị nhẹ =
  // đúng hệ số H V54 nên w400 không đổi: Ǻ/ǻ ring+A/a 0,91; ḕ/ḗ/ṑ/ṓ
  // macron+e/o 0,875 — xem nfdShapeHeight; đã kiểm chứng dense 6–60px
  // w400: 0 ca mới |d|>1). Xem ASCENT_PRECOMPOSED_MULTI_HEAVY_V57.
  'Ǻ': 0.91, 'ǻ': 0.91, 'ḕ': 0.875, 'ḗ': 0.875, 'ṑ': 0.875, 'ṓ': 0.875,
};
/** V57: hệ số ascent NẶNG (w≥600) cho ký tự gộp sẵn đa dấu — bảng V55 áp
 *  phẳng mọi weight nhưng đo thật 6 weight (w300/400/500/600/700/900,
 *  @200/@40, toàn bộ 114 ký tự sweep — weights-full-v57.json) cho thấy
 *  24 ký tự NHẢY BƯỚC ở ngưỡng w500/600 (phẳng ≤500, phẳng 600–900 —
 *  vd. Ǭ 166→173, ṧ 149→172, Ǻ 182→207, ǻ 182→197 @200; ḕ/ḗ/Ḝ/ṑ/ṓ
 *  đi XUỐNG: 175→171 / 183→177) nên nội suy tuyến tính SAI, phải dùng
 *  interpStepPair như bảng rộng CHAR_WIDTH_STEP_V53. Chỉ liệt kê ký tự
 *  đã đo là nhảy bước (|d|>1 @200 w600); ký tự khác giữ hệ số V55 mọi
 *  weight (đo thật: |d| ≤ 1 ở cả 6 weight). Ṻ/ṻ KHÔNG ở đây — tăng đều
 *  theo weight nên dùng triplet riêng (xem dưới).
 *  LƯU Ý CHỌN HỆ SỐ (dense 6–60px, dense-v57.json): Ḝ dùng 0,89 thay vì
 *  0,885 (=177/200): 0,885 cho @200 đúng tuyệt đối nhưng phá @25 w600
 *  (d +1→+2); 0,89 cho @200 d=−1 (trong ngưỡng), @40 d=+1, @25 d=+1 —
 *  0 ca mới |d|>1 trên toàn bộ dense. Ǜ KHÔNG có trong bảng này: nặng
 *  0,905 sửa @200 (+1→0) nhưng phá @60 w600/w900 (d −1→−2); để hệ số
 *  nhẹ 0,9 (d=+1 ở w600, trong ngưỡng). Mô phỏng đầy đủ: sweep @200
 *  w600 bad 55→31, w900 62→38; @40 w600/700/900 bad 12/13/13→0;
 *  badDesc 6/4→0; dense 755→64 bad, 0 ca mới; w400 không đổi. */
const ASCENT_PRECOMPOSED_MULTI_HEAVY_V57: Readonly<Record<string, number>> = {
  'ǖ': 0.825, 'ǟ': 0.825, 'ǡ': 0.825, 'ȫ': 0.825, 'ȱ': 0.825, // dia+macron thường 161→165
  'ǚ': 0.885, 'Ḉ': 0.89, 'ṍ': 0.885, 'ṹ': 0.885, // 174/175→177/178
  'Ǭ': 0.865, 'ḹ': 0.865, // ogonek+macron / chấm dưới+macron 166→173
  'Ǻ': 1.035, 'ǻ': 0.985, // ring+A/a 182→207/197 (nhẹ = H-model 0,91)
  'ḕ': 0.855, 'ḗ': 0.855, 'Ḝ': 0.89, 'ṑ': 0.855, 'ṓ': 0.855, // đi xuống: 175→171 / 183→177 (Ḝ 0,89, xem ghi chú trên)
  'ṏ': 0.855, 'Ṥ': 0.9, 'ṧ': 0.86, 'Ṩ': 0.865, // 169→171 / 178→180 / 149→172 / 175→173
  'Ǚ': 0.905, // 180→181 (trong ngưỡng nhưng đo thật +1)
};
/** V57: ascent Ṻ/ṻ theo weight — TĂNG ĐỀU (không nhảy bước): realAsc @200
 *  Ṻ 227,2/229,2/231,2/232,2/234/237, ṻ 185,2/187,2/189,2/190,2/192/195
 *  ở w300/400/500/600/700/900 nên dùng triplet [w300, w400, w900] nội
 *  suy tuyến tính (như chiều rộng — lệch nội suy ≤ 0,8px @200, ≤ 0,6px
 *  @40 trên mọi điểm đã đo; dense 6–60px: 0 ca mới |d|>1, chỉ còn
 *  nhiễu làm tròn ±1,0x ở vài cỡ — có sẵn từ trước ở w400). */
const ASCENT_PRECOMPOSED_MULTI_TRIPLET_V57: Readonly<Record<string, CharWidthTriplet>> = {
  'Ṻ': [1.136, 1.146, 1.185],
  'ṻ': [0.926, 0.936, 0.975],
};
/** V55: descent ký tự gộp sẵn đa dấu (round(f×size), sweep @200/@40):
 *  - 2 dấu trên: thật 2px @200, 0 @40 (Ṻ/ṻ 1 @40) → 0,01 (round →
 *    2 / 0; Ṻ/ṻ @40 lệch 1, trong ngưỡng). Không áp 'Ḯ'/'ḯ'/'Ḕ'/'Ḗ'
 *    (thật 0) và 'Ǻ' (thật 1, est 0 đã trong ngưỡng).
 *  - chấm dưới + hình (Ḹ ḹ Ṝ ṝ Ṩ ṩ): thật 30–31 @200 / 6 @40 → 0,15.
 *  - cedilla + hình (Ḉ ḉ Ḝ ḝ: 41–43 @200 / 8 @40) và ogonek + macron
 *    (Ǭ ǭ: 42 / 8) → 0,21 (42 / 8).
 *  Ký tự có mục ở đây KHÔNG bật cờ chấm dưới/cedilla/ogonek thường
 *  (ceil 0,227/0,26/0,17 cho 46/52/34 @200 — sai). Chỉ đo w400.
 *  V57: 6 ký tự dấu dưới có hệ số nặng riêng (xem
 *  DESC_PRECOMPOSED_MULTI_HEAVY_V57); còn lại giữ phẳng mọi weight
 *  (đo thật 6 weight |d| ≤ 1). */
const DESC_PRECOMPOSED_MULTI_V55: Readonly<Record<string, number>> = {
  'Ǖ': 0.01, 'ǖ': 0.01, 'Ǘ': 0.01, 'ǘ': 0.01, 'Ǚ': 0.01, 'ǚ': 0.01,
  'Ǜ': 0.01, 'ǜ': 0.01, 'Ǟ': 0.01, 'ǟ': 0.01, 'Ǡ': 0.01, 'ǡ': 0.01,
  'ǻ': 0.01, 'Ȫ': 0.01, 'ȫ': 0.01, 'Ȭ': 0.01, 'ȭ': 0.01, 'Ȱ': 0.01,
  'ȱ': 0.01, 'ḕ': 0.01, 'ḗ': 0.01, 'Ṍ': 0.01, 'ṍ': 0.01, 'Ṏ': 0.01,
  'ṏ': 0.01, 'Ṑ': 0.01, 'ṑ': 0.01, 'Ṓ': 0.01, 'ṓ': 0.01, 'Ṥ': 0.01,
  'ṥ': 0.01, 'Ṧ': 0.01, 'ṧ': 0.01, 'Ṹ': 0.01, 'ṹ': 0.01, 'Ṻ': 0.01,
  'ṻ': 0.01,
  'Ḹ': 0.15, 'ḹ': 0.15, 'Ṝ': 0.15, 'ṝ': 0.15, 'Ṩ': 0.15, 'ṩ': 0.15,
  'Ḉ': 0.21, 'ḉ': 0.21, 'Ḝ': 0.21, 'ḝ': 0.21, 'Ǭ': 0.21, 'ǭ': 0.21,
};
/** V57: descent NẶNG (w≥600) cho ký tự gộp sẵn đa dấu có dấu dưới — đo
 *  thật 6 weight: Ḹ/Ṝ/ṝ/Ṩ 30→36, ḹ/ṩ 31→37 @200 (phẳng ≤500, phẳng
 *  600–900); @40 w600 thật 8 vs ước nhẹ 6 → hệ số nặng cho 7 (còn +1,
 *  trong ngưỡng). Mô phỏng: badDesc @200 w600/700/900 6→0, @40 4→0;
 *  dense 6–60px 0 ca mới |d|>1. Các ký tự desc khác (0,01 / 0,21)
 *  không đổi theo weight (đo thật |d| ≤ 1 ở cả 6 weight). */
const DESC_PRECOMPOSED_MULTI_HEAVY_V57: Readonly<Record<string, number>> = {
  'Ḹ': 0.18, 'Ṝ': 0.18, 'ṝ': 0.18, 'Ṩ': 0.18,
  'ḹ': 0.185, 'ṩ': 0.185,
};
/** V56: bù hinting snap cho 2 ký tự bảng V55 còn bad @40 (đo tươi —
 *  probe-snap-v56.mjs + dense-v56.json): 'Ǚ' (thật 38, ước 36) và 'Ǭ'
 *  (thật 35, ước 33) — chỉ 2 ký tự này có d=+2 @40 w400, mọi ký tự bảng
 *  khác |d| ≤ 1 @40. Hệ số phẳng KHÔNG sửa được: tăng hệ số đủ sửa @40
 *  sẽ phá @200 (Ǚ 0,9→0,925 cho @200 185 vs thật 180; Ǭ 0,83→0,86 cho
 *  @200 172 vs thật 166). Dense 6..60px w400: đỉnh +2 CHỈ ở @40 (Ǚ thêm
 *  @10/@29, ngoài phạm vi sweep — giữ nợ); trong cửa 35–42px không có
 *  ca d=−1 nào cho 2 ký tự này ở mọi weight 300–900 (đo thật: Ǭ w≥600
 *  d=+3 @40, +2 ở 35–42; Ǚ d=+2 @40 mọi weight) nên +1px trong cửa
 *  35–42 không phá ca nào (mô phỏng trên dense w400/w600: 0 ca mới
 *  |d|>1) và đưa cả 2 về d=+1 @40 w400 — trong ngưỡng. Không dùng +2:
 *  +2 trong cửa 35–42 phá @37/@39/@42 của Ǭ (0→−2) và @35/@37/@41 của
 *  Ǚ; +2 chỉ ở size==40 làm est mất đơn điệu 39→40→41 cho Ǭ (33, 35,
 *  34) trong khi thật đơn điệu (33, 35, 35). Chỉ cộng khi ký tự snap là
 *  max của dòng (như HOOK_FALLBACK_BOOST_V54). Dạng NFD rời của 2 cụm
 *  này (O/U + dấu rời) KHÔNG được bù — thuộc nợ NFD nhóm 4.
 *  V57: +3 ký tự 'Ṏ'/'Ṥ'/'Ṧ' — đo DÀY 6–60px ở w400/w600/w900
 *  (dense-v57.json): 3 ký tự này là những ca duy nhất còn d=+2 đúng
 *  @40 ở w≥600 (Ṥ thêm @36 w600 d=+2) trong khi mọi cỡ khác trong cửa
 *  sổ [35,42] đều d ∈ {0,+1} ở cả 3 weight nên +1px không phá ca nào
 *  (mô phỏng dense: cửa sổ sau patch toàn d ∈ {−1,0,+1}; @40 w600/700/
 *  900 bad 12/13/13→0 cùng với bảng nặng). */
const TABLE_SNAP_CHARS_V56: ReadonlySet<string> = new Set(['Ǭ', 'Ǚ', 'Ṏ', 'Ṥ', 'Ṧ']);
const TABLE_SNAP_BOOST_V56 = 1;
/** Ascent/descent dấu câu theo weight ([w300, w400, w900], đo thật 200px —
 *  dấu câu ĐẶC BIỆT phụ thuộc weight, vd. '.' asc 0,105→0,19 từ w300 lên
 *  w900). Dùng cho chuỗi toàn dấu câu: trước V51 ascent mặc định 0,55×
 *  cho '.' ước 22px trong khi thật 6px, và descent dấu câu tính 0 trong
 *  khi ',' thật 0,125×, '(' thật 0,20×. Desc âm (vd. "'" −0,535×) là thật:
 *  bbox đáy nằm TRÊN baseline — chỉ áp khi cả chuỗi toàn dấu câu có desc
 *  âm (xem estimateTextMetrics). */
const PUNCT_ASC_V51: Readonly<Record<string, CharWidthTriplet>> = {
  '.': [0.105, 0.12, 0.19], ',': [0.105, 0.12, 0.19], ':': [0.54, 0.54, 0.54], ';': [0.54, 0.54, 0.54],
  '!': [0.74, 0.74, 0.74], '?': [0.75, 0.75, 0.75], "'": [0.745, 0.74, 0.74], '"': [0.745, 0.74, 0.74],
  '`': [0.785, 0.79, 0.78], '-': [0.345, 0.355, 0.39], '–': [0.345, 0.355, 0.39], '—': [0.345, 0.355, 0.39],
  '_': [0, 0, 0.005], '(': [0.83, 0.84, 0.83], ')': [0.83, 0.84, 0.83], '[': [0.83, 0.835, 0.865],
  ']': [0.83, 0.835, 0.865], '{': [0.83, 0.835, 0.865], '}': [0.83, 0.835, 0.865], '|': [0.955, 0.955, 0.96],
  '@': [0.75, 0.75, 0.76], '#': [0.74, 0.74, 0.74], '$': [0.84, 0.84, 0.835], '%': [0.75, 0.75, 0.75],
  '^': [0.745, 0.745, 0.74], '&': [0.75, 0.75, 0.75], '*': [0.74, 0.74, 0.74], '+': [0.5, 0.5, 0.54],
  '=': [0.46, 0.465, 0.495], '~': [0.445, 0.45, 0.475], '<': [0.545, 0.555, 0.585], '>': [0.545, 0.555, 0.585],
  '\\': [0.825, 0.825, 0.835], '/': [0.825, 0.825, 0.835],
};
const PUNCT_DESC_V51: Readonly<Record<string, CharWidthTriplet>> = {
  '.': [0.01, 0.01, 0.01], ',': [0.105, 0.125, 0.16], ':': [0.01, 0.01, 0.01], ';': [0.105, 0.12, 0.16],
  '!': [0.01, 0.01, 0.01], '?': [0.01, 0.01, 0.01], "'": [-0.555, -0.535, -0.5], '"': [-0.555, -0.535, -0.5],
  '`': [-0.615, -0.61, -0.6], '-': [-0.28, -0.275, -0.24], '–': [-0.28, -0.275, -0.24], '—': [-0.28, -0.275, -0.24],
  '_': [0.065, 0.08, 0.115], '(': [0.195, 0.2, 0.245], ')': [0.195, 0.2, 0.245], '[': [0.195, 0.2, 0.22],
  ']': [0.195, 0.2, 0.22], '{': [0.195, 0.2, 0.22], '}': [0.195, 0.2, 0.22], '|': [0.22, 0.22, 0.26],
  '@': [0.115, 0.14, 0.19], '#': [0, 0, 0], '$': [0.1, 0.1, 0.095], '%': [0.01, 0.01, 0.01],
  '^': [-0.58, -0.575, -0.55], '&': [0.01, 0.01, 0.01], '*': [-0.35, -0.34, -0.315], '+': [-0.125, -0.125, -0.085],
  '=': [-0.17, -0.16, -0.11], '~': [-0.32, -0.32, -0.31], '<': [-0.12, -0.115, -0.095], '>': [-0.12, -0.115, -0.095],
  '\\': [0.14, 0.15, 0.2], '/': [0.14, 0.15, 0.2],
};

export interface TextLineMetrics {
  width: number;
  ascent: number;
  descent: number;
}

/** Bù hinting cho cụm fallback móc ở cỡ nhỏ (V54, đo tươi — xem
 *  hookFallbackFactor): đỉnh thật của cụm fallback shape+móc ở 40px
 *  cao hơn outline (quy từ @200) đúng +1,4..+2,0px, median +2,0px,
 *  trong khi acute/grave chỉ +1,0px và tilde +0,56px — nên hệ số chung
 *  không sửa được (dịch hệ số đủ sửa @40 sẽ phá @200 gấp 5 lần).
 *  Chỉ cộng khi cụm fallback móc là max của dòng và cỡ ≤ 40px (cỡ đã
 *  đo: 40 cần, 200 không); chuỗi gộp sẵn / plain / stacking KHÔNG
 *  cộng (screen: chuỗi hỏi gộp sẵn ở 20–40px đã đúng, cộng sẽ tạo
 *  21 ca bad mới — xem screen-hook-v54.mjs). Đã thử 1 / 1,25 / 1,5px
 *  bằng bundle thật (analyze4/6-v54): 1px → nfdAsc @40 bad 6;
 *  1,5px → @40 bad 4 nhưng phá 3 ca vòng+móc đang tốt (E/O/e+vòng+
 *  móc thật 38,86px → est 40); 1,25px tốt nhất → @40 bad 1 (chỉ còn
 *  U+chấm+ngã, không phải móc), mean @40 0,848 → 0,555, screen
 *  ≤120px và HEIGHT 61×4 không đổi. */
const HOOK_FALLBACK_BOOST_V54 = 1.25;

/** Đo 1 dòng bằng estimator (Node) — width từ estimateTextWidth, chiều
 *  cao từ hệ số dấu tiếng Việt (xem ghi chú trên). Tham số thứ 3 như
 *  estimateTextWidth: `boolean` (tương thích ngược: true = 700,
 *  false = 400) hoặc số weight 300–900. */
export function estimateTextMetrics(text: string, sizePx: number, boldOrWeight: boolean | number = false): TextLineMetrics {
  if (!text || sizePx <= 0) return { width: 0, ascent: 0, descent: 0 };
  const weight = typeof boldOrWeight === 'number' ? boldOrWeight : boldOrWeight ? 700 : 400;
  // Hệ số ascent = MAX trên các ký tự (ký tự cao nhất quyết định đỉnh
  // dòng). Mỗi ký tự phân tích bằng NFD: base + dấu kết hợp (tone/shape/
  // below) — đúng cho cả chữ gộp sẵn (Ế, Ž) lẫn chữ nhập rời ('Ê' +
  // U+0301). Dấu thanh trên base đã có hình = 2 dấu chồng. Dấu kết hợp
  // đứng một mình trong chuỗi thì áp cho base ngay trước nó.
  // V51 (F4): ascentFactor khởi tạo 0 (cũ 0,55) — chuỗi toàn dấu câu
  // ('.') trước đây ước asc 22px trong khi thật 6px; chữ thấp chỉ đóng
  // góp 0,55× khi thật sự có chữ thấp (nhánh isLowLetter trong
  // applyMarks), dấu câu lấy theo bảng PUNCT_ASC_V51.
  let ascentFactor = 0;
  let hasDotBelow = false; // chấm dưới (U+0323/0331/0330): descent ceil [0,215, 0,227, 0,26] theo weight (V52: 0,23 → 0,227 ở w400)
  let hasCedilla = false; // cedilla (U+0327): sâu hơn chấm dưới — descent ceil [0,255, 0,26, 0,26] (V52: [0,26, 0,265, 0,265] → [0,255, 0,26, 0,26])
  let descenderFactor = 0; // V72: hệ số descent RIÊNG theo chữ (xem descenderFactorFor) — g [0,21, 0,21, 0,215]; p/q/y/þ 0,195; j interpWeight6; 0 = không có descender
  let hasOgonek = false; // ogonek (U+0328): descent ceil theo nhóm (V53, xem dưới — ę/Ų sâu hơn ą/į/ų)
  let hasOgonekE = false; // V53: ogonek trên base e/U (ę/Ų): descent ceil [0,17, 0,18, 0,195] (đo 200px)
  let hasOgonekU = false; // V54: ogonek trên base U (Ų) sâu hơn ę ở w900: descent ceil [0,17, 0,18, 0,20] (đo tươi: Ų w900 @200 thật 40px = 0,20×, ę 39px = 0,195×; các cỡ khác 2 nhóm giống nhau nên chỉ khác phần tử w900)
  let hasSlashO = false; // ø: descent round [0,05, 0,05, 0,04] (gạch chéo thò xuống)
  let hasSlashCapO = false; // Ø: descent round 0,025
  let hasFallbackBelow = false; // V52 (F4): cụm NFD fallback có dấu dưới — descent round(0,15×size) (đo thật), không dùng ceil chấm dưới
  let hasFallbackBelowDia = false; // V53: cụm fallback umlaut + dấu dưới — descent ceil(0,23×size) (đo thật: desc 10px @40 / 46px @200)
  let hasX = false; // ký tự X_SET: descent tối thiểu 1px (overshoot ~0,01×)
  let hasRoundBottom = false; // V58: chữ đáy tròn (ROUND_BOTTOM_V58): descent round(0,01×size), không sàn 1px
  let hasNonPunct = false; // chuỗi có ký tự không phải dấu câu (desc >= 0)
  let punctDescMax = -Infinity; // descent lớn nhất trong các dấu câu (có thể âm)
  let precompDescMax = 0; // V55: descent ký tự gộp sẵn đa dấu (DESC_PRECOMPOSED_MULTI_V55)
  let prevBaseUpper = false;
  let prevShapeKind: ShapeKind = null;
  let prevToneKind: ToneKind = null;
  // V54: hệ số ascent lớn nhất do cụm fallback móc đóng góp (0 nếu
  // không có) — để cộng HOOK_FALLBACK_BOOST_V54 khi cụm đó là max của
  // dòng (xem cuối hàm). Chỉ cụm fallback (không phải plain/stacking).
  let hookFallbackFactor = 0;
  // V56: hệ số ascent của ký tự snap bảng V55 ('Ǭ'/'Ǚ'; V57 thêm
  // 'Ṏ'/'Ṥ'/'Ṧ') — để cộng TABLE_SNAP_BOOST_V56 khi ký tự đó là max
  // của dòng (xem cuối hàm).
  let snapBoostFactor = 0;
  // V54: mốc thay thế đóng góp của cụm khi sừng rời theo sau base chỉ
  // có thanh (Ó+U+031B, xem nhánh dấu kết hợp): ascentFactor ngay
  // trước khi xử lý ký tự gốc của cụm + cờ "dấu này đứng ngay sau
  // ký tự gốc" (dấu thứ 2 trở đi / sau khoảng trắng thì không tính).
  let prevClusterBase = 0;
  // V64: hệ số đơn i/I đang chờ áp cho dấu kết hợp ngay sau ký tự gốc
  // (chỉ khi ký tự gốc là i/I trơn + đúng 1 dấu trên, weight 400 —
  // xem khối lookahead bên dưới). Dấu đó tiêu thụ rồi xóa.
  let pendingSingleII: number | null = null;
  // V66: hệ số đơn a/A/o/O/u/U đang chờ áp cho dấu kết hợp ngay sau
  // ký tự gốc (chỉ khi ký tự gốc là base trơn trong 6 + đúng 1 dấu
  // trên — bảng theo weight NFD_SINGLE_6_BY_WEIGHT_V67 (V67),
  // xem khối lookahead bên dưới). Dấu đó tiêu thụ rồi xóa.
  let pendingSingle6: number | null = null;
  // V69: hệ số đơn dấu dưới đang chờ áp cho dấu kết hợp ngay sau ký tự
  // gốc (chỉ khi ký tự gốc là base trơn đã đo + đúng 1 dấu dưới —
  // bảng nfdSingleBelowFactor, xem khối lookahead bên dưới). Dấu đó
  // tiêu thụ rồi xóa.
  let pendingSingleBelow: number | null = null;
  // V70: hệ số DESCENT Liberation của cụm đơn dấu dưới đang chờ
  // (nfdSingleBelowDescFactor; null = tổ hợp compose BVP → giữ cờ
  // descent cũ). Tiêu thụ cùng pendingSingleBelow.
  let pendingSingleBelowDesc: number | null = null;
  // V74: hệ số hình+chấm dưới đang chờ áp cho dấu HÌNH ngay sau ký tự
  // gốc (chỉ khi base trơn + đúng 2 dấu: 1 hình + 1 chấm dưới U+0323,
  // không thanh, cụm gộp được thành ký tự gộp sẵn có trong bảng
  // BELOW_SHAPE_ASC_V74 — xem khối lookahead bên dưới). Dấu hình tiêu
  // thụ rồi xóa; dấu chấm dưới (trước/sau) qua luật thường để giữ cờ
  // descent (hasDotBelow) như cũ.
  let pendingBelowShape: number | null = null;
  // V70: descent (px, đã làm tròn) lớn nhất do cụm đơn dấu dưới
  // Liberation đóng góp trong dòng — max ở cuối hàm như các cờ khác.
  let singleBelowDescMax = 0;
  // V71: descent (px, đã làm tròn) lớn nhất do cụm 2+ dấu dưới xếp
  // chồng Liberation đóng góp — max ở cuối hàm như singleBelowDescMax.
  let doubleBelowDescMax = 0;
  let prevIsBaseChar = false;
  // V53: xếp chồng thanh thừa trên base đã có hình+thanh (vd. Ế+sắc,
  // Ắ+sắc): đỉnh thật cao hơn hệ số gốc một lượng đo được (xem
  // stackTotal) — theo dõi base hình+thanh gần nhất, mã dấu thanh gốc,
  // hệ số gốc, số thanh thừa và thanh thừa có móc không.
  let stackShape: ShapeKind = null;
  let stackToneCode: number | null = null;
  let stackExtras = 0;
  let stackExtraHook = false;
  let stackBaseLetter: string | null = null; // V53: chữ gốc của base xếp chồng (vd. 'O' → mũ +0,01; breve thường/thường khác nhau theo hoa/thường)
  let stackBaseOnly = 0; // V53: ascent trước khi base áp shapeDouble (để reset khi stacking — vd. Ế+1: shapeDouble 1,135 che mất tổng xếp chồng 1,125 đo thật)
  type ShapeKind = 'circumflex' | 'breve' | 'horn' | 'ring' | 'macron' | 'caron' | 'dot' | 'other' | null;
  const shapeKindOf = (c: number): ShapeKind => {
    if (c === 0x0302) return 'circumflex';
    if (c === 0x0306) return 'breve';
    if (c === 0x031b) return 'horn';
    if (c === 0x030a) return 'ring';
    if (c === 0x0304) return 'macron';
    if (c === 0x030c) return 'caron';
    if (c === 0x0307) return 'dot';
    if (NFD_SHAPE.has(c)) return 'other';
    return null;
  };
  // Hệ số ascent — V50 (F4) TÁCH 3 TRƯỜNG HỢP + NỘI SUY THEO WEIGHT
  // + HIỆU CHUẨN BẰNG ĐO 200px (probe-200-v50.mjs). Vì sao 200px:
  // đo ở 40px bị nhiễu hinting ±1px (±0,025× — vd. 'Ê' đo 40px ra
  // 1,00× nhưng outline thật 0,965×; 'ỡ' đo 40px ra 0,75× nhưng thật
  // 0,785×), làm fit ước lệch tới 4px ở ô cao. Đo ở 200px thì 1px
  // chỉ = 0,005× nên hệ số là outline thật; mỗi số = max đo thật ở
  // weight đó (w300/w400/w900), làm tròn LÊN 0,01 (trần an toàn
  // ~0,005). Chiều cao dấu chồng TĂNG theo weight (vd. 'Ẳ' 1,18/
  // 1,20/1,24; 'ẳ' 0,97/0,99/1,03; descent chấm dưới 0,22/0,23/
  // 0,26) nên mỗi hệ số là bộ 3 [w300, w400, w900], nội suy tuyến
  // tính từng đoạn (như chiều rộng — dùng chung interpWidthTriplet).
  // Dấu hỏi (U+0309) xếp cao hơn sắc/huyền ~1–2px nên tách riêng;
  // dấu ngã thường thấp hơn. Hình + dấu DƯỚI dùng hệ số shape-only
  // (dấu dưới không đẩy đỉnh: 'Ệ' 0,965× ≈ 'Ê' 0,96×).
  // Lưu ý: ở cỡ nhỏ (~40px) hinting có thể đội box thật lên ~1px so
  // với outline nên estimator có thể đọc thấp hơn thật tối đa ~1px
  // ở 40px — xem dung sai F4-81 (ascent −1,5..+2,4px). Cỡ fit càng
  // lớn càng khớp outline (fit 'TIẾNG VIỆT' 240×48 giờ ra đúng 35px
  // như canvas thật, trước đây 34px).
  type ToneKind = 'hook' | 'tilde' | 'other' | null;
  const toneKindOf = (c: number): ToneKind => (c === 0x0309 ? 'hook' : c === 0x0303 ? 'tilde' : 'other');
  const fAt = (t: CharWidthTriplet, w: number): number => interpWidthTriplet(t, w);
  // tone-only (dấu thanh, không hình). V52 (F4): hiệu chuẩn lại bằng
  // coordinate descent trên 11.805 rows (screen-v52b/c, c=0,3): toneL
  // hook [0,825, 0,835, 0,85] → [0,82, 0,83, 0,845]; toneL tilde [0,75,
  // 0,76, 0,78] → [0,74, 0,75, 0,77]. toneU other GIỮ V51 [1,01, 1,01,
  // 1,0] — descent đề xuất [0,99, 0,99, 0,98] nhưng gain ở mức nhiễu
  // (−0,001 mean) và phá 3 ca HEIGHT −1px ở 40px/w400 ('É'/'Á'/'ÁO
  // DÀI), nên revert (screen-v52d).
  const toneOnlyFactor = (upper: boolean, tk: ToneKind, w: number): number => {
    if (upper) return tk === 'hook' ? fAt([1.04, 1.05, 1.06], w) : tk === 'tilde' ? fAt([0.97, 0.97, 1.0], w) : fAt([1.01, 1.01, 1.0], w);
    return tk === 'hook' ? fAt([0.82, 0.83, 0.845], w) : tk === 'tilde' ? fAt([0.74, 0.75, 0.77], w) : fAt([0.79, 0.8, 0.78], w);
  };
  // shape-only (hình, không thanh — kể cả hình + dấu DƯỚI). V52 (F4):
  // coordinate descent trên 11.805 rows (screen-v52b/c, c=0,3): mũ hoa
  // [0,98, 0,98, 0,98] → [0,97, 0,97, 0,97] (sửa ca 'Ệ' w500/w600
  // −2px ở ~99px — tiền đề V51 về ceil chấm dưới là sai, thủ phạm là
  // ascent này); breve hoa [0,95, 0,98, 0,98] → [0,94, 0,97, 0,97];
  // sừng hoa [0,86, 0,865, 0,88] → [0,84, 0,845, 0,86]; caron hoa
  // [0,985, 0,985, 1,0] → [0,975, 0,975, 0,99]; mũ thường [0,78, 0,785,
  // 0,79] → [0,77, 0,775, 0,78]; breve thường [0,765, 0,77, 0,79] →
  // [0,755, 0,76, 0,78]; sừng thường [0,65, 0,655, 0,67] → [0,64, 0,645,
  // 0,66]; vòng thường [0,85, 0,87, 0,87] → [0,85, 0,86, 0,87]; macron
  // thường [0,7, 0,71, 0,72] → [0,69, 0,7, 0,71]; caron thường [0,75,
  // 0,78, 0,78] → [0,75, 0,77, 0,78]. Mũ thường GIỮ V51 [0,78, 0,785,
  // 0,79] — descent đề xuất [0,77, 0,775, 0,78] nhưng gain ở mức nhiễu
  // (−0,006 mean) và phá 3 ca HEIGHT −1px ('ê'/'â'/'ô'), nên revert
  // (screen-v52d).
  const shapeOnlyFactor = (sk: ShapeKind, upper: boolean, w: number): number => {
    if (upper) {
      if (sk === 'circumflex') return fAt([0.97, 0.97, 0.97], w);
      if (sk === 'breve') return fAt([0.94, 0.97, 0.97], w);
      if (sk === 'horn') return fAt([0.84, 0.845, 0.86], w);
      if (sk === 'ring') return fAt([1.06, 1.075, 1.08], w);
      if (sk === 'macron') return fAt([0.91, 0.92, 0.93], w);
      if (sk === 'caron') return fAt([0.975, 0.975, 0.99], w);
      if (sk === 'dot') return fAt([0.95, 0.965, 1.0], w);
      return fAt([0.945, 0.955, 0.995], w);
    }
    if (sk === 'circumflex') return fAt([0.78, 0.785, 0.79], w);
    if (sk === 'breve') return fAt([0.755, 0.76, 0.78], w);
    if (sk === 'horn') return fAt([0.64, 0.645, 0.66], w);
    if (sk === 'ring') return fAt([0.85, 0.86, 0.87], w);
    if (sk === 'macron') return fAt([0.69, 0.7, 0.71], w);
    if (sk === 'caron') return fAt([0.75, 0.77, 0.78], w);
    if (sk === 'dot') return fAt([0.735, 0.755, 0.79], w);
    return fAt([0.725, 0.735, 0.775], w);
  };
  // shape+tone (2 dấu chồng). V52 (F4): coordinate descent trên 11.805
  // rows (screen-v52b/c, c=0,3): mũ hoa sắc-huyền/ngã [1,13, 1,14, 1,12]
  // → [1,125, 1,135, 1,115] (nợ (c): TĂNG w900 lên 1,13/1,14 đều tệ hơn
  // — giữ 1,12, ca 'Ồ' w900 34px còn −1px là nhiễu hinting, xem
  // report); breve hoa sắc-huyền/ngã [1,16, 1,18, 1,195] → [1,15, 1,17,
  // 1,185]; sừng hoa hỏi [1,04, 1,05, 1,06] → [1,02, 1,03, 1,04]; mũ
  // thường hỏi/ngã [0,94, 0,95, 0,95] → [0,93, 0,94, 0,94]; breve
  // thường sắc-huyền/ngã [0,95, 0,97, 0,985] → [0,94, 0,96, 0,975].
  // Sừng thường sắc-huyền/ngã GIỮ V51 [0,795, 0,805, 0,79] — descent đề
  // xuất [0,785, 0,795, 0,78] nhưng gain ở mức nhiễu (−0,005 mean) và
  // phá ca HEIGHT 'Chào mừng bạn' −1px, nên revert (screen-v52d).
  // Mũ hoa sắc-huyền/ngã CHỐT [1,13, 1,135, 1,12] (không phải descent
  // [1,125, 1,135, 1,115]): w700 nội suy 1,126 cho 'Ồ' 33,99px ra 39px
  // đúng (descent cho 38, làm sai thêm 1 verdict FIT 'Ồ' w700).
  // V62 (F4, THỬ NGHIỆM — xem f4-verdict.md §1): sừng+thanh w400 −0,01×
  // (thường 0,805→0,795; hoa 1,015→1,01) và breve hoa+móc w400 −0,01×
  // (1,21→1,20) — sửa 9 hàng NFD @200 còn xấu (ớ/ờ/ứ/ừ/Ớ/Ờ/Ứ/Ừ 161/203
  // →159/202; Ẳ 242→240) và 9 hàng sweep/F4-119 tương ứng; chỉ đổi giá trị
  // giữa (w400), w300/w900 giữ nguyên. Hoa lấy 1,01 (không phải 1,005)
  // vì 1,005 cho @40 ra 40,5 (float 40,4999…→40, lệch thật 41) trong khi
  // 1,01 cho @40 đúng 41 và @200 lệch +1 (trong dung sai).
  const shapeDoubleFactor = (sk: ShapeKind, upper: boolean, tk: ToneKind, w: number): number => {
    if (upper) {
      // V73 (F4): mũ+thanh HOA tách theo thanh + bonus O 0,01 (đo tươi
      // weights-full + matrix NFC: A/E sắc/huyền thật 223/225/224/223/
      // 222, móc 229/232/232/232/232, ngã 226/229/229/230/232 @200;
      // O hoa cao hơn A/E đúng +2px mọi weight — stackBaseLetter
      // được set trước applyMarks cho ký tự gộp sẵn, như stackTotal;
      // triplet mới giữ hệ số O tại w400–w900 hệt cũ (1,135/1,132/
      // 1,129/1,126/1,12) nên pin F4-106 'Ồ' w900 không đổi).
      if (sk === 'circumflex') {
        const oBonus = stackBaseLetter === 'O' ? 0.01 : 0;
        // V75 (F4): mũ+ngã HOA [1,13, 1,145, 1,16] → [1,1285, 1,1385,
        // 1,1585] — thật @200 Ẫ/Ễ 226/228/229/229/230/232 (w300–900):
        // cũ cho w600 231 vs thật 229 (d=-2); mới đúng hệt w300/400/
        // 700/900, w500/600 trong ±1; @40 giữ đúng (46/47). O bonus
        // +0,01 giữ nguyên (Ỗ thật = Ẫ +2px mọi weight).
        return (tk === 'hook' ? fAt([1.145, 1.16, 1.16], w) : tk === 'tilde' ? fAt([1.1285, 1.1385, 1.1585], w) : fAt([1.115, 1.125, 1.11], w)) + oBonus;
      }
      // V75 (F4): breve+móc HOA [1,19, 1,2, 1,25] → [1,18, 1,2, 1,24]
      // — thật @200 Ẳ 236/240/242/243/245/248: cũ lệch −2 ở w300/w900
      // (238/250); mới đúng hệt w300/400/500/700/900, w600 trong ±1.
      if (sk === 'breve') return tk === 'hook' ? fAt([1.18, 1.2, 1.24], w) : tk === 'tilde' ? fAt([1.125, 1.14, 1.18], w) : fAt([1.15, 1.17, 1.185], w);
      // V75 (F4): sừng HOA — móc [1,02, 1,03, 1,04] → [1,02, 1,03,
      // 1,05] (thật @200 Ở/Ử 205/207/208/208/209/210: cũ cho w900 208
      // vs thật 210, d=+2; mới đúng hệt w600/700/900); sắc-huyền
      // [1,005, 1,01, 1,0] → [0,9935, 1,0055, 0,9885] (thật @200
      // Ớ/Ờ/Ứ/Ừ 199/201/200/200/199/198: cũ cao hơn đúng 2px ở mọi
      // weight trừ w400 — đường cong thật rơi nhanh 400→500 rồi
      // phẳng, triplet cũ nội suy không theo kịp; mới đúng hệt mọi
      // weight @200 trừ w500 d=−1, @40 trong ±1 — và giữ @40 w400
      // = 41 (pin F4-117): f400 = 1,0055 cho round(1,0055×40+0,3)
      // = 41, trong khi 1,005 rơi vào bẫy float V62 (40,4999…→40).
      // V62 đã hạ w400 −0,01 một lần; lần này hạ tiếp đầu/cuối theo
      // đường cong 6 weight đo tươi, giữ nguyên w400 của móc (1,03).
      if (sk === 'horn') return tk === 'hook' ? fAt([1.02, 1.03, 1.05], w) : tk === 'tilde' ? fAt([0.955, 0.965, 0.99], w) : fAt([0.9935, 1.0055, 0.9885], w);
      if (sk === 'ring') return 1.13;
      return 1.03;
    }
    // V73 (F4): mũ+thanh THƯỜNG tách móc/ngã khỏi sắc/huyền (đo tươi
    // weights-full + matrix NFC @200: sắc/huyền thật 181/183/183/182/
    // 181/180, móc 187/190/190/190/190/190, ngã 184/186/187/187/188/
    // 190; cũ gộp móc+ngã [0,93, 0,94, 0,94] làm ấ/ầ/ẩ/ẫ NFC lệch
    // 2–4px — NFD cùng cụm đo đúng vì đi đường cụm fallback, riêng
    // NFC gộp sẵn render khác thật).
    if (sk === 'circumflex') return tk === 'hook' ? fAt([0.935, 0.95, 0.95], w) : tk === 'tilde' ? fAt([0.92, 0.93, 0.95], w) : fAt([0.905, 0.915, 0.90], w);
    if (sk === 'breve') return tk === 'hook' ? fAt([0.97, 0.99, 1.03], w) : tk === 'tilde' ? fAt([0.92, 0.93, 0.97], w) : fAt([0.94, 0.96, 0.975], w);
    if (sk === 'horn') return tk === 'hook' ? fAt([0.82, 0.83, 0.84], w) : tk === 'tilde' ? fAt([0.745, 0.755, 0.78], w) : fAt([0.7835, 0.7935, 0.7785], w); // V75 (F4): sừng thường sắc-huyền [0,795, 0,795, 0,79] → [0,7835, 0,7935, 0,7785] — thật @200 ớ/ờ/ứ/ừ 157/159/158/158/157/156: cũ cao hơn 2px ở w300/700/900; mới đúng hệt mọi weight @200, @40 đúng hệt 32 (đối xứng nhánh hoa trên).
    if (sk === 'ring') return 0.9;
    return 0.8;
  };
  // Tổng chiều cao xếp chồng (V53, đo thật @200px, w400 — xem
  // f4-report.md §(b), nfdasc-v53.json extraTone): base hình+thanh +
  // thanh thừa. Tổng phụ thuộc hình + thanh gốc + số thanh thừa + thanh
  // thừa có móc không; và 2 ngoại lệ theo chữ gốc đã đo:
  //  - Mũ trên base 'O' cao hơn base 'E' đúng +0,01 mọi tổng (Ố 1,135
  //    vs Ế 1,125; Ồ 1,375 vs Ề 1,365; +2 cũng +0,01). Sừng trên O/U
  //    giống hệt nhau (Ớ = Ứ = 1,256) nên KHÔNG cộng cho sừng.
  //  - Breve phụ thuộc hoa/thường của base: hoa (Ắ/Ằ) +1 → 1,406×,
  //    +1 móc → 1,436×, +2 → 1,657×; thường (Ấ) +1 (mọi thanh, kể cả
  //    móc) → 1,125×, +2 → 1,256× — bằng tổng mũ trên base sắc.
  // Thanh gốc sắc/móc (mũ): +1 thanh bất kỳ → tổng giữ nguyên 1,125×,
  // +2 → 1,256×; thanh gốc huyền/ngã (mũ): +1 sắc/huyền → 1,365×,
  // +1 móc → 1,395×, +2 → 1,616×.
  // Sừng: +1 sắc/huyền → 1,256×, +1 móc → 1,286×, +2 → 1,507×.
  // +3 thanh thừa trở lên lấy bằng +2 (đo thật: delta không tăng nữa).
  // Hình khác (vòng/macron/caron/chấm) + thanh thừa: chưa đo → 0 (giữ
  // hành vi cũ). Thanh gốc móc lấy bằng sắc, ngã lấy bằng huyền (giả
  // định, chưa đo riêng — base móc/ngã + thanh thừa là input bệnh lý).
  const stackTotal = (sk: ShapeKind, baseToneCode: number | null, extraCount: number, extraHook: boolean): number => {
    if (extraCount <= 0) return 0;
    if (sk === 'circumflex') {
      const oBonus = stackBaseLetter === 'O' ? 0.01 : 0;
      if (baseToneCode === 0x0301 || baseToneCode === 0x0309) return (extraCount >= 2 ? 1.256 : 1.125) + oBonus;
      return (extraCount >= 2 ? 1.616 : extraHook ? 1.395 : 1.365) + oBonus;
    }
    if (sk === 'breve') {
      const isLower = stackBaseLetter !== null && stackBaseLetter === stackBaseLetter.toLowerCase() && stackBaseLetter !== stackBaseLetter.toUpperCase();
      if (isLower) return extraCount >= 2 ? 1.256 : 1.125;
      return extraCount >= 2 ? 1.657 : extraHook ? 1.436 : 1.406;
    }
    if (sk === 'horn') return extraCount >= 2 ? 1.507 : extraHook ? 1.286 : 1.256;
    return 0;
  };
  const applyMarks = (baseUpper: boolean, shapeKind: ShapeKind, tone: boolean, shape: boolean, below: boolean, cedilla: boolean, ogonek: boolean, toneKind: ToneKind, isLowLetter: boolean, weight: number): void => {
    if (below) hasDotBelow = true;
    if (cedilla) hasCedilla = true;
    if (ogonek) hasOgonek = true;
    // V53: ký tự gộp sẵn hình+thanh+dưới (Ệ/Ậ/Ộ/Ợ/Ự — below=true chỉ
    // khi base gộp sẵn có dấu dưới trong NFD; dấu dưới rời không vào
    // đây vì nó là ký tự riêng) có đỉnh THẤP hơn hẳn cùng hình+thanh
    // không dưới (đo thật @200px w400: Ệ 0,965× vs Ế 1,125×; Ậ 0,965×
    // vs Ấ 1,125×; Ộ 0,975× vs Ố 1,135×; Ợ 0,855× vs Ớ 1,005×; Ự
    // 0,845× vs Ứ 1,005×) — dấu dưới nén đỉnh xuống gần hệ số hình
    // đơn (mũ 0,97×, breve 0,97×, sừng 0,845×), nên dùng shapeOnly
    // thay cho shapeDouble. Chỉ áp cho base gộp sẵn; 'Ế'+U+0323 rời
    // thật 1,125× (không nén) nên không áp.
    if (tone && shapeKind) ascentFactor = Math.max(ascentFactor, below ? shapeOnlyFactor(shapeKind, baseUpper, weight) : shapeDoubleFactor(shapeKind, baseUpper, toneKind, weight));
    else if (shape) ascentFactor = Math.max(ascentFactor, shapeOnlyFactor(shapeKind, baseUpper, weight));
    else if (tone) ascentFactor = Math.max(ascentFactor, toneOnlyFactor(baseUpper, toneKind, weight));
    else if (baseUpper) ascentFactor = Math.max(ascentFactor, 0.745); // V52: 0,75 → 0,745 (coordinate descent 11.805 rows)
    else if (isLowLetter) ascentFactor = Math.max(ascentFactor, 0.54); // V52: 0,55 → 0,54 (đo thật: a/e/o… 0,54× ở 200px)
  };
  const cps = [...text]; // code points (for...of tách surrogate pairs sai)
  for (let ci = 0; ci < cps.length; ci++) {
    const ch = cps[ci]!;
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x0300 && code <= 0x036f) {
      // Dấu kết hợp đứng riêng — áp cho base ngay trước nó. Dấu HÌNH
      // thì loại hình là của chính nó (vd. 'A' + U+030A = Å → 1,13×);
      // dấu THANH thì loại hình là hình đã thấy trước đó (vd. 'Ê' +
      // U+0301 = Ế → 1,15×).
      const tone = NFD_TONE.has(code);
      const shape = NFD_SHAPE.has(code);
      const below = NFD_BELOW.has(code) && code !== 0x0328 && code !== 0x0327;
      const cedilla = code === 0x0327; // V51 (F4): cedilla tách khỏi chấm dưới
      const ogonek = code === 0x0328; // V50 (F4): ogonek tách riêng, descent 0,20
      if (ogonek && pendingSingleBelow === null) {
        // V53: ogonek gắn vào base e/U (ę/Ų) sâu hơn nhóm còn lại.
        // V54: tách U (Ų) khỏi e (ę) — chỉ w900 khác nhau (0,20 vs 0,195).
        // V70: KHÔNG đặt khi ogonek này thuộc cụm đơn dấu dưới
        // Liberation (pendingSingleBelow !== null — vd. NFD e+ogo thật
        // = Liberation 42px, không phải BVP ę 36px; descent Liberation
        // do khối pendingSingleBelow lo).
        const prevCh = cps[ci - 1];
        if (prevCh === 'e' || prevCh === 'ę') hasOgonekE = true;
        else if (prevCh === 'U' || prevCh === 'Ų') hasOgonekU = true;
      }
      const sk = shapeKindOf(code);
      const tk: ToneKind = tone ? toneKindOf(code) : prevToneKind;
      // V54: sừng rời ngay sau base chỉ có thanh (Ó/Ú/É/Á + U+031B):
      // trình duyệt render cụm như O+sừng (rộng đã đúng qua bảng sừng
      // đơn V53), asc 0,87× mọi base (đo tươi @200: 174px; @40: 36px)
      // — thay thế đóng góp toneOnly 1,01× của base bằng max(phần
      // trước cụm, 0,87) vì max() không hạ được; bỏ applyMarks cho
      // dấu này (sừng sau thanh không xếp chồng như stacking V53).
      if (sk === 'horn' && prevIsBaseChar && prevToneKind !== null && prevShapeKind === null) {
        ascentFactor = Math.max(prevClusterBase, 0.87);
        prevShapeKind = 'horn';
        prevIsBaseChar = false;
        continue;
      }
      // V61: sừng là dấu THỨ 2, ngay sau móc rời, trên base trơn HOA O/U
      // (O/U+U+0309+U+031B → 'Ở'/'Ử' gộp): toneOnly móc hoa 1,05× đã max
      // khi móc xử lý (210px @200, thật 207), trong khi sừng+móc gộp =
      // shapeDouble sừng+móc 1,03× (206px, thật 207, d=−1; @40: 42 =
      // thật). Chỉ kích hoạt khi sừng ngay sau móc (kiểm tra cps), base
      // trơn O/U, chưa có hình, không stacking; base thường không đổi
      // (shapeDouble = toneOnly = 0,83×) nên không chạm; cụm fallback
      // đã skip ở nhánh trên nên không tới đây; thanh khác móc (sắc/
      // huyền/ngã) không kích hoạt (giữ 202/194 như cũ — đang đúng).
      if (sk === 'horn' && prevToneKind === 'hook' && prevShapeKind === null && stackShape === null && ci >= 2
        && (cps[ci - 1]!.codePointAt(0) ?? 0) === 0x0309
        && (cps[ci - 2] === 'O' || cps[ci - 2] === 'U')) {
        ascentFactor = Math.max(prevClusterBase, shapeDoubleFactor('horn', true, 'hook', weight));
        prevShapeKind = 'horn';
        prevIsBaseChar = false;
        continue;
      }
      // V64: cụm NFD đơn i/I — thay đóng góp class của cả cụm (chấm i +
      // dấu) bằng hệ số glyph gộp (bảng NFD_SINGLE_II_V64): prevClusterBase
      // là ascent trước cụm (đã ghi ở ký tự gốc), max() giữ các ký tự
      // khác cao hơn trong dòng. Dấu này là dấu duy nhất của cụm nên
      // tiêu thụ rồi xóa; không đi stacking/applyMarks.
      if (pendingSingleII !== null) {
        const f64 = pendingSingleII;
        pendingSingleII = null;
        ascentFactor = Math.max(prevClusterBase, f64);
        if (sk) prevShapeKind = sk;
        if (tone) prevToneKind = tk;
        prevIsBaseChar = false; // V54: dấu thứ 2 trở đi không còn "ngay sau ký tự gốc"
        continue;
      }
      // V66: cụm NFD đơn a/A/o/O/u/U — cùng cơ chế V64 (bảng
      // NFD_SINGLE_6_V66): thay đóng góp class của cả cụm bằng hệ số
      // glyph gộp. Dấu này là dấu duy nhất của cụm nên tiêu thụ rồi
      // xóa; không đi stacking/applyMarks.
      if (pendingSingle6 !== null) {
        const f66 = pendingSingle6;
        pendingSingle6 = null;
        ascentFactor = Math.max(prevClusterBase, f66);
        if (sk) prevShapeKind = sk;
        if (tone) prevToneKind = tk;
        prevIsBaseChar = false;
        continue;
      }
      // V74 (F4): cụm NFD hình+chấm dưới gộp được — thay đóng góp
      // shapeOnly của dấu hình bằng hệ số ký tự gộp (pendingBelowShape,
      // xem khối lookahead). Chỉ tiêu thụ khi dấu hiện tại là dấu hình;
      // dấu chấm dưới (đứng trước/sau hình) qua luật thường để giữ cờ
      // descent như cũ (không consume ở đây — sk null với dấu dưới).
      if (pendingBelowShape !== null && sk !== null) {
        const f74 = pendingBelowShape;
        pendingBelowShape = null;
        ascentFactor = Math.max(prevClusterBase, f74);
        if (sk) prevShapeKind = sk;
        if (tone) prevToneKind = tk;
        prevIsBaseChar = false; // V54: dấu thứ 2 trở đi không còn "ngay sau ký tự gốc"
        continue;
      }
      // V69: cụm NFD đơn dấu dưới — thay đóng góp class của cả cụm
      // bằng hệ số Liberation (cơ chế V64/V66). Dấu này là dấu duy
      // nhất của cụm nên tiêu thụ rồi xóa; KHÔNG đi stacking/applyMarks
      // (applyMarks sẽ max lại 0,745 cho base hoa, phá hệ số mới).
      // V70: descent cũng lấy số Liberation (singleBelowDescMax, làm
      // tròn Math.round) thay cho cờ BVP cũ (chấm dưới 46 / cedilla
      // 52 / ogonek 34 đều sai); chỉ khi helper trả undefined (tổ hợp
      // compose BVP) mới đặt cờ cũ như trước.
      if (pendingSingleBelow !== null) {
        const f69 = pendingSingleBelow;
        pendingSingleBelow = null;
        const f70d = pendingSingleBelowDesc;
        pendingSingleBelowDesc = null;
        ascentFactor = Math.max(prevClusterBase, f69);
        if (f70d !== null) singleBelowDescMax = Math.max(singleBelowDescMax, Math.round(f70d * sizePx));
        else if (code === 0x0327) hasCedilla = true;
        else if (code === 0x0328) hasOgonek = true;
        else hasDotBelow = true;
        if (sk) prevShapeKind = sk;
        if (tone) prevToneKind = tk;
        prevIsBaseChar = false;
        continue;
      }
      // V53: thanh thừa trên base hình+thanh → đỉnh xếp chồng (tổng đo
      // thật, xem stackTotal). Chỉ thanh mới xếp chồng; hình/dưới không.
      // Khi stacking kích hoạt (total > 0) thì THAY THẾ shapeDouble của
      // base bằng tổng xếp chồng (ascentFactor = max(stackBaseOnly,
      // total)) và BỎ applyMarks cho dấu này — nếu không shapeDouble
      // (vd. mũ+sắc 1,135× / mũ+móc 1,17×) sẽ che mất tổng thật
      // (Ế+1 = 1,125×, Ế+móc = 1,125×). Dấu thanh không có below/
      // cedilla/ogonek nên bỏ applyMarks là an toàn.
      let stacked = false;
      if (tone && stackShape !== null && stackToneCode !== null) {
        stackExtras++;
        if (code === 0x0309) stackExtraHook = true;
        const total = stackTotal(stackShape, stackToneCode, stackExtras, stackExtraHook);
        if (total > 0) {
          ascentFactor = Math.max(stackBaseOnly, total);
          stacked = true;
        }
      }
      if (!stacked) applyMarks(prevBaseUpper, shape ? sk : prevShapeKind, tone, shape, below, cedilla, ogonek, tk, false, weight);
      if (sk) prevShapeKind = sk;
      if (tone) prevToneKind = tk;
      prevIsBaseChar = false; // V54: dấu thứ 2 trở đi không còn "ngay sau ký tự gốc"
      continue;
    }
    // Khoảng trắng / ký tự điều khiển: không đóng góp ascent, desc = 0.
    if (code === 0x20 || code < 0x20 || code === 0x7f || code === 0x00a0 || code === 0x200b || code === 0xfeff) {
      hasNonPunct = true;
      prevIsBaseChar = false; // V54
      stackShape = null; stackToneCode = null; stackExtras = 0; stackExtraHook = false; stackBaseLetter = null; stackBaseOnly = 0; // V53: hết cụm stacking
      continue;
    }
    // Dấu câu: ascent/descent theo bảng đo thật (phụ thuộc weight).
    const punctAsc = PUNCT_ASC_V51[ch];
    if (punctAsc) {
      ascentFactor = Math.max(ascentFactor, interpWidthTriplet(punctAsc, weight));
      const punctDesc = PUNCT_DESC_V51[ch];
      if (punctDesc) punctDescMax = Math.max(punctDescMax, Math.round(interpWidthTriplet(punctDesc, weight) * sizePx));
      prevBaseUpper = false;
      prevShapeKind = null;
      prevToneKind = null;
      prevIsBaseChar = false; // V54
      stackShape = null; stackToneCode = null; stackExtras = 0; stackExtraHook = false; stackBaseLetter = null; stackBaseOnly = 0; // V53: hết cụm stacking
      continue;
    }
    hasNonPunct = true;
    // V54: mốc thay thế đóng góp của cụm (sừng rời sau base chỉ có
    // thanh, xem nhánh dấu kết hợp) — ghi trước khi xử lý ký tự gốc.
    prevClusterBase = ascentFactor;
    prevIsBaseChar = true;
    // Cụm NFD fallback (V52-F4): nhìn trước các dấu kết hợp đi kèm chữ
    // gốc này; nếu classifyNfdCluster báo fallback thì áp ascent/descent
    // fallback và BỎ QUA các dấu của cụm (không chạy luật dấu thường —
    // luật đó cho ascent của glyph ghép, trong khi trình duyệt render
    // fallback thấp hơn nhiều, vd. NFD Ế asc thật 37px ở 40px vs ước
    // cũ 46px). Cụm partial/plain đi đường thường (dấu được xử lý ở
    // các vòng lặp sau qua nhánh dấu kết hợp đứng riêng).
    {
      let j = ci + 1;
      while (j < cps.length) {
        const cj = cps[j]!.codePointAt(0) ?? 0;
        if (cj >= 0x0300 && cj <= 0x036f) j++;
        else break;
      }
      if (j > ci + 1) {
        const marks = cps.slice(ci + 1, j).map((m) => m.codePointAt(0) ?? 0);
        const info = classifyNfdCluster(ch, marks, weight);
        if (info.kind === 'fallback') {
          const nfd0 = ch.normalize('NFD');
          const baseLetter0 = nfd0[0] ?? '';
          const baseUpper0 = baseLetter0 === baseLetter0.toUpperCase() && baseLetter0 !== baseLetter0.toLowerCase();
          // V54: lấy hệ số ứng viên trước rồi mới max() — để ghi nhận
          // cụm fallback móc nào đang là max (hookFallbackFactor, dùng
          // cho HOOK_FALLBACK_BOOST_V54 ở cuối hàm).
          let fbFactor: number | undefined;
          // V59: mô hình xếp chồng thành phần cho cụm base trơn + 2 dấu
          // trên ở chế độ compose (xem nfdStackAscFactor) — thắng hệ số
          // fallback nhóm cũ; chỉ khi base là chữ trơn (NFD dài 1) và
          // cụm đúng 2 dấu. Cụm này KHÔNG ghi hookFallbackFactor (mô
          // hình đã khớp @40 trong dung sai, boost móc sẽ làm thừa).
          const stackFactor = nfd0.length === 1 ? nfdStackAscFactor(baseLetter0, marks) : undefined;
          // V61: mô hình Liberation cho cụm fallback base trơn + 2 dấu trên
          // (xem nfdLiberationAscFactor) — thắng hệ số fallback nhóm cũ;
          // chỉ khi base là chữ trơn (NFD dài 1) và cụm đúng 2 dấu. Cụm này
          // KHÔNG ghi hookFallbackFactor (mô hình đã khớp, boost móc sẽ
          // làm thừa — giống quy ước của stackFactor).
          // CHỈ ở weight 400: mô hình đo trên Liberation Regular; đo thật
          // @200 w600 cho thấy browser resolve fallback khác hẳn (vd.
          // a+grave+acute thật 147px thay vì 184px — acute không xếp
          // chồng), est mới tệ hơn luật cũ theo mean|d| (9,45 vs 7,57)
          // nên không ngoại suy sang weight khác (xem f4-verdict.md §6).
          const libFactor = nfd0.length === 1 && weight === 400 ? nfdLiberationAscFactor(baseLetter0, marks, sizePx) : undefined;
          // V63: mô hình BVP-native cho cụm i/I xếp chồng native (xem
          // nfdBvpNativeAscFactor) — thắng cả stackFactor/libFactor trên
          // tập native của nó (46 hàng i/I; held-out split-half 0 xấu cả
          // 2 chiều). Chỉ khi base trơn + đúng 2 dấu + weight 400; cụm
          // này KHÔNG ghi hookFallbackFactor (mô hình đã khớp).
          const bvpFactor = nfd0.length === 1 && weight === 400 ? nfdBvpNativeAscFactor(baseLetter0, marks, sizePx) : undefined;
          if (bvpFactor !== undefined) {
            fbFactor = bvpFactor;
          } else if (stackFactor !== undefined) {
            fbFactor = stackFactor;
          } else if (libFactor !== undefined) {
            fbFactor = libFactor;
          } else if (info.ascFactor !== undefined) {
            fbFactor = info.ascFactor;
          } else {
            // V68 (F4): không có dấu trên (vd. 2 dấu dưới) — ascent =
            // ascent của base NHƯ ĐƯỢC RENDER, không phải ascent hình
            // học BVP của base trơn. Đo tươi (probe-v68-fbfloor*,
            // preload đúng weight, 54 base × 3 combo × 6 weight × 2 cỡ
            // + precomposed/latin-ext + ced/ogo trùng dấu):
            // - Cụm fallback chỉ có dấu dưới render TOÀN CỤM bằng
            //   Liberation Sans (realAsc == libAsc trên 1296/1296 hàng
            //   dot+ogo/dot+ced + 352/352 ced+ced/ogo+ogo/ced+ogo/
            //   ogo+ced + 96/96 pre+ogo + 96/96 latin-ext+ogo), TRỪ 2
            //   trường hợp shaper giữ được base BVP (dấu thừa trùng
            //   dấu đã có trong base): (a) base trơn + toàn dấu chấm
            //   dưới trùng nhau trên nguyên âm a/e/i/o/u/y (ạ/ẹ/ị/ọ/ụ/ỵ
            //   compose được) hoặc Đ/đ (có anchor chấm dưới); (b) base
            //   gộp sẵn chỉ có dấu dưới + dấu thừa toàn trùng 1 dấu
            //   dưới đã có trong base (vd. 'ạ'+chấm dưới vẫn BVP 108,
            //   trong khi 'Ạ'+ogo thật 138 = Liberation, không phải
            //   148 BVP). Mọi trường hợp khác → hệ số = yMax
            //   Liberation của base (lib-ymax.json, upm 2048): hoa
            //   phẳng 0,688→0,69, hoa tròn C/G/O/Q/S 0,698→0,70,
            //   ascender+i/j 0,7246→0,725, t 0,6465→0,65, thấp 540
            //   0,538→0,54, thấp 530 0,528→0,53. Hệ số đơn phẳng mọi
            //   weight (real @200/@40 phẳng, chỉ ±1px hinting
            //   Regular/Bold ở vài base) và khớp cả 2 cỡ trong ±1
            //   (vd. hoa phẳng: 0,69×200+0,3=138, 0,69×40+0,3=28).
            // - Nhánh BVP giữ hệ số hình học BVP của base trơn, với 2
            //   sửa theo yMax đo được: u/y 0,53 (nhóm 530 như V67),
            //   đ 0,76 (yMax 0,76, không phải triplet ascender).
            const baseMarks0: number[] = [];
            for (let k = 1; k < nfd0.length; k++) baseMarks0.push(nfd0.codePointAt(k) ?? 0);
            const DOT_BELOW = 0x0323;
            // Vòng lặp thường (không dùng .every — TS 5.5 suy predicate
            // từ mm === DOT_BELOW rồi hẹp baseMarks0 thành 803[]).
            let baseAllDot = baseMarks0.length > 0;
            for (const mm of baseMarks0) if (mm !== DOT_BELOW) { baseAllDot = false; break; }
            // V72 (F4): điều kiện (b) thu hẹp — chỉ khi mọi dấu trong
            // base đều là CHẤM dưới (trước đây mọi dấu dưới đều giữ
            // BVP, sai pre+ced/pre+ogo: Ç/Ş/Ţ/ţ/Ǫ/į thật = libAsc,
            // nhánh else cho đúng 0,70/0,69/0,65/0,725; đo tươi
            // probe-v72-task2b: ģ+ced 154/157, ḑ+ced 145, Ḑ/Ņ+ced 138
            // cũng khớp nhánh else).
            const bvpStays =
              (nfd0.length === 1 && marks.length >= 2 && marks.every((mm) => mm === DOT_BELOW)
                && 'aeiouyAEIOUYĐđ'.includes(baseLetter0))
              || (nfd0.length > 1 && baseAllDot
                && marks.length >= 1 && marks.every((mm) => baseMarks0.includes(mm)));
            if (bvpStays) {
              // V72 (F4): base gộp sẵn chỉ có chấm dưới + dấu thừa
              // trùng chấm → đỉnh = đỉnh ký tự gộp (bảng V69 đo tươi:
              // ḍ/ḷ/ḥ/ḅ/ḳ 0,725, ṭ 0,65, Ẉ/Ẓ 0,69; ṣ/ṇ/ṃ/ṛ KHÔNG có
              // trong bảng nên vẫn rơi về 0,54 như cũ — thật 109).
              const f69b = SINGLE_BELOW_PRECOMP_ASC_V69[ch];
              if (f69b !== undefined) fbFactor = typeof f69b === 'number' ? f69b : interpStepPair(f69b, weight);
              else if (baseLetter0 === 't' || ch === 'ţ') fbFactor = fAt([0.665, 0.665, 0.66], weight);
              else if (baseLetter0 === 'i' || baseLetter0 === 'j' || ch === 'ı') fbFactor = fAt([0.74, 0.755, 0.79], weight);
              else if (baseLetter0 === 'đ') fbFactor = 0.76; // V68: chỉ đ tới được đây (ascender duy nhất trong tập BVP); yMax BVP 0,76
              else if (baseUpper0) fbFactor = 0.745;
              else if (baseLetter0 === 'u' || baseLetter0 === 'y') fbFactor = 0.53; // V68: nhóm yMax-530
              else if (/\p{L}/u.test(baseLetter0)) fbFactor = 0.54;
            } else {
              // V68: 'g' + cedilla compose thành 'ģ' (Latvian comma-above
              // — dấu nằm TRÊN vì descender g chiếm chỗ dưới, đỉnh bước
              // [0,77, 0,785]: thật 154 @200 w≤500 / 157 w≥600, 32/33 @40)
              // TRỪ khi ogonek đứng trước cedilla chặn compose (g+ogo+ced
              // thật 108 = Liberation g thường; dot+ced / ced+dot /
              // ced+ced / ced+ogo đều tall 154/157). Đo tươi
              // probe-v68-cedilla (2 weight × 2 cỡ × 5 thứ tự dấu).
              const cedIdx = marks.indexOf(0x0327);
              const gCedillaTall = baseLetter0 === 'g' && cedIdx >= 0 && !marks.slice(0, cedIdx).includes(0x0328);
              if (gCedillaTall) fbFactor = interpStepPair([0.77, 0.785], weight);
              else if (baseLetter0 === 't' || ch === 'ţ') fbFactor = 0.65;
              else if (baseLetter0 === 'i' || baseLetter0 === 'j' || ch === 'ı') fbFactor = 0.725;
              else if (ASCENDERS.includes(baseLetter0) || ASCENDERS.includes(ch)) fbFactor = 0.725;
              else if (baseUpper0) fbFactor = 'CGOQS'.includes(baseLetter0) || 'CGOQS'.includes(ch) ? 0.70 : 0.69;
              else if ('uvwxyz'.includes(baseLetter0)) fbFactor = 0.53;
              else if (/\p{L}/u.test(baseLetter0)) fbFactor = 0.54;
            }
          }
          if (fbFactor !== undefined) {
            ascentFactor = Math.max(ascentFactor, fbFactor);
            if (stackFactor === undefined && libFactor === undefined && bvpFactor === undefined && info.hookTone) hookFallbackFactor = Math.max(hookFallbackFactor, fbFactor);
          }
          if (info.hasBelow) hasFallbackBelow = true;
          if (info.diaBelow) hasFallbackBelowDia = true; // V53: umlaut + chấm dưới → desc ceil(0,23×)
          if (DESCENDERS.includes(baseLetter0) || DESCENDERS.includes(ch)) descenderFactor = Math.max(descenderFactor, descenderFactorFor(baseLetter0, weight) ?? descenderFactorFor(ch, weight) ?? 0);
          if (X_SET.includes(ch)) hasX = true;
          if (ROUND_BOTTOM_V58.includes(baseLetter0) || ROUND_BOTTOM_V58.includes(ch)) hasRoundBottom = true; // V58: cụm fallback trên base tròn cũng có overshoot 2px @200
          // prev* cho dấu kết hợp đứng riêng sau cụm (sau khoảng trắng):
          // lấy hình/thanh cuối cùng của cụm.
          prevBaseUpper = baseUpper0;
          const allMarks: number[] = [];
          for (let k = 1; k < nfd0.length; k++) allMarks.push(nfd0.codePointAt(k) ?? 0);
          for (const m of marks) allMarks.push(m);
          // V71 (F4): descent cụm 2+ dấu dưới xếp chồng (Liberation) —
          // hệ số theo (chữ gốc NFD, toàn bộ dấu dưới, weight); max ở
          // cuối hàm như singleBelowDescMax. Chỉ khi mọi dấu (base +
          // thừa) đều là dot/ced/ogo và tổng ≥ 2; cụm có dấu dưới khác
          // (0331/0330) hoặc dấu trên đi kèm giữ luật cũ.
          const f71d = nfdDoubleBelowDescFactor(baseLetter0, allMarks, weight);
          if (f71d !== undefined) doubleBelowDescMax = Math.max(doubleBelowDescMax, Math.round(f71d * sizePx));
          for (const m of allMarks) {
            const sk = shapeKindOf(m);
            if (sk) prevShapeKind = sk;
            if (NFD_TONE.has(m)) prevToneKind = toneKindOf(m);
          }
          ci = j - 1; // bỏ qua các dấu của cụm
          stackShape = null; stackToneCode = null; stackExtras = 0; stackExtraHook = false; stackBaseLetter = null; stackBaseOnly = 0; // V53: cụm fallback không stacking
          continue;
        }
        // V64: cụm NFD ĐƠN i/I (base trơn + đúng 1 dấu trên, không
        // fallback — vòng đi nhánh fallback trên nên không tới đây) —
        // ghi nhận hệ số glyph gộp để nhánh dấu kết hợp áp thay cho
        // luật class (xem NFD_SINGLE_II_V64). Chỉ weight 400 (bảng đo
        // ở w400, như mô hình Liberation/BVP); base gộp sẵn (nfd0 dài
        // > 1, vd. 'í' + thanh thừa) không phải cụm đơn nên không áp.
        // V67: i/I GIỮ NGUYÊN w400-only (không chạm pin i/I); chỉ
        // cụm 6 base mở sang bảng theo weight (xem dưới).
        if (marks.length === 1) {
          const nfd0 = ch.normalize('NFD');
          if (nfd0.length === 1) {
            const m0 = marks[0]!;
            if ((nfd0[0] === 'i' || nfd0[0] === 'I') && (NFD_TONE.has(m0) || NFD_SHAPE.has(m0))) {
              if (weight === 400) pendingSingleII = nfdSingleIIFactor(nfd0[0], m0, sizePx) ?? null;
            } else if ((nfd0[0] === 'a' || nfd0[0] === 'A' || nfd0[0] === 'o' || nfd0[0] === 'O' || nfd0[0] === 'u' || nfd0[0] === 'U') && (NFD_TONE.has(m0) || NFD_SHAPE.has(m0))) {
              // V67: cụm NFD ĐƠN a/A/o/O/u/U — bảng theo weight
              // (NFD_SINGLE_6_BY_WEIGHT_V67: 300/400/500/600/700/900;
              // weight khác → undefined → luật class cũ).
              pendingSingle6 = nfdSingle6Factor(nfd0[0], m0, sizePx, weight) ?? null;
            } else if (NFD_BELOW.has(m0)) {
              // V69: cụm NFD ĐƠN dấu dưới — hệ số Liberation
              // (nfdSingleBelowFactor); undefined (tổ hợp compose BVP)
              // → luật class cũ.
              pendingSingleBelow = nfdSingleBelowFactor(nfd0[0], m0, weight) ?? null;
              // V70: descent Liberation cùng cụm (nfdSingleBelowDesc-
              // Factor); undefined → giữ cờ descent BVP cũ.
              pendingSingleBelowDesc = nfdSingleBelowDescFactor(nfd0[0], m0, weight) ?? null;
            }
          }
        }
        // V74 (F4): cụm NFD base trơn + đúng 2 dấu (1 hình + 1 chấm
        // dưới U+0323, không thanh) gộp được thành ký tự gộp sẵn —
        // đỉnh thật = đỉnh ký tự gộp (BELOW_SHAPE_ASC_V74, đo tươi
        // probe-v74-task2: NFD a+circ+dot khớp hệt precomp ậ 155/157,
        // cả 2 thứ tự dấu). Chỉ khi classifyNfdCluster báo plain (đã
        // compose được 1 ký tự) và (base, hình) có trong bảng; cụm
        // không gộp được (e+breve+dot, u+mũ+dot render Liberation)
        // rơi về fallback ở trên nên không tới đây. Dấu hình tiêu thụ
        // pending ở nhánh dấu kết hợp; dấu chấm dưới qua luật thường.
        if (marks.length === 2 && info.kind === 'plain') {
          const nfd0 = ch.normalize('NFD');
          if (nfd0.length === 1) {
            const hasDot = marks.includes(0x0323);
            const shapeMark = marks.find((m) => NFD_SHAPE.has(m));
            const hasTone = marks.some((m) => NFD_TONE.has(m));
            if (hasDot && shapeMark !== undefined && !hasTone) {
              pendingBelowShape = belowShapeAscFactor(nfd0[0] ?? '', shapeKindOf(shapeMark), weight) ?? null;
            }
          }
        }
      }
    }
    // ø/Ø và ký tự đặc biệt: hệ số riêng đo thật (xem ASCENT_SPECIAL).
    // V52 (F4): ø [0,6, 0,6, 0,6] → [0,58, 0,58, 0,58]; Ø 0,7656 →
    // 0,761 (coordinate descent 11.805 rows, c=0,3).
    // V69 (F4): ø [0,58, 0,58, 0,57] — yMax BVP giảm theo weight
    // (fontTools 0,579→0,567; đo tươi probe-v69-ostroke-mid, 7 cỡ ×
    // 6 weight: thật @200 = 116/115/114 ở w300/w400–600/w700–900;
    // 0,58 phẳng cũ xấu 4/84 — w700/w900 @200 d=−2, w900 @80/@160
    // d=−2; [0,58, 0,58, 0,57] → 0 xấu, max|d| = 1 ở cả 7 cỡ).
    if (ch === 'ø') {
      ascentFactor = Math.max(ascentFactor, fAt([0.58, 0.58, 0.57], weight));
      hasSlashO = true;
    } else if (ch === 'Ø') {
      ascentFactor = Math.max(ascentFactor, fAt([0.761, 0.761, 0.761], weight));
      hasSlashCapO = true;
    }
    const specialAsc = ASCENT_SPECIAL[ch];
    if (specialAsc) ascentFactor = Math.max(ascentFactor, fAt(specialAsc, weight));
    const nfd = ch.normalize('NFD');
    const base = nfd[0] ?? '';
    const baseUpper = base === base.toUpperCase() && base !== base.toLowerCase();
    // Chữ thường có ascender — kiểm tra cả chữ gốc NFD lẫn chữ gộp
    // (V51: 'ł'/'þ' atomic không phân rã NFD nên phải kiểm tra cả ch).
    // V52 (F4): TÁCH 't' và 'i'/'j' khỏi class ascender — đo thật 200px
    // (measure-ascenders-v52.mjs): 't'/'ţ' chỉ 0,665× (ngắn hẳn so với
    // b/d/f/h/k/l 0,76×; 'ţ' từng là lỗi ascent lớn nhất màn hình, +26px
    // ở 200px), 'i'/'j' [0,74, 0,755, 0,79] (phụ thuộc weight), còn lại
    // GIỮ V51 [0,775, 0,77, 0,79] — descent đề xuất [0,755, 0,75, 0,77]
    // nhưng gain ≈ 0 (mean không đổi, bad1 −4) và phá 2 ca HEIGHT −1px
    // ('đ', 'hello world'), nên revert (screen-v52d).
    // V68 (F4): triplet V51 SAI trên chữ trơn đo trực tiếp — fontTools
    // yMax BVP: b/d/h/k/l/đ 0,76 phang, f 0,77 phang (mọi weight);
    // probe preload đúng (scratch/plain-asc-v68.json, 7 cỡ × 6 weight):
    // b/d/h/k/l/đ thật 152 @200 phang mọi weight (triplet ước 154–158,
    // xấu 25–26/42 mỗi chữ, d=−2..−6), f thật 154–155 (xấu 7/42 ở
    // w700/900); hệ số phẳng 0,76/0,77 → 0 xấu, max|d| = 1 ở cả 7 cỡ.
    // V52 đo đúng 0,76× nhưng giữ triplet V51 — nay sửa theo số đo.
    // 'ł'/'þ' chưa đo riêng, giữ cùng nhóm 0,76 (cùng chiều cao ascender).
    // Số (đo 0,75×) cao hơn chữ thấp x-height (0,54×).
    // V65: mốc trước nhánh ascender chữ gốc — để thay toàn bộ đóng góp
    // của ký tự gộp sẵn đơn i/I (xem khối V65 sau precompAsc).
    const beforeChar = ascentFactor;
    if (base === 't' || ch === 'ţ') ascentFactor = Math.max(ascentFactor, fAt([0.665, 0.665, 0.66], weight));
    else if (base === 'i' || base === 'j' || ch === 'ı') ascentFactor = Math.max(ascentFactor, fAt([0.74, 0.755, 0.79], weight));
    else if (base === 'f') ascentFactor = Math.max(ascentFactor, 0.77);
    else if (ASCENDERS.includes(base) || ASCENDERS.includes(ch)) ascentFactor = Math.max(ascentFactor, 0.76);
    else if (ch >= '0' && ch <= '9') ascentFactor = Math.max(ascentFactor, 0.75);
    let tone = false;
    let shape = false;
    let below = false;
    let cedilla = false;
    let ogonek = false;
    let shapeKind: ShapeKind = null;
    let toneKind: ToneKind = null;
    let toneCode: number | null = null;
    for (let i = 1; i < nfd.length; i++) {
      const c = nfd.codePointAt(i) ?? 0;
      if (NFD_TONE.has(c)) { tone = true; toneKind = toneKindOf(c); toneCode = c; }
      else if (NFD_SHAPE.has(c)) { shape = true; shapeKind = shapeKindOf(c); }
      else if (NFD_BELOW.has(c)) { if (c === 0x0328) ogonek = true; else if (c === 0x0327) cedilla = true; else below = true; }
    }
    // V55: ký tự gộp sẵn đa dấu có descent đo riêng (DESC_PRECOMPOSED_
    // MULTI_V55) — không bật cờ dấu dưới thường (sâu hơn thật 16–22px @200).
    const precompDesc = DESC_PRECOMPOSED_MULTI_V55[ch];
    if (precompDesc !== undefined) {
      below = false; cedilla = false; ogonek = false;
      // V57: hệ số nặng (w≥600) cho 6 ký tự dấu dưới (xem
      // DESC_PRECOMPOSED_MULTI_HEAVY_V57) — nhẹ giữ nguyên nên w400
      // byte-identical.
      const heavyDesc = DESC_PRECOMPOSED_MULTI_HEAVY_V57[ch];
      const descFactor = heavyDesc !== undefined ? interpStepPair([precompDesc, heavyDesc], weight) : precompDesc;
      precompDescMax = Math.max(precompDescMax, Math.round(descFactor * sizePx));
    }
    // V70 (F4): ký tự gộp sẵn dấu dưới render Liberation
    // (SINGLE_BELOW_PRECOMP_DESC_V70, 38 ký tự) — descent = độ sâu
    // Liberation theo chữ gốc NFD (nfdSingleBelowDescFactor), làm tròn
    // Math.round như V55; KHÔNG bật cờ chấm dưới/cedilla/ogonek
    // thường (ceil BVP 46/52/34 sai). Ký tự gộp sẵn dấu dưới khác
    // (ç/ş/ţ/ą/ę/į/ų…) render BVP nên giữ luật cũ.
    if (nfd.length === 2 && SINGLE_BELOW_PRECOMP_DESC_V70.has(ch)) {
      below = false; cedilla = false; ogonek = false;
      const m70 = nfd.codePointAt(1) ?? 0;
      const f70 = nfdSingleBelowDescFactor(base, m70, weight);
      if (f70 !== undefined) precompDescMax = Math.max(precompDescMax, Math.round(f70 * sizePx));
    }
    // V53: ogonek trên base e/U (ę/Ų) sâu hơn nhóm còn lại; trạng thái
    // stacking chỉ đặt khi base gộp sẵn có cả hình + thanh (mũ/breve/sừng).
    // V54: tách U (Ų) khỏi e (ę) — chỉ w900 khác nhau (0,20 vs 0,195).
    if (ogonek && base === 'e') hasOgonekE = true;
    if (ogonek && base === 'U') hasOgonekU = true;
    if (shape && tone && (shapeKind === 'circumflex' || shapeKind === 'breve' || shapeKind === 'horn')) {
      stackShape = shapeKind; stackToneCode = toneCode; stackExtras = 0; stackExtraHook = false;
      stackBaseLetter = base;
      // Ascent trước khi áp shapeDouble của base (= max các ký tự trước
      // + hệ số chữ gốc + hệ số hình đơn) — dùng để reset khi stacking
      // kích hoạt (xem nhánh dấu kết hợp).
      stackBaseOnly = Math.max(ascentFactor, shapeOnlyFactor(shapeKind, baseUpper, weight));
    } else {
      stackShape = null; stackToneCode = null; stackExtras = 0; stackExtraHook = false; stackBaseLetter = null; stackBaseOnly = 0;
    }
    // Chữ thấp = base là chữ cái, không hoa, không tone/shape (vd. a/c/e).
    // V51: 'ị'/'ł' trước đây ước asc 22px vì kiểm tra ascender bằng ký tự
    // gộp thay vì base NFD ('ị' base 'i' là ascender → thật 31px).
    const isLowLetter = !tone && !shape && !baseUpper && /\p{L}/u.test(base);
    const beforeMarks = ascentFactor; // V53: để áp lại special sau applyMarks
    applyMarks(baseUpper, shapeKind, tone, shape, below, cedilla, ogonek, toneKind, isLowLetter, weight);
    // V74 (F4): ký tự gộp sẵn hình+chấm dưới (không thanh) — thay đóng
    // góp shapeOnly của chính ký tự này bằng hệ số đo tươi
    // (BELOW_SHAPE_ASC_V74). Chỉ khi chấm dưới là U+0323 trong NFD của
    // chính ký tự (không phải cedilla/ogonek — chúng không đặt below;
    // cũng không có ký tự nào hình+macron-below/tilde-below trong
    // sweep) và không có thanh. max(beforeMarks, f) giữ đỉnh các ký tự
    // trước đó trong dòng như khối special/V55 bên dưới.
    if (shape && !tone && nfd.includes('\u0323')) {
      const bsf = belowShapeAscFactor(base, shapeKind, weight);
      if (bsf !== undefined) ascentFactor = Math.max(beforeMarks, bsf);
    }
    // V53: special đo thật (ASCENT_SPECIAL) thắng hệ số class — vd. 'š'
    // class caron thường 0,77× > special 0,745× nên max() thường bị class
    // đè (š @120 est 93 vs thật 89); áp lại special sau applyMarks để
    // thay thế phần đóng góp của class (beforeMarks đã chứa special).
    if (specialAsc) ascentFactor = Math.max(beforeMarks, fAt(specialAsc, weight));
    // V54: ký tự gộp sẵn hình vòng/macron/caron/chấm + thanh (Ǻ/Ḗ/ḗ/ǻ…)
    // dùng mô hình H(shape, base) thay cho shapeDoubleFactor (đo tươi
    // @200 w400: Ǻ thật 182px vs shapeDouble 226px; Ḗ thật 180px vs
    // 206px; ḗ thật 175px vs 160px; ǻ thật 182px vs 180px). Chỉ áp khi
    // không có dấu dưới (hình+thanh+dưới giữ luật nén shapeOnly V53,
    // chưa đo cho 4 hình này). toneCode chỉ dùng cho 2 ngoại lệ vòng
    // A/a + huyền (như mô hình H trong nfdFallbackAscFactor).
    if (tone && shapeKind && (shapeKind === 'ring' || shapeKind === 'macron' || shapeKind === 'caron' || shapeKind === 'dot') && !below) {
      const h = nfdShapeHeight(shapeKind, base);
      if (h !== undefined) {
        let v = h;
        if (toneKind === 'hook') v = h + nfdHookDelta(shapeKind, base, h);
        else if (toneKind === 'tilde') v = nfdTildeValue(shapeKind, base, h);
        else if (shapeKind === 'ring' && base === 'A' && toneCode === 0x0300) v = 0.9;
        else if (shapeKind === 'ring' && base === 'a' && toneCode === 0x0300) v = 0.9195;
        ascentFactor = Math.max(beforeMarks, v);
      }
    }
    // V55: ký tự gộp sẵn đa dấu Latin Extended — ascent tra bảng đo thật
    // (ASCENT_PRECOMPOSED_MULTI_V55), thay đóng góp class/H của chính ký
    // tự này (beforeMarks giữ phần các ký tự trước + ascender chữ gốc).
    const precompAsc = ASCENT_PRECOMPOSED_MULTI_V55[ch];
    if (precompAsc !== undefined) {
      // V57: hệ số theo weight — triplet (Ṻ/ṻ tăng đều) hoặc cặp bước
      // nhẹ/nặng (nhảy ở ngưỡng 500/600); nhẹ = đúng giá trị V55 nên
      // w≤500 byte-identical. Ghi nhận hệ số đã điều chỉnh cho snap
      // boost (chỉ khi ký tự này thuộc TABLE_SNAP_CHARS_V56).
      let v = precompAsc;
      const trip = ASCENT_PRECOMPOSED_MULTI_TRIPLET_V57[ch];
      if (trip) v = interpWidthTriplet(trip, weight);
      else {
        const heavyAsc = ASCENT_PRECOMPOSED_MULTI_HEAVY_V57[ch];
        if (heavyAsc !== undefined) v = interpStepPair([precompAsc, heavyAsc], weight);
      }
      ascentFactor = Math.max(beforeMarks, v);
      if (TABLE_SNAP_CHARS_V56.has(ch)) snapBoostFactor = Math.max(snapBoostFactor, v);
    }
    // V65: ký tự gộp sẵn ĐƠN i/I ('í'/'ī'/'Ĭ'…) — dấu THAY chấm i/I
    // (glyph gộp) nên đỉnh = đỉnh glyph gộp, không phải max(chấm i
    // 0,755×, luật class) như trước (vd. 'Ĭ' thật 175, est cũ 194;
    // 'ī' thật 140, est cũ 151; 'Ǐ' thật 176, est cũ 195). Áp cùng
    // bảng NFD_SINGLE_II_V64 qua nfdSingleIIFactorPrecomp (trừ İ
    // dùng giá trị BVP — xem helper). Chỉ base trơn i/I + đúng 1 dấu
    // trên (NFD dài 2, không dấu dưới — dấu dưới/kép không có trong
    // bảng nên factor undefined → không đổi), weight 400 (bảng đo ở
    // w400, như đường NFD V64). beforeChar (trước nhánh ascender)
    // thay TOÀN BỘ đóng góp của ký tự — dùng beforeMarks sẽ giữ
    // 0,755× của chấm i và không sửa được gì. Vòng không có trong
    // bảng nên i/I+vòng giữ luật cũ (F4-120 pin không đổi).
    if (weight === 400 && nfd.length === 2 && (base === 'i' || base === 'I')) {
      const m65 = nfd.codePointAt(1) ?? 0;
      const f65 = nfdSingleIIFactorPrecomp(base, m65, sizePx);
      if (f65 !== undefined) ascentFactor = Math.max(beforeChar, f65);
    }
    // V66: ký tự gộp sẵn ĐƠN a/A/o/O/u/U — cùng cơ chế V65: dấu thay
    // hình gốc (glyph gộp) nên đỉnh = đỉnh glyph gộp, không phải
    // max(hình gốc, luật class) (vd. 'Ă' thật 192, est cũ 194; 'Ư'
    // thật 169, est cũ 194; 'ơ' thật 129, est cũ 151). Áp bảng
    // NFD_SINGLE_6_V66 qua nfdSingle6FactorPrecomp — 8 ô NFD≠NFC
    // dùng giá trị glyph NFC BVP (xem helper), 64 ô còn lại NFD==NFC
    // nên dùng chung bảng. Chỉ base trơn a/A/o/O/u/U + đúng 1 dấu
    // trên (NFD dài 2, không dấu dưới). V67: bảng theo weight
    // (NFD_SINGLE_6_PRECOMP_BY_WEIGHT_V67; weight ngoài 6 mức đã đo
    // → factor undefined → luật cũ). beforeChar thay
    // TOÀN BỘ đóng góp của ký tự (như V65).
    if (nfd.length === 2 && (base === 'a' || base === 'A' || base === 'o' || base === 'O' || base === 'u' || base === 'U')) {
      const m66 = nfd.codePointAt(1) ?? 0;
      const f66 = nfdSingle6FactorPrecomp(base, m66, sizePx, weight);
      if (f66 !== undefined) ascentFactor = Math.max(beforeChar, f66);
    }
    // V69 (F4): ký tự gộp sẵn dấu dưới render Liberation (đo tươi
    // probe-v69-cedilla-all + probe-v69-cedilla-supp, 12/12 hàng
    // real==lib mỗi ký tự) — đỉnh = yMax Liberation của chữ gốc
    // (SINGLE_BELOW_PRECOMP_ASC_V69; 'ģ' bước [0,77, 0,785] như ngoại
    // lệ floor V68). Chỉ các ký tự đã đo trong bảng; ký tự gộp sẵn
    // dấu dưới khác (ç/Ç/ą/ę/į/ş/ţ/Ų…) render BVP nên giữ luật cũ.
    // beforeChar thay TOÀN BỘ đóng góp của ký tự (như V65/V66).
    if (nfd.length === 2) {
      const f69pre = SINGLE_BELOW_PRECOMP_ASC_V69[ch];
      if (f69pre !== undefined) {
        const v69 = typeof f69pre === 'number' ? f69pre : interpStepPair(f69pre, weight);
        ascentFactor = Math.max(beforeChar, v69);
      }
    }
    // Descender — kiểm tra cả chữ gốc NFD lẫn chữ gộp ('þ' atomic).
    if (DESCENDERS.includes(base) || DESCENDERS.includes(ch)) descenderFactor = Math.max(descenderFactor, descenderFactorFor(base, weight) ?? descenderFactorFor(ch, weight) ?? 0);
    if (X_SET.includes(ch)) hasX = true;
    if (ROUND_BOTTOM_V58.includes(base) || ROUND_BOTTOM_V58.includes(ch)) hasRoundBottom = true; // V58: overshoot đáy tròn (kiểm tra cả base NFD)
    prevBaseUpper = baseUpper;
    prevShapeKind = shapeKind;
    prevToneKind = toneKind;
  }
  // Descent = max các thành phần, mỗi thành phần làm tròn RIÊNG theo kiểu
  // đã đo (Chromium làm tròn từng glyph rồi mới lấy max — vd. ở 6px,
  // chấm dưới ceil(0,215×6)=2 trong khi descender round(0,21×6)=1):
  //  chấm dưới ceil [0,215, 0,227, 0,26] (V52: 0,23 → 0,227 ở w400);
  //  cedilla ceil [0,255, 0,26, 0,26] (V52: [0,26, 0,265, 0,265] → mới);
  //  ogonek ceil theo nhóm (V53): ę/Ų [0,17, 0,18, 0,195], còn lại
  //  [0,165, 0,17, 0,195] (đo 200px: ę/Ų w400 0,18×, ą/Ę w300 0,165×);
  //  descender round [0,21, 0,21, 0,215];
  //  ø round [0,05, 0,05, 0,04], Ø round 0,025; X-set max(1, round(0,01×));
  //  dấu câu round theo triplet (vd. ',' 0,125×, '(' 0,20×).
  //  fallback NFD có dấu dưới round(0,15×) (V52, đo thật).
  // V52 (F4): sàng lọc lại trên 11.805 rows (size ≤ 120px, screen-v52/
  // screen-v52b) — dot 0,227 + ced mới cho mean|d| = 0,078, bad (>1px) =
  // 27, exact = 10.907/11.805 (V51: 0,100/29/10.651). Tiền đề V51 về
  // 'Ệ' ceil(0,236×99)=24 vs thật 23 là SAI — đo lại: desc thật 24 =
  // ceil đúng, thủ phạm là ascent (shapeU_circumflex 0,98 → 0,97).
  // Desc âm (chuỗi toàn dấu câu như "'": thật −21px ở 40px) chỉ giữ khi
  // chuỗi KHÔNG có ký tự nào khác — nếu có chữ/số/khoảng trắng thì desc
  // tối thiểu 0 (bbox của chữ đó chạm baseline).
  let descent = 0;
  let hasDescFlag = false; // có thành phần descent từ chữ/dấu (khác dấu câu)
  if (hasDotBelow) { descent = Math.max(descent, Math.ceil(interpWidthTriplet([0.215, 0.227, 0.26], weight) * sizePx)); hasDescFlag = true; }
  if (hasCedilla) { descent = Math.max(descent, Math.ceil(interpWidthTriplet([0.255, 0.26, 0.26], weight) * sizePx)); hasDescFlag = true; }
  // V70 (F4): descent Liberation của cụm đơn dấu dưới (đã làm tròn
  // Math.round trong khối pending/precomp — max như các thành phần
  // khác; không qua ceil BVP).
  if (singleBelowDescMax > 0) { descent = Math.max(descent, singleBelowDescMax); hasDescFlag = true; }
  // V71 (F4): descent Liberation của cụm 2+ dấu dưới xếp chồng (đã
  // làm tròn Math.round trong nhánh fallback — max như các thành phần
  // khác; không qua ceil BVP).
  if (doubleBelowDescMax > 0) { descent = Math.max(descent, doubleBelowDescMax); hasDescFlag = true; }
  if (hasFallbackBelow) { descent = Math.max(descent, Math.round(0.15 * sizePx)); hasDescFlag = true; }
  if (hasFallbackBelowDia) { descent = Math.max(descent, Math.ceil(0.23 * sizePx)); hasDescFlag = true; }
  if (hasOgonekU) { descent = Math.max(descent, Math.ceil(interpWidthTriplet([0.17, 0.18, 0.2], weight) * sizePx)); hasDescFlag = true; }
  else if (hasOgonekE) { descent = Math.max(descent, Math.ceil(interpWidthTriplet([0.17, 0.18, 0.195], weight) * sizePx)); hasDescFlag = true; }
  else if (hasOgonek) { descent = Math.max(descent, Math.ceil(interpWidthTriplet([0.165, 0.17, 0.195], weight) * sizePx)); hasDescFlag = true; }
  if (descenderFactor > 0) { descent = Math.max(descent, Math.round(descenderFactor * sizePx)); hasDescFlag = true; }
  if (hasSlashO) { descent = Math.max(descent, Math.round(interpWidthTriplet([0.05, 0.05, 0.04], weight) * sizePx)); hasDescFlag = true; }
  if (hasSlashCapO) { descent = Math.max(descent, Math.round(0.025 * sizePx)); hasDescFlag = true; }
  if (hasX) { descent = Math.max(descent, Math.max(1, Math.round(0.01 * sizePx))); hasDescFlag = true; }
  if (hasRoundBottom) { descent = Math.max(descent, Math.round(0.01 * sizePx)); hasDescFlag = true; } // V58: overshoot đáy tròn (không sàn 1px — ở ≤40px thật = 0)
  if (precompDescMax > 0) { descent = Math.max(descent, precompDescMax); hasDescFlag = true; }
  if (punctDescMax > -Infinity) {
    if (hasNonPunct || hasDescFlag) descent = Math.max(descent, punctDescMax);
    else descent = punctDescMax; // chuỗi toàn dấu câu có desc âm: giữ nguyên số âm
  }
  // V51 (F4): bù hinting +0,3px trước khi làm tròn — bbox thật của
  // Chromium ở cỡ nhỏ đội lên ~0,3px so với outline (đo thật: với
  // round() thuần, 16/61 ca HEIGHT ở 40px/w400 thiếu −1px, toàn dAsc=−1;
  // sàng lọc ascent 5.451 rows: mean 0,329, exact 3.703/5.451). Thử
  // c ∈ {0, 0,25, 0,3, 0,5} trên ma trận FIT 1.656 ca: c=0 → verdict
  // sai 5, HEIGHT vượt 16; c=0,25 → 2 verdict, HEIGHT 10; c=0,3 →
  // 2 verdict, HEIGHT 5; c=0,5 → 2 verdict nhưng fit >1px tăng 1→7.
  // Chốt c=0,3 (cân bằng tốt nhất; 2 verdict còn lại đều là biên ≤1px,
  // xem report).
  // V52 (F4): sàng lọc lại c trên 11.805 rows (screen-v52b/c, sau khi
  // tách 't' và hiệu chuẩn lại hệ số): c=0 → mean 0,389/bad1 283;
  // c=0,2 → 0,384/363; c=0,3 → 0,415/438 với hệ số V51 — NHƯNG với hệ
  // số descent mới, c=0,3 cho 0,258/39 (tốt nhất trong c ∈ [0,3, 0,4],
  // plateau), nên GIỮ c=0,3 (không đổi).
  // V53 (F4): ĐÃ THỬ c theo cỡ (taper: ≤40px → 0,7; ≥60px → 0,3) để
  // sửa 10/61 ca HEIGHT thiếu −1px — NHƯNG đo lại bằng bundle thật
  // (analyze6-v53): screen ≤120 bad 69 → 193, HEIGHT bad rows 22 → 23
  // (chỉ thêm ca xấu š @40 +2), tức taper PHÁ screen mà không sửa
  // HEIGHT → REVERT về c=0,3 phẳng (V52, đã coordinate descent trên
  // 11.805 rows). Nợ (d) HEIGHT −1px ở 40px còn lại — xem report §(d).
  // V54: cụm fallback móc là max của dòng và cỡ ≤ 40px → cộng
  // HOOK_FALLBACK_BOOST_V54 (hinting snap, xem hằng số trên). Đẳng
  // thức hookFallbackFactor === ascentFactor nghĩa là cụm móc đang
  // (đồng) giữ đỉnh dòng — nếu có ký tự khác cao hơn thì không cộng.
  const hookBoost = hookFallbackFactor > 0 && hookFallbackFactor >= ascentFactor && sizePx <= 40 ? HOOK_FALLBACK_BOOST_V54 : 0;
  // V56: ký tự snap bảng V55 ('Ǭ'/'Ǚ'; V57 thêm 'Ṏ'/'Ṥ'/'Ṧ') là max
  // của dòng và cỡ trong cửa 35–42px → cộng TABLE_SNAP_BOOST_V56
  // (hinting snap, xem hằng số trên).
  // Đẳng thức snapBoostFactor === ascentFactor nghĩa là ký tự snap đang
  // (đồng) giữ đỉnh dòng — nếu có ký tự khác cao hơn thì không cộng.
  const snapBoost = snapBoostFactor > 0 && snapBoostFactor >= ascentFactor && sizePx >= 35 && sizePx <= 42 ? TABLE_SNAP_BOOST_V56 : 0;
  return {
    width: estimateTextWidth(text, sizePx, boldOrWeight),
    ascent: Math.round(ascentFactor * sizePx + 0.3 + hookBoost + snapBoost),
    descent,
  };
}

export interface FitOptions {
  minSize?: number; // px, mặc định 6
  maxIter?: number; // mặc định 16
}

/**
 * Fit cỡ chữ (binary search — Kado đề xuất, chấp nhận): cỡ lớn nhất sao cho
 * chiều rộng đo được ≤ boxW và chiều cao chữ ≤ boxH. measure(text, sizePx)
 * trả chiều rộng ở cỡ đó (canvas: ctx.measureText; Node: estimator).
 * Trả 0 khi text rỗng / box suy biến (không vẽ gì). Không bao giờ treo:
 * chặn cứng minSize + maxIter, và dừng khi khoảng tìm < 0.5px.
 */
export function fitFontSize(
  text: string,
  boxWPx: number,
  boxHPx: number,
  measure: (text: string, sizePx: number) => number,
  opts: FitOptions = {},
): number {
  if (!text.trim() || boxWPx <= 0 || boxHPx <= 0) return 0;
  const minSize = Math.max(1, opts.minSize ?? 6);
  const maxIter = Math.max(1, opts.maxIter ?? 16);
  let hi = Math.max(minSize, boxHPx * 0.85);
  let lo = minSize;
  const widthAt = (s: number): number => {
    const v = measure(text, s);
    return Number.isFinite(v) && v > 0 ? v : Infinity;
  };
  if (widthAt(hi) <= boxWPx * 0.94) return hi;
  for (let i = 0; i < maxIter && hi - lo > 0.5; i++) {
    const mid = (lo + hi) / 2;
    if (widthAt(mid) <= boxWPx * 0.94) lo = mid;
    else hi = mid;
  }
  // V53 (F4): binary search dừng khi khoảng < 0,5px rồi floor(lo) nên
  // mất 1px ở biên (cỡ vừa lớn nhất 15,0 nhưng lo dừng ở 14,97 → floor
  // ra 14) — thử bước lên số nguyên: chỉ nhận khi vẫn vừa ô.
  let size = Math.floor(lo);
  while (size + 1 <= hi && widthAt(size + 1) <= boxWPx * 0.94) size++;
  return Math.max(minSize, size);
}

/** Cỡ chữ bắt đầu fit: size > 0 thì kẹp bởi cỡ tối đa user chọn, ngược lại
 *  85% chiều cao ô. Dùng chung cho đường canvas và harness. */
export function fitStartSizePx(item: TextReplaceItem, boxHPx: number, imgW: number): number {
  const auto = boxHPx * 0.85;
  if (item.size > 0) return Math.min(item.size * imgW, auto);
  return auto;
}

export interface LayoutOptions extends FitOptions {
  /** Cỡ tối đa cho phép (px) — mặc định 85% chiều cao ô. */
  maxSize?: number;
  /** Hệ số giãn dòng (V43) — mặc định 1.2. */
  lineGap?: number;
}

export interface TextLayout {
  lines: string[];
  sizePx: number; // 0 = không fit được cả ở cỡ tối thiểu (không vẽ)
  lineHeightPx: number; // max(ascent+descent) các dòng ở cỡ đã fit
  pitchPx: number; // khoảng cách baseline 2 dòng kề = lineHeight * lineGap
  totalHeightPx: number; // (n-1)*pitch + lineHeight
  widths: number[];
  ascents: number[];
  descents: number[];
}

/**
 * Fit nhiều dòng (V43): cỡ lớn nhất sao cho MỌI dòng đều rộng ≤ 94% chiều
 * rộng ô VÀ tổng chiều cao thực (ascent+descent từng dòng + giãn dòng)
 * ≤ chiều cao ô. Chiều cao dùng actualBoundingBox* đo thật (đường canvas)
 * hoặc estimator có hệ số dấu tiếng Việt (Node) — nên chữ có dấu cao như
 * 'TIẾNG VIỆT' / 'Ồ Ạ Ẹ Ệ' bị kẹp nhỏ hơn chữ trơn cùng độ dài, không cắt
 * dấu trên/dưới. Trả sizePx = 0 khi không fit được cả ở cỡ tối thiểu.
 * Dòng đơn 'XIN CHAO' giữ đúng cỡ V42 (40,8px trong ô 240×48).
 */
export function layoutTextLines(
  lines: string[],
  boxWPx: number,
  boxHPx: number,
  measure: (text: string, sizePx: number) => TextLineMetrics,
  opts: LayoutOptions = {},
): TextLayout {
  const empty: TextLayout = {
    lines, sizePx: 0, lineHeightPx: 0, pitchPx: 0, totalHeightPx: 0,
    widths: [], ascents: [], descents: [],
  };
  if (!lines.length || lines.every((l) => !l.trim()) || boxWPx <= 0 || boxHPx <= 0) return empty;
  const minSize = Math.max(1, opts.minSize ?? 6);
  const maxIter = Math.max(1, opts.maxIter ?? 16);
  const lineGap = Math.max(1, Math.min(2, opts.lineGap ?? 1.2));
  const cap = Math.max(minSize, Math.min(boxHPx * 0.85, opts.maxSize ?? boxHPx * 0.85));
  const n = lines.length;
  const metricsAt = (s: number): { ok: boolean; total: number; lineHeight: number; widths: number[]; ascents: number[]; descents: number[] } => {
    const widths: number[] = [];
    const ascents: number[] = [];
    const descents: number[] = [];
    let maxW = 0;
    let lineHeight = 0;
    for (const line of lines) {
      const m = measure(line, s);
      const w = Number.isFinite(m.width) ? m.width : Infinity;
      const a = Number.isFinite(m.ascent) && m.ascent >= 0 ? m.ascent : s * 0.8;
      const d = Number.isFinite(m.descent) && m.descent >= 0 ? m.descent : s * 0.2;
      widths.push(w);
      ascents.push(a);
      descents.push(d);
      if (w > maxW) maxW = w;
      if (a + d > lineHeight) lineHeight = a + d;
    }
    const pitch = lineHeight * lineGap;
    const total = (n - 1) * pitch + lineHeight;
    return { ok: maxW <= boxWPx * 0.94 && total <= boxHPx, total, lineHeight, widths, ascents, descents };
  };
  if (!metricsAt(minSize).ok) return empty;
  const lo = minSize;
  const hi = cap;
  if (metricsAt(hi).ok) {
    const m = metricsAt(hi);
    return {
      lines, sizePx: hi, lineHeightPx: m.lineHeight, pitchPx: m.lineHeight * lineGap,
      totalHeightPx: m.total, widths: m.widths, ascents: m.ascents, descents: m.descents,
    };
  }
  let lo2 = lo;
  let hi2 = hi;
  for (let i = 0; i < maxIter && hi2 - lo2 > 0.5; i++) {
    const mid = (lo2 + hi2) / 2;
    if (metricsAt(mid).ok) lo2 = mid;
    else hi2 = mid;
  }
  // V53 (F4): như fitFontSize — thử bước lên số nguyên sau binary search
  // (2 dòng 'TIẾNG VIỆT / VIỆT NAM' ô 240×48: 15px vừa thật — tổng thật
  // 46,2px ≤ 48, 16px thì 48,4px > 48 — nhưng lo2 dừng ở 14,97 → floor
  // ra 14; xem f4-report.md §(e)).
  let sizePx = Math.floor(lo2);
  while (sizePx + 1 <= hi2 && metricsAt(sizePx + 1).ok) sizePx++;
  sizePx = Math.max(minSize, sizePx);
  const m = metricsAt(sizePx);
  return {
    lines, sizePx, lineHeightPx: m.lineHeight, pitchPx: m.lineHeight * lineGap,
    totalHeightPx: m.total, widths: m.widths, ascents: m.ascents, descents: m.descents,
  };
}

/**
 * V49 (F4) — Kiểm tra fit bằng ESTIMATOR (không cần ctx.measureText).
 * Panel Thay chữ gọi hàm này NGAY KHI USER GÕ (draftText chưa áp dụng)
 * để báo tràn/giảm cỡ trước khi vẽ — đây là caller đầu tiên của
 * estimator trong app (trước V49 estimator chỉ phục vụ harness Node nên
 * bị tree-shake khỏi bundle; xem report V48-F4). Dùng cùng
 * layoutTextLines với đường canvas thật, chỉ khác measure: estimator
 * (estimateTextMetrics) thay cho ctx.measureText. Sai số estimator
 * ≤ ~5,6% (V48) nên kết quả là ƯỚC LƯỢNG, và chỉ đúng cho font Be
 * Vietnam Pro — panel chỉ gọi khi item.font = 'bevn'.
 *
 * - fitSizePx: cỡ tự fit ước lượng (px); 0 = không vừa ô cả ở cỡ tối
 *   thiểu 6px (chữ quá dài / ô quá nhỏ).
 * - maxSizePx: cỡ tối đa cho phép = fitStartSizePx (85% chiều cao ô,
 *   kẹp bởi size user chọn nếu > 0).
 * - fitsAtMax: true khi chữ vừa ô ở cỡ tối đa (không bị kẹp nhỏ).
 * - widthRatioAtMax: rộng dòng dài nhất / 94% chiều rộng ô, ở cỡ tối
 *   đa (> 1 = tràn ngang ở cỡ tối đa).
 * - effectiveSizePx: cỡ thực tế sẽ vẽ — khi user chọn cỡ cố định thì
 *   bằng min(cỡ đã chọn, fitSizePx), còn tự fit thì bằng fitSizePx.
 */
export interface TextFitEstimate {
  fitSizePx: number;
  maxSizePx: number;
  fitsAtMax: boolean;
  widthRatioAtMax: number;
  effectiveSizePx: number;
}

export function estimateTextFit(item: TextReplaceItem, imgW: number, imgH: number): TextFitEstimate {
  const boxWPx = item.box.w * imgW;
  const boxHPx = item.box.h * imgH;
  const startPx = fitStartSizePx(item, boxHPx, imgW);
  const none: TextFitEstimate = {
    fitSizePx: 0, maxSizePx: startPx, fitsAtMax: false, widthRatioAtMax: 0, effectiveSizePx: 0,
  };
  if (imgW <= 0 || imgH <= 0 || boxWPx <= 0 || boxHPx <= 0) return none;
  const lines = splitTextLines(item.newText);
  if (!lines.length || lines.every((l) => !l.trim())) {
    // Chữ rỗng = chỉ xoá, không vẽ — không có gì để tràn.
    return { fitSizePx: 0, maxSizePx: startPx, fitsAtMax: true, widthRatioAtMax: 0, effectiveSizePx: 0 };
  }
  const weight = resolveTextWeight(item);
  const measure = (t: string, s: number): TextLineMetrics => estimateTextMetrics(t, s, weight);
  const layout = layoutTextLines(lines, boxWPx, boxHPx, measure, { maxSize: startPx, lineGap: item.lineGap });
  const fitSizePx = layout.sizePx;
  // V53 (F4): fitsAtMax dùng dung sai 0,5px — layoutTextLines trả cỡ
  // nguyên (floor) trong khi startPx là số thực (vd. 25,5): chữ vừa ở
  // 25px (cỡ nguyên lớn nhất) thì không bị kẹp, dù 25 < 25,5. Phía
  // canvas thật dùng cùng dung sai (probe: realOv = sizePx < startPx
  // − 0,5); không có dung sai này, 'giọng nói' w300/w400 ô 120×30 bị
  // báo tràn sai (est fit = real fit = 25 nhưng fitsAtMax=false).
  const fitsAtMax = fitSizePx >= startPx - 0.5;
  let longestAtMax = 0;
  for (const line of lines) {
    const w = estimateTextWidth(line, startPx, weight);
    if (w > longestAtMax) longestAtMax = w;
  }
  const widthRatioAtMax = boxWPx > 0 ? longestAtMax / (boxWPx * 0.94) : 0;
  const chosenPx = item.size > 0 ? item.size * imgW : 0;
  const effectiveSizePx = fitSizePx <= 0 ? 0 : chosenPx > 0 ? Math.min(chosenPx, fitSizePx) : fitSizePx;
  return { fitSizePx, maxSizePx: startPx, fitsAtMax, widthRatioAtMax, effectiveSizePx };
}

/**
 * Vẽ chữ mới đè lên đúng ô đã khoanh (canvas thật). Nhiều dòng (V43): mỗi
 * dòng 1 lần fillText, căn trái/giữa theo item.align, giãn dòng theo
 * item.lineGap. Cỡ tự fit 2 chiều bằng layoutTextLines trên
 * ctx.measureText thật (actualBoundingBoxAscent/Descent) nên dấu tiếng Việt
 * cao không tràn ô theo chiều dọc. Vẽ bằng textBaseline 'alphabetic' +
 * baseline tính tay: mép trên glyph dòng đầu = đúng mép trên khối đã fit.
 * Trả cỡ chữ px đã dùng, 0 = không vẽ (chữ rỗng / ô suy biến / không fit
 * được cả ở cỡ tối thiểu). Chữ rỗng = chỉ xoá (inpaint), không vẽ.
 */
export function drawTextReplace(
  ctx: CanvasRenderingContext2D,
  item: TextReplaceItem,
  w: number,
  h: number,
): number {
  const { box } = item;
  const boxWPx = box.w * w;
  const boxHPx = box.h * h;
  const lines = splitTextLines(item.newText);
  if (!lines.length || lines.every((l) => !l.trim()) || boxWPx <= 0 || boxHPx <= 0 || w <= 0 || h <= 0) return 0;
  const family = fontFamily(item.font);
  // V45 (F6), mở rộng 900 ở V46 (F4): vẽ bằng đúng weight đã chọn
  // (300/400/500/600/700/900 — cả 6 đã bundle offline), không còn chỉ
  // bold?700:400 như trước V45.
  const style = `${item.italic ? 'italic ' : ''}${resolveTextWeight(item)}`;
  const startPx = fitStartSizePx(item, boxHPx, w);
  const setFont = (s: number): void => {
    ctx.font = `${style} ${s}px ${family}`;
  };
  // Đo thật bằng measureText; SoftCtx (harness Node) không có
  // actualBoundingBox* → fallback 0.8/0.2 × cỡ chữ.
  const measure = (t: string, s: number): TextLineMetrics => {
    setFont(s);
    const m = ctx.measureText(t);
    return {
      width: typeof m?.width === 'number' ? m.width : Infinity,
      ascent: typeof m?.actualBoundingBoxAscent === 'number' ? m.actualBoundingBoxAscent : s * 0.8,
      descent: typeof m?.actualBoundingBoxDescent === 'number' ? m.actualBoundingBoxDescent : s * 0.2,
    };
  };
  const layout = layoutTextLines(lines, boxWPx, boxHPx, measure, { maxSize: startPx, lineGap: item.lineGap });
  if (layout.sizePx < 6) return 0;
  const sizePx = layout.sizePx;
  setFont(sizePx);
  ctx.save();
  ctx.textAlign = item.align === 'left' ? 'left' : 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = item.color;
  const maxW = boxWPx * 0.94;
  const x = item.align === 'left' ? box.x * w : (box.x + box.w / 2) * w;
  const blockTop = box.y * h + (boxHPx - layout.totalHeightPx) / 2;
  for (let i = 0; i < lines.length; i++) {
    const lineTop = blockTop + i * layout.pitchPx;
    const baseline = lineTop + layout.ascents[i]!;
    ctx.fillText(lines[i]!, x, baseline, maxW);
  }
  ctx.restore();
  return sizePx;
}

/** Vẽ toàn bộ chữ mới (sau drawOverlays trong render()). Trả số mục đã vẽ. */
export function drawTextReplacements(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  items: TextReplaceItem[],
): number {
  let drawn = 0;
  for (const item of items ?? []) {
    if (drawTextReplace(ctx, item, w, h) > 0) drawn++;
  }
  return drawn;
}

/**
 * Xoá chữ cũ của mọi mục bằng inpaint (chạy trên ImageData, IN-PLACE).
 * Chạy TRƯỚC khi vẽ chữ mới; luôn chạy từ ảnh gốc của render() nên không
 * có chuyện inpaint chồng lên kết quả đã inpaint (Kado lo đúng — render()
 * build stage mới từ ảnh gốc mỗi lần nên không trôi). Mục chữ rỗng vẫn xoá.
 * Dùng diffusion-only (skipPatch): hộp chữ nhỏ, nền thường phẳng — đo ở
 * verify-v42-f5 nhanh hơn full inpaint ~100× mà chữ cũ vẫn biến mất hết.
 */
export function applyTextReplaceInpaint(img: ImageData, items: TextReplaceItem[]): void {
  const strokes: InpaintStroke[] = [];
  for (const item of items ?? []) {
    strokes.push(...boxToStrokes(item, img.width, img.height));
  }
  if (strokes.length) inpaintImageData(img, strokes, { skipPatch: true });
}
