/* Xử lý điểm ảnh: filter, chỉnh sáng, làm da, xoá mụn, xoá vật thể */
import type { AdjustState, BeautyState, Point, Spot, HslChannel, CurvePoint, LocalStroke } from './types';
import type { FilterDef } from './presets';
/* VÒNG 9: inpaint 2 giai đoạn thật (diffusion + patch synthesis) ở inpaint.ts. */
import { inpaintImageData } from './inpaint';

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Tham số đã gộp của 1 lần chấm màu: điều chỉnh tay + preset filter.
 *  Dùng chung cho filter và điều chỉnh (vòng 1 tách từ applyColorPass). */
export interface ColorGradeParams {
  brightness: number;
  contrast: number;
  saturation: number; // hệ số nhân quanh luma (1 = giữ nguyên)
  temperature: number;
  tint: number;
  gamma: number;
  fade: number;
  sepia: number;
  shadow: number;
  highlight: number;
  bw: boolean;
  grain: number;
  exposure: number;
  vibrance: number;
  flash: number;
  flashPro: number;
  vignette: number;
  overlay: { color: string; alpha: number; mode: GlobalCompositeOperation } | null;
  light: number;
  ambient: number;
  restore: number;
  skinTone: number;
  splitWarm: number;
  splitCool: number;
  hueShift: number;
  curve: number;
  sharpen: number;
  clarity: number;
  definition: number;
  denoise: number;
  chromatic: number;
  lowLight: number;
  backlit: number;
  underExp: number;
  balanceLight: number;
  bgLight: number;
  hslChannels: HslChannel[];
  curveRGB: CurvePoint[];
}

/** Gộp AdjustState + FilterDef.p thành ColorGradeParams (toán Y HỆT bản cũ). */
export function mergeColorParams(adjust: AdjustState, filter: FilterDef): ColorGradeParams {
  const f = filter.p || {};
  return {
    brightness: (adjust.brightness || 0) + (f.brightness || 0) + (adjust.hslLight || 0) * 0.5, // VÒNG 18: hslLight*0.5 (không phải 0.3) — LUT nhân brightness thêm 0.6 nên 0.5*0.6 = 0.3 đúng ref gradePixel (hslLight: R += (hslLight/100)*0.3); 0.3 cũ cho hiệu lực thật chỉ 0.18
    contrast: (adjust.contrast || 0) * 0.9 + (f.contrast || 0),
    saturation: (1 + (adjust.saturation || 0) + (f.saturation || 0)) * (1 + (adjust.hslSat || 0)),
    temperature: (adjust.temperature || 0) * 0.5 + (f.temperature || 0),
    tint: (adjust.tint || 0) + (f.tint || 0),
    gamma: f.gamma || 1,
    fade: Math.min(1, Math.max(0, adjust.fade || 0) + (f.fade || 0)),
    sepia: f.sepia || 0,
    shadow: (adjust.shadows || 0) + (f.shadow || 0),
    highlight: (adjust.highlights || 0) + (f.highlight || 0),
    bw: !!f.bw,
    grain: Math.min(1, (adjust.grain || 0) + (f.grain || 0)),
    exposure: (adjust.exposure || 0) + (f.exposure || 0),
    vibrance: Math.max(-1, Math.min(1, (adjust.vibrance || 0) + (f.vibrance || 0))),
    flash: Math.min(1, (adjust.flash || 0) + (f.flash || 0)),
    flashPro: Math.min(1, (adjust.flashPro || 0) + (f.flashPro || 0)),
    vignette: Math.min(1, (adjust.vignette || 0) + (f.vignette || 0)),
    overlay: f.overlay || null,
    light: adjust.light || 0,
    ambient: adjust.ambient || 0,
    restore: adjust.restore || 0,
    skinTone: adjust.skinTone || 0,
    splitWarm: adjust.splitWarm || 0,
    splitCool: adjust.splitCool || 0,
    hueShift: adjust.hueShift || 0,
    curve: adjust.curve || 0,
    sharpen: adjust.sharpen || 0,
    clarity: adjust.clarity || 0,
    definition: adjust.definition || 0,
    denoise: adjust.denoise || 0,
    chromatic: adjust.chromatic || 0,
    lowLight: adjust.lowLight || 0,
    backlit: adjust.backlit || 0,
    underExp: adjust.underExp || 0,
    balanceLight: adjust.balanceLight || 0,
    bgLight: adjust.bgLight || 0,
    hslChannels:
      adjust.hslChannels && adjust.hslChannels.length === 6
        ? adjust.hslChannels
        : [
            { hue: 0, sat: 0, light: 0 },
            { hue: 0, sat: 0, light: 0 },
            { hue: 0, sat: 0, light: 0 },
            { hue: 0, sat: 0, light: 0 },
            { hue: 0, sat: 0, light: 0 },
            { hue: 0, sat: 0, light: 0 },
          ],
    curveRGB:
      adjust.curveRGB && adjust.curveRGB.length >= 2
        ? adjust.curveRGB
        : [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
          ],
  };
}

/** LUT 256 mức cho 1 kênh màu (brightness/contrast/gamma/fade).
 *  Dùng chung: filter thumbnails, color pass chính, các pass sau dùng lại. */
export function buildColorLut(params: ColorGradeParams): Uint8ClampedArray {
  const { brightness, contrast, gamma, fade, exposure, curve, balanceLight, curveRGB } = params;
  const lut = new Uint8ClampedArray(256);
  const g = 1 / Math.max(0.2, gamma);
  const expMul = Math.pow(2, exposure + (balanceLight || 0) * 0.8);
  for (let i = 0; i < 256; i++) {
    let v = i / 255;
    v = (v - 0.5) * (1 + contrast) + 0.5;
    v = Math.pow(Math.max(0, v), g);
    v = v * expMul;
    if (curve > 0) {
      const t = curve * 0.8;
      const sc = (x: number) => x * x * (3 - 2 * x);
      v = v + (sc(Math.max(0, Math.min(1, v))) - v) * t;
    }
    v = v + brightness * 0.6;
    v = v * (1 - fade) + fade * 0.35;
    lut[i] = clamp255(v * 255);
  }
  // Vòng 4: compose curveRGB vẽ tay lên LUT (bỏ qua khi identity)
  if (curveRGB && !isIdentityCurve(curveRGB)) {
    const cl = buildCurveLut(curveRGB);
    for (let i = 0; i < 256; i++) lut[i] = clamp255(cl[lut[i]] * 255);
  }
  return lut;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

const smooth01 = (x: number): number => {
  const t = x < 0 ? 0 : x > 1 ? 1 : x;
  return t * t * (3 - 2 * t);
};

export function parseOverlayColor(color: string): [number, number, number] {
  const c = color.trim();
  if (c.startsWith('#')) {
    if (c.length === 4) {
      const rHex = c.slice(1, 2);
      const gHex = c.slice(2, 3);
      const bHex = c.slice(3, 4);
      const r = parseInt(rHex + rHex, 16);
      const g = parseInt(gHex + gHex, 16);
      const b = parseInt(bHex + bHex, 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [clamp01(r / 255), clamp01(g / 255), clamp01(b / 255)];
      }
    } else if (c.length >= 7) {
      const r = parseInt(c.slice(1, 3), 16);
      const g = parseInt(c.slice(3, 5), 16);
      const b = parseInt(c.slice(5, 7), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [clamp01(r / 255), clamp01(g / 255), clamp01(b / 255)];
      }
    }
  }
  const m = /^rgba?\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:\s*,\s*[^)]+)?\s*\)$/i.exec(c);
  if (m) {
    return [
      clamp01(Number(m[1]) / 255),
      clamp01(Number(m[2]) / 255),
      clamp01(Number(m[3]) / 255),
    ];
  }
  return [0, 0, 0];
}

function softLight(b: number, s: number): number {
  return s <= 0.5
    ? b - (1 - 2 * s) * b * (1 - b)
    : b + (2 * s - 1) * (Math.sqrt(b) - b);
}

/** Vòng 4: HSL 6 kênh + đường cong + detail pass + cọ cục bộ. */

export const HSL_CHANNEL_CENTERS_DEG = [0, 30, 60, 120, 240, 280];

export function isIdentityCurve(points?: CurvePoint[] | null): boolean {
  if (!points || points.length !== 2) return points?.length === 0;
  const [a, b] = points;
  return a.x === 0 && a.y === 0 && b.x === 1 && b.y === 1;
}

export function buildCurveLut(points: CurvePoint[], size = 256): Float32Array {
  const lut = new Float32Array(size);
  const denom = Math.max(1, size - 1);

  const sorted = points
    .map((p) => ({ x: clamp01(p.x), y: clamp01(p.y) }))
    .sort((a, b) => a.x - b.x);

  const pts: CurvePoint[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    if (pts.length > 0 && Math.abs(pts[pts.length - 1].x - p.x) < 1e-6) { // VÒNG 18: dedup theo ref buildCurveLut (|dx| < 1e-6, giữ y sau); so === cũ bỏ sót x gần trùng
      pts[pts.length - 1] = p;
    } else {
      pts.push(p);
    }
  }

  if (pts.length < 2) {
    for (let i = 0; i < size; i++) lut[i] = i / denom;
    return lut;
  }

  const catmull = (p0: number, p1: number, p2: number, p3: number, t: number): number => {
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
    );
  };

  const first = pts[0];
  const last = pts[pts.length - 1];

  for (let i = 0; i < size; i++) {
    const x = i / denom;
    if (x <= first.x) {
      lut[i] = clamp01(first.y);
    } else if (x >= last.x) {
      lut[i] = clamp01(last.y);
    } else {
      let seg = 0;
      while (seg < pts.length - 2 && x > pts[seg + 1].x) {
        seg++;
      }
      const p0 = pts[Math.max(0, seg - 1)];
      const p1 = pts[seg];
      const p2 = pts[seg + 1];
      const p3 = pts[Math.min(pts.length - 1, seg + 2)];
      const t = (x - p1.x) / Math.max(1e-6, p2.x - p1.x);
      lut[i] = clamp01(catmull(p0.y, p1.y, p2.y, p3.y, t));
    }
  }

  return lut;
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r = clamp01(r);
  g = clamp01(g);
  b = clamp01(b);
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];

  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = 0;
  if (mx === r) {
    h = (g - b) / d + (g < b ? 6 : 0);
  } else if (mx === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  h /= 6;
  return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l, l, l];
  const hue2rgb = (p: number, q: number, t: number): number => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
}

export function isHslChannelsIdentity(channels?: HslChannel[] | null): boolean {
  if (!channels || channels.length === 0) return true;
  for (let i = 0; i < channels.length; i++) {
    const c = channels[i];
    if (c.hue !== 0 || c.sat !== 0 || c.light !== 0) return false;
  }
  return true;
}

export function applyHslChannels(
  r: number,
  g: number,
  b: number,
  channels: HslChannel[],
): [number, number, number] {
  let [h, s, l] = rgbToHsl(r, g, b);
  if (s < 0.004) return [r, g, b];

  const hDeg = h * 360;
  const count = Math.min(6, channels.length);
  let dh = 0;
  let ds = 0;
  let dl = 0;

  for (let i = 0; i < count; i++) {
    const c = channels[i];
    if (c.hue === 0 && c.sat === 0 && c.light === 0) continue;
    let d = Math.abs(hDeg - HSL_CHANNEL_CENTERS_DEG[i]);
    if (d > 180) d = 360 - d;
    const wgt = Math.max(0, 1 - d / 30);
    if (wgt <= 0) continue;
    dh += wgt * c.hue * 0.9;
    ds += wgt * (c.sat / 100);
    dl += wgt * (c.light / 100) * 0.3;
  }

  if (dh === 0 && ds === 0 && dl === 0) return [r, g, b];

  h = (((h + dh / 360) % 1) + 1) % 1;
  s = Math.min(1, Math.max(0, s * (1 + ds)));
  l = Math.min(1, Math.max(0, l + dl));
  return hslToRgb(h, s, l);
}

export function applyLocalAdjust(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  strokes: LocalStroke[],
  brightness: number,
): void {
  // VÒNG 18: viết lại đúng ref pipeline.ts — bán kính theo CHIỀU RỘNG ảnh
  // (r = max(4, dab.r * w); UI cũng chuẩn hoá cỡ cọ theo chiều rộng ảnh),
  // falloff tuyến tính (1-d) như radial gradient Canvas, blend screen
  // (trắng, alpha 0.55*t) khi sáng / source-over đen (nhân tối) khi tối.
  // Bản V4 cũ dùng minSide + falloff (1-d)^2 + cộng trực tiếp ±0.5 — lệch ref.
  if (!strokes.length || brightness === 0 || w <= 0 || h <= 0) return;

  for (let s = 0; s < strokes.length; s++) {
    const dab = strokes[s];
    const cx = dab.x * w;
    const cy = dab.y * h;
    const r = Math.max(4, dab.r * w);
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(h - 1, Math.ceil(cy + r));

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d >= 1) continue;
        const a = 0.55 * Math.abs(brightness) * (1 - d);
        const i = (y * w + x) * 4;
        if (brightness > 0) {
          data[i] = clamp255(data[i] + a * (255 - data[i]));
          data[i + 1] = clamp255(data[i + 1] + a * (255 - data[i + 1]));
          data[i + 2] = clamp255(data[i + 2] + a * (255 - data[i + 2]));
        } else {
          data[i] = clamp255(data[i] * (1 - a));
          data[i + 1] = clamp255(data[i + 1] * (1 - a));
          data[i + 2] = clamp255(data[i + 2] * (1 - a));
        }
      }
    }
  }
}

function boxBlur(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number): void {
  // VÒNG 18: đúng ref grade.ts boxBlur — chỉ cộng các neighbour hợp lệ,
  // chia cho số lượng thật (cnt); bản V4 cũ replicate mép rồi luôn chia 9.
  // Vùng trong ảnh cho kết quả giống hệt; chỉ pixel biên khác (đúng ref).
  if (w <= 0 || h <= 0) return;
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1);
    const y1 = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(w - 1, x + 1);
      let r = 0;
      let g = 0;
      let b = 0;
      let cnt = 0;
      for (let yy = y0; yy <= y1; yy++) {
        for (let xx = x0; xx <= x1; xx++) {
          const j = (yy * w + xx) * 4;
          r += src[j];
          g += src[j + 1];
          b += src[j + 2];
          cnt++;
        }
      }
      const i = (y * w + x) * 4;
      dst[i] = r / cnt;
      dst[i + 1] = g / cnt;
      dst[i + 2] = b / cnt;
      dst[i + 3] = src[i + 3];
    }
  }
}

