/* Bộ preset: filter, màu son, combo makeup, sticker, khung, layout ghép ảnh */
import type { LipstickState } from './types';

export interface FilterDef {
  id: string;
  name: string;
  group: 'Hàn' | 'Nhật' | 'Âu' | 'Douyin' | 'Cơ bản' | 'LOMO' | 'CCD' | 'AI Flash' | 'Phim' | 'Nghệ thuật' | 'Chân dung';
  free: boolean;
  /** Từ khoá tìm kiếm / phân loại phụ (vòng 2 dùng cho ô tìm kiếm). */
  tags?: string[];
  /** Phiên bản preset (mặc định 1) — để vòng sau nâng cấp preset không vỡ state cũ. */
  version?: number;
  p: {
    brightness?: number;
    contrast?: number;
    saturation?: number;
    temperature?: number;
    tint?: number;
    gamma?: number;
    fade?: number;
    shadow?: number;
    highlight?: number;
    vignette?: number;
    sepia?: number;
    /** Vòng 2 — nối vào applyColorPass (pixels.ts): hạt, phơi sáng (stop), sinh động, flash. */
    grain?: number;
    exposure?: number;
    vibrance?: number;
    flash?: number;
    flashPro?: number;
    overlay?: { color: string; alpha: number; mode: GlobalCompositeOperation };
    bw?: boolean;
  };
}

