/* Cắt ảnh dài — VÒNG 42 (F6).
 * Chia ảnh thành N dải dọc (dải ngang đầy đủ chiều rộng, xếp chồng theo
 * chiều cao) để đăng story/feed dài. Nguồn đã xác minh: Meitu có
 * "Image Slicing — cắt ảnh dài / 9 ô" (MEITU-COMPARISON-39.md dòng 95,
 * nguồn W thứ cấp, bản PC). Mê Ảnh đã có cắt 9 ô (slice9.ts) nhưng chưa
 * có cắt ảnh dài thành dải dọc — đây là tool mới, KHÔNG phải AI.
 *
 * Toàn bộ logic cắt là hàm thuần trên ImageData nên kiểm chứng được bằng
 * Node mà không cần DOM; chỉ sliceCanvas/buildLongSliceZip chạm Canvas/JSZip.
 *
 * Quy tắc phủ kín: các dải đầu lấy floor(H/N), dải CUỐI lấy phần dư
 * (lastH = H - (N-1)*floor(H/N)) nên tổng các dải luôn đúng bằng H —
 * không hở khe kể cả khi H không chia hết cho N. N=1 = nguyên ảnh.
 * Chế độ maxHeight: số dải = ceil(H / maxHeight), dải cuối lấy phần dư.
 */
import JSZip from 'jszip';
import { canvasToBlob } from '../image';
import type { ExportResult } from './export';
import { blobToCanvas } from './slice9';

export const LONG_SLICE_MIN_COUNT = 2;
export const LONG_SLICE_MAX_COUNT = 10;
export const LONG_SLICE_MAX_HEIGHTS = [1080, 1920] as const;
export type LongSliceMaxHeight = (typeof LONG_SLICE_MAX_HEIGHTS)[number];

export interface LongSliceRect {
  /** Số thứ tự 1–N (dải trên → dưới, khớp số hiển thị trên xem trước). */
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LongSliceTile {
  index: number;
  rect: LongSliceRect;
  /** Pixel RGBA của riêng dải này (w*h*4). */
  data: Uint8ClampedArray;
}

export type LongSliceFormat = 'png' | 'jpg';

/** Tên file trong zip: 1.png … N.png (hoặc .jpg). */
export function longSliceFileName(index: number, format: LongSliceFormat): string {
  return `${index}.${format}`;
}

/** Kiểm tra kích thước nguồn + số dải trước khi cắt (không throw). */
export function validateLongSliceSize(
  width: number,
  height: number,
  count: number,
): { ok: boolean; error?: string } {
  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    return { ok: false, error: 'Kích thước ảnh không hợp lệ.' };
  }
  if (width < 1 || height < 1) {
    return { ok: false, error: 'Ảnh quá nhỏ để cắt dải dọc.' };
  }
  if (!Number.isInteger(count) || count < 1) {
    return { ok: false, error: 'Số dải phải là số nguyên ≥ 1.' };
  }
  if (count > height) {
    return { ok: false, error: `Số dải (${count}) vượt chiều cao ảnh (${height}px) — dải sẽ cao 0px.` };
  }
  return { ok: true };
}

/** Tính N hình chữ nhật dải dọc. Throw Error nếu kích thước/số dải
 * không cắt được. Dải cuối lấy phần dư → tổng chiều cao luôn = H. */
export function computeLongSliceRects(
  width: number,
  height: number,
  count: number,
): LongSliceRect[] {
  const v = validateLongSliceSize(width, height, count);
  if (!v.ok) throw new Error(v.error);
  if (count === 1) {
    return [{ index: 1, x: 0, y: 0, w: width, h: height }];
  }
  const baseH = Math.floor(height / count);
  const lastH = height - (count - 1) * baseH;
  const rects: LongSliceRect[] = [];
  for (let i = 0; i < count; i += 1) {
    rects.push({
      index: i + 1,
      x: 0,
      y: i * baseH,
      w: width,
      h: i === count - 1 ? lastH : baseH,
    });
  }
  return rects;
}

/** Số dải theo chế độ "mỗi dải cao tối đa maxHeight px".
 * H=3240, max=1080 → 3 dải; H=3240, max=1920 → 2 dải (greedy: 1920+1320).
 * maxHeight ≥ H → 1 dải (nguyên ảnh). */
export function countForMaxHeight(height: number, maxHeight: number): number {
  if (!Number.isFinite(height) || height < 1) {
    throw new Error('Chiều cao ảnh không hợp lệ.');
  }
  if (!Number.isFinite(maxHeight) || maxHeight < 1) {
    throw new Error('Chiều cao tối đa mỗi dải phải ≥ 1px.');
  }
  return Math.max(1, Math.ceil(height / maxHeight));
}

/** Tính các dải theo chế độ maxHeight — GREEDY, không chia đều.
 * N-1 dải đầu cao đúng maxHeight, dải cuối lấy phần dư H-(N-1)*maxHeight
 * (1..maxHeight). Lý do đo được (brute-force H=1..50000, M∈{1080,1920}:
 * 16.920 trường hợp chia đều cho dải cuối VƯỢT maxHeight, vd H=3239,
 * M=1080 → N=3, dải cuối 1081 > 1080): chia đều chỉ đảm bảo trung bình
 * ≤ maxHeight, không đảm bảo từng dải ≤ maxHeight. Greedy giữ đúng cam
 * kết "mỗi dải cao tối đa X px" trong mọi trường hợp; đánh đổi là dải
 * cuối có thể mỏng (vd H=3841, M=1920 → 1920,1920,1). */
