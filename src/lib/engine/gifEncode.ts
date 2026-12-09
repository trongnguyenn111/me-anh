/* GIF89a encoder tối thiểu, thuần TypeScript (không DOM, không dependency)
 * — VÒNG 40 (F3): GIF Maker.
 *
 * Vì sao KHÔNG dùng gif.js (MIT, 0.2.0) dù npm install chạy được: đã thử
 * cài trong /tmp ngày 08/12 — cài OK trong 2s. Nhưng gif.js cần canvas DOM
 * + Web Worker của trình duyệt nên KHÔNG chạy được trong harness Node/tsx,
 * tức không kiểm chứng được encoder thật bằng các check bắt buộc (header
 * GIF89a, image descriptor, loop extension, pixel round-trip, delay/size).
 * Encoder thuần này chạy được cả trong trình duyệt lẫn Node, không thêm
 * dependency nào, build không đổi. Bản nháp LZW/median-cut: Kado
 * (DeepSeek-V4.1-Flash qua FreeLLMAPI, runs/20261208-185812); đã rà soát
 * lại quy tắc tăng code size + kiểm chứng bằng decoder độc lập trong
 * verify-v40-f3.ts (kể cả ca từ điển vượt 512 mục + reset khi đầy 4096).
 *
 * Giới hạn thật (ghi rõ trong panel): chỉ tạo GIF từ ảnh trên máy — KHÔNG
 * phải GIF động/AR của Meitu; không hỗ trợ trong suốt (pixel alpha < 128
 * được hợp nhất lên nền trắng); mỗi khung dùng bảng màu cục bộ 256 màu
 * (median-cut) nên ảnh nhiều màu sẽ bị lượng tử hoá nhẹ.
 */

/** Cạnh dài tối đa khi xuất (panel cap 512px). */
export const GIF_MAX_EXPORT_SIDE = 512;
/** Số khung hình panel cho phép: 2–10. */
export const GIF_MIN_FRAMES = 2;
export const GIF_MAX_FRAMES = 10;
/** Delay mỗi khung (ms): 20–5000; GIF lưu theo đơn vị 10ms, tối thiểu 2 (= 20ms). */
export const GIF_MIN_DELAY_MS = 20;
export const GIF_MAX_DELAY_MS = 5000;
export const GIF_DEFAULT_DELAY_MS = 200;
export const GIF_DEFAULT_SIZE = 256;

export interface GifFrameInput {
  /** Pixel RGBA, độ dài = width * height * 4. */
  data: Uint8ClampedArray;
  width: number;
  height: number;
  /** Delay khung hình (ms); encoder clamp về 20–5000 rồi đổi sang đơn vị 10ms. */
  delayMs: number;
}

export interface GifEncodeOptions {
  /** true = lặp vô hạn (NETSCAPE2.0, loop count 0). Mặc định true. */
  loop?: boolean;
}

