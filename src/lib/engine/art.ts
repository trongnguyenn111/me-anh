import type { EditState, ArtState } from './types';
import { GlPass, isWebGL2Available } from './gl';
import { registerRenderHook, type RenderHookContext } from './render';

export type ArtStyleId = 'anime' | 'clay' | 'manga' | 'watercolor' | 'oil';

export const ART_STYLE_DEFS: { id: ArtStyleId; label: string; desc: string }[] = [
  { id: 'anime', label: 'Anime Nhật Bản', desc: 'Màu cel phẳng, viền mực' },
  { id: 'clay', label: 'Đất sét 3D', desc: 'Mềm, bóng, như nặn đất sét' },
  { id: 'manga', label: 'Truyện tranh Manga', desc: 'Chấm halftone, mực đen' },
  { id: 'watercolor', label: 'Tranh màu nước', desc: 'Loang màu, vân giấy' },
  { id: 'oil', label: 'Tranh sơn dầu', desc: 'Vệt cọ, dày màu' },
];

// VÒNG 21 — shader WebGL2 gốc của ref (viral/art.ts), port verbatim.
// Chạy WebGL2 trước; trình duyệt không có WebGL2 (hoặc shader lỗi)
// thì rơi về đường Canvas 2D cũ bên dưới (xấp xỉ, không giống hệt ref).
const COMMON = `
float luminance(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
vec3 quantize(vec3 c, float levels) { return floor(c * levels + 0.5) / levels; }
float sobelMag(vec2 uv, vec2 texel) {
  float tl = luminance(texture(u_image, uv + vec2(-texel.x, -texel.y)).rgb);
  float t  = luminance(texture(u_image, uv + vec2(0.0, -texel.y)).rgb);
  float tr = luminance(texture(u_image, uv + vec2(texel.x, -texel.y)).rgb);
  float l  = luminance(texture(u_image, uv + vec2(-texel.x, 0.0)).rgb);
  float r  = luminance(texture(u_image, uv + vec2(texel.x, 0.0)).rgb);
  float bl = luminance(texture(u_image, uv + vec2(-texel.x, texel.y)).rgb);
  float b  = luminance(texture(u_image, uv + vec2(0.0, texel.y)).rgb);
  float br = luminance(texture(u_image, uv + vec2(texel.x, texel.y)).rgb);
  float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
  float gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br;
  return sqrt(gx * gx + gy * gy);
}
`;

function shaderHead(uniforms: string): string {
  return `#version 300 es
precision highp float;
in vec2 v_texCoord;
out vec4 outColor;
uniform sampler2D u_image;
uniform vec2 u_texel;
uniform float u_intensity;
${uniforms}
${COMMON}
`;
}

const ANIME_FRAGMENT = shaderHead(``) + `
void main() {
  vec3 orig = texture(u_image, v_texCoord).rgb;
  vec3 best = orig;
  float bestVar = 1e9;
  for (int q = 0; q < 4; q++) {
    vec2 start = vec2(q == 1 || q == 3 ? 0.0 : -2.0, q >= 2 ? 0.0 : -2.0);
    vec3 mean = vec3(0.0);
    vec3 sq = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      for (int j = 0; j < 3; j++) {
        vec3 c = texture(u_image, v_texCoord + (start + vec2(float(i), float(j))) * u_texel).rgb;
        mean += c;
        sq += c * c;
      }
    }
    mean /= 9.0;
    sq /= 9.0;
    vec3 varv = sq - mean * mean;
    float v = varv.r + varv.g + varv.b;
    if (v < bestVar) { bestVar = v; best = mean; }
  }
  float l = luminance(best);
  vec3 cel = mix(vec3(l), best, 1.25);
  cel = quantize(cel, 5.0);
  float edge = sobelMag(v_texCoord, u_texel);
  float ink = smoothstep(0.12, 0.45, edge);
  vec3 art = mix(cel, vec3(0.08), ink * 0.85);
  outColor = vec4(mix(orig, clamp(art, 0.0, 1.0), u_intensity), 1.0);
}
`;

