import type { EditState, AIPortraitState, MakeupState, Point } from './types';
import { buildColorLut, applyColorLut, type ColorGradeParams } from './pixels';
import { registerRenderHook, type RenderHookContext } from './render';
import { FACE_OVAL } from './overlay';

export type AIPortraitStyleId = 'ngoc' | 'codien' | 'studio';

export interface AIPortraitStyle {
  id: AIPortraitStyleId;
  label: string;
  sub: string;
  description: string;
  grade: {
    exposure: number;
    brightness: number;
    contrast: number;
    saturation: number;
    warmth: number;
    tint: number;
    highlights: number;
    shadows: number;
    fade: number;
  };
  light: number;
  lightWarmth: number;
  vignette: number;
  makeupNote: string;
}

export const AI_PORTRAIT_STYLES: AIPortraitStyle[] = [
  {
    id: 'ngoc',
    label: 'Thiếu nữ ánh ngọc',
    sub: 'Chân dung AI',
    description:
      'Da ngọc trai sáng trong, hồng hào nhẹ, ánh sáng ngọc trai mềm — hợp ảnh chân dung ban ngày.',
    grade: {
      exposure: 8,
      brightness: 10,
      contrast: -6,
      saturation: 6,
      warmth: 8,
      tint: -6,
      highlights: 16,
      shadows: 12,
      fade: 10,
    },
    light: 55,
    lightWarmth: 12,
    vignette: 8,
    makeupNote: 'Son bóng hồng ngọc + má hồng Igari + highlight ngọc trai.',
  },
  {
    id: 'codien',
    label: 'Nàng thơ cổ điển',
    sub: 'Chân dung AI',
    description:
      'Tông phim cổ điển ấm, phai nhẹ, ánh sáng dịu — hợp ảnh nàng thơ, ngoại cảnh hoàng hôn.',
    grade: {
      exposure: 2,
      brightness: 4,
      contrast: -4,
      saturation: -14,
      warmth: 34,
      tint: -4,
      highlights: -6,
      shadows: 8,
      fade: 24,
    },
    light: 35,
    lightWarmth: 45,
    vignette: 22,
    makeupNote: 'Son lì hồng đất + má hồng cổ điển + chân mày mềm.',
  },
  {
    id: 'studio',
    label: 'Ánh sáng studio',
    sub: 'Chân dung AI',
    description:
      'Ánh sáng studio trắng trong, tương phản rõ, da sạch — hợp ảnh thẻ, ảnh profile, beauty shot.',
    grade: {
      exposure: 6,
      brightness: 6,
      contrast: 14,
      saturation: 4,
      warmth: -4,
      tint: 2,
      highlights: 12,
      shadows: -8,
      fade: 0,
    },
    light: 80,
    lightWarmth: -18,
    vignette: 16,
    makeupNote: 'Son đỏ bóng + tạo khối/highlight studio + mắt sắc nét.',
  },
];

export function getAIPortraitStyle(
  id: AIPortraitStyleId | 'off' | null,
): AIPortraitStyle | null {
  if (id === null || id === 'off') return null;
  return AI_PORTRAIT_STYLES.find((style) => style.id === id) ?? null;
}

function gradeToColorParams(g: AIPortraitStyle['grade']): ColorGradeParams {
  // SỬA TÍCH HỢP (gộp nhóm D): ColorGradeParams ở source chính đã mở rộng qua vòng 2–4
  // (thêm grain/exposure/vibrance/flash/... + hslChannels/curveRGB); các field mới để
  // trung tính (= không đổi) để grade của vòng 14 giữ nguyên hiệu ứng như bản nhóm D.
  const neutral: ColorGradeParams = {
    brightness: 0, contrast: 0, saturation: 1, temperature: 0, tint: 0, gamma: 1,
    fade: 0, sepia: 0, shadow: 0, highlight: 0, bw: false,
    grain: 0, exposure: 0, vibrance: 0, flash: 0, flashPro: 0, vignette: 0, overlay: null,
    light: 0, ambient: 0, restore: 0, skinTone: 0, splitWarm: 0, splitCool: 0, hueShift: 0,
    curve: 0, sharpen: 0, clarity: 0, definition: 0, denoise: 0, chromatic: 0,
    lowLight: 0, backlit: 0, underExp: 0, balanceLight: 0, bgLight: 0,
    hslChannels: [
      { hue: 0, sat: 0, light: 0 }, { hue: 0, sat: 0, light: 0 }, { hue: 0, sat: 0, light: 0 },
      { hue: 0, sat: 0, light: 0 }, { hue: 0, sat: 0, light: 0 }, { hue: 0, sat: 0, light: 0 },
    ],
    curveRGB: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
  };
  return {
    ...neutral,
    brightness: (g.exposure + g.brightness) / 100,
    contrast: g.contrast / 100,
    saturation: 1 + g.saturation / 100,
    temperature: g.warmth / 100,
    tint: g.tint / 100,
    gamma: 1,
    fade: Math.max(0, g.fade / 100),
    sepia: 0,
    shadow: g.shadows / 100,
    highlight: g.highlights / 100,
    bw: false,
  };
}

