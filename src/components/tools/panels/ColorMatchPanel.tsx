/* Panel Copy màu — VÒNG 39 (F1).
 * Copy tông màu từ ảnh mẫu bằng histogram matching client-side (xem
 * src/lib/engine/colorMatch.ts). KHÔNG phải AI của Meitu nên UI ghi rõ
 * "Copy tông màu từ ảnh mẫu", không gọi là "AI Filters".
 */
import { useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import { ensureReferenceStatsCached } from '../../../lib/engine/colorMatch';

export default function ColorMatchPanel({ state, patch, begin, end }: PanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const cm = state.colorMatch;

  const update = (value: Partial<typeof cm>) => {
    patch({ colorMatch: { ...cm, ...value } });
  };

  const onPickFile = async (file: File | undefined) => {
    if (!file) return;
    setLoadError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const url = String(reader.result || '');
      if (!url.startsWith('data:image/')) {
        setLoadError('Không đọc được ảnh mẫu — hãy chọn file ảnh (JPG/PNG/WebP).');
        return;
      }
      // Nạp + cache thống kê TRƯỚC khi patch để lần render sau đó áp ngay.
      const ok = await ensureReferenceStatsCached(url);
      if (!ok) {
        setLoadError('Ảnh mẫu quá nhỏ hoặc chỉ có 1 màu nên không copy được tông màu.');
        return;
      }
      // VÒNG 76 (feat): nạp ảnh mẫu xong là 1 thay đổi rời — 1 mục undo.
      begin();
      update({ refImage: url, on: true });
      end();
    };
    reader.onerror = () => {
      setLoadError('Không đọc được file ảnh mẫu.');
    };
    reader.readAsDataURL(file);
  };

  const onRemove = () => {
    setLoadError(null);
    // VÒNG 76 (feat): xoá ảnh mẫu là 1 thay đổi rời — 1 mục undo.
    begin();
    update({ refImage: null, on: false });
    end();
  };

  return (
    <div>
      <GroupTitle>Ảnh mẫu</GroupTitle>

      {cm.refImage ? (
        <div className="mb-2">
          <img
            src={cm.refImage}
            alt="Ảnh mẫu để copy tông màu"
            className="max-h-28 w-auto rounded-lg border border-black/10 object-contain"
          />
        </div>
      ) : (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Chưa có ảnh mẫu — chọn một ảnh để copy tông màu của nó sang ảnh
          đang sửa.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white"
          onClick={() => fileRef.current?.click()}
        >
          {cm.refImage ? 'Đổi ảnh mẫu' : 'Chọn ảnh mẫu'}
        </button>
        {cm.refImage && (
          <>
            <button
              type="button"
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                cm.on ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
              onClick={() => {
                begin();
                update({ on: !cm.on });
                end();
              }}
            >
              {cm.on ? 'Đang bật' : 'Đã tắt'}
            </button>
            <button
              type="button"
              className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
              onClick={onRemove}
            >
              Xoá ảnh mẫu
            </button>
          </>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          void onPickFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />

      {loadError && (
        <p className="mb-3 mt-2 text-[11px] text-red-600">{loadError}</p>
      )}

      {cm.refImage && cm.on && (
        <>
          <Slider
            label="Độ mạnh"
            value={cm.strength}
            onStart={begin}
            onEnd={end}
            onChange={(v) => update({ strength: v })}
            format={(v) => `${Math.round(v * 100)}%`}
          />
          <p className="mb-3 text-[11px] text-text-dark/60">
            Copy tông màu từ ảnh mẫu bằng histogram matching trên máy (không
            phải AI sinh màu). Ảnh mẫu chỉ dùng trên thiết bị của bạn, không
            tải lên máy chủ.
          </p>
        </>
      )}
    </div>
  );
}
