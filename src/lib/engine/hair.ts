/* Nhuộm tóc + phồng tóc — port từ ref viral/hair.ts (MediaPipe selfie_multiclass_256x256).
 * VÒNG 8. Bản nháp: gpt-6.2-astra qua FreeLLMAPI (crew writer); điều phối viên đã sửa
 * 6 điểm cho khớp ref (label tiếng Việt, segment() đồng bộ, cache key, fallback 256,
 * toán nhuộm giữ độ sáng + soft-light, volume tọa độ chuẩn hóa).
 * Thang 0..1 cho intensity/shine/volume. Model local /models/selfie_multiclass_256x256.task,
 * fallback CDN; delegate CPU (GPU làm loạn category trên iOS Safari).
 */
type HairSegmenter = {
  segment(image: HTMLCanvasElement): SegmentationResult;
};

type SegmentationResult = {
  confidenceMasks?: Array<{
    getAsFloat32Array(): Float32Array;
    width: number;
    height: number;
  }>;
};

export type UpscaledMask = {
  data: Float32Array;
  width: number;
  height: number;
};

export type PersonMasks = {
  masks: Float32Array[];
  width: number;
  height: number;
};

export type HairBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
};

export const HAIR_DYE_COLORS = [
  {
    id: 'milk-tea-pink',
    label: 'Hồng trà sữa',
    hex: '#E8A0A8',
    desc: 'Ngọt ngào, Douyin',
  },
  {
    id: 'smoke-grey',
    label: 'Xám khói',
    hex: '#9AA0A6',
    desc: 'Lạnh, cá tính',
  },
  {
    id: 'cool-brown',
    label: 'Nâu lạnh',
    hex: '#7A5A44',
    desc: 'Tự nhiên, sáng da',
  },
  {
    id: 'wine-red',
    label: 'Đỏ rượu vang',
    hex: '#8E2B3B',
    desc: 'Quyến rũ, sang',
  },
  {
    id: 'blue-black',
    label: 'Xanh đen',
    hex: '#2C3E50',
    desc: 'Huyền bí, bóng mượt',
  },
  {
    id: 'platinum',
    label: 'Vàng bạch kim',
    hex: '#E8DCC8',
    desc: 'Nổi bật, thời thượng',
  },
] as const;

export const HAIR_MODEL_LOCAL = '/models/selfie_multiclass_256x256.task';
export const HAIR_MODEL_CDN =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite';

type SegmenterStatus = 'idle' | 'loading' | 'ready' | 'error';

let segmenterPromise: Promise<HairSegmenter | null> | null = null;
let cachedMasks = new Map<string, PersonMasks>();
let status: SegmenterStatus = 'idle';

export function getHairSegmenterStatus(): SegmenterStatus {
  return status;
}

/** VÒNG 20: nạp trước segmenter người (dùng chung cho Smart Selection) —
 *  chạy nền, không chặn UI. Gọi khi mở panel Chọn vùng. */
export function warmupPersonSegmentation(): void {
  void getSegmenter().catch(() => undefined);
}

