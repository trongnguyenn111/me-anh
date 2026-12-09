import type { EditState, IPhoneState, Point } from './types';
import {
  applyColorLut,
  buildColorLut,
  type ColorGradeParams,
} from './pixels';
import {
  registerRenderHook,
  type RenderHookContext,
} from './render';
import { FACE_OVAL } from './overlay';

export type IPhoneStyleId = 'rich' | 'vibrant' | 'warm' | 'cool';

export interface IPhoneStyle {
  id: IPhoneStyleId;
  label: string;
  description: string;
  grade: {
    brightness: number;
    contrast: number;
    saturation: number;
    temperature: number;
    tint: number;
    highlights: number;
    shadows: number;
    fade: number;
  };
}

export const IPHONE_STYLES: IPhoneStyle[] = [
  {
    id: 'rich',
    label: 'Tương phản phong phú',
    description:
      'Tương phản sâu, bóng đậm, màu giàu — kiểu Rich Contrast của iPhone.',
    grade: {
      brightness: -2,
      contrast: 22,
      saturation: 10,
      temperature: 2,
      tint: 0,
      highlights: -10,
      shadows: -14,
      fade: 0,
    },
  },
  {
    id: 'vibrant',
    label: 'Rực rỡ',
    description:
      'Màu tươi sáng rực rỡ mà da người vẫn tự nhiên — kiểu Vibrant của iPhone.',
    grade: {
      brightness: 4,
      contrast: 8,
      saturation: 26,
      temperature: 6,
      tint: -4,
      highlights: 6,
      shadows: 4,
      fade: 0,
    },
  },
  {
    id: 'warm',
    label: 'Ấm áp',
    description:
      'Tông vàng ấm như nắng chiều — kiểu Warm của iPhone.',
    grade: {
      brightness: 2,
      contrast: 2,
      saturation: 8,
      temperature: 42,
      tint: -6,
      highlights: 4,
      shadows: 2,
      fade: 4,
    },
  },
  {
    id: 'cool',
    label: 'Mát mẻ',
    description:
      'Tông xanh lạnh, trong trẻo — kiểu Cool của iPhone.',
    grade: {
      brightness: 2,
      contrast: 4,
      saturation: 6,
      temperature: -38,
      tint: 8,
      highlights: 8,
      shadows: 6,
      fade: 0,
    },
  },
];

export function getIPhoneStyle(
  id: IPhoneStyleId | 'off' | null,
): IPhoneStyle | null {
  if (id === 'off' || id === null) {
    return null;
  }

  return IPHONE_STYLES.find((style) => style.id === id) ?? null;
}

function gradeToColorParams(
  grade: IPhoneStyle['grade'],
): ColorGradeParams {
  // SỬA TÍCH HỢP (gộp nhóm D): ColorGradeParams ở source chính đã mở rộng qua vòng 2–4
  // (thêm grain/exposure/vibrance/flash/... + hslChannels/curveRGB); các field mới để
  // trung tính (= không đổi) để grade của vòng 13 giữ nguyên hiệu ứng như bản nhóm D.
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
    brightness: grade.brightness / 100,
    contrast: grade.contrast / 100,
    saturation: 1 + grade.saturation / 100,
    temperature: grade.temperature / 100,
    tint: grade.tint / 100,
    gamma: 1,
    fade: Math.max(0, grade.fade / 100),
    sepia: 0,
    shadow: grade.shadows / 100,
    highlight: grade.highlights / 100,
    bw: false,
  };
}

export function faceBoxFromLandmarks(
  landmarks: Point[] | null,
): { x: number; y: number; w: number; h: number } | null {
  if (landmarks === null || landmarks.length < 468) {
    return null;
  }

  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (const index of FACE_OVAL) {
    const point = landmarks[index];

    if (point === undefined) {
      continue;
    }

    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
    found = true;
  }

  if (!found || maxX <= minX || maxY <= minY) {
    return null;
  }

  return {
    x: minX,
    y: minY,
    w: maxX - minX,
    h: maxY - minY,
  };
}

export function applyIPhoneGrade(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: IPhoneStyle,
  intensity: number,
): void {
  if (intensity <= 0) {
    return;
  }

  const params = gradeToColorParams(style.grade);
  const lut = buildColorLut(params);
  const image = ctx.getImageData(0, 0, w, h);

  applyColorLut(
    image.data,
    lut,
    params,
    Math.min(1, Math.max(0, intensity)),
  );

  ctx.putImageData(image, 0, 0);
}