export function applyDetailPass(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  detail: {
    sharpen: number;
    clarity: number;
    definition: number;
    denoise: number;
    chromatic: number;
  },
): void {
  const { sharpen, clarity, definition, denoise, chromatic } = detail;
  if (
    sharpen <= 0.001 &&
    clarity <= 0.001 &&
    definition <= 0.001 &&
    denoise <= 0.001 &&
    chromatic <= 0.001
  ) {
    return;
  }
  if (w <= 0 || h <= 0) return;

  if (chromatic > 0.001) {
    const src = new Uint8ClampedArray(data);
    const cx = w / 2;
    const cy = h / 2;
    for (let y = 0; y < h; y++) {
      const dy = y - cy;
      for (let x = 0; x < w; x++) {
        const dx = x - cx;
        const r = Math.hypot(dx, dy);
        if (r < 1) continue;
        const off = chromatic * 0.02 * r;
        const ux = dx / r;
        const uy = dy / r;
        const i = (y * w + x) * 4;
        const sx1 = Math.max(0, Math.min(w - 1, Math.round(x + ux * off)));
        const sy1 = Math.max(0, Math.min(h - 1, Math.round(y + uy * off)));
        const sx2 = Math.max(0, Math.min(w - 1, Math.round(x - ux * off)));
        const sy2 = Math.max(0, Math.min(h - 1, Math.round(y - uy * off)));
        data[i] = src[(sy1 * w + sx1) * 4];
        data[i + 2] = src[(sy2 * w + sx2) * 4 + 2];
      }
    }
  }

  if (denoise > 0 || clarity > 0 || definition > 0 || sharpen > 0) {
    const blur1 = new Uint8ClampedArray(data);
    boxBlur(data, blur1, w, h);

    let blur2: Uint8ClampedArray | null = null;
    if (definition > 0 || denoise > 0) {
      blur2 = new Uint8ClampedArray(blur1);
      boxBlur(blur1, blur2, w, h);
    }

    const len = w * h * 4;
    for (let i = 0; i < len; i += 4) {
      for (let c = 0; c < 3; c++) {
        const idx = i + c;
        let ch = data[idx];
        const b1 = blur1[idx];
        if (denoise > 0 && blur2) ch += (blur2[idx] - ch) * denoise * 0.9;
        if (clarity > 0) ch += (ch - b1) * clarity * 2.5;
        if (sharpen > 0) ch += (ch - b1) * sharpen * 1.2;
        if (definition > 0 && blur2) ch += (b1 - blur2[idx]) * definition * 1.5;
        data[idx] = clamp255(ch);
      }
    }
  }
}

/** Áp LUT + các shift màu lên ImageData (in-place). Toán Y HỆT applyColorPass cũ,
 *  cộng thêm các pass vòng 2 (vibrance/flash/overlay/vignette/grain). */
export function applyColorLut(
  data: Uint8ClampedArray,
  lut: Uint8ClampedArray,
  params: ColorGradeParams,
  strength = 1,
  w?: number,
  h?: number,
): void {
  const {
    saturation,
    temperature,
    tint,
    sepia,
    shadow,
    highlight,
    bw,
    grain,
    vibrance,
    flash,
    flashPro,
    vignette,
    overlay,
    light,
    ambient,
    restore,
    skinTone,
    splitWarm,
    splitCool,
    hueShift,
    lowLight,
    backlit,
    underExp,
    balanceLight,
    bgLight,
    hslChannels,
  } = params;

  const s = clamp01(strength);
  const width = w && w > 0 ? w : 0;
  const height = h && h > 0 ? h : 0;
  const hasDims = width > 0 && height > 0;
  const hasFlash = flash > 0 || flashPro > 0;
  const hasVignette = vignette > 0 && hasDims;
  const needCoords = hasDims && (hasFlash || vignette > 0 || bgLight > 0);

  const hasOverlay = overlay !== null && overlay.alpha > 0;
  const ovRgb = hasOverlay ? parseOverlayColor(overlay.color) : null;
  const ovAlpha = hasOverlay ? overlay.alpha : 0;

  const tempShift = temperature * 26;
  const tintShift = tint * 20;
  const sepiaR = sepia * 26;
  const sepiaG = sepia * 8;
  const sepiaB = sepia * 18;

  for (let i = 0, len = data.length; i < len; i += 4) {
    let nx = 0.5;
    let ny = 0.5;
    if (needCoords) {
      const x = (i >> 2) % width;
      const y = Math.floor((i >> 2) / width);
      nx = x / width;
      ny = y / height;
    }

    const or = data[i];
    const og = data[i + 1];
    const ob = data[i + 2];

    let r = lut[or] + tempShift + sepiaR;
    let g = lut[og] + tintShift + sepiaG;
    let b = lut[ob] - tempShift - sepiaB;

    if (saturation !== 1) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      r = luma + (r - luma) * saturation;
      g = luma + (g - luma) * saturation;
      b = luma + (b - luma) * saturation;
    }

    if (vibrance !== 0) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const sat0 = mx > 0.255 ? (mx - mn) / mx : 0; // VÒNG 18: ngưỡng 0.255 (= 0.001*255) đúng ref gradePixel (sat0 tính khi mx > 0.001 thang 0..1); mx > 1 cũ bỏ sót pixel tối mx = 1
      const k = 1 + vibrance * (1 - sat0) * 0.9;
      r = luma + (r - luma) * k;
      g = luma + (g - luma) * k;
      b = luma + (b - luma) * k;
    }

    if (bw) {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray;
      g = gray;
      b = gray;
    }

    // vùng tối / vùng sáng — công thức gốc (giữ nguyên, không đổi hệ số)
    if (shadow || highlight) {
      const l = (r + g + b) / 765;
      if (shadow !== 0) {
        const wgt = (1 - l) * (1 - l) * shadow * 70;
        r += wgt;
        g += wgt;
        b += wgt;
      }
      if (highlight !== 0) {
        const wgt = l * l * highlight * 90;
        r += wgt;
        g += wgt;
        b += wgt;
      }
    }

    // Vòng 3: light → ambient → restore → skinTone → hueShift → split
    if (light !== 0) {
      const d = light * 127.5;
      r += d;
      g += d;
      b += d;
    }

    if (ambient !== 0) {
      r += ambient * 0.13 * 255;
      g += ambient * 0.05 * 255;
      b += ambient * -0.03 * 255;
    }

    if (restore > 0) {
      const luma01 = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const dk = (1 - luma01) * restore * 0.14 * 255;
      r -= dk;
      g -= dk;
      b -= dk;
    }

    if (skinTone !== 0) {
      const cr = (128 + 0.5 * r - 0.4187 * g - 0.0813 * b) / 255;
      const cb = (128 - 0.1687 * r - 0.3313 * g + 0.5 * b) / 255;
      const gate =
        smooth01((cr - 0.52) / 0.04) *
        (1 - smooth01((cr - 0.66) / 0.04)) *
        smooth01((cb - 0.30) / 0.04) *
        (1 - smooth01((cb - 0.48) / 0.04));
      const st = skinTone * gate;
      r += st * 0.10 * 255;
      g += st * 0.03 * 255;
      b -= st * 0.06 * 255;
    }

    if (hueShift !== 0) {
      const a = hueShift * Math.PI;
      const c = Math.cos(a);
      const s2 = Math.sin(a);
      const m = [
        0.299 + 0.701 * c + 0.168 * s2,
        0.587 - 0.587 * c + 0.330 * s2,
        0.114 - 0.114 * c - 0.497 * s2,
        0.299 - 0.299 * c - 0.328 * s2,
        0.587 + 0.413 * c + 0.035 * s2,
        0.114 - 0.114 * c + 0.292 * s2,
        0.299 - 0.299 * c + 1.250 * s2,
        0.587 - 0.587 * c - 1.050 * s2,
        0.114 + 0.886 * c - 0.203 * s2,
      ] as const;
      const r0 = r;
      const g0 = g;
      const b0 = b;
      r = m[0] * r0 + m[1] * g0 + m[2] * b0;
      g = m[3] * r0 + m[4] * g0 + m[5] * b0;
      b = m[6] * r0 + m[7] * g0 + m[8] * b0;
    }

    const luma01b = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (splitWarm > 0) {
      const wgt = splitWarm * luma01b * 0.12 * 255;
      r += wgt;
      b -= wgt * 0.8;
    }
    if (splitCool > 0) {
      const wgt = splitCool * (1 - luma01b) * 0.12 * 255;
      b += wgt;
      r -= wgt * 0.8;
    }

    // Vòng 4: lowLight/backlit/underExp/balanceLight/bgLight + HSL kênh
    const luma01c = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (lowLight > 0) {
      const wgt = (1 - luma01c) * lowLight * 0.5 * 255;
      r += wgt;
      g += wgt;
      b += wgt;
    }
    if (backlit > 0) {
      const wgt = (1 - luma01c) * (1 - luma01c) * backlit * 0.65 * 255;
      r += wgt;
      g += wgt;
      b += wgt;
      const hw = luma01c * luma01c * backlit * 0.25 * 255;
      r -= hw;
      g -= hw;
      b -= hw;
    }
    if (underExp > 0) {
      const wgt = (1 - luma01c * 0.6) * underExp * 0.55 * 255;
      r += wgt;
      g += wgt;
      b += wgt;
    }
    if (balanceLight !== 0) {
      const wgt = luma01c * luma01c * balanceLight * 0.25 * 255;
      r += wgt;
      g += wgt;
      b += wgt;
    }
    if (bgLight > 0 && hasDims) {
      const f = bgLight * Math.max(0, 1 - Math.hypot(nx - 0.5, ny - 0.5) / 0.75);
      r += f * 0.5 * 255;
      g += f * 0.48 * 255;
      b += f * 0.45 * 255;
    }
    if (!isHslChannelsIdentity(hslChannels)) {
      const [nr, ng, nb] = applyHslChannels(r / 255, g / 255, b / 255, hslChannels);
      r = nr * 255;
      g = ng * 255;
      b = nb * 255;
    }

    if (hasFlash) {
      const radial = hasDims
        ? Math.max(0, 1 - Math.hypot(nx - 0.5, ny - 0.5) / 0.71)
        : 0.5;
      if (flash > 0) {
        const fl = (flash * 0.22 + flash * 0.3 * radial) * 255;
        r += fl;
        g += fl;
        b += fl;
      }
      if (flashPro > 0) {
        const fp = (flashPro * 0.3 + flashPro * 0.42 * radial) * 255;
        r += fp;
        g += fp;
        b += fp;
        r -= flashPro * 0.03 * 255;
        b += flashPro * 0.05 * 255;
      }
    }

    if (ovRgb !== null) {
      const outR = softLight(clamp01(r / 255), ovRgb[0]);
      const outG = softLight(clamp01(g / 255), ovRgb[1]);
      const outB = softLight(clamp01(b / 255), ovRgb[2]);
      r = r + (outR * 255 - r) * ovAlpha;
      g = g + (outG * 255 - g) * ovAlpha;
      b = b + (outB * 255 - b) * ovAlpha;
    }

    if (hasVignette) {
      const rPx = Math.hypot(nx - 0.5, ny - 0.5);
      const t = clamp01((rPx - 0.30) / (0.71 - 0.30));
      const factor = 1 - vignette * 0.45 * t * t;
      r *= factor;
      g *= factor;
      b *= factor;
    }

    r = or + (r - or) * s;
    g = og + (g - og) * s;
    b = ob + (b - ob) * s;

    if (grain > 0) {
      const p = i / 4;
      let n = Math.imul(p + 1, 2654435761);
      n ^= n >>> 13;
      n = Math.imul(n, 1274126177);
      n ^= n >>> 16;
      const rnd = ((n >>> 0) % 1000) / 1000;
      const noise = (rnd - 0.5) * grain * 56.1 * s; // VÒNG 18: 56.1 = 0.22*255 đúng ref shaders.ts (color += n * u_grain * 0.22, n trong [-0.5, 0.5], thang 0..1); 36 cũ cho biên độ tối đa chỉ 18 thay vì 28.05; nhân strength: cường độ 0 → không hạt
      r += noise;
      g += noise;
      b += noise;
    }

    data[i] = clamp255(r);
    data[i + 1] = clamp255(g);
    data[i + 2] = clamp255(b);
  }
}

/** VÒNG 46 (F7) — bản nhanh của applyColorLut, CÙNG chữ ký + CÙNG kết quả.
 *  Chỉ khác cách chạy, không khác toán: sao chép đúng từng block của
 *  applyColorLut (cùng thứ tự, cùng công thức — saturation vẫn công thức
 *  luma, KHÔNG gộp ma trận; ma trận hueShift chỉ hoist ra ngoài vòng lặp
 *  vì nó chỉ phụ thuộc hueShift) nhưng:
 *   - chỉ chạy các block đang active (không còn if chết mỗi pixel, không
 *     còn 2 luma vô điều kiện, không gọi isHslChannelsIdentity mỗi pixel);
 *   - clamp255 viết inline (ternary) thay vì gọi hàm 3 lần/pixel;
 *   - strength = 1 thì bỏ hẳn bước blend (or+(r-or)*1 === r, đã kiểm
 *     chứng max diff 0 trên toàn bộ 65 preset × strength {1, 0.5, 0});
 *   - bảng nx theo cột (x/width tính 1 lần/cột) thay vì modulo+chia mỗi pixel.
 *  applyColorLut GIỮ NGUYÊN làm bản tham chiếu (aiportrait/iphone gọi trực
 *  tiếp + harness so sánh fast vs generic). applyColorPass dùng bản fast
 *  này nên cả ảnh tĩnh, Filter video lẫn Video Editor đều nhanh lên mà
 *  pixel không đổi (đo thật: warm 720×404 nhanh ~1,8×, xem f7-report.md).
 *  CẢNH BÁO: hai hàm phải giữ đồng bộ toán — sửa applyColorLut thì sửa
 *  luôn hàm này + chạy lại verify-v46-f7.ts (so khớp toàn bộ preset). */