const CLAY_FRAGMENT = shaderHead(``) + `
void main() {
  vec3 orig = texture(u_image, v_texCoord).rgb;
  vec3 blur = vec3(0.0);
  float wsum = 0.0;
  for (int i = -2; i <= 2; i++) {
    for (int j = -2; j <= 2; j++) {
      float w = exp(-float(i * i + j * j) / 4.0);
      blur += texture(u_image, v_texCoord + vec2(float(i), float(j)) * u_texel).rgb * w;
      wsum += w;
    }
  }
  blur /= wsum;
  float lx = luminance(texture(u_image, v_texCoord + vec2(u_texel.x, 0.0)).rgb);
  float rx = luminance(texture(u_image, v_texCoord - vec2(u_texel.x, 0.0)).rgb);
  float uy = luminance(texture(u_image, v_texCoord + vec2(0.0, u_texel.y)).rgb);
  float dy = luminance(texture(u_image, v_texCoord - vec2(0.0, u_texel.y)).rgb);
  vec3 n = normalize(vec3(-(lx - rx) * 5.0, (uy - dy) * 5.0, 1.0));
  vec3 L = normalize(vec3(-0.5, -0.7, 0.9));
  float wrap = clamp((dot(n, L) + 0.6) / 1.6, 0.0, 1.0);
  vec3 warm = vec3(1.03, 0.97, 0.94);
  vec3 art = blur * warm * (0.72 + 0.38 * wrap);
  art = quantize(art, 7.0);
  art = mix(vec3(luminance(art)), art, 0.92);
  outColor = vec4(mix(orig, clamp(art, 0.0, 1.0), u_intensity), 1.0);
}
`;

const MANGA_FRAGMENT = shaderHead(``) + `
void main() {
  vec3 orig = texture(u_image, v_texCoord).rgb;
  float lum = luminance(orig);
  float ink = smoothstep(0.18, 0.82, lum);
  vec2 cell = v_texCoord / u_texel / 6.0;
  vec2 f = fract(cell) - 0.5;
  float d = length(f);
  float radius = (1.0 - ink) * 0.48;
  float dotv = smoothstep(radius, radius - 0.06, d);
  float tone = mix(1.0, dotv, step(0.03, ink) * step(ink, 0.97));
  float edge = sobelMag(v_texCoord, u_texel);
  float line = smoothstep(0.18, 0.5, edge);
  vec3 art = vec3(tone);
  art = mix(art, vec3(0.0), line * 0.9);
  outColor = vec4(mix(orig, art, u_intensity), 1.0);
}
`;

const WATERCOLOR_FRAGMENT = shaderHead(``) + `
void main() {
  vec3 orig = texture(u_image, v_texCoord).rgb;
  float lx = luminance(texture(u_image, v_texCoord + vec2(u_texel.x, 0.0)).rgb);
  float rx = luminance(texture(u_image, v_texCoord - vec2(u_texel.x, 0.0)).rgb);
  float uy = luminance(texture(u_image, v_texCoord + vec2(0.0, u_texel.y)).rgb);
  float dy = luminance(texture(u_image, v_texCoord - vec2(0.0, u_texel.y)).rgb);
  vec2 grad = vec2(lx - rx, uy - dy);
  float gl = length(grad) + 1e-5;
  vec2 dir = vec2(-grad.y, grad.x) / gl;
  vec3 wash = vec3(0.0);
  for (int i = -3; i <= 3; i++) {
    wash += texture(u_image, v_texCoord + dir * float(i) * u_texel * 1.6).rgb;
  }
  wash /= 7.0;
  float grain = hash(v_texCoord * vec2(1024.0, 1024.0)) - 0.5;
  vec3 art = wash + grain * 0.07 * (1.0 - luminance(wash) * 0.5);
  float edge = sobelMag(v_texCoord, u_texel);
  art *= 1.0 - smoothstep(0.15, 0.6, edge) * 0.35;
  art = mix(vec3(luminance(art)), art, 0.88) * 1.06 + 0.02;
  outColor = vec4(mix(orig, clamp(art, 0.0, 1.0), u_intensity), 1.0);
}
`;

