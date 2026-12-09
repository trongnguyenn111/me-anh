/* AI Live / Ảnh động — VÒNG 40 (F2).
 * Từ 1 ảnh tĩnh tạo ảnh động ngắn bằng Ken Burns (zoom/pan chậm) +
 * parallax nhẹ dùng mask người (selfie_multiclass đã có trong app).
 *
 * GIỚI HẠN PHẢI NÓI RÕ VỚI NGƯỜI DÙNG (ghi trong UI panel Ảnh động):
 * đây là bản gần đúng chạy trên máy — KHÔNG phải AI sinh chuyển động thật
 * của Meitu (Meitu dùng model sinh chuyển động, cần server). Chủ thể
 * không cử động, không chớp mắt, không cười; chỉ có khung hình zoom/pan
 * và chủ thể trượt chậm hơn nền (parallax).
 *
 * Thiết kế:
 * - Hàm thuần (kenBurnsRect / renderFramePixels / buildAiLiveFrames /
 *   encodeGif / sanitizeAiLive) chạy được trên Node để harness kiểm chứng
 *   pixel thật, không cần DOM.
 * - Đường canvas (drawAiLiveFrame) dùng cho xem trước + xuất video trong
 *   trình duyệt; đường pixel dùng cho xuất GIF fallback.
 * - Xuất video: canvas.captureStream() + MediaRecorder (webm/mp4 tuỳ
 *   trình duyệt). Không có MediaRecorder → fallback xuất GIF.
 *
 * Bản nháp: crew --model kado, run 20261208-185803 (writer). Đã sửa 3 chỗ
 * so với bản nháp: (1) kích thước frame ra = kích thước ảnh nguồn (bản
 * nháp lấy theo rect → mỗi frame một cỡ, không làm video được); (2) zoom
 * nền của pan cũng tỉ lệ theo strength (bản nháp zoom 1.12 cố định →
 * strength 0 vẫn zoom, không phải ảnh tĩnh); (3) mask tra theo vị trí
 * nguồn của rect chủ thể (fg) thay vì rect nền, và thêm feather ở biên
 * mask; (4) LZW: bản nháp tăng code size khi nextCode > 2^codeSize —
 * GIỮ NGUYÊN, đừng đổi sang >= (bản đầu của worker đã đổi nhầm sang >=
 * rồi sửa lại sau khi PIL báo "broken data stream": code lớn nhất có thể
 * ghi là nextCode-1 nên chỉ cần thêm bit khi nextCode vượt 2^codeSize;
 * decoder thì tăng sớm hơn 1 mục vì nó luôn chậm encoder 1 entry).
 */
import type { AiLiveDirection, AiLiveState } from './types';
import type { SelectionMask } from './smartSelection';

/** Mặc định: zoom vào, độ mạnh 0.7, 3 giây, 24fps, parallax 0.5. */
export const AI_LIVE_DEFAULT: AiLiveState = {
  direction: 'in',
  strength: 0.7,
  durationSec: 3,
  fps: 24,
  parallax: 0.5,
};

/** Cạnh dài tối đa khi xuất video (đủ mượt trên máy yếu, vd iPhone 11). */
export const AI_LIVE_MAX_EXPORT_EDGE = 720;
/** Cạnh dài tối đa khi xuất GIF fallback (GIF không nén liên-frame). */
export const AI_LIVE_MAX_GIF_EDGE = 320;
/** Số frame tối đa an toàn cho đường pixel/GIF. */
export const AI_LIVE_MAX_FRAMES = 360;

export const AI_LIVE_DIRECTIONS: AiLiveDirection[] = ['in', 'out', 'left', 'right'];
export const AI_LIVE_FPS_OPTIONS = [12, 24, 30] as const;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;

