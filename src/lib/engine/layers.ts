/* VÒNG 41 (F1) — Quản lý lớp thật (layers).
 * Meitu có icon layers dưới canvas để quản lý lớp; Mê Ảnh trước vòng này
 * chỉ có icon Layers làm nút xem Trước (Editor.tsx) mà không quản lý lớp.
 *
 * Quy ước thứ tự vẽ: mảng `overlays` vẽ theo thứ tự chỉ số tăng dần —
 * mục CUỐI mảng vẽ sau nên NẰM TRÊN (thắng ở vùng chồng lấn).
 * Panel hiển thị ngược lại: lớp trên cùng (cuối mảng) hiện đầu danh sách.
 *
 * Mọi hàm ở đây đều thuần (không sửa mảng gốc, trả mảng mới) để harness
 * Node kiểm chứng được mà không cần DOM/canvas.
 *
 * GIỚI HẠN ĐÃ ĐO (không bịa): renderer không có alpha/opacity riêng từng
 * lớp nên panel KHÔNG có slider độ mờ — chỉ ẩn/hiện, đổi thứ tự, xoá,
 * chọn lớp. Xem LayersPanel.tsx.
 */
import type { OverlayItem } from './types';
import { BRUSH_STYLES, STICKER_KINDS } from './overlay';

/** Lớp có vẽ không: `visible === false` → ẩn; thiếu field (bản ghi cũ) → hiện. */
export function isLayerVisible(item: OverlayItem): boolean {
  return item.visible !== false;
}

/** Nhãn hiển thị của 1 lớp trong panel (theo loại + nội dung). */
export function layerLabel(item: OverlayItem): string {
  if (item.type === 'text') {
    const t = item.text.replace(/\s+/g, ' ').trim();
    const short = t.length > 14 ? `${t.slice(0, 14)}…` : t;
    return short.length > 0 ? `Chữ: “${short}”` : 'Chữ';
  }
  if (item.type === 'sticker') {
    if (item.kind) {
      const found = STICKER_KINDS.find((k) => k.kind === item.kind);
      return found ? `Nhãn dán: ${found.label}` : `Nhãn dán: ${item.kind}`;
    }
    return 'Nhãn dán';
  }
  const brush = item.brush
    ? BRUSH_STYLES.find((b) => b.id === item.brush)
    : undefined;
  return brush ? `Nét vẽ: ${brush.label}` : 'Nét vẽ';
}

/** Nhãn ngắn cho loại lớp (dùng làm aria-label / badge trong panel). */
export function layerTypeLabel(item: OverlayItem): string {
  if (item.type === 'text') return 'Chữ';
  if (item.type === 'sticker') return 'Nhãn dán';
  return 'Nét vẽ';
}

/** Bật/tắt 1 lớp. id lạ → trả mảng gốc (không đổi). */
export function toggleLayerVisibility(
  overlays: readonly OverlayItem[],
  id: string,
): OverlayItem[] {
  let changed = false;
  const out = overlays.map((it) => {
    if (it.id !== id) return it;
    changed = true;
    return { ...it, visible: !isLayerVisible(it) };
  });
  return changed ? out : [...overlays];
}

/**
 * Đổi thứ tự vẽ của 1 lớp.
 * - 'up' = đưa lên trên (vẽ sau → thắng ở vùng chồng) = tăng chỉ số trong mảng.
 * - 'down' = đưa xuống dưới = giảm chỉ số.
 * Đã ở đầu/cuối hoặc id lạ → trả mảng mới giữ nguyên thứ tự.
 */
export function moveLayer(
  overlays: readonly OverlayItem[],
  id: string,
  dir: 'up' | 'down',
): OverlayItem[] {
  const idx = overlays.findIndex((it) => it.id === id);
  if (idx < 0) return [...overlays];
  const target = dir === 'up' ? idx + 1 : idx - 1;
  if (target < 0 || target >= overlays.length) return [...overlays];
  const out = [...overlays];
  const [item] = out.splice(idx, 1);
  out.splice(target, 0, item!);
  return out;
}

/** Xoá 1 lớp. id lạ → trả mảng mới giữ nguyên. */
export function deleteLayer(
  overlays: readonly OverlayItem[],
  id: string,
): OverlayItem[] {
  return overlays.filter((it) => it.id !== id);
}
