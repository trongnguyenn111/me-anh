/**
 * Port từ ref engine/autoAdjust.ts (giữ nguyên 100% công thức, đơn vị -100..100 / 0..100).
 * Gồm 2 routine riêng auto/ai + preset Tự nhiên thích ứng;
 * KHÔNG port buildPersonMask (cần MediaPipe multiclass, Mê Ảnh không có).
 */

export type AutoMode = 'auto' | 'ai';

export interface AutoResult {
  exposure: number;
  contrast: number;
  shadows: number;
  highlights: number;
  warmth?: number;
  tint?: number;
  lowLight?: number;
  backlit?: number;
  usedPersonMask?: boolean;
  subjectMean?: number | null;
  backgroundMean?: number | null;
  faceMean?: number | null;
}

export interface ImageStats {
  mean: number;
  stddev: number;
  meanR: number;
  meanG: number;
  meanB: number;
  avgSat: number;
  brightPct: number;
  darkPct: number;
  centerMean: number;
  edgeMean: number;
  subjectMean: number | null;
  backgroundMean: number | null;
  gapSubjectMean: number | null;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function analyzeImageData(
  d: Uint8ClampedArray,
  w: number,
  h: number,
  personMask?: Float32Array | null,
  faceMask?: Float32Array | null,
): ImageStats {
  let sum = 0;
  let sum2 = 0;
  let sr = 0;
  let sg = 0;
  let sb = 0;
  let satSum = 0;
  let bright = 0;
  let dark = 0;
  let cSum = 0;
  let cN = 0;
  let eSum = 0;
  let eN = 0;
  let subjSum = 0;
  let subjW = 0;
  let bgSum = 0;
  let bgW = 0;
  let gapSum = 0;
  let gapW = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const i = idx * 4;
      const r = (d[i] ?? 0) / 255;
      const g = (d[i + 1] ?? 0) / 255;
      const b = (d[i + 2] ?? 0) / 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      sum += lum;
      sum2 += lum * lum;
      sr += r;
      sg += g;
      sb += b;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max > 0.001) {
        satSum += (max - min) / max;
      }

      if (lum > 0.9) bright++;
      if (lum < 0.1) dark++;

      const nx = x / w;
      const ny = y / h;
      if (nx > 0.3 && nx < 0.7 && ny > 0.3 && ny < 0.7) {
        cSum += lum;
        cN++;
      } else {
        eSum += lum;
        eN++;
      }

      if (personMask) {
        const m = personMask[idx] ?? 0;
        subjSum += lum * m;
        subjW += m;
        bgSum += lum * (1 - m);
        bgW += 1 - m;
      }

      if (faceMask) {
        const gm = faceMask[idx] ?? 0;
        gapSum += lum * gm;
        gapW += gm;
      }
    }
  }

  const n = w * h || 1;
  const mean = sum / n;
  const stddev = Math.sqrt(Math.max(0, sum2 / n - mean * mean));

  return {
    mean,
    stddev,
    meanR: sr / n,
    meanG: sg / n,
    meanB: sb / n,
    avgSat: satSum / n,
    brightPct: bright / n,
    darkPct: dark / n,
    centerMean: cN ? cSum / cN : mean,
    edgeMean: eN ? eSum / eN : mean,
    subjectMean: subjW > n * 0.005 ? subjSum / subjW : null,
    backgroundMean: bgW > n * 0.005 ? bgSum / bgW : null,
    gapSubjectMean: gapW > n * 0.005 ? gapSum / gapW : null,
  };
}

export function analyzeImage(
  img: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  personMask?: Float32Array | null,
  faceMask?: Float32Array | null,
): ImageStats {
  const S = 64;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      mean: 0.46,
      stddev: 0.2,
      meanR: 0.5,
      meanG: 0.5,
      meanB: 0.5,
      avgSat: 0.2,
      brightPct: 0,
      darkPct: 0,
      centerMean: 0.46,
      edgeMean: 0.46,
      subjectMean: null,
      backgroundMean: null,
      gapSubjectMean: null,
    };
  }
  ctx.drawImage(img, 0, 0, S, S);
  const d = ctx.getImageData(0, 0, S, S).data;
  return analyzeImageData(d, S, S, personMask, faceMask);
}