export function aiPortraitMakeupPatch(
  style: AIPortraitStyle,
): Partial<MakeupState> {
  switch (style.id) {
    case 'ngoc':
      return {
        lipstick: {
          on: true,
          color: '#FF8FA3',
          style: 'gloss',
          intensity: 0.68,
        },
        blush: { on: true, color: '#FF9EBB', intensity: 0.55 },
        blushPosition: 'igari',
        highlight: { on: true, intensity: 0.45 },
        eyeliner: { on: true, color: '#3D2B1F', intensity: 0.45 },
        lashes: { on: true, intensity: 0.5 },
      };
    case 'codien':
      return {
        lipstick: {
          on: true,
          color: '#C25E6B',
          style: 'matte',
          intensity: 0.62,
        },
        blush: { on: true, color: '#E8A08C', intensity: 0.42 },
        blushPosition: 'cheek',
        browStyle: 'straight',
        eyeliner: { on: true, color: '#2B1D16', intensity: 0.55 },
      };
    case 'studio':
      return {
        lipstick: {
          on: true,
          color: '#D42B4B',
          style: 'gloss',
          intensity: 0.72,
        },
        blush: { on: true, color: '#FF7A90', intensity: 0.48 },
        blushPosition: 'cheek',
        contour: { on: true, intensity: 0.55 },
        highlight: { on: true, intensity: 0.6 },
        eyeliner: { on: true, color: '#1F2937', intensity: 0.7 },
        lashes: { on: true, intensity: 0.65 },
      };
  }
}

export function faceCenterFromLandmarks(
  lm: Point[] | null,
): { x: number; y: number } {
  if (!lm || lm.length === 0) return { x: 0.5, y: 0.42 };

  const points = FACE_OVAL
    .map((index) => lm[index])
    .filter((point): point is Point => point !== undefined);

  if (points.length === 0) return { x: 0.5, y: 0.42 };

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const point of points) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }

  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function applyAIPortrait(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: AIPortraitStyle,
  intensity: number,
  lm: Point[] | null,
): void {
  const t = clamp(intensity, 0, 1);
  if (t <= 0 || w <= 0 || h <= 0) return;

  const params = gradeToColorParams(style.grade);
  const imageData = ctx.getImageData(0, 0, w, h);
  const lut = buildColorLut(params);
  applyColorLut(imageData.data, lut, params, t);
  ctx.putImageData(imageData, 0, 0);

  const center = faceCenterFromLandmarks(lm);
  const centerX = center.x * w;
  const centerY = center.y * h;
  const radius = Math.max(w, h) * 0.7;
  const lightStrength = (style.light / 100) * t;
  const warmColor = style.lightWarmth >= 0 ? '#FFE9C4' : '#D6E9FF';

  ctx.save();
  const lightGradient = ctx.createRadialGradient(
    centerX,
    centerY,
    0,
    centerX,
    centerY,
    radius,
  );
  lightGradient.addColorStop(0, warmColor);
  lightGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = 0.45 * lightStrength;
  ctx.fillStyle = lightGradient;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.2 * lightStrength;
  ctx.fillStyle = lightGradient;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.35 * (style.vignette / 100) * t;
  const vignetteGradient = ctx.createRadialGradient(
    centerX,
    centerY,
    Math.min(w, h) * 0.12,
    centerX,
    centerY,
    Math.max(w, h) * 0.72,
  );
  vignetteGradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignetteGradient.addColorStop(1, 'rgba(0, 0, 0, 1)');
  ctx.fillStyle = vignetteGradient;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function applyAIPortraitState(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: AIPortraitState,
  lm: Point[] | null,
): void {
  if (s.style === 'off') return;
  const style = getAIPortraitStyle(s.style);
  if (style) applyAIPortrait(ctx, w, h, style, s.intensity, lm);
}

let removeAIPortraitHook: (() => void) | null = null;

export function installAIPortraitHook(): () => void {
  if (removeAIPortraitHook) return removeAIPortraitHook;

  const removeHook = registerRenderHook(
    'afterColor',
    (context: RenderHookContext) => {
      const state = context.state as EditState;
      applyAIPortraitState(
        context.ctx,
        context.w,
        context.h,
        state.aiportrait,
        context.landmarks,
      );
    },
  );

  let removed = false;
  const uninstall = (): void => {
    if (removed) return;
    removed = true;
    removeHook();
    if (removeAIPortraitHook === uninstall) removeAIPortraitHook = null;
  };

  removeAIPortraitHook = uninstall;
  return uninstall;
}
