/* Hình nền (wallpaper) — VÒNG 41 (F4) + VÒNG 43 (F7).
 * Meitu có mục "Hình Nền" trên trang chủ (MEITU-COMPARISON-39 §2, nguồn A07:
 * chỉ xác minh có NHÃN + icon — không xác minh cỡ/chế độ cụ thể của Meitu).
 * Bản này: xuất ảnh theo cỡ màn hình chuẩn phổ biến (iPhone / Full HD /
 * QHD+), 3 chế độ vừa ảnh, vạch vùng an toàn lúc xem trước.
 * V43 (F7): thêm 4 cỡ màn hình thật (iPhone 14 Pro Max 1290×2796, iPhone SE
 * 750×1334, Galaxy S24 1080×2340, QHD 16:9 1440×2560 — số liệu kiểm chứng
 * bằng tìm kiếm web trước khi chốt, xem f7-report.md) + 8 mẫu nền
 * (màu trơn / gradient 2–3 màu / nền mờ phủ tối-sáng).
 * V44 (F8): thêm 3 cỡ tablet thật (iPad Pro 12.9" 2048×2732, iPad Air 11"
 * 1640×2360, Galaxy Tab S9 1600×2560 — số liệu kiểm chứng bằng tìm kiếm
 * web có nguồn trước khi chốt, xem f8-report.md). Cỡ tablet dùng chung
 * toàn bộ logic V41/V43 (3 chế độ, 8 mẫu nền, safe area 15%); không thêm
 * tool, không đổi hành vi cỡ điện thoại đã có.
 * V45 (F5): thêm 4 cỡ tablet thật nữa (iPad Pro 13" M4 2064×2752,
 * iPad Pro 11" M4 1668×2420, Galaxy Tab S9+ 1752×2800, Galaxy Tab S9 Ultra
 * 1848×2960 — số liệu kiểm chứng bằng tìm kiếm web có nguồn trước khi
 * chốt, xem f5-report.md). LƯU Ý: iPad Pro 11" M4 là 1668×2420 (Apple
 * Support: "2420-by-1668"); 1668×2388 là iPad Pro 11" thế hệ cũ
 * (M1/M2, 2018–2022), KHÔNG dùng cho cỡ M4 này. Tổng 15 cỡ.
 * V46 (F3): thêm 3 cỡ thật nữa (iPad Pro 11" cũ M1/M2 1668×2388,
 * iPhone 17 1206×2622, Galaxy S25 Ultra 1440×3120 — số liệu kiểm chứng
 * bằng tìm kiếm web có nguồn trước khi chốt, xem f3-report.md).
 * Tổng 18 cỡ. Cỡ mới dùng chung toàn bộ logic V41/V43/V44/V45.
 * V47 (F3): thêm 3 cỡ thật nữa (iPhone 17 Pro Max 1320×2868,
 * iPad mini 7 (A17 Pro) 1488×2266, Galaxy Z Fold 7 màn hình ngoài
 * 1080×2520 — số liệu kiểm chứng bằng tìm kiếm web có nguồn trước khi
 * chốt, xem f3-report.md). Tổng 21 cỡ. Cỡ mới dùng chung toàn bộ logic
 * V41/V43/V44/V45/V46.
 * V48 (F3): thêm 3 cỡ thật nữa (iPhone Air 1260×2736, Google Pixel 9
 * Pro XL 1344×2992, OnePlus 13 1440×3168 — số liệu kiểm chứng bằng
 * tìm kiếm web có nguồn trước khi chốt, xem f3-report.md). Tổng 24 cỡ.
 * Cỡ mới dùng chung toàn bộ logic V41/V43/V44/V45/V46/V47.
 * V49 (F3): thêm 3 cỡ thật nữa (Google Pixel 9 Pro 1280×2856,
 * iPhone 15 1179×2556, Google Pixel 9 1080×2424 — số liệu kiểm chứng
 * bằng tìm kiếm web có nguồn trước khi chốt, xem f3-report.md).
 * Tổng 27 cỡ. Cỡ mới dùng chung toàn bộ logic V41/V43/V44/V45/
 * V46/V47/V48.
 * V50 (F3): thêm 3 cỡ thật nữa (iPhone 14 Plus 1284×2778,
 * Galaxy S23 Ultra 1440×3088, iPhone 11 828×1792 — số liệu kiểm
 * chứng bằng tìm kiếm web có nguồn trước khi chốt, xem f3-report.md).
 * Tổng 30 cỡ. Cỡ mới dùng chung toàn bộ logic V41/V43/V44/V45/
 * V46/V47/V48/V49.
 * V51 (F3): thêm 3 cỡ thật nữa (iPhone X 1125×2436,
 * iPhone XS Max 1242×2688, Galaxy Z Fold 6 (màn ngoài) 968×2376 —
 * số liệu kiểm chứng bằng tìm kiếm web có nguồn trước khi chốt,
 * xem f3-report.md). Tổng 33 cỡ. Cỡ mới dùng chung toàn bộ logic
 * V41/V43/V44/V45/V46/V47/V48/V49/V50.
 * Toàn bộ logic pixel là hàm thuần trên ImageData nên kiểm chứng được bằng
 * Node mà không cần DOM; chỉ renderWallpaperCanvas chạm Canvas.
 *
 * Quy tắc:
 * - fill: cắt phủ kín (cover) — ảnh lấp đầy khung, phần thừa bị cắt.
 * - fit-blur: ảnh vừa khung (contain), nền là chính ảnh đó phủ kín + làm mờ.
 * - fit-color: ảnh vừa khung, nền là màu đặc do người dùng chọn.
 * - Mẫu nền chỉ tác động lên PHẦN NỀN: gradient / màu trơn chỉ áp ở chế
 *   độ fit-color; phủ tối/sáng chỉ áp ở chế độ fit-blur (sau bước mờ).
 *   Ở chế độ fill không có nền nên mẫu nền bị bỏ qua (không đổi pixel).
 * - Vạch vùng an toàn (15% trên cùng, chỗ đồng hồ/trạng thái) CHỈ hiện lúc
 *   xem trước; ảnh xuất KHÔNG có vạch trừ khi bật exportSafeArea.
 */
export type WallpaperSizeId =
  | 'iphone'
  | 'fhd'
  | 'fhdplus'
  | 'qhd'
  | 'iphone14promax'
  | 'iphonese'
  | 'galaxys24'
  | 'qhd169'
  | 'ipadpro129'
  | 'ipadair11'
  | 'galaxytabs9'
  | 'ipadpro13m4'
  | 'ipadpro11m4'
  | 'galaxytabs9plus'
  | 'galaxytabs9ultra'
  | 'ipadpro11old'
  | 'iphone17'
  | 'galaxys25ultra'
  | 'iphone17promax'
  | 'ipadmini7'
  | 'galaxyzfold7cover'
  | 'iphoneair'
  | 'pixel9proxl'
  | 'oneplus13'
  | 'pixel9pro'
  | 'iphone15'
  | 'pixel9'
  | 'iphone14plus'
  | 'galaxys23ultra'
  | 'iphone11'
  | 'iphonex'
  | 'iphonexsmax'
  | 'galaxyzfold6cover';

