/* Làm đẹp 1 chạm — VÒNG 42 (F2).
 *
 * Meitu có "Auto Beautify / One-Tap Beauty + look da (vd. Natural Dewy) +
 * slider" (MEITU-COMPARISON-39 dòng 79, nguồn chính thức W O6 IG).
 * Mê Ảnh đã có 10 slider làm đẹp nhưng CHƯA CÓ preset look 1 chạm.
 *
 * BẢN MÊ ẢNH LÀ GÌ (ghi rõ để không claim sai):
 * - Preset = bộ giá trị đặt sẵn cho các slider làm đẹp ĐÃ CÓ, KHÔNG phải
 *   AI phân tích da, KHÔNG phải model học từ ảnh. Bấm 1 look chỉ là gán /
 *   nội suy giá trị slider — panel ghi rõ câu này.
 * - Chỉ tên look "Natural Dewy" và "Tông xám" (Skin Toning — Grey)
 *   là tên đã xác minh từ Meitu; 7 look còn lại là tên mô tả chung
 *   do app đặt ("Tự nhiên", "Sáng da", "Mịn màng", "Hồng hào",
 *   "Tông ấm", "Tông lạnh", "Mịn lì"), KHÔNG claim là tên look
 *   của Meitu. Giá trị slider của mọi look (kể cả 2 look tên Meitu)
 *   đều do app tự định — Meitu không công bố giá trị slider.
 *
 * THIẾT KẾ:
 * - LOOKS: mỗi look là Partial<BeautyState> — chỉ các slider số (10
 *   slider: smooth/whiten/evenTone/detail/underEye/rosy/nasolabial/
 *   wrinkle/teeth/iris). Field boolean protectMoles KHÔNG nằm trong preset
 *   và applyLook không bao giờ chạm vào nó.
 * - applyLook(current, lookId, strength): nội suy tuyến tính từng slider
 *   từ giá trị hiện tại về giá trị preset theo strength 0..1
 *   (0 = không đổi, 1 = đúng preset). Strength ngoài [0,1] kẹp về biên;
 *   NaN → 0; lookId lạ → trả về bản sao của current, không đổi gì.
 * - Áp look đi qua patch() bình thường của Editor (panel gọi
 *   begin(); patch({beauty: applyLook(...)}); end()) nên undo/redo +
 *   export + lưu bản ghi hoạt động như mọi slider khác — không có đường
 *   riêng, không cần normalize riêng (beauty đã có trong normalizeState).
 *
 * VÒNG 43 (F2) — thêm 3 look preset của app (Tông ấm / Tông lạnh /
 * Mịn lì — tên mô tả chung theo tông da/ánh sáng, KHÔNG phải tên look
 * Meitu) + lưu look riêng của user vào localStorage (xem cuối file).
 * VÒNG 45 (F3) — trùng tên so khớp KHÔNG phân biệt hoa/thường
 * (normalizeLookNameKey); sắp xếp (lên/xuống, tên A–Z, ngày tạo) +
 * nhân bản look ("Tên (bản sao)"); thứ tự lưu lại trong localStorage.
 * VÒNG 47 (F6) — sort tên theo TỪ ĐIỂN TIẾNG VIỆT TRUYỀN THỐNG:
 * compareVietnameseName so theo bảng chữ cái Việt cố định
 * (a, ă, â, b, c, d, đ, e, ê, g, h, i, k, l, m, n, o, ô, ơ, p, q,
 * r, s, t, u, ư, v, x, y; chữ ngoại lai f/j/w/z xếp theo vị trí
 * Latin của chúng) + dấu thanh theo thứ tự ngang, huyền, hỏi, ngã,
 * sắc, nặng (V48 SỬA — V47 xếp sắc trước huyền là SAI so với từ điển
 * truyền thống thật: Trung tâm Từ điển học Vietlex — Vũ Xuân Lương,
 * "Vietnamese Sorting Rules For Dictionary Entries" — quy định dấu
 * thanh theo thứ tự không dấu, huyền, hỏi, ngã, sắc, nặng; khớp
 * CLDR vi (a à ả ã á ạ) và Intl.Collator('vi') đã đo ở V48).
 * So sánh thuần chuỗi (không dùng Intl.Collator /
 * localeCompare — bảng ICU có thể khác giữa Node và trình duyệt).
 * Quy tắc từ điển: so CHỮ CÁI GỐC trước trên toàn bộ tên (từ ngắn
 * hơn mà là tiền tố của từ dài hơn thì đứng trước, bất kể dấu thanh
 * — vd. "cá" < "cam", "ma" < "má" < "mai"), chỉ khi chữ gốc giống
 * hệt nhau mới so DẤU THANH theo từng vị trí. Đoạn số vẫn so theo
 * giá trị số ("Look 2" < "Look 10") như V46.
 * Nút ↑/↓ khi đang lọc tìm kiếm: moveCustomLook vốn đã đổi vị trí
 * trong DANH SÁCH ĐẦY ĐỦ (không phải danh sách lọc); panel V47 sửa
 * trạng thái tắt/mở nút theo vị trí trong danh sách đầy đủ (V46 tắt
 * nút theo vị trí trong danh sách lọc nên look đầu danh sách lọc mà
 * chưa phải đầu danh sách đầy đủ vẫn bị khoá ↑).
 * VÒNG 48 (F6) — (a) SỬA thứ tự dấu thanh ở vietnameseToneRank
 * (ngang < huyền < hỏi < ngã < sắc < nặng — đúng từ điển truyền
 * thống; V47 sai ở vị trí dấu sắc) + phá hoà hoa/thường theo từ
 * điển (chữ thường trước chữ hoa, Vietlex rule 3); (b) thêm look
 * "Tông xám" (Skin Toning — Grey đã xác minh từ Meitu, xem LOOKS).
 */

import type { BeautyState } from './types';

/** Các slider số của BeautyState mà preset được phép chạm vào. */
export type BeautyNumericKey =
  | 'smooth'
  | 'whiten'
  | 'evenTone'
  | 'detail'
  | 'underEye'
  | 'rosy'
  | 'nasolabial'
  | 'wrinkle'
  | 'teeth'
  | 'iris';

export const BEAUTY_NUMERIC_KEYS: readonly BeautyNumericKey[] = [
  'smooth',
  'whiten',
  'evenTone',
  'detail',
  'underEye',
  'rosy',
  'nasolabial',
  'wrinkle',
  'teeth',
  'iris',
];

/** Một look = bộ giá trị đặt sẵn cho (một phần) các slider làm đẹp. */
export type BeautyLook = Partial<BeautyState>;

export type LookId =
  | 'naturalDewy'
  | 'natural'
  | 'bright'
  | 'smooth'
  | 'rosy'
  | 'warmGlow'
  | 'coolFair'
  | 'softMatte'
  | 'greyTone';

export const LOOK_IDS: readonly LookId[] = [
  'naturalDewy',
  'natural',
  'bright',
  'smooth',
  'rosy',
  'warmGlow',
  'coolFair',
  'softMatte',
  'greyTone',
];

/** Giá trị preset từng look (0..1, khớp thang slider trong BeautyPanel).
 *  detail mặc định 0.55 — mỗi look đặt rõ detail để bấm 100% cho đúng
 *  bộ giá trị đã định, không phụ thuộc giá trị detail trước đó. */
export const LOOKS: Record<LookId, BeautyLook> = {
  // Tên look đã xác minh từ Meitu (MEITU-COMPARISON-39 dòng 79).
  naturalDewy: {
    smooth: 0.45,
    whiten: 0.15,
    evenTone: 0.35,
    detail: 0.6,
    underEye: 0.3,
    rosy: 0.2,
    nasolabial: 0.2,
    wrinkle: 0.15,
    teeth: 0.1,
    iris: 0.15,
  },
  natural: {
    smooth: 0.3,
    whiten: 0.1,
    evenTone: 0.25,
    detail: 0.7,
    underEye: 0.2,
    rosy: 0.1,
    nasolabial: 0.1,
    wrinkle: 0.1,
    teeth: 0.05,
    iris: 0.1,
  },
  bright: {
    smooth: 0.5,
    whiten: 0.45,
    evenTone: 0.5,
    detail: 0.55,
    underEye: 0.4,
    rosy: 0.15,
    nasolabial: 0.2,
    wrinkle: 0.2,
    teeth: 0.2,
    iris: 0.2,
  },
  smooth: {
    smooth: 0.8,
    whiten: 0.2,
    evenTone: 0.6,
    detail: 0.4,
    underEye: 0.5,
    rosy: 0.15,
    nasolabial: 0.5,
    wrinkle: 0.5,
    teeth: 0.1,
    iris: 0.1,
  },
  rosy: {
    smooth: 0.4,
    whiten: 0.15,
    evenTone: 0.3,
    detail: 0.6,
    underEye: 0.3,
    rosy: 0.6,
    nasolabial: 0.2,
    wrinkle: 0.15,
    teeth: 0.15,
    iris: 0.2,
  },
  // VÒNG 43 (F2) — 3 look mới, đều là preset của app (tên mô tả chung
  // theo tông da / ánh sáng, KHÔNG claim là tên look của Meitu):
  // warmGlow = tông ấm (hồng ấm vừa, trắng thấp); coolFair = tông lạnh
  // (trắng cao, hồng gần 0); softMatte = mịn lì (mịn mạnh, giữ ít chi
  // tiết). Giá trị giữ nguyên thứ hạng cực trị cũ: bright.whiten,
  // smooth.smooth, rosy.rosy vẫn cao nhất từng slider.
  warmGlow: {
    smooth: 0.5,
    whiten: 0.1,
    evenTone: 0.35,
    detail: 0.55,
    underEye: 0.3,
    rosy: 0.35,
    nasolabial: 0.25,
    wrinkle: 0.2,
    teeth: 0.1,
    iris: 0.15,
  },
  coolFair: {
    smooth: 0.45,
    whiten: 0.4,
    evenTone: 0.55,
    detail: 0.6,
    underEye: 0.35,
    rosy: 0.05,
    nasolabial: 0.2,
    wrinkle: 0.15,
    teeth: 0.2,
    iris: 0.15,
  },
  softMatte: {
    smooth: 0.75,
    whiten: 0.15,
    evenTone: 0.5,
    detail: 0.3,
    underEye: 0.4,
    rosy: 0.1,
    nasolabial: 0.4,
    wrinkle: 0.4,
    teeth: 0.1,
    iris: 0.1,
  },
  // VÒNG 48 (F6) — look "Tông xám": tên đã xác minh từ Meitu
  // (Skin Toning — Grey, meitu.com bài "Meitu AI Photo Editing at the
  // Digital China Summit", nguồn O5 trong MEITU-COMPARISON-39 §9.3 B3;
  // lưu ý: đó là sản phẩm thương mại cho studio ảnh của Meitu, cùng
  // công nghệ MT Lab — không phải mục trong menu Auto Beautify của app
  // mobile, nhưng TÊN tính năng là chính thức của Meitu). Giá trị
  // slider do app tự định (Meitu không công bố): tông xám trung tính
  // = khử ám vàng/hồng (rosy thấp nhất 0.05, bằng coolFair; whiten
  // vừa 0.2, không trắng bệch), đều màu mạnh (evenTone 0.6 = mức cao
  // nhất hiện có, bằng smooth), mịn vừa (0.4), giữ chi tiết cao
  // (detail 0.65, chỉ sau natural 0.7 — tông xám là việc màu, không
  // phải làm mờ da). Không đổi cực trị slider nào của 8 look cũ.
  greyTone: {
    smooth: 0.4,
    whiten: 0.2,
    evenTone: 0.6,
    detail: 0.65,
    underEye: 0.3,
    rosy: 0.05,
    nasolabial: 0.2,
    wrinkle: 0.15,
    teeth: 0.1,
    iris: 0.15,
  },
};

export interface LookMeta {
  id: LookId;
  name: string;
  desc: string;
  /** true = tên look đã xác minh từ Meitu; false = tên mô tả chung của app. */
  fromMeitu: boolean;
}

export const LOOK_META: readonly LookMeta[] = [
  {
    id: 'naturalDewy',
    name: 'Natural Dewy',
    desc: 'Da căng bóng nhẹ, mịn vừa, sáng tự nhiên.',
    fromMeitu: true,
  },
  {
    id: 'natural',
    name: 'Tự nhiên',
    desc: 'Mịn nhẹ, giữ chi tiết da thật, gần như không trang điểm.',
    fromMeitu: false,
  },
  {
    id: 'bright',
    name: 'Sáng da',
    desc: 'Trắng sáng rõ, đều màu, sáng mắt và răng.',
    fromMeitu: false,
  },
  {
    id: 'smooth',
    name: 'Mịn màng',
    desc: 'Mịn mạnh, mờ nếp nhăn và rãnh cười, da đều mịn.',
    fromMeitu: false,
  },
  {
    id: 'rosy',
    name: 'Hồng hào',
    desc: 'Hồng ấm rõ, da tươi tắn, sáng nhẹ.',
    fromMeitu: false,
  },
  {
    id: 'warmGlow',
    name: 'Tông ấm',
    desc: 'Hồng ấm vừa, trắng thấp, da ấm như nắng chiều. Preset của app.',
    fromMeitu: false,
  },
  {
    id: 'coolFair',
    name: 'Tông lạnh',
    desc: 'Trắng sáng, hồng gần như không, đều màu. Preset của app.',
    fromMeitu: false,
  },
  {
    id: 'softMatte',
    name: 'Mịn lì',
    desc: 'Mịn mạnh, ít giữ chi tiết da, lì và đều. Preset của app.',
    fromMeitu: false,
  },
  {
    id: 'greyTone',
    name: 'Tông xám',
    desc: 'Tông da xám trung tính, khử ám vàng, đều màu, giữ chi tiết. Tên đã xác minh từ Meitu (Skin Toning — Grey); giá trị do app tự định.',
    fromMeitu: true,
  },
];

/** Kẹp strength về [0, 1]; NaN / không hữu hạn → 0 (không đổi). */
export function clampStrength(strength: number): number {
  if (!Number.isFinite(strength)) return 0;
  if (strength <= 0) return 0;
  if (strength >= 1) return 1;
  return strength;
}