/** Khử mọi input lạ về settings hợp lệ, không throw. */
export function sanitizeAiLive(raw: unknown): AiLiveState {
  const d = AI_LIVE_DEFAULT;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ...d };
  const o = raw as Record<string, unknown>;
  const num = (v: unknown, fb: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : fb;
  const direction: AiLiveDirection =
    o.direction === 'in' || o.direction === 'out' || o.direction === 'left' || o.direction === 'right'
      ? o.direction
      : d.direction;
  return {
    direction,
    strength: clamp01(num(o.strength, d.strength)),
    durationSec: clamp(num(o.durationSec, d.durationSec), 1, 6),
    fps: o.fps === 12 || o.fps === 24 || o.fps === 30 ? o.fps : d.fps,
    parallax: clamp01(num(o.parallax, d.parallax)),
  };
}

/** Số frame của clip = duration × fps (làm tròn, tối thiểu 1). */
export function aiLiveFrameCount(settings: AiLiveState): number {
  const s = sanitizeAiLive(settings);
  return Math.max(1, Math.round(s.durationSec * s.fps));
}

/** smoothstep 3t² − 2t³ — chuyển động chậm ở 2 đầu, nhanh ở giữa. */
export function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export interface KenBurnsRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MAX_ZOOM = 1.3; // zoom tối đa +30% khi strength = 1
const PAN_BASE_ZOOM = 1.12; // zoom nền cho pan ngang khi strength = 1

/**
 * Crop rect (pixel nguồn) tại tiến độ `progress` 0..1.
 * - 'in': zoom 1 → 1+0.3·strength, tâm giữa. 'out': ngược lại.
 * - 'left'/'right': zoom nền 1 → 1+0.12·strength, tâm trượt ngang
 *   ('left' = khung hình trượt sang trái, nhìn từ phải sang trái).
 * strength 0 → rect = toàn bộ ảnh với mọi hướng (ảnh tĩnh).
 * Rect luôn nằm trong biên ảnh. Input lạ → rect toàn ảnh, không throw.
 */
export function kenBurnsRect(
  progress: number,
  w: number,
  h: number,
  direction: AiLiveDirection,
  strength: number,
): KenBurnsRect {
  const identity: KenBurnsRect = {
    x: 0,
    y: 0,
    w: Math.max(0, Number.isFinite(w) ? w : 0),
    h: Math.max(0, Number.isFinite(h) ? h : 0),
  };
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return identity;
  const t = smoothstep(progress);
  const s = clamp01(Number.isFinite(strength) ? strength : 0);
  const dir: AiLiveDirection =
    direction === 'in' || direction === 'out' || direction === 'left' || direction === 'right'
      ? direction
      : 'in';
  const zoomMax = 1 + (MAX_ZOOM - 1) * s;
  let zoom: number;
  let cx = 0.5;
  const cy = 0.5;
  if (dir === 'in') {
    zoom = 1 + (zoomMax - 1) * t;
  } else if (dir === 'out') {
    zoom = zoomMax - (zoomMax - 1) * t;
  } else {
    zoom = 1 + (PAN_BASE_ZOOM - 1) * s;
    const panRange = 0.5 - 0.5 / zoom;
    const amp = panRange * s;
    const d = dir === 'left' ? -1 : 1;
    cx = 0.5 + d * amp * (2 * t - 1);
  }
  const cw = w / zoom;
  const ch = h / zoom;
  const x = clamp(cx * w - cw / 2, 0, w - cw);
  const y = clamp(cy * h - ch / 2, 0, h - ch);
  return { x, y, w: cw, h: ch };
}

/** Nội suy tuyến tính 2 rect (dùng cho parallax: rect chủ thể → identity). */
export function lerpRect(a: KenBurnsRect, b: KenBurnsRect, t: number): KenBurnsRect {
  const k = clamp01(t);
  return {
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    w: a.w + (b.w - a.w) * k,
    h: a.h + (b.h - a.h) * k,
  };
}

