/* Dải chip kiểu Meitu — VÒNG 76 (feat3).
 *
 * Phân tầng "Tự động" / "Thủ công" cho dải chip của Editor (không thêm,
 * không bớt tool — chỉ phân loại các tool ĐÃ CÓ trong registry):
 * - 'auto' (Tự động): tool chạy 1 chạm / AI tự phân tích, áp xong không
 *   cần kéo tay thêm (preset 1 chạm, quét mụn tự động, AI portrait,
 *   tách nền bằng segmentation, khử sương, copy màu...).
 * - 'manual' (Thủ công): tool chỉnh bằng tay — kéo slider, chạm/kéo
 *   trực tiếp lên ảnh, chọn màu/bố cục từng cái (làm đẹp da, nắn mặt,
 *   tẩy 1 chạm từng nốt, xoá vật tô tay, cắt, vẽ, chữ...).
 *
 * Phân loại này là quy ước UI (heuristic theo hành vi hiện tại của từng
 * tool), KHÔNG phải đo đạc — xem feat3-verdict.md. Tool nào khó xếp
 * (vd 'flash': hiệu ứng áp 1 chạm) thì xếp theo thao tác chính của nó.
 * Mọi tool visible trong registry đều phải có mặt ở đúng 1 tầng — logic
 * test verify-feat3 kiểm chứng điều này, nên thêm tool mới vào registry
 * thì phải thêm 1 dòng ở TOOL_TIERS bên dưới.
 */
import type { ToolKey } from './registry';

export type ToolTier = 'auto' | 'manual';

/** Tầng của từng tool đã có. Khóa phải khớp đúng tập ToolKey visible. */
export const TOOL_TIERS: Record<ToolKey, ToolTier> = {
  // ── Tự động: 1 chạm / AI tự chạy ──
  autobeautify: 'auto', // preset look 1 chạm
  heal: 'auto', // quét mụn tự động (chạm tay chỉ là sửa ca biên)
  background: 'auto', // segmentation tự tách nền
  aiportrait: 'auto',
  ailive: 'auto',
  relight: 'auto',
  outpaint: 'auto',
  hd: 'auto',
  restore: 'auto', // mở panel UHD đã có
  defog: 'auto',
  flash: 'auto', // hiệu ứng flash áp 1 chạm
  colormatch: 'auto', // copy màu từ ảnh mẫu
  aiassist: 'auto', // khoanh vùng → lệnh có sẵn
  sparkle: 'auto', // hiệu ứng áp 1 chạm
  art: 'auto', // style AI áp 1 chạm
  gifmaker: 'auto', // tạo GIF từ ảnh có sẵn
  videoretouch: 'auto', // Low-Light / Color Boost / Noise Reduction
  idphoto: 'auto', // tự căn khung + cỡ ảnh ID
  docscan: 'auto', // tự phát hiện 4 góc + warp
  batch: 'auto', // áp hàng loạt tự động
  recipes: 'auto', // áp công thức 1 chạm
  // ── Thủ công: chỉnh bằng tay ──
  beauty: 'manual', // slider da
  reshape: 'manual',
  makeup: 'manual',
  hair: 'manual',
  body: 'manual',
  filter: 'manual', // chọn preset + chỉnh tay
  adjust: 'manual', // slider + cọ cục bộ
  crop: 'manual',
  slice9: 'manual',
  longslice: 'manual',
  onetap: 'manual', // chạm từng nốt để tẩy đúng nốt đó
  eraser: 'manual', // tô tay vùng xoá vật
  text: 'manual',
  textreplace: 'manual', // khoanh vùng chữ rồi gõ chữ mới
  sticker: 'manual',
  draw: 'manual',
  mosaictool: 'manual', // kéo vùng khảm tay
  layers: 'manual',
  frame: 'manual',
  wallpaper: 'manual', // chọn cỡ màn hình + xuất
  iphone: 'manual', // chọn grade/flash tay
  videofilter: 'manual', // chọn preset video tay
  livephoto: 'manual', // chọn key frame tay
  videoeditor: 'manual', // ghép clip + transitions tay
  watermark: 'manual',
  select: 'manual', // chọn vùng tay
  design: 'manual', // chọn bố cục poster tay
  photobooth: 'manual', // chụp/ghép khung tay
  camera: 'manual', // tool ẩn (giữ đủ khóa ToolKey)
};

export function toolTier(key: ToolKey): ToolTier {
  return TOOL_TIERS[key];
}

/** Chip trong dải của 1 category ở 1 tầng. Tầng nào không có tool nào
 *  trong category đó thì trả về TOÀN BỘ tool của category (fallback để
 *  không bao giờ "mất" tool khỏi dải — vd category UHD chỉ có tool auto,
 *  bấm tầng Thủ công vẫn thấy chip UHD). */
export function stripChipKeys(categoryTools: readonly ToolKey[], tier: ToolTier): ToolKey[] {
  const filtered = categoryTools.filter((k) => TOOL_TIERS[k] === tier);
  return filtered.length > 0 ? [...filtered] : [...categoryTools];
}