export interface WallpaperSize {
  id: WallpaperSizeId;
  label: string;
  note: string;
  w: number;
  h: number;
}

export const WALLPAPER_SIZES: WallpaperSize[] = [
  {
    id: 'iphone',
    label: 'iPhone',
    note: '1170 × 2532 (19.5:9)',
    w: 1170,
    h: 2532,
  },
  {
    id: 'fhd',
    label: 'Full HD',
    note: '1080 × 1920 (16:9)',
    w: 1080,
    h: 1920,
  },
  {
    id: 'fhdplus',
    label: 'Full HD+',
    note: '1080 × 2400 (20:9)',
    w: 1080,
    h: 2400,
  },
  {
    id: 'qhd',
    label: 'QHD+',
    note: '1440 × 3200 (20:9)',
    w: 1440,
    h: 3200,
  },
  // V43 (F7) — 4 cỡ màn hình điện thoại thật, đã kiểm chứng số liệu:
  // - iPhone 14 Pro Max 1290×2796 (PhoneArena: "2796x1290px, 19.5:9").
  // - iPhone SE (thế hệ 3) 750×1334 (Apple Tech Specs: "1334-by-750-pixel").
  // - Galaxy S24 1080×2340 (Samsung chính thức: "FHD+ (2340 x 1080)").
  // - QHD 16:9 1440×2560 (GSMArena Galaxy S7: "1440 x 2560 pixels, 16:9").
  {
    id: 'iphone14promax',
    label: 'iPhone 14 Pro Max',
    note: '1290 × 2796 (19.5:9)',
    w: 1290,
    h: 2796,
  },
  {
    id: 'iphonese',
    label: 'iPhone SE',
    note: '750 × 1334 (16:9)',
    w: 750,
    h: 1334,
  },
  {
    id: 'galaxys24',
    label: 'Galaxy S24',
    note: '1080 × 2340 (19.5:9)',
    w: 1080,
    h: 2340,
  },
  {
    id: 'qhd169',
    label: 'QHD 16:9',
    note: '1440 × 2560 (16:9)',
    w: 1440,
    h: 2560,
  },
  // V44 (F8) — 3 cỡ tablet thật, đã kiểm chứng số liệu (dọc = w × h):
  // - iPad Pro 12.9" 2048×2732 (Apple Support, iPad Pro 12.9" Tech Specs:
  //   "2732-by-2048 resolution at 264 ppi", tỉ lệ 4:3).
  // - iPad Air 11" (M2, 2024) 1640×2360 (PhoneArena so sánh thông số:
  //   "2360x1640px, 261 PPI").
  // - Galaxy Tab S9 1600×2560 (PhoneArena: "2560x1600px, 16:10 ratio";
  //   Notebookcheck: "WQXGA (1600 x 2560)").
  {
    id: 'ipadpro129',
    label: 'iPad Pro 12.9"',
    note: '2048 × 2732 (4:3)',
    w: 2048,
    h: 2732,
  },
  {
    id: 'ipadair11',
    label: 'iPad Air 11"',
    note: '1640 × 2360',
    w: 1640,
    h: 2360,
  },
  {
    id: 'galaxytabs9',
    label: 'Galaxy Tab S9',
    note: '1600 × 2560 (16:10)',
    w: 1600,
    h: 2560,
  },
  // V45 (F5) — 4 cỡ tablet thật nữa, đã kiểm chứng số liệu (dọc = w × h):
  // - iPad Pro 13" (M4, 2024) 2064×2752 (Apple Support, iPad Pro 13-inch
  //   (M4) Tech Specs: "2752-by-2064-pixel resolution at 264 ppi", 4:3).
  // - iPad Pro 11" (M4, 2024) 1668×2420 (Apple Support, iPad Pro 11-inch
  //   (M4) Tech Specs: "2420-by-1668-pixel resolution at 264 ppi").
  //   LƯU Ý: 1668×2388 là iPad Pro 11" thế hệ cũ (M1/M2), không phải M4.
  // - Galaxy Tab S9+ 1752×2800 (GSMArena: "1752 x 2800 pixels, 16:10";
  //   Notebookcheck: "12.40 inch 16:10, 2800 x 1752 pixel 266 PPI").
  // - Galaxy Tab S9 Ultra 1848×2960 (Notebookcheck: "14.60 inch 16:10,
  //   2960 x 1848 pixel 239 PPI"; PhoneArena: "2960x1848px, 16:10, 239 PPI").
  {
    id: 'ipadpro13m4',
    label: 'iPad Pro 13" M4',
    note: '2064 × 2752 (4:3)',
    w: 2064,
    h: 2752,
  },
  {
    id: 'ipadpro11m4',
    label: 'iPad Pro 11" M4',
    note: '1668 × 2420',
    w: 1668,
    h: 2420,
  },
  {
    id: 'galaxytabs9plus',
    label: 'Galaxy Tab S9+',
    note: '1752 × 2800 (16:10)',
    w: 1752,
    h: 2800,
  },
  {
    id: 'galaxytabs9ultra',
    label: 'Galaxy Tab S9 Ultra',
    note: '1848 × 2960 (16:10)',
    w: 1848,
    h: 2960,
  },
  // V46 (F3) — 3 cỡ thật nữa, đã kiểm chứng số liệu (dọc = w × h):
  // - iPad Pro 11" thế hệ cũ (M1/M2, 2018–2022) 1668×2388 (Apple Tech
  //   Specs qua iDownloadBlog/XDA: "2388-by-1668-pixel resolution at 264
  //   ppi"; 9to5Mac: "Resolution 2388 x 1668" cho cả M1 lẫn M2).
  //   Đây chính là số 1668×2388 mà F5 đã ghi chú là KHÔNG phải M4.
  // - iPhone 17 (2025) 1206×2622 (Apple Support, iPhone 17 Tech Specs:
  //   "2622-by-1206-pixel resolution at 460 ppi"; PhoneArena:
  //   "2622x1206px, 19.5:9 ratio, 458 PPI").
  // - Galaxy S25 Ultra 1440×3120 (GSMArena: "1440 x 3120 pixels, 19.5:9
  //   ratio (~498 ppi density)"; PhoneArena: "3120x1440px, 19.5:9, 498 PPI").
  //   LƯU Ý: Galaxy S25 thường là 1080×2340 — TRÙNG Galaxy S24 đã có nên
  //   KHÔNG thêm; chỉ thêm bản Ultra (1440×3120) là cỡ mới thật.
  {
    id: 'ipadpro11old',
    label: 'iPad Pro 11" (M1/M2)',
    note: '1668 × 2388',
    w: 1668,
    h: 2388,
  },
  {
    id: 'iphone17',
    label: 'iPhone 17',
    note: '1206 × 2622 (19.5:9)',
    w: 1206,
    h: 2622,
  },
  {
    id: 'galaxys25ultra',
    label: 'Galaxy S25 Ultra',
    note: '1440 × 3120 (19.5:9)',
    w: 1440,
    h: 3120,
  },
  // V47 (F3) — 3 cỡ thật nữa, đã kiểm chứng số liệu (dọc = w × h):
  // - iPhone 17 Pro Max (2025) 1320×2868 (PhoneArena: "2868x1320px,
  //   19.5:9 ratio, 458 PPI", nhất quán qua nhiều trang so sánh + trang
  //   riêng của máy; cùng 458 PPI với iPhone 17/17 Pro).
  //   LƯU Ý: iPhone 17 Pro là 1206×2622 — TRÙNG iPhone 17 đã có nên
  //   KHÔNG thêm; chỉ thêm bản Pro Max (1320×2868) là cỡ mới thật.
  // - iPad mini 7 (A17 Pro, 2024) 1488×2266 (Wikipedia: "2266×1488 px
  //   (326 ppi)"; iFixit: "2266 × 1488 pixel resolution (326 ppi)";
  //   PhoneArena: "2266x1488px, 327 PPI").
  // - Galaxy Z Fold 7 màn hình ngoài (cover, 2025) 1080×2520
  //   (Wikipedia: "1080 x 2520 pixels, 21:9 aspect ratio, 422 ppi";
  //   PhoneArena: "2520 x 1080 px", màn hình ngoài 6.5 inch).
  //   LƯU Ý: màn hình chính (mở ra) của Z Fold 7 là 1968×2184 — gần
  //   vuông (1.11:1), KHÔNG thêm vòng này; chỉ thêm màn hình ngoài
  //   dạng điện thoại (21:9) là cỡ mới thật.
  {
    id: 'iphone17promax',
    label: 'iPhone 17 Pro Max',
    note: '1320 × 2868 (19.5:9)',
    w: 1320,
    h: 2868,
  },
  {
    id: 'ipadmini7',
    label: 'iPad mini 7',
    note: '1488 × 2266',
    w: 1488,
    h: 2266,
  },
  {
    id: 'galaxyzfold7cover',
    label: 'Galaxy Z Fold 7 (màn ngoài)',
    note: '1080 × 2520 (21:9)',
    w: 1080,
    h: 2520,
  },
  // V48 (F3) — 3 cỡ thật nữa, đã kiểm chứng số liệu (dọc = w × h):
  // - iPhone Air (2025) 1260×2736 (Apple Support, iPhone Air Tech Specs:
  //   "2736-by-1260-pixel resolution at 460 ppi"; PhoneArena:
  //   "2736x1260px, 19.5:9 ratio, 463 PPI"; DXOMARK: "1260 x 2736
  //   pixels, (~460 ppi density)", tỉ lệ 19.5:9).
  // - Google Pixel 9 Pro XL (2024) 1344×2992 (GSMArena: "1344 x 2992
  //   pixels, 20:9 ratio (~486 ppi density)"; Google One-Pager chính
  //   thức: "1344 x 2992 LTPO OLED at 486 PPI"; PhoneArena:
  //   "2992x1344px, 20:9 ratio, 482 PPI").
  // - OnePlus 13 (2025) 1440×3168 (GSMArena: "1440 x 3168 pixels
  //   (~510 ppi density)"; PhoneArena so sánh: "3168x1440px, 20:9
  //   ratio, 510 PPI").
  //   LƯU Ý: iPhone 17 Pro là 1206×2622 — TRÙNG iPhone 17 đã có nên
  //   KHÔNG thêm (như V47 đã ghi). iPhone 16 Pro Max là 1320×2868
  //   (PhoneArena: "2868x1320px, 19.5:9 ratio, 458 PPI") — TRÙNG
  //   iPhone 17 Pro Max đã có nên KHÔNG thêm; iPhone 16 Pro là
  //   1206×2622 — TRÙNG iPhone 17 nên KHÔNG thêm. Màn hình chính
  //   (mở ra) của Galaxy Z Fold 7 là 1968×2184 — gần vuông (1.11:1),
  //   KHÔNG thêm (như V47 đã ghi).
  {
    id: 'iphoneair',
    label: 'iPhone Air',
    note: '1260 × 2736 (19.5:9)',
    w: 1260,
    h: 2736,
  },
  {
    id: 'pixel9proxl',
    label: 'Pixel 9 Pro XL',
    note: '1344 × 2992 (20:9)',
    w: 1344,
    h: 2992,
  },
  {
    id: 'oneplus13',
    label: 'OnePlus 13',
    note: '1440 × 3168 (20:9)',
    w: 1440,
    h: 3168,
  },
  // V49 (F3) — 3 cỡ thật nữa, đã kiểm chứng số liệu riêng vòng này
  // (dọc = w × h), trước khi chốt:
  // - Google Pixel 9 Pro (2024) 1280×2856 (GSMArena: "1280 x 2856
  //   pixels, 20:9 ratio (~495 ppi density)"; PhoneArena so sánh:
  //   "2856x1280px, 20:9 ratio, 497 PPI"). Đây chính là cỡ mà F3 V48
  //   đã thấy nhất quán qua nhiều nguồn nhưng chưa kiểm chứng riêng —
  //   vòng này đã kiểm chứng riêng bằng 2 nguồn độc lập.
  // - iPhone 15 (2023) 1179×2556 (Apple Support, iPhone 15 Tech Specs:
  //   "2556-by-1179-pixel resolution at 460 ppi"; PhoneArena:
  //   "2556x1179px, 19.5:9 ratio, 461 PPI"; GSMArena:
  //   "1179x2556px resolution, 19.51:9 aspect ratio, 461ppi").
  // - Google Pixel 9 (2024) 1080×2424 (Google Store chính thức,
  //   Pixel 9 Technical Specs: "1080 x 2424 OLED at 422 PPI";
  //   GSMArena: "1080 x 2424 pixels, 20:9 ratio (~422 ppi density)").
  //   LƯU Ý: bảng so sánh PhoneArena có chỗ ghi Pixel 9 là
  //   2400x1080 — SAI so với nguồn chính thức của Google (2424);
  //   lấy số chính thức 2424, không lấy số 2400 của bảng so sánh.
  //   LƯU Ý (đã loại): iPhone 17 Pro là 1206×2622 — TRÙNG iPhone 17
  //   đã có nên KHÔNG thêm; iPhone 16 Pro Max là 1320×2868 — TRÙNG
  //   iPhone 17 Pro Max đã có nên KHÔNG thêm; iPhone 16 Pro là
  //   1206×2622 — TRÙNG iPhone 17 nên KHÔNG thêm; iPhone 16 là
  //   1179×2556 — TRÙNG iPhone 15 (mới thêm vòng này) nên KHÔNG
  //   thêm; Pixel 9a là 1080×2424 — TRÙNG Pixel 9 nên KHÔNG thêm;
  //   Pixel 10 Pro là 1280×2856 — TRÙNG Pixel 9 Pro nên KHÔNG thêm;
  //   màn hình chính (mở ra) của Galaxy Z Fold 7 là 1968×2184 —
  //   gần vuông (1.11:1), KHÔNG thêm (như V47/V48 đã ghi).
  {
    id: 'pixel9pro',
    label: 'Pixel 9 Pro',
    note: '1280 × 2856 (20:9)',
    w: 1280,
    h: 2856,
  },
  {
    id: 'iphone15',
    label: 'iPhone 15',
    note: '1179 × 2556 (19.5:9)',
    w: 1179,
    h: 2556,
  },
  {
    id: 'pixel9',
    label: 'Pixel 9',
    note: '1080 × 2424 (20:9)',
    w: 1080,
    h: 2424,
  },
  // V50 (F3) — 3 cỡ thật nữa, đã kiểm chứng số liệu riêng vòng này
  // (dọc = w × h), trước khi chốt:
  // - iPhone 14 Plus (2022) 1284×2778 (Apple Support, iPhone 14 Plus
  //   Tech Specs: "2778x1284-pixel resolution at 458 ppi"; GSMArena:
  //   "1284 x 2778 pixels, 19.5:9 ratio (~458 ppi density)";
  //   Notebookcheck: "2778 x 1284 pixel 458 PPI").
  // - Galaxy S23 Ultra (2023) 1440×3088 (GSMArena: "1440 x 3088
  //   pixels, 19.3:9 ratio (~500 ppi density)"; PhoneArena so sánh:
  //   "3088x1440px, 19.3:9 ratio, 501 PPI").
  // - iPhone 11 (2019) 828×1792 (Wikipedia: "1792×828 px (326 ppi)";
  //   GSMArena: "828 x 1792 pixels, 19.5:9 ratio (~326 ppi density)";
  //   PhoneArena: "1792x828px, 19.5:9 ratio, 324 PPI"; Apple Tech
  //   Specs: "1792‑by‑828‑pixel resolution at 326 ppi").
  //   LƯU Ý (đã loại, ghi để không ai thêm nhầm sau này):
  //   - iPhone 15 Plus là 1290×2796 (Apple Support, iPhone 15 Plus
  //     Tech Specs: "2796‑by‑1290-pixel resolution at 460 ppi") —
  //     TRÙNG iPhone 14 Pro Max đã có nên KHÔNG thêm. CẨN THẬN:
  //     nhiều trang bên thứ ba ghi nhầm iPhone 15 Plus là
  //     1284×2778 — đó là số của iPhone 14 Plus, không phải 15 Plus.
  //   - iPhone XR là 828×1792 — TRÙNG iPhone 11 (mới thêm vòng này)
  //     nên KHÔNG thêm.
  //   - Galaxy S24 Ultra là 1440×3120 (Samsung chính thức: QHD+
  //     "3120 x 1440"; GSMArena: "1440 x 3120 pixels, 19.5:9") —
  //     TRÙNG Galaxy S25 Ultra đã có nên KHÔNG thêm. LƯU Ý: bảng so
  //     sánh PhoneArena có chỗ ghi S24 Ultra là 3088x1440 — SAI,
  //     3088 là số của S23 Ultra; lấy số chính thức 3120.
  //   - iPhone 17 Pro là 1206×2622 — TRÙNG iPhone 17 đã có nên
  //     KHÔNG thêm; iPhone 16 Pro Max là 1320×2868 — TRÙNG iPhone 17
  //     Pro Max đã có nên KHÔNG thêm; iPhone 16 Pro là 1206×2622 —
  //     TRÙNG iPhone 17 nên KHÔNG thêm; iPhone 16 là 1179×2556 —
  //     TRÙNG iPhone 15 nên KHÔNG thêm; Pixel 9a là 1080×2424 —
  //     TRÙNG Pixel 9 nên KHÔNG thêm; Pixel 10 Pro là 1280×2856 —
  //     TRÙNG Pixel 9 Pro nên KHÔNG thêm; màn hình chính (mở ra)
  //     của Galaxy Z Fold 7 là 1968×2184 — gần vuông (1.11:1),
  //     KHÔNG thêm (như V47/V48/V49 đã ghi).
  {
    id: 'iphone14plus',
    label: 'iPhone 14 Plus',
    note: '1284 × 2778 (19.5:9)',
    w: 1284,
    h: 2778,
  },
  {
    id: 'galaxys23ultra',
    label: 'Galaxy S23 Ultra',
    note: '1440 × 3088 (19.3:9)',
    w: 1440,
    h: 3088,
  },
  {
    id: 'iphone11',
    label: 'iPhone 11',
    note: '828 × 1792 (19.5:9)',
    w: 828,
    h: 1792,
  },
  // V51 (F3) — 3 cỡ thật nữa, đã kiểm chứng số liệu riêng vòng này
  // (dọc = w × h), trước khi chốt:
  // - iPhone X (2017) 1125×2436 (Apple Support, iPhone X Tech Specs:
  //   "2436-by-1125-pixel resolution at 458 ppi"; PhoneArena:
  //   "2436x1125px, 19.5:9 ratio, 459 PPI"; GSMArena: "1125 x 2436
  //   pixels, 19.5:9 ratio (~458 ppi density)").
  // - iPhone XS Max (2018) 1242×2688 (iFixit trích thông số Apple:
  //   "2688-by-1242-pixel resolution at 458 ppi"; Wikipedia:
  //   "2688×1242 px"; GSMArena: "1242 x 2688 pixels, 19.5:9 ratio
  //   (~458 ppi density)"; PhoneArena: "2688x1242px, 19.5:9 ratio,
  //   458 PPI").
  // - Galaxy Z Fold 6 màn hình ngoài (cover, 2024) 968×2376
  //   (Wikipedia: "968 × 2376 pixels, 22:9 aspect ratio, 410 ppi";
  //   GSMArena: "6.3 inches, 968 x 2376 pixels, 410 ppi";
  //   PhoneArena: "2376 x968 px", nhất quán qua nhiều trang so sánh).
  //   LƯU Ý (đã loại, ghi để không ai thêm nhầm sau này):
  //   - iPhone XS là 1125×2436 — TRÙNG iPhone X (mới thêm vòng này)
  //     nên KHÔNG thêm (Wikipedia: "2436×1125 px"; PhoneArena:
  //     "2436x1125px, 19.5:9 ratio, 459 PPI").
  //   - iPhone 13 là 1170×2532 — TRÙNG iPhone đã có nên KHÔNG thêm
  //     (PhoneArena so sánh: "2532x1170px, 19.5:9 ratio, 457 PPI").
  //   - iPhone 13 Pro Max là 1284×2778 — TRÙNG iPhone 14 Plus đã có
  //     nên KHÔNG thêm (PhoneArena so sánh: "2778x1284px, 19.5:9
  //     ratio, 457 PPI").
  //   - Màn hình chính (mở ra) của Galaxy Z Fold 6 là 1856×2160 —
  //     gần vuông (1.16:1), KHÔNG thêm (Wikipedia: "1856 × 2160
  //     pixels"; GSMArena: "1856 x 2160 pixels (~374 ppi density)"),
  //     như màn hình chính Z Fold 7 đã loại từ V47.
  //   - Galaxy Z Fold Special Edition màn ngoài là 1080×2520 —
  //     TRÙNG Galaxy Z Fold 7 (màn ngoài) đã có nên KHÔNG thêm
  //     (Wikipedia: "2520 × 1080 (422 ppi)"); màn chính của nó là
  //     1968×2184 — gần vuông, KHÔNG thêm.
  //   - Google Pixel 10 Pro Fold màn ngoài là 1080×2424 — TRÙNG
  //     Pixel 9 đã có nên KHÔNG thêm (PhoneArena so sánh:
  //     "2424 x1080 px").
  //   - Các cỡ đã loại từ V47–V50 vẫn loại: iPhone 17 Pro / 16 Pro
  //     (TRÙNG iPhone 17), iPhone 16 Pro Max (TRÙNG iPhone 17 Pro
  //     Max), iPhone 16 (TRÙNG iPhone 15), Pixel 9a (TRÙNG Pixel 9),
  //     Pixel 10 Pro (TRÙNG Pixel 9 Pro), iPhone 15 Plus (TRÙNG
  //     iPhone 14 Pro Max), iPhone XR (TRÙNG iPhone 11), Galaxy S24
  //     Ultra (TRÙNG Galaxy S25 Ultra), màn hình chính Z Fold 7
  //     1968×2184 (gần vuông).
  {
    id: 'iphonex',
    label: 'iPhone X',
    note: '1125 × 2436 (19.5:9)',
    w: 1125,
    h: 2436,
  },
  {
    id: 'iphonexsmax',
    label: 'iPhone XS Max',
    note: '1242 × 2688 (19.5:9)',
    w: 1242,
    h: 2688,
  },
  {
    id: 'galaxyzfold6cover',
    label: 'Galaxy Z Fold 6 (màn ngoài)',
    note: '968 × 2376 (22:9)',
    w: 968,
    h: 2376,
  },
];

