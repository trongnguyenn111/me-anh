/* Nạp model AI (MediaPipe) để lấy điểm khuôn mặt và tách nền
 * VÒNG 15: model + WASM ưu tiên LOCAL (/models/...) — đã có sẵn trong public/models/
 * (face_landmarker.task, selfie_segmenter.tflite, wasm/) — fallback CDN khi local lỗi
 * (vd deploy cũ thiếu file, hoặc chạy dev chưa copy model). Nguồn đã dùng được ghi
 * vào `modelSources` để kiểm chứng (không còn gọi storage.googleapis.com khi local đủ). */
import { FilesetResolver, FaceLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';
import type { Point } from './types';

export const WASM_LOCAL = '/models/wasm';
export const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
export const FACE_MODEL_LOCAL = '/models/face_landmarker.task';
export const FACE_MODEL_CDN =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
export const SEG_MODEL_LOCAL = '/models/selfie_segmenter.tflite';
export const SEG_MODEL_CDN =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite';

export type ModelSource = 'local' | 'cdn' | 'none';
/** Nguồn model/WASM đã nạp thành công (đọc sau khi warmup/load để kiểm chứng). */
export const modelSources: { wasm: ModelSource; face: ModelSource; segmenter: ModelSource } = {
  wasm: 'none',
  face: 'none',
  segmenter: 'none',
};

let filesetPromise: Promise<unknown> | null = null;
function getFileset() {
  if (!filesetPromise) {
    filesetPromise = (async () => {
      try {
        const fs = await FilesetResolver.forVisionTasks(WASM_LOCAL);
        modelSources.wasm = 'local';
        return fs;
      } catch {
        const fs = await FilesetResolver.forVisionTasks(WASM_CDN);
        modelSources.wasm = 'cdn';
        return fs;
      }
    })();
  }
  return filesetPromise;
}

async function tryFaceLandmarker(
  fileset: unknown,
  modelAssetPath: string,
  delegate: 'GPU' | 'CPU',
): Promise<FaceLandmarker | null> {
  try {
    return await FaceLandmarker.createFromOptions(fileset as never, {
      baseOptions: { modelAssetPath, delegate },
      runningMode: 'IMAGE' as const,
      numFaces: 1,
    });
  } catch {
    return null;
  }
}

let facePromise: Promise<FaceLandmarker> | null = null;
export function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (!facePromise) {
    facePromise = (async () => {
      const fileset = await getFileset();
      // Local trước (GPU rồi CPU), rồi mới CDN (GPU rồi CPU).
      const localGpu = await tryFaceLandmarker(fileset, FACE_MODEL_LOCAL, 'GPU');
      if (localGpu) {
        modelSources.face = 'local';
        return localGpu;
      }
      const localCpu = await tryFaceLandmarker(fileset, FACE_MODEL_LOCAL, 'CPU');
      if (localCpu) {
        modelSources.face = 'local';
        return localCpu;
      }
      const cdnGpu = await tryFaceLandmarker(fileset, FACE_MODEL_CDN, 'GPU');
      if (cdnGpu) {
        modelSources.face = 'cdn';
        return cdnGpu;
      }
      const cdnCpu = await tryFaceLandmarker(fileset, FACE_MODEL_CDN, 'CPU');
      if (cdnCpu) {
        modelSources.face = 'cdn';
        return cdnCpu;
      }
      throw new Error('Không nạp được model face_landmarker (local lẫn CDN)');
    })();
  }
  return facePromise;
}

export async function detectLandmarks(source: HTMLCanvasElement | HTMLImageElement): Promise<Point[] | null> {
  try {
    const fl = await getFaceLandmarker();
    const res = fl.detect(source as HTMLCanvasElement);
    const pts = res.faceLandmarks?.[0];
    if (!pts || pts.length < 400) return null;
    return pts.map((p) => ({ x: p.x, y: p.y }));
  } catch {
    return null;
  }
}

async function trySegmenter(
  fileset: unknown,
  modelAssetPath: string,
  delegate: 'GPU' | 'CPU',
): Promise<ImageSegmenter | null> {
  try {
    return await ImageSegmenter.createFromOptions(fileset as never, {
      baseOptions: { modelAssetPath, delegate },
      runningMode: 'IMAGE' as const,
      outputCategoryMask: true,
      outputConfidenceMasks: false,
    });
  } catch {
    return null;
  }
}

let segPromise: Promise<ImageSegmenter> | null = null;
export function getSegmenter(): Promise<ImageSegmenter> {
  if (!segPromise) {
    segPromise = (async () => {
      const fileset = await getFileset();
      // Local trước (GPU rồi CPU), rồi mới CDN (GPU rồi CPU).
      const localGpu = await trySegmenter(fileset, SEG_MODEL_LOCAL, 'GPU');
      if (localGpu) {
        modelSources.segmenter = 'local';
        return localGpu;
      }
      const localCpu = await trySegmenter(fileset, SEG_MODEL_LOCAL, 'CPU');
      if (localCpu) {
        modelSources.segmenter = 'local';
        return localCpu;
      }
      const cdnGpu = await trySegmenter(fileset, SEG_MODEL_CDN, 'GPU');
      if (cdnGpu) {
        modelSources.segmenter = 'cdn';
        return cdnGpu;
      }
      const cdnCpu = await trySegmenter(fileset, SEG_MODEL_CDN, 'CPU');
      if (cdnCpu) {
        modelSources.segmenter = 'cdn';
        return cdnCpu;
      }
      throw new Error('Không nạp được model selfie_segmenter (local lẫn CDN)');
    })();
  }
  return segPromise;
}

/** Trả về mask người (0..1) kích thước nhỏ, đã xác định đúng nhãn người */
export async function getPersonMask(
  source: HTMLCanvasElement,
): Promise<{ mask: Float32Array; w: number; h: number } | null> {
  try {
    const seg = await getSegmenter();
    const res = seg.segment(source);
    const cat = res.categoryMask;
    if (!cat) return null;
    const w = cat.width;
    const h = cat.height;
    const raw = cat.getAsUint8Array();

    // Xác định nhãn nào là "người": lấy đa số ở vùng trung tâm ảnh (ảnh chân dung
    // gần như luôn có người ở giữa), nếu vùng giữa chỉ có 1 nhãn thì dùng viền ảnh.
    const centerCount: Record<number, number> = {};
    const x0 = Math.floor(w * 0.35), x1 = Math.ceil(w * 0.65);
    const y0 = Math.floor(h * 0.25), y1 = Math.ceil(h * 0.75);
    for (let y = y0; y < y1; y += 2) {
      for (let x = x0; x < x1; x += 2) {
        const v = raw[y * w + x];
        centerCount[v] = (centerCount[v] || 0) + 1;
      }
    }
    // VÒNG 26 — SỬA LỖI NHÃN MASK (phát hiện khi chạy lại harness V15):
    // `categoryMask.getAsUint8Array()` của model selfie_segmenter trả về 2 giá trị
    // 0 và 255 (KHÔNG phải 0/1 như code cũ giả định) — đo thật trên 2 ảnh chân dung:
    // 0 = người (blob ở giữa, hình đầu + vai), 255 = nền (góc trên toàn 255).
    // Code cũ hard-code nhãn 1: khi vùng giữa chỉ có 1 nhãn (0) thì rơi vào nhánh
    // viền, đếm raw===1 (= 0 pixel) rồi kết luận personLabel=1 → mask toàn 0,
    // coverage 0% → tách nền/bokeh không có tác dụng trên ảnh chân dung cận.
    // Sửa: nhãn người = nhãn ĐA SỐ Ở VÙNG GIỮA ẢNH (ảnh chân dung thì người luôn
    // ở giữa), không hard-code giá trị nhãn nào — đúng với cả 2 cách mã hoá 0/1
    // lẫn 0/255. Nếu ảnh không có người thì vùng giữa là nền → mask ≈ cả ảnh
    // (không xoá nhầm nền), là hướng lỗi an toàn.
    const labels = Object.keys(centerCount).map(Number);
    const personLabel = labels.length > 0
      ? labels.sort((a, b) => centerCount[b] - centerCount[a])[0]
      : 0;

    const mask = new Float32Array(w * h);
    for (let i = 0; i < raw.length; i++) {
      mask[i] = raw[i] === personLabel ? 1 : 0;
    }
    // làm mịn mask
    smoothMask(mask, w, h, 2);
    // VÒNG 36 — G12: veto bằng mask multiclass (đo thật, xem work/v36/v36-G12-log.md):
    // mask nhị phân loang qua bóng mờ của vest ở góc ảnh (corner FP 30,8% trên ảnh
    // ghép). Đã đo và LOẠI: connected-component/erosion (góc nối liền blob chính,
    // erosion r=12 vẫn không tách), ngưỡng confidence (vùng loang conf = 1,000,
    // τ=0,9 vẫn còn 29,4%), thay hẳn bằng multiclass (ảnh tối IoU 0,47, góc 100%).
    // Cách còn lại đo ĐẠT cả 4 ngưỡng: giao mask nhị phân với mask multiclass
    // (max class 1..4) đã lấp lỗ kín + closing r=3 — ảnh ghép IoU 0,9643, phủ
    // người 96,46%, góc 0%, biên 0,67× @imgly; ảnh sáng/tối giữ nguyên số baseline.
    // Veto là best-effort: multiclass lỗi hoặc mask suy biến thì giữ nguyên mask gốc.
    await applyMulticlassVeto(mask, w, h, source);
    cat.close?.();
    res.close?.();
    return { mask, w, h };
  } catch {
    return null;
  }
}

/** Hash nội dung mẫu của canvas (FNV-1a trên pixel thưa) — làm key cache cho
 *  mask multiclass, tránh đụng cache khi 2 ảnh khác nhau cùng kích thước. */
function contentHash(source: HTMLCanvasElement): string {
  const ctx = source.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 'noctx';
  const w = source.width;
  const h = source.height;
  const step = Math.max(4, Math.floor(Math.min(w, h) / 32));
  const data = ctx.getImageData(0, 0, w, h).data;
  let hash = 0x811c9dc5;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const o = (y * w + x) * 4;
      hash ^= data[o]!; hash = Math.imul(hash, 0x01000193);
      hash ^= data[o + 1]!; hash = Math.imul(hash, 0x01000193);
      hash ^= data[o + 2]!; hash = Math.imul(hash, 0x01000193);
    }
  }
  return (hash >>> 0).toString(16);
}

/** Lấp các "lỗ" kín trong mask nhị phân: vùng 0 KHÔNG nối tới biên ảnh -> thành 1.
 *  (Trên ảnh tối, mask multiclass có ~69 lỗ nhỏ rải rác = 2,49% ảnh; không lấp thì
 *  giao 2 mask làm biên nhám 20× @imgly, lấp xong về đúng baseline 1,54×.) */
function fillHolesMask(mask: Uint8Array, w: number, h: number): Uint8Array {
  const filled = new Uint8Array(mask);
  const seen = new Uint8Array(mask.length);
  const stack: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] || seen[i]) continue;
    const comp: number[] = [];
    let touchesBorder = false;
    stack.length = 0;
    stack.push(i);
    seen[i] = 1;
    while (stack.length) {
      const p = stack.pop()!;
      comp.push(p);
      const x = p % w;
      const y = (p - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesBorder = true;
      if (x > 0 && !mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack.push(p - 1); }
      if (x < w - 1 && !mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack.push(p + 1); }
      if (y > 0 && !mask[p - w] && !seen[p - w]) { seen[p - w] = 1; stack.push(p - w); }
      if (y < h - 1 && !mask[p + w] && !seen[p + w]) { seen[p + w] = 1; stack.push(p + w); }
    }
    if (!touchesBorder) {
      for (const p of comp) filled[p] = 1;
    }
  }
  return filled;
}

