import type { EditState, SparkleState } from './types';
import { registerRenderHook, type RenderHookContext } from './render';

export interface Glint {
  x: number;
  y: number;
  size: number;
  strength: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lumaAt(data: Uint8ClampedArray, width: number, x: number, y: number): number {
  const i = (y * width + x) * 4;
  return (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;

  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function findGlints(
  canvas: HTMLCanvasElement,
  density: number,
  threshold = 0.78,
): Glint[] {
  const { width, height } = canvas;
  if (width === 0 || height === 0) return [];

  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const step = Math.max(1, Math.round(Math.min(width, height) / 240));
  const candidates: Array<{ x: number; y: number; luma: number }> = [];

  for (let y = 2; y < height - 2; y += step) {
    for (let x = 2; x < width - 2; x += step) {
      const luma = lumaAt(data, width, x, y);
      if (luma < threshold) continue;

      let isLocalMaximum = true;
      for (let dy = -2; dy <= 2 && isLocalMaximum; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          if (lumaAt(data, width, x + dx, y + dy) > luma) {
            isLocalMaximum = false;
            break;
          }
        }
      }

      if (isLocalMaximum) candidates.push({ x, y, luma });
    }
  }

  candidates.sort((a, b) => b.luma - a.luma);

  const maxCount = Math.round(6 + (clamp(density, 0, 100) / 100) * 54);
  const minDistance = Math.max(8, Math.min(width, height) * 0.03);
  const glints: Glint[] = [];

  for (const candidate of candidates) {
    if (glints.length >= maxCount) break;
    if (
      glints.some(
        (glint) =>
          Math.hypot(glint.x - candidate.x, glint.y - candidate.y) < minDistance,
      )
    ) {
      continue;
    }

    const value = clamp(candidate.luma, 0, 1);
    glints.push({
      x: candidate.x,
      y: candidate.y,
      size: Math.max(6, Math.min(width, height) * 0.035 * (0.6 + 0.4 * value)),
      strength: 0.55 + 0.45 * value,
    });
  }

  return glints;
}

export function drawGlints(
  ctx: CanvasRenderingContext2D,
  glints: Glint[],
  sizeScale: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const glint of glints) {
    const radius = Math.max(0.5, glint.size * sizeScale);
    const alpha = clamp(glint.strength, 0, 1);

    const halo = ctx.createRadialGradient(
      glint.x,
      glint.y,
      0,
      glint.x,
      glint.y,
      radius * 1.8,
    );
    halo.addColorStop(0, `rgba(255, 245, 220, ${0.22 * alpha})`);
    halo.addColorStop(1, 'rgba(255, 245, 220, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(glint.x, glint.y, radius * 1.8, 0, Math.PI * 2);
    ctx.fill();

    const drawRay = (angle: number, length: number, rayAlpha: number, width: number) => {
      const halfLength = radius * length;
      const dx = Math.cos(angle) * halfLength;
      const dy = Math.sin(angle) * halfLength;
      const gradient = ctx.createLinearGradient(
        glint.x - dx,
        glint.y - dy,
        glint.x + dx,
        glint.y + dy,
      );
      gradient.addColorStop(0, 'rgba(255,255,255,0)');
      gradient.addColorStop(0.5, `rgba(255,255,255,${rayAlpha * alpha})`);
      gradient.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.strokeStyle = gradient;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(glint.x - dx, glint.y - dy);
      ctx.lineTo(glint.x + dx, glint.y + dy);
      ctx.stroke();
    };

    drawRay(0, 1, 0.8, 2);
    drawRay(Math.PI / 2, 1, 0.8, 2);
    drawRay(Math.PI / 4, 0.68, 0.4, 1.4);
    drawRay(-Math.PI / 4, 0.68, 0.4, 1.4);

    ctx.fillStyle = `rgba(255,255,245,${0.9 * alpha})`;
    ctx.beginPath();
    ctx.arc(glint.x, glint.y, Math.max(1, radius * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function applyKiraKira(
  canvas: HTMLCanvasElement,
  density: number,
  size: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  drawGlints(ctx, findGlints(canvas, density), clamp(size / 50, 0.4, 2));
}

export function applyPrism(canvas: HTMLCanvasElement, intensity: number): void {
  const t = clamp(intensity / 100, 0, 1);
  if (t <= 0) return;

  const { width, height } = canvas;
  if (width === 0 || height === 0) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const rainbow = ctx.createLinearGradient(
    width * 0.55,
    -height * 0.1,
    width * 1.05,
    height * 0.45,
  );
  rainbow.addColorStop(0, 'rgba(255,0,80,0)');
  rainbow.addColorStop(0.25, `rgba(255,0,80,${0.16 * t})`);
  rainbow.addColorStop(0.4, `rgba(255,160,0,${0.14 * t})`);
  rainbow.addColorStop(0.55, `rgba(120,255,120,${0.13 * t})`);
  rainbow.addColorStop(0.7, `rgba(0,200,255,${0.15 * t})`);
  rainbow.addColorStop(0.85, `rgba(160,80,255,${0.14 * t})`);
  rainbow.addColorStop(1, 'rgba(160,80,255,0)');
  ctx.fillStyle = rainbow;
  ctx.fillRect(0, 0, width, height);

  const brightest = findGlints(canvas, 30)[0];
  if (brightest) {
    const bandHeight = Math.max(2, height * 0.008);
    const shine = ctx.createLinearGradient(
      brightest.x - brightest.size,
      brightest.y,
      brightest.x + brightest.size,
      brightest.y,
    );
    shine.addColorStop(0, 'rgba(200,240,255,0)');
    shine.addColorStop(0.5, `rgba(220,245,255,${0.35 * t})`);
    shine.addColorStop(1, 'rgba(200,240,255,0)');
    ctx.fillStyle = shine;
    ctx.fillRect(
      0,
      brightest.y - bandHeight / 2,
      width,
      bandHeight,
    );
  }

  ctx.restore();
}

export function applyFilm35mm(
  canvas: HTMLCanvasElement,
  intensity: number,
  seed: number,
): void {
  const t = clamp(intensity / 100, 0, 1);
  if (t <= 0) return;

  const { width, height } = canvas;
  if (width === 0 || height === 0) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.globalAlpha = 0.1 * t;
  ctx.fillStyle = '#FFD9A0';
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 0.08 * t;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const rand = mulberry32(seed || 20261203);

  for (let i = 0; i < data.length; i += 4) {
    const grain = (rand() - 0.5) * 36 * t;
    data[i] = clamp(data[i] + grain, 0, 255);
    data[i + 1] = clamp(data[i + 1] + grain, 0, 255);
    data[i + 2] = clamp(data[i + 2] + grain, 0, 255);
  }
  ctx.putImageData(image, 0, 0);

  ctx.save();
  for (let i = 0; i < Math.round(40 * t); i += 1) {
    const x = rand() * width;
    const y = rand() * height;
    const radius = 0.5 + rand() * 0.5;
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i += 1) {
    const x = rand() * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 3, height);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawDateStamp(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  text: string,
): void {
  if (!text) return;

  const size = Math.max(12, Math.round(Math.min(w, h) * 0.032));
  ctx.save();
  ctx.font = `700 ${size}px 'Courier New', monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#FF7A1A';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = Math.max(2, size * 0.18);
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 1;
  ctx.fillText(text, w - size * 0.45, h - size * 0.4);
  ctx.restore();
}

export function applySparkleState(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: SparkleState,
): void {
  if (s.kira > 0) applyKiraKira(ctx.canvas, s.kira * 100, 50);
  if (s.prism > 0) applyPrism(ctx.canvas, s.prism * 100);
  if (s.film > 0) applyFilm35mm(ctx.canvas, s.film * 100, 20261203);

  if (s.dateStamp) {
    const date = new Date();
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = String(date.getFullYear());
    drawDateStamp(ctx, w, h, `${day}.${month}.${year}`);
  }
}

let unregisterSparkleHook: (() => void) | undefined;

export function installSparkleHook(): () => void {
  if (unregisterSparkleHook) return unregisterSparkleHook;

  unregisterSparkleHook = registerRenderHook(
    'beforeOverlays',
    (context: RenderHookContext) => {
      const state: EditState = context.state;
      applySparkleState(
        context.ctx,
        context.ctx.canvas.width,
        context.ctx.canvas.height,
        state.sparkle,
      );
    },
  );

  return () => {
    unregisterSparkleHook?.();
    unregisterSparkleHook = undefined;
  };
}