const OIL_FRAGMENT = shaderHead(``) + `
void main() {
  vec3 orig = texture(u_image, v_texCoord).rgb;
  float lx = luminance(texture(u_image, v_texCoord + vec2(u_texel.x, 0.0)).rgb);
  float rx = luminance(texture(u_image, v_texCoord - vec2(u_texel.x, 0.0)).rgb);
  float uy = luminance(texture(u_image, v_texCoord + vec2(0.0, u_texel.y)).rgb);
  float dy = luminance(texture(u_image, v_texCoord - vec2(0.0, u_texel.y)).rgb);
  vec2 grad = vec2(lx - rx, uy - dy);
  float gl = length(grad);
  vec2 dir = gl > 1e-4 ? grad / gl : vec2(1.0, 0.0);
  vec3 stroke = vec3(0.0);
  for (int i = -3; i <= 3; i++) {
    stroke += texture(u_image, v_texCoord + dir * float(i) * u_texel * 1.8).rgb;
  }
  stroke /= 7.0;
  vec3 best = stroke;
  float bestVar = 1e9;
  for (int q = 0; q < 4; q++) {
    vec2 start = vec2(q == 1 || q == 3 ? 0.0 : -2.0, q >= 2 ? 0.0 : -2.0);
    vec3 mean = vec3(0.0);
    vec3 sq = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      for (int j = 0; j < 3; j++) {
        vec3 c = texture(u_image, v_texCoord + (start + vec2(float(i), float(j))) * u_texel).rgb;
        mean += c;
        sq += c * c;
      }
    }
    mean /= 9.0;
    sq /= 9.0;
    vec3 varv = sq - mean * mean;
    float v = varv.r + varv.g + varv.b;
    if (v < bestVar) { bestVar = v; best = mean; }
  }
  vec3 art = mix(stroke, best, 0.6);
  float edge = sobelMag(v_texCoord, u_texel);
  art += smoothstep(0.25, 0.7, edge) * 0.08;
  art = quantize(art, 9.0);
  art = mix(vec3(luminance(art)), art, 1.12);
  outColor = vec4(mix(orig, clamp(art, 0.0, 1.0), u_intensity), 1.0);
}
`;

const FRAGMENTS: Record<ArtStyleId, string> = {
  anime: ANIME_FRAGMENT,
  clay: CLAY_FRAGMENT,
  manga: MANGA_FRAGMENT,
  watercolor: WATERCOLOR_FRAGMENT,
  oil: OIL_FRAGMENT,
};



function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function luma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function boxBlur3(data: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const horizontal = new Uint8ClampedArray(data.length);
  const output = new Uint8ClampedArray(data.length);

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const index = (y * w + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        const left = (y * w + Math.max(0, x - 1)) * 4 + channel;
        const middle = index + channel;
        const right = (y * w + Math.min(w - 1, x + 1)) * 4 + channel;
        horizontal[middle] = (data[left] + data[middle] + data[right]) / 3;
      }
      horizontal[index + 3] = data[index + 3];
    }
  }

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const index = (y * w + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        const top = (Math.max(0, y - 1) * w + x) * 4 + channel;
        const middle = index + channel;
        const bottom = (Math.min(h - 1, y + 1) * w + x) * 4 + channel;
        output[middle] = (horizontal[top] + horizontal[middle] + horizontal[bottom]) / 3;
      }
      output[index + 3] = data[index + 3];
    }
  }

  return output;
}

