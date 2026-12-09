/* Panel Quản lý lớp — VÒNG 41 (F1).
 * Meitu có icon layers dưới canvas để quản lý lớp; Mê Ảnh trước vòng này
 * chỉ có icon Layers làm nút xem Trước/sau (giữ nguyên trong Editor.tsx).
 * Panel này liệt kê từng lớp overlay (chữ / nhãn dán / nét vẽ) theo thứ
 * tự vẽ: lớp TRÊN CÙNG hiện đầu danh sách (vẽ sau nên thắng ở vùng chồng).
 *
 * - Ẩn/hiện: đổi thật output render (drawOverlays bỏ qua lớp visible=false).
 * - Lên/xuống: đổi thứ tự trong mảng overlays = đổi thứ tự vẽ thật.
 * - Xoá: bỏ khỏi mảng overlays.
 * - Chạm hàng: chọn lớp đang sửa (Editor đặt selectedId → kéo trực tiếp
 *   trên canvas và chỉnh trong panel Văn bản/Nhãn Dán như trước).
 *
 * GIỚI HẠN (ghi rõ trong UI, không bịa): renderer không có alpha/opacity
 * riêng từng lớp nên panel KHÔNG có slider độ mờ — chỉ ẩn/hiện, đổi thứ
 * tự, xoá, chọn. Khung viền + watermark không phải lớp overlay nên không
 * nằm trong danh sách này.
 */
import { ChevronDown, ChevronUp, Eye, EyeOff, Pencil, Stamp, Trash2, Type } from 'lucide-react';
import type { OverlayItem } from '../../../lib/engine/types';
import {
  deleteLayer,
  isLayerVisible,
  layerLabel,
  moveLayer,
  toggleLayerVisibility,
} from '../../../lib/engine/layers';
import type { PanelProps } from '../registry';
import { GroupTitle } from './shared';

function LayerIcon({ item }: { item: OverlayItem }) {
  if (item.type === 'text') return <Type size={16} />;
  if (item.type === 'sticker') return <Stamp size={16} />;
  return <Pencil size={16} />;
}

export default function LayersPanel({ state, patch, begin, end, selected, onSelectOverlay }: PanelProps) {
  const overlays = state.overlays;
  // Hiển thị ngược mảng: cuối mảng (vẽ sau, nằm trên) hiện đầu danh sách.
  const rows = overlays.map((item, index) => ({ item, index })).reverse();

  const apply = (next: OverlayItem[]) => {
    begin();
    patch({ overlays: next });
    end();
  };

  return (
    <div>
      <GroupTitle>Quản lý lớp ({overlays.length} lớp)</GroupTitle>

      {overlays.length === 0 && (
        <p className="mb-3 text-xs leading-snug text-text-dark">
          Chưa có lớp nào — thêm chữ, nhãn dán hoặc nét vẽ từ các công cụ Văn bản / Nhãn Dán / Vẽ, rồi quay
          lại đây để ẩn/hiện, đổi thứ tự hoặc xoá từng lớp.
        </p>
      )}

      {rows.map(({ item, index }) => {
        const visible = isLayerVisible(item);
        const isSelected = selected?.id === item.id;
        const isTop = index === overlays.length - 1;
        const isBottom = index === 0;
        return (
          <div
            key={item.id}
            role="button"
            tabIndex={0}
            aria-label={`Chọn lớp ${layerLabel(item)}`}
            onClick={() => onSelectOverlay?.(item.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelectOverlay?.(item.id);
            }}
            className={`mb-1 flex items-center gap-2 rounded-xl border px-2 py-1.5 text-xs ${
              isSelected ? 'border-pink-400 bg-pink-50 text-pink-700' : 'border-pink-100 bg-white text-text-dark'
            } ${visible ? '' : 'opacity-60'}`}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-pink-100 text-pink-600">
              <LayerIcon item={item} />
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">{layerLabel(item)}</span>
            <span className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                aria-label={visible ? `Ẩn lớp ${layerLabel(item)}` : `Hiện lớp ${layerLabel(item)}`}
                aria-pressed={visible}
                onClick={(e) => {
                  e.stopPropagation();
                  apply(toggleLayerVisibility(overlays, item.id));
                }}
                className="flex h-7 w-7 items-center justify-center rounded-full text-pink-600 hover:bg-pink-100"
              >
                {visible ? <Eye size={16} /> : <EyeOff size={16} />}
              </button>
              <button
                type="button"
                aria-label={`Đưa lớp ${layerLabel(item)} lên trên`}
                disabled={isTop}
                onClick={(e) => {
                  e.stopPropagation();
                  apply(moveLayer(overlays, item.id, 'up'));
                }}
                className="flex h-7 w-7 items-center justify-center rounded-full text-pink-600 hover:bg-pink-100 disabled:opacity-30"
              >
                <ChevronUp size={16} />
              </button>
              <button
                type="button"
                aria-label={`Đưa lớp ${layerLabel(item)} xuống dưới`}
                disabled={isBottom}
                onClick={(e) => {
                  e.stopPropagation();
                  apply(moveLayer(overlays, item.id, 'down'));
                }}
                className="flex h-7 w-7 items-center justify-center rounded-full text-pink-600 hover:bg-pink-100 disabled:opacity-30"
              >
                <ChevronDown size={16} />
              </button>
              <button
                type="button"
                aria-label={`Xoá lớp ${layerLabel(item)}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isSelected) onSelectOverlay?.(null);
                  apply(deleteLayer(overlays, item.id));
                }}
                className="flex h-7 w-7 items-center justify-center rounded-full text-pink-600 hover:bg-pink-100"
              >
                <Trash2 size={16} />
              </button>
            </span>
          </div>
        );
      })}

      {overlays.length > 0 && (
        <p className="mb-3 text-[11px] leading-snug text-text-dark/60">
          Lớp trên cùng thắng ở vùng chồng lấn. Lớp đang ẩn không xuất hiện trong ảnh xuất.
          Giới hạn: renderer chưa có độ mờ riêng từng lớp nên panel này không có chỉnh mờ lớp.
          Khung viền + dấu chìm không phải lớp nên không nằm trong danh sách.
        </p>
      )}
    </div>
  );
}