export function getWallpaperSize(id: WallpaperSizeId): WallpaperSize {
  const size = WALLPAPER_SIZES.find((item) => item.id === id);
  if (!size) {
    throw new Error(`Kích thước hình nền không hợp lệ: ${id}`);
  }
  return size;
}

/* Mẫu nền — VÒNG 43 (F7). Mẫu chỉ tác động lên PHẦN NỀN của hình nền:
 * - 'solid': màu trơn đặt sẵn — chỉ áp ở chế độ fit-color (thay bgColor).
 * - 'gradient': gradient dọc 2–3 màu — chỉ áp ở chế độ fit-color.
 * - 'blur-tint': phủ màu lên nền mờ — chỉ áp ở chế độ fit-blur, sau bước
 *   mờ; tint 0..1 là tỉ lệ pha màu phủ (0,35 = 35% màu phủ, 65% nền mờ).
 * 'none' = không mẫu: giữ hành vi V41 (bgColor / mờ gốc).
 * Màu mẫu là màu đặt sẵn của app, không phải mẫu gốc Meitu (ghi rõ panel).
 */
export type WallpaperBgPresetId =
  | 'none'
  | 'solid-rose'
  | 'solid-mint'
  | 'gradient-sunset'
  | 'gradient-ocean'
  | 'gradient-dusk'
  | 'blur-dark'
  | 'blur-light';