function quantize(value: number, levels: number): number {
  return Math.round(clamp(value, 0, 255) / 255 * (levels - 1)) * 255 / (levels - 1);
}

function adjustSaturation(
  r: number,
  g: number,
  b: number,
  saturation: number,
): [number, number, number] {
  const gray = luma(r, g, b);
  return [
    clamp(gray + (r - gray) * saturation, 0, 255),
    clamp(gray + (g - gray) * saturation, 0, 255),
    clamp(gray + (b - gray) * saturation, 0, 255),
  ];
}

// VÒNG 21 — engine đã chạy ở lần applyArtStyle gần nhất ('webgl' | '2d' | 'off').
// Dùng cho panel + harness kiểm chứng (không phải trạng thái render).
let lastArtEngine: 'webgl' | '2d' | 'off' = 'off';
export function getLastArtEngine(): 'webgl' | '2d' | 'off' {
  return lastArtEngine;
}

// VÒNG 21 — cache 1 GlPass cho mỗi style (tối đa 5 context sống), biên dịch
// shader 1 lần thay vì tạo/huỷ context mỗi nhịp kéo slider (Carbon review
// V21: tạo + loseContext liên tục có nguy cơ chạm trần context của Safari).
// Texture vẫn upload lại mỗi lần render vì pixel nguồn đổi theo từng render
// (render() dựng lại stage từ đầu nên không có chuyện hiệu ứng chồng lặp).
const artGlPasses = new Map<ArtStyleId, GlPass>();

function applyArtStyleWebGL(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: ArtStyleId,
  t: number,
): boolean {
  if (!isWebGL2Available()) return false;
  try {
    let pass = artGlPasses.get(style);
    if (!pass) {
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;
      pass = new GlPass(glCanvas, FRAGMENTS[style], ['u_intensity']);
      artGlPasses.set(style, pass);
    }
    if (pass.canvas.width !== w || pass.canvas.height !== h) {
      // Canvas resize sẽ reset context — tạo pass mới cho đúng kích thước.
      pass.dispose();
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;
      pass = new GlPass(glCanvas, FRAGMENTS[style], ['u_intensity']);
      artGlPasses.set(style, pass);
    }
    // Snapshot pixel hiện tại của stage (đã dựng mới trong render() này).
    const snap = document.createElement('canvas');
    snap.width = w;
    snap.height = h;
    const sctx = snap.getContext('2d');
    if (!sctx) return false;
    sctx.drawImage(ctx.canvas, 0, 0);
    pass.setImage(snap);
    pass.render({ u_intensity: t });
    // preserveDrawingBuffer: true nên drawImage trực tiếp từ canvas GL được.
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(pass.canvas, 0, 0);
    ctx.restore();
    return true;
  } catch (err) {
    console.warn(`[art] WebGL2 ${style} failed, using Canvas 2D fallback`, err);
    return false;
  }
}

export function applyArtStyle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: ArtStyleId,
  intensity: number,
): void {
  const t = clamp(intensity, 0, 1);
  if (t <= 0 || w <= 0 || h <= 0) {
    lastArtEngine = 'off';
    return;
  }

  // VÒNG 21 — WebGL2 trước (shader gốc ref), fallback Canvas 2D cũ.
  if (applyArtStyleWebGL(ctx, w, h, style, t)) {
    lastArtEngine = 'webgl';
    return;
  }
  lastArtEngine = '2d';

  const image = ctx.getImageData(0, 0, w, h);
  const original = image.data;
  const output = new Uint8ClampedArray(original);
  const blurred = style === 'clay' || style === 'watercolor'
    ? boxBlur3(original, w, h)
    : null;

  const sourceLuma = style === 'anime'
    ? new Float32Array(w * h)
    : null;

  if (sourceLuma) {
    for (let i = 0; i < w * h; i += 1) {
      const index = i * 4;
      sourceLuma[i] = luma(original[index], original[index + 1], original[index + 2]);
    }
  }

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const index = (y * w + x) * 4;
      const r = original[index];
      const g = original[index + 1];
      const b = original[index + 2];
      let nextR = r;
      let nextG = g;
      let nextB = b;

      if (style === 'anime') {
        [nextR, nextG, nextB] = adjustSaturation(
          quantize(r, 5),
          quantize(g, 5),
          quantize(b, 5),
          1.25,
        );

        const sample = (sx: number, sy: number): number =>
          sourceLuma![clamp(sy, 0, h - 1) * w + clamp(sx, 0, w - 1)];

        const gx =
          -sample(x - 1, y - 1) + sample(x + 1, y - 1)
          - 2 * sample(x - 1, y) + 2 * sample(x + 1, y)
          - sample(x - 1, y + 1) + sample(x + 1, y + 1);
        const gy =
          -sample(x - 1, y - 1) - 2 * sample(x, y - 1) - sample(x + 1, y - 1)
          + sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1);

        if (Math.hypot(gx, gy) > 90) {
          nextR *= 0.55;
          nextG *= 0.55;
          nextB *= 0.55;
        }
      } else if (style === 'clay') {
        const base = index;
        [nextR, nextG, nextB] = adjustSaturation(
          blurred![base],
          blurred![base + 1],
          blurred![base + 2],
          1.15,
        );
        if (nextR >= nextG && nextR >= nextB) nextR += 8;
        else if (nextG >= nextB) nextG += 8;
        else nextB += 8;
      } else if (style === 'manga') {
        const gray = luma(r, g, b);
        const contrasted = clamp(128 + (gray - 128) * 1.5, 0, 255);
        nextR = nextG = nextB = contrasted;
        if ((x % 6 < 3) !== (y % 6 < 3) && gray > 190) {
          nextR *= 0.7;
          nextG *= 0.7;
          nextB *= 0.7;
        }
      } else if (style === 'watercolor') {
        const noise = (Math.sin(x * 127.1 + y * 311.7) * 43758.5453 % 1) - 0.5;
        [nextR, nextG, nextB] = adjustSaturation(
          blurred![index] + noise * 14,
          blurred![index + 1] + noise * 14,
          blurred![index + 2] + noise * 14,
          1.1,
        );
      } else {
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;

        for (let oy = -2; oy <= 2; oy += 2) {
          for (let ox = -2; ox <= 2; ox += 2) {
            const sampleX = clamp(x + ox, 0, w - 1);
            const sampleY = clamp(y + oy, 0, h - 1);
            const sampleIndex = (sampleY * w + sampleX) * 4;
            sumR += original[sampleIndex];
            sumG += original[sampleIndex + 1];
            sumB += original[sampleIndex + 2];
            count += 1;
          }
        }

        [nextR, nextG, nextB] = adjustSaturation(
          quantize(sumR / count, 6),
          quantize(sumG / count, 6),
          quantize(sumB / count, 6),
          1.2,
        );
      }

      output[index] = r + (nextR - r) * t;
      output[index + 1] = g + (nextG - g) * t;
      output[index + 2] = b + (nextB - b) * t;
      output[index + 3] = original[index + 3];
    }
  }

  image.data.set(output);
  ctx.putImageData(image, 0, 0);
}

export function applyArtState(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: ArtState,
): void {
  if (s.style === 'off') return;
  applyArtStyle(ctx, w, h, s.style, s.intensity);
}

let artHookUnsubscribe: (() => void) | null = null;

export function installArtHook(): () => void {
  if (!artHookUnsubscribe) {
    artHookUnsubscribe = registerRenderHook(
      'afterColor',
      (context: RenderHookContext) => {
        const state = context.state as EditState;
        applyArtState(context.ctx, context.w, context.h, state.art);
      },
    );
  }

  return () => {
    artHookUnsubscribe?.();
    artHookUnsubscribe = null;
  };
}
