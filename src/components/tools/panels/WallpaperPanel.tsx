import { useEffect, useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)
import {
  WALLPAPER_SIZES,
  WALLPAPER_FITS,
  WALLPAPER_BG_PRESETS,
  getWallpaperSize,
  renderWallpaperCanvas,
  wallpaperFileName,
  type WallpaperBgPresetId,
  type WallpaperState,
} from '../../../lib/engine/wallpaper';
import { qualityFor } from '../../../lib/engine/export';
import { canvasToBlob, downloadBlob } from '../../../lib/image';

const BG_PRESETS: { color: string; label: string }[] = [
  { color: '#111827', label: 'Đen xám' },
  { color: '#FFFFFF', label: 'Trắng' },
  { color: '#F9A8D4', label: 'Hồng' },
  { color: '#93C5FD', label: 'Xanh dương' },
  { color: '#86EFAC', label: 'Xanh lá' },
  { color: '#FDE68A', label: 'Vàng' },
  { color: '#E11D48', label: 'Đỏ Mê Ảnh' },
];

const PREVIEW_W = 360;

/**
 * Hình nền — VÒNG 41 (F4) + VÒNG 43 (F7: thêm 4 cỡ + mẫu nền) + VÒNG 44
 * (F8: thêm 3 cỡ tablet — iPad Pro 12.9", iPad Air 11", Galaxy Tab S9)
 * + VÒNG 45 (F5: thêm 4 cỡ tablet — iPad Pro 13" M4, iPad Pro 11" M4,
 * Galaxy Tab S9+, Galaxy Tab S9 Ultra; tổng 15 cỡ)
 * + VÒNG 46 (F3: thêm 3 cỡ — iPad Pro 11" cũ (M1/M2), iPhone 17,
 * Galaxy S25 Ultra; tổng 18 cỡ)
 * + VÒNG 47 (F3: thêm 3 cỡ — iPhone 17 Pro Max, iPad mini 7,
 * Galaxy Z Fold 7 (màn ngoài); tổng 21 cỡ)
 * + VÒNG 48 (F3: thêm 3 cỡ — iPhone Air, Google Pixel 9 Pro XL,
 * OnePlus 13; tổng 24 cỡ)
 * + VÒNG 49 (F3: thêm 3 cỡ — Google Pixel 9 Pro, iPhone 15,
 * Google Pixel 9; tổng 27 cỡ)
 * + VÒNG 50 (F3: thêm 3 cỡ — iPhone 14 Plus, Galaxy S23 Ultra,
 * iPhone 11; tổng 30 cỡ)
 * + VÒNG 51 (F3: thêm 3 cỡ — iPhone X, iPhone XS Max,
 * Galaxy Z Fold 6 (màn ngoài); tổng 33 cỡ).
 * Xuất ảnh theo cỡ màn hình chuẩn, 3 chế độ vừa ảnh.
 * Bản gần đúng: Meitu chỉ xác minh có mục "Hình Nền" (MEITU-COMPARISON-39 §2,
 * nguồn A07 — chỉ nhãn + icon); cỡ màn hình ở đây là cỡ chuẩn phổ biến,
 * không phải thông số Meitu công bố; mẫu nền là mẫu đặt sẵn của app, không
 * phải mẫu gốc Meitu. Vạch vùng an toàn (15% trên cùng, chỗ đồng hồ) chỉ
 * hiện lúc xem trước — ảnh xuất không có vạch trừ khi bật
 * "Ghi vạch vào ảnh xuất".
 */