export type WallpaperBgPresetKind = 'solid' | 'gradient' | 'blur-tint';

export interface WallpaperBgPreset {
  id: WallpaperBgPresetId;
  label: string;
  kind: WallpaperBgPresetKind;
  /** Màu mẫu ('#RRGGBB'): solid/blur-tint = 1 màu; gradient = 2–3 điểm dừng. */
  colors: string[];
  /** Tỉ lệ pha màu phủ (chỉ blur-tint), 0..1. */
  tint: number;
  note: string;
}

export const WALLPAPER_BG_PRESETS: WallpaperBgPreset[] = [
  { id: 'none', label: 'Không mẫu', kind: 'solid', colors: [], tint: 0, note: 'Dùng màu nền đã chọn / nền mờ gốc' },
  { id: 'solid-rose', label: 'Hồng phấn', kind: 'solid', colors: ['#F9A8D4'], tint: 0, note: 'Màu trơn #F9A8D4 (chỉ fit-color)' },
  { id: 'solid-mint', label: 'Xanh bạc hà', kind: 'solid', colors: ['#6EE7B7'], tint: 0, note: 'Màu trơn #6EE7B7 (chỉ fit-color)' },
  { id: 'gradient-sunset', label: 'Hoàng hôn', kind: 'gradient', colors: ['#F97316', '#EC4899'], tint: 0, note: 'Gradient dọc cam → hồng (chỉ fit-color)' },
  { id: 'gradient-ocean', label: 'Đại dương', kind: 'gradient', colors: ['#0EA5E9', '#6366F1', '#1E3A8A'], tint: 0, note: 'Gradient dọc 3 màu xanh (chỉ fit-color)' },
  { id: 'gradient-dusk', label: 'Chạng vạng', kind: 'gradient', colors: ['#7C3AED', '#DB2777'], tint: 0, note: 'Gradient dọc tím → hồng đậm (chỉ fit-color)' },
  { id: 'blur-dark', label: 'Mờ tối', kind: 'blur-tint', colors: ['#000000'], tint: 0.35, note: 'Nền mờ + phủ tối 35% (chỉ fit-blur)' },
  { id: 'blur-light', label: 'Mờ sáng', kind: 'blur-tint', colors: ['#FFFFFF'], tint: 0.35, note: 'Nền mờ + phủ sáng 35% (chỉ fit-blur)' },
];

