/* Panel Cắt 9 ô — VÒNG 40 (F4), xuất full-res VÒNG 41 (F8).
 * Cắt ảnh hiện tại thành lưới 3×3 (9 ô bằng nhau, đánh số 1–9) để đăng
 * mạng xã hội; xuất file .zip chứa 9 ảnh (xem src/lib/engine/slice9.ts).
 * Xem trước lưới cắt từ canvas xem trước; file .zip cắt từ bản render xuất
 * full-res (renderPhotoExport, quality 'ultra') nên tile giữ độ phân giải
 * gốc thay vì bị cap 1080px như trước.
 * Không dùng EditState mới — định dạng/chất lượng chỉ là state cục bộ.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle } from './shared';
import {
  buildSlice9ZipFromExport,
  sliceCanvas,
  type Slice9Format,
} from '../../../lib/engine/slice9';
import { downloadBlob } from '../../../lib/image';

interface TilePreview {
  index: number;
  url: string;
  w: number;
  h: number;
}

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function Slice9Panel({ getPreviewCanvas, renderExport }: PanelProps) {
  const [format, setFormat] = useState<Slice9Format>('png');
  const [quality, setQuality] = useState(0.92);
  const [tiles, setTiles] = useState<TilePreview[] | null>(null);
  const [sourceSize, setSourceSize] = useState<{ w: number; h: number } | null>(null);
  /** Kích thước full-res thật của lần xuất .zip gần nhất (null = chưa xuất). */
  const [exportSize, setExportSize] = useState<{ w: number; h: number; format: Slice9Format } | null>(null);
  const [exportNote, setExportNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [message, setMessage] = useState('');
  const [zipBytes, setZipBytes] = useState<number | null>(null);
  const reqRef = useRef(0);

  /** Chụp nhanh canvas xem trước rồi cắt đồng bộ — canvas nguồn có bị
   * vẽ lại sau đó cũng không làm lệch các ô. */
  const snapshotTiles = useCallback((): HTMLCanvasElement[] => {
    const src = getPreviewCanvas?.() ?? null;
    if (!src || src.width <= 0 || src.height <= 0) {
      throw new Error('Chưa có ảnh xem trước — mở ảnh trước đã.');
    }
    const snap = document.createElement('canvas');
    snap.width = src.width;
    snap.height = src.height;
    const ctx = snap.getContext('2d');
    if (!ctx) throw new Error('Không thể tạo vùng vẽ để cắt ảnh.');
    ctx.drawImage(src, 0, 0);
    return sliceCanvas(snap);
  }, [getPreviewCanvas]);

  const refreshPreview = useCallback(() => {
    const reqId = ++reqRef.current;
    setMessage('');
    try {
      const cut = snapshotTiles();
      if (reqRef.current !== reqId) return;
      setTiles(
        cut.map((tile, i) => ({
          index: i + 1,
          url: tile.toDataURL('image/png'),
          w: tile.width,
          h: tile.height,
        })),
      );
      // Kích thước nguồn thật (tổng 2 ô đầu + ô cuối = đúng W/H).
      const src = getPreviewCanvas?.();
      if (src) setSourceSize({ w: src.width, h: src.height });
    } catch (err) {
      if (reqRef.current === reqId) {
        setTiles(null);
        setSourceSize(null);
        setMessage(err instanceof Error ? err.message : 'Không xem trước được lưới 9 ô.');
      }
    }
  }, [snapshotTiles, getPreviewCanvas]);

  useEffect(() => {
    refreshPreview();
  }, [refreshPreview]);

  /* VÒNG 41 (F8): xuất .zip từ bản render full-res (renderPhotoExport,
   * quality 'ultra' = độ phân giải gốc, kèm HD enhance + watermark theo
   * premium như xuất ảnh thường) — KHÔNG cắt từ canvas xem trước (cap
   * 1080px) như trước. Xem trước lưới vẫn dùng snapshotTiles() bên trên.
   * Format tile lấy theo kết quả thật (JPG + xoay nghiêng → tự đổi PNG). */
  const exportZip = async () => {
    const reqId = ++reqRef.current;
    setBusy(true);
    setMessage('');
    setExportNote('');
    setZipBytes(null);
    setExportSize(null);
    setProgress('Đang render ảnh full-res…');
    try {
      if (!renderExport) {
        throw new Error('Chưa nối được đường xuất full-res — mở lại ảnh rồi thử lại.');
      }
      const result = await renderExport(format, 'ultra');
      if (!result) {
        throw new Error('Không render được ảnh full-res để cắt 9 ô.');
      }
      setProgress('Đang cắt 9 ô full-res…');
      const out = await buildSlice9ZipFromExport(result, quality);
      if (reqRef.current !== reqId) return;
      setProgress('Đang nén .zip…');
      downloadBlob(out.zip, 'me-anh-cat-9-o.zip');
      setZipBytes(out.zip.size);
      setExportSize({ w: out.sourceWidth, h: out.sourceHeight, format: out.format });
      if (result.switchedFormat && result.warning) setExportNote(result.warning);
      setProgress('');
    } catch (err) {
      if (reqRef.current === reqId) {
        setProgress('');
        setMessage(err instanceof Error ? err.message : 'Không xuất được file .zip.');
      }
    } finally {
      if (reqRef.current === reqId) setBusy(false);
    }
  };

  return (
    <div>
      <GroupTitle>Cắt 9 ô</GroupTitle>
      <p className="mb-2 text-[11px] leading-snug text-text-dark/70">
        Cắt 9 ô để đăng mạng xã hội — ảnh hiện tại được cắt thành lưới 3×3,
        9 ô đánh số 1–9 theo thứ tự đăng (hàng trên → dưới, trái → phải).
      </p>

      {sourceSize && (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Xem trước: {sourceSize.w}×{sourceSize.h}px
          {tiles && tiles.length === 9 && (
            <>
              {' '}· Ô 1: {tiles[0]!.w}×{tiles[0]!.h}px · Ô 9:{' '}
              {tiles[8]!.w}×{tiles[8]!.h}px
            </>
          )}
        </p>
      )}

      {tiles && tiles.length === 9 ? (
        <div
          className="mb-2 grid grid-cols-3 gap-[2px] overflow-hidden rounded-lg bg-white"
          aria-label="Xem trước lưới 9 ô"
        >
          {tiles.map((tile) => (
            <div key={tile.index} className="relative aspect-square">
              <img
                src={tile.url}
                alt={`Ô ${tile.index}`}
                className="h-full w-full object-cover"
              />
              <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-[11px] font-bold text-white">
                {tile.index}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Chưa xem trước được lưới — mở ảnh rồi bấm “Cập nhật xem trước”.
        </p>
      )}

      <div className="mb-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
          onClick={refreshPreview}
          disabled={busy}
        >
          Cập nhật xem trước
        </button>
      </div>

      <GroupTitle>Định dạng file trong .zip</GroupTitle>
      <div className="mb-2 flex gap-2">
        {(['png', 'jpg'] as const).map((f) => (
          <button
            key={f}
            type="button"
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              format === f ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
            }`}
            onClick={() => setFormat(f)}
            disabled={busy}
          >
            {f.toUpperCase()}
          </button>
        ))}
      </div>
      {format === 'jpg' && (
        <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
          Chất lượng JPG: {Math.round(quality * 100)}%
          <input
            className="w-full accent-pink-500"
            type="range"
            min={50}
            max={100}
            step={1}
            value={Math.round(quality * 100)}
            aria-label="Chất lượng JPG"
            disabled={busy}
            onChange={(event) => setQuality(Number(event.target.value) / 100)}
          />
        </label>
      )}

      <button
        type="button"
        className="mb-2 mt-1 w-full rounded-full bg-pink-500 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
        onClick={exportZip}
        disabled={busy || !tiles}
      >
        {busy ? 'Đang xuất…' : 'Cắt & tải .zip (9 ảnh)'}
      </button>

      {progress && <p className="mb-2 text-[11px] text-text-dark/70">{progress}</p>}
      {zipBytes !== null && exportSize && (
        <p className="mb-2 text-[11px] text-text-dark/70">
          Đã tải file .zip — 9 ảnh {exportSize.format.toUpperCase()} ·{' '}
          {formatBytes(zipBytes)} · cắt từ ảnh gốc {exportSize.w}×{exportSize.h}px
          (ô 1: {Math.floor(exportSize.w / 3)}×{Math.floor(exportSize.h / 3)}px).
        </p>
      )}
      {exportNote && <p className="mb-2 text-[11px] text-text-dark/70">{exportNote}</p>}
      {message && <p className="mb-2 text-[11px] text-red-600">{message}</p>}
      <p className="mb-3 text-[11px] text-text-dark/60">
        File .zip cắt từ bản xuất full-res (độ phân giải gốc, đã áp chỉnh
        sửa); xem trước lưới bên trên chỉ là ảnh thu nhỏ. Ô cuối mỗi hàng/cột
        tự lấy phần dư nên phủ kín ảnh, không hở khe. File trong zip đặt tên
        1–9 theo đúng thứ tự đăng.
      </p>
    </div>
  );
}