/** Bản fast của applyColorLut — cùng chữ ký, cùng kết quả (kiểm chứng dưới). */
export function applyColorLutFast(
  data: Uint8ClampedArray,
  lut: Uint8ClampedArray,
  params: ColorGradeParams,
  strength = 1,
  w?: number,
  h?: number,
): void {
  const {
    saturation, temperature, tint, sepia, shadow, highlight, bw, grain,
    vibrance, flash, flashPro, vignette, overlay, light, ambient, restore,
    skinTone, splitWarm, splitCool, hueShift, lowLight, backlit, underExp,
    balanceLight, bgLight, hslChannels,
  } = params;

  const s = clamp01(strength);
  const width = w && w > 0 ? w : 0;
  const height = h && h > 0 ? h : 0;
  const hasDims = width > 0 && height > 0;
  const hasFlash = flash > 0 || flashPro > 0;
  const hasVignette = vignette > 0 && hasDims;
  const needCoords = hasDims && (hasFlash || vignette > 0 || bgLight > 0);

  const hasOverlay = overlay !== null && overlay.alpha > 0;
  const ovRgb = hasOverlay ? parseOverlayColor(overlay.color) : null;
  const ovAlpha = hasOverlay ? overlay.alpha : 0;

  const tempShift = temperature * 26;
  const tintShift = tint * 20;
  const sepiaR = sepia * 26;
  const sepiaG = sepia * 8;
  const sepiaB = sepia * 18;

  // Hoist: ma trận hueShift (generic xây lại mỗi pixel!) + HSL identity 1 lần.
  const satActive = saturation !== 1;
  const vibActive = vibrance !== 0;
  const shActive = shadow !== 0 || highlight !== 0;
  const lightActive = light !== 0;
  const ambientActive = ambient !== 0;
  const restoreActive = restore > 0;
  const skinActive = skinTone !== 0;
  const hueActive = hueShift !== 0;
  const splitWActive = splitWarm > 0;
  const splitCActive = splitCool > 0;
  const llActive = lowLight > 0;
  const blActive = backlit > 0;
  const ueActive = underExp > 0;
  const balActive = balanceLight !== 0;
  const bgActive = bgLight > 0 && hasDims;
  const hslActive = !isHslChannelsIdentity(hslChannels);
  const grainActive = grain > 0;
  const flashActive = hasFlash;
  const vigActive = hasVignette;
  const needLumaB = splitWActive || splitCActive;
  const needLumaC = llActive || blActive || ueActive || balActive;

  let hm: readonly number[] | null = null;
  if (hueActive) {
    const a = hueShift * Math.PI;
    const c = Math.cos(a);
    const s2 = Math.sin(a);
    hm = [
      0.299 + 0.701 * c + 0.168 * s2, 0.587 - 0.587 * c + 0.330 * s2, 0.114 - 0.114 * c - 0.497 * s2,
      0.299 - 0.299 * c - 0.328 * s2, 0.587 + 0.413 * c + 0.035 * s2, 0.114 - 0.114 * c + 0.292 * s2,
      0.299 - 0.299 * c + 1.250 * s2, 0.587 - 0.587 * c - 1.050 * s2, 0.114 + 0.886 * c - 0.203 * s2,
    ];
  }
  const lightD = lightActive ? light * 127.5 : 0;
  const ambR = ambientActive ? ambient * 0.13 * 255 : 0;
  const ambG = ambientActive ? ambient * 0.05 * 255 : 0;
  const ambB = ambientActive ? ambient * -0.03 * 255 : 0;

  // Bảng nx theo cột (x/width tính 1 lần/cột thay vì modulo+chia mỗi pixel).
  const nxTable = needCoords ? new Float64Array(width) : null;
  if (nxTable) for (let x = 0; x < width; x++) nxTable[x] = x / width;

  const len = data.length;
  if (!hasDims) {
    // Không có w/h: flash dùng radial 0.5 hằng (đúng generic), không coords.
    for (let i = 0; i < len; i += 4) {
      const or = data[i];
      const og = data[i + 1];
      const ob = data[i + 2];
      let r = lut[or] + tempShift + sepiaR;
      let g = lut[og] + tintShift + sepiaG;
      let b = lut[ob] - tempShift - sepiaB;
      if (satActive) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        r = luma + (r - luma) * saturation;
        g = luma + (g - luma) * saturation;
        b = luma + (b - luma) * saturation;
      }
      if (vibActive) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const sat0 = mx > 0.255 ? (mx - mn) / mx : 0;
        const k = 1 + vibrance * (1 - sat0) * 0.9;
        r = luma + (r - luma) * k;
        g = luma + (g - luma) * k;
        b = luma + (b - luma) * k;
      }
      if (bw) {
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        r = gray; g = gray; b = gray;
      }
      if (shActive) {
        const l = (r + g + b) / 765;
        if (shadow !== 0) {
          const wgt = (1 - l) * (1 - l) * shadow * 70;
          r += wgt; g += wgt; b += wgt;
        }
        if (highlight !== 0) {
          const wgt = l * l * highlight * 90;
          r += wgt; g += wgt; b += wgt;
        }
      }
      if (lightActive) { r += lightD; g += lightD; b += lightD; }
      if (ambientActive) { r += ambR; g += ambG; b += ambB; }
      if (restoreActive) {
        const luma01 = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const dk = (1 - luma01) * restore * 0.14 * 255;
        r -= dk; g -= dk; b -= dk;
      }
      if (skinActive) {
        const cr = (128 + 0.5 * r - 0.4187 * g - 0.0813 * b) / 255;
        const cb = (128 - 0.1687 * r - 0.3313 * g + 0.5 * b) / 255;
        const gate =
          smooth01((cr - 0.52) / 0.04) * (1 - smooth01((cr - 0.66) / 0.04)) *
          smooth01((cb - 0.30) / 0.04) * (1 - smooth01((cb - 0.48) / 0.04));
        const st = skinTone * gate;
        r += st * 0.10 * 255; g += st * 0.03 * 255; b -= st * 0.06 * 255;
      }
      if (hueActive && hm) {
        const r0 = r; const g0 = g; const b0 = b;
        r = hm[0] * r0 + hm[1] * g0 + hm[2] * b0;
        g = hm[3] * r0 + hm[4] * g0 + hm[5] * b0;
        b = hm[6] * r0 + hm[7] * g0 + hm[8] * b0;
      }
      if (needLumaB) {
        const luma01b = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (splitWActive) {
          const wgt = splitWarm * luma01b * 0.12 * 255;
          r += wgt; b -= wgt * 0.8;
        }
        if (splitCActive) {
          const wgt = splitCool * (1 - luma01b) * 0.12 * 255;
          b += wgt; r -= wgt * 0.8;
        }
      }
      if (needLumaC) {
        const luma01c = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (llActive) {
          const wgt = (1 - luma01c) * lowLight * 0.5 * 255;
          r += wgt; g += wgt; b += wgt;
        }
        if (blActive) {
          const wgt = (1 - luma01c) * (1 - luma01c) * backlit * 0.65 * 255;
          r += wgt; g += wgt; b += wgt;
          const hw = luma01c * luma01c * backlit * 0.25 * 255;
          r -= hw; g -= hw; b -= hw;
        }
        if (ueActive) {
          const wgt = (1 - luma01c * 0.6) * underExp * 0.55 * 255;
          r += wgt; g += wgt; b += wgt;
        }
        if (balActive) {
          const wgt = luma01c * luma01c * balanceLight * 0.25 * 255;
          r += wgt; g += wgt; b += wgt;
        }
      }
      if (hslActive) {
        const [nr, ng, nb] = applyHslChannels(r / 255, g / 255, b / 255, hslChannels);
        r = nr * 255; g = ng * 255; b = nb * 255;
      }
      if (flashActive) {
        const radial = 0.5;
        if (flash > 0) {
          const fl = (flash * 0.22 + flash * 0.3 * radial) * 255;
          r += fl; g += fl; b += fl;
        }
        if (flashPro > 0) {
          const fp = (flashPro * 0.3 + flashPro * 0.42 * radial) * 255;
          r += fp; g += fp; b += fp;
          r -= flashPro * 0.03 * 255;
          b += flashPro * 0.05 * 255;
        }
      }
      if (ovRgb !== null) {
        const outR = softLight(clamp01(r / 255), ovRgb[0]);
        const outG = softLight(clamp01(g / 255), ovRgb[1]);
        const outB = softLight(clamp01(b / 255), ovRgb[2]);
        r = r + (outR * 255 - r) * ovAlpha;
        g = g + (outG * 255 - g) * ovAlpha;
        b = b + (outB * 255 - b) * ovAlpha;
      }
      r = or + (r - or) * s;
      g = og + (g - og) * s;
      b = ob + (b - ob) * s;
      if (grainActive) {
        const p = i / 4;
        let n = Math.imul(p + 1, 2654435761);
        n ^= n >>> 13;
        n = Math.imul(n, 1274126177);
        n ^= n >>> 16;
        const rnd = ((n >>> 0) % 1000) / 1000;
        const noise = (rnd - 0.5) * grain * 56.1 * s;
        r += noise; g += noise; b += noise;
      }
      data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
    return;
  }

  // Có w/h: vòng lặp theo hàng/cột (cùng thứ tự tuyến tính như generic).
  for (let y = 0; y < height; y++) {
    const ny = needCoords ? y / height : 0.5;
    const rowBase = y * width * 4;
    for (let x = 0; x < width; x++) {
      const i = rowBase + x * 4;
      let nx = 0.5;
      if (needCoords) nx = nxTable![x];
      const or = data[i];
      const og = data[i + 1];
      const ob = data[i + 2];
      let r = lut[or] + tempShift + sepiaR;
      let g = lut[og] + tintShift + sepiaG;
      let b = lut[ob] - tempShift - sepiaB;
      if (satActive) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        r = luma + (r - luma) * saturation;
        g = luma + (g - luma) * saturation;
        b = luma + (b - luma) * saturation;
      }
      if (vibActive) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const sat0 = mx > 0.255 ? (mx - mn) / mx : 0;
        const k = 1 + vibrance * (1 - sat0) * 0.9;
        r = luma + (r - luma) * k;
        g = luma + (g - luma) * k;
        b = luma + (b - luma) * k;
      }
      if (bw) {
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        r = gray; g = gray; b = gray;
      }
      if (shActive) {
        const l = (r + g + b) / 765;
        if (shadow !== 0) {
          const wgt = (1 - l) * (1 - l) * shadow * 70;
          r += wgt; g += wgt; b += wgt;
        }
        if (highlight !== 0) {
          const wgt = l * l * highlight * 90;
          r += wgt; g += wgt; b += wgt;
        }
      }
      if (lightActive) { r += lightD; g += lightD; b += lightD; }
      if (ambientActive) { r += ambR; g += ambG; b += ambB; }
      if (restoreActive) {
        const luma01 = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const dk = (1 - luma01) * restore * 0.14 * 255;
        r -= dk; g -= dk; b -= dk;
      }
      if (skinActive) {
        const cr = (128 + 0.5 * r - 0.4187 * g - 0.0813 * b) / 255;
        const cb = (128 - 0.1687 * r - 0.3313 * g + 0.5 * b) / 255;
        const gate =
          smooth01((cr - 0.52) / 0.04) * (1 - smooth01((cr - 0.66) / 0.04)) *
          smooth01((cb - 0.30) / 0.04) * (1 - smooth01((cb - 0.48) / 0.04));
        const st = skinTone * gate;
        r += st * 0.10 * 255; g += st * 0.03 * 255; b -= st * 0.06 * 255;
      }
      if (hueActive && hm) {
        const r0 = r; const g0 = g; const b0 = b;
        r = hm[0] * r0 + hm[1] * g0 + hm[2] * b0;
        g = hm[3] * r0 + hm[4] * g0 + hm[5] * b0;
        b = hm[6] * r0 + hm[7] * g0 + hm[8] * b0;
      }
      if (needLumaB) {
        const luma01b = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (splitWActive) {
          const wgt = splitWarm * luma01b * 0.12 * 255;
          r += wgt; b -= wgt * 0.8;
        }
        if (splitCActive) {
          const wgt = splitCool * (1 - luma01b) * 0.12 * 255;
          b += wgt; r -= wgt * 0.8;
        }
      }
      if (needLumaC) {
        const luma01c = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (llActive) {
          const wgt = (1 - luma01c) * lowLight * 0.5 * 255;
          r += wgt; g += wgt; b += wgt;
        }
        if (blActive) {
          const wgt = (1 - luma01c) * (1 - luma01c) * backlit * 0.65 * 255;
          r += wgt; g += wgt; b += wgt;
          const hw = luma01c * luma01c * backlit * 0.25 * 255;
          r -= hw; g -= hw; b -= hw;
        }
        if (ueActive) {
          const wgt = (1 - luma01c * 0.6) * underExp * 0.55 * 255;
          r += wgt; g += wgt; b += wgt;
        }
        if (balActive) {
          const wgt = luma01c * luma01c * balanceLight * 0.25 * 255;
          r += wgt; g += wgt; b += wgt;
        }
      }
      if (bgActive) {
        const f = bgLight * Math.max(0, 1 - Math.hypot(nx - 0.5, ny - 0.5) / 0.75);
        r += f * 0.5 * 255;
        g += f * 0.48 * 255;
        b += f * 0.45 * 255;
      }
      if (hslActive) {
        const [nr, ng, nb] = applyHslChannels(r / 255, g / 255, b / 255, hslChannels);
        r = nr * 255; g = ng * 255; b = nb * 255;
      }
      if (flashActive) {
        const radial = Math.max(0, 1 - Math.hypot(nx - 0.5, ny - 0.5) / 0.71);
        if (flash > 0) {
          const fl = (flash * 0.22 + flash * 0.3 * radial) * 255;
          r += fl; g += fl; b += fl;
        }
        if (flashPro > 0) {
          const fp = (flashPro * 0.3 + flashPro * 0.42 * radial) * 255;
          r += fp; g += fp; b += fp;
          r -= flashPro * 0.03 * 255;
          b += flashPro * 0.05 * 255;
        }
      }
      if (ovRgb !== null) {
        const outR = softLight(clamp01(r / 255), ovRgb[0]);
        const outG = softLight(clamp01(g / 255), ovRgb[1]);
        const outB = softLight(clamp01(b / 255), ovRgb[2]);
        r = r + (outR * 255 - r) * ovAlpha;
        g = g + (outG * 255 - g) * ovAlpha;
        b = b + (outB * 255 - b) * ovAlpha;
      }
      if (vigActive) {
        const rPx = Math.hypot(nx - 0.5, ny - 0.5);
        const t = clamp01((rPx - 0.3) / (0.71 - 0.3));
        const factor = 1 - vignette * 0.45 * t * t;
        r *= factor; g *= factor; b *= factor;
      }
      r = or + (r - or) * s;
      g = og + (g - og) * s;
      b = ob + (b - ob) * s;
      if (grainActive) {
        const p = i / 4;
        let n = Math.imul(p + 1, 2654435761);
        n ^= n >>> 13;
        n = Math.imul(n, 1274126177);
        n ^= n >>> 16;
        const rnd = ((n >>> 0) % 1000) / 1000;
        const noise = (rnd - 0.5) * grain * 56.1 * s;
        r += noise; g += noise; b += noise;
      }
      data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }
}


/** Áp filter + chỉnh tay lên ImageData (in-place).
 *  Giữ nguyên chữ ký cũ (thêm w/h tùy chọn cho vignette/flash radial):
 *  gộp tham số → build LUT → áp LUT.
 *  Vòng 2: `vignette` và `overlay` trong FilterDef.p đã được nối vào
 *  (cùng grain/exposure/vibrance/flash mới). */