export default function WallpaperPanel({ state, patch, begin, end, renderer }: PanelProps) {
  const wp = state.wallpaper;
  // VÒNG 76 (feat): undo cho chọn mẫu/kích thước/màu/nền mờ.
  const undo = useSliderUndo(begin, end);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const selectedSize = getWallpaperSize(wp.sizeId);

  // Nạp ảnh đã chỉnh hiện tại (tối đa 1024px) để xem trước.
  useEffect(() => {
    try {
      const canvas = renderer.render(state, { maxSide: 1024, watermark: false, mask: null });
      setSource(canvas);
    } catch {
      setMsg('Không đọc được ảnh gốc. Vui lòng thử lại.');
    }
    // Chỉ chạy 1 lần khi mở panel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Vẽ xem trước hình nền (thu nhỏ) + vạch vùng an toàn nếu bật.
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas || !source) return;
    try {
      const built = renderWallpaperCanvas(source, {
        ...wp,
        drawSafeArea: wp.showSafeArea,
      });
      const scale = Math.min(1, PREVIEW_W / built.width);
      canvas.width = Math.round(built.width * scale);
      canvas.height = Math.round(built.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(built, 0, 0, canvas.width, canvas.height);
    } catch {
      setMsg('Không dựng được xem trước hình nền.');
    }
  }, [source, wp]);

  const setOpt = (p: Partial<WallpaperState>) => {
    patch({ wallpaper: { ...wp, ...p } });
    setMsg(null);
  };

  // V43 (F7): chọn mẫu nền đồng thời chuyển sang chế độ mà mẫu đó tác động
  // (màu/gradient → fit-color; phủ tối/sáng → fit-blur). 'Không mẫu' giữ
  // nguyên chế độ hiện tại.
  const setPreset = (id: WallpaperBgPresetId) => {
    const preset = WALLPAPER_BG_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    // VÒNG 76 (feat): chọn mẫu nền là 1 thay đổi rời — 1 mục undo.
    begin();
    if (preset.kind === 'gradient' || preset.kind === 'solid') {
      setOpt({ bgPresetId: id, fit: preset.id === 'none' ? wp.fit : 'fit-color' });
    } else if (preset.kind === 'blur-tint') {
      setOpt({ bgPresetId: id, fit: 'fit-blur' });
    } else {
      setOpt({ bgPresetId: id });
    }
    end();
  };

  const handleExport = async () => {
    setBusy(true);
    setMsg(null);
    try {
      // Render nguồn ở độ phân giải gần cỡ đích rồi dựng hình nền đúng cỡ.
      const maxSide = Math.max(selectedSize.w, selectedSize.h);
      const src = renderer.render(state, { maxSide, watermark: false, mask: null });
      const out = renderWallpaperCanvas(src, {
        ...wp,
        drawSafeArea: wp.exportSafeArea,
      });
      const q = qualityFor('jpg', 'hd');
      const blob = await canvasToBlob(out, 'image/jpeg', q);
      if (!blob) {
        setMsg('Không thể xuất hình nền. Vui lòng thử lại.');
        return;
      }
      downloadBlob(blob, wallpaperFileName(wp.sizeId, 'jpg'));
      setMsg(
        `Đã tải hình nền ${selectedSize.label} — ${selectedSize.w}×${selectedSize.h}px` +
          (wp.exportSafeArea ? ' (có vạch vùng an toàn).' : '.'),
      );
    } catch {
      setMsg('Không thể xuất hình nền. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="mb-2 text-[11px] leading-relaxed text-text-dark/60">
        Hình nền theo cỡ màn hình chuẩn (33 cỡ, gồm iPhone 14 Pro Max, iPhone
        14 Plus, iPhone 15, iPhone 17, iPhone 17 Pro Max, iPhone Air, iPhone 11, iPhone X, iPhone XS Max, Pixel 9, Pixel 9 Pro, Pixel 9 Pro XL, OnePlus 13, iPhone SE, Galaxy S23 Ultra, Galaxy S24, Galaxy S25 Ultra, Galaxy
        Z Fold 7 (màn ngoài), Galaxy Z Fold 6 (màn ngoài), QHD 16:9 và 9 cỡ tablet:
        iPad Pro 12.9", iPad Air 11", Galaxy Tab S9, iPad Pro 13" M4, iPad
        Pro 11" M4, iPad Pro 11" cũ (M1/M2), iPad mini 7, Galaxy Tab S9+, Galaxy Tab S9
        Ultra). Vạch hồng là vùng an toàn trên cùng (chỗ
        đồng hồ / trạng thái, ~15%) — chỉ hiện lúc xem trước, ảnh xuất không
        có vạch trừ khi bạn bật “Ghi vạch vào ảnh xuất”.
      </p>

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Cỡ hình nền
      </div>
      <div className="mb-2 flex flex-wrap gap-2">
        {WALLPAPER_SIZES.map((size) => {
          const selected = size.id === wp.sizeId;
          return (
            <button
              key={size.id}
              type="button"
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                selected ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
              aria-pressed={selected}
              onClick={() => {
                begin();
                setOpt({ sizeId: size.id });
                end();
              }}
            >
              <span>{size.label}</span>
              <span className={selected ? 'ml-1 opacity-80' : 'ml-1 opacity-60'}>{size.note}</span>
            </button>
          );
        })}
      </div>

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Chế độ vừa ảnh
      </div>
      <div className="mb-2 flex flex-wrap gap-2">
        {WALLPAPER_FITS.map((fit) => {
          const selected = fit.id === wp.fit;
          return (
            <button
              key={fit.id}
              type="button"
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                selected ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
              aria-pressed={selected}
              onClick={() => {
                begin();
                setOpt({ fit: fit.id });
                end();
              }}
              title={fit.note}
            >
              {fit.label}
            </button>
          );
        })}
      </div>

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Mẫu nền (V43)
      </div>
      <p className="mb-2 text-[11px] leading-relaxed text-text-dark/60">
        Mẫu chỉ tô phần nền: màu/gradient dùng ở chế độ “Vừa + nền màu”,
        phủ tối/sáng dùng ở chế độ “Vừa + nền mờ”. Ở chế độ “Phủ kín” không
        có nền nên mẫu không có tác dụng. Mẫu là mẫu đặt sẵn của app
        (không phải mẫu Meitu gốc).
      </p>
      <div className="mb-2 flex flex-wrap gap-2">
        {WALLPAPER_BG_PRESETS.map((preset) => {
          const selected = preset.id === wp.bgPresetId;
          const swatch =
            preset.kind === 'gradient'
              ? `linear-gradient(180deg, ${preset.colors.join(', ')})`
              : preset.colors[0] ?? 'transparent';
          return (
            <button
              key={preset.id}
              type="button"
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                selected ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
              aria-pressed={selected}
              onClick={() => setPreset(preset.id)}
              title={preset.note}
            >
              <span
                className="inline-block h-3 w-3 rounded-full border border-black/10"
                style={{ background: swatch }}
              />
              {preset.label}
            </button>
          );
        })}
      </div>

      {wp.fit === 'fit-color' && (
        <>
          <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Màu nền
          </div>
          {wp.bgPresetId !== 'none' && (
            <p className="mb-2 text-[11px] leading-relaxed text-text-dark/60">
              Đang dùng mẫu “{WALLPAPER_BG_PRESETS.find((p) => p.id === wp.bgPresetId)?.label}” — chọn “Không mẫu” ở
              trên để dùng màu bên dưới.
            </p>
          )}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {BG_PRESETS.map((c) => {
              const selected = c.color.toLowerCase() === wp.bgColor.toLowerCase();
              return (
                <button
                  key={c.color}
                  type="button"
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                    selected ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
                  }`}
                  aria-pressed={selected}
                  onClick={() => {
                    begin();
                    setOpt({ bgColor: c.color });
                    end();
                  }}
                >
                  <span
                    className="inline-block h-3 w-3 rounded-full border border-black/10"
                    style={{ backgroundColor: c.color }}
                  />
                  {c.label}
                </button>
              );
            })}
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-pink-600">
              Màu khác
              <input
                type="color"
                value={wp.bgColor}
                // VÒNG 76 (feat): 1 lần chọn màu = 1 mục undo.
                onFocus={begin}
                onBlur={end}
                onChange={(e) => setOpt({ bgColor: e.target.value.toUpperCase() })}
                aria-label="Chọn màu nền khác"
              />
            </label>
          </div>
        </>
      )}

      {wp.fit === 'fit-blur' && (
        <>
          <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
            Độ mờ nền: {wp.blur}px
          </div>
          <input
            type="range"
            min={0}
            max={64}
            step={1}
            value={wp.blur}
            onPointerDown={undo.onPointerDown}
            onPointerUp={undo.onPointerUp}
            onPointerCancel={undo.onPointerCancel}
            onLostPointerCapture={undo.onLostPointerCapture}
            onBlur={undo.onBlur}
            onChange={(e) => undo.change(() => setOpt({ blur: Number(e.target.value) }))}
            className="mb-2 w-full"
            aria-label="Độ mờ nền"
          />
          <p className="mb-2 text-[11px] leading-relaxed text-text-dark/60">
            Nền mờ đã kiểm chứng trên Chromium headless (V43): blur có tác
            dụng thật, rìa ảnh đã vẽ tràn để không bị trong.
          </p>
        </>
      )}

      <label className="mb-1 flex items-center gap-2 text-[12px]">
        <input
          type="checkbox"
          checked={wp.showSafeArea}
          onChange={(e) => {
            begin();
            setOpt({ showSafeArea: e.target.checked });
            end();
          }}
        />
        Hiện vạch vùng an toàn lúc xem trước
      </label>
      <label className="mb-2 flex items-center gap-2 text-[12px]">
        <input
          type="checkbox"
          checked={wp.exportSafeArea}
          onChange={(e) => {
            begin();
            setOpt({ exportSafeArea: e.target.checked });
            end();
          }}
        />
        Ghi vạch vùng an toàn vào ảnh xuất
      </label>

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Xem trước
      </div>
      <canvas ref={previewRef} className="max-w-full rounded-lg border border-black/10 bg-white" />
      <p className="mb-2 text-[11px] text-text-dark/60">
        Ảnh ra đúng {selectedSize.w}×{selectedSize.h}px, JPG chất lượng HD.
      </p>

      <button
        type="button"
        className="rounded-full bg-pink-500 px-4 py-2 text-xs font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
        disabled={busy || !source}
        onClick={handleExport}
      >
        {busy ? 'Đang xuất...' : 'Xuất hình nền'}
      </button>

      {msg ? (
        <p className="mt-2 text-[11px] text-text-dark/70" role="status">
          {msg}
        </p>
      ) : null}
    </div>
  );
}
