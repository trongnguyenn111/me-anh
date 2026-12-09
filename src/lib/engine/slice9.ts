/* Cắt 9 ô — VÒNG 40 (F4).
 * Cắt ảnh hiện tại thành lưới 3×3 (9 ô bằng nhau, đánh số 1–9 theo thứ tự
 * đọc: hàng trên → dưới, trái → phải) để đăng mạng xã hội.
 * Toàn bộ logic cắt là hàm thuần trên ImageData nên kiểm chứng được bằng
 * Node mà không cần DOM; chỉ sliceCanvas/buildSlice9Zip chạm Canvas/JSZip.
 *
 * Quy tắc phủ kín: ô cuối mỗi hàng/cột lấy phần dư
 * (lastW = W - 2*floor(W/3)) nên tổng các ô luôn đúng bằng W/H — không hở khe
 * kể cả khi W/H không chia hết cho 3. Ảnh nhỏ hơn 3×3 thì báo lỗi rõ ràng
 * thay vì tạo tile 0px.
 */
import JSZip from 'jszip';
import { canvasToBlob } from '../image';
import type { ExportResult } from './export';

export const SLICE9_COLS = 3;
export const SLICE9_ROWS = 3;
export const SLICE9_COUNT = 9;
export const SLICE9_MIN_SIDE = 3;

export interface Slice9Rect {
  /** Số thứ tự 1–9 (hàng-trước, cột-sau — khớp số hiển thị trên xem trước). */
  index: number;
  col: number;
  row: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Slice9Tile {
  index: number;
  rect: Slice9Rect;
  /** Pixel RGBA của riêng ô này (w*h*4). */
  data: Uint8ClampedArray;
}

export type Slice9Format = 'png' | 'jpg';

/** Tên file trong zip: 1.png … 9.png (hoặc .jpg). */
export function slice9FileName(index: number, format: Slice9Format): string {
  return `${index}.${format}`;
}

/** Kiểm tra kích thước nguồn trước khi cắt (không throw). */
export function validateSlice9Size(
  width: number,
  height: number,
): { ok: boolean; error?: string } {
  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    return { ok: false, error: 'Kích thước ảnh không hợp lệ.' };
  }
  if (width < SLICE9_MIN_SIDE || height < SLICE9_MIN_SIDE) {
    return {
      ok: false,
      error: `Ảnh quá nhỏ để cắt 9 ô — cần ít nhất ${SLICE9_MIN_SIDE}×${SLICE9_MIN_SIDE}px.`,
    };
  }
  return { ok: true };
}

/** Tính 9 hình chữ nhật cắt. Throw Error nếu kích thước không cắt được. */
export function computeSlice9Rects(width: number, height: number): Slice9Rect[] {
  const v = validateSlice9Size(width, height);
  if (!v.ok) throw new Error(v.error);
  // Ô đầu/giữa lấy floor, ô cuối lấy phần dư → tổng luôn = W (H) đúng.
  const baseW = Math.floor(width / SLICE9_COLS);
  const lastW = width - 2 * baseW;
  const baseH = Math.floor(height / SLICE9_ROWS);
  const lastH = height - 2 * baseH;
  const xs = [0, baseW, 2 * baseW];
  const ws = [baseW, baseW, lastW];
  const ys = [0, baseH, 2 * baseH];
  const hs = [baseH, baseH, lastH];
  const rects: Slice9Rect[] = [];
  for (let row = 0; row < SLICE9_ROWS; row += 1) {
    for (let col = 0; col < SLICE9_COLS; col += 1) {
      rects.push({
        index: row * SLICE9_COLS + col + 1,
        col,
        row,
        x: xs[col]!,
        y: ys[row]!,
        w: ws[col]!,
        h: hs[row]!,
      });
    }
  }
  return rects;
}