export function getWallpaperBgPreset(id: WallpaperBgPresetId): WallpaperBgPreset {
  const preset = WALLPAPER_BG_PRESETS.find((item) => item.id === id);
  if (!preset) {
    throw new Error(`Mẫu nền không hợp lệ: ${id}`);
  }
  return preset;
}

export function isWallpaperBgPreset(id: unknown): id is WallpaperBgPresetId {
  return typeof id === 'string' && WALLPAPER_BG_PRESETS.some((item) => item.id === id);
}

export type WallpaperFit = 'fill' | 'fit-blur' | 'fit-color';

export const WALLPAPER_FITS: { id: WallpaperFit; label: string; note: string }[] = [
  { id: 'fill', label: 'Phủ kín', note: 'Cắt ảnh cho vừa khung, không còn nền' },
  { id: 'fit-blur', label: 'Vừa + nền mờ', note: 'Ảnh vừa khung, nền là ảnh mờ' },
  { id: 'fit-color', label: 'Vừa + nền màu', note: 'Ảnh vừa khung, nền màu đặc' },
];

export interface WallpaperState {
  sizeId: WallpaperSizeId;
  fit: WallpaperFit;
  /** Màu nền cho chế độ fit-color ('#RRGGBB'). */
  bgColor: string;
  /** Bán kính mờ nền (px ở ảnh xuất) cho chế độ fit-blur, 0..64. */
  blur: number;
  /** Mẫu nền đặt sẵn (V43): chỉ tác động lên phần nền, xem WALLPAPER_BG_PRESETS. */
  bgPresetId: WallpaperBgPresetId;
  /** Hiện vạch vùng an toàn lúc xem trước (không ảnh hưởng ảnh xuất). */
  showSafeArea: boolean;
  /** Ghi vạch vùng an toàn vào ảnh xuất (mặc định tắt). */
  exportSafeArea: boolean;
}