export function computeLongSliceRectsByMaxHeight(
  width: number,
  height: number,
  maxHeight: number,
): LongSliceRect[] {
  if (!Number.isFinite(maxHeight) || maxHeight < 1) {
    throw new Error('Chiều cao tối đa mỗi dải phải ≥ 1px.');
  }
  const count = countForMaxHeight(height, maxHeight);
  const v = validateLongSliceSize(width, height, count);
  if (!v.ok) throw new Error(v.error);
  const rects: LongSliceRect[] = [];
  for (let i = 0; i < count; i += 1) {
    const h = i === count - 1 ? height - i * maxHeight : maxHeight;
    rects.push({ index: i + 1, x: 0, y: i * maxHeight, w: width, h });
  }
  return rects;
}

/** Cắt pixel RGBA thành N dải dọc (hàm thuần, không DOM). */
export function sliceImageDataLong(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  count: number,
): LongSliceTile[] {
  if (!(data instanceof Uint8ClampedArray) || data.length !== width * height * 4) {
    throw new Error('Dữ liệu ảnh không khớp kích thước.');
  }
  const rects = computeLongSliceRects(width, height, count);
  return rects.map((rect) => {
    const out = new Uint8ClampedArray(rect.w * rect.h * 4);
    for (let y = 0; y < rect.h; y += 1) {
      const srcStart = ((rect.y + y) * width + rect.x) * 4;
      const dstStart = y * rect.w * 4;
      out.set(data.subarray(srcStart, srcStart + rect.w * 4), dstStart);
    }
    return { index: rect.index, rect, data: out };
  });
}

/** Cắt một canvas thành N canvas dải dọc (DOM). Snapshot đồng bộ: vẽ
 * xong mới trả về nên canvas nguồn có bị vẽ lại sau đó cũng không ảnh hưởng. */
export function sliceCanvasLong(
  source: HTMLCanvasElement,
  count: number,
): HTMLCanvasElement[] {
  const rects = computeLongSliceRects(source.width, source.height, count);
  return rects.map((rect) => {
    const tile = document.createElement('canvas');
    tile.width = rect.w;
    tile.height = rect.h;
    const ctx = tile.getContext('2d');
    if (!ctx) throw new Error('Không thể tạo vùng vẽ để cắt ảnh.');
    ctx.drawImage(source, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
    return tile;
  });
}

export interface LongSliceZipTile {
  name: string;
  blob: Blob | Uint8Array;
}

/** Gom đúng N tile thành file .zip. Throw nếu thiếu/thừa/trùng tên hoặc
 * tile rỗng. Tái dùng pattern của buildSlice9Zip nhưng không ép đúng 9. */
export async function buildLongSliceZip(tiles: LongSliceZipTile[]): Promise<Blob> {
  if (tiles.length < 1) {
    throw new Error('Cắt ảnh dài cần ít nhất 1 dải.');
  }
  const names = new Set<string>();
  for (const tile of tiles) {
    if (!tile.name || names.has(tile.name)) {
      throw new Error(`Tên file trong zip không hợp lệ hoặc trùng: ${tile.name || '(rỗng)'}.`);
    }
    names.add(tile.name);
    if (tile.blob instanceof Blob ? tile.blob.size === 0 : tile.blob.length === 0) {
      throw new Error(`Dải ${tile.name} rỗng — không xuất được zip.`);
    }
  }
  const archive = new JSZip();
  for (const tile of tiles) {
    archive.file(tile.name, tile.blob);
  }
  return archive.generateAsync({ type: 'blob' });
}

/* ── Xuất full-res (pattern V41 F8 của slice9) ──
 * Xuất .zip cắt từ blob của renderPhotoExport (quality 'hd'/'ultra' = độ
 * phân giải gốc, kèm HD enhance + watermark theo premium như xuất ảnh
 * thường), KHÔNG cắt từ canvas xem trước (cap PREVIEW_MAX = 1080px).
 * Tái dùng blobToCanvas của slice9.ts (decode blob → canvas đúng kích
 * thước blob) thay vì copy lại hàm đó.
 */

export interface LongSliceFullResResult {
  zip: Blob;
  sourceWidth: number;
  sourceHeight: number;
  /** Định dạng thật của dải (theo ExportResult.format). */
  format: LongSliceFormat;
  count: number;
  tileSizes: { index: number; w: number; h: number }[];
}

/** Cắt N dải dọc full-res từ kết quả renderPhotoExport rồi nén thành .zip.
 * @param result ExportResult của renderPhotoExport (quality 'hd'/'ultra').
 * @param count số dải (1..10; 1 = nguyên ảnh).
 * @param tileQuality chất lượng JPG của từng dải (0..1); PNG bỏ qua. */
export async function buildLongSliceZipFromExport(
  result: ExportResult,
  count: number,
  tileQuality: number,
): Promise<LongSliceFullResResult> {
  if (!result || !result.blob || result.blob.size === 0) {
    throw new Error('Không render được ảnh full-res để cắt ảnh dài.');
  }
  if (result.format !== 'png' && result.format !== 'jpg') {
    throw new Error(`Cắt ảnh dài chưa hỗ trợ định dạng ${result.format}.`);
  }
  const format: LongSliceFormat = result.format;
  const full = await blobToCanvas(result.blob);
  const v = validateLongSliceSize(full.width, full.height, count);
  if (!v.ok) throw new Error(v.error);
  const tiles = sliceCanvasLong(full, count);
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const blobs: LongSliceZipTile[] = [];
  for (let i = 0; i < tiles.length; i += 1) {
    const blob = await canvasToBlob(tiles[i]!, mime, tileQuality);
    blobs.push({ name: longSliceFileName(i + 1, format), blob });
  }
  const zip = await buildLongSliceZip(blobs);
  return {
    zip,
    sourceWidth: full.width,
    sourceHeight: full.height,
    format,
    count: tiles.length,
    tileSizes: tiles.map((t, i) => ({ index: i + 1, w: t.width, h: t.height })),
  };
}
