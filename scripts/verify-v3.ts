/* Kiểm chứng Vòng 3 — chạy bằng esbuild bundle rồi node (không cần DOM).
 * Cách chạy: npx -y esbuild scripts/verify-v3.ts --bundle --format=esm --platform=node --outfile=/tmp/verify-v3.mjs && node /tmp/verify-v3.mjs
 */
import { getFilter } from '../src/lib/engine/presets';
import { applyColorPass } from '../src/lib/engine/pixels';
import { defaultState, type AdjustState } from '../src/lib/engine/types';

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

function meanAbsDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let s = 0;
  const n = a.length / 4;
  for (let i = 0; i < a.length; i += 4) {
    s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  }
  return s / n / 3;
}

const W = 64;
const H = 64;
const base = makeImage(W, H);
const baseAdjust = defaultState().adjust;
const filter = getFilter('original');
let fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fail++;
};

const diffFor = (patch: Partial<AdjustState>): number => {
  const d = new Uint8ClampedArray(base);
  applyColorPass(d, { ...baseAdjust, ...patch }, filter, 1, W, H);
  return meanAbsDiff(base, d);
};

// Mỗi slider V3 đổi pixel thật (ngưỡng ≥ 0.5)
const cases: [keyof AdjustState, number][] = [
  ['exposure', 0.5], ['highlights', 0.5], ['shadows', 0.5], ['vibrance', 0.5],
  ['fade', 0.5], ['flash', 0.6], ['light', 0.5], ['ambient', 0.5],
  ['tint', 0.5], ['restore', 0.6], ['skinTone', 0.8], ['splitWarm', 0.8],
  ['splitCool', 0.8], ['hueShift', 0.5], ['hslSat', 0.5], ['hslLight', 0.5],
  ['curve', 0.8], ['brightness', 0.3], ['contrast', 0.3], ['saturation', 0.5],
  ['temperature', 0.5],
];
for (const [key, v] of cases) {
  const diff = diffFor({ [key]: v } as Partial<AdjustState>);
  check(`Slider ${key}=${v} đổi pixel thật`, diff >= 0.5, `diff=${diff.toFixed(2)}`);
}

// Reset từng slider về 0 → về gốc
const allOn: Partial<AdjustState> = {};
for (const [key, v] of cases) (allOn as Record<string, number>)[key] = v;
const dAll = new Uint8ClampedArray(base);
applyColorPass(dAll, { ...baseAdjust, ...allOn }, filter, 1, W, H);
check('Bật tất cả slider đổi pixel mạnh', meanAbsDiff(base, dAll) > 5, `diff=${meanAbsDiff(base, dAll).toFixed(2)}`);
const dReset = new Uint8ClampedArray(base);
applyColorPass(dReset, { ...baseAdjust }, filter, 1, W, H);
check('Reset hết về 0 → về gốc', meanAbsDiff(base, dReset) === 0, `diff=${meanAbsDiff(base, dReset)}`);

// skinTone chỉ đổi vùng da: vùng lam (phải-trên) gần như không đổi
const skin = new Uint8ClampedArray(base);
applyColorPass(skin, { ...baseAdjust, skinTone: 0.8 }, filter, 1, W, H);
let skinDiff = 0; let skinN = 0; let blueDiff = 0; let blueN = 0;
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const d = (Math.abs(skin[i] - base[i]) + Math.abs(skin[i + 1] - base[i + 1]) + Math.abs(skin[i + 2] - base[i + 2])) / 3;
    if (x / W < 0.33) { skinDiff += d; skinN++; }
    if (x / W >= 0.66 && y / H < 0.5) { blueDiff += d; blueN++; }
  }
}
check('skinTone đổi vùng da mạnh, vùng lam gần như không đổi',
  skinDiff / skinN > 5 && blueDiff / blueN < 0.5,
  `da=${(skinDiff / skinN).toFixed(2)} lam=${(blueDiff / blueN).toFixed(2)}`);

// hueShift đổi màu thật: vùng đỏ phải bớt đỏ
const hue = new Uint8ClampedArray(base);
applyColorPass(hue, { ...baseAdjust, hueShift: 0.5 }, filter, 1, W, H);
const redPx = (Math.floor(H * 0.25) * W + Math.floor(W * 0.5)) * 4;
check('hueShift xoay màu vùng đỏ', Math.abs(hue[redPx] - base[redPx]) > 20, `R ${base[redPx]} → ${hue[redPx]}`);

// normalizeState tương thích bản ghi cũ (thiếu field mới → default 0)
import { normalizeState } from '../src/lib/engine/types';
const old = normalizeState({ adjust: { brightness: 0.2, contrast: 0 } });
check('normalizeState bản ghi cũ: field mới = 0, cũ giữ nguyên',
  old.adjust.flash === 0 && old.adjust.curve === 0 && old.adjust.brightness === 0.2);

console.log(fail === 0 ? '\nVÒNG 3 (ENGINE) KIỂM CHỨNG: TẤT CẢ PASS' : `\nVÒNG 3 (ENGINE) KIỂM CHỨNG: ${fail} MỤC FAIL`);
process.exit(fail === 0 ? 0 : 1);