export function applyColorPass(
  data: Uint8ClampedArray,
  adjust: AdjustState,
  filter: FilterDef,
  strength = 1,
  w?: number,
  h?: number,
): void {
  const params = mergeColorParams(adjust, filter);
  const lut = buildColorLut(params);
  // VÒNG 46 (F7): dùng bản fast — cùng toán, cùng pixel với applyColorLut
  // (đo + kiểm chứng khớp toàn bộ 65 preset, xem work/v46/f7/f7-report.md).
  applyColorLutFast(data, lut, params, strength, w, h);

  // Vòng 4: detail pass (chromatic, denoise, clarity, sharpen, definition)
  const { sharpen, clarity, definition, denoise, chromatic } = params;
  if (
    (sharpen > 0.001 ||
      clarity > 0.001 ||
      definition > 0.001 ||
      denoise > 0.001 ||
      chromatic > 0.001) &&
    w &&
    h
  ) {
    applyDetailPass(data, w, h, { sharpen, clarity, definition, denoise, chromatic });
  }
}

/** Mask da (0-255) theo thuật toán Cb/Cr kết hợp */
export function buildSkinMask(data: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const mask = new Uint8ClampedArray(w * h);
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    let v = 0;
    if (r > 45 && g > 25 && b > 15 && r > g && r > b && cb > 72 && cb < 132 && cr > 130 && cr < 180) {
      const dCb = Math.min(cb - 72, 132 - cb) / 24;
      const dCr = Math.min(cr - 130, 180 - cr) / 22;
      v = Math.min(1, Math.max(0, Math.min(dCb, dCr))) * 255;
    }
    mask[p] = v;
  }
  // làm mịn mask để mép không bị răng cưa
  return blurMask(mask, w, h, Math.max(1, Math.round(Math.min(w, h) / 220)));
}

export function blurMask(mask: Uint8ClampedArray, w: number, h: number, radius: number): Uint8ClampedArray {
  if (radius < 1) return mask;
  const tmp = new Float32Array(mask.length);
  const out = new Uint8ClampedArray(mask.length);
  const r = Math.round(radius);
  // ngang
  for (let y = 0; y < h; y++) {
    let sum = 0;
    const row = y * w;
    for (let x = -r; x <= r; x++) sum += mask[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / (2 * r + 1);
      const add = mask[row + Math.min(w - 1, x + r + 1)];
      const sub = mask[row + Math.max(0, x - r)];
      sum += add - sub;
    }
  }
  // dọc
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / (2 * r + 1);
      const add = tmp[Math.min(h - 1, y + r + 1) * w + x];
      const sub = tmp[Math.max(0, y - r) * w + x];
      sum += add - sub;
    }
  }
  return out;
}

/** VÒNG 52 (F1) — lấp lỗ hổng trong mask da, GIỚI HẠN KHOẢNG CÁCH: chỉ lấp
 * pixel lỗ (=0, bị da bao kín) nằm trong `maxDist` px (thang 320, Manhattan)
 * tính từ pixel da gần nhất.
 * Nốt tối trên da tối tự rớt khỏi cổng YCbCr nên thành "lỗ" trong mask: với
 * đĩa nốt lớn (r18 ≈ 9–10px thang 320), giãn mask 3px chỉ phủ được vành,
 * tâm đĩa không được chấm điểm → component thành VÀNH KHUYÊN, rớt cổng
 * mean/peak ≥ 0,75 (đo thật V52: nốt tối si0 r18 thành phần vành area 249,
 * peak 0,305, bị loại chỉ vì meanRatio; tâm đĩa score = 0, mask = 0).
 * Lấp lỗ xong, tâm đĩa được chấm điểm (blur lớn vẫn lấy được da nền xung
 * quanh) → component thành đĩa đặc, meanRatio và tâm đều đúng.
 * Vì sao GIỚI HẠN khoảng cách thay vì lấp hết: ảnh da tối có lỗ tối lớn
 * (đo thật V52: lỗ lớn nhất 9.775px, tổng 16.772px thang 320 — vùng tối/
 * khăn bao quanh mặt). Lấp hết làm bóng tối thành vùng chấm điểm, sinh
 * 3 comp giả trên ảnh sạch tối (detect 0 → 3) và chập component nốt
 * (tối r14/r18 debug 5/4 → 4/3). Tâm đĩa nốt cách da gần nhất 7–12px
 * (đo thật V52, thang 320), nên maxDist = 8 lấp được hầu hết tâm đĩa
 * (si4 cách 12px chỉ lấp được phần đĩa phía mặt — vẫn đủ thành component)
 * mà không lấp sâu vào vùng tối lớn.
 * Chạy trên BẢN SAO mask để chấm điểm (scoreSkinMask), TRƯỚC khi zero vùng
 * mắt/mày/môi (các vùng đó là lỗ bị da bao kín nhưng vẫn phải loại sau).
 * faceLum KHÔNG đo trên mask đã lấp: lấp hết kéo faceLum tối 0,352 → 0,245,
 * hạ thrScale, ngưỡng score/BFS tụt theo, component chập thành khối >500px.
 * Tâm lỗ lớn đều màu có darkExcess ≈ 0 nên không tạo component; chỉ lấp
 * vùng bị bao kín hoàn toàn nên nền ngoài mặt (nối ra biên) không bị nhận
 * thành da. */
function fillSkinMaskHoles(mask: Uint8ClampedArray, w: number, h: number, maxDist = 8): void {
  const n = w * h;
  // Khoảng cách Manhattan tới pixel da gần nhất (BFS đa nguồn từ mask>0).
  const dist = new Int32Array(n).fill(-1);
  const queue = new Int32Array(n);
  let qh = 0;
  let qt = 0;
  for (let i = 0; i < n; i++) {
    if (mask[i] > 0) { dist[i] = 0; queue[qt++] = i; }
  }
  while (qh < qt) {
    const i = queue[qh++]!;
    const x = i % w;
    const y = (i / w) | 0;
    const d = dist[i]! + 1;
    if (d > maxDist) continue;
    if (x > 0 && dist[i - 1] < 0) { dist[i - 1] = d; queue[qt++] = i - 1; }
    if (x + 1 < w && dist[i + 1] < 0) { dist[i + 1] = d; queue[qt++] = i + 1; }
    if (y > 0 && dist[i - w] < 0) { dist[i - w] = d; queue[qt++] = i - w; }
    if (y + 1 < h && dist[i + w] < 0) { dist[i + w] = d; queue[qt++] = i + w; }
  }
  // Vùng ngoài: flood từ biên qua pixel =0.
  const outside = new Uint8Array(n);
  const stack = new Int32Array(n);
  let sp = 0;
  for (let x = 0; x < w; x++) {
    if (mask[x] === 0 && !outside[x]) { outside[x] = 1; stack[sp++] = x; }
    const b = (h - 1) * w + x;
    if (mask[b] === 0 && !outside[b]) { outside[b] = 1; stack[sp++] = b; }
  }
  for (let y = 0; y < h; y++) {
    const l = y * w;
    if (mask[l] === 0 && !outside[l]) { outside[l] = 1; stack[sp++] = l; }
    const r = y * w + (w - 1);
    if (mask[r] === 0 && !outside[r]) { outside[r] = 1; stack[sp++] = r; }
  }
  while (sp > 0) {
    const i = stack[--sp]!;
    const x = i % w;
    const y = (i / w) | 0;
    if (x > 0 && mask[i - 1] === 0 && !outside[i - 1]) { outside[i - 1] = 1; stack[sp++] = i - 1; }
    if (x + 1 < w && mask[i + 1] === 0 && !outside[i + 1]) { outside[i + 1] = 1; stack[sp++] = i + 1; }
    if (y > 0 && mask[i - w] === 0 && !outside[i - w]) { outside[i - w] = 1; stack[sp++] = i - w; }
    if (y + 1 < h && mask[i + w] === 0 && !outside[i + w]) { outside[i + w] = 1; stack[sp++] = i + w; }
  }
  for (let i = 0; i < n; i++) {
    if (mask[i] === 0 && !outside[i] && dist[i] >= 0 && dist[i] <= maxDist) mask[i] = 255;
  }
}

/**
 * Làm mịn da giữ chi tiết: chỉ làm phẳng vùng ít tương phản (lỗ chân lông, vết nhỏ),
 * giữ nguyên cạnh (mắt, môi, tóc).
 * VÒNG 41 (F7) — `protectMask` (1 = vùng nốt ruồi cần giữ, cùng kích thước mask):
 * khi có, nhánh SMOOTH bị chặn hoàn toàn tại pixel đó (w=0) — nốt ruồi không
 * bị làm mờ. Chỉ nhánh smooth bị chặn; whiten/evenTone vẫn áp như cũ (phạm vi
 * vòng này chỉ là làm mịn, xem model-log). Mask do buildMoleProtectMask() tạo
 * từ cùng heuristic isMoleLike() + nốt user-marked của V40.
 */
export function applySkinBeauty(
  src: ImageData,
  blurred: ImageData,
  mask: Uint8ClampedArray,
  beauty: BeautyState,
  protectMask?: Uint8Array | null,
) {
  const s = Math.max(0, Math.min(1, beauty.smooth));
  const wAmt = Math.max(0, Math.min(1, beauty.whiten));
  const even = Math.max(0, Math.min(1, beauty.evenTone));
  if (s <= 0.001 && wAmt <= 0.001 && even <= 0.001) return;

  const d = src.data;
  const b = blurred.data;
  const edgeKeep = 6 + (1 - beauty.detail) * 30; // VÒNG 50 (F6) — SỬA BUG:
  // giữ chi tiết càng cao → ngưỡng càng THẤP → càng ít pixel bị làm mờ.
  // Trước đây ghi `6 + beauty.detail * 30` (ngưỡng càng CAO khi detail
  // càng cao) — ngược cả comment này lẫn nhãn slider "Giữ chi tiết da
  // thật": đo pixel thật V50 (smooth 0.5, ảnh chân dung 288×512):
  // detail=1 giảm độ lệch chuẩn luma da −0.18, detail=0 chỉ −0.01 —
  // detail cao lại làm mờ MẠNH HƠN. Công thức mới đảo lại đúng hướng:
  // detail=0 → ngưỡng 36 (mờ gần như mọi vùng da), detail=1 → ngưỡng
  // 6 (chỉ mờ vùng thật phẳng, giữ lại vân da). Phạm vi ngưỡng giữ
  // nguyên [6, 36]; detail mặc định 0.55 → 19.5 (trước 22.5).
  const smoothMix = s * 0.95;

  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    const m = mask[p] / 255;
    if (m <= 0.01) continue;

    let r = d[i];
    let g = d[i + 1];
    let bl = d[i + 2];

    if (s > 0.001) {
      const diff =
        Math.abs(r - b[i]) + Math.abs(g - b[i + 1]) + Math.abs(bl - b[i + 2]);
      const keep = Math.max(0, 1 - diff / (edgeKeep * 3));
      // VÒNG 41 (F7): pixel trong mask nốt ruồi → không trộn bản mờ (w=0).
      const w = protectMask && protectMask[p] ? 0 : smoothMix * m * keep * keep;
      r = r + (b[i] - r) * w;
      g = g + (b[i + 1] - g) * w;
      bl = bl + (b[i + 2] - bl) * w;
    }

    if (even > 0.001) {
      // làm đều màu: kéo chroma về chroma của bản mờ, giữ độ sáng
      const lr = 0.299 * r + 0.587 * g + 0.114 * bl;
      const lb = 0.299 * b[i] + 0.587 * b[i + 1] + 0.114 * b[i + 2];
      const k = even * 0.55 * m;
      const cr = b[i] + (lr - lb);
      const cg = b[i + 1] + (lr - lb);
      const cbl = b[i + 2] + (lr - lb);
      r = r + (cr - r) * k;
      g = g + (cg - g) * k;
      bl = bl + (cbl - bl) * k;
    }

    if (wAmt > 0.001) {
      const k = wAmt * m;
      // nâng tông + hơi hồng
      r = r + (255 - r) * 0.2 * k;
      g = g + (255 - g) * 0.13 * k;
      bl = bl + (255 - bl) * 0.17 * k;
      r += 6 * k;
      bl += 4 * k;
    }

    d[i] = clamp255(r);
    d[i + 1] = clamp255(g);
    d[i + 2] = clamp255(bl);
  }
}

/** Xoá mụn / nốt ruồi: lấy vùng da xung quanh đắp vào, mép mềm */
export function drawSpotHeal(
  ctx: CanvasRenderingContext2D,
  spots: Spot[],
  w: number,
  h: number,
) {
  if (!spots.length) return;
  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  const sctx = src.getContext('2d');
  if (!sctx) return;
  sctx.drawImage(ctx.canvas, 0, 0);

  const minSide = Math.min(w, h);
  for (const spot of spots) {
    const cx = spot.x * w;
    const cy = spot.y * h;
    const r = Math.max(4, spot.r * minSide);
    // V76 feat2 (NV2-mở rộng): nốt đỏ đậm cũ còn vết hồng nhạt vì 3 chỗ
    // (1) mẫu lấy ở 2,1r, mép miếng ghép chỉ cách tâm nốt 1,1r nên
    // dễ dính quầng đỏ quanh nốt; (2) chấm chỉ theo phương sai độ sáng
    // nên miếng da đỏ sậm mà đều vẫn được chọn; (3) lõi đục chỉ 0,45r,
    // vành nốt trong 0,45r–r chỉ được phủ mờ 1 lần; (4) mép mềm dừng ở r
    // nên nốt to hơn cọ còn nguyên vành ngoài. Sửa: lấy mẫu xa hơn
    // (3,0r, mép miếng ghép vẫn ngoài quầng đỏ), chấm thêm khoảng cách
    // màu tới da xung quanh (vành quanh nốt), lõi đục 0,7r, dán thêm
    // lượt 2 từ hướng tốt thứ 2, và mép mềm trải tới 1,5r để làm mờ cả
    // vành ngoài của nốt to hơn cọ. Không đổi bán kính cọ — nốt to
    // hơn cọ vẫn cần tăng "Cỡ cọ" (vòng trắng hiện đúng cỡ cọ).
    // Màu da tham chiếu: trung bình vành quanh nốt (bán kính 2,0r, 8 điểm).
    let refR = 0;
    let refG = 0;
    let refB = 0;
    let refN = 0;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const rx = Math.round(cx + Math.cos(a) * r * 2.0);
      const ry = Math.round(cy + Math.sin(a) * r * 2.0);
      if (rx < 1 || ry < 1 || rx >= w - 1 || ry >= h - 1) continue;
      const px = sctx.getImageData(rx - 1, ry - 1, 3, 3).data;
      for (let i = 0; i < px.length; i += 4) {
        refR += px[i];
        refG += px[i + 1];
        refB += px[i + 2];
        refN++;
      }
    }
    if (refN > 0) {
      refR /= refN;
      refG /= refN;
      refB /= refN;
    }
    // chọn 2 hướng lấy da sạch nhất trong 4 hướng (điểm cao = đều + gần màu da quanh nốt)
    const dirs: [number, number][] = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    const scored: { sx: number; sy: number; score: number }[] = [];
    for (const [dx, dy] of dirs) {
      const sx = cx + dx * r * 3.0;
      const sy = cy + dy * r * 3.0;
      // miếng ghép rộng 3r nên mép gần nốt nhất vẫn cách tâm 1,5r (ngoài quầng đỏ)
      if (sx - r * 1.5 < 0 || sy - r * 1.5 < 0 || sx + r * 1.5 > w || sy + r * 1.5 > h) continue;
      const px = sctx.getImageData(
        Math.round(sx - r / 2),
        Math.round(sy - r / 2),
        Math.max(2, Math.round(r)),
        Math.max(2, Math.round(r)),
      ).data;
      let sum = 0;
      let sum2 = 0;
      let mr = 0;
      let mg = 0;
      let mb = 0;
      const n = px.length / 4;
      for (let i = 0; i < px.length; i += 4) {
        const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        sum += l;
        sum2 += l * l;
        mr += px[i];
        mg += px[i + 1];
        mb += px[i + 2];
      }
      const mean = sum / n;
      const variance = Math.max(0, sum2 / n - mean * mean);
      const colorDist =
        refN > 0
          ? Math.hypot(mr / n - refR, mg / n - refG, mb / n - refB)
          : 0;
      const score = 1000 - variance - 2 * colorDist; // càng đều + càng gần màu da quanh nốt càng tốt
      scored.push({ sx, sy, score });
    }
    scored.sort((a, b) => b.score - a.score);
    const picks = scored.slice(0, 2);
    if (!picks.length) {
      // không hướng nào vừa khung: giữ hành vi cũ (lấy phía trên)
      picks.push({ sx: cx, sy: cy - r * 3.0, score: 0 });
    }

    for (const pick of picks) {
      const patch = document.createElement('canvas');
      // miếng ghép rộng 3r (gấp 1,5 lần cọ): lõi phủ kín tới r, mép mềm
      // trải tới 1,5r để làm mờ cả vành ngoài của nốt to hơn cọ; phần
      // ngoài cọ chỉ là alpha thấp nên da lành xung quanh không bị mờ hẳn.
      const pr = r * 1.5;
      const size = Math.ceil(pr * 2);
      patch.width = size;
      patch.height = size;
      const pctx = patch.getContext('2d');
      if (!pctx) continue;
      pctx.drawImage(src, pick.sx - pr, pick.sy - pr, pr * 2, pr * 2, 0, 0, size, size);
      // mép mềm, lõi đục rộng hơn (0,7r thay vì 0,45r) để phủ kín nốt
      const grad = pctx.createRadialGradient(pr, pr, r * 0.7, pr, pr, pr);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      pctx.globalCompositeOperation = 'destination-in';
      pctx.fillStyle = grad;
      pctx.fillRect(0, 0, size, size);
      ctx.drawImage(patch, cx - pr, cy - pr);
    }
  }
}

/** Xoá vật thể: tô mask rồi lấp bằng lan truyền màu từ vùng xung quanh */
/** Xoá vật thể — VÒNG 9: inpaint 2 giai đoạn thật (onion-peel diffusion +
 * patch synthesis, cap 512/384) ở inpaint.ts. Giữ nguyên chữ ký cũ.
 * Stage 2 (patch) tự bỏ qua khi vùng tô quá lớn để không chặn UI. */
export function inpaintStrokes(
  imgData: ImageData,
  strokes: Spot[],
): ImageData {
  inpaintImageData(imgData, strokes);
  return imgData;
}

/** Làm mờ nền kiểu DSLR (bokeh) dùng mask người — VÒNG 9: mép mask được feather
 *  (blur) theo độ mờ để viền người không bị răng cưa/halo. */
export function compositeBokeh(
  sharp: HTMLCanvasElement,
  blurred: HTMLCanvasElement,
  personMask: Float32Array,
  mw: number,
  mh: number,
) {
  const ctx = sharp.getContext('2d')!;
  const w = sharp.width;
  const h = sharp.height;
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  const lctx = layer.getContext('2d')!;
  lctx.drawImage(blurred, 0, 0, w, h);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = mw;
  maskCanvas.height = mh;
  const mctx = maskCanvas.getContext('2d')!;
  const img = mctx.createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) {
    const a = Math.round(Math.max(0, Math.min(1, personMask[i])) * 255);
    img.data[i * 4] = 0;
    img.data[i * 4 + 1] = 0;
    img.data[i * 4 + 2] = 0;
    img.data[i * 4 + 3] = 255 - a; // phần nền cần làm mờ
  }
  mctx.putImageData(img, 0, 0);

  // Feather mép mask: blur mask theo ~0,8% cạnh nhỏ để chuyển mờ mềm.
  const featherPx = Math.max(2, Math.round(Math.min(w, h) * 0.008));
  const featherCanvas = document.createElement('canvas');
  featherCanvas.width = mw;
  featherCanvas.height = mh;
  const fctx = featherCanvas.getContext('2d')!;
  fctx.filter = `blur(${Math.max(1, Math.round(featherPx * (mw / w)))}px)`;
  fctx.drawImage(maskCanvas, 0, 0);
  fctx.filter = 'none';

  lctx.globalCompositeOperation = 'destination-in';
  lctx.imageSmoothingEnabled = true;
  lctx.drawImage(featherCanvas, 0, 0, w, h);
  ctx.drawImage(layer, 0, 0);
}

type PixelPoint = { x: number; y: number };

const LIP_INNER_INDICES = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];
const LIPS_OUTER_INDICES = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const LEFT_IRIS_INDICES = [468, 469, 470, 471, 472];
const RIGHT_IRIS_INDICES = [473, 474, 475, 476, 477];
const FACE_OVAL_TOP_INDICES = [10, 338, 297, 332, 284, 251, 389, 356, 67, 109, 103, 54, 21, 162, 127, 234];
const LEFT_EYEBROW_INDICES = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
const RIGHT_EYEBROW_INDICES = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
const LEFT_EYE_INDICES = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const RIGHT_EYE_INDICES = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];

function landmarkPixel(lm: Point[] | null, index: number, w: number, h: number): PixelPoint | null {
  const point = lm?.[index];
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  return { x: point.x * w, y: point.y * h };
}

function landmarkPolygon(lm: Point[] | null, indices: number[], w: number, h: number): PixelPoint[] | null {
  const points: PixelPoint[] = [];
  for (const index of indices) {
    const point = landmarkPixel(lm, index, w, h);
    if (!point) return null;
    points.push(point);
  }
  return points;
}

function fillPolygonMask(mask: Uint8Array, w: number, h: number, pts: Point[]): void {
  if (w <= 0 || h <= 0 || pts.length < 3) return;

  let minY = h - 1;
  let maxY = 0;
  for (const point of pts) {
    minY = Math.min(minY, Math.floor(point.y));
    maxY = Math.max(maxY, Math.ceil(point.y));
  }
  minY = Math.max(0, minY);
  maxY = Math.min(h - 1, maxY);

  const intersections: number[] = [];
  for (let y = minY; y <= maxY; y++) {
    intersections.length = 0;
    const scanY = y + 0.5;

    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[j];
      const b = pts[i];
      if ((a.y <= scanY && b.y > scanY) || (b.y <= scanY && a.y > scanY)) {
        intersections.push(a.x + ((scanY - a.y) * (b.x - a.x)) / (b.y - a.y));
      }
    }

    intersections.sort((a, b) => a - b);
    for (let i = 0; i + 1 < intersections.length; i += 2) {
      const startX = Math.max(0, Math.ceil(intersections[i] - 0.5));
      const endX = Math.min(w - 1, Math.floor(intersections[i + 1] - 0.5));
      for (let x = startX; x <= endX; x++) mask[y * w + x] = 255;
    }
  }
}

function fillEllipseMask(mask: Uint8Array, w: number, h: number, cx: number, cy: number, rx: number, ry: number): void {
  if (w <= 0 || h <= 0 || rx <= 0 || ry <= 0) return;

  const minX = Math.max(0, Math.floor(cx - rx));
  const maxX = Math.min(w - 1, Math.ceil(cx + rx));
  const minY = Math.max(0, Math.floor(cy - ry));
  const maxY = Math.min(h - 1, Math.ceil(cy + ry));
  const invRx2 = 1 / (rx * rx);
  const invRy2 = 1 / (ry * ry);

  for (let y = minY; y <= maxY; y++) {
    const dy = y + 0.5 - cy;
    for (let x = minX; x <= maxX; x++) {
      const dx = x + 0.5 - cx;
      if (dx * dx * invRx2 + dy * dy * invRy2 <= 1) mask[y * w + x] = 255;
    }
  }
}

function strokeLineMask(mask: Uint8Array, w: number, h: number, x0: number, y0: number, x1: number, y1: number, widthPx: number): void {
  if (w <= 0 || h <= 0 || widthPx <= 0) return;

  const radius = widthPx / 2;
  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - radius));
  const maxX = Math.min(w - 1, Math.ceil(Math.max(x0, x1) + radius));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - radius));
  const maxY = Math.min(h - 1, Math.ceil(Math.max(y0, y1) + radius));
  const dx = x1 - x0;
  const dy = y1 - y0;
  const lengthSquared = dx * dx + dy * dy;
  const radiusSquared = radius * radius;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const t = lengthSquared > 0
        ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / lengthSquared))
        : 0;
      const nearestX = x0 + t * dx;
      const nearestY = y0 + t * dy;
      const deltaX = px - nearestX;
      const deltaY = py - nearestY;
      if (deltaX * deltaX + deltaY * deltaY <= radiusSquared) mask[y * w + x] = 255;
    }
  }
}

function softenMask(mask: Uint8Array, w: number, h: number): Uint8Array {
  return new Uint8Array(
    blurMask(new Uint8ClampedArray(mask), w, h, Math.max(1, Math.round(Math.min(w, h) * 0.006))),
  );
}

function addSmileLines(mask: Uint8Array, lm: Point[] | null, w: number, h: number): boolean {
  const leftWing = landmarkPixel(lm, 220, w, h);
  const rightWing = landmarkPixel(lm, 326, w, h);
  const leftMouth = landmarkPixel(lm, 61, w, h);
  const rightMouth = landmarkPixel(lm, 291, w, h);
  if (!leftWing || !rightWing || !leftMouth || !rightMouth) return false;

  const fw = Math.hypot(rightWing.x - leftWing.x, rightWing.y - leftWing.y);
  const width = fw * 0.16;
  strokeLineMask(mask, w, h, leftWing.x, leftWing.y, leftMouth.x, leftMouth.y, width);
  strokeLineMask(mask, w, h, rightWing.x, rightWing.y, rightMouth.x, rightMouth.y, width);
  return true;
}

function applySmoothedMask(
  img: ImageData,
  blurred: ImageData | null,
  mask: Uint8Array,
  amount: number,
  lift: number,
  w: number,
  h: number,
): void {
  const data = img.data;
  const blurData = blurred?.data;
  const pixelCount = Math.min(w * h, mask.length, Math.floor(data.length / 4));

  for (let i = 0; i < pixelCount; i++) {
    const t = amount * (mask[i] / 255);
    if (t <= 0) continue;
    const offset = i * 4;
    for (let channel = 0; channel < 3; channel++) {
      const value = data[offset + channel];
      const base = blurData && offset + channel < blurData.length ? blurData[offset + channel] : value;
      data[offset + channel] = clamp255(value + (base - value) * 0.85 * t + (255 - value) * lift * t);
    }
  }
}