/** Tính kích thước xuất: thu cạnh dài về maxSide, không phóng to, giữ tỉ lệ. */
export function fitGifSize(
  width: number,
  height: number,
  maxSide: number = GIF_MAX_EXPORT_SIDE,
): { width: number; height: number } {
  const w = Math.max(1, Math.floor(width) || 1);
  const h = Math.max(1, Math.floor(height) || 1);
  const side = Math.max(1, Math.floor(maxSide) || 1);
  const scale = Math.min(1, side / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

class ByteWriter {
  private buf: number[] = [];
  byte(b: number): void {
    this.buf.push(b & 0xff);
  }
  bytes(arr: ArrayLike<number>): void {
    for (let i = 0; i < arr.length; i++) this.buf.push(arr[i]! & 0xff);
  }
  u16le(v: number): void {
    this.byte(v & 0xff);
    this.byte((v >> 8) & 0xff);
  }
  ascii(s: string): void {
    for (let i = 0; i < s.length; i++) this.byte(s.charCodeAt(i));
  }
  toUint8Array(): Uint8Array {
    return new Uint8Array(this.buf);
  }
}

// ---------- Lượng tử hoá median-cut ----------

type RGB = [number, number, number];

/** Lấy mẫu tối đa cho bước xây bảng màu (ảnh 512×512 vẫn xuất nhanh). */
const PALETTE_SAMPLE_MAX = 65536;

function quantizeMedianCut(
  data: Uint8ClampedArray,
  maxColors = 256,
): { palette: RGB[]; indices: Uint8Array } {
  const pixelCount = data.length / 4;
  // Pixel alpha < 128 hợp nhất lên trắng (GIF xuất không có trong suốt).
  const rgbAt = (i: number): RGB => {
    const a = data[i * 4 + 3]!;
    if (a < 128) return [255, 255, 255];
    return [data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!];
  };
  const stride = Math.max(1, Math.floor(pixelCount / PALETTE_SAMPLE_MAX));
  const sampled: RGB[] = [];
  for (let i = 0; i < pixelCount; i += stride) sampled.push(rgbAt(i));

  // Nếu số màu duy nhất (trong mẫu) <= maxColors: dùng trực tiếp, khớp chính xác.
  const uniq = new Map<number, RGB>();
  for (const p of sampled) {
    const key = (p[0] << 16) | (p[1] << 8) | p[2];
    if (!uniq.has(key)) uniq.set(key, p);
    if (uniq.size > maxColors) break;
  }

  let palette: RGB[];
  if (uniq.size <= maxColors) {
    palette = Array.from(uniq.values());
  } else {
    palette = medianCut(sampled, maxColors);
  }
  while (palette.length < 256) palette.push([0, 0, 0]);

  // Map pixel -> index gần nhất (cache theo màu 24-bit).
  const cache = new Map<number, number>();
  const indices = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const p = rgbAt(i);
    const key = (p[0] << 16) | (p[1] << 8) | p[2];
    let idx = cache.get(key);
    if (idx === undefined) {
      idx = nearest(palette, p);
      cache.set(key, idx);
    }
    indices[i] = idx;
  }
  return { palette, indices };
}

function medianCut(pixels: RGB[], maxColors: number): RGB[] {
  // Range của mỗi box chỉ tính 1 lần lúc tạo box (range của box không tách
  // không đổi) — tránh quét lại toàn bộ pixel mỗi vòng lặp (ảnh 256×256
  // nhiều màu: 11,6s → dưới 5s cho 3 khung, đo thật ở verify-v40-f3).
  interface Box {
    pixels: RGB[];
    range: number;
    channel: number;
  }
  const boxRange = (box: RGB[]): { range: number; channel: number } => {
    if (box.length < 2) return { range: -1, channel: 0 };
    let bestRange = -1;
    let bestChannel = 0;
    for (let c = 0; c < 3; c++) {
      let min = 255;
      let max = 0;
      for (const p of box) {
        if (p[c]! < min) min = p[c]!;
        if (p[c]! > max) max = p[c]!;
      }
      const range = max - min;
      if (range > bestRange) {
        bestRange = range;
        bestChannel = c;
      }
    }
    return { range: bestRange, channel: bestChannel };
  };
  const boxes: Box[] = [{ pixels, ...boxRange(pixels) }];
  while (boxes.length < maxColors) {
    // Chọn box có range lớn nhất.
    let bestBox = -1;
    let bestRange = -1;
    for (let b = 0; b < boxes.length; b++) {
      if (boxes[b]!.range > bestRange) {
        bestRange = boxes[b]!.range;
        bestBox = b;
      }
    }
    if (bestBox < 0 || bestRange <= 0) break;
    const box = boxes[bestBox]!;
    box.pixels.sort((a, b) => a[box.channel]! - b[box.channel]!);
    const mid = box.pixels.length >> 1;
    const lo = box.pixels.slice(0, mid);
    const hi = box.pixels.slice(mid);
    boxes.splice(bestBox, 1, { pixels: lo, ...boxRange(lo) }, { pixels: hi, ...boxRange(hi) });
  }
  return boxes.map((box) => {
    let r = 0;
    let g = 0;
    let bl = 0;
    for (const p of box.pixels) {
      r += p[0]!;
      g += p[1]!;
      bl += p[2]!;
    }
    const n = box.pixels.length || 1;
    return [Math.round(r / n), Math.round(g / n), Math.round(bl / n)] as RGB;
  });
}

function nearest(palette: RGB[], p: RGB): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const q = palette[i]!;
    const dr = p[0] - q[0];
    const dg = p[1] - q[1];
    const db = p[2] - q[2];
    const d = dr * dr + dg * dg + db * db;
    if (d < bestD) {
      bestD = d;
      best = i;
      if (d === 0) break;
    }
  }
  return best;
}

// ---------- LZW (biến thể GIF) ----------