export function resetSegmentationCache(): void {
  cachedMasks.clear();
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = hex.trim().replace(/^#/, '');
  const parsed = Number.parseInt(normalized, 16);

  if (
    normalized.length !== 6 ||
    !Number.isFinite(parsed) ||
    parsed < 0 ||
    parsed > 0xffffff
  ) {
    return [232 / 255, 160 / 255, 168 / 255];
  }

  return [((parsed >> 16) & 255) / 255, ((parsed >> 8) & 255) / 255, (parsed & 255) / 255];
}

function luminance01(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

async function tryCreateSegmenter(
  modelAssetPath: string,
  wasmRoot: string,
): Promise<HairSegmenter | null> {
  try {
    const vision = await import('@mediapipe/tasks-vision');
    const fileset = await vision.FilesetResolver.forVisionTasks(wasmRoot);
    const options = {
      baseOptions: {
        modelAssetPath,
        delegate: 'CPU',
      },
      runningMode: 'IMAGE',
      outputConfidenceMasks: true,
    };

    return (await vision.ImageSegmenter.createFromOptions(
      fileset,
      options as never,
    )) as HairSegmenter;
  } catch {
    return null;
  }
}

async function getSegmenter(): Promise<HairSegmenter | null> {
  if (segmenterPromise) return segmenterPromise;

  status = 'loading';
  segmenterPromise = (async () => {
    const local = await tryCreateSegmenter(
      HAIR_MODEL_LOCAL,
      '/models/wasm',
    );
    if (local) return local;

    const cdnWasm =
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
    const cdnModel =
      'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite';

    return tryCreateSegmenter(cdnModel, cdnWasm);
  })();

  try {
    const segmenter = await segmenterPromise;
    status = segmenter ? 'ready' : 'error';
    return segmenter;
  } catch {
    status = 'error';
    return null;
  }
}

/**
 * Phân tích người thành mask từng class. `srcKey` nên là key riêng của ảnh
 * (vd đường dẫn + kích thước gốc) — mặc định chỉ theo kích thước canvas nên
 * 2 ảnh khác nhau cùng kích thước sẽ đụng cache.
 */
export async function ensurePersonSegmentation(
  source: HTMLCanvasElement,
  srcKey?: string,
): Promise<PersonMasks | null> {
  const key = srcKey ?? `canvas@${source.width}x${source.height}`;
  const cached = cachedMasks.get(key);
  if (cached) return cached;

  const segmenter = await getSegmenter();
  if (!segmenter) return null;

  try {
    // MediaPipe ImageSegmenter.segment() là ĐỒNG BỘ, trả kết quả trực tiếp.
    const result = segmenter.segment(source);

    const confidenceMasks = result.confidenceMasks;
    if (!confidenceMasks?.length) return null;

    const reportedW = confidenceMasks[0].width;
    const reportedH = confidenceMasks[0].height;
    const resolved = resolveMaskSize(
      confidenceMasks[0].getAsFloat32Array().length,
      reportedW,
      reportedH,
      source.width,
      source.height,
    );

    const masks = confidenceMasks.map((mask) => {
      const values = mask.getAsFloat32Array();
      const size = resolveMaskSize(
        values.length,
        mask.width,
        mask.height,
        source.width,
        source.height,
      );
      return values.slice(0, size.width * size.height);
    });

    const personMasks: PersonMasks = {
      masks,
      width: resolved.width,
      height: resolved.height,
    };
    cachedMasks.set(key, personMasks);
    return personMasks;
  } catch {
    return null;
  }
}

export function resolveMaskSize(
  length: number,
  reportedW: number,
  reportedH: number,
  imageW: number,
  imageH: number,
): { width: number; height: number } {
  if (
    reportedW > 0 &&
    reportedH > 0 &&
    reportedW * reportedH === length
  ) {
    return { width: reportedW, height: reportedH };
  }

  if (imageW > 0 && imageH > 0 && imageW * imageH === length) {
    return { width: imageW, height: imageH };
  }

  const side = Math.sqrt(length);
  if (Number.isInteger(side)) {
    return { width: side, height: side };
  }

  return { width: 256, height: 256 };
}

export function upscaleMask(
  mask: Float32Array,
  sourceW: number,
  sourceH: number,
  targetW: number,
  targetH: number,
): UpscaledMask {
  const inputCanvas = document.createElement('canvas');
  const outputCanvas = document.createElement('canvas');
  inputCanvas.width = sourceW;
  inputCanvas.height = sourceH;
  outputCanvas.width = targetW;
  outputCanvas.height = targetH;

  const inputContext = inputCanvas.getContext('2d', {
    willReadFrequently: true,
  });
  const outputContext = outputCanvas.getContext('2d', {
    willReadFrequently: true,
  });
  if (!inputContext || !outputContext) {
    return { data: new Float32Array(targetW * targetH), width: targetW, height: targetH };
  }

  const imageData = inputContext.createImageData(sourceW, sourceH);
  for (let i = 0; i < sourceW * sourceH; i += 1) {
    const value = Math.max(0, Math.min(1, mask[i] ?? 0));
    const byte = Math.round(value * 255);
    const offset = i * 4;
    imageData.data[offset] = byte;
    imageData.data[offset + 1] = byte;
    imageData.data[offset + 2] = byte;
    imageData.data[offset + 3] = 255;
  }

  inputContext.putImageData(imageData, 0, 0);
  outputContext.imageSmoothingEnabled = true;
  outputContext.imageSmoothingQuality = 'high';
  outputContext.drawImage(inputCanvas, 0, 0, targetW, targetH);

  const scaled = outputContext.getImageData(0, 0, targetW, targetH);
  const data = new Float32Array(targetW * targetH);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = scaled.data[i * 4] / 255;
  }

  const blurred = new Float32Array(data.length);
  for (let y = 0; y < targetH; y += 1) {
    for (let x = 0; x < targetW; x += 1) {
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const sx = x + dx;
          const sy = y + dy;
          if (sx >= 0 && sx < targetW && sy >= 0 && sy < targetH) {
            sum += data[sy * targetW + sx];
            count += 1;
          }
        }
      }
      blurred[y * targetW + x] = sum / count;
    }
  }

  return { data: blurred, width: targetW, height: targetH };
}