export function applyBeautyExtras(
  img: ImageData,
  blurred: ImageData | null,
  skinMask: Uint8ClampedArray,
  w: number,
  h: number,
  lm: Point[] | null,
  beauty: BeautyState,
): void {
  if (w <= 0 || h <= 0) return;
  const pixelCount = Math.min(w * h, skinMask.length, Math.floor(img.data.length / 4));

  // VÒNG 19 — giảm cường độ rosy trên da tối (đo: da sáng faceLum=0.578 -> diff toàn ảnh 3.34;
  // da tối faceLum=0.352 -> diff 8.05, gấp 2.4 lần). Factor = clamp(faceLum/0.58, 0.35, 1):
  // da sáng ~1.0 (không đổi), da tối ~0.61 -> diff tối dự kiến ~4.9.
  // VÒNG 29 (F4): factor tuyến tính còn lệch 1.47× (tối 3.67 vs sáng 2.50, đo lại bằng harness V29).
  // Sweep rosy trên da tối tuyến tính (diff/đơn vị ≈ 3.66) và rosy 0.68 cân bằng đúng với da sáng
  // (2.49 ≈ 2.50) -> factor cần 0.607×0.68 = 0.413 tại faceLum 0.353; luật lũy thừa (L/0.58)^1.8
  // cho 0.409 tại L=0.353 và 0.994 tại L=0.578 (sáng không đổi). Floor 0.35 giữ nguyên.
  // VÒNG 31: khi lm=null, fallback sang meanCentralSkinLuminance (cửa sổ trung tâm bbox skin mask, >=20 px da).
  // KHÔNG dùng lum da toàn cục vì nhiễm vật sáng ở rìa ảnh (khăn sáng -> lum 0.470 vs 0.353, factor 0.684 — V29 đã đo và từ chối).
  // lm là landmark đã transform theo crop/xoay.
  if (beauty.rosy > 0.001) {
    const data = img.data;
    const rosyFaceLum = lm ? meanFaceLuminance(img.data, skinMask, w, h, lm) : meanCentralSkinLuminance(img.data, skinMask, w, h);
    const rosyFactor = rosyFaceLum >= 0 ? Math.min(1, Math.max(0.35, Math.pow(rosyFaceLum / 0.58, 1.8))) : 1;
    for (let i = 0; i < pixelCount; i++) {
      const k = beauty.rosy * (skinMask[i] / 255) * 0.38 * rosyFactor;
      if (k <= 0) continue;
      const offset = i * 4;
      const r = data[offset];
      data[offset] = clamp255(r + (255 - r) * k + 6 * k);
      data[offset + 1] = clamp255(data[offset + 1] + (158 - data[offset + 1]) * k);
      data[offset + 2] = clamp255(data[offset + 2] + (170 - data[offset + 2]) * k);
    }
  }

  if (beauty.nasolabial > 0.001) {
    const mask = new Uint8Array(w * h);
    if (addSmileLines(mask, lm, w, h)) {
      applySmoothedMask(img, blurred, softenMask(mask, w, h), beauty.nasolabial, 0.22, w, h);
    }
  }

  if (beauty.wrinkle > 0.001 && lm) {
    const mask = new Uint8Array(w * h);
    let hasMask = false;
    const facePoints: PixelPoint[] = [];
    for (let i = 0; i < lm.length; i++) {
      const point = lm[i];
      if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) {
        facePoints.push({ x: point.x * w, y: point.y * h });
      }
    }

    if (facePoints.length > 0) {
      let minY = facePoints[0].y;
      let maxY = facePoints[0].y;
      for (const point of facePoints) {
        minY = Math.min(minY, point.y);
        maxY = Math.max(maxY, point.y);
      }
      const fh = maxY - minY;
      const forehead = landmarkPolygon(lm, FACE_OVAL_TOP_INDICES, w, h);
      const leftBrow = landmarkPolygon(lm, LEFT_EYEBROW_INDICES.slice(0, 5), w, h);
      const rightBrow = landmarkPolygon(lm, RIGHT_EYEBROW_INDICES.slice(0, 5), w, h);

      if (fh > 0 && forehead && leftBrow && rightBrow) {
        const polygon: PixelPoint[] = [...forehead];
        for (const point of leftBrow) polygon.push({ x: point.x, y: point.y - fh * 0.045 });
        for (let i = rightBrow.length - 1; i >= 0; i--) {
          const point = rightBrow[i];
          polygon.push({ x: point.x, y: point.y - fh * 0.045 });
        }
        fillPolygonMask(mask, w, h, polygon);
        hasMask = true;
      }
    }

    for (const [eyeA, eyeB, eyeU, eyeL] of [[33, 133, 159, 145], [263, 362, 386, 374]] as const) {
      const outer = landmarkPixel(lm, eyeA, w, h);
      const inner = landmarkPixel(lm, eyeB, w, h);
      const upper = landmarkPixel(lm, eyeU, w, h);
      const lower = landmarkPixel(lm, eyeL, w, h);
      if (!outer || !inner || !upper || !lower) continue;

      const eyeW = Math.hypot(inner.x - outer.x, inner.y - outer.y);
      const eyeH = Math.abs(lower.y - upper.y);
      const direction = outer.x < inner.x ? -1 : 1;
      fillEllipseMask(mask, w, h, outer.x + direction * eyeW * 0.5, outer.y + eyeH * 0.25, eyeW * 0.55, Math.max(eyeH * 1.2, 2));
      hasMask = true;
    }

    hasMask = addSmileLines(mask, lm, w, h) || hasMask;
    if (hasMask) applySmoothedMask(img, blurred, softenMask(mask, w, h), beauty.wrinkle, 0.22, w, h);
  }

  // VÒNG 39 (F2) — cổng miệng khép: chỉ trắng răng khi miệng thật sự mở.
  // Miệng khép thì đa giác môi-trong suy biến thành đường mảnh (cao 1–3px do
  // nhiễu landmark) — không có răng lộ ra, làm trắng sẽ tẩy sáng đường khép
  // môi (đo bằng harness V39: openPx=1 đổi pixel, meanAbsDiff toàn ảnh 0,0311).
  // Độ mở = |y(14) − y(13)| (giữa môi-trong trên/dưới), chuẩn hoá theo bề rộng
  // miệng |x(308) − x(78)| để không phụ thuộc cỡ ảnh: miệng cười mở tỉ lệ
  // ~0,2–0,5, miệng khép ~0–0,02 (nhiễu landmark) → ngưỡng 0,05 nằm giữa.
  // (Chỉ cổng khối răng — KHÔNG return sớm để khối iris bên dưới vẫn chạy.)
  const lipUpper = landmarkPixel(lm, 14, w, h);
  const lipLower = landmarkPixel(lm, 13, w, h);
  const lipLeft = landmarkPixel(lm, 78, w, h);
  const lipRight = landmarkPixel(lm, 308, w, h);
  const mouthOpen =
    lipUpper && lipLower && lipLeft && lipRight
      ? Math.abs(lipLower.y - lipUpper.y) /
        Math.max(1, Math.hypot(lipRight.x - lipLeft.x, lipRight.y - lipLeft.y))
      : 0;
  if (beauty.teeth > 0.001 && mouthOpen >= 0.05) {
    const polygon = landmarkPolygon(lm, LIP_INNER_INDICES, w, h);
    if (polygon) {
      const mask = new Uint8Array(w * h);
      fillPolygonMask(mask, w, h, polygon);
      const softMask = softenMask(mask, w, h);
      const data = img.data;
      const limit = Math.min(w * h, softMask.length, Math.floor(data.length / 4));

      for (let i = 0; i < limit; i++) {
        const t = beauty.teeth * (softMask[i] / 255);
        if (t <= 0) continue;
        const offset = i * 4;
        const r = data[offset];
        const g = data[offset + 1];
        const b = data[offset + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const k = 0.85 * t;
        data[offset] = clamp255(luma + (r - luma) * (1 - k) + (255 - r) * 0.30 * t);
        data[offset + 1] = clamp255(luma + (g - luma) * (1 - k) + (255 - g) * 0.30 * t);
        data[offset + 2] = clamp255(luma + (b - luma) * (1 - k) + (255 - b) * 0.30 * t);
      }
    }
  }

  if (beauty.iris > 0.001) {
    const mask = new Uint8Array(w * h);
    let hasMask = false;
    for (const indices of [LEFT_IRIS_INDICES, RIGHT_IRIS_INDICES]) {
      const points = landmarkPolygon(lm, indices, w, h);
      if (!points) continue;

      let cx = 0;
      let cy = 0;
      for (const point of points) {
        cx += point.x;
        cy += point.y;
      }
      cx /= points.length;
      cy /= points.length;

      let radius = 0;
      for (const point of points) radius += Math.hypot(point.x - cx, point.y - cy);
      radius = (radius / points.length) * 1.05;
      if (radius > 0) {
        fillEllipseMask(mask, w, h, cx, cy, radius, radius);
        hasMask = true;
      }
    }

    if (hasMask) {
      const softMask = softenMask(mask, w, h);
      const data = img.data;
      const limit = Math.min(w * h, softMask.length, Math.floor(data.length / 4));
      for (let i = 0; i < limit; i++) {
        const t = beauty.iris * (softMask[i] / 255);
        if (t <= 0) continue;
        const offset = i * 4;
        const r = data[offset];
        const g = data[offset + 1];
        const b = data[offset + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const k = 0.6 * t;
        const br = luma + (r - luma) * 1.45;
        const bg = luma + (g - luma) * 1.45;
        const bb = luma + (b - luma) * 1.45;
        data[offset] = clamp255(r + (br - r) * k + (r - 128) * 0.18 * t);
        data[offset + 1] = clamp255(g + (bg - g) * k + (g - 128) * 0.18 * t);
        data[offset + 2] = clamp255(b + (bb - b) * k + (b - 128) * 0.18 * t);
      }
    }
  }
}

function boxBlurFloat(src: Float32Array, W: number, H: number, radius: number): Float32Array {
  const horizontal = new Float32Array(src.length);
  const result = new Float32Array(src.length);
  if (W <= 0 || H <= 0) return result;

  const diameter = radius * 2 + 1;
  for (let y = 0; y < H; y++) {
    const row = y * W;
    let sum = 0;
    for (let offset = -radius; offset <= radius; offset++) {
      const x = Math.max(0, Math.min(W - 1, offset));
      sum += src[row + x];
    }
    for (let x = 0; x < W; x++) {
      horizontal[row + x] = sum / diameter;
      const removeX = Math.max(0, Math.min(W - 1, x - radius));
      const addX = Math.max(0, Math.min(W - 1, x + radius + 1));
      sum += src[row + addX] - src[row + removeX];
    }
  }

  for (let x = 0; x < W; x++) {
    let sum = 0;
    for (let offset = -radius; offset <= radius; offset++) {
      const y = Math.max(0, Math.min(H - 1, offset));
      sum += horizontal[y * W + x];
    }
    for (let y = 0; y < H; y++) {
      result[y * W + x] = sum / diameter;
      const removeY = Math.max(0, Math.min(H - 1, y - radius));
      const addY = Math.max(0, Math.min(H - 1, y + radius + 1));
      sum += horizontal[addY * W + x] - horizontal[removeY * W + x];
    }
  }
  return result;
}

/** VÒNG 31 — lum da trung bình trong cửa sổ trung tâm của bbox skinMask (fallback khi lm=null).
 * Chỉ quét [cx ± 0.25*bw] × [cy ± 0.30*bh] của bbox da (mask >= 90) để tránh nhiễm vật sáng ở rìa ảnh;
 * trả -1 nếu không có pixel da hoặc cửa sổ trung tâm có < 20 pixel da (phía gọi rơi về factor=1). */
function meanCentralSkinLuminance(
  data: Uint8ClampedArray,
  skinMask: Uint8ClampedArray,
  w: number,
  h: number,
): number {
  if (w <= 0 || h <= 0) return -1;
  const limit = Math.min(w * h, skinMask.length, Math.floor(data.length / 4));
  if (limit < 20) return -1;

  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    if (row >= limit) break;
    const xEnd = Math.min(w, limit - row);
    for (let x = 0; x < xEnd; x++) {
      if (skinMask[row + x] >= 90) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return -1;

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const x0 = Math.max(minX, Math.ceil(cx - 0.25 * bw));
  const x1 = Math.min(maxX, Math.floor(cx + 0.25 * bw));
  const y0 = Math.max(minY, Math.ceil(cy - 0.30 * bh));
  const y1 = Math.min(maxY, Math.floor(cy + 0.30 * bh));

  let sumLum = 0;
  let count = 0;
  for (let y = y0; y <= y1; y++) {
    const row = y * w;
    if (row >= limit) break;
    const xEnd = Math.min(x1 + 1, limit - row);
    for (let x = x0; x < xEnd; x++) {
      const idx = row + x;
      if (skinMask[idx] >= 90) {
        const offset = idx * 4;
        sumLum += (0.299 * data[offset] + 0.587 * data[offset + 1] + 0.114 * data[offset + 2]) / 255;
        count++;
      }
    }
  }
  return count >= 20 ? sumLum / count : -1;
}

/** VÒNG 19 — lum da trung bình trong ellipse mặt (đo từ mask da YCbCr).
 * Dùng để thích ứng ngưỡng detector mụn + cường độ rosy theo độ sáng da.
 * Trả -1 nếu không đủ landmark hoặc không có pixel da trong ellipse. */
function meanFaceLuminance(
  data: Uint8ClampedArray,
  skinMask: Uint8ClampedArray,
  w: number,
  h: number,
  lm: Point[],
): number {
  if (!lm || !lm[234] || !lm[454] || !lm[10] || !lm[152]) return -1;
  const ex = ((lm[234].x + lm[454].x) / 2) * w;
  const ey = ((lm[10].y + lm[152].y) / 2) * h;
  const erx = (Math.abs(lm[454].x - lm[234].x) / 2) * 0.9 * w;
  const ery = (Math.abs(lm[152].y - lm[10].y) / 2) * 0.9 * h;
  if (erx <= 0 || ery <= 0) return -1;
  let sumLum = 0;
  let count = 0;
  for (let y = 0; y < h; y++) {
    const dy = (y + 0.5 - ey) / ery;
    const dy2 = dy * dy;
    if (dy2 > 1) continue;
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - ex) / erx;
      if (dx * dx + dy2 <= 1) {
        const idx = y * w + x;
        if (skinMask[idx] >= 90) {
          const offset = idx * 4;
          sumLum += (0.299 * data[offset] + 0.587 * data[offset + 1] + 0.114 * data[offset + 2]) / 255;
          count++;
        }
      }
    }
  }
  return count > 0 ? sumLum / count : -1;
}

/** VÒNG 19 — giãn mask da (pixel được nhận nếu có da trong bán kính Chebyshev).
 * Nốt tối trên da tối tự rớt khỏi gate YCbCr (r<45) nên cần giãn để chấm điểm. */
function dilateSkinMask(mask: Uint8ClampedArray, w: number, h: number, radius: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const minY = Math.max(0, y - radius);
    const maxY = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      const minX = Math.max(0, x - radius);
      const maxX = Math.min(w - 1, x + radius);
      let found = false;
      for (let ny = minY; ny <= maxY && !found; ny++) {
        for (let nx = minX; nx <= maxX; nx++) {
          if (mask[ny * w + nx] > 0) {
            found = true;
            break;
          }
        }
      }
      if (found) out[y * w + x] = 1;
    }
  }
  return out;
}

/** VÒNG 40 (F7) — Mole retaining (Meitu W O5): giữ nốt ruồi khi làm mịn/quét mụn.
 * Đây là HEURISTIC hình học + màu sắc, KHÔNG phải AI nhận diện nốt ruồi:
 * nốt ruồi điển hình = đốm tối TRUNG TÍNH (ít đỏ), TRÒN/ĐẶC, tương phản tối cao
 * so với da nền; mụn thường đỏ hơn (redExcess cao) và/hoặc méo mó, ít đặc.
 * Giới hạn đã biết (đo bằng harness verify-v40-f7): nốt ruồi nâu đỏ (redExcess
 * cao như mụn) sẽ bị nhầm là mụn; mụn thâm đã lành (ít đỏ, tròn, tối) sẽ bị
 * nhầm là nốt ruồi. Hai ca biên này chỉ xử lý được bằng cách người dùng chạm
 * đánh dấu/bỏ đánh dấu thủ công (toggleMoleMark + state.moles) — xem ghi chú
 * trong panel Làm đẹp. Ngưỡng dưới đây đo trên ảnh tổng hợp thang 320px. */
export interface MoleFeatures {
  /** Diện tích component (pixel, thang 320). */
  area: number;
  /** Tỉ lệ cạnh bbox dài/ngắn (1 = tròn). */
  aspect: number;
  /** Độ đặc: area / (bw*bh) (đĩa tròn ≈ 0,78; đốm tối nhỏ chỉ chấm điểm
   * được ở vành vì skinMask tâm < 90 nên fill có thể xuống ~0,3). */
  fill: number;
  /** Độ tối trung bình so với da nền xung quanh (0..1, đã chuẩn hoá). */
  meanDarkExcess: number;
  /** Độ đỏ TUYỆT ĐỐI trung bình của đốm, (R-(G+B)/2)/255 — KHÔNG trừ nền:
   * da nền vốn đỏ hơn cả mụn lẫn nốt ruồi theo công thức redExcess của
   * detector (đỏ trừ blur nền ≈ 0 cho cả hai) nên excess không tách được;
   * tỉ lệ đỏ/tối mới tách được (mụn đỏ [92,50,41]: 0,182/0,44 ≈ 0,41;
   * nốt ruồi nâu [75,52,44]: 0,106/0,45 ≈ 0,24 — đo thật, harness F7-3). */
  meanRed: number;
}