/**
 * Render 1 frame bằng pixel thuần (nearest-neighbor).
 * - Frame ra có cùng kích thước ảnh nguồn (w×h) — mọi frame một cỡ.
 * - mask (Float32Array, kích thước maskW×maskH, 0..1): pixel chủ thể
 *   lấy mẫu theo rect nội suy về identity theo `parallax` → chủ thể
 *   di chuyển ít hơn nền. parallax 0 → giống hệt không có mask.
 * - Biên mask được feather (m 0.3..0.7 → trộn nền/chủ thể) để khỏi
 *   lộ đường cắt cứng.
 * - Input lỗi (src sai độ dài, w/h ≤ 0, rect không hợp lệ) → trả mảng
 *   rỗng, không throw.
 */
export function renderFramePixels(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  rect: KenBurnsRect,
  mask: Float32Array | null,
  parallax: number,
  maskW: number = w,
  maskH: number = h,
): Uint8ClampedArray {
  const empty = new Uint8ClampedArray(0);
  if (
    !(src instanceof Uint8ClampedArray) ||
    !Number.isFinite(w) ||
    !Number.isFinite(h) ||
    w <= 0 ||
    h <= 0 ||
    src.length < w * h * 4
  ) {
    return empty;
  }
  const r: KenBurnsRect =
    rect && [rect.x, rect.y, rect.w, rect.h].every(Number.isFinite) && rect.w > 0 && rect.h > 0
      ? rect
      : { x: 0, y: 0, w, h };
  const p = clamp01(Number.isFinite(parallax) ? parallax : 0);
  const hasMask =
    mask instanceof Float32Array &&
    Number.isFinite(maskW) &&
    Number.isFinite(maskH) &&
    maskW > 0 &&
    maskH > 0 &&
    mask.length >= maskW * maskH &&
    p > 0;
  const fg = hasMask ? lerpRect(r, { x: 0, y: 0, w, h }, p) : r;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let oy = 0; oy < h; oy++) {
    const v = (oy + 0.5) / h;
    const bgSy = r.y + v * r.h;
    const fgSy = fg.y + v * fg.h;
    const bgPy = clamp(Math.floor(bgSy), 0, h - 1);
    const fgPy = clamp(Math.floor(fgSy), 0, h - 1);
    for (let ox = 0; ox < w; ox++) {
      const u = (ox + 0.5) / w;
      const bgSx = r.x + u * r.w;
      const bgPx = clamp(Math.floor(bgSx), 0, w - 1);
      const di = (oy * w + ox) * 4;
      if (!hasMask) {
        const si = (bgPy * w + bgPx) * 4;
        out[di] = src[si]!;
        out[di + 1] = src[si + 1]!;
        out[di + 2] = src[si + 2]!;
        out[di + 3] = src[si + 3]!;
        continue;
      }
      // Tra mask theo vị trí nguồn của rect chủ thể (fg).
      const fgSx = fg.x + u * fg.w;
      const mx = clamp(Math.floor((fgSx / w) * maskW), 0, maskW - 1);
      const my = clamp(Math.floor((fgSy / h) * maskH), 0, maskH - 1);
      const m = mask![my * maskW + mx]!;
      const a = clamp((m - 0.3) / 0.4, 0, 1);
      if (a <= 0) {
        const si = (bgPy * w + bgPx) * 4;
        out[di] = src[si]!;
        out[di + 1] = src[si + 1]!;
        out[di + 2] = src[si + 2]!;
        out[di + 3] = src[si + 3]!;
      } else if (a >= 1) {
        const fgPx = clamp(Math.floor(fgSx), 0, w - 1);
        const si = (fgPy * w + fgPx) * 4;
        out[di] = src[si]!;
        out[di + 1] = src[si + 1]!;
        out[di + 2] = src[si + 2]!;
        out[di + 3] = src[si + 3]!;
      } else {
        const fgPx = clamp(Math.floor(fgSx), 0, w - 1);
        const siB = (bgPy * w + bgPx) * 4;
        const siF = (fgPy * w + fgPx) * 4;
        for (let c = 0; c < 4; c++) {
          out[di + c] = Math.round(src[siB + c]! * (1 - a) + src[siF + c]! * a);
        }
      }
    }
  }
  return out;
}