export function computeAutoAdjustmentsFromStats(
  s: ImageStats,
  mode: AutoMode = 'auto',
): AutoResult {
  const usedPersonMask = s.subjectMean !== null;
  const subjectMean = s.subjectMean ?? s.centerMean;
  const backgroundMean = s.backgroundMean ?? s.edgeMean;

  if (mode === 'ai') {
    const exposure = Math.round(clamp(Math.log2(0.46 / Math.max(0.02, s.mean)) * 50, -60, 60));
    const contrast = s.stddev < 0.15 ? 15 : s.stddev > 0.35 ? -10 : 0;
    const highlights =
      s.brightPct > 0.02
        ? -Math.round(clamp(15 + (s.brightPct - 0.02) * 300, 15, 40))
        : s.mean > 0.65
          ? -15
          : 0;
    const shadows =
      s.darkPct > 0.02
        ? Math.round(clamp(20 + (s.darkPct - 0.02) * 300, 20, 45))
        : s.mean < 0.35
          ? 20
          : 0;
    const gapSubject = s.gapSubjectMean ?? subjectMean;
    const gap = backgroundMean - gapSubject;
    const backlit = gap > 0.15 ? Math.round(clamp((gap - 0.15) * 200, 0, 80)) : 0;
    const lowLight = backlit > 0 ? Math.round(backlit * 0.6) : s.mean < 0.35 ? 30 : 0;

    return {
      exposure,
      contrast,
      shadows,
      highlights,
      lowLight,
      backlit,
      usedPersonMask,
      subjectMean,
      backgroundMean,
      faceMean: s.gapSubjectMean,
    };
  }

  const targetMean = usedPersonMask ? subjectMean : s.mean;
  const exposure = Math.round(clamp(Math.log2(0.46 / Math.max(0.02, targetMean)) * 50, -60, 60));
  const contrast = s.stddev < 0.15 ? 15 : s.stddev > 0.35 ? -10 : 0;
  const shadows = s.mean < 0.35 ? 20 : 0;
  const highlights = s.mean > 0.65 ? -15 : 0;
  const warmth = Math.round(clamp((s.meanB - s.meanR) * 150, -20, 20));
  const tint = Math.round(clamp(((s.meanR + s.meanB) / 2 - s.meanG) * 150, -20, 20));

  return {
    exposure,
    contrast,
    shadows,
    highlights,
    warmth,
    tint,
    usedPersonMask,
    subjectMean,
    backgroundMean,
  };
}

export function computeAutoAdjustments(
  img: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  mode: AutoMode = 'auto',
  personMask?: Float32Array | null,
  faceMask?: Float32Array | null,
): AutoResult {
  return computeAutoAdjustmentsFromStats(analyzeImage(img, personMask, faceMask), mode);
}

export const NATURAL_PRESET: {
  exposure: number;
  warmth: number;
  highlights: number;
  saturation: number;
} = { exposure: 8, warmth: 5, highlights: -5, saturation: 5 };

export function computeNaturalPresetFromStats(s: ImageStats): {
  exposure: number;
  warmth: number;
  highlights: number;
  saturation: number;
} {
  const exposure = Math.round(clamp(8 + (0.46 - s.mean) * 40, -15, 15));
  const coldGap = s.meanB - s.meanR;
  const warmGap = s.meanR - s.meanB;
  const warmth =
    coldGap > 0.03
      ? Math.round(clamp(5 + (coldGap - 0.03) * 150, 5, 10))
      : warmGap > 0.03
        ? Math.round(clamp(3 - (warmGap - 0.03) * 60, 0, 3))
        : 5;
  const highlights =
    s.brightPct > 0.03 ? -Math.round(clamp(5 + (s.brightPct - 0.03) * 300, 5, 15)) : -5;
  const saturation = Math.round(clamp(8 - s.avgSat * 20, 0, 8));

  return { exposure, warmth, highlights, saturation };
}

export function computeNaturalPreset(
  img: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
): {
  exposure: number;
  warmth: number;
  highlights: number;
  saturation: number;
} {
  return computeNaturalPresetFromStats(analyzeImage(img));
}

export function downsampleMask(
  mask: Float32Array,
  w: number,
  h: number,
  tw = 64,
  th = 64,
): Float32Array {
  const out = new Float32Array(tw * th);
  for (let ty = 0; ty < th; ty++) {
    const y0 = Math.floor((ty * h) / th);
    const y1 = Math.max(y0 + 1, Math.floor(((ty + 1) * h) / th));
    for (let tx = 0; tx < tw; tx++) {
      const x0 = Math.floor((tx * w) / tw);
      const x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * w) / tw));
      let sum = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          sum += mask[y * w + x] ?? 0;
          count++;
        }
      }
      out[ty * tw + tx] = count > 0 ? sum / count : 0;
    }
  }
  return out;
}