export function isMoleLike(f: MoleFeatures): boolean {
  return (
    f.area >= 8 &&
    f.aspect <= 1.5 &&
    f.fill >= 0.3 &&
    f.meanDarkExcess >= 0.15 &&
    f.meanRed <= 0.15 &&
    f.meanRed <= 0.3 * f.meanDarkExcess
  );
}

export interface DetectBlemishOptions {
  /** BẬT (mặc định) = bỏ qua component giống nốt ruồi + nốt người dùng đánh dấu. */
  protectMoles?: boolean;
  /** Nốt ruồi người dùng đánh dấu (toạ độ chuẩn hoá 0..1, như Spot). */
  userMoles?: readonly Spot[];
}

/** Chạm đánh dấu/bỏ đánh dấu 1 nốt ruồi (toạ độ chuẩn hoá 0..1).
 * Trả danh sách mới + removed=true nếu chạm trúng nốt đã đánh dấu. */
export function toggleMoleMark(
  moles: readonly Spot[],
  p: { x: number; y: number },
  r: number,
): { moles: Spot[]; removed: boolean } {
  const cx = Math.min(1, Math.max(0, p.x));
  const cy = Math.min(1, Math.max(0, p.y));
  const radius = Math.min(0.1, Math.max(0.005, r));
  const hit = moles.findIndex((m) => Math.hypot(m.x - cx, m.y - cy) <= Math.max(m.r, radius) + 0.01);
  if (hit >= 0) {
    return { moles: moles.filter((_, i) => i !== hit), removed: true };
  }
  if (moles.length >= 100) return { moles: [...moles], removed: false };
  return { moles: [...moles, { x: cx, y: cy, r: radius }], removed: false };
}

/** Loại khỏi danh sách chấm xoá mọi spot nằm trong vùng 1 nốt ruồi đã đánh dấu. */
export function excludeMoleSpots(spots: readonly Spot[], moles: readonly Spot[]): Spot[] {
  if (!moles.length) return [...spots];
  return spots.filter(
    (s) => !moles.some((m) => Math.hypot(s.x - m.x, s.y - m.y) <= m.r + s.r + 0.005),
  );
}
/** Component tối trên da (mụn/nốt ruồi tiềm năng) ở thang phân tích 320px,
 * kèm pixel thuộc component để vẽ mask. Dùng chung cho detectBlemishes (V19–V40)
 * và buildMoleProtectMask (V41) để hai đường xài đúng một phép phân loại. */
interface BlemishComponent {
  /** Tâm component, pixel thang 320 (đã làm tròn, như detect cũ). */
  x: number;
  y: number;
  /** Tâm chuẩn hoá 0..1 (chưa làm tròn) — để so trùng nốt user-marked. */
  cxN: number;
  cyN: number;
  peak: number;
  features: MoleFeatures;
  /** Chỉ số pixel thuộc component trong lưới W×H thang 320. */
  pixels: Int32Array;
}

/** Phân tích component tối trên da (toàn bộ logic V19–V40 của detectBlemishes,
 * KHÔNG lọc nốt ruồi — việc phân loại do caller quyết định). Trả null nếu
 * ảnh quá nhỏ. `lm` bắt buộc (không null) vì cổng ellipse mặt + loại mắt/môi
 * đều cần landmark, giống detect gốc. */
function analyzeBlemishComponents(img: ImageData, lm: Point[]): { W: number; H: number; components: BlemishComponent[] } | null {
  const sourceW = img.width;
  const sourceH = img.height;
  if (!lm || sourceW < 2 || sourceH < 2) return null;

  const scale = 320 / Math.max(sourceW, sourceH);
  const W = Math.max(1, Math.round(sourceW * scale));
  const H = Math.max(1, Math.round(sourceH * scale));
  if (W < 2 || H < 2) return null;

  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    const sourceY = Math.min(sourceH - 1, Math.floor((y + 0.5) * sourceH / H));
    for (let x = 0; x < W; x++) {
      const sourceX = Math.min(sourceW - 1, Math.floor((x + 0.5) * sourceW / W));
      const sourceOffset = (sourceY * sourceW + sourceX) * 4;
      const targetOffset = (y * W + x) * 4;
      data[targetOffset] = img.data[sourceOffset];
      data[targetOffset + 1] = img.data[sourceOffset + 1];
      data[targetOffset + 2] = img.data[sourceOffset + 2];
      data[targetOffset + 3] = img.data[sourceOffset + 3];
    }
  }

  const skinMask = buildSkinMask(data, W, H);
  // VÒNG 52 (F1): bản sao mask để chấm điểm — lấp lỗ hổng TRƯỚC khi loại
  // mắt/mày/môi (xem fillSkinMaskHoles). faceLum vẫn đo trên mask gốc
  // (không lấp) để vùng tối lớn trên da tối không kéo lum xuống.
  const scoreSkinMask = new Uint8ClampedArray(skinMask);
  fillSkinMaskHoles(scoreSkinMask, W, H);
  for (const indices of [LEFT_EYE_INDICES, RIGHT_EYE_INDICES, LEFT_EYEBROW_INDICES, RIGHT_EYEBROW_INDICES, LIPS_OUTER_INDICES]) {
    const polygon = landmarkPolygon(lm, indices, W, H);
    if (!polygon) continue;
    const exclusion = new Uint8Array(W * H);
    fillPolygonMask(exclusion, W, H, polygon);
    for (let i = 0; i < skinMask.length; i++) {
      if (exclusion[i] > 0) {
        skinMask[i] = 0;
        scoreSkinMask[i] = 0;
      }
    }
  }

  // VÒNG 19 — thích ứng ngưỡng theo độ sáng da (đo bằng harness browser trên 2 ảnh thật):
  // - Da sáng (faceLum ~0.578): skinMask tại tâm nốt >=90, darkExcess 0.24-0.31 -> giữ nguyên hành vi gốc.
  // - Da tối (faceLum ~0.352): skinMask tại tâm nốt [82,0,0,0,0,0] (5/6 bằng 0), darkExcess nốt
  //   0.10-0.18 (vượt gate tối 0.05 nhưng dưới peak 0.25) -> mù với ngưỡng gốc (0/6).
  // - Probe v5: mask giãn (Chebyshev 3px thang 320) + scale ngưỡng theo faceLum/0.58 + diện tích
  //   component 70..200 -> da tối 0/6 -> 3/6, ảnh sạch false+ 4 -> 1; da sáng không đổi.
  // - VÒNG 29 (F3): hạ diện tích tối thiểu adaptive 70 -> 25 (nốt r=6 ~28px², r=8 ~50px² ở thang 320;
//   trước đây 0/6 ở r<=8 trên da tối). Không dùng ngưỡng peak để tách vì nhiễu sạch da tối có peak 0.275
//   cao hơn nốt thật (0.156-0.187) — chỉ đo lại số nốt giả sau khi hạ ngưỡng.
// - VÒNG 31: đã dùng blur đa thang (W*0.03 + W*0.12) và nới cap diện tích adaptive 200 -> 500 để bắt nốt lớn (r>=14).
  const faceLum = meanFaceLuminance(data, skinMask, W, H, lm);
  const adaptive = faceLum >= 0 && faceLum < 0.5;
  const thrScale = adaptive ? Math.min(1, Math.max(0.4, faceLum / 0.58)) : 1;
  // VÒNG 52 (F1): scoreMask giãn từ mask đã lấp lỗ (scoreSkinMask), không
  // phải mask gốc — tâm đĩa nốt tối lớn mới được chấm điểm.
  const scoreMask = adaptive ? dilateSkinMask(scoreSkinMask, W, H, 3) : null;

  // VÒNG 29 (F3) — cổng ellipse mặt: chỉ nhận component có đỉnh nằm trong ellipse mặt
  // (cùng công thức tâm/bán trục với meanFaceLuminance: tâm = trung điểm 234/454 và 10/152,
  // bán trục = nửa khoảng cách ×0.9). Đo V29: 3/4 nốt giả trên ảnh sạch da tối nằm NGOÀI ellipse
  // (mép ảnh/khăn trùm đầu), cả 6 vị trí nốt thật đều nằm trong. Mụn ngoài mặt (cổ) không còn
  // quét được — đúng phạm vi tính năng (quét mụn TRÊN MẶT). Không đủ 4 landmark thì bỏ cổng.
  const e234 = lm[234];
  const e454 = lm[454];
  const e10 = lm[10];
  const e152 = lm[152];
  const faceEllipse =
    e234 && e454 && e10 && e152 && Math.abs(e454.x - e234.x) > 0 && Math.abs(e152.y - e10.y) > 0
      ? {
          cx: ((e234.x + e454.x) / 2) * W,
          cy: ((e10.y + e152.y) / 2) * H,
          rx: (Math.abs(e454.x - e234.x) / 2) * 0.9 * W,
          ry: (Math.abs(e152.y - e10.y) / 2) * 0.9 * H,
        }
      : null;

  const pixelCount = W * H;
  const lum = new Float32Array(pixelCount);
  const red = new Float32Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    lum[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    red[i] = (r - (g + b) / 2) / 255;
  }

  // VÒNG 31 — blur đa thang (W*0.03 + W*0.12) giữ darkExcess/redExcess ở tâm nốt lớn (r=14-18px).
  const radius = Math.max(2, Math.round(W * 0.03));
  const radiusLarge = Math.max(radius + 1, Math.round(W * 0.12));
  const blurLum = boxBlurFloat(lum, W, H, radius);
  const blurRed = boxBlurFloat(red, W, H, radius);
  const blurLumLarge = boxBlurFloat(lum, W, H, radiusLarge);
  const blurRedLarge = boxBlurFloat(red, W, H, radiusLarge);
  const score = new Float32Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    if (adaptive ? scoreMask![i] !== 1 : skinMask[i] < 90) continue;
    const darkExcess = Math.max(blurLum[i] - lum[i], blurLumLarge[i] - lum[i]);
    if (darkExcess < 0.05 * thrScale) continue;
    const redExcess = Math.max(0, Math.max(red[i] - blurRed[i], red[i] - blurRedLarge[i]));
    const value = darkExcess + redExcess * 0.6;
    if (value > 0.09 * thrScale) score[i] = value;
  }

  const noseTip = landmarkPixel(lm, 1, W, H);
  const leftWing = landmarkPixel(lm, 220, W, H);
  const rightWing = landmarkPixel(lm, 326, W, H);
  if (noseTip && leftWing && rightWing) {
    const zoneRadius = 0.6 * Math.hypot(rightWing.x - leftWing.x, rightWing.y - leftWing.y);
    const minX = Math.max(0, Math.floor(noseTip.x - zoneRadius));
    const maxX = Math.min(W - 1, Math.ceil(noseTip.x + zoneRadius));
    const minY = Math.max(0, Math.floor(noseTip.y - zoneRadius));
    const maxY = Math.min(H - 1, Math.ceil(noseTip.y + zoneRadius));
    const radiusSquared = zoneRadius * zoneRadius;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x + 0.5 - noseTip.x;
        const dy = y + 0.5 - noseTip.y;
        if (dx * dx + dy * dy <= radiusSquared) score[y * W + x] = 0;
      }
    }
  }

  const visited = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);
  const components: BlemishComponent[] = [];
  const threshold = 0.20 * thrScale;

  for (let start = 0; start < pixelCount; start++) {
    if (visited[start] || score[start] < threshold) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visited[start] = 1;
    let area = 0;
    let sumScore = 0;
    let sumDark = 0;
    let sumRed = 0;
    let sumX = 0;
    let sumY = 0;
    let minX = W;
    let maxX = -1;
    let minY = H;
    let maxY = -1;
    let peak = 0;
    const pixels: number[] = [];

    while (head < tail) {
      const index = queue[head++];
      const x = index % W;
      const y = Math.floor(index / W);
      const value = score[index];
      area++;
      pixels.push(index);
      sumScore += value;
      // VÒNG 40 (F7): tích luỹ đặc trưng nốt ruồi — darkExcess như score
      // (max 2 thang blur); red lấy TUYỆT ĐỐI (xem MoleFeatures).
      sumDark += Math.max(blurLum[index]! - lum[index]!, blurLumLarge[index]! - lum[index]!);
      sumRed += red[index]!;
      sumX += x;
      sumY += y;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      if (value > peak) {
        peak = value;
      }

      const neighbors = [x > 0 ? index - 1 : -1, x + 1 < W ? index + 1 : -1, y > 0 ? index - W : -1, y + 1 < H ? index + W : -1];
      for (const neighbor of neighbors) {
        if (neighbor >= 0 && !visited[neighbor] && score[neighbor] >= threshold) {
          visited[neighbor] = 1;
          queue[tail++] = neighbor;
        }
      }
    }

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const aspect = Math.max(bw, bh) / Math.min(bw, bh);
    const centroidX = sumX / area;
    const centroidY = sumY / area;
    const dxn = faceEllipse ? (centroidX + 0.5 - faceEllipse.cx) / faceEllipse.rx : 0;
    const dyn = faceEllipse ? (centroidY + 0.5 - faceEllipse.cy) / faceEllipse.ry : 0;
    const inFace = !faceEllipse || dxn * dxn + dyn * dyn <= 1;
    // VÒNG 53 (F1): nhánh OR theo KHỐI LƯỢNG score (mass = sumScore, tổng
    // score trên toàn component — đại lượng TUYỆT ĐỐI, không phải cổng tỉ lệ
    // kiểu V51): component qua cổng nếu mean/peak >= 0,70 HOẶC sumScore >= 20.
    // Đo thật V53 (probe browser, 2 ảnh thật + 12 sweep): khối lượng nhiễu
    // lớn nhất = 12,7 (mọi comp sạch + comp thừa trên ảnh cấy nốt), khối
    // lượng nốt thật nhỏ nhất ở r14+ = 32,6 — ngưỡng 20 ≈ trung bình nhân
    // sqrt(12,7*32,6) = 20,3, nằm giữa khoảng tách. si0 r18 tối có mass
    // 61,0 (0,702*0,305*285) nên qua nhánh mass với biên 3,05x — meanRatio
    // của nó có tụt tới ~0,23 mới rớt (trước đây biên chỉ 0,002 so với
    // cổng 0,70). hotRatio KHÔNG tách được (si0 0,211 thấp nhất trong các
    // nốt thật, comp sạch 0,157-0,692 — chồng nhau hoàn toàn). Nhánh này
    // KHÔNG đổi bất kỳ số đo nào hiện tại (mọi nốt thật đã qua cổng
    // meanRatio; comp sạch duy nhất rớt chỉ vì meanRatio có fill 0,27 nên
    // cổng fill ở detect vẫn chặn) — nó chỉ nới biên chống giòn cho si0.
    // VÒNG 53 (F1): diện tích tối thiểu adaptive 25 -> 12 (chỉ đường da tối;
    // đường da sáng giữ 10). Đo thật V53 (probe browser, 2 ảnh thật): đĩa nốt
    // r4 tối chỉ area 12-16 nên rớt hết (0/6, lý do DUY NHẤT area<min);
    // đĩa r4 ở thang 320 có r=2px, diện tích hình học pi*2^2 = 12,6 — ngưỡng
    // 12 = làm tròn xuống diện tích đĩa nhỏ nhất cần thấy. Chi phí đo được:
    // ảnh sạch tối chỉ có ĐÚNG 1 comp area 12-24 rớt duy nhất vì area<min
    // (area 14, fill 0,56) và nó là moleLike nên detect vẫn lọc — 0 nốt giả
    // mới; ảnh sạch sáng có 0 comp như vậy (min sáng đã là 10). Min 10 thì
    // cũng cứu 4/6 nhưng thêm 1 nốt giả sạch tối (area 10, fill 0,56, không
    // phải mole) nên 12 tốt hơn 10. Kỳ vọng: tối r4 0/6 -> 4/6 (si3/si5 vẫn
    // bị lọc nốt ruồi — xem isMoleLike, không đụng tới).
    // Lần 1: sạch sáng/tối còn 1/0 nốt giả, nhưng tối r18 và sáng r11/r8 chỉ đạt 4/6.
    // Thử nới mean/peak từ 0.8 xuống 0.75 để phục hồi recall; cần kiểm chứng lại ảnh sạch và sweep.
    // VÒNG 52 (F1): nới tiếp 0.75 -> 0.70. Lý do đo được (KHÔNG phải cổng
    // hotRatio/coreRatio kiểu V51): đĩa nốt r18 tối si0 (0.438,0.288) đã
    // thành hình đúng sau khi lấp lỗ (area 285, fill 0.63, aspect 1.39, phủ
    // 242px đĩa) nhưng mean/peak = 0.702 — đĩa lớn vắt qua vùng sáng/tối
    // nên score không đều (tâm 0.208, vành 0.278). Hạ xuống 0.70 chỉ nhận
    // thêm đúng 1 comp giả trên ảnh sạch sáng (fill 0.57, meanRatio 0.705)
    // và 0 comp giả trên ảnh sạch tối (5 comp meanRatio 0.72-0.75 đều có
    // fill < 0.5 nên cổng fill ở detectBlemishes chặn hết) — đo thật V52.
    // Biên rất mỏng (si0 0.702 so với cổng 0.70): nếu điều phối viên không
    // đồng ý thì revert riêng dòng này, điều kiện nhận vẫn đạt ở r18 5/6.
    if (area >= (adaptive ? 12 : 10) && area <= (adaptive ? 500 : Infinity) && aspect <= 2.2 && peak >= 0.25 * thrScale && inFace && (sumScore / area >= peak * 0.7 || sumScore >= 20)) {
      const features: MoleFeatures = {
        area,
        aspect,
        fill: area / (bw * bh),
        meanDarkExcess: sumDark / area,
        meanRed: sumRed / area,
      };
      // VÒNG 41 (F7): KHÔNG lọc ở đây — phân loại nốt ruồi (isMoleLike /
      // user-marked) do caller quyết định: detectBlemishes lọc khi quét mụn,
      // buildMoleProtectMask giữ khi làm mịn da.
      const centroidXN = (centroidX + 0.5) / W;
      const centroidYN = (centroidY + 0.5) / H;
      components.push({
        x: Math.round(centroidX),
        y: Math.round(centroidY),
        cxN: centroidXN,
        cyN: centroidYN,
        peak,
        features,
        pixels: Int32Array.from(pixels),
      });
    }
  }

  return { W, H, components };
}