/**
 * Nội suy tuyến tính BeautyState hiện tại về một bộ preset.
 * Chỉ các key số CÓ trong preset mới thay đổi; key ngoài preset và
 * field boolean protectMoles giữ nguyên. Kết quả kẹp về [0, 1].
 */
export function applyPreset(
  current: BeautyState,
  preset: BeautyLook,
  strength: number,
): BeautyState {
  const t = clampStrength(strength);
  const out: BeautyState = { ...current };
  if (t === 0) return out;
  for (const key of BEAUTY_NUMERIC_KEYS) {
    const target = preset[key];
    if (typeof target !== 'number' || !Number.isFinite(target)) continue;
    const from = current[key];
    const v = from + (target - from) * t;
    out[key] = v < 0 ? 0 : v > 1 ? 1 : v;
  }
  return out;
}

/**
 * Áp một look theo id. lookId lạ → trả về bản sao của current, không
 * đổi gì (không throw — panel bấm nhầm cũng không crash Editor).
 */
export function applyLook(
  current: BeautyState,
  lookId: string,
  strength: number,
): BeautyState {
  const preset = (LOOKS as Record<string, BeautyLook | undefined>)[lookId];
  if (!preset) return { ...current };
  return applyPreset(current, preset, strength);
}

/* ── Look riêng của user — VÒNG 43 (F2) ─────────────────────────────
 * User chỉnh 10 slider làm đẹp rồi lưu thành look có tên. Chỉ lưu trên
 * máy này (localStorage), không đồng bộ, không chạm preset mặc định
 * LOOKS (look mặc định không bao giờ bị ghi đè — hàm lưu chỉ ghi vào
 * key riêng CUSTOM_LOOKS_KEY).
 * Mọi hàm nhận storage tuỳ chọn để test được trong Node (mock
 * localStorage); khi không truyền thì dùng globalThis.localStorage nếu
 * có, không có thì coi như kho trống / ghi thất bại (không throw).
 */

export interface CustomLook {
  id: string;
  name: string;
  /** Bộ giá trị 10 slider số đã lưu (đã kẹp về [0, 1]). */
  values: BeautyLook;
  createdAt: number;
}

export interface LookStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const CUSTOM_LOOKS_KEY = 'me-anh.customLooks.v1';
export const MAX_CUSTOM_LOOKS = 20;
export const MAX_CUSTOM_LOOK_NAME = 30;

function resolveStorage(storage?: LookStorage | null): LookStorage | null {
  if (storage) return storage;
  const g = globalThis as { localStorage?: LookStorage };
  return typeof g.localStorage !== 'undefined' && g.localStorage !== null
    ? g.localStorage
    : null;
}

/** Lấy 10 giá trị slider số hiện tại thành bộ preset để lưu. */
export function extractBeautyValues(beauty: BeautyState): BeautyLook {
  const out: BeautyLook = {};
  for (const key of BEAUTY_NUMERIC_KEYS) out[key] = beauty[key];
  return out;
}

/** Kẹp từng giá trị số về [0, 1]; bỏ key không phải số hữu hạn. */
export function sanitizeCustomValues(values: BeautyLook): BeautyLook {
  const out: BeautyLook = {};
  for (const key of BEAUTY_NUMERIC_KEYS) {
    const v = values[key];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    out[key] = v < 0 ? 0 : v > 1 ? 1 : v;
  }
  return out;
}

/** Tên hợp lệ: trim, không rỗng, cắt tối đa MAX_CUSTOM_LOOK_NAME ký tự. */
export function sanitizeCustomLookName(name: string): string {
  return name.trim().slice(0, MAX_CUSTOM_LOOK_NAME);
}

/**
 * VÒNG 46 (F6) — khoá so trùng tên chuẩn hoá ĐẦY ĐỦ: trim + chữ
 * thường + BỎ DẤU tiếng Việt (NFD rồi lược dấu kết hợp; riêng đ/Đ
 * không phân rã được nên đổi tay thành d) + gộp nhiều khoảng trắng
 * giữa từ thành 1 khoảng trắng. "Mịn Da", "Min Da", "mịn  da" và
 * "  MỊN DA  " đều có cùng khoá "min da" nên được coi là TRÙNG
 * (khi lưu mới, import, đổi tên, nhân bản). Chỉ dùng cho so trùng /
 * sắp xếp / tìm kiếm, KHÔNG đổi tên hiển thị đã lưu (tên gốc giữ
 * nguyên hoa/thường + dấu như user gõ).
 */
