/* Kiểm chứng Vòng 4 — chạy bằng esbuild bundle rồi node (không cần DOM).
 * Cách chạy: npx -y esbuild scripts/verify-v4.ts --bundle --format=esm --platform=node --outfile=/tmp/verify-v4.mjs && node /tmp/verify-v4.mjs
 */
import { getFilter } from '../src/lib/engine/presets';
import {
  applyColorPass,
  applyLocalAdjust,
  buildCurveLut,
  mergeColorParams,
} from '../src/lib/engine/pixels';
import { defaultState, normalizeState, type AdjustState } from '../src/lib/engine/types';

function makeImage(w: number, h: number): Uint8ClampedArray {
  // Trái: tông da; giữa: đỏ/lục rực; phải: lam + vùng tối/sáng.
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const nx = x / w;
      const ny = y / h;
      if (nx < 0.33) {
        d[i] = 200; d[i + 1] = 150 + Math.round(20 * ny); d[i + 2] = 120;
      } else if (nx < 0.66) {
        if (ny < 0.5) { d[i] = 200; d[i + 1] = 60; d[i + 2] = 60; }
        else { d[i] = 60; d[i + 1] = 180; d[i + 2] = 80; }
      } else if (ny < 0.5) {
        d[i] = 60; d[i + 1] = 80; d[i + 2] = 200;
      } else if (ny < 0.75) {
        d[i] = 30; d[i + 1] = 30; d[i + 2] = 35;
      } else {
        d[i] = 230; d[i + 1] = 230; d[i + 2] = 225;
      }
      d[i + 3] = 255;
    }
  }
  return d;
}

function makeNoisyImage(w: number, h: number): Uint8ClampedArray {
  const d = makeImage(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const n = ((x * 73 + y * 131) % 41) - 20; // nhiễu xác định ±20
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
  }
  return d;
}

function meanAbsDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let s = 0;
  const n = a.length / 4;
  for (let i = 0; i < a.length; i += 4) {
    s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  }
  return s / n / 3;
}

function regionDiff(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
): number {
  let s = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      n++;
    }
  }
  return s / n / 3;
}

function changedCount(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
  }
  return n;
}

const W = 64;
const H = 64;
const base = makeImage(W, H);
const noisy = makeNoisyImage(W, H);
const baseAdjust = defaultState().adjust;
const filter = getFilter('original');
let fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fail++;
};

const diffFor = (patch: Partial<AdjustState>, src: Uint8ClampedArray = base): number => {
  const d = new Uint8ClampedArray(src);
  applyColorPass(d, { ...baseAdjust, ...patch }, filter, 1, W, H);
  return meanAbsDiff(src, d);
};

// 1. Mỗi slider mới V4 đổi pixel thật (ngưỡng ≥ 0,5)
const cases: [keyof AdjustState, number][] = [
  ['sharpen', 1], ['clarity', 1], ['definition', 1], ['grain', 1],
  ['vignette', 1], ['flashPro', 1], ['lowLight', 1],
  ['backlit', 1], ['underExp', 1], ['balanceLight', 0.8], ['bgLight', 1],
];
for (const [key, v] of cases) {
  const diff = diffFor({ [key]: v } as Partial<AdjustState>);
  check(`Slider ${key}=${v} đổi pixel thật`, diff >= 0.5, `diff=${diff.toFixed(2)}`);
}
// Tán sắc: công thức ref off = chromatic*0.02*r (r tính bằng pixel) nên trên ảnh
// 64×64 độ lệch < 1px gần như không đổi pixel — đo trên ảnh 256×256 (off tới ~3,6px).
const W2 = 256;
const H2 = 256;
const baseBig = makeImage(W2, H2);
const dChrom = new Uint8ClampedArray(baseBig);
applyColorPass(dChrom, { ...baseAdjust, chromatic: 1 }, filter, 1, W2, H2);
check('Slider chromatic=1 đổi pixel thật (ảnh 256)', meanAbsDiff(baseBig, dChrom) >= 0.5, `diff=${meanAbsDiff(baseBig, dChrom).toFixed(2)}`);
// denoise cần ảnh nhiễu mới đo được (ảnh phẳng blur ≈ gốc)
const dDenoise = new Uint8ClampedArray(noisy);
applyColorPass(dDenoise, { ...baseAdjust, denoise: 1 }, filter, 1, W, H);
check('Slider denoise=1 làm mịn ảnh nhiễu', meanAbsDiff(noisy, dDenoise) >= 0.5, `diff=${meanAbsDiff(noisy, dDenoise).toFixed(2)}`);