export const DEFAULT_WALLPAPER_STATE: WallpaperState = {
  sizeId: 'iphone',
  fit: 'fill',
  bgColor: '#111827',
  blur: 18,
  bgPresetId: 'none',
  showSafeArea: true,
  exportSafeArea: false,
};

/** Tỉ lệ chiều cao vùng an toàn trên cùng (chỗ đồng hồ / trạng thái). */
export const SAFE_AREA_TOP_FRAC = 0.15;
/** Màu vạch vùng an toàn (hồng Mê Ảnh). */
export const SAFE_AREA_GUIDE_COLOR = '#EC4899';

export interface SafeAreaRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Hình chữ nhật vùng an toàn: toàn chiều ngang, 15% chiều cao trên cùng. */
export function safeAreaRect(w: number, h: number): SafeAreaRect {
  return { x: 0, y: 0, w: Math.max(0, w), h: Math.max(0, Math.round(h * SAFE_AREA_TOP_FRAC)) };
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

/** Đọc '#RRGGBB' (chấp nhận '#RGB'); sai định dạng → fallback. */
export function parseHexColor(hex: string, fallback: RGB): RGB {
  if (typeof hex !== 'string') return fallback;
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (m) {
    const v = m[1]!;
    return {
      r: parseInt(v.slice(0, 2), 16),
      g: parseInt(v.slice(2, 4), 16),
      b: parseInt(v.slice(4, 6), 16),
    };
  }
  const m3 = /^#([0-9a-fA-F]{3})$/.exec(hex.trim());
  if (m3) {
    const v = m3[1]!;
    return {
      r: parseInt(v[0]! + v[0], 16),
      g: parseInt(v[1]! + v[1], 16),
      b: parseInt(v[2]! + v[2], 16),
    };
  }
  return fallback;
}

export function isHexColor(hex: unknown): hex is string {
  return typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex);
}

/**
 * Màu gradient dọc tại vị trí t (0 = trên cùng, 1 = dưới cùng).
 * Các điểm dừng chia đều theo chiều dọc; đầu/cuối trả đúng màu điểm dừng.
 * stops rỗng → fallback; 1 điểm dừng → màu đó ở mọi t.
 */
export function gradientColorAt(stops: RGB[], t: number): RGB {
  const fallback: RGB = { r: 17, g: 24, b: 39 };
  if (stops.length === 0) return fallback;
  if (stops.length === 1) return stops[0]!;
  const tc = Math.max(0, Math.min(1, t));
  const n = stops.length - 1;
  const pos = tc * n;
  const i = Math.min(n - 1, Math.floor(pos));
  const u = pos - i;
  const a = stops[i]!;
  const b = stops[i + 1]!;
  return {
    r: Math.round(a.r + (b.r - a.r) * u),
    g: Math.round(a.g + (b.g - a.g) * u),
    b: Math.round(a.b + (b.b - a.b) * u),
  };
}

/** Pha màu phủ lên toàn bộ data (nền mờ): out = v*(1-tint) + tintColor*tint. */
export function applyBlurTintImageData(
  data: Uint8ClampedArray,
  tintColor: RGB,
  tint: number,
): void {
  const k = Math.max(0, Math.min(1, tint));
  if (k === 0) return;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i]! * (1 - k) + tintColor.r * k;
    data[i + 1] = data[i + 1]! * (1 - k) + tintColor.g * k;
    data[i + 2] = data[i + 2]! * (1 - k) + tintColor.b * k;
  }
}

/** Lấy mẫu nền fit-color theo preset (V43): gradient / màu trơn / bgColor. */
export function resolveFitColorBackground(
  bgColor: string,
  presetId: WallpaperBgPresetId | undefined,
): { kind: 'solid'; color: RGB } | { kind: 'gradient'; stops: RGB[] } {
  const preset = presetId !== undefined && isWallpaperBgPreset(presetId) ? getWallpaperBgPreset(presetId) : null;
  if (preset && preset.kind === 'gradient' && preset.colors.length >= 2) {
    return {
      kind: 'gradient',
      stops: preset.colors.map((c) => parseHexColor(c, { r: 17, g: 24, b: 39 })),
    };
  }
  if (preset && preset.kind === 'solid' && preset.colors.length === 1) {
    return { kind: 'solid', color: parseHexColor(preset.colors[0]!, { r: 17, g: 24, b: 39 }) };
  }
  return { kind: 'solid', color: parseHexColor(bgColor, parseHexColor(DEFAULT_WALLPAPER_STATE.bgColor, { r: 17, g: 24, b: 39 })) };
}

export interface FitRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Hình chữ nhật phủ kín (cover): ảnh scale tới khi lấp đầy khung, có thể tràn. */
export function computeCoverRect(srcW: number, srcH: number, dstW: number, dstH: number): FitRect {
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const w = srcW * scale;
  const h = srcH * scale;
  return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h };
}

/** Hình chữ nhật vừa khung (contain): toàn bộ ảnh nằm trong khung, có thể hở nền. */
export function computeContainRect(srcW: number, srcH: number, dstW: number, dstH: number): FitRect {
  const scale = Math.min(dstW / srcW, dstH / srcH);
  const w = srcW * scale;
  const h = srcH * scale;
  return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h };
}

export function validateWallpaperInput(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): { ok: boolean; error?: string } {
  if (!(data instanceof Uint8ClampedArray) || data.length !== width * height * 4) {
    return { ok: false, error: 'Dữ liệu ảnh không khớp kích thước.' };
  }
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return { ok: false, error: 'Kích thước ảnh nguồn không hợp lệ.' };
  }
  return { ok: true };
}

/** Lấy mẫu song tuyến tính tại toạ độ ảnh nguồn (kẹp mép). */
export function sampleBilinear(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  fx: number,
  fy: number,
): [number, number, number, number] {
  const x = Math.max(0, Math.min(w - 1, fx));
  const y = Math.max(0, Math.min(h - 1, fy));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;
  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const r = lerp(lerp(data[i00]!, data[i10]!, tx), lerp(data[i01]!, data[i11]!, tx), ty);
  const g = lerp(lerp(data[i00 + 1]!, data[i10 + 1]!, tx), lerp(data[i01 + 1]!, data[i11 + 1]!, tx), ty);
  const b = lerp(lerp(data[i00 + 2]!, data[i10 + 2]!, tx), lerp(data[i01 + 2]!, data[i11 + 2]!, tx), ty);
  const a = lerp(lerp(data[i00 + 3]!, data[i10 + 3]!, tx), lerp(data[i01 + 3]!, data[i11 + 3]!, tx), ty);
  return [r, g, b, a];
}