export const FILTERS: FilterDef[] = [
  { id: 'original', name: 'Gốc', group: 'Cơ bản', free: true, p: {} },
  { id: 'natural', name: 'Tự nhiên', group: 'Cơ bản', free: true, p: { contrast: 0.05, saturation: 0.08, brightness: 0.02 } },
  { id: 'bright', name: 'Sáng da', group: 'Cơ bản', free: true, p: { brightness: 0.12, contrast: 0.04, saturation: 0.05, gamma: 1.06 } },
  { id: 'bw', name: 'Đen trắng', group: 'Cơ bản', free: true, p: { bw: true, contrast: 0.14 } },
  { id: 'warm', name: 'Ấm', group: 'Cơ bản', free: true, p: { temperature: 0.28, saturation: 0.1, brightness: 0.03 } },
  { id: 'cool', name: 'Lạnh', group: 'Cơ bản', free: true, p: { temperature: -0.28, contrast: 0.08, saturation: -0.02 } },

  { id: 'korea_clear', name: 'Hàn trong veo', group: 'Hàn', free: false, p: { brightness: 0.14, contrast: -0.05, saturation: 0.06, temperature: -0.08, gamma: 1.05, highlight: 0.2 } },
  { id: 'korea_peach', name: 'Hồng đào', group: 'Hàn', free: false, p: { brightness: 0.1, contrast: -0.02, saturation: 0.16, temperature: 0.12, overlay: { color: 'rgba(255,170,190,1)', alpha: 0.1, mode: 'soft-light' } } },
  { id: 'korea_milk', name: 'Sữa trắng', group: 'Hàn', free: false, p: { brightness: 0.18, contrast: -0.1, saturation: -0.04, fade: 0.14, gamma: 1.08 } },
  { id: 'korea_glow', name: 'Da bóng Hàn', group: 'Hàn', free: false, p: { brightness: 0.1, contrast: 0.04, saturation: 0.1, highlight: 0.3, temperature: 0.05 } },
  { id: 'korea_soft', name: 'Hàn dịu', group: 'Hàn', free: false, p: { brightness: 0.06, contrast: -0.08, saturation: 0.02, fade: 0.1, overlay: { color: 'rgba(255,220,232,1)', alpha: 0.07, mode: 'soft-light' } } },

  { id: 'jp_film', name: 'Phim Nhật', group: 'Nhật', free: false, p: { contrast: 0.06, saturation: -0.12, temperature: 0.08, fade: 0.18, gamma: 1.04, overlay: { color: 'rgba(255,205,160,1)', alpha: 0.08, mode: 'soft-light' } } },
  { id: 'jp_airy', name: 'Trong trẻo', group: 'Nhật', free: false, p: { brightness: 0.14, contrast: -0.06, saturation: -0.06, highlight: 0.24, gamma: 1.1 } },
  { id: 'jp_matcha', name: 'Matcha', group: 'Nhật', free: false, p: { saturation: -0.1, temperature: -0.1, contrast: 0.04, tint: -0.16, overlay: { color: 'rgba(190,220,180,1)', alpha: 0.12, mode: 'soft-light' } } },
  { id: 'jp_pastel', name: 'Pastel mộng', group: 'Nhật', free: false, p: { brightness: 0.08, contrast: -0.14, saturation: -0.08, fade: 0.22, overlay: { color: 'rgba(214,200,255,1)', alpha: 0.14, mode: 'soft-light' } } },

  { id: 'eu_vintage', name: 'Vintage cổ', group: 'Âu', free: false, p: { contrast: 0.08, saturation: -0.22, temperature: 0.18, fade: 0.2, sepia: 0.18, vignette: 0.28 } },
  { id: 'eu_cinema', name: 'Điện ảnh', group: 'Âu', free: false, p: { contrast: 0.16, saturation: -0.06, temperature: -0.06, shadow: -0.05, highlight: 0.08, vignette: 0.3, overlay: { color: 'rgba(40,90,130,1)', alpha: 0.1, mode: 'soft-light' } } },
  { id: 'eu_classic', name: 'Âu cổ điển', group: 'Âu', free: false, p: { contrast: 0.1, saturation: -0.08, sepia: 0.1, temperature: 0.1, vignette: 0.16 } },
  { id: 'eu_mono', name: 'Đơn sắc mềm', group: 'Âu', free: false, p: { bw: true, contrast: 0.05, fade: 0.12, vignette: 0.2 } },
  { id: 'eu_sunset', name: 'Hoàng hôn', group: 'Âu', free: false, p: { temperature: 0.35, saturation: 0.18, contrast: 0.08, brightness: 0.04, overlay: { color: 'rgba(255,150,90,1)', alpha: 0.12, mode: 'soft-light' } } },

  { id: 'dy_nude', name: 'Douyin nude', group: 'Douyin', free: false, p: { brightness: 0.12, contrast: -0.04, saturation: 0.08, temperature: 0.1, overlay: { color: 'rgba(255,200,190,1)', alpha: 0.1, mode: 'soft-light' } } },
  { id: 'dy_pink', name: 'Douyin hồng', group: 'Douyin', free: false, p: { brightness: 0.1, contrast: 0.02, saturation: 0.14, overlay: { color: 'rgba(255,140,190,1)', alpha: 0.13, mode: 'soft-light' } } },
  { id: 'dy_neon', name: 'Neon Hồng Kông', group: 'Douyin', free: false, p: { contrast: 0.2, saturation: 0.24, temperature: -0.14, overlay: { color: 'rgba(120,60,200,1)', alpha: 0.14, mode: 'soft-light' } } },
  { id: 'dy_glass', name: 'Douyin thuỷ tinh', group: 'Douyin', free: false, p: { brightness: 0.16, contrast: -0.08, saturation: 0.06, highlight: 0.3, gamma: 1.1 } },
  { id: 'dy_haze', name: 'Mờ sương', group: 'Douyin', free: false, p: { brightness: 0.1, contrast: -0.16, saturation: -0.06, fade: 0.26, overlay: { color: 'rgba(255,255,255,1)', alpha: 0.1, mode: 'soft-light' } } },

  /* ── Vòng 2: 40 preset port từ ref (54 preset ref: 14 gộp vào preset cũ,
   *  40 thêm mới; tổng FILTERS = 65). LOMO/CCD/AI Flash do gpt-6.2-astra
   *  (FreeModel) chuyển đổi; Phim/Nghệ thuật/Chân dung/còn lại do Carbon. ── */
  { id: 'lomo-punch', name: 'LOMO Punch', group: 'LOMO', free: false, tags: ['lomo', 'mau-dam', 'vintage', 'tuong-phan-cao'], p: { brightness: 0.02, contrast: 0.3, saturation: 0.38, highlight: -0.08, shadow: -0.1, temperature: 0.14, grain: 0.12, vignette: 0.38 } },
  { id: 'lomo-xpro', name: 'LOMO X-Pro', group: 'LOMO', free: false, tags: ['lomo', 'xpro', 'film', 'mau-lanh', 'grain'], p: { brightness: 0, contrast: 0.34, saturation: 0.3, highlight: -0.12, shadow: -0.14, temperature: -0.06, tint: -0.18, grain: 0.2, vignette: 0.42, fade: 0.1 } },
  { id: 'lomo-redscale', name: 'LOMO Redscale', group: 'LOMO', free: false, tags: ['lomo', 'redscale', 'am', 'vintage', 'film'], p: { brightness: 0.02, contrast: 0.22, saturation: 0.26, highlight: -0.06, shadow: -0.08, temperature: 0.46, tint: -0.1, grain: 0.18, vignette: 0.34, fade: 0.08 } },
  { id: 'lomo-velvia', name: 'LOMO Velvia', group: 'LOMO', free: false, tags: ['lomo', 'velvia', 'ruc-ro', 'sac-net', 'film'], p: { brightness: 0.02, contrast: 0.26, saturation: 0.44, highlight: -0.06, temperature: 0.08, grain: 0.1, vignette: 0.3, vibrance: 0.3 } },
  { id: 'lomo-gold', name: 'LOMO Gold', group: 'LOMO', free: false, tags: ['lomo', 'gold', 'am-ap', 'vintage', 'film'], p: { brightness: 0.03, contrast: 0.32, saturation: 0.34, highlight: -0.06, shadow: -0.12, temperature: 0.28, grain: 0.16, vignette: 0.4, vibrance: 0.2 } },
  { id: 'lomo-turbo', name: 'LOMO Turbo', group: 'LOMO', free: false, tags: ['lomo', 'turbo', 'tuong-phan-cao', 'sac-net', 'film'], p: { brightness: 0, contrast: 0.38, saturation: 0.48, highlight: -0.14, shadow: -0.16, temperature: 0.1, tint: -0.08, grain: 0.14, vignette: 0.44 } },
  { id: 'lomo-mist', name: 'LOMO Sương', group: 'LOMO', free: false, tags: ['lomo', 'suong', 'soft', 'fade', 'film'], p: { brightness: 0.06, contrast: 0.12, saturation: 0.22, highlight: 0.12, shadow: 0.08, temperature: 0.06, grain: 0.22, vignette: 0.28, fade: 0.18 } },
  { id: 'retro-ccd', name: 'Retro CCD', group: 'CCD', free: false, tags: ['ccd', 'retro', 'vintage', 'may-anh-cu', 'grain'], p: { brightness: 0.04, contrast: 0.1, saturation: 0.18, highlight: -0.08, shadow: -0.06, temperature: 0.26, grain: 0.3, vignette: 0.18 } },
  { id: 'ccd-flash', name: 'CCD Flash', group: 'CCD', free: false, tags: ['ccd', 'flash', 'anh-dem', 'retro', 'grain'], p: { brightness: 0.16, contrast: 0.18, saturation: 0.12, highlight: -0.04, temperature: 0.1, grain: 0.34, vignette: 0.16, flash: 0.55 } },
  { id: 'ccd-night', name: 'CCD Đêm', group: 'CCD', free: false, tags: ['ccd', 'dem', 'night', 'flash', 'grain'], p: { brightness: -0.04, contrast: 0.22, saturation: 0.16, shadow: -0.1, temperature: 0.06, grain: 0.4, vignette: 0.26, flash: 0.4 } },
  { id: 'ccd-cool', name: 'CCD Lạnh', group: 'CCD', free: false, tags: ['ccd', 'lanh', 'cool', 'flash', 'retro'], p: { brightness: 0.08, contrast: 0.14, saturation: 0.1, temperature: -0.3, tint: 0.12, grain: 0.32, vignette: 0.18, flash: 0.3 } },
  { id: 'ccd-warm', name: 'CCD Ấm', group: 'CCD', free: false, tags: ['ccd', 'am', 'warm', 'flash', 'vintage'], p: { brightness: 0.06, contrast: 0.12, saturation: 0.16, temperature: 0.34, tint: -0.06, grain: 0.3, vignette: 0.2, flash: 0.3, fade: 0.08 } },
  { id: 'ccd-day', name: 'CCD Ban ngày', group: 'CCD', free: false, tags: ['ccd', 'ban-ngay', 'daylight', 'flash', 'retro'], p: { brightness: 0.12, contrast: 0.14, saturation: 0.1, highlight: 0.04, temperature: 0.08, grain: 0.26, vignette: 0.12, flash: 0.35 } },
  { id: 'ccd-2000s', name: 'CCD 2000s', group: 'CCD', free: false, tags: ['ccd', '2000s', 'retro', 'cool', 'flash'], p: { brightness: 0.06, contrast: 0.18, saturation: 0.08, temperature: -0.14, tint: 0.08, grain: 0.38, vignette: 0.22, flash: 0.45 } },
  { id: 'ccd-soft', name: 'CCD Mềm', group: 'CCD', free: false, tags: ['ccd', 'mem', 'soft', 'pastel', 'flash'], p: { brightness: 0.1, contrast: 0.08, saturation: 0.14, highlight: 0.1, shadow: 0.06, temperature: 0.16, grain: 0.18, vignette: 0.14, flash: 0.25 } },
  { id: 'aiflash-vintage', name: 'AI Flash Vintage', group: 'AI Flash', free: false, tags: ['ai-flash', 'vintage', 'film', 'am-ap', 'flash'], p: { brightness: 0.04, contrast: 0.24, saturation: 0.08, highlight: -0.1, temperature: 0.18, grain: 0.36, vignette: 0.24, flash: 0.65, flashPro: 0.3, fade: 0.12 } },
  { id: 'aiflash-party', name: 'AI Flash Party', group: 'AI Flash', free: false, tags: ['ai-flash', 'party', 'ruc-ro', 'mau-lanh', 'flash'], p: { brightness: 0.02, contrast: 0.3, saturation: 0.34, highlight: -0.06, temperature: -0.08, tint: -0.1, grain: 0.28, vignette: 0.2, flash: 0.7 } },
  { id: 'aiflash-studio', name: 'AI Flash Studio', group: 'AI Flash', free: false, tags: ['ai-flash', 'studio', 'chan-dung', 'sang', 'flash'], p: { brightness: 0.1, contrast: 0.18, saturation: 0.06, temperature: 0, grain: 0.14, vignette: 0.1, flash: 0.5, flashPro: 0.45 } },
  { id: 'film-kodak-gold', name: 'Kodak Gold', group: 'Phim', free: false, tags: ['kodak', 'phim', 'vang-am', 'film'], p: { brightness: 0.04, contrast: 0.08, saturation: 0.18, highlight: 0.06, shadow: 0.04, temperature: 0.3, grain: 0.22, vignette: 0.14, fade: 0.1 } },
  { id: 'film-superia', name: 'Fuji Superia', group: 'Phim', free: false, tags: ['fuji', 'superia', 'phim', 'xanh-la', 'film'], p: { brightness: 0.04, contrast: 0.1, saturation: 0.2, temperature: -0.06, tint: 0.16, grain: 0.24, vignette: 0.12 } },
  { id: 'film-portra', name: 'Portra 400', group: 'Phim', free: false, tags: ['portra', 'kodak', 'phim', 'chan-dung', 'film'], p: { brightness: 0.06, contrast: 0.04, saturation: 0.14, highlight: 0.1, shadow: 0.06, temperature: 0.14, grain: 0.18, vignette: 0.1, fade: 0.12 } },
  { id: 'film-hp5', name: 'Ilford HP5', group: 'Phim', free: false, tags: ['ilford', 'hp5', 'trang-den', 'phim', 'bw'], p: { brightness: 0.02, contrast: 0.3, saturation: -1, highlight: -0.08, shadow: -0.12, grain: 0.44, vignette: 0.26, bw: true } },
  { id: 'film-agfa', name: 'Agfa Vista', group: 'Phim', free: false, tags: ['agfa', 'vista', 'phim', 'ruc-ro', 'film'], p: { brightness: 0.02, contrast: 0.16, saturation: 0.3, highlight: -0.04, temperature: 0.24, tint: -0.14, grain: 0.24, vignette: 0.16 } },
  { id: 'film-vintage-70s', name: 'Vintage 70s', group: 'Phim', free: false, tags: ['vintage', '70s', 'retro', 'co-dien', 'phim'], p: { brightness: 0.04, contrast: 0.06, saturation: 0.08, highlight: 0.08, shadow: 0.06, temperature: 0.36, tint: -0.06, grain: 0.3, vignette: 0.26, fade: 0.26 } },
  { id: 'film-sepia', name: 'Sepia Cổ', group: 'Phim', free: false, tags: ['sepia', 'co-xua', 'nau-am', 'vintage', 'phim'], p: { brightness: 0.02, contrast: -0.06, saturation: -0.2, highlight: 0.06, shadow: 0.08, temperature: 0.42, tint: -0.1, grain: 0.28, vignette: 0.24, fade: 0.3 } }, // VÒNG 18: bỏ sepia: 0.35 — ref filters.ts film-sepia KHÔNG có tham số sepia, chỉ warmth 42 + fade 30 (đã có sẵn temperature 0.42 + fade 0.3); 0.35 cũ là ước lượng, không phải số ref
  { id: 'film-polaroid-old', name: 'Vintage Polaroid', group: 'Phim', free: false, tags: ['polaroid', 'instant', 'hoai-niem', 'phim', 'vintage'], p: { brightness: 0.08, contrast: -0.04, saturation: -0.08, highlight: 0.14, shadow: 0.1, temperature: 0.22, grain: 0.26, vignette: 0.1, fade: 0.24 } },
  { id: 'film-35mm', name: 'Phim 35mm', group: 'Phim', free: false, tags: ['35mm', 'analog', 'phim', 'co-dien', 'film'], p: { brightness: 0.04, contrast: 0.06, saturation: 0.1, highlight: -0.04, shadow: -0.04, temperature: 0.22, grain: 0.24, vignette: 0.12 } },
  { id: 'art-pop', name: 'Art Pop', group: 'Nghệ thuật', free: false, tags: ['pop-art', 'nghe-thuat', 'ruc-ro', 'vibrant'], p: { brightness: 0.02, contrast: 0.32, saturation: 0.55, highlight: -0.08, temperature: -0.1, tint: -0.16, grain: 0.08, vignette: 0.12, vibrance: 0.4 } },
  { id: 'art-duotone', name: 'Art Duotone Ấm', group: 'Nghệ thuật', free: false, tags: ['duotone', 'nghe-thuat', 'tong-am', 'art'], p: { brightness: 0, contrast: 0.28, saturation: -0.4, highlight: -0.04, shadow: -0.08, temperature: 0.3, tint: -0.24, grain: 0.16, vignette: 0.3 } },
  { id: 'portrait-honey', name: 'Chân dung Mật ong', group: 'Chân dung', free: false, tags: ['mat-ong', 'chan-dung', 'am-ap', 'honey', 'portrait'], p: { brightness: 0.08, contrast: -0.04, saturation: 0.12, highlight: 0.12, shadow: 0.08, temperature: 0.28, grain: 0.06 } },
  { id: 'creamy-pastel', name: 'Creamy Pastel', group: 'Hàn', free: false, tags: ['pastel', 'creamy', 'han-quoc', 'diu-nhe', 'korean'], p: { brightness: 0.14, contrast: -0.12, saturation: -0.08, highlight: 0.18, shadow: 0.14, temperature: 0.12, grain: 0.06 } },
  { id: 'porcelain-skin', name: 'Porcelain Skin', group: 'Chân dung', free: false, tags: ['porcelain', 'trang-min', 'chan-dung', 'skin', 'portrait'], p: { brightness: 0.18, contrast: -0.08, saturation: -0.14, highlight: 0.22, shadow: 0.1, temperature: 0.06 } },
  { id: 'golden-hour', name: 'Golden Hour', group: 'Âu', free: false, tags: ['golden-hour', 'hoang-hon', 'nang-vang', 'sunset'], p: { brightness: 0.08, contrast: 0.06, saturation: 0.16, exposure: 0.1, highlight: 0.14, shadow: -0.06, temperature: 0.38, grain: 0.08 } },
  { id: 'fresh-mint', name: 'Fresh Mint', group: 'Cơ bản', free: false, tags: ['mint', 'fresh', 'tuoi-mat', 'xanh-mint'], p: { brightness: 0.1, contrast: -0.04, saturation: 0.12, highlight: 0.14, shadow: 0.1, temperature: -0.14, tint: 0.22 } },
  { id: 'ocean-blue', name: 'Ocean Blue', group: 'Cơ bản', free: false, tags: ['ocean', 'blue', 'bien-xanh', 'mat-lanh'], p: { brightness: 0.02, contrast: 0.1, saturation: 0.18, highlight: 0.06, shadow: -0.08, temperature: -0.34, tint: 0.12 } },
  { id: 'honey-latte', name: 'Honey Latte', group: 'Âu', free: false, tags: ['latte', 'honey', 'nau-sua', 'am-ap', 'cafe'], p: { brightness: 0.06, contrast: 0.02, saturation: 0.08, exposure: 0.06, highlight: 0.1, shadow: 0.06, temperature: 0.3, grain: 0.06 } },
  { id: 'cool-denim', name: 'Cool Denim', group: 'Âu', free: false, tags: ['denim', 'cool', 'tong-lanh', 'street'], p: { brightness: 0.04, contrast: 0.08, saturation: 0.06, highlight: 0.08, shadow: -0.04, temperature: -0.26, tint: 0.06, grain: 0.08 } },
  { id: 'porcelain-white', name: 'Porcelain Trắng sứ', group: 'Chân dung', free: false, tags: ['trang-su', 'porcelain', 'chan-dung', 'sang-da', 'white'], p: { brightness: 0.2, contrast: -0.1, saturation: -0.18, highlight: 0.24, shadow: 0.12, temperature: 0.02, tint: 0.04 } },
  { id: 'fuji-film', name: 'Fuji Film', group: 'Phim', free: false, tags: ['fuji', 'fujifilm', 'phim', 'trong-treo', 'film'], p: { brightness: 0.06, contrast: 0.04, saturation: 0.14, highlight: 0.08, shadow: 0.06, temperature: -0.08, tint: 0.18, grain: 0.18 } },
  { id: 'lavender-dream', name: 'Lavender Dream', group: 'Hàn', free: false, tags: ['lavender', 'dreamy', 'tim-mong-mo', 'han-quoc'], p: { brightness: 0.1, contrast: -0.08, saturation: 0.12, highlight: 0.12, shadow: 0.1, temperature: -0.06, tint: -0.26, grain: 0.06 } },
];