// 2. merge cộng gộp grain/vignette/flashPro (adjust + filter)
const hp5 = getFilter('film-hp5');
const hp5Grain = hp5.p.grain ?? 0;
const merged = mergeColorParams({ ...baseAdjust, grain: 0.5 }, hp5);
check(
  'merge grain cộng gộp adjust+filter',
  Math.abs(merged.grain - Math.min(1, 0.5 + hp5Grain)) < 1e-9,
  `film-hp5 grain=${hp5Grain}, merged=${merged.grain}`,
);
check(
  'merge vignette/flashPro có mặt',
  typeof merged.vignette === 'number' && typeof merged.flashPro === 'number',
  `vignette=${merged.vignette}, flashPro=${merged.flashPro}`,
);

// 3. HSL kênh Đỏ: sat=-100 → vùng đỏ bạc màu, vùng lam không đổi
const zeroCh = [
  { hue: 0, sat: 0, light: 0 },
  { hue: 0, sat: 0, light: 0 },
  { hue: 0, sat: 0, light: 0 },
  { hue: 0, sat: 0, light: 0 },
  { hue: 0, sat: 0, light: 0 },
  { hue: 0, sat: 0, light: 0 },
];
const redDesat = zeroCh.map((c, i) => (i === 0 ? { hue: 0, sat: -100, light: 0 } : c));
const dHsl = new Uint8ClampedArray(base);
applyColorPass(dHsl, { ...baseAdjust, hslChannels: redDesat }, filter, 1, W, H);
const redDiff = regionDiff(base, dHsl, W, 21, 42, 0, 32); // vùng đỏ
const blueDiff = regionDiff(base, dHsl, W, 43, 64, 0, 32); // vùng lam
check('HSL kênh Đỏ sat=-100 bạc màu vùng đỏ', redDiff >= 5, `vùng đỏ diff=${redDiff.toFixed(2)}`);
check('HSL kênh Đỏ không chạm vùng lam', blueDiff < 1, `vùng lam diff=${blueDiff.toFixed(2)}`);

// 4. Đường cong vẽ tay: kéo điểm giữa lên → vùng tối sáng rõ
const curveUp = [
  { x: 0, y: 0 },
  { x: 0.5, y: 0.8 },
  { x: 1, y: 1 },
];
const dCurve = new Uint8ClampedArray(base);
applyColorPass(dCurve, { ...baseAdjust, curveRGB: curveUp }, filter, 1, W, H);
const darkDiff = regionDiff(base, dCurve, W, 43, 64, 32, 48); // vùng tối (30,30,35)
let darkMeanBefore = 0;
let darkMeanAfter = 0;
for (let y = 32; y < 48; y++) {
  for (let x = 43; x < 64; x++) {
    const i = (y * W + x) * 4;
    darkMeanBefore += (base[i] + base[i + 1] + base[i + 2]) / 3;
    darkMeanAfter += (dCurve[i] + dCurve[i + 1] + dCurve[i + 2]) / 3;
  }
}
darkMeanBefore /= 16 * 21;
darkMeanAfter /= 16 * 21;
check('Curve kéo giữa lên làm sáng vùng tối', darkMeanAfter - darkMeanBefore >= 5, `vùng tối ${darkMeanBefore.toFixed(1)} → ${darkMeanAfter.toFixed(1)} (diff=${darkDiff.toFixed(2)})`);
// buildCurveLut: identity + S-curve preset
const lutId = buildCurveLut([
  { x: 0, y: 0 },
  { x: 1, y: 1 },
]);
check('buildCurveLut identity', Math.abs(lutId[128] - 128 / 255) < 0.01, `lut[128]=${lutId[128].toFixed(3)}`);
const lutS = buildCurveLut([
  { x: 0, y: 0 },
  { x: 0.25, y: 0.2 },
  { x: 0.75, y: 0.8 },
  { x: 1, y: 1 },
]);
check('buildCurveLut S-curve tối vùng tối, sáng vùng sáng', lutS[64] < 64 / 255 && lutS[192] > 192 / 255, `lut[64]=${lutS[64].toFixed(3)}, lut[192]=${lutS[192].toFixed(3)}`);

// 5. Cọ cục bộ: r nhỏ vs r lớn → vùng đổi rộng khác nhau rõ rệt
const dSmall = new Uint8ClampedArray(base);
applyLocalAdjust(dSmall, W, H, [{ x: 0.5, y: 0.5, r: 0.05 }], 1);
const dBig = new Uint8ClampedArray(base);
applyLocalAdjust(dBig, W, H, [{ x: 0.5, y: 0.5, r: 0.25 }], 1);
const cSmall = changedCount(base, dSmall);
const cBig = changedCount(base, dBig);
check('Cọ r=5% đổi ít pixel hơn r=25%', cSmall > 0 && cBig > cSmall * 5, `nhỏ=${cSmall}px, lớn=${cBig}px`);
const dNoStroke = new Uint8ClampedArray(base);
applyLocalAdjust(dNoStroke, W, H, [], 1);
check('Không có nét cọ → không đổi pixel', changedCount(base, dNoStroke) === 0);
const dZeroBright = new Uint8ClampedArray(base);
applyLocalAdjust(dZeroBright, W, H, [{ x: 0.5, y: 0.5, r: 0.25 }], 0);
check('localBrightness=0 → không đổi pixel', changedCount(base, dZeroBright) === 0);
// Cọ qua applyColorPass + hook path (state đầy đủ)
const dBrushPass = new Uint8ClampedArray(base);
applyColorPass(
  dBrushPass,
  { ...baseAdjust, localBrightness: 1, localStrokes: [{ x: 0.5, y: 0.5, r: 0.25 }] },
  filter,
  1,
  W,
  H,
);
check('Cọ cục bộ qua state (chưa nối hook) không đổi pixel', changedCount(base, dBrushPass) === 0, 'local chỉ chạy qua hook afterColor — xem verify tay ở UI');

