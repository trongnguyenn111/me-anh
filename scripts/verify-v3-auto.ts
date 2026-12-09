/* Kiểm chứng Vòng 3 — auto/ai/natural (không cần DOM, dùng analyzeImageData + FromStats).
 * Cách chạy: npx -y esbuild scripts/verify-v3-auto.ts --bundle --format=esm --platform=node --outfile=/tmp/verify-v3-auto.mjs && node /tmp/verify-v3-auto.mjs
 */
import {
  analyzeImageData,
  computeAutoAdjustmentsFromStats,
  computeNaturalPresetFromStats,
  downsampleMask,
} from '../src/lib/engine/autoAdjust';

function makeImage(w: number, h: number, kind: 'dark' | 'bright' | 'backlit' | 'normal' | 'cold'): Uint8ClampedArray {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const nx = x / w;
      const ny = y / h;
      let r = 128; let g = 128; let b = 128;
      if (kind === 'dark') { r = 40; g = 42; b = 45; }
      if (kind === 'bright') { r = 240; g = 240; b = 235; }
      if (kind === 'normal') { r = 110 + Math.round(20 * Math.sin(nx * 6)); g = 115; b = 120; }
      if (kind === 'cold') { r = 100; g = 130; b = 190; }
      if (kind === 'backlit') {
        // Nền sáng gắt, chủ thể (giữa) tối
        if (nx > 0.3 && nx < 0.7 && ny > 0.3 && ny < 0.7) { r = 45; g = 45; b = 48; }
        else { r = 235; g = 235; b = 230; }
      }
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
    }
  }
  return d;
}

let fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fail++;
};

const W = 64; const H = 64;
const stats = (kind: 'dark' | 'bright' | 'backlit' | 'normal' | 'cold', mask?: Float32Array | null) =>
  analyzeImageData(makeImage(W, H, kind), W, H, mask ?? null, null);

// 1. Ảnh tối → auto phơi sáng dương; ảnh sáng gắt → phơi sáng âm
const autoDark = computeAutoAdjustmentsFromStats(stats('dark'), 'auto');
check('Auto ảnh tối: exposure > 0', autoDark.exposure > 0, `exposure=${autoDark.exposure}`);
const autoBright = computeAutoAdjustmentsFromStats(stats('bright'), 'auto');
check('Auto ảnh sáng: exposure < 0', autoBright.exposure < 0, `exposure=${autoBright.exposure}`);
check('Auto ảnh sáng: highlights < 0', autoBright.highlights < 0, `highlights=${autoBright.highlights}`);
check('Auto ảnh tối: shadows > 0', autoDark.shadows > 0, `shadows=${autoDark.shadows}`);

// 2. Auto vs AI khác nhau trên ảnh ngược sáng (ai phát hiện backlit, auto không)
const aiBacklit = computeAutoAdjustmentsFromStats(stats('backlit'), 'ai');
const autoBacklit = computeAutoAdjustmentsFromStats(stats('backlit'), 'auto');
check('AI ngược sáng: backlit > 0', (aiBacklit.backlit ?? 0) > 0, `backlit=${aiBacklit.backlit}`);
check('AI ngược sáng: lowLight > 0', (aiBacklit.lowLight ?? 0) > 0, `lowLight=${aiBacklit.lowLight}`);
check('Auto ngược sáng: không có backlit', autoBacklit.backlit === undefined);
check('Auto và AI cho kết quả khác nhau trên ảnh ngược sáng (ai có backlit/lowLight, auto không)',
  (aiBacklit.backlit ?? 0) !== (autoBacklit.backlit ?? 0) || (aiBacklit.lowLight ?? 0) !== (autoBacklit.lowLight ?? 0),
  `auto backlit=${autoBacklit.backlit} lowLight=${autoBacklit.lowLight} | ai backlit=${aiBacklit.backlit} lowLight=${aiBacklit.lowLight}`);

// 3. Person mask: chủ thể tối + nền sáng → auto ưu tiên chủ thể (exposure theo subjectMean)
const mask = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  mask[y * W + x] = x / W > 0.3 && x / W < 0.7 && y / H > 0.3 && y / H < 0.7 ? 1 : 0;
}
const withMask = computeAutoAdjustmentsFromStats(stats('backlit', mask), 'auto');
check('Auto có mask người: usedPersonMask=true', withMask.usedPersonMask === true);
check('Auto có mask: subjectMean tối (~0.18), backgroundMean sáng (~0.92)',
  (withMask.subjectMean ?? 1) < 0.3 && (withMask.backgroundMean ?? 0) > 0.8,
  `subject=${withMask.subjectMean?.toFixed(2)} bg=${withMask.backgroundMean?.toFixed(2)}`);

// 4. Tự nhiên thích ứng: ảnh tối vs ảnh sáng gắt cho exposure khác nhau; ảnh lạnh ấm hơn
const natDark = computeNaturalPresetFromStats(stats('dark'));
const natBright = computeNaturalPresetFromStats(stats('bright'));
check('Tự nhiên: ảnh tối exposure > ảnh sáng', natDark.exposure > natBright.exposure,
  `tối=${natDark.exposure} sáng=${natBright.exposure}`);
const natCold = computeNaturalPresetFromStats(stats('cold'));
check('Tự nhiên: ảnh lạnh warmth >= 5', natCold.warmth >= 5, `warmth=${natCold.warmth}`);
check('Tự nhiên ảnh sáng gắt: highlights < -5', natBright.highlights < -5, `highlights=${natBright.highlights}`);
check('Tự nhiên: saturation trong 0..8', natDark.saturation >= 0 && natDark.saturation <= 8, `sat=${natDark.saturation}`);

// 5. downsampleMask: mask 128x128 nửa trái 1 → 64x64 giữ đúng
const big = new Float32Array(128 * 128);
for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) big[y * 128 + x] = x < 64 ? 1 : 0;
const small = downsampleMask(big, 128, 128, 64, 64);
check('downsampleMask giữ biên trái/phải', small[0] === 1 && small[63] === 0 && small[32 * 64] === 1,
  `left=${small[0]} right=${small[63]}`);

console.log(fail === 0 ? '\nVÒNG 3 (AUTO) KIỂM CHỨNG: TẤT CẢ PASS' : `\nVÒNG 3 (AUTO) KIỂM CHỨNG: ${fail} MỤC FAIL`);
process.exit(fail === 0 ? 0 : 1);