/* ── Loader preset dùng chung (vòng 1) ── */

/** Lấy 1 filter theo id; không tìm thấy thì trả về preset đầu tiên (Gốc). */
export function getFilter(id: string): FilterDef {
  return FILTERS.find((f) => f.id === id) || FILTERS[0];
}

/** Liệt kê filter theo nhóm (vòng 2 dùng cho nhóm LOMO/CCD/... mở rộng). */
export function listFiltersByGroup(group: FilterDef['group']): FilterDef[] {
  return FILTERS.filter((f) => f.group === group);
}

/** Tìm filter theo từ khoá (tên hoặc tags) — vòng 2 dùng cho ô tìm kiếm. */
export function searchFilters(query: string): FilterDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return FILTERS;
  return FILTERS.filter(
    (f) =>
      f.name.toLowerCase().includes(q) ||
      (f.tags || []).some((t) => t.toLowerCase().includes(q)),
  );
}

export const LIP_COLORS = [
  '#e0446a', '#d63a4f', '#c2185b', '#b3264a', '#e8628c', '#f08aa4',
  '#ff9aa8', '#f7b2a0', '#e2734f', '#c4562f', '#a63b2a', '#8e2c3f',
  '#b45a7a', '#d9a3a3', '#f2c7c0', '#7d2b3a',
];