/** Cắt pixel RGBA thành 9 ô (hàm thuần, không DOM). */
export function sliceImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): Slice9Tile[] {
  if (!(data instanceof Uint8ClampedArray) || data.length !== width * height * 4) {
    throw new Error('Dữ liệu ảnh không khớp kích thước.');
  }
  const rects = computeSlice9Rects(width, height);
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

/** Cắt một canvas thành 9 canvas con (DOM). Snapshot đồng bộ: vẽ xong mới
 * trả về nên canvas nguồn có bị vẽ lại sau đó cũng không ảnh hưởng. */
export function sliceCanvas(source: HTMLCanvasElement): HTMLCanvasElement[] {
  const rects = computeSlice9Rects(source.width, source.height);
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

export interface Slice9ZipTile {
  name: string;
  blob: Blob | Uint8Array;
}

/** Gom đúng 9 tile thành file .zip. Throw nếu thiếu/thừa/trùng tên. */
export async function buildSlice9Zip(tiles: Slice9ZipTile[]): Promise<Blob> {
  if (tiles.length !== SLICE9_COUNT) {
    throw new Error(`Cắt 9 ô cần đúng ${SLICE9_COUNT} ảnh, nhận được ${tiles.length}.`);
  }
  const names = new Set<string>();
  for (const tile of tiles) {
    if (!tile.name || names.has(tile.name)) {
      throw new Error(`Tên file trong zip không hợp lệ hoặc trùng: ${tile.name || '(rỗng)'}.`);
    }
    names.add(tile.name);
    if (tile.blob instanceof Blob ? tile.blob.size === 0 : tile.blob.length === 0) {
      throw new Error(`Ô ${tile.name} rỗng — không xuất được zip.`);
    }
  }
  const archive = new JSZip();
  for (const tile of tiles) {
    archive.file(tile.name, tile.blob);
  }
  return archive.generateAsync({ type: 'blob' });
}

/* ── VÒNG 41 (F8): tile full-res ──
 * Nợ F4: exportZip cắt từ canvas xem trước (Editor cap PREVIEW_MAX = 1080px)
 * nên tile tối đa ~360px dù ảnh gốc lớn hơn nhiều. Từ vòng này, phần XUẤT
 * cắt từ blob của renderPhotoExport (quality 'hd'/'ultra' = độ phân giải
 * gốc, kèm HD enhance + watermark theo premium như xuất ảnh thường), còn
 * xem trước lưới 3×3 vẫn dùng canvas xem trước (panel giữ snapshotTiles
 * cho preview, chỉ exportZip đổi đường full-res).
 *
 * Luồng: ExportResult (blob full-res) → blobToCanvas → sliceCanvas (cắt
 * 9 ô, ô cuối lấy phần dư như cũ) → canvasToBlob từng tile → buildSlice9Zip.
 * Tên file tile lấy theo result.format (định dạng THẬT): JPG + straighten ≠ 0
 * thì renderPhotoExport tự đổi sang PNG, tile phải là .png chứ không phải
 * .jpg theo format người dùng chọn ban đầu.
 */

export interface Slice9FullResResult {
  zip: Blob;
  sourceWidth: number;
  sourceHeight: number;
  /** Định dạng thật của tile (theo ExportResult.format). */
  format: Slice9Format;
  tileSizes: { index: number; w: number; h: number }[];
}

/** Decode blob ảnh (PNG/JPG/WebP) thành canvas ở đúng kích thước blob.
 * Ưu tiên createImageBitmap; Safari cũ không có thì fallback Image +
 * objectURL (cách loadImageFromFile vẫn dùng). Throw lỗi gọn khi decode
 * thất bại thay vì trả canvas rỗng. */
export async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  if (!blob || blob.size === 0) {
    throw new Error('Ảnh full-res rỗng — không cắt được 9 ô.');
  }
  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(blob);
    } catch {
      bitmap = null; // decode bằng bitmap lỗi → thử đường Image bên dưới.
    }
    if (bitmap) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Không thể tạo vùng vẽ để cắt ảnh.');
        ctx.drawImage(bitmap, 0, 0);
        return canvas;
      } finally {
        bitmap.close();
      }
    }
  }
  return new Promise<HTMLCanvasElement>((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Không thể tạo vùng vẽ để cắt ảnh.'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      resolve(canvas);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không giải mã được ảnh full-res để cắt 9 ô.'));
    };
    img.src = url;
  });
}

/** Cắt 9 ô full-res từ kết quả renderPhotoExport rồi nén thành .zip.
 * @param result ExportResult của renderPhotoExport (quality 'hd'/'ultra').
 * @param tileQuality chất lượng JPG của từng tile (0..1, theo slider của
 *   panel); PNG bỏ qua (không mất dữ liệu). Throw lỗi gọn khi blob rỗng,
 *   format ngoài png/jpg, hoặc ảnh quá nhỏ để cắt. */
export async function buildSlice9ZipFromExport(
  result: ExportResult,
  tileQuality: number,
): Promise<Slice9FullResResult> {
  if (!result || !result.blob || result.blob.size === 0) {
    throw new Error('Không render được ảnh full-res để cắt 9 ô.');
  }
  // slice9 chỉ xuất png/jpg (panel chỉ cho chọn 2 định dạng này); webp
  // không vào được đây qua panel — báo rõ thay vì đặt tên file sai.
  if (result.format !== 'png' && result.format !== 'jpg') {
    throw new Error(`Cắt 9 ô chưa hỗ trợ định dạng ${result.format}.`);
  }
  const format: Slice9Format = result.format;
  const full = await blobToCanvas(result.blob);
  const v = validateSlice9Size(full.width, full.height);
  if (!v.ok) throw new Error(v.error);
  // Dùng kích thước canvas đã decode làm chuẩn (phải khớp result.width/
  // height khi render đúng; lệch thì tin canvas vì đó mới là pixel thật).
  const tiles = sliceCanvas(full);
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const blobs: Slice9ZipTile[] = [];
  for (let i = 0; i < tiles.length; i += 1) {
    const blob = await canvasToBlob(tiles[i]!, mime, tileQuality);
    blobs.push({ name: slice9FileName(i + 1, format), blob });
  }
  const zip = await buildSlice9Zip(blobs);
  return {
    zip,
    sourceWidth: full.width,
    sourceHeight: full.height,
    format,
    tileSizes: tiles.map((t, i) => ({ index: i + 1, w: t.width, h: t.height })),
  };
}