export function normalizeLookNameKey(name: string): string {
  return sanitizeCustomLookName(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Khoá trùng tên = khoá chuẩn hoá (đã bỏ dấu, chữ thường). V47:
 * khoá này chỉ dùng cho SO TRÙNG / TÌM KIẾM, KHÔNG dùng để sort
 * nữa — sort tên dùng compareVietnameseName (từ điển truyền thống). */
export function lookNameSortKey(name: string): string {
  return normalizeLookNameKey(name);
}

/* ── Sort tên theo từ điển tiếng Việt truyền thống — VÒNG 47 (F6) ──
 * Bảng chữ cái cố định (không qua ICU/locale). Chữ ngoại lai f/j/w/z
 * (không có trong bảng chữ cái Việt) xếp theo vị trí Latin của chúng
 * (f sau ê, j sau i, w sau v, z sau y) để thứ tự vẫn xác định.
 * Dấu thanh (ngang=0, huyền=1, hỏi=2, ngã=3, sắc=4, nặng=5) chỉ so
 * khi chữ gốc giống hệt nhau — xem compareVietnameseName.
 * V48: thứ tự này SỬA từ V47 (V47: sắc=1, huyền=2) vì SAI so với
 * từ điển truyền thống thật — Vietlex (Vũ Xuân Lương, "Vietnamese
 * Sorting Rules For Dictionary Entries"): dấu thanh theo thứ tự
 * không dấu, huyền, hỏi, ngã, sắc, nặng — tức a < à < ả < ã < á
 * < ạ; khớp CLDR vi và Intl.Collator('vi') (đã đo ở V48).
 */

/** Thứ hạng chữ cái Việt trong bảng chữ cái cố định. */
const VIETNAMESE_LETTER_RANK: Record<string, number> = {
  a: 0, 'ă': 1, 'â': 2, b: 3, c: 4, d: 5, 'đ': 6, e: 7, 'ê': 8, f: 9,
  g: 10, h: 11, i: 12, j: 13, k: 14, l: 15, m: 16, n: 17, o: 18,
  'ô': 19, 'ơ': 20, p: 21, q: 22, r: 23, s: 24, t: 25, u: 26,
  'ư': 27, v: 28, w: 29, x: 30, y: 31, z: 32,
};

/** Dấu thanh theo mã dấu kết hợp (sau khi NFD): ngang=0, huyền=1,
 * hỏi=2, ngã=3, sắc=4, nặng=5 (từ điển truyền thống — Vietlex/CLDR;
 * V48 sửa từ thứ tự V47 ngang, sắc, huyền, hỏi, ngã, nặng). */
function vietnameseToneRank(mark: string): number {
  switch (mark) {
    case '̀': return 1; // huyền U+0300
    case '̉': return 2; // hỏi U+0309
    case '̃': return 3; // ngã U+0303
    case '́': return 4; // sắc U+0301
    case '̣': return 5; // nặng U+0323
    default: return 0;
  }
}

interface VietnameseUnit {
  /** Thứ hạng chữ cái gốc (khoảng trắng = -1, ký tự lạ = 1000 + mã). */
  rank: number;
  /** Thứ hạng dấu thanh (0 = ngang … 5 = nặng). */
  tone: number;
}

/**
 * Tách 1 đoạn không-chứa-số thành từng "đơn vị chữ": mỗi chữ gốc +
 * dấu thanh của nó. Dùng NFD để tách chữ precomposed (vd. "ắ" →
 * a + mũ + sắc → chữ "â", thanh sắc; "ơ" → o + sừng → chữ "ơ").
 * Chữ hoa đổi về chữ thường trước (không phân biệt hoa/thường).
 */
function vietnameseUnits(segment: string): VietnameseUnit[] {
  const units: VietnameseUnit[] = [];
  const nfd = segment.toLowerCase().normalize('NFD');
  let current: VietnameseUnit | null = null;
  // Ký tự "gốc" đang chờ dấu biến đổi chữ (mũ/sừng/breve) của đơn vị hiện tại.
  let baseChar = '';
  const flush = () => {
    if (current) units.push(current);
    current = null;
    baseChar = '';
  };
  for (const ch of nfd) {
    const code = ch.codePointAt(0) ?? 0;
    const isCombining = code >= 0x300 && code <= 0x36f;
    if (!isCombining) {
      flush();
      baseChar = ch;
      const rank =
        ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r'
          ? -1
          : VIETNAMESE_LETTER_RANK[ch] ?? 1000 + code;
      current = { rank, tone: 0 };
      continue;
    }
    if (!current) continue; // dấu lẻ không có chữ gốc → bỏ qua
    if (ch === '̆') {
      // breve U+0306: a → ă
      if (baseChar === 'a') current.rank = VIETNAMESE_LETTER_RANK['ă']!;
    } else if (ch === '̂') {
      // mũ U+0302: a → â, e → ê, o → ô
      if (baseChar === 'a') current.rank = VIETNAMESE_LETTER_RANK['â']!;
      else if (baseChar === 'e') current.rank = VIETNAMESE_LETTER_RANK['ê']!;
      else if (baseChar === 'o') current.rank = VIETNAMESE_LETTER_RANK['ô']!;
    } else if (ch === '̛') {
      // sừng U+031B: o → ơ, u → ư
      if (baseChar === 'o') current.rank = VIETNAMESE_LETTER_RANK['ơ']!;
      else if (baseChar === 'u') current.rank = VIETNAMESE_LETTER_RANK['ư']!;
    } else {
      const tone = vietnameseToneRank(ch);
      if (tone !== 0 && current.tone === 0) current.tone = tone;
    }
  }
  flush();
  return units;
}

/**
 * So 2 đoạn không-chứa-số theo từ điển Việt: CHỮ GỐC trước trên toàn
 * bộ đoạn (tiền tố ngắn hơn đứng trước), rồi mới tới DẤU THANH theo
 * từng vị trí. Vd. "cá" < "cam" (chữ gốc "ca" là tiền tố), "ma" <
 * "mà" < "mả" < "mã" < "má" < "mạ" (chữ gốc giống hệt, dấu quyết
 * định — thứ tự dấu: ngang < huyền < hỏi < ngã < sắc < nặng).
 */
function compareVietnameseSegment(a: string, b: string): number {
  const ua = vietnameseUnits(a);
  const ub = vietnameseUnits(b);
  const minBase = Math.min(ua.length, ub.length);
  for (let i = 0; i < minBase; i++) {
    if (ua[i]!.rank !== ub[i]!.rank) return ua[i]!.rank - ub[i]!.rank;
  }
  if (ua.length !== ub.length) return ua.length - ub.length;
  for (let i = 0; i < minBase; i++) {
    if (ua[i]!.tone !== ub[i]!.tone) return ua[i]!.tone - ub[i]!.tone;
  }
  return 0;
}

/**
 * So sánh 2 tên theo từ điển tiếng Việt truyền thống (thuần chuỗi,
 * không dùng Intl.Collator/localeCompare): tách tên thành đoạn số /
 * đoạn chữ; đoạn số so theo giá trị số ("Look 2" < "Look 10");
 * đoạn chữ so bằng compareVietnameseSegment; đoạn số đứng trước
 * đoạn chữ khi khác loại. Trả <0 / 0 / >0 như comparator thường.
 */
export function compareVietnameseName(a: string, b: string): number {
  const ra = a.match(/\d+|\D+/g) ?? [a];
  const rb = b.match(/\d+|\D+/g) ?? [b];
  const len = Math.min(ra.length, rb.length);
  for (let i = 0; i < len; i++) {
    const x = ra[i]!;
    const y = rb[i]!;
    if (x === y) continue;
    const xNum = /^\d+$/.test(x);
    const yNum = /^\d+$/.test(y);
    if (xNum && yNum) {
      const d = Number(x) - Number(y);
      if (d !== 0) return d < 0 ? -1 : 1;
      // Cùng giá trị số ("02" vs "2"): chuỗi ngắn hơn trước.
      if (x.length !== y.length) return x.length - y.length;
      continue;
    }
    if (xNum !== yNum) return xNum ? -1 : 1;
    const c = compareVietnameseSegment(x, y);
    if (c !== 0) return c;
  }
  return ra.length - rb.length;
}

/**
 * So sánh 2 khoá tên theo từng đoạn: đoạn số so theo GIÁ TRỊ số
 * ("look 2" < "look 10"), đoạn chữ so theo mã ký tự. Thuần chuỗi,
 * không qua ICU/locale nên cho cùng kết quả ở Node và trình duyệt.
 */
export function compareSortKeys(a: string, b: string): number {
  const ra = a.match(/\d+|\D+/g) ?? [a];
  const rb = b.match(/\d+|\D+/g) ?? [b];
  const len = Math.min(ra.length, rb.length);
  for (let i = 0; i < len; i++) {
    const x = ra[i]!;
    const y = rb[i]!;
    if (x === y) continue;
    const xNum = /^\d+$/.test(x);
    const yNum = /^\d+$/.test(y);
    if (xNum && yNum) {
      const d = Number(x) - Number(y);
      if (d !== 0) return d < 0 ? -1 : 1;
      // Cùng giá trị số ("02" vs "2"): chuỗi ngắn hơn trước.
      if (x.length !== y.length) return x.length - y.length;
      continue;
    }
    if (x < y) return -1;
    if (x > y) return 1;
  }
  return ra.length - rb.length;
}

/**
 * Tìm look đã lưu theo tên, KHÔNG phân biệt hoa/thường, dấu hay
 * khoảng trắng thừa (V46); không có → []. Query rỗng → trả toàn bộ
 * danh sách (bản sao mảng, giữ nguyên thứ tự đã lưu).
 */
export function searchCustomLooks(list: CustomLook[], query: string): CustomLook[] {
  const q = normalizeLookNameKey(query);
  if (q.length === 0) return [...list];
  return list.filter((l) => normalizeLookNameKey(l.name).includes(q));
}

/** Tìm 1 look theo tên, KHÔNG phân biệt hoa/thường; không có → undefined. */
export function findCustomLookByName(
  list: CustomLook[],
  name: string,
): CustomLook | undefined {
  const key = normalizeLookNameKey(name);
  if (key.length === 0) return undefined;
  return list.find((l) => normalizeLookNameKey(l.name) === key);
}

/** Kiểm tra 1 record đọc từ storage; record hỏng → null (bỏ qua). */
export function validateCustomLook(raw: unknown): CustomLook | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || r.id.length === 0) return null;
  const name = typeof r.name === 'string' ? sanitizeCustomLookName(r.name) : '';
  if (name.length === 0) return null;
  if (typeof r.values !== 'object' || r.values === null) return null;
  const values = sanitizeCustomValues(r.values as BeautyLook);
  if (Object.keys(values).length === 0) return null;
  const createdAt =
    typeof r.createdAt === 'number' && Number.isFinite(r.createdAt)
      ? r.createdAt
      : 0;
  return { id: r.id, name, values, createdAt };
}