function lzwEncode(indices: Uint8Array, minCodeSize = 8): Uint8Array {
  const clearCode = 1 << minCodeSize; // 256
  const eoiCode = clearCode + 1; // 257
  let codeSize = minCodeSize + 1; // 9
  let nextCode = eoiCode + 1; // 258

  const out: number[] = [];
  let cur = 0;
  let curBits = 0;

  const emit = (code: number) => {
    cur |= code << curBits;
    curBits += codeSize;
    while (curBits >= 8) {
      out.push(cur & 0xff);
      cur >>>= 8;
      curBits -= 8;
    }
  };

  // Dictionary: key = (prefix << 8) | byte (prefix < 4096, byte < 256).
  let dict = new Map<number, number>();

  emit(clearCode);

  if (indices.length > 0) {
    let prefix = indices[0]!;
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i]!;
      const key = (prefix << 8) | k;
      const found = dict.get(key);
      if (found !== undefined) {
        prefix = found;
      } else {
        emit(prefix);
        if (nextCode < 4096) {
          dict.set(key, nextCode++);
          // Tăng code size khi nextCode vượt ngưỡng biểu diễn (kiểm sau
          // khi gán, áp cho code emit tiếp theo — khớp phía decoder).
          if (nextCode > (1 << codeSize) && codeSize < 12) {
            codeSize++;
          }
        } else {
          // Dictionary đầy: phát clear, reset.
          emit(clearCode);
          dict = new Map<number, number>();
          codeSize = minCodeSize + 1;
          nextCode = eoiCode + 1;
        }
        prefix = k;
      }
    }
    emit(prefix);
  }

  emit(eoiCode);

  // Flush bit còn dư.
  if (curBits > 0) {
    out.push(cur & 0xff);
  }

  return new Uint8Array(out);
}

// ---------- Ghép file GIF ----------

function writeSubBlocks(w: ByteWriter, data: Uint8Array): void {
  let offset = 0;
  while (offset < data.length) {
    const n = Math.min(255, data.length - offset);
    w.byte(n);
    w.bytes(data.subarray(offset, offset + n));
    offset += n;
  }
  w.byte(0); // block terminator
}

/**
 * Mã hoá các khung RGBA thành file GIF89a.
 * @throws Error khi frames rỗng, khung rỗng, kích thước không hợp lệ
 * hoặc data không khớp width*height*4 — không bao giờ crash lặng.
 */
export function encodeGif(frames: GifFrameInput[], options: GifEncodeOptions = {}): Uint8Array {
  if (!frames || frames.length === 0) throw new Error('encodeGif: cần ít nhất một khung hình');
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i]!;
    if (!f || !f.data || f.data.length === 0) throw new Error(`encodeGif: khung ${i} rỗng`);
    if (f.width <= 0 || f.height <= 0) throw new Error(`encodeGif: khung ${i} kích thước không hợp lệ`);
    if (f.data.length !== f.width * f.height * 4) {
      throw new Error(`encodeGif: khung ${i} data không khớp width*height*4`);
    }
  }

  const loop = options.loop !== false;
  const w = new ByteWriter();

  // Header GIF89a.
  w.ascii('GIF89a');

  // Logical Screen Descriptor (cỡ khung đầu; không dùng Global Color Table).
  w.u16le(frames[0]!.width);
  w.u16le(frames[0]!.height);
  w.byte(0x00); // không GCT
  w.byte(0x00); // background color index
  w.byte(0x00); // aspect ratio

  // NETSCAPE2.0 — lặp vô hạn (loop count 0).
  if (loop) {
    w.byte(0x21); // extension introducer
    w.byte(0xff); // application extension
    w.byte(11);
    w.ascii('NETSCAPE2.0');
    w.byte(3);
    w.byte(1);
    w.u16le(0); // 0 = lặp vô hạn
    w.byte(0);
  }

  for (const frame of frames) {
    const { palette, indices } = quantizeMedianCut(frame.data, 256);

    // Graphic Control Extension: delay theo đơn vị 10ms, tối thiểu 2 (20ms).
    const delayMs = Number.isFinite(frame.delayMs) ? frame.delayMs : GIF_DEFAULT_DELAY_MS;
    const delay = Math.min(500, Math.max(2, Math.round(delayMs / 10)));
    w.byte(0x21);
    w.byte(0xf9);
    w.byte(4);
    w.byte(0x04); // disposal = 1 (giữ khung), không transparency
    w.u16le(delay);
    w.byte(0x00); // transparent color index
    w.byte(0x00); // block terminator

    // Image Descriptor.
    w.byte(0x2c);
    w.u16le(0);
    w.u16le(0);
    w.u16le(frame.width);
    w.u16le(frame.height);
    // packed: Local Color Table có mặt (bit 7 = 1), cỡ 7 (2^(7+1) = 256 màu).
    w.byte(0x80 | 0x07);

    // Local Color Table (256 × 3 byte).
    for (let i = 0; i < 256; i++) {
      const c = palette[i]!;
      w.byte(c[0]);
      w.byte(c[1]);
      w.byte(c[2]);
    }

    // Dữ liệu ảnh nén LZW.
    w.byte(8); // LZW minimum code size
    const compressed = lzwEncode(indices, 8);
    writeSubBlocks(w, compressed);
  }

  // Trailer.
  w.byte(0x3b);

  return w.toUint8Array();
}