export const BLUSH_COLORS = ['#ff8fa8', '#ff9f95', '#f6a0c0', '#f0b09a', '#e88fb8'];
export const EYESHADOW_COLORS = ['#c98a9e', '#b07a92', '#c9a27a', '#a98ac9', '#8f7f96', '#d1a0a0'];

export interface MakeupCombo {
  id: string;
  name: string;
  free: boolean;
  lip: {
    color: string;
    style: LipStyle;
    intensity: number;
  };
  blush: {
    color: string;
    intensity: number;
  };
  eye: {
    color: string;
    intensity: number;
  };
  liner: number;
  lashes: number;
  highlight: number;
  contour: number;
  brow?: {
    style: 'natural' | 'straight' | 'arched' | 'willow';
    color: string;
    intensity: number;
  };
  aegyo?: number;
  lens?: {
    color: string;
    intensity: number;
  };
  blushPosition?: 'cheek' | 'igari' | 'nose' | 'temple' | 'round';
}

export const MAKEUP_COMBOS: MakeupCombo[] = [
  {
    id: 'douyin',
    name: 'Tỷ tỷ Douyin',
    free: false,
    lip: {
      color: '#D42B4B',
      style: 'gradient',
      intensity: 0.85,
    },
    blush: {
      color: '#FF7A90',
      intensity: 0.75,
    },
    blushPosition: 'igari',
    brow: {
      style: 'arched',
      color: '#4A3428',
      intensity: 0.55,
    },
    eye: {
      color: '#C98A7A',
      intensity: 0.6,
    },
    aegyo: 0.75,
    lens: {
      color: '#8E7CC3',
      intensity: 0.7,
    },
    liner: 0.8,
    lashes: 0.85,
    highlight: 0.7,
    contour: 0.45,
  },
  {
    id: 'korean',
    name: 'Trong trẻo Hàn Quốc',
    free: false,
    lip: {
      color: '#F2789F',
      style: 'gloss',
      intensity: 0.65,
    },
    blush: {
      color: '#FF9EAA',
      intensity: 0.55,
    },
    blushPosition: 'cheek',
    brow: {
      style: 'straight',
      color: '#7A5A44',
      intensity: 0.45,
    },
    eye: {
      color: '#E8B4B8',
      intensity: 0.45,
    },
    aegyo: 0.6,
    lens: {
      color: '#5B8C5A',
      intensity: 0.45,
    },
    liner: 0.45,
    lashes: 0.5,
    highlight: 0.6,
    contour: 0,
  },
  {
    id: 'hk-retro',
    name: 'Hồng Kông Retro',
    free: false,
    lip: {
      color: '#B3123A',
      style: 'matte',
      intensity: 0.9,
    },
    blush: {
      color: '#E85D75',
      intensity: 0.45,
    },
    blushPosition: 'cheek',
    brow: {
      style: 'arched',
      color: '#2B1D16',
      intensity: 0.8,
    },
    eye: {
      color: '#5B3A29',
      intensity: 0.55,
    },
    lens: {
      color: '#6E7B8A',
      intensity: 0.5,
    },
    liner: 0.9,
    lashes: 0.7,
    highlight: 0,
    contour: 0.6,
  },
  {
    id: 'peach',
    name: 'Cam đào ngọt ngào',
    free: false,
    lip: {
      color: '#FF7043',
      style: 'gloss',
      intensity: 0.75,
    },
    blush: {
      color: '#FF9E7A',
      intensity: 0.65,
    },
    blushPosition: 'nose',
    brow: {
      style: 'willow',
      color: '#8A6D4B',
      intensity: 0.5,
    },
    eye: {
      color: '#D9A441',
      intensity: 0.5,
    },
    aegyo: 0.5,
    lens: {
      color: '#D9A441',
      intensity: 0.55,
    },
    liner: 0.55,
    lashes: 0.55,
    highlight: 0.65,
    contour: 0.4,
  },
  {
    id: 'daily',
    name: 'Tự nhiên hằng ngày',
    free: false,
    lip: {
      color: '#C68E7A',
      style: 'matte',
      intensity: 0.5,
    },
    blush: {
      color: '#FFB6C1',
      intensity: 0.4,
    },
    blushPosition: 'cheek',
    brow: {
      style: 'straight',
      color: '#5B3A29',
      intensity: 0.4,
    },
    eye: {
      color: '#C98A7A',
      intensity: 0.3,
    },
    liner: 0,
    lashes: 0,
    highlight: 0.4,
    contour: 0,
  },
  {
    id: 'summer-peach',
    name: 'Cam đào mùa hè',
    free: false,
    lip: {
      color: '#FF8A5C',
      style: 'gloss',
      intensity: 0.8,
    },
    blush: {
      color: '#FF8A6B',
      intensity: 0.7,
    },
    blushPosition: 'temple',
    brow: {
      style: 'willow',
      color: '#7A5A44',
      intensity: 0.5,
    },
    eye: {
      color: '#D9A441',
      intensity: 0.6,
    },
    aegyo: 0.65,
    lens: {
      color: '#D9A441',
      intensity: 0.6,
    },
    liner: 0.6,
    lashes: 0.65,
    highlight: 0.75,
    contour: 0.35,
  },
  {
    id: 'moonlight',
    name: 'Bạch nguyệt quang',
    free: false,
    lip: {
      color: '#F2789F',
      style: 'gradient',
      intensity: 0.7,
    },
    blush: {
      color: '#FFB6C1',
      intensity: 0.6,
    },
    blushPosition: 'round',
    brow: {
      style: 'straight',
      color: '#8A6D4B',
      intensity: 0.4,
    },
    eye: {
      color: '#E8B4B8',
      intensity: 0.4,
    },
    aegyo: 0.55,
    lens: {
      color: '#7FB3D5',
      intensity: 0.5,
    },
    liner: 0.4,
    lashes: 0.45,
    highlight: 0.8,
    contour: 0,
  },
];