/** Đọc danh sách look đã lưu; JSON hỏng / không phải mảng → []. */
export function loadCustomLooks(storage?: LookStorage | null): CustomLook[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  let raw: string | null;
  try {
    raw = store.getItem(CUSTOM_LOOKS_KEY);
  } catch {
    return [];
  }
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<string>();
  const out: CustomLook[] = [];
  for (const item of parsed) {
    const look = validateCustomLook(item);
    if (!look || seen.has(look.id)) continue;
    seen.add(look.id);
    out.push(look);
  }
  return out;
}

function persistCustomLooks(list: CustomLook[], storage?: LookStorage | null): boolean {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    if (list.length === 0) store.removeItem(CUSTOM_LOOKS_KEY);
    else store.setItem(CUSTOM_LOOKS_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

let customLookSeq = 0;
function makeCustomLookId(): string {
  customLookSeq += 1;
  return `custom-${Date.now().toString(36)}-${customLookSeq}-${Math.floor(
    Math.random() * 1e6,
  ).toString(36)}`;
}

/**
 * Lưu look mới từ tên + bộ giá trị slider. Trả về look đã lưu, hoặc
 * null khi tên rỗng / đã đủ MAX_CUSTOM_LOOKS / storage không ghi được
 * / đã có look TRÙNG TÊN (so khớp KHÔNG phân biệt hoa/thường, dấu,
 * khoảng trắng thừa — V46: "Mịn Da", "Min Da" và "mịn  da" là một
 * tên; muốn ghi đè thì dùng
 * overwriteCustomLookByName, muốn đổi tên tự động thì dùng
 * saveCustomLookUnique). Look mới nhất lên đầu danh sách. Không chạm
 * LOOKS / preset mặc định.
 */
export function saveCustomLook(
  name: string,
  values: BeautyLook,
  storage?: LookStorage | null,
): CustomLook | null {
  const cleanName = sanitizeCustomLookName(name);
  if (cleanName.length === 0) return null;
  const cleanValues = sanitizeCustomValues(values);
  if (Object.keys(cleanValues).length === 0) return null;
  const list = loadCustomLooks(storage);
  if (list.length >= MAX_CUSTOM_LOOKS) return null;
  if (findCustomLookByName(list, cleanName)) return null;
  const look: CustomLook = {
    id: makeCustomLookId(),
    name: cleanName,
    values: cleanValues,
    createdAt: Date.now(),
  };
  if (!persistCustomLooks([look, ...list], storage)) return null;
  return look;
}

/**
 * V45 — Ghi đè look đã có TRÙNG TÊN (không phân biệt hoa/thường, dấu,
 * khoảng trắng thừa — V46) bằng
 * bộ giá trị mới. Giữ nguyên id + createdAt + tên hiển thị cũ của look
 * bị ghi đè; số lượng look không đổi. Trả null khi không tìm thấy tên
 * trùng, giá trị rỗng, hoặc storage không ghi được.
 */
export function overwriteCustomLookByName(
  name: string,
  values: BeautyLook,
  storage?: LookStorage | null,
): CustomLook | null {
  const cleanValues = sanitizeCustomValues(values);
  if (Object.keys(cleanValues).length === 0) return null;
  const list = loadCustomLooks(storage);
  const idx = list.findIndex(
    (l) => normalizeLookNameKey(l.name) === normalizeLookNameKey(name),
  );
  if (idx < 0) return null;
  const next = [...list];
  const updated: CustomLook = { ...next[idx]!, values: cleanValues };
  next[idx] = updated;
  if (!persistCustomLooks(next, storage)) return null;
  return updated;
}

/**
 * V45 — Lưu look mới, nếu tên trùng (không phân biệt hoa/thường, dấu,
 * khoảng trắng thừa — V46) thì
 * tự đổi thành "Tên (1)", "Tên (2)"… (dùng uniqueLookName). Trả null
 * khi tên rỗng / đã đủ MAX_CUSTOM_LOOKS / storage không ghi được.
 */
export function saveCustomLookUnique(
  name: string,
  values: BeautyLook,
  storage?: LookStorage | null,
): CustomLook | null {
  const cleanName = sanitizeCustomLookName(name);
  if (cleanName.length === 0) return null;
  const cleanValues = sanitizeCustomValues(values);
  if (Object.keys(cleanValues).length === 0) return null;
  const list = loadCustomLooks(storage);
  if (list.length >= MAX_CUSTOM_LOOKS) return null;
  const taken = new Set(list.map((l) => normalizeLookNameKey(l.name)));
  const finalName = uniqueLookName(cleanName, taken);
  const look: CustomLook = {
    id: makeCustomLookId(),
    name: finalName,
    values: cleanValues,
    createdAt: Date.now(),
  };
  if (!persistCustomLooks([look, ...list], storage)) return null;
  return look;
}

/** Tìm 1 look đã lưu theo id; không có → undefined. */
export function getCustomLook(
  id: string,
  storage?: LookStorage | null,
): CustomLook | undefined {
  return loadCustomLooks(storage).find((l) => l.id === id);
}

/**
 * Đổi tên look đã lưu. Trả false khi không tìm thấy id, tên mới rỗng,
 * tên mới TRÙNG với look khác (so khớp KHÔNG phân biệt hoa/thường,
 * dấu, khoảng trắng thừa — V46; đổi tên chính look đó sang khác
 * hoa/thường/dấu vẫn được), hoặc
 * storage không ghi được. Tên mới cũng cắt tối đa như khi lưu.
 */
export function renameCustomLook(
  id: string,
  newName: string,
  storage?: LookStorage | null,
): boolean {
  const cleanName = sanitizeCustomLookName(newName);
  if (cleanName.length === 0) return false;
  const list = loadCustomLooks(storage);
  const idx = list.findIndex((l) => l.id === id);
  if (idx < 0) return false;
  const key = normalizeLookNameKey(cleanName);
  const clash = list.some(
    (l) => l.id !== id && normalizeLookNameKey(l.name) === key,
  );
  if (clash) return false;
  const next = [...list];
  next[idx] = { ...next[idx]!, name: cleanName };
  return persistCustomLooks(next, storage);
}

/**
 * Xoá 1 look đã lưu. Trả false khi không tìm thấy id; xoá xong mà danh
 * sách rỗng thì gỡ luôn key khỏi storage (xoá là mất hẳn).
 */
export function deleteCustomLook(
  id: string,
  storage?: LookStorage | null,
): boolean {
  const list = loadCustomLooks(storage);
  const next = list.filter((l) => l.id !== id);
  if (next.length === list.length) return false;
  return persistCustomLooks(next, storage);
}

/* ── Sắp xếp + nhân bản look riêng — VÒNG 45 (F3) ───────────────────
 * Thứ tự look = thứ tự mảng trong localStorage: loadCustomLooks trả
 * đúng thứ tự đã lưu, mở lại app vẫn giữ nguyên (round-trip). Panel
 * dùng các hàm dưới để đổi thứ tự / sắp xếp / nhân bản; mọi thay đổi
 * đều ghi lại toàn bộ danh sách qua persistCustomLooks.
 */

export type MoveDirection = 'up' | 'down';
export type LookSortMode = 'name' | 'newest' | 'oldest';

/**
 * Đổi vị trí 1 look lên/xuống 1 bậc trong DANH SÁCH ĐẦY ĐỦ đã lưu
 * (không phải danh sách đang lọc trên panel — V47: khi đang lọc tìm
 * kiếm, nút ↑/↓ vẫn gọi hàm này nên look đổi đúng 1 bậc trong danh
 * sách đầy đủ, kể cả khi look kề trên/dưới nó không nằm trong lọc;
 * panel chỉ dùng vị trí trong danh sách đầy đủ để tắt/mở nút).
 * Trả false khi không tìm thấy id, đã ở đầu/cuối (không còn chỗ đi),
 * hoặc storage không ghi được. Thứ tự mới được lưu lại (mở lại app
 * vẫn giữ).
 */
export function moveCustomLook(
  id: string,
  direction: MoveDirection,
  storage?: LookStorage | null,
): boolean {
  const list = loadCustomLooks(storage);
  const idx = list.findIndex((l) => l.id === id);
  if (idx < 0) return false;
  const target = direction === 'up' ? idx - 1 : idx + 1;
  if (target < 0 || target >= list.length) return false;
  const next = [...list];
  const tmp = next[idx]!;
  next[idx] = next[target]!;
  next[target] = tmp;
  return persistCustomLooks(next, storage);
}

/**
 * Chuyển 1 look tới vị trí index bất kỳ (kẹp về [0, length-1]).
 * Trả false khi không tìm thấy id hoặc storage không ghi được.
 */
export function moveCustomLookTo(
  id: string,
  index: number,
  storage?: LookStorage | null,
): boolean {
  const list = loadCustomLooks(storage);
  const idx = list.findIndex((l) => l.id === id);
  if (idx < 0) return false;
  const next = [...list];
  const [item] = next.splice(idx, 1);
  const clamped = Math.max(0, Math.min(Math.floor(index), next.length));
  next.splice(clamped, 0, item!);
  return persistCustomLooks(next, storage);
}

/**
 * V47 — So sánh tên A–Z theo TỪ ĐIỂN TIẾNG VIỆT TRUYỀN THỐNG:
 * compareVietnameseName (bảng chữ cái cố định + dấu thanh ngang <
 * huyền < hỏi < ngã < sắc < nặng, không ICU/locale — V48 sửa thứ tự
 * dấu từ V47); hoà thì phá hoà bằng tên gốc (chữ thường trước chữ
 * hoa, V48 — theo Vietlex rule 3, khớp Intl.Collator('vi')), rồi
 * createdAt, rồi id. Cùng danh sách tên cho cùng thứ tự ở Node và
 * ở trình duyệt (đã đo, xem evidence/browser-sort-order.json).
 */

/**
 * So 2 tên đã hoà theo compareVietnameseName (chỉ khác hoa/thường
 * hoặc khác dạng hợp nhất/tách dấu của cùng 1 chữ): tại ký tự đầu
 * tiên khác nhau mà chỉ khác hoa/thường, CHỮ THƯỜNG đứng trước chữ
 * hoa (quy tắc từ điển truyền thống — Vietlex rule 3: "The lowercase
 * character has a higher priority than the uppercase character";
 * khớp Intl.Collator('vi') mặc định). Ký tự khác hẳn (không chỉ khác
 * hoa/thường) thì so theo mã ký tự cho ổn định, rồi tới độ dài.
 */
function compareCaseLowerFirst(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const x = a[i]!;
    const y = b[i]!;
    if (x === y) continue;
    if (x.toLowerCase() === y.toLowerCase()) {
      const xLower = x === x.toLowerCase() && x !== x.toUpperCase();
      const yLower = y === y.toLowerCase() && y !== y.toUpperCase();
      if (xLower !== yLower) return xLower ? -1 : 1;
    }
    return x < y ? -1 : 1;
  }
  return a.length - b.length;
}

function compareLookName(a: CustomLook, b: CustomLook): number {
  const byName = compareVietnameseName(a.name, b.name);
  if (byName !== 0) return byName;
  const byCase = compareCaseLowerFirst(a.name, b.name);
  if (byCase !== 0) return byCase;
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Sắp xếp toàn bộ look đã lưu rồi GHI LẠI thứ tự đó vào storage:
 * 'name' = tên A–Z; 'newest' = mới tạo nhất lên đầu; 'oldest' = cũ
 * nhất lên đầu. Trả danh sách đã sắp xếp, hoặc null khi storage
 * không ghi được. Hoà createdAt thì phá hoà bằng tên rồi id (ổn định,
 * không phụ thuộc thứ tự gọi).
 */
export function sortCustomLooks(
  by: LookSortMode,
  storage?: LookStorage | null,
): CustomLook[] | null {
  const list = loadCustomLooks(storage);
  const next = [...list];
  if (by === 'name') {
    next.sort(compareLookName);
  } else if (by === 'newest') {
    next.sort((a, b) => b.createdAt - a.createdAt || compareLookName(a, b));
  } else {
    next.sort((a, b) => a.createdAt - b.createdAt || compareLookName(a, b));
  }
  if (!persistCustomLooks(next, storage)) return null;
  return next;
}

const DUPLICATE_SUFFIX = ' (bản sao)';

/** Tên bản sao: "Tên (bản sao)", cắt gốc cho vừa trần 30 ký tự. */
export function duplicateLookName(base: string): string {
  const clean = sanitizeCustomLookName(base);
  if (clean.length + DUPLICATE_SUFFIX.length <= MAX_CUSTOM_LOOK_NAME) {
    return clean + DUPLICATE_SUFFIX;
  }
  return (
    clean.slice(0, MAX_CUSTOM_LOOK_NAME - DUPLICATE_SUFFIX.length) +
    DUPLICATE_SUFFIX
  );
}

/**
 * Nhân bản 1 look đã lưu: bản sao có id mới, tên "Tên (bản sao)"
 * (trùng tên — kể cả chỉ khác hoa/thường, dấu, khoảng trắng — thì
 * thêm "(1)", "(2)"…),
 * createdAt mới, đúng 10/10 giá trị slider của bản gốc (copy theo
 * giá trị, sửa bản sao không ảnh hưởng bản gốc), chèn ngay sau bản
 * gốc. Trả null khi không tìm thấy id, đã đủ MAX_CUSTOM_LOOKS, hoặc
 * storage không ghi được.
 */
export function duplicateCustomLook(
  id: string,
  storage?: LookStorage | null,
): CustomLook | null {
  const list = loadCustomLooks(storage);
  if (list.length >= MAX_CUSTOM_LOOKS) return null;
  const idx = list.findIndex((l) => l.id === id);
  if (idx < 0) return null;
  const src = list[idx]!;
  const taken = new Set(list.map((l) => normalizeLookNameKey(l.name)));
  const name = uniqueLookName(duplicateLookName(src.name), taken);
  const copy: CustomLook = {
    id: makeCustomLookId(),
    name,
    values: { ...src.values },
    createdAt: Date.now(),
  };
  const next = [...list];
  next.splice(idx + 1, 0, copy);
  if (!persistCustomLooks(next, storage)) return null;
  return copy;
}

/** Áp look riêng của user (cùng nội suy strength như preset có sẵn). */
export function applyCustomLook(
  current: BeautyState,
  look: CustomLook,
  strength: number,
): BeautyState {
  return applyPreset(current, look.values, strength);
}

/* ── Export / Import look riêng — VÒNG 44 (F4, trả nợ V43) ──────────
 * V43 chỉ lưu look vào localStorage trên máy này (không đồng bộ,
 * không export). V44 thêm xuất/nhập file JSON để user mang look sang
 * máy khác (chép file) — file vẫn CHỈ dùng trong app Mê Ảnh, nhập vào
 * cũng chỉ lưu vào localStorage máy này, KHÔNG đồng bộ đám mây.
 *
 * Định dạng file (JSON, UTF-8):
 *   { "format": "me-anh.customLook", "version": 1,
 *     "looks": [{ "id", "name", "values": {10 slider số}, "createdAt" }] }
 * - Export: 1 look hoặc tất cả look đã lưu; values luôn đủ 10 slider.
 * - Import NGHIÊM (strict) — khác với validateCustomLook (kẹp mềm khi
 *   đọc storage nội bộ): thiếu field, tên trống, slider thiếu/không
 *   phải số, giá trị ngoài [0,1] đều làm look đó BỊ LOẠI (ghi rõ lý do);
 *   file sai hẳn (JSON hỏng / sai format / sai version / không có look
 *   hợp lệ nào) thì từ chối toàn bộ, không ghi gì, không throw.
 * - Import luôn cấp id MỚI cho look nhập vào (id trong file chỉ để
 *   kiểm tra đủ field, không dùng lại — tránh đụng id với look đã có).
 * - Trùng TÊN (so khớp KHÔNG phân biệt hoa/thường, dấu, khoảng
 *   trắng thừa — V46: "Mịn Da", "Min Da", "mịn  da" là một tên; xem
 *   normalizeLookNameKey): do user chọn
 *   1 trong 3 cách — 'overwrite' (ghi đè look cũ cùng tên, giữ id cũ),
 *   'rename' (tự đổi thành "Tên (1)", "Tên (2)"…), 'skip' (bỏ qua look
 *   trùng). Panel hỏi trước khi nhập khi phát hiện trùng.
 * - Trần 20 look vẫn giữ: nhập vượt trần thì chỉ nhập tới khi đủ 20,
 *   phần còn lại bị bỏ qua kèm lý do; look đã có không bao giờ bị mất
 *   trừ khi user chọn ghi đè đúng tên đó. Preset mặc định LOOKS không
 *   bao giờ bị chạm (import chỉ ghi vào key localStorage riêng).
 */

export const CUSTOM_LOOK_EXPORT_FORMAT = 'me-anh.customLook';
export const CUSTOM_LOOK_EXPORT_VERSION = 1;

export interface CustomLookExport {
  format: typeof CUSTOM_LOOK_EXPORT_FORMAT;
  version: 1;
  looks: CustomLook[];
}

export type LookImportConflict = 'overwrite' | 'rename' | 'skip';

export interface ImportSkipped {
  name: string;
  reason: string;
}

export interface ImportRenamed {
  from: string;
  to: string;
}

export interface ImportOutcome {
  imported: CustomLook[];
  overwritten: string[];
  renamed: ImportRenamed[];
  skipped: ImportSkipped[];
  /** null = không có lỗi file; khác null = file bị từ chối toàn bộ. */
  error: string | null;
}

export type ParseLookExportResult =
  | { ok: true; data: CustomLookExport; skipped: ImportSkipped[] }
  | { ok: false; error: string };

/** Gói 1 hoặc nhiều look đã lưu thành bản export; rỗng/không hợp lệ → null. */
export function buildLookExport(looks: CustomLook[]): CustomLookExport | null {
  const valid: CustomLook[] = [];
  for (const look of looks) {
    const v = validateCustomLook(look);
    if (v) valid.push(v);
  }
  if (valid.length === 0) return null;
  return {
    format: CUSTOM_LOOK_EXPORT_FORMAT,
    version: CUSTOM_LOOK_EXPORT_VERSION,
    looks: valid,
  };
}

/** Bản export → chuỗi JSON đẹp (2 khoảng trắng) để tải về làm file. */
export function serializeLookExport(data: CustomLookExport): string {
  return JSON.stringify(data, null, 2);
}

/** Xuất 1 hoặc nhiều look ra chuỗi JSON; không có look hợp lệ → null. */
export function exportCustomLooks(looks: CustomLook[]): string | null {
  const data = buildLookExport(looks);
  return data ? serializeLookExport(data) : null;
}

/** Xuất 1 look đã lưu (tìm theo id) ra chuỗi JSON; không có → null. */
export function exportCustomLook(
  id: string,
  storage?: LookStorage | null,
): string | null {
  const look = getCustomLook(id, storage);
  return look ? exportCustomLooks([look]) : null;
}

/** Xuất TẤT CẢ look đã lưu ra chuỗi JSON; chưa có look nào → null. */
export function exportAllCustomLooks(storage?: LookStorage | null): string | null {
  return exportCustomLooks(loadCustomLooks(storage));
}

/**
 * Kiểm tra NGHIÊM 1 record look trong file import. Khác validateCustomLook
 * (kẹp mềm cho storage nội bộ): thiếu slider, sai kiểu, hoặc giá trị ngoài
 * [0,1] đều → null kèm lý do, không kẹp lặng lẽ.
 */
export function validateImportedLook(raw: unknown): { look: CustomLook | null; reason: string } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { look: null, reason: 'không phải đối tượng JSON' };
  }
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || r.id.length === 0) {
    return { look: null, reason: 'thiếu id' };
  }
  if (typeof r.name !== 'string' || sanitizeCustomLookName(r.name).length === 0) {
    return { look: null, reason: 'tên trống hoặc sai kiểu' };
  }
  if (typeof r.values !== 'object' || r.values === null || Array.isArray(r.values)) {
    return { look: null, reason: 'thiếu trường values' };
  }
  const vals = r.values as Record<string, unknown>;
  const values: BeautyLook = {};
  for (const key of BEAUTY_NUMERIC_KEYS) {
    if (!(key in vals)) return { look: null, reason: `thiếu slider ${key}` };
    const v = vals[key];
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      return { look: null, reason: `slider ${key} không phải số` };
    }
    if (v < 0 || v > 1) {
      return { look: null, reason: `slider ${key} = ${v} ngoài [0,1]` };
    }
    values[key] = v;
  }
  const createdAt =
    typeof r.createdAt === 'number' && Number.isFinite(r.createdAt)
      ? r.createdAt
      : 0;
  return {
    look: {
      id: r.id,
      name: sanitizeCustomLookName(r.name),
      values,
      createdAt,
    },
    reason: '',
  };
}

