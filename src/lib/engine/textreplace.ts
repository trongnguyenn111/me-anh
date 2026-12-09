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
      return w !== undefined ? { ...fb, widthFactor: w } : fb;
    }
    // tone+tone, shape+shape, below+below, còn lại → fallback.
    return fallback(c.shapes, aboveCount, c.nBelow > 0, c.toneKind, c.toneCode);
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
 *  GIỚI HẠN: chỉ đo w400 → áp phẳng mọi weight (chưa có số w300/w900).
 *  Ký tự tiếng Việt (Ấ…Ự) và ký tự đã đúng (Ǻ ǻ Ḕ ḕ Ḗ ḗ Ṑ ṑ Ṓ ṓ ṥ —
 *  mô hình H V54) KHÔNG có trong bảng. */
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
};
/** V55: descent ký tự gộp sẵn đa dấu (round(f×size), sweep @200/@40):
 *  - 2 dấu trên: thật 2px @200, 0 @40 (Ṻ/ṻ 1 @40) → 0,01 (round →
 *    2 / 0; Ṻ/ṻ @40 lệch 1, trong ngưỡng). Không áp 'Ḯ'/'ḯ'/'Ḕ'/'Ḗ'
 *    (thật 0) và 'Ǻ' (thật 1, est 0 đã trong ngưỡng).
 *  - chấm dưới + hình (Ḹ ḹ Ṝ ṝ Ṩ ṩ): thật 30–31 @200 / 6 @40 → 0,15.
 *  - cedilla + hình (Ḉ ḉ Ḝ ḝ: 41–43 @200 / 8 @40) và ogonek + macron
 *    (Ǭ ǭ: 42 / 8) → 0,21 (42 / 8).
 *  Ký tự có mục ở đây KHÔNG bật cờ chấm dưới/cedilla/ogonek thường
 *  (ceil 0,227/0,26/0,17 cho 46/52/34 @200 — sai). Chỉ đo w400. */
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
 *  này (O/U + dấu rời) KHÔNG được bù — thuộc nợ NFD nhóm 4. */
