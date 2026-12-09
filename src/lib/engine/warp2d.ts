export interface WarpMap {
  sx: number;
  sy: number;
}

export type WarpFn = (
  x: number,
  y: number,
  w: number,
  h: number,
) => WarpMap | null;

export interface Pt2 {
  x: number;
  y: number;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function smoothstep(
  edge0: number,
  edge1: number,
  x: number,
): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function gaussian1d(d: number, sigma: number): number {
  if (sigma <= 0) return 0;
  const ratio = d / sigma;
  return Math.exp(-0.5 * ratio * ratio);
}

export function warpImageData(src: ImageData, mapFn: WarpFn): ImageData {
  const { width: w, height: h, data: source } = src;
  const dst = new ImageData(w, h);
  const output = dst.data;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dstIndex = (y * w + x) * 4;
      const mapped = mapFn(x, y, w, h);

      if (mapped === null) {
        output[dstIndex] = source[dstIndex]!;
        output[dstIndex + 1] = source[dstIndex + 1]!;
        output[dstIndex + 2] = source[dstIndex + 2]!;
        output[dstIndex + 3] = source[dstIndex + 3]!;
        continue;
      }

      const sx = clamp(mapped.sx, 0, w - 1);
      const sy = clamp(mapped.sy, 0, h - 1);
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(x0 + 1, w - 1);
      const y1 = Math.min(y0 + 1, h - 1);
      const tx = sx - x0;
      const ty = sy - y0;

      const i00 = (y0 * w + x0) * 4;
      const i10 = (y0 * w + x1) * 4;
      const i01 = (y1 * w + x0) * 4;
      const i11 = (y1 * w + x1) * 4;

      for (let channel = 0; channel < 4; channel += 1) {
        const top =
          source[i00 + channel]! * (1 - tx) +
          source[i10 + channel]! * tx;
        const bottom =
          source[i01 + channel]! * (1 - tx) +
          source[i11 + channel]! * tx;
        output[dstIndex + channel] = Math.round(
          top * (1 - ty) + bottom * ty,
        );
      }
    }
  }

  return dst;
}

export function warpCanvas(
  canvas: HTMLCanvasElement,
  mapFn: WarpFn,
): void {
  const context = canvas.getContext('2d');
  if (!context) return;

  const { width, height } = canvas;
  const source = context.getImageData(0, 0, width, height);
  const warped = warpImageData(source, mapFn);
  context.putImageData(warped, 0, 0);
}

export function homographyFromPoints(
  src: Pt2[],
  dst: Pt2[],
): number[] | null {
  if (src.length !== 4 || dst.length !== 4) return null;

  const matrix: number[][] = [];

  for (let i = 0; i < 4; i += 1) {
    const { x, y } = src[i]!;
    const { x: xp, y: yp } = dst[i]!;

    matrix.push([x, y, 1, 0, 0, 0, -xp * x, -xp * y, xp]);
    matrix.push([0, 0, 0, x, y, 1, -yp * x, -yp * y, yp]);
  }

  for (let column = 0; column < 8; column += 1) {
    let pivotRow = column;
    let pivotMagnitude = Math.abs(matrix[column]![column]!);

    for (let row = column + 1; row < 8; row += 1) {
      const magnitude = Math.abs(matrix[row]![column]!);
      if (magnitude > pivotMagnitude) {
        pivotMagnitude = magnitude;
        pivotRow = row;
      }
    }

    if (pivotMagnitude < 1e-12) return null;

    if (pivotRow !== column) {
      [matrix[column], matrix[pivotRow]] = [
        matrix[pivotRow]!,
        matrix[column]!,
      ];
    }

    const pivot = matrix[column]![column]!;
    for (let j = column; j <= 8; j += 1) {
      matrix[column]![j] = matrix[column]![j]! / pivot;
    }

    for (let row = 0; row < 8; row += 1) {
      if (row === column) continue;
      const factor = matrix[row]![column]!;
      for (let j = column; j <= 8; j += 1) {
        matrix[row]![j] =
          matrix[row]![j]! - factor * matrix[column]![j]!;
      }
    }
  }

  const h = matrix.map((row) => row[8]!);
  return [...h, 1];
}

export function applyHomography(H: number[], x: number, y: number): Pt2 {
  const w = H[6]! * x + H[7]! * y + H[8]!;
  if (Math.abs(w) < 1e-12) return { x, y };

  return {
    x: (H[0]! * x + H[1]! * y + H[2]!) / w,
    y: (H[3]! * x + H[4]! * y + H[5]!) / w,
  };
}

export function applyTiltWarp(
  canvas: HTMLCanvasElement,
  pitch: number,
  yaw: number,
): void {
  const w = canvas.width;
  const h = canvas.height;
  if (w <= 0 || h <= 0) return;

  const p = clamp(pitch, -100, 100) / 100;
  const yw = clamp(yaw, -100, 100) / 100;
  if (Math.abs(p) < 0.001 && Math.abs(yw) < 0.001) return;

  const yawK = yw * 0.14;
  const pitchK = p * 0.14;

  const src: Pt2[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  const dst: Pt2[] = [
    { x: yawK * w * 0.5 + pitchK * w * 0.18, y: pitchK * h * 0.5 },
    { x: w + yawK * w * 0.5 - pitchK * w * 0.18, y: -pitchK * h * 0.5 },
    {
      x: w - yawK * w * 0.5 - pitchK * w * 0.18,
      y: h - pitchK * h * 0.5,
    },
    {
      x: -yawK * w * 0.5 + pitchK * w * 0.18,
      y: h + pitchK * h * 0.5,
    },
  ];

  const homography = homographyFromPoints(dst, src);
  if (!homography) return;

  const overscan = 1.03;
  const cx = w * 0.5;
  const cy = h * 0.5;

  warpCanvas(canvas, (x, y) => {
    const point = applyHomography(homography, x, y);
    // Overscan trên ĐẦU RA (như ref): co nhẹ về tâm để góc nghiêng không lộ pixel trống.
    const ox = (point.x - cx) / overscan + cx;
    const oy = (point.y - cy) / overscan + cy;
    return { sx: ox, sy: oy };
  });
}