// 6. normalizeState giữ mảng đã lưu, thiếu → default, sai → clamp/sort/cắt
const saved = normalizeState({
  adjust: {
    hslChannels: [
      { hue: 500, sat: -200, light: 10 },
      { hue: 0, sat: 0, light: 0 },
      { hue: 0, sat: 0, light: 0 },
      { hue: 0, sat: 0, light: 0 },
      { hue: 0, sat: 0, light: 0 },
      { hue: 0, sat: 0, light: 0 },
      { hue: 99, sat: 99, light: 99 },
    ],
    curveRGB: [
      { x: 1, y: 1 },
      { x: 0.5, y: 0.8 },
      { x: 0, y: 0 },
    ],
    localStrokes: [{ x: 0.5, y: 0.5, r: 0.12 }],
    localBrushRadius: 0.2,
    sharpen: 0.7,
  },
});
check('normalize giữ hslChannels, clamp ±100, đúng 6 kênh', saved.adjust.hslChannels.length === 6 && saved.adjust.hslChannels[0].hue === 100 && saved.adjust.hslChannels[0].sat === -100 && saved.adjust.hslChannels[0].light === 10, JSON.stringify(saved.adjust.hslChannels[0]));
check('normalize sort curveRGB theo x, giữ đầu 0 cuối 1', saved.adjust.curveRGB.length === 3 && saved.adjust.curveRGB[0].x === 0 && saved.adjust.curveRGB[1].x === 0.5 && saved.adjust.curveRGB[2].x === 1, JSON.stringify(saved.adjust.curveRGB));
check('normalize giữ localStrokes + field số mới', saved.adjust.localStrokes.length === 1 && saved.adjust.localBrushRadius === 0.2 && saved.adjust.sharpen === 0.7);
const missing = normalizeState({ adjust: {} });
check('normalize thiếu mảng → default', missing.adjust.hslChannels.length === 6 && missing.adjust.curveRGB.length === 2 && missing.adjust.curveRGB[0].x === 0 && missing.adjust.localStrokes.length === 0 && missing.adjust.localBrushRadius === 0.12);
const many = normalizeState({
  adjust: { localStrokes: Array.from({ length: 2500 }, () => ({ x: 0.5, y: 0.5, r: 0.1 })) },
});
check('normalize cắt localStrokes tối đa 2000', many.adjust.localStrokes.length === 2000, `len=${many.adjust.localStrokes.length}`);

// 7. Reset tất cả slider V4 về 0 → về gốc
const allOn: Partial<AdjustState> = {};
for (const [key, v] of cases) (allOn as Record<string, number>)[key] = v;
(allOn as Record<string, number>).denoise = 1;
const dAll = new Uint8ClampedArray(base);
applyColorPass(dAll, { ...baseAdjust, ...allOn }, filter, 1, W, H);
check('Bật tất cả slider V4 đổi pixel mạnh', meanAbsDiff(base, dAll) > 5, `diff=${meanAbsDiff(base, dAll).toFixed(2)}`);
const dReset = new Uint8ClampedArray(base);
applyColorPass(dReset, { ...baseAdjust }, filter, 1, W, H);
check('Reset hết về 0 → về gốc', meanAbsDiff(base, dReset) === 0, `diff=${meanAbsDiff(base, dReset).toFixed(2)}`);

// 8. Bản ghi cũ (không có field V4) vẫn normalize được
const legacy = normalizeState({ adjust: { brightness: 0.2, exposure: 0.1 } });
check('normalize bản ghi cũ: field mới = 0, cũ giữ nguyên', legacy.adjust.brightness === 0.2 && legacy.adjust.exposure === 0.1 && legacy.adjust.sharpen === 0 && legacy.adjust.hslChannels.length === 6);

console.log(fail === 0 ? '\nV4: TẤT CẢ PASS' : `\nV4: ${fail} MỤC FAIL`);
process.exit(fail === 0 ? 0 : 1);