const TABLE_SNAP_CHARS_V56: ReadonlySet<string> = new Set(['Ǭ', 'Ǚ']);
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
  let hasDescender = false; // chữ thò xuống gjpqyþ: descent round [0,21, 0,21, 0,215] (đo 200px: g 0,21×, j/p/q/y 0,2031×)
  let hasOgonek = false; // ogonek (U+0328): descent ceil theo nhóm (V53, xem dưới — ę/Ų sâu hơn ą/į/ų)
  let hasOgonekE = false; // V53: ogonek trên base e/U (ę/Ų): descent ceil [0,17, 0,18, 0,195] (đo 200px)
  let hasOgonekU = false; // V54: ogonek trên base U (Ų) sâu hơn ę ở w900: descent ceil [0,17, 0,18, 0,20] (đo tươi: Ų w900 @200 thật 40px = 0,20×, ę 39px = 0,195×; các cỡ khác 2 nhóm giống nhau nên chỉ khác phần tử w900)
  let hasSlashO = false; // ø: descent round [0,05, 0,05, 0,04] (gạch chéo thò xuống)
  let hasSlashCapO = false; // Ø: descent round 0,025
  let hasFallbackBelow = false; // V52 (F4): cụm NFD fallback có dấu dưới — descent round(0,15×size) (đo thật), không dùng ceil chấm dưới
  let hasFallbackBelowDia = false; // V53: cụm fallback umlaut + dấu dưới — descent ceil(0,23×size) (đo thật: desc 10px @40 / 46px @200)
  let hasX = false; // ký tự X_SET: descent tối thiểu 1px (overshoot ~0,01×)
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
  // V56: hệ số ascent của ký tự snap bảng V55 ('Ǭ'/'Ǚ') — để cộng
  // TABLE_SNAP_BOOST_V56 khi ký tự đó là max của dòng (xem cuối hàm).
  let snapBoostFactor = 0;
  // V54: mốc thay thế đóng góp của cụm khi sừng rời theo sau base chỉ
  // có thanh (Ó+U+031B, xem nhánh dấu kết hợp): ascentFactor ngay
  // trước khi xử lý ký tự gốc của cụm + cờ "dấu này đứng ngay sau
  // ký tự gốc" (dấu thứ 2 trở đi / sau khoảng trắng thì không tính).
  let prevClusterBase = 0;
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
  const shapeDoubleFactor = (sk: ShapeKind, upper: boolean, tk: ToneKind, w: number): number => {
    if (upper) {
      if (sk === 'circumflex') return tk === 'hook' ? fAt([1.16, 1.17, 1.17], w) : tk === 'tilde' ? fAt([1.15, 1.15, 1.18], w) : fAt([1.13, 1.135, 1.12], w);
      if (sk === 'breve') return tk === 'hook' ? fAt([1.19, 1.21, 1.25], w) : tk === 'tilde' ? fAt([1.125, 1.14, 1.18], w) : fAt([1.15, 1.17, 1.185], w);
      if (sk === 'horn') return tk === 'hook' ? fAt([1.02, 1.03, 1.04], w) : tk === 'tilde' ? fAt([0.955, 0.965, 0.99], w) : fAt([1.005, 1.015, 1.0], w);
      if (sk === 'ring') return 1.13;
      return 1.03;
    }
    if (sk === 'circumflex') return tk === 'hook' || tk === 'tilde' ? fAt([0.93, 0.94, 0.94], w) : fAt([0.915, 0.93, 0.91], w);
    if (sk === 'breve') return tk === 'hook' ? fAt([0.97, 0.99, 1.03], w) : tk === 'tilde' ? fAt([0.92, 0.93, 0.97], w) : fAt([0.94, 0.96, 0.975], w);
    if (sk === 'horn') return tk === 'hook' ? fAt([0.82, 0.83, 0.84], w) : tk === 'tilde' ? fAt([0.745, 0.755, 0.78], w) : fAt([0.795, 0.805, 0.79], w);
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
      if (ogonek) {
        // V53: ogonek gắn vào base e/U (ę/Ų) sâu hơn nhóm còn lại.
        // V54: tách U (Ų) khỏi e (ę) — chỉ w900 khác nhau (0,20 vs 0,195).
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
          if (info.ascFactor !== undefined) {
            fbFactor = info.ascFactor;
          } else {
            // Không có dấu trên (vd. 2 dấu dưới): ascent = ascent base trơn.
            if (baseLetter0 === 't' || ch === 'ţ') fbFactor = fAt([0.665, 0.665, 0.66], weight);
            else if (baseLetter0 === 'i' || baseLetter0 === 'j' || ch === 'ı') fbFactor = fAt([0.74, 0.755, 0.79], weight);
            else if (ASCENDERS.includes(baseLetter0) || ASCENDERS.includes(ch)) fbFactor = fAt([0.775, 0.77, 0.79], weight);
            else if (baseUpper0) fbFactor = 0.745;
            else if (/\p{L}/u.test(baseLetter0)) fbFactor = 0.54;
          }
          if (fbFactor !== undefined) {
            ascentFactor = Math.max(ascentFactor, fbFactor);
            if (info.hookTone) hookFallbackFactor = Math.max(hookFallbackFactor, fbFactor);
          }
          if (info.hasBelow) hasFallbackBelow = true;
          if (info.diaBelow) hasFallbackBelowDia = true; // V53: umlaut + chấm dưới → desc ceil(0,23×)
          if (DESCENDERS.includes(baseLetter0) || DESCENDERS.includes(ch)) hasDescender = true;
          if (X_SET.includes(ch)) hasX = true;
          // prev* cho dấu kết hợp đứng riêng sau cụm (sau khoảng trắng):
          // lấy hình/thanh cuối cùng của cụm.
          prevBaseUpper = baseUpper0;
          const allMarks: number[] = [];
          for (let k = 1; k < nfd0.length; k++) allMarks.push(nfd0.codePointAt(k) ?? 0);
          for (const m of marks) allMarks.push(m);
          for (const m of allMarks) {
            const sk = shapeKindOf(m);
            if (sk) prevShapeKind = sk;
            if (NFD_TONE.has(m)) prevToneKind = toneKindOf(m);
          }
          ci = j - 1; // bỏ qua các dấu của cụm
          stackShape = null; stackToneCode = null; stackExtras = 0; stackExtraHook = false; stackBaseLetter = null; stackBaseOnly = 0; // V53: cụm fallback không stacking
          continue;
        }
      }
    }
    // ø/Ø và ký tự đặc biệt: hệ số riêng đo thật (xem ASCENT_SPECIAL).
    // V52 (F4): ø [0,6, 0,6, 0,6] → [0,58, 0,58, 0,58]; Ø 0,7656 →
    // 0,761 (coordinate descent 11.805 rows, c=0,3).
    if (ch === 'ø') {
      ascentFactor = Math.max(ascentFactor, fAt([0.58, 0.58, 0.58], weight));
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
    // Số (đo 0,75×) cao hơn chữ thấp x-height (0,54×).
    if (base === 't' || ch === 'ţ') ascentFactor = Math.max(ascentFactor, fAt([0.665, 0.665, 0.66], weight));
    else if (base === 'i' || base === 'j' || ch === 'ı') ascentFactor = Math.max(ascentFactor, fAt([0.74, 0.755, 0.79], weight));
    else if (ASCENDERS.includes(base) || ASCENDERS.includes(ch)) ascentFactor = Math.max(ascentFactor, fAt([0.775, 0.77, 0.79], weight));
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
      precompDescMax = Math.max(precompDescMax, Math.round(precompDesc * sizePx));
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
      ascentFactor = Math.max(beforeMarks, precompAsc);
      if (TABLE_SNAP_CHARS_V56.has(ch)) snapBoostFactor = Math.max(snapBoostFactor, precompAsc);
    }
    // Descender — kiểm tra cả chữ gốc NFD lẫn chữ gộp ('þ' atomic).
    if (DESCENDERS.includes(base) || DESCENDERS.includes(ch)) hasDescender = true;
    if (X_SET.includes(ch)) hasX = true;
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
  if (hasFallbackBelow) { descent = Math.max(descent, Math.round(0.15 * sizePx)); hasDescFlag = true; }
  if (hasFallbackBelowDia) { descent = Math.max(descent, Math.ceil(0.23 * sizePx)); hasDescFlag = true; }
  if (hasOgonekU) { descent = Math.max(descent, Math.ceil(interpWidthTriplet([0.17, 0.18, 0.2], weight) * sizePx)); hasDescFlag = true; }
  else if (hasOgonekE) { descent = Math.max(descent, Math.ceil(interpWidthTriplet([0.17, 0.18, 0.195], weight) * sizePx)); hasDescFlag = true; }
  else if (hasOgonek) { descent = Math.max(descent, Math.ceil(interpWidthTriplet([0.165, 0.17, 0.195], weight) * sizePx)); hasDescFlag = true; }
  if (hasDescender) { descent = Math.max(descent, Math.round(interpWidthTriplet([0.21, 0.21, 0.215], weight) * sizePx)); hasDescFlag = true; }
  if (hasSlashO) { descent = Math.max(descent, Math.round(interpWidthTriplet([0.05, 0.05, 0.04], weight) * sizePx)); hasDescFlag = true; }
  if (hasSlashCapO) { descent = Math.max(descent, Math.round(0.025 * sizePx)); hasDescFlag = true; }
  if (hasX) { descent = Math.max(descent, Math.max(1, Math.round(0.01 * sizePx))); hasDescFlag = true; }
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
  // V56: ký tự snap bảng V55 ('Ǭ'/'Ǚ') là max của dòng và cỡ trong cửa
  // 35–42px → cộng TABLE_SNAP_BOOST_V56 (hinting snap, xem hằng số trên).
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