export function applyIPhoneFlash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  face: { x: number; y: number; w: number; h: number } | null,
  strength: number,
): void {
  if (strength <= 0) {
    return;
  }

  const clampedStrength = Math.min(1, Math.max(0, strength));
  const shortSide = Math.min(w, h);
  const centerX = face === null
    ? w * 0.5
    : (face.x + face.w * 0.5) * w;
  const centerY = face === null
    ? h * 0.42
    : (face.y + face.h * 0.5) * h;
  const radius = face === null
    ? shortSide * 0.55
    : shortSide * Math.max(
        0.3,
        Math.max(face.w, face.h) * 1.2,
      );

  const gradient = ctx.createRadialGradient(
    centerX,
    centerY,
    0,
    centerX,
    centerY,
    radius,
  );

  gradient.addColorStop(
    0,
    `rgba(255, 255, 255, ${0.55 * clampedStrength})`,
  );
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = `rgba(255, 255, 255, ${0.25 * clampedStrength})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function applyIPhonePortrait(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  face: { x: number; y: number; w: number; h: number } | null,
  strength: number,
): void {
  if (strength <= 0) {
    return;
  }

  const shortSide = Math.min(w, h);
  const blurPx = Math.max(1, strength * shortSide * 0.045);
  const featherPx = Math.max(1, shortSide * 0.06);

  const sharpCanvas = document.createElement('canvas');
  sharpCanvas.width = w;
  sharpCanvas.height = h;

  const blurredCanvas = document.createElement('canvas');
  blurredCanvas.width = w;
  blurredCanvas.height = h;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;

  const sharpContext = sharpCanvas.getContext('2d');
  const blurredContext = blurredCanvas.getContext('2d');
  const maskContext = maskCanvas.getContext('2d');

  if (
    sharpContext === null ||
    blurredContext === null ||
    maskContext === null
  ) {
    return;
  }

  sharpContext.drawImage(ctx.canvas, 0, 0, w, h);

  blurredContext.filter = `blur(${blurPx}px)`;
  blurredContext.drawImage(ctx.canvas, 0, 0, w, h);
  blurredContext.filter = 'none';

  // Mask: nền TRONG SUỐT (không tô đen — đen mờ đục sẽ làm destination-in giữ cả ảnh),
  // chỉ vẽ ellipse trắng (mờ viền) quanh mặt.
  const centerX = face === null
    ? w * 0.5
    : (face.x + face.w * 0.5) * w;
  const centerY = face === null
    ? h * 0.5
    : (face.y + face.h * 0.5) * h;
  const radiusX = face === null
    ? w * 0.32
    : face.w * w * 0.5 * 1.35;
  const radiusY = face === null
    ? h * 0.3
    : face.h * h * 0.5 * 1.35;

  maskContext.save();
  maskContext.filter = `blur(${featherPx}px)`;
  maskContext.fillStyle = 'white';
  maskContext.beginPath();
  maskContext.ellipse(
    centerX,
    centerY,
    radiusX,
    radiusY,
    0,
    0,
    Math.PI * 2,
  );
  maskContext.fill();
  maskContext.restore();

  const foregroundCanvas = document.createElement('canvas');
  foregroundCanvas.width = w;
  foregroundCanvas.height = h;

  const foregroundContext = foregroundCanvas.getContext('2d');

  if (foregroundContext === null) {
    return;
  }

  foregroundContext.drawImage(sharpCanvas, 0, 0);
  foregroundContext.globalCompositeOperation = 'destination-in';
  foregroundContext.drawImage(maskCanvas, 0, 0);

  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(blurredCanvas, 0, 0);
  ctx.drawImage(foregroundCanvas, 0, 0);
  ctx.restore();
}

export function renderIPhone(
  source: HTMLCanvasElement,
  opts: IPhoneState,
  face: { x: number; y: number; w: number; h: number } | null,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;

  const context = canvas.getContext('2d');

  if (context === null) {
    return canvas;
  }

  context.drawImage(source, 0, 0);

  const style = getIPhoneStyle(opts.style);

  if (style !== null) {
    applyIPhoneGrade(
      context,
      canvas.width,
      canvas.height,
      style,
      opts.intensity,
    );
  }

  if (opts.flash > 0) {
    applyIPhoneFlash(
      context,
      canvas.width,
      canvas.height,
      face,
      opts.flash,
    );
  }

  if (opts.portrait > 0) {
    applyIPhonePortrait(
      context,
      canvas.width,
      canvas.height,
      face,
      opts.portrait,
    );
  }

  return canvas;
}

let installed = false;
let uninstallIPhoneHook: (() => void) | null = null;

function getIPhoneState(
  context: RenderHookContext,
): IPhoneState {
  return (context.state as EditState).iphone;
}

export function installIPhoneHook(): () => void {
  if (installed && uninstallIPhoneHook !== null) {
    return uninstallIPhoneHook;
  }

  const removeAfterColor = registerRenderHook(
    'afterColor',
    (context: RenderHookContext) => {
      const iphone = getIPhoneState(context);
      const style = getIPhoneStyle(iphone.style);
      const face = faceBoxFromLandmarks(context.landmarks);

      if (style !== null) {
        applyIPhoneGrade(
          context.ctx,
          context.w,
          context.h,
          style,
          iphone.intensity,
        );
      }

      if (iphone.flash > 0) {
        applyIPhoneFlash(
          context.ctx,
          context.w,
          context.h,
          face,
          iphone.flash,
        );
      }
    },
  );

  const removeBeforeOverlays = registerRenderHook(
    'beforeOverlays',
    (context: RenderHookContext) => {
      const iphone = getIPhoneState(context);

      if (iphone.portrait <= 0) {
        return;
      }

      applyIPhonePortrait(
        context.ctx,
        context.w,
        context.h,
        faceBoxFromLandmarks(context.landmarks),
        iphone.portrait,
      );
    },
  );

  installed = true;

  uninstallIPhoneHook = () => {
    removeAfterColor();
    removeBeforeOverlays();
    installed = false;
    uninstallIPhoneHook = null;
  };

  return uninstallIPhoneHook;
}

export const DEFAULT_IPHONE: IPhoneState = {
  style: 'off',
  intensity: 0.8,
  flash: 0,
  portrait: 0,
};