export type LipStyle = LipstickState['style'];

export const LENS_COLORS = [
  '#8E7CC3',
  '#5B8C5A',
  '#6E7B8A',
  '#D9A441',
  '#7FB3D5',
  '#6b4a2f',
  '#3a6ea5',
  '#c98a5a',
];

export const STICKERS = [
  {
    id: 'heart',
    name: 'Tim',
    path: 'M50 88C50 88 6 60 6 32C6 14 24 6 36 16L50 28L64 16C76 6 94 14 94 32C94 60 50 88 50 88Z',
    kind: 'heart',
  },
  {
    id: 'star',
    name: 'Sao',
    path: 'M50 4L62 36L96 38L69 59L78 92L50 73L22 92L31 59L4 38L38 36Z',
    kind: 'star',
  },
  {
    id: 'sparkle',
    name: 'Lấp lánh',
    path: 'M50 2C54 30 70 46 98 50C70 54 54 70 50 98C46 70 30 54 2 50C30 46 46 30 50 2Z',
    kind: 'sparkle',
  },
  {
    id: 'flower',
    name: 'Hoa',
    path: 'M50 46C58 26 88 32 84 52C100 62 88 90 68 84C58 100 34 96 32 78C12 84 4 58 22 48C8 32 30 12 44 26C44 8 62 6 64 22Z',
    kind: 'flower',
  },
  {
    id: 'bow',
    name: 'Nơ',
    path: 'M50 50C34 30 6 26 8 46C10 66 36 66 50 50ZM50 50C66 30 94 26 92 46C90 66 64 66 50 50ZM50 50L58 74L50 92L42 74Z',
    kind: 'bow',
  },
  {
    id: 'cloud',
    name: 'Mây',
    path: 'M24 68C10 68 4 54 14 44C8 28 26 18 36 26C40 10 64 8 70 24C86 20 96 36 88 48C98 60 88 72 76 70Z',
  },
  {
    id: 'crown',
    name: 'Vương miện',
    path: '',
    kind: 'crown',
  },
  {
    id: 'sunglasses',
    name: 'Kính râm',
    path: '',
    kind: 'sunglasses',
  },
  {
    id: 'butterfly',
    name: 'Bướm',
    path: '',
    kind: 'butterfly',
  },
  {
    id: 'catears',
    name: 'Tai mèo',
    path: '',
    kind: 'catears',
  },
  {
    id: 'kiss',
    name: 'Dấu hôn',
    path: '',
    kind: 'kiss',
  },
  {
    id: 'blush',
    name: 'Má hồng',
    path: '',
    kind: 'blush',
  },
];

