/* Panel Cắt ảnh dài — VÒNG 42 (F6).
 * Chia ảnh hiện tại thành N dải dọc (2–10) hoặc theo chế độ "mỗi dải cao
 * tối đa X px" (1080/1920) để đăng story/feed dài; xuất file .zip chứa
 * N ảnh đánh số 1–N từ trên xuống (xem src/lib/engine/longSlice.ts).
 * Xem trước lưới dọc từ canvas xem trước; file .zip cắt từ bản render xuất
 * full-res (renderPhotoExport, quality 'ultra') nên dải giữ độ phân giải
 * gốc thay vì bị cap 1080px. Cắt theo chiều dọc, không phải AI.
 * Không dùng EditState mới — số dải/chế độ/định dạng chỉ là state cục bộ.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle } from './shared';
import {
  buildLongSliceZipFromExport,
  computeLongSliceRects,
  countForMaxHeight,
  sliceCanvasLong,
  LONG_SLICE_MAX_HEIGHTS,
  type LongSliceFormat,
  type LongSliceMaxHeight,
} from '../../../lib/engine/longSlice';
import { downloadBlob } from '../../../lib/image';

interface StripPreview {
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

type Mode = 'count' | 'maxHeight';

export default function LongSlicePanel({ getPreviewCanvas, renderExport }: PanelProps) {
  const [mode, setMode] = useState<Mode>('count');
  const [count, setCount] = useState(3);
  const [maxHeight, setMaxHeight] = useState<LongSliceMaxHeight>(1080);
  const [format, setFormat] = useState<LongSliceFormat>('png');
  const [quality, setQuality] = useState(0.92);
  const [strips, setStrips] = useState<StripPreview[] | null>(null);
  const [sourceSize, setSourceSize] = useState<{ w: number; h: number } | null>(null);
  /** Kích thước full-res thật của lần xuất .zip gần nhất (null = chưa xuất). */
  const [exportSize, setExportSize] = useState<{ w: number; h: number; format: LongSliceFormat; count: number } | null>(null);
  const [exportNote, setExportNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [message, setMessage] = useState('');
  const [zipBytes, setZipBytes] = useState<number | null>(null);
  const reqRef = useRef(0);

  /** Số dải hiệu lực theo chế độ đang chọn + chiều cao ảnh xem trước. */
  const effectiveCount = useCallback((): number => {
    if (mode === 'maxHeight') {
      const src = getPreviewCanvas?.();
      if (!src || src.height <= 0) return 1;
      return countForMaxHeight(src.height, maxHeight);
    }
    return count;
  }, [mode, count, maxHeight, getPreviewCanvas]);

  /** Chụp nhanh canvas xem trước rồi cắt đồng bộ — canvas nguồn có bị
   * vẽ lại sau đó cũng không làm lệch các dải. */
  const snapshotStrips = useCallback((): HTMLCanvasElement[] => {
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
    return sliceCanvasLong(snap, effectiveCount());
  }, [getPreviewCanvas, effectiveCount]);

  const refreshPreview = useCallback(() => {
    const reqId = ++reqRef.current;
    setMessage('');
    try {
      const cut = snapshotStrips();
      if (reqRef.current !== reqId) return;
      setStrips(
        cut.map((tile, i) => ({
          index: i + 1,
          url: tile.toDataURL('image/png'),
          w: tile.width,
          h: tile.height,
        })),
      );
      const src = getPreviewCanvas?.();
      if (src) setSourceSize({ w: src.width, h: src.height });
    } catch (err) {
      if (reqRef.current === reqId) {
        setStrips(null);
        setSourceSize(null);
        setMessage(err instanceof Error ? err.message : 'Không xem trước được các dải dọc.');
      }
    }
  }, [snapshotStrips, getPreviewCanvas]);

  useEffect(() => {
    refreshPreview();
  }, [refreshPreview]);

  /* Xuất .zip từ bản render full-res (renderPhotoExport, quality 'ultra'
   * = độ phân giải gốc, kèm HD enhance + watermark theo premium như xuất
   * ảnh thường) — KHÔNG cắt từ canvas xem trước (cap 1080px). Xem trước
   * lưới dọc vẫn dùng snapshotStrips() bên trên. Format dải lấy theo kết
   * quả thật (JPG + xoay nghiêng → tự đổi PNG). */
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
        throw new Error('Không render được ảnh full-res để cắt ảnh dài.');
      }
      // Số dải theo chiều cao THẬT (full-res), không theo canvas xem trước.
      const n = mode === 'maxHeight' ? countForMaxHeight(result.height, maxHeight) : count;
      setProgress(`Đang cắt ${n} dải dọc full-res…`);
      const out = await buildLongSliceZipFromExport(result, n, quality);
      if (reqRef.current !== reqId) return;
      setProgress('Đang nén .zip…');
      downloadBlob(out.zip, 'me-anh-cat-anh-dai.zip');
      setZipBytes(out.zip.size);
      setExportSize({ w: out.sourceWidth, h: out.sourceHeight, format: out.format, count: out.count });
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

  const n = strips?.length ?? effectiveCount();
  const rects = sourceSize ? computeLongSliceRects(sourceSize.w, sourceSize.h, Math.max(1, n)) : [];

  return (
    <div>
      <GroupTitle>Cắt ảnh dài</GroupTitle>
      <p className="mb-2 text-[11px] leading-snug text-text-dark/70">
        Cắt ảnh dài thành các dải dọc để đăng story/feed dài — ảnh hiện tại
        được chia từ trên xuống dưới, mỗi dải giữ nguyên chiều rộng. Cắt theo
        chiều dọc, không phải AI.
      </p>

      {sourceSize && (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Xem trước: {sourceSize.w}×{sourceSize.h}px · {n} dải
          {strips && strips.length > 0 && (
            <>
              {' '}· Dải 1: {strips[0]!.w}×{strips[0]!.h}px · Dải {n}:{' '}
              {strips[n - 1]!.w}×{strips[n - 1]!.h}px
            </>
          )}
        </p>
      )}

      {strips && strips.length > 0 ? (
        <div
          className="mb-2 flex flex-col gap-[2px] overflow-hidden rounded-lg bg-white"
          aria-label="Xem trước các dải dọc"
        >
          {strips.map((strip) => (
            <div key={strip.index} className="relative" style={{ aspectRatio: `${strip.w} / ${strip.h}` }}>
              <img
                src={strip.url}
                alt={`Dải ${strip.index}`}
                className="h-full w-full object-cover"
              />
              <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-[11px] font-bold text-white">
                {strip.index}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Chưa xem trước được các dải — mở ảnh rồi bấm “Cập nhật xem trước”.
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

      <GroupTitle>Chia thành</GroupTitle>
      <div className="mb-2 flex gap-2">
        {([
          { key: 'count', label: 'Số dải' },
          { key: 'maxHeight', label: 'Cao tối đa mỗi dải' },
        ] as const).map((m) => (
          <button
            key={m.key}
            type="button"
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              mode === m.key ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
            }`}
            onClick={() => setMode(m.key)}
            disabled={busy}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'count' ? (
        <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
          Số dải dọc: {count}
          <input
            className="w-full accent-pink-500"
            type="range"
            min={2}
            max={10}
            step={1}
            value={count}
            aria-label="Số dải dọc"
            disabled={busy}
            onChange={(event) => setCount(Number(event.target.value))}
          />
        </label>
      ) : (
        <div className="mb-2 flex gap-2">
          {LONG_SLICE_MAX_HEIGHTS.map((h) => (
            <button
              key={h}
              type="button"
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                maxHeight === h ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
              onClick={() => setMaxHeight(h)}
              disabled={busy}
            >
              {h}px
            </button>
          ))}
          {sourceSize && (
            <span className="self-center text-[11px] text-text-dark/60">
              → {countForMaxHeight(sourceSize.h, maxHeight)} dải · mỗi dải ≤ {maxHeight}px
              (dải cuối lấy phần dư)
            </span>
          )}
        </div>
      )}

      {rects.length > 0 && (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Kích thước từng dải:{' '}
          {rects.map((r) => `${r.index}: ${r.w}×${r.h}px`).join(' · ')}
        </p>
      )}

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
        disabled={busy || !strips}
      >
        {busy ? 'Đang xuất…' : `Cắt & tải .zip (${n} ảnh)`}
      </button>

      {progress && <p className="mb-2 text-[11px] text-text-dark/70">{progress}</p>}
      {zipBytes !== null && exportSize && (
        <p className="mb-2 text-[11px] text-text-dark/70">
          Đã tải file .zip — {exportSize.count} ảnh {exportSize.format.toUpperCase()} ·{' '}
          {formatBytes(zipBytes)} · cắt từ ảnh gốc {exportSize.w}×{exportSize.h}px.
        </p>
      )}
      {exportNote && <p className="mb-2 text-[11px] text-text-dark/70">{exportNote}</p>}
      {message && <p className="mb-2 text-[11px] text-red-600">{message}</p>}
      <p className="mb-3 text-[11px] text-text-dark/60">
        File .zip cắt từ bản xuất full-res (độ phân giải gốc, đã áp chỉnh
        sửa); xem trước lưới dọc bên trên chỉ là ảnh thu nhỏ. Dải cuối tự lấy
        phần dư nên phủ kín ảnh, không hở khe. File trong zip đặt tên 1–N
        theo đúng thứ tự đăng từ trên xuống.
      </p>
    </div>
  );
}