function dilateMask(mask: Uint8Array, w: number, h: number, steps: number): Uint8Array {
  let cur = mask;
  for (let s = 0; s < steps; s++) {
    const nx = new Uint8Array(cur.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        nx[i] = cur[i] ||
          (x > 0 && cur[i - 1]) ||
          (x < w - 1 && cur[i + 1]) ||
          (y > 0 && cur[i - w]) ||
          (y < h - 1 && cur[i + w])
          ? 1 : 0;
      }
    }
    cur = nx;
  }
  return cur;
}

function erodeMask(mask: Uint8Array, w: number, h: number, steps: number): Uint8Array {
  let cur = mask;
  for (let s = 0; s < steps; s++) {
    const nx = new Uint8Array(cur.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!cur[i]) continue;
        const ok = (x === 0 || cur[i - 1]) && (x === w - 1 || cur[i + 1]) &&
          (y === 0 || cur[i - w]) && (y === h - 1 || cur[i + w]);
        nx[i] = ok ? 1 : 0;
      }
    }
    cur = nx;
  }
  return cur;
}

/** Closing nhị phân (dilate rồi erode, kề 4 hướng) — làm mịn biên mask multiclass. */
function closeMask(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  return erodeMask(dilateMask(mask, w, h, r), w, h, r);
}

/** Veto mask nhị phân bằng mask người multiclass (class 1..4): chỉ giữ pixel mà
 *  cả 2 model đều cho là người. Multiclass đã lấp lỗ kín + closing r=3 trước khi
 *  giao, để biên không nhám thêm. Trả về mask gốc nếu multiclass lỗi/suy biến. */
async function applyMulticlassVeto(
  mask: Float32Array,
  w: number,
  h: number,
  source: HTMLCanvasElement,
): Promise<void> {
  try {
    const pm = await ensurePersonSegmentation(source, `g12-veto@${w}x${h}@${contentHash(source)}`);
    if (!pm || pm.masks.length <= 4) return;
    const combined = personMaskFrom(pm);
    let personPx = 0;
    for (let i = 0; i < combined.length; i++) {
      if (combined[i]! >= 0.5) personPx++;
    }
    const frac = combined.length ? personPx / combined.length : 0;
    // Mask suy biến (gần như cả ảnh là người / gần như không có người) thì
    // ý kiến thứ 2 không có thông tin -> bỏ veto, giữ mask gốc.
    if (frac > 0.95 || frac < 0.02) return;
    const up = upscaleMask(combined, pm.width, pm.height, w, h);
    const multi = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      multi[i] = up.data[i]! >= 0.5 ? 1 : 0;
    }
    const veto = closeMask(fillHolesMask(multi, w, h), w, h, 3);
    for (let i = 0; i < w * h; i++) {
      if (!veto[i]) mask[i] = 0;
    }
  } catch {
    // Veto là best-effort: lỗi gì cũng giữ nguyên mask nhị phân gốc.
  }
}