export const FRAMES = [
  { id: 'none', name: 'Không' },
  { id: 'white', name: 'Viền trắng' },
  { id: 'polaroid', name: 'Polaroid' },
  { id: 'rose', name: 'Viền hồng' },
  { id: 'film', name: 'Phim' },
  { id: 'rounded', name: 'Bo góc' },
  { id: 'double', name: 'Viền đôi' },
  { id: 'vintage', name: 'Cổ điển' },
  { id: 'minimal', name: 'Tối giản' },
];

export const COLLAGE_LAYOUTS = [
  {
    id: '2-side',
    label: '2 ảnh dọc',
    slots: 2,
    ratio: '1:1',
    grid: [
      [0, 0, 0.5, 1],
      [0.5, 0, 0.5, 1],
    ],
  },
  {
    id: '2-stack',
    label: '2 ảnh ngang',
    slots: 2,
    ratio: '1:1',
    grid: [
      [0, 0, 1, 0.5],
      [0, 0.5, 1, 0.5],
    ],
  },
  {
    id: '3',
    label: '3 ảnh lệch',
    slots: 3,
    ratio: '1:1',
    grid: [
      [0, 0, 0.62, 1],
      [0.62, 0, 0.38, 0.5],
      [0.62, 0.5, 0.38, 0.5],
    ],
  },
  {
    id: '4',
    label: 'Lưới 4 ảnh',
    slots: 4,
    ratio: '1:1',
    grid: [
      [0, 0, 0.5, 0.5],
      [0.5, 0, 0.5, 0.5],
      [0, 0.5, 0.5, 0.5],
      [0.5, 0.5, 0.5, 0.5],
    ],
  },
  {
    id: '6',
    label: 'Lưới 6 ảnh',
    slots: 6,
    ratio: '1:1',
    grid: [
      [0, 0, 1 / 3, 0.5],
      [1 / 3, 0, 1 / 3, 0.5],
      [2 / 3, 0, 1 / 3, 0.5],
      [0, 0.5, 1 / 3, 0.5],
      [1 / 3, 0.5, 1 / 3, 0.5],
      [2 / 3, 0.5, 1 / 3, 0.5],
    ],
  },
  {
    id: '3-stack-v',
    label: '3 ảnh xếp dọc',
    slots: 3,
    ratio: '1:1',
    grid: [
      [0, 0, 1, 1 / 3],
      [0, 1 / 3, 1, 1 / 3],
      [0, 2 / 3, 1, 1 / 3],
    ],
  },
  {
    id: '4-hero',
    label: 'Ảnh lớn + 3 ảnh nhỏ',
    slots: 4,
    ratio: '1:1',
    grid: [
      [0, 0, 0.62, 1],
      [0.62, 0, 0.38, 1 / 3],
      [0.62, 1 / 3, 0.38, 1 / 3],
      [0.62, 2 / 3, 0.38, 1 / 3],
    ],
  },
  {
    id: '3-strip',
    label: '3 dải dọc',
    slots: 3,
    ratio: '1:1',
    grid: [
      [0, 0, 1 / 3, 1],
      [1 / 3, 0, 1 / 3, 1],
      [2 / 3, 0, 1 / 3, 1],
    ],
  },
  {
    id: '5-mosaic',
    label: 'Khảm 5 ảnh',
    slots: 5,
    ratio: '1:1',
    grid: [
      [0, 0, 0.62, 1],
      [0.62, 0, 0.38, 0.25],
      [0.62, 0.25, 0.38, 0.25],
      [0.62, 0.5, 0.38, 0.25],
      [0.62, 0.75, 0.38, 0.25],
    ],
  },
  {
    id: '2-hero-v',
    label: '2 ảnh lớn nhỏ',
    slots: 2,
    ratio: '1:1',
    grid: [
      [0, 0, 1, 0.65],
      [0, 0.65, 1, 0.35],
    ],
  },
];