/**
 * Làm mờ box tách trục (ngang + dọc), cửa sổ trượt O(n). Chạy 3 lượt với
 * bán kính r/3 để gần gaussian hơn 1 lượt box đơn. Đổi data tại chỗ.
 */
export function boxBlurImageData(data: Uint8ClampedArray, w: number, h: number, radius: number): void {
  const r = Math.max(0, Math.round(radius));
  if (r === 0 || w < 1 || h < 1) return;
  const passes = 3;
  const per = Math.max(1, Math.round(r / passes));
  const tmp = new Uint8ClampedArray(data.length);
  for (let p = 0; p < passes; p++) {
    // Ngang.
    for (let y = 0; y < h; y++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      const row = y * w;
      for (let k = -per; k <= per; k++) {
        const cx = Math.max(0, Math.min(w - 1, k));
        const i = (row + cx) * 4;
        sr += data[i]!;
        sg += data[i + 1]!;
        sb += data[i + 2]!;
        sa += data[i + 3]!;
      }
      const win = 2 * per + 1;
      for (let x = 0; x < w; x++) {
        const o = (row + x) * 4;
        tmp[o] = sr / win;
        tmp[o + 1] = sg / win;
        tmp[o + 2] = sb / win;
        tmp[o + 3] = sa / win;
        const xOut = Math.max(0, Math.min(w - 1, x - per));
        const xIn = Math.max(0, Math.min(w - 1, x + per + 1));
        const io = (row + xOut) * 4;
        const ii = (row + xIn) * 4;
        sr += data[ii]! - data[io]!;
        sg += data[ii + 1]! - data[io + 1]!;
        sb += data[ii + 2]! - data[io + 2]!;
        sa += data[ii + 3]! - data[io + 3]!;
      }
    }
    // Dọc.
    for (let x = 0; x < w; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      for (let k = -per; k <= per; k++) {
        const cy = Math.max(0, Math.min(h - 1, k));
        const i = (cy * w + x) * 4;
        sr += tmp[i]!;
        sg += tmp[i + 1]!;
        sb += tmp[i + 2]!;
        sa += tmp[i + 3]!;
      }
      const win = 2 * per + 1;
      for (let y = 0; y < h; y++) {
        const o = (y * w + x) * 4;
        data[o] = sr / win;
        data[o + 1] = sg / win;
        data[o + 2] = sb / win;
        data[o + 3] = sa / win;
        const yOut = Math.max(0, Math.min(h - 1, y - per));
        const yIn = Math.max(0, Math.min(h - 1, y + per + 1));
        const io = (yOut * w + x) * 4;
        const ii = (yIn * w + x) * 4;
        sr += tmp[ii]! - tmp[io]!;
        sg += tmp[ii + 1]! - tmp[io + 1]!;
        sb += tmp[ii + 2]! - tmp[io + 2]!;
        sa += tmp[ii + 3]! - tmp[io + 3]!;
      }
    }
  }
}

export interface RenderWallpaperOptions {
  sizeId: WallpaperSizeId;
  fit: WallpaperFit;
  bgColor: string;
  blur: number;
  /** Mẫu nền V43 (mặc định 'none' = hành vi V41). */
  bgPresetId?: WallpaperBgPresetId;
  /** Vẽ vạch vùng an toàn vào ảnh (mặc định false — chỉ panel bật lúc xem trước / khi người dùng chọn xuất kèm vạch). */
  drawSafeArea?: boolean;
}

/** Vẽ vạch biên vùng an toàn (dải 5px, tâm tại y = safeH) lên ImageData. */
export function drawSafeAreaGuideImageData(data: Uint8ClampedArray, w: number, h: number): void {
  const safe = safeAreaRect(w, h);
  const guide = parseHexColor(SAFE_AREA_GUIDE_COLOR, { r: 236, g: 73, b: 153 });
  const y0 = Math.max(0, safe.h - 2);
  const y1 = Math.min(h - 1, safe.h + 2);
  for (let y = y0; y <= y1; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = guide.r;
      data[i + 1] = guide.g;
      data[i + 2] = guide.b;
      data[i + 3] = 255;
    }
  }
}

export interface WallpaperRenderResult {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Dựng hình nền từ pixel nguồn (hàm thuần, không DOM).
 * - fill: resample cover (song tuyến tính) lấp đầy khung đích.
 * - fit-blur: nền = cover + box blur (+ phủ tối/sáng nếu mẫu blur-tint); ảnh contain vẽ chồng lên trên.
 * - fit-color: nền = màu đặc hoặc gradient mẫu (V43); ảnh contain vẽ chồng lên trên.
 * Mẫu nền chỉ tác động lên phần nền; ở chế độ fill mẫu bị bỏ qua.
 */
export function renderWallpaperImageData(
  data: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  opts: RenderWallpaperOptions,
): WallpaperRenderResult {
  const v = validateWallpaperInput(data, srcW, srcH);
  if (!v.ok) throw new Error(v.error);
  if (opts.fit !== 'fill' && opts.fit !== 'fit-blur' && opts.fit !== 'fit-color') {
    throw new Error(`Chế độ vừa ảnh không hợp lệ: ${String(opts.fit)}`);
  }
  const size = getWallpaperSize(opts.sizeId);
  const W = size.w;
  const H = size.h;
  const out = new Uint8ClampedArray(W * H * 4);

  if (opts.fit === 'fill') {
    const rect = computeCoverRect(srcW, srcH, W, H);
    const scale = rect.w / srcW;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const fx = (x - rect.x) / scale;
        const fy = (y - rect.y) / scale;
        const [r, g, b, a] = sampleBilinear(data, srcW, srcH, fx, fy);
        const o = (y * W + x) * 4;
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b;
        out[o + 3] = a;
      }
    }
  } else {
    // Nền trước, ảnh contain chồng lên sau.
    if (opts.fit === 'fit-blur') {
      const rect = computeCoverRect(srcW, srcH, W, H);
      const scale = rect.w / srcW;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const fx = (x - rect.x) / scale;
          const fy = (y - rect.y) / scale;
          const [r, g, b, a] = sampleBilinear(data, srcW, srcH, fx, fy);
          const o = (y * W + x) * 4;
          out[o] = r;
          out[o + 1] = g;
          out[o + 2] = b;
          out[o + 3] = a;
        }
      }
      const blurR = Math.max(0, Math.min(64, Number.isFinite(opts.blur) ? opts.blur : DEFAULT_WALLPAPER_STATE.blur));
      boxBlurImageData(out, W, H, blurR);
      // V43: mẫu phủ tối/sáng chỉ áp lên nền mờ (sau bước mờ, trước ảnh contain).
      if (opts.bgPresetId !== undefined && isWallpaperBgPreset(opts.bgPresetId)) {
        const preset = getWallpaperBgPreset(opts.bgPresetId);
        if (preset.kind === 'blur-tint' && preset.colors.length === 1) {
          applyBlurTintImageData(out, parseHexColor(preset.colors[0]!, { r: 0, g: 0, b: 0 }), preset.tint);
        }
      }
    } else {
      // V43: mẫu gradient / màu trơn đặt sẵn thay bgColor ở chế độ fit-color.
      const bg = resolveFitColorBackground(opts.bgColor, opts.bgPresetId);
      if (bg.kind === 'gradient') {
        for (let y = 0; y < H; y++) {
          const c = gradientColorAt(bg.stops, H > 1 ? y / (H - 1) : 0);
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            out[i] = c.r;
            out[i + 1] = c.g;
            out[i + 2] = c.b;
            out[i + 3] = 255;
          }
        }
      } else {
        for (let i = 0; i < out.length; i += 4) {
          out[i] = bg.color.r;
          out[i + 1] = bg.color.g;
          out[i + 2] = bg.color.b;
          out[i + 3] = 255;
        }
      }
    }
    // Ảnh contain chồng lên.
    const rect = computeContainRect(srcW, srcH, W, H);
    const scale = rect.w / srcW;
    const x0 = Math.max(0, Math.floor(rect.x));
    const y0 = Math.max(0, Math.floor(rect.y));
    const x1 = Math.min(W, Math.ceil(rect.x + rect.w));
    const y1 = Math.min(H, Math.ceil(rect.y + rect.h));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const fx = (x - rect.x) / scale;
        const fy = (y - rect.y) / scale;
        const [r, g, b, a] = sampleBilinear(data, srcW, srcH, fx, fy);
        const o = (y * W + x) * 4;
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b;
        out[o + 3] = a;
      }
    }
  }

  if (opts.drawSafeArea) {
    drawSafeAreaGuideImageData(out, W, H);
  }

  return { data: out, width: W, height: H };
}