/** Dựng toàn bộ dãy frame (progress 0 → 1 đều). Frame đầu = ảnh gốc. */
export function buildAiLiveFrames(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  settings: AiLiveState,
  mask: Float32Array | null = null,
  maskW: number = w,
  maskH: number = h,
): Uint8ClampedArray[] {
  const s = sanitizeAiLive(settings);
  const n = Math.min(aiLiveFrameCount(s), AI_LIVE_MAX_FRAMES);
  const frames: Uint8ClampedArray[] = [];
  for (let i = 0; i < n; i++) {
    const progress = n === 1 ? 0 : i / (n - 1);
    const rect = kenBurnsRect(progress, w, h, s.direction, s.strength);
    frames.push(renderFramePixels(src, w, h, rect, mask, s.parallax, maskW, maskH));
  }
  return frames;
}

/** Resample mask (nearest) về kích thước mới — dùng cho xuất GIF nhỏ. */
export function resampleMask(
  mask: Float32Array,
  w: number,
  h: number,
  nw: number,
  nh: number,
): Float32Array {
  const out = new Float32Array(Math.max(1, nw) * Math.max(1, nh));
  if (!(mask instanceof Float32Array) || w <= 0 || h <= 0 || nw <= 0 || nh <= 0) return out;
  for (let y = 0; y < nh; y++) {
    const sy = clamp(Math.floor((y / nh) * h), 0, h - 1);
    for (let x = 0; x < nw; x++) {
      const sx = clamp(Math.floor((x / nw) * w), 0, w - 1);
      out[y * nw + x] = mask[sy * w + sx] ?? 0;
    }
  }
  return out;
}

/* ── GIF89a tối thiểu (fallback khi không có MediaRecorder) ── */

/** Palette cố định 256 màu: cube 6×6×6 (216) + 40 xám. */
export function buildGifPalette(): Uint8Array {
  const pal = new Uint8Array(256 * 3);
  const steps = [0, 51, 102, 153, 204, 255];
  let i = 0;
  for (const r of steps) {
    for (const g of steps) {
      for (const b of steps) {
        pal[i * 3] = r;
        pal[i * 3 + 1] = g;
        pal[i * 3 + 2] = b;
        i++;
      }
    }
  }
  for (let g = 0; g < 40; g++) {
    const v = Math.round((g * 255) / 39);
    pal[i * 3] = v;
    pal[i * 3 + 1] = v;
    pal[i * 3 + 2] = v;
    i++;
  }
  return pal;
}

/** Lượng tử hoá 1 pixel về index palette gần nhất (O(1): cube + xám). */
export function quantizePixel(r: number, g: number, b: number): number {
  const ri = clamp(Math.round(r / 51), 0, 5);
  const gi = clamp(Math.round(g / 51), 0, 5);
  const bi = clamp(Math.round(b / 51), 0, 5);
  const cubeIdx = ri * 36 + gi * 6 + bi;
  const cr = ri * 51;
  const cg = gi * 51;
  const cb = bi * 51;
  const dCube = (r - cr) * (r - cr) + (g - cg) * (g - cg) + (b - cb) * (b - cb);
  const lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const gs = clamp(Math.round((lum * 39) / 255), 0, 39);
  const gv = Math.round((gs * 255) / 39);
  const dGray = (r - gv) * (r - gv) + (g - gv) * (g - gv) + (b - gv) * (b - gv);
  return dGray < dCube ? 216 + gs : cubeIdx;
}

/** Ghi bit LSB-first (GIF dùng LSB-first, khác Huffman MSB-first). */
class BitWriter {
  private bytes: number[] = [];
  private cur = 0;
  private nbits = 0;
  write(code: number, size: number): void {
    this.cur |= code << this.nbits;
    this.nbits += size;
    while (this.nbits >= 8) {
      this.bytes.push(this.cur & 0xff);
      this.cur >>>= 8;
      this.nbits -= 8;
    }
  }
  flush(): number[] {
    if (this.nbits > 0) {
      this.bytes.push(this.cur & 0xff);
      this.cur = 0;
      this.nbits = 0;
    }
    return this.bytes;
  }
}