export function personMaskFrom(person: PersonMasks): Float32Array {
  const length = person.width * person.height;
  const output = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    let maximum = 0;
    for (let category = 1; category <= 4; category += 1) {
      maximum = Math.max(maximum, person.masks[category]?.[i] ?? 0);
    }
    output[i] = maximum;
  }
  return output;
}

export function hairCoverage(mask: UpscaledMask): number {
  let covered = 0;
  for (const value of mask.data) {
    if (value > 0.5) covered += 1;
  }
  return mask.data.length === 0 ? 0 : covered / mask.data.length;
}

export function hairBounds(mask: UpscaledMask): HairBounds | null {
  let minX = mask.width;
  let minY = mask.height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < mask.height; y += 1) {
    for (let x = 0; x < mask.width; x += 1) {
      if ((mask.data[y * mask.width + x] ?? 0) > 0.4) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    centerX: minX + width / 2,
    centerY: minY + height / 2,
  };
}

/** Gộp class 1..4 (tóc + da + quần áo) thành mask người 0..1, upscale tới target. */
export function personMaskUpscaled(
  person: PersonMasks,
  targetW: number,
  targetH: number,
): UpscaledMask {
  const combined = personMaskFrom(person);
  return upscaleMask(combined, person.width, person.height, targetW, targetH);
}

export async function getHairMaskForCanvas(
  source: HTMLCanvasElement,
  targetW: number,
  targetH: number,
  srcKey?: string,
): Promise<UpscaledMask | null> {
  const person = await ensurePersonSegmentation(source, srcKey);
  if (!person || person.masks.length <= 1) return null;

  const hair = person.masks[1];
  if (!hair) return null;

  return upscaleMask(hair, person.width, person.height, targetW, targetH);
}

export function applyHairDyeToImageData(
  img: ImageData,
  hairMask: UpscaledMask,
  colorHex: string,
  intensity01: number,
  gloss01: number,
): void {
  // Toán nhuộm giữ độ sáng, Y HỆT ref viral/hair.ts (thang 0..1).
  const [cr, cg, cb] = hexToRgb(colorHex);
  const dyeLum = Math.max(0.04, luminance01(cr, cg, cb));
  const k = Math.max(0, Math.min(1, intensity01));
  const glossK = Math.max(0, Math.min(1, gloss01));
  if (k <= 0 && glossK <= 0) return;
  const d = img.data;
  const soft = (base: number, blend: number): number =>
    blend < 0.5
      ? 2 * base * blend + base * base * (1 - 2 * blend)
      : 2 * base * (1 - blend) + Math.sqrt(base) * (2 * blend - 1);
  for (let i = 0; i < d.length; i += 4) {
    const m = hairMask.data[i / 4] ?? 0;
    if (m <= 0.01) continue;
    const r = d[i]! / 255;
    const g = d[i + 1]! / 255;
    const b = d[i + 2]! / 255;
    const lum = luminance01(r, g, b);
    const scale = lum / dyeLum;
    let tr = cr * scale;
    let tg = cg * scale;
    let tb = cb * scale;
    tr = soft(r, Math.min(1, tr)) * 0.5 + tr * 0.5;
    tg = soft(g, Math.min(1, tg)) * 0.5 + tg * 0.5;
    tb = soft(b, Math.min(1, tb)) * 0.5 + tb * 0.5;
    const a = m * k;
    let nr = r + (tr - r) * a;
    let ng = g + (tg - g) * a;
    let nb = b + (tb - b) * a;
    if (glossK > 0) {
      const sheen = glossK * m * Math.pow(Math.max(0, lum - 0.25) / 0.75, 2) * 0.55;
      nr += sheen * (1 - nr);
      ng += sheen * (1 - ng);
      nb += sheen * (1 - nb);
    }
    d[i] = Math.min(255, Math.max(0, nr * 255));
    d[i + 1] = Math.min(255, Math.max(0, ng * 255));
    d[i + 2] = Math.min(255, Math.max(0, nb * 255));
  }
}

