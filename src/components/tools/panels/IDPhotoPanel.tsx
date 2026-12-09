import { useState } from 'react';
import type { PanelProps } from '../registry';
import {
  ID_SIZES,
  ID_BG_COLORS,
  getIDSize,
  renderIDPhoto,
  faceBoxFromLandmarks,
  idPhotoFileName,
  type IDSizeId,
} from '../../../lib/engine/idphoto';
import { canvasToBlob, downloadBlob } from '../../../lib/image';

export default function IDPhotoPanel({
  state,
  renderer,
  landmarks,
}: PanelProps) {
  const [sizeId, setSizeId] = useState<IDSizeId>(ID_SIZES[0].id);
  const [bg, setBg] = useState(ID_BG_COLORS[0].color);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const selectedSize = getIDSize(sizeId);

  const handleExport = async () => {
    setBusy(true);
    setMsg(null);

    try {
      const source = renderer.render(state, {
        maxSide: 1024,
        watermark: false,
        mask: null,
      });
      const face = faceBoxFromLandmarks(landmarks);
      const canvas = renderIDPhoto(source, sizeId, bg, face, null);
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.95);

      downloadBlob(blob, idPhotoFileName(sizeId));
      setMsg(
        `Đã tải ảnh ID ${selectedSize.label} — ${selectedSize.w}×${selectedSize.h}px.`,
      );
    } catch {
      setMsg('Không thể xuất ảnh ID. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Cỡ ảnh
      </div>

      <div className="flex flex-wrap gap-2">
        {ID_SIZES.map((size) => {
          const selected = size.id === sizeId;

          return (
            <button
              key={size.id}
              type="button"
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                selected
                  ? 'bg-pink-500 text-white'
                  : 'bg-pink-50 text-pink-600'
              }`}
              aria-pressed={selected}
              onClick={() => {
                setSizeId(size.id);
                setMsg(null);
              }}
            >
              <span>{size.label}</span>
              <span className={selected ? 'ml-1 opacity-80' : 'ml-1 opacity-60'}>
                {size.note}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Màu nền
      </div>

      <div className="flex flex-wrap gap-2">
        {ID_BG_COLORS.map((color) => {
          const selected = color.color === bg;

          return (
            <button
              key={color.color}
              type="button"
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                selected
                  ? 'bg-pink-500 text-white'
                  : 'bg-pink-50 text-pink-600'
              }`}
              aria-pressed={selected}
              onClick={() => {
                setBg(color.color);
                setMsg(null);
              }}
            >
              <span
                className="mr-1.5 inline-block h-3 w-3 rounded-full border border-black/10 align-[-2px]"
                style={{ backgroundColor: color.color }}
              />
              {color.label}
            </button>
          );
        })}
      </div>

      <p className="mb-3 text-[11px] text-text-dark/60">
        Chưa tách nền: màu nền chỉ áp dụng khi ảnh đã tách nền — hãy dùng tool
        Tách nền trước nếu muốn đổi nền thật.
      </p>

      <button
        type="button"
        className="rounded-full bg-pink-500 px-4 py-2 text-xs font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
        disabled={busy}
        onClick={handleExport}
      >
        {busy ? 'Đang xuất...' : 'Xuất ảnh ID'}
      </button>

      {msg ? (
        <p className="mt-2 text-[11px] text-text-dark/70" role="status">
          {msg}
        </p>
      ) : null}
    </div>
  );
}