/** Tên file xuất hình nền (vd hinh-nen-iphone.jpg). */
export function wallpaperFileName(sizeId: WallpaperSizeId, format: 'jpg' | 'png' = 'jpg'): string {
  return `hinh-nen-${sizeId}.${format}`;
}

/**
 * Dựng hình nền từ canvas nguồn (DOM — panel dùng cho xem trước + xuất).
 * Dùng ctx.filter blur của trình duyệt cho nền mờ (nhanh hơn box blur thuần).
 * Đã kiểm chứng trên Chromium headless (V43, browser-v43-f7.mjs 10/10):
 * blur có tác dụng thật (blur 0 vs 18 khác nhau rõ); rìa vẽ tràn overscan
 * để alpha rìa ~255 (không overscan đo được alpha 132 tại (10,10)).
 */
export function renderWallpaperCanvas(
  source: HTMLCanvasElement,
  opts: RenderWallpaperOptions,
): HTMLCanvasElement {
  if (opts.fit !== 'fill' && opts.fit !== 'fit-blur' && opts.fit !== 'fit-color') {
    throw new Error(`Chế độ vừa ảnh không hợp lệ: ${String(opts.fit)}`);
  }
  const size = getWallpaperSize(opts.sizeId);
  const canvas = document.createElement('canvas');
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể tạo hình nền.');

  const srcW = source.width;
  const srcH = source.height;
  if (srcW < 1 || srcH < 1) throw new Error('Ảnh nguồn không hợp lệ.');

  // Vùng cắt cover trên ảnh nguồn (để drawImage phủ kín không méo).
  const coverCrop = (): { sx: number; sy: number; sw: number; sh: number } => {
    const targetRatio = size.w / size.h;
    const srcRatio = srcW / srcH;
    if (srcRatio > targetRatio) {
      const sw = srcH * targetRatio;
      return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
    }
    const sh = srcW / targetRatio;
    return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
  };

  if (opts.fit === 'fill') {
    const c = coverCrop();
    ctx.drawImage(source, c.sx, c.sy, c.sw, c.sh, 0, 0, size.w, size.h);
  } else {
    if (opts.fit === 'fit-blur') {
      const c = coverCrop();
      const blurR = Math.max(0, Math.min(64, Number.isFinite(opts.blur) ? opts.blur : DEFAULT_WALLPAPER_STATE.blur));
      // V43: ctx.filter blur lấy mẫu cả ngoài biên canvas → rìa bị trong
      // (đo headless V43: alpha 132 tại (10,10) khi không overscan). Vẽ nền
      // mờ phóng to đều (tỉ lệ giữ nguyên, overscan ≈ 3×blurR theo chiều
      // ngang) để phần rìa trong rơi ra ngoài khung; alpha rìa về ~255.
      const over = blurR > 0 ? (3 * blurR) / size.w : 0;
      const dw = size.w * (1 + over);
      const dh = size.h * (1 + over);
      ctx.filter = `blur(${blurR}px)`;
      ctx.drawImage(source, c.sx, c.sy, c.sw, c.sh, (size.w - dw) / 2, (size.h - dh) / 2, dw, dh);
      ctx.filter = 'none';
      // V43: mẫu phủ tối/sáng lên nền mờ (sau bước mờ, trước ảnh contain).
      if (opts.bgPresetId !== undefined && isWallpaperBgPreset(opts.bgPresetId)) {
        const preset = getWallpaperBgPreset(opts.bgPresetId);
        if (preset.kind === 'blur-tint' && preset.colors.length === 1) {
          const tc = parseHexColor(preset.colors[0]!, { r: 0, g: 0, b: 0 });
          ctx.fillStyle = `rgba(${tc.r},${tc.g},${tc.b},${preset.tint})`;
          ctx.fillRect(0, 0, size.w, size.h);
        }
      }
    } else {
      // V43: mẫu gradient / màu trơn đặt sẵn thay bgColor ở chế độ fit-color.
      const bg = resolveFitColorBackground(opts.bgColor, opts.bgPresetId);
      if (bg.kind === 'gradient') {
        const grad = ctx.createLinearGradient(0, 0, 0, size.h);
        bg.stops.forEach((stop, i) => {
          grad.addColorStop(bg.stops.length > 1 ? i / (bg.stops.length - 1) : 0, `rgb(${stop.r},${stop.g},${stop.b})`);
        });
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = `rgb(${bg.color.r},${bg.color.g},${bg.color.b})`;
      }
      ctx.fillRect(0, 0, size.w, size.h);
    }
    const rect = computeContainRect(srcW, srcH, size.w, size.h);
    ctx.drawImage(source, 0, 0, srcW, srcH, rect.x, rect.y, rect.w, rect.h);
  }

  if (opts.drawSafeArea) {
    const safe = safeAreaRect(size.w, size.h);
    ctx.strokeStyle = SAFE_AREA_GUIDE_COLOR;
    ctx.lineWidth = Math.max(2, Math.round(size.h * 0.002));
    ctx.beginPath();
    ctx.moveTo(0, safe.h + 0.5);
    ctx.lineTo(size.w, safe.h + 0.5);
    ctx.stroke();
  }

  return canvas;
}
