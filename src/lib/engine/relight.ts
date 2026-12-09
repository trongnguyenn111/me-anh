import type { RelightState } from './types';
import { registerRenderHook, type RenderHookContext } from './render';

export type RelightPresetId = 'blinds' | 'sunset' | 'neon' | 'moon' | 'studio';

export interface RelightPreset {
  id: RelightPresetId;
  label: string;
  desc: string;
  light: [number, number];
  lightColor: [number, number, number];
  fillColor: [number, number, number];
  fillDir: [number, number];
  ambient: number;
  diffuse: number;
  specular: number;
  blinds: number;
  blindsFreq: number;
  rim: number;
  rimColorL: [number, number, number];
  rimColorR: [number, number, number];
}

export const RELIGHT_PRESETS: RelightPreset[] = [
  {
    id: 'blinds',
    label: 'Nắng xuyên rèm',
    desc: 'Vệt nắng rèm cửa, ấm áp',
    light: [0.72, 0.22],
    lightColor: [1.0, 0.82, 0.55],
    fillColor: [0.9, 0.75, 0.6],
    fillDir: [-0.6, 0.4],
    ambient: 0.55,
    diffuse: 1.0,
    specular: 0.25,
    blinds: 0.85,
    blindsFreq: 26,
    rim: 0,
    rimColorL: [1, 0.2, 0.5],
    rimColorR: [0.2, 0.8, 1],
  },
  {
    id: 'sunset',
    label: 'Hoàng hôn ấm',
    desc: 'Nắng chiều vàng cam',
    light: [0.12, 0.55],
    lightColor: [1.0, 0.62, 0.35],
    fillColor: [1.0, 0.55, 0.65],
    fillDir: [0.7, 0.3],
    ambient: 0.6,
    diffuse: 0.9,
    specular: 0.2,
    blinds: 0,
    blindsFreq: 26,
    rim: 0,
    rimColorL: [1, 0.2, 0.5],
    rimColorR: [0.2, 0.8, 1],
  },
  {
    id: 'neon',
    label: 'Đèn Neon Hồng-Xanh',
    desc: 'Rim light cyberpunk 2 màu',
    light: [0.5, 0.12],
    lightColor: [0.85, 0.9, 1.0],
    fillColor: [0.4, 0.4, 0.6],
    fillDir: [0.5, 0.5],
    ambient: 0.38,
    diffuse: 0.55,
    specular: 0.35,
    blinds: 0,
    blindsFreq: 26,
    rim: 1.0,
    rimColorL: [1.0, 0.18, 0.53],
    rimColorR: [0.13, 0.83, 0.93],
  },
  {
    id: 'moon',
    label: 'Ánh trăng bạc',
    desc: 'Lạnh, dịu, bóng bạc',
    light: [0.68, 0.18],
    lightColor: [0.72, 0.78, 1.0],
    fillColor: [0.5, 0.6, 0.9],
    fillDir: [-0.5, 0.6],
    ambient: 0.5,
    diffuse: 0.7,
    specular: 0.5,
    blinds: 0,
    blindsFreq: 26,
    rim: 0.25,
    rimColorL: [0.7, 0.8, 1.0],
    rimColorR: [0.85, 0.9, 1.0],
  },
  {
    id: 'studio',
    label: 'Đèn Studio đánh khối',
    desc: 'Key + fill 3D, khối rõ',
    light: [0.3, 0.18],
    lightColor: [1.0, 0.95, 0.87],
    fillColor: [0.75, 0.83, 1.0],
    fillDir: [0.8, 0.2],
    ambient: 0.62,
    diffuse: 1.1,
    specular: 0.35,
    blinds: 0,
    blindsFreq: 26,
    rim: 0.12,
    rimColorL: [1.0, 0.9, 0.8],
    rimColorR: [0.8, 0.85, 1.0],
  },
];

let installedRelightHook: (() => void) | null = null;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function rgba(
  color: [number, number, number],
  alpha: number,
): string {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

function createRadialLightGradient(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  preset: RelightPreset,
  lightX: number,
  lightY: number,
): CanvasGradient {
  const radius = Math.max(w, h) * 0.75;
  const gradient = ctx.createRadialGradient(
    lightX * w,
    lightY * h,
    0,
    lightX * w,
    lightY * h,
    radius,
  );

  gradient.addColorStop(0, rgba(preset.lightColor, 1));
  gradient.addColorStop(1, rgba(preset.lightColor, 0));

  return gradient;
}

export function getRelightPreset(id: string | null): RelightPreset | null {
  if (id === null || id === 'off') {
    return null;
  }

  return RELIGHT_PRESETS.find((preset) => preset.id === id)
    ?? RELIGHT_PRESETS[0]
    ?? null;
}

export function applyRelight(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  preset: RelightPreset,
  intensity: number,
  lightX: number,
  lightY: number,
): void {
  const t = clamp(intensity, 0, 1);

  if (t <= 0) {
    return;
  }

  ctx.save();

  const lightGradient = createRadialLightGradient(
    ctx,
    w,
    h,
    preset,
    lightX,
    lightY,
  );

  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = 0.55 * t;
  ctx.fillStyle = lightGradient;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.3 * t;
  ctx.fillStyle = lightGradient;
  ctx.fillRect(0, 0, w, h);

  if (preset.blinds > 0) {
    const stripeH = h / preset.blindsFreq;

    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.28 * preset.blinds * t;
    ctx.fillStyle = '#000';

    for (let y = -stripeH; y <= h + stripeH; y += stripeH * 2) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + w * 0.12);
      ctx.lineTo(w, y + w * 0.12 + stripeH);
      ctx.lineTo(0, y + stripeH);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (preset.rim > 0) {
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.35 * preset.rim * t;

    const leftGradient = ctx.createLinearGradient(0, 0, w * 0.25, 0);
    leftGradient.addColorStop(0, rgba(preset.rimColorL, 1));
    leftGradient.addColorStop(1, rgba(preset.rimColorL, 0));

    ctx.fillStyle = leftGradient;
    ctx.fillRect(0, 0, w * 0.25, h);

    const rightGradient = ctx.createLinearGradient(w * 0.75, 0, w, 0);
    rightGradient.addColorStop(0, rgba(preset.rimColorR, 0));
    rightGradient.addColorStop(1, rgba(preset.rimColorR, 1));

    ctx.fillStyle = rightGradient;
    ctx.fillRect(w * 0.75, 0, w * 0.25, h);
  }

  ctx.restore();
}

export function applyRelightState(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: RelightState,
): void {
  const preset = getRelightPreset(s.preset);

  if (preset === null) {
    return;
  }

  applyRelight(ctx, w, h, preset, s.intensity, s.x, s.y);
}

export function installRelightHook(): () => void {
  if (installedRelightHook !== null) {
    return installedRelightHook;
  }

  const unregister = registerRenderHook(
    'afterOutpaint',
    (context: RenderHookContext) => {
      const relight = context.state.relight;

      if (relight.preset === 'off' || relight.intensity <= 0) {
        return;
      }

      // VÒNG 31 (F2) — hook chạy SAU outpaint nên context.w/h đã là canvas cuối;
      // tọa độ orb dùng trực tiếp không cần map ngược (orb ở vùng mở rộng cũng khớp).
      applyRelightState(context.ctx, context.w, context.h, relight);
    },
  );

  const uninstall = (): void => {
    unregister();

    if (installedRelightHook === uninstall) {
      installedRelightHook = null;
    }
  };

  installedRelightHook = uninstall;
  return uninstall;
}