/**
 * Đọc + kiểm tra toàn bộ file JSON import. File sai hẳn → { ok:false }
 * kèm lỗi rõ ràng, không throw, không ghi gì. Look lẻ hỏng → bỏ qua
 * kèm lý do trong error chỉ khi KHÔNG còn look hợp lệ nào; nếu còn
 * look hợp lệ thì vẫn ok (các look hỏng được liệt kê ở ImportOutcome
 * khi gọi importCustomLooks — parse chỉ giữ look hợp lệ).
 */
export function parseLookExport(text: string): ParseLookExportResult {
  if (typeof text !== 'string' || text.trim().length === 0) {
    return { ok: false, error: 'File trống, không có nội dung để nhập.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'File JSON không đọc được (cú pháp JSON lỗi, có thể file bị cắt nửa).' };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'File không đúng định dạng look của Mê Ảnh (cần 1 đối tượng JSON).' };
  }
  const p = parsed as Record<string, unknown>;
  if (p.format !== CUSTOM_LOOK_EXPORT_FORMAT) {
    return { ok: false, error: 'File không phải file look của Mê Ảnh (sai format).' };
  }
  if (p.version !== CUSTOM_LOOK_EXPORT_VERSION) {
    return { ok: false, error: `Phiên bản file look không được hỗ trợ (version ${String(p.version)}, app chỉ đọc version ${CUSTOM_LOOK_EXPORT_VERSION}).` };
  }
  if (!Array.isArray(p.looks) || p.looks.length === 0) {
    return { ok: false, error: 'File không chứa look nào để nhập.' };
  }
  const valid: CustomLook[] = [];
  const skipped: ImportSkipped[] = [];
  p.looks.forEach((item, i) => {
    const { look, reason } = validateImportedLook(item);
    if (look) valid.push(look);
    else skipped.push({ name: `look thứ ${i + 1} trong file`, reason });
  });
  if (valid.length === 0) {
    return {
      ok: false,
      error: `File không chứa look hợp lệ nào (${skipped.map((s) => `${s.name}: ${s.reason}`).join('; ')}).`,
    };
  }
  return { ok: true, data: { format: CUSTOM_LOOK_EXPORT_FORMAT, version: 1, looks: valid }, skipped };
}

/**
 * Tên chưa trùng: "Tên (1)", "Tên (2)"…; cắt gốc cho vừa trần 30 ký tự.
 * `taken` là tập các KHOÁ TÊN đã chuẩn hoá (normalizeLookNameKey) nên
 * so trùng KHÔNG phân biệt hoa/thường, dấu, khoảng trắng thừa (V46).
 */
export function uniqueLookName(base: string, taken: Set<string>): string {
  if (!taken.has(normalizeLookNameKey(base))) return sanitizeCustomLookName(base);
  for (let n = 1; n < 1000; n++) {
    const suffix = ` (${n})`;
    const cand = `${sanitizeCustomLookName(base).slice(0, MAX_CUSTOM_LOOK_NAME - suffix.length)}${suffix}`;
    if (!taken.has(normalizeLookNameKey(cand))) return cand;
  }
  return sanitizeCustomLookName(base);
}

/**
 * Nhập file JSON look vào kho. Không throw; file sai hẳn → error khác
 * null và không ghi gì. Look trùng tên xử lý theo `conflict` (mặc định
 * 'rename'). Vượt trần 20 look → chỉ nhập tới khi đủ 20, còn lại bỏ
 * qua kèm lý do. Look nhập vào được cấp id mới.
 */
export function importCustomLooks(
  text: string,
  conflict: LookImportConflict = 'rename',
  storage?: LookStorage | null,
): ImportOutcome {
  const empty: ImportOutcome = {
    imported: [],
    overwritten: [],
    renamed: [],
    skipped: [],
    error: null,
  };
  const parsed = parseLookExport(text);
  if (!parsed.ok) return { ...empty, error: parsed.error };
  const list = loadCustomLooks(storage);
  const taken = new Set(list.map((l) => normalizeLookNameKey(l.name)));
  const next = [...list];
  const outcome: ImportOutcome = { ...empty, skipped: [...parsed.skipped] };
  for (const src of parsed.data.looks) {
    const nameTaken = taken.has(normalizeLookNameKey(src.name));
    if (nameTaken && conflict === 'skip') {
      outcome.skipped.push({ name: src.name, reason: 'trùng tên look đã có' });
      continue;
    }
    if (nameTaken && conflict === 'overwrite') {
      const idx = next.findIndex(
        (l) => normalizeLookNameKey(l.name) === normalizeLookNameKey(src.name),
      );
      if (idx >= 0) {
        next[idx] = { ...next[idx]!, values: src.values, createdAt: src.createdAt };
        outcome.overwritten.push(src.name);
        continue;
      }
      // Tên trùng nhưng không tìm thấy trong danh sách (không xảy ra
      // trong luồng thường) → rơi xuống nhập mới.
    }
    let finalName = src.name;
    if (nameTaken && conflict === 'rename') {
      finalName = uniqueLookName(src.name, taken);
      outcome.renamed.push({ from: src.name, to: finalName });
    }
    if (next.length >= MAX_CUSTOM_LOOKS) {
      outcome.skipped.push({ name: src.name, reason: `đã đủ ${MAX_CUSTOM_LOOKS} look` });
      continue;
    }
    const look: CustomLook = {
      id: makeCustomLookId(),
      name: finalName,
      values: src.values,
      createdAt: src.createdAt,
    };
    next.push(look);
    taken.add(normalizeLookNameKey(finalName));
    outcome.imported.push(look);
  }
  if (outcome.imported.length === 0 && outcome.overwritten.length === 0) {
    // Không có gì để ghi (toàn bị bỏ qua) → không chạm storage.
    return outcome;
  }
  if (!persistCustomLooks(next, storage)) {
    return {
      imported: [],
      overwritten: [],
      renamed: [],
      skipped: outcome.skipped,
      error: 'Không ghi được vào bộ nhớ trình duyệt, chưa nhập look nào.',
    };
  }
  return outcome;
}