export function detectBlemishes(img: ImageData, lm: Point[] | null, maxSpots = 24, opts: DetectBlemishOptions = {}): Spot[] {
  const sourceW = img.width;
  const sourceH = img.height;
  if (!lm || sourceW < 2 || sourceH < 2 || maxSpots <= 0) return [];
  // VÒNG 41 (F7): phân tích component dùng chung với buildMoleProtectMask —
  // hành vi lọc dưới đây giữ nguyên V40.
  const analysis = analyzeBlemishComponents(img, lm);
  if (!analysis) return [];
  const { W, H, components } = analysis;
  const protectMoles = opts.protectMoles !== false;
  const userMoles = opts.userMoles ?? [];

  // VÒNG 52 (F1): chỉ giữ component ĐẶC (fill = area/(bw*bh) >= 0,5) khi quét
  // mụn — nốt thật là đĩa đặc, còn nhiễu là mảnh vụn rìa bóng tối (fill thấp).
  // Đo thật V52 (lấp lỗ D=8): 65 component nốt thật khớp trong 20px có fill
  // thấp nhất 0,56 (đĩa r6 tối si0; đĩa r4 sáng 0,81); 5 component giả trên
  // 2 ảnh sạch có fill cao nhất 0,46 — ngưỡng 0,5 nằm giữa khoảng tách.
  // Đặt ở detectBlemishes (không đặt trong analyze) để buildMoleProtectMask
  // vẫn thấy nốt ruồi fill thấp (isMoleLike chỉ cần fill >= 0,3) — bảo vệ
  // nốt ruồi khi làm mịn da không đổi.
  // VÒNG 40 (F7): protect BẬT → bỏ qua component giống nốt ruồi
  // (heuristic isMoleLike) và component trùng nốt người dùng đánh dấu.
  const kept: BlemishComponent[] = [];
  for (const c of components) {
    if (c.features.fill < 0.5) continue;
    const userMarked = componentOverlapsUserMole(c, userMoles, W, H);
    if (!protectMoles || (!isMoleLike(c.features) && !userMarked)) kept.push(c);
  }

  kept.sort((a, b) => b.peak - a.peak);
  const spots: Spot[] = [];
  const minDist = Math.max(4, W * 0.02);
  const minDistSquared = minDist * minDist;
  const limit = Math.floor(maxSpots);

  for (const component of kept) {
    let tooClose = false;
    for (const spot of spots) {
      const dx = component.x - spot.x * W;
      const dy = component.y - spot.y * H;
      if (dx * dx + dy * dy < minDistSquared) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    spots.push({
      x: (component.x + 0.5) / W,
      y: (component.y + 0.5) / H,
      r: Math.min(0.018, Math.max(0.007, 0.006 + component.peak * 0.02)),
    });
    if (spots.length >= limit) break;
  }

  return spots;
}

/** Component có chồng lên 1 nốt ruồi người dùng đánh dấu không (toạ độ chuẩn hoá).
 * Công thức trùng V40: khoảng cách tâm ≤ r(nốt) + r(component) + 0.005. */
function componentOverlapsUserMole(c: BlemishComponent, userMoles: readonly Spot[], W: number, H: number): boolean {
  if (!userMoles.length) return false;
  const compR = Math.sqrt(c.features.area / Math.PI) / Math.min(W, H);
  return userMoles.some((m) => Math.hypot(c.cxN - m.x, c.cyN - m.y) <= m.r + compR + 0.005);
}

export interface MoleProtectMaskOptions {
  /** BẬT (mặc định) = giữ nốt ruồi. TẮT → trả null (smooth như cũ). */
  protectMoles?: boolean;
  /** Nốt ruồi người dùng đánh dấu (toạ độ chuẩn hoá 0..1, như Spot). */
  userMoles?: readonly Spot[];
}

/** VÒNG 41 (F7) — Mask giữ nốt ruồi khỏi làm mịn da toàn mặt (beauty.smooth).
 * Trả Uint8Array w×h (1 = giữ, 0 = làm mịn bình thường), hoặc null khi không
 * có gì để giữ (protect TẮT / không tìm thấy nốt ruồi / không có nốt đánh dấu).
 * Nốt ruồi = component giống nốt ruồi theo ĐÚNG heuristic V40 (isMoleLike) +
 * nốt user-marked — cùng một phép phân loại với detectBlemishes, nên giới hạn
 * heuristic V40 vẫn giữ nguyên: nốt ruồi nâu đỏ bị xếp là mụn (không giữ được
 * nếu không đánh dấu tay), mụn thâm bị xếp là nốt ruồi (được giữ nhầm), nốt
 * rất tối rớt cổng da nên detector không thấy (chỉ giữ được bằng đánh dấu tay).
 * Mask component được giãn 2px ở thang 320: pixel component chỉ là lõi vượt
 * ngưỡng score, vành nốt ruồi + mép răng cưa nằm ngoài lõi — không giãn thì
 * vành vẫn bị mờ. Nốt user-marked vẽ đĩa trực tiếp ở độ phân giải đầy đủ nên
 * vẫn giữ được cả khi lm=null (detector cần landmark nên không chạy được).
 * Chi phí: 1 lần phân tích thang 320 (~300ms ở 320px, đo V40) mỗi lần render
 * có smooth>0 và protect BẬT — chưa cache, xem model-log. */
export function buildMoleProtectMask(
  img: ImageData,
  lm: Point[] | null,
  w: number,
  h: number,
  opts: MoleProtectMaskOptions = {},
): Uint8Array | null {
  if (w <= 0 || h <= 0) return null;
  if (opts.protectMoles === false) return null;
  const userMoles = opts.userMoles ?? [];
  const mask = new Uint8Array(w * h);
  let any = false;

  if (lm) {
    const analysis = analyzeBlemishComponents(img, lm);
    if (analysis) {
      const { W, H, components } = analysis;
      const small = new Uint8ClampedArray(W * H);
      for (const c of components) {
        if (!isMoleLike(c.features) && !componentOverlapsUserMole(c, userMoles, W, H)) continue;
        for (const px of c.pixels) small[px] = 1;
      }
      const dilated = dilateSkinMask(small, W, H, 2);
      for (let y = 0; y < h; y++) {
        const sy = Math.min(H - 1, Math.floor((y * H) / h));
        for (let x = 0; x < w; x++) {
          const sx = Math.min(W - 1, Math.floor((x * W) / w));
          if (dilated[sy * W + sx]) {
            mask[y * w + x] = 1;
            any = true;
          }
        }
      }
    }
  }

  for (const m of userMoles) {
    const cx = m.x * w;
    const cy = m.y * h;
    const r = Math.max(1, m.r * Math.min(w, h));
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(h - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) {
          mask[y * w + x] = 1;
          any = true;
        }
      }
    }
  }
  return any ? mask : null;
}

export interface ProtectedMoleCheckOptions {
  /** BẬT (mặc định) = nốt ruồi được giữ. TẮT → không nốt nào được giữ. */
  protectMoles?: boolean;
  /** Nốt ruồi người dùng đánh dấu (toạ độ chuẩn hoá 0..1, như Spot). */
  userMoles?: readonly Spot[];
}

/** VÒNG 42 (F4) — Chạm 1 điểm có trúng nốt ruồi đang giữ không?
 * Dùng cho Tẩy 1 chạm: nốt ruồi được giữ thì không bị tẩy bằng 1 chạm.
 * - Nốt user-marked: khoảng cách tâm ≤ r(nốt) + 0.01 (cùng dung sai với
 *   toggleMoleMark) — kiểm tra được cả khi không có landmark.
 * - Nốt tự phát hiện: component giống nốt ruồi theo ĐÚNG heuristic V40
 *   (isMoleLike) mà điểm chạm nằm trong đĩa tương đương (tâm component,
 *   bán kính √(area/π) + 2px thang 320) — cùng phép phân loại với
 *   detectBlemishes / buildMoleProtectMask, nên giới hạn heuristic V40
 *   vẫn giữ nguyên (nốt ruồi nâu đỏ bị xếp là mụn, mụn thâm bị xếp là
 *   nốt ruồi — sửa bằng đánh dấu tay như V40).
 * protect TẮT → luôn false. Không có img/lm → chỉ kiểm tra nốt
 * user-marked. img là ảnh stage (đã crop/xoay), lm trong hệ toạ độ của img. */
export function pointHitsProtectedMole(
  img: ImageData | null,
  lm: Point[] | null,
  p: { x: number; y: number },
  opts: ProtectedMoleCheckOptions = {},
): boolean {
  if (opts.protectMoles === false) return false;
  const userMoles = opts.userMoles ?? [];
  for (const m of userMoles) {
    if (Math.hypot(p.x - m.x, p.y - m.y) <= m.r + 0.01) return true;
  }
  if (!img || !lm) return false;
  const analysis = analyzeBlemishComponents(img, lm);
  if (!analysis) return false;
  const { W, H, components } = analysis;
  const px = p.x * W;
  const py = p.y * H;
  for (const c of components) {
    if (!isMoleLike(c.features)) continue;
    const eqR = Math.sqrt(c.features.area / Math.PI) + 2;
    if (Math.hypot(px - (c.x + 0.5), py - (c.y + 0.5)) <= eqR) return true;
  }
  return false;
}

/** Vẽ nền cho ảnh đã tách người (vòng 9): màu / trong suốt / gradient / ảnh riêng.
 *  Gọi sau khi ctx đã clearRect (nền trong suốt) và trước khi vẽ lớp người đã cắt.
 *  `bgImage` là ảnh đã preload (null = chưa tải xong → fallback màu trắng). */
export function paintCutoutBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cutout: { mode: 'transparent' | 'color' | 'gradient' | 'image'; color: string; gradient: { from: string; to: string; angle: number } },
  bgImage: HTMLImageElement | null,
): void {
  if (cutout.mode === 'transparent') return;
  if (cutout.mode === 'gradient') {
    const rad = (cutout.gradient.angle * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    const cx = w / 2;
    const cy = h / 2;
    const len = (Math.abs(dx) * w + Math.abs(dy) * h) / 2;
    const g = ctx.createLinearGradient(cx - dx * len, cy - dy * len, cx + dx * len, cy + dy * len);
    g.addColorStop(0, cutout.gradient.from);
    g.addColorStop(1, cutout.gradient.to);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (cutout.mode === 'image' && bgImage && bgImage.naturalWidth > 0) {
    // Vẽ cover: phủ kín khung, cắt phần thừa.
    const scale = Math.max(w / bgImage.naturalWidth, h / bgImage.naturalHeight);
    const dw = bgImage.naturalWidth * scale;
    const dh = bgImage.naturalHeight * scale;
    ctx.drawImage(bgImage, (w - dw) / 2, (h - dh) / 2, dw, dh);
    return;
  }
  ctx.fillStyle = cutout.color;
  ctx.fillRect(0, 0, w, h);
}

/** VÒNG 20 (D14): true khi nền tách người đã sẵn sàng để vẽ — mode
 *  'image' cần ảnh nền đã preload xong (naturalWidth > 0); các mode
 *  khác luôn sẵn (kể cả 'transparent' — vẽ = không vẽ gì sau khi clear). */
export function cutoutBackgroundReady(
  cutout: { mode: 'transparent' | 'color' | 'gradient' | 'image' },
  bgImage: { naturalWidth: number } | null,
): boolean {
  if (cutout.mode !== 'image') return true;
  return bgImage !== null && bgImage.naturalWidth > 0;
}