function smoothMask(mask: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(mask.length);
  const denom = r * 2 + 1;
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += mask[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / denom;
      sum += mask[y * w + Math.min(w - 1, x + r + 1)] - mask[y * w + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      mask[y * w + x] = sum / denom;
      sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
}

/** Tách nền bằng "đũa thần": loang màu từ điểm chạm */
export function magicWandMask(
  source: HTMLCanvasElement,
  nx: number,
  ny: number,
  tolerance: number,
): { mask: Float32Array; w: number; h: number } | null {
  const maxSide = 420;
  const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
  const w = Math.max(1, Math.round(source.width * scale));
  const h = Math.max(1, Math.round(source.height * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const startX = Math.min(w - 1, Math.max(0, Math.round(nx * w)));
  const startY = Math.min(h - 1, Math.max(0, Math.round(ny * h)));
  const si = (startY * w + startX) * 4;
  const sr = data[si];
  const sg = data[si + 1];
  const sb = data[si + 2];
  const tol = Math.max(4, tolerance * 110);

  const visited = new Uint8Array(w * h);
  const stack: number[] = [startY * w + startX];
  const mask = new Float32Array(w * h);
  while (stack.length) {
    const p = stack.pop()!;
    if (visited[p]) continue;
    visited[p] = 1;
    const i = p * 4;
    const dr = data[i] - sr;
    const dg = data[i + 1] - sg;
    const db = data[i + 2] - sb;
    if (Math.sqrt(dr * dr + dg * dg + db * db) > tol) continue;
    mask[p] = 1;
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - w);
    if (y < h - 1) stack.push(p + w);
  }
  smoothMask(mask, w, h, 2);
  return { mask, w, h };
}

/* ── VÒNG 8: segmentation tóc (selfie_multiclass) — delegate sang hair.ts ── */
import {
  ensurePersonSegmentation,
  getHairMaskForCanvas,
  personMaskFrom,
  personMaskUpscaled,
  upscaleMask,
  type PersonMasks,
  type UpscaledMask,
} from './hair';

export type { PersonMasks, UpscaledMask };

/** Mask từng class (0 nền, 1 tóc, 2 da thân, 3 da mặt, 4 quần áo, 5 phụ kiện). */
export async function getHairPersonMasks(
  source: HTMLCanvasElement,
  srcKey?: string,
): Promise<PersonMasks | null> {
  try {
    return await ensurePersonSegmentation(source, srcKey);
  } catch {
    return null;
  }
}

/** Mask tóc (class 1) upscale tới target. */
export async function getHairMask(
  source: HTMLCanvasElement,
  targetW: number,
  targetH: number,
  srcKey?: string,
): Promise<UpscaledMask | null> {
  try {
    return await getHairMaskForCanvas(source, targetW, targetH, srcKey);
  } catch {
    return null;
  }
}

/** Mask người (gộp class 1..4) upscale tới target — dùng cho body warp. */
export function getPersonMaskUpscaled(
  masks: PersonMasks,
  targetW: number,
  targetH: number,
): UpscaledMask {
  return personMaskUpscaled(masks, targetW, targetH);
}

/* ── VÒNG 9: tách nền nhanh hơn — cache mask + pre-warm segmenter ── */

/** Nạp trước segmenter nhẹ (chạy nền, không chặn UI) để lần tách nền đầu tiên
 *  không phải chờ tải model + WASM. Gọi khi mở Editor. */
export function warmupSegmenter(): void {
  void getSegmenter().catch(() => undefined);
}

/** Nạp trước face landmarker (chạy nền, không chặn UI) — để mở tool Làm đẹp /
 *  Nắn mặt / Trang điểm lần đầu không phải chờ tải model mặt. */
export function warmupFaceLandmarker(): void {
  void getFaceLandmarker().catch(() => undefined);
}

/** VÒNG 15: pre-warm toàn bộ model AI khi mở Editor (mặt + tách nền).
 *  Model local đã được service worker cache từ lần mở app đầu tiên nên lần
 *  warmup này thường chỉ đọc từ cache, không cần mạng. */
export function warmupAllModels(): void {
  warmupFaceLandmarker();
  warmupSegmenter();
}

/** Cache mask người theo key (vd crop/rotate + kích thước ảnh gốc), tối đa 4 mục.
 *  Lần tách nền thứ 2 trở đi trên cùng ảnh/crop trả về ngay, không chạy lại model. */
const personMaskCache = new Map<string, { mask: Float32Array; w: number; h: number }>();

export async function getPersonMaskCached(
  source: HTMLCanvasElement,
  key: string,
): Promise<{ mask: Float32Array; w: number; h: number } | null> {
  const hit = personMaskCache.get(key);
  if (hit) return hit;
  const m = await getPersonMask(source);
  if (!m) return null;
  if (personMaskCache.size >= 4) {
    const first = personMaskCache.keys().next().value;
    if (first !== undefined) personMaskCache.delete(first);
  }
  personMaskCache.set(key, m);
  return m;
}

/** Xoá cache mask người (vd khi đổi ảnh gốc). */
export function resetPersonMaskCache(): void {
  personMaskCache.clear();
}