function packSubBlocks(data: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < data.length; i += 255) {
    const chunk = data.slice(i, i + 255);
    out.push(chunk.length, ...chunk);
  }
  out.push(0x00);
  return out;
}

/**
 * Mã hoá LZW theo GIF (minCodeSize 8, palette 256 màu).
 * Clear = 256, EOI = 257; code size bắt đầu 9 bit, tăng khi nextCode
 * đạt 2^codeSize (đồng bộ với decoder chuẩn), tối đa 12 bit; đầy 4096
 * mục thì ghi clear + reset dictionary.
 */
export function lzwEncodeGif(indices: Uint8Array, minCodeSize = 8): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const dict = new Map<number, number>();
  const reset = (): void => {
    dict.clear();
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };
  const bw = new BitWriter();
  bw.write(clearCode, codeSize);
  if (indices.length === 0) {
    bw.write(eoiCode, codeSize);
    return new Uint8Array(packSubBlocks(bw.flush()));
  }
  let prefix = indices[0]!;
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i]!;
    const key = (prefix << 8) | k;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = found;
      continue;
    }
    bw.write(prefix, codeSize);
    if (nextCode < 4096) {
      dict.set(key, nextCode);
      nextCode += 1;
      // Tăng code size khi nextCode VƯỢT 2^codeSize (không phải khi đạt):
      // code lớn nhất có thể ghi là nextCode-1, chỉ cần thêm bit khi
      // nextCode-1 >= 2^codeSize. Bản trước dùng >= đã lệch 1 mục so với
      // decoder chuẩn (PIL báo "broken data stream" — kiểm lại §model-log).
      if (nextCode > (1 << codeSize) && codeSize < 12) codeSize += 1;
    } else {
      bw.write(clearCode, codeSize);
      reset();
    }
    prefix = k;
  }
  bw.write(prefix, codeSize);
  bw.write(eoiCode, codeSize);
  return new Uint8Array(packSubBlocks(bw.flush()));
}

export interface GifFrameInput {
  data: Uint8ClampedArray;
  w: number;
  h: number;
}

/**
 * Mã hoá GIF89a animation (loop vô hạn mặc định). Trả null khi input
 * không hợp lệ (không frame, kích thước khác nhau, quá 65535px).
 * delayCs: thời gian mỗi frame (1/100 giây).
 */
export function encodeGif(
  frames: GifFrameInput[],
  delayCs: number,
  loop = 0,
): Uint8Array<ArrayBuffer> | null {
  if (!Array.isArray(frames) || frames.length === 0) return null;
  const first = frames[0]!;
  const w = first.w;
  const h = first.h;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0 || w > 65535 || h > 65535) {
    return null;
  }
  for (const f of frames) {
    if (f.w !== w || f.h !== h || !(f.data instanceof Uint8ClampedArray) || f.data.length < w * h * 4) {
      return null;
    }
  }
  const pal = buildGifPalette();
  const delay = clamp(Math.round(Number.isFinite(delayCs) ? delayCs : 10), 1, 65535);
  const out: number[] = [];
  const u16 = (v: number): void => {
    out.push(v & 0xff, (v >> 8) & 0xff);
  };
  for (const c of 'GIF89a') out.push(c.charCodeAt(0));
  u16(w);
  u16(h);
  out.push(0xf7, 0x00, 0x00); // GCT flag, size 256
  for (let i = 0; i < pal.length; i++) out.push(pal[i]!);
  // NETSCAPE2.0 — loop (0 = vô hạn)
  out.push(0x21, 0xff, 0x0b);
  for (const c of 'NETSCAPE2.0') out.push(c.charCodeAt(0));
  out.push(0x03, 0x01);
  u16(loop);
  out.push(0x00);
  for (const f of frames) {
    // Graphic Control Extension (8 byte): 21 F9 04 packed delayLo delayHi
    // transIdx 00 — disposal 1 (giữ frame trước), không trong suốt.
    out.push(0x21, 0xf9, 0x04, 0x04);
    u16(delay);
    out.push(0x00, 0x00);
    // Image Descriptor — full frame, không LCT, không interlace
    out.push(0x2c);
    u16(0);
    u16(0);
    u16(w);
    u16(h);
    out.push(0x00);
    out.push(0x08); // LZW min code size
    const indices = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      indices[i] = quantizePixel(f.data[i * 4]!, f.data[i * 4 + 1]!, f.data[i * 4 + 2]!);
    }
    const lzw = lzwEncodeGif(indices, 8);
    for (let i = 0; i < lzw.length; i++) out.push(lzw[i]!);
  }
  out.push(0x3b); // trailer
  return new Uint8Array(out);
}

/* ── Đường canvas (chỉ chạy trong trình duyệt) ── */

function hasDom(): boolean {
  return typeof document !== 'undefined';
}

/** Mask người → canvas xám (trắng = chủ thể) cùng kích thước ảnh. */
export function maskToCanvas(mask: SelectionMask, w: number, h: number): HTMLCanvasElement | null {
  if (!hasDom()) return null;
  if (!(mask.data instanceof Float32Array) || mask.width <= 0 || mask.height <= 0) return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(c.width, c.height);
  for (let y = 0; y < c.height; y++) {
    const sy = clamp(Math.floor((y / c.height) * mask.height), 0, mask.height - 1);
    for (let x = 0; x < c.width; x++) {
      const sx = clamp(Math.floor((x / c.width) * mask.width), 0, mask.width - 1);
      const m = clamp01(mask.data[sy * mask.width + sx] ?? 0);
      const v = Math.round(m * 255);
      const i = (y * c.width + x) * 4;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Ảnh chủ thể đã cắt theo mask (trong suốt ngoài chủ thể). */
export function buildSubjectCanvas(
  img: CanvasImageSource,
  maskCanvas: HTMLCanvasElement,
  w: number,
  h: number,
): HTMLCanvasElement | null {
  if (!hasDom()) return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskCanvas, 0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/**
 * Vẽ 1 frame Ken Burns lên ctx (kích thước đích outW×outH).
 * - Không mask / parallax 0: 1 lần drawImage theo rect.
 * - Có mask: nền vẽ theo rect, chủ thể (đã cắt sẵn) vẽ theo rect nội
 *   suy về identity theo parallax → chủ thể trượt chậm hơn nền.
 */
export function drawAiLiveFrame(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  subjectCanvas: HTMLCanvasElement | null,
  sw: number,
  sh: number,
  progress: number,
  settings: AiLiveState,
  outW: number,
  outH: number,
): void {
  const s = sanitizeAiLive(settings);
  const rect = kenBurnsRect(progress, sw, sh, s.direction, s.strength);
  ctx.clearRect(0, 0, outW, outH);
  ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, outW, outH);
  if (subjectCanvas && s.parallax > 0) {
    const fg = lerpRect(rect, { x: 0, y: 0, w: sw, h: sh }, s.parallax);
    ctx.drawImage(subjectCanvas, fg.x, fg.y, fg.w, fg.h, 0, 0, outW, outH);
  }
}

/** Chọn mime MediaRecorder được trình duyệt hỗ trợ (ưu tiên MP4). */
export function pickRecorderMimeType(): { mime: string; ext: string } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates: { mime: string; ext: string }[] = [
    { mime: 'video/mp4;codecs="avc1.42E01E"', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mime)) return c;
    } catch {
      /* isTypeSupported lạ — bỏ qua candidate này */
    }
  }
  return { mime: '', ext: 'webm' };
}

/**
 * Ghi video từ canvas: vẽ từng frame bằng `draw(progress)` trong khi
 * MediaRecorder ghi lại stream theo thời gian thực (mất đúng duration).
 * onProgress(0..1) báo tiến trình. Ném lỗi khi trình duyệt không hỗ trợ.
 */
export function recordAiLiveVideo(
  canvas: HTMLCanvasElement,
  settings: AiLiveState,
  draw: (progress: number) => void,
  onProgress?: (p: number) => void,
): Promise<Blob> {
  const s = sanitizeAiLive(settings);
  return new Promise<Blob>((resolve, reject) => {
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      reject(new Error('Trình duyệt này không hỗ trợ ghi video (MediaRecorder).'));
      return;
    }
    const picked = pickRecorderMimeType();
    const stream = canvas.captureStream(s.fps);
    let rec: MediaRecorder;
    try {
      rec = picked && picked.mime ? new MediaRecorder(stream, { mimeType: picked.mime }) : new MediaRecorder(stream);
    } catch (e) {
      reject(e instanceof Error ? e : new Error('Không tạo được MediaRecorder.'));
      return;
    }
    const chunks: Blob[] = [];
    const stopTracks = (): void => {
      try {
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        /* track đã dừng — bỏ qua */
      }
    };
    rec.ondataavailable = (ev: BlobEvent) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    rec.onerror = () => {
      stopTracks();
      reject(new Error('Ghi video thất bại.'));
    };
    rec.onstop = () => {
      stopTracks();
      const type = picked && picked.mime ? picked.mime.split(';')[0]! : 'video/webm';
      resolve(new Blob(chunks, { type }));
    };
    const n = aiLiveFrameCount(s);
    const durationMs = (n / s.fps) * 1000;
    let t0 = 0;
    let stopped = false;
    let safety: number | undefined;
    const stop = (): void => {
      if (stopped) return;
      stopped = true;
      if (safety !== undefined) window.clearTimeout(safety);
      if (rec.state !== 'inactive') rec.stop();
    };
    const tick = (now: number): void => {
      const el = now - t0;
      const p = clamp01(el / durationMs);
      draw(p);
      if (onProgress) onProgress(p);
      if (p >= 1) {
        stop();
        return;
      }
      requestAnimationFrame(tick);
    };
    try {
      rec.start(250);
    } catch (e) {
      reject(e instanceof Error ? e : new Error('Không bắt đầu ghi được.'));
      return;
    }
    // t0 lấy SAU rec.start để khỏi mất đoạn đầu nếu khởi tạo encoder chậm.
    t0 = performance.now();
    draw(0);
    requestAnimationFrame(tick);
    // An toàn: dừng sau duration + 2s dù rAF có kẹt.
    safety = window.setTimeout(stop, durationMs + 2000);
  });
}

/**
 * Xuất GIF fallback: render từng frame bằng đường pixel ở kích thước nhỏ
 * (≤ AI_LIVE_MAX_GIF_EDGE) rồi mã hoá GIF89a. Dùng khi không có
 * MediaRecorder.
 */
export async function exportAiLiveGif(
  sourceCanvas: HTMLCanvasElement,
  settings: AiLiveState,
  mask: SelectionMask | null,
  onProgress?: (p: number) => void,
): Promise<Blob> {
  const s = sanitizeAiLive(settings);
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  if (sw <= 0 || sh <= 0) throw new Error('Chưa có ảnh để xuất.');
  const scale = Math.min(1, AI_LIVE_MAX_GIF_EDGE / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Không tạo được canvas xuất GIF.');
  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  const src = ctx.getImageData(0, 0, w, h).data;
  let maskData: Float32Array | null = null;
  let mw = w;
  let mh = h;
  if (mask && mask.data instanceof Float32Array && mask.width > 0 && mask.height > 0) {
    maskData = resampleMask(mask.data, mask.width, mask.height, w, h);
    mw = w;
    mh = h;
  }
  const frames = buildAiLiveFrames(src, w, h, s, maskData, mw, mh);
  const delayCs = Math.max(1, Math.round(100 / s.fps));
  const gif = encodeGif(
    frames.map((data) => ({ data, w, h })),
    delayCs,
    0,
  );
  if (!gif) throw new Error('Mã hoá GIF thất bại.');
  if (onProgress) onProgress(1);
  return new Blob([gif], { type: 'image/gif' });
}