export function applyHairDye(
  context: CanvasRenderingContext2D,
  hairMask: UpscaledMask,
  colorHex: string,
  intensity01: number,
  gloss01: number,
): void {
  const image = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  applyHairDyeToImageData(image, hairMask, colorHex, intensity01, gloss01);
  context.putImageData(image, 0, 0);
}

export function applyHairVolumeToImageData(
  img: ImageData,
  hairMask: UpscaledMask,
  volume01: number,
  headCenter: { x: number; y: number },
  headRadius: number,
): void {
  // headCenter/headRadius CHUẨN HÓA 0..1 (như ref); R tính theo chiều rộng ảnh.
  const t = Math.max(0, Math.min(1, volume01));
  if (t <= 0 || headRadius <= 0) return;
  const w = img.width;
  const h = img.height;
  const cx = headCenter.x * w;
  const cy = headCenter.y * h;
  const R = Math.max(8, headRadius * w);
  const maxPush = R * 0.38 * t;
  const src = new Uint8ClampedArray(img.data);
  const sample = (sx: number, sy: number, o: number): void => {
    const x0 = Math.max(0, Math.min(w - 1, Math.floor(sx)));
    const y0 = Math.max(0, Math.min(h - 1, Math.floor(sy)));
    const x1 = Math.min(w - 1, x0 + 1);
    const y1 = Math.min(h - 1, y0 + 1);
    const fx = Math.max(0, Math.min(1, sx - x0));
    const fy = Math.max(0, Math.min(1, sy - y0));
    const i00 = (y0 * w + x0) * 4;
    const i10 = (y0 * w + x1) * 4;
    const i01 = (y1 * w + x0) * 4;
    const i11 = (y1 * w + x1) * 4;
    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;
    for (let ch = 0; ch < 4; ch++) {
      img.data[o + ch] = src[i00 + ch]! * w00 + src[i10 + ch]! * w10 + src[i01 + ch]! * w01 + src[i11 + ch]! * w11;
    }
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const m = hairMask.data[y * w + x] ?? 0;
      if (m <= 0.01) continue;
      // Chỉ nâng tóc ở/ngang đỉnh đầu, không warp tóc dưới đường cằm.
      if (y > cy + R * 0.9) continue;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const ring = Math.exp(-Math.pow((dist - R * 0.85) / (R * 0.55), 2));
      const mag = maxPush * m * ring;
      let ux = dx / dist;
      let uy = dy / dist - 0.55;
      const ul = Math.hypot(ux, uy) || 1;
      ux /= ul;
      uy /= ul;
      sample(x - ux * mag, y - uy * mag, o);
    }
  }
}

export function applyHairVolume(
  context: CanvasRenderingContext2D,
  hairMask: UpscaledMask,
  volume01: number,
  headCenter: { x: number; y: number },
  headRadius: number,
): void {
  const image = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  applyHairVolumeToImageData(image, hairMask, volume01, headCenter, headRadius);
  context.putImageData(image, 0, 0);
}