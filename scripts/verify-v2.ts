/* Kiểm chứng Vòng 2 — chạy bằng esbuild bundle rồi node (không cần DOM).
 * Cách chạy: ./node_modules/.bin/esbuild scripts/verify-v2.ts --bundle --format=esm --platform=node --outfile=/tmp/verify-v2.mjs && node /tmp/verify-v2.mjs
 */
import { FILTERS, getFilter, listFiltersByGroup, searchFilters } from '../src/lib/engine/presets';
import { applyColorPass } from '../src/lib/engine/pixels';
import { defaultState } from '../src/lib/engine/types';

function makeImage(w: number, h: number): Uint8ClampedArray {
  // Ảnh test tổng hợp: nửa trái đỏ ấm, nửa phải lam lạnh, có vùng tối/sáng.
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const nx = x / w;
      const ny = y / h;
      const bright = 60 + Math.round(140 * nx * (1 - ny * 0.4));
      if (nx < 0.5) {
        d[i] = Math.min(255, bright + 70); d[i + 1] = Math.round(bright * 0.55); d[i + 2] = Math.round(bright * 0.4);
      } else {
        d[i] = Math.round(bright * 0.4); d[i + 1] = Math.round(bright * 0.6); d[i + 2] = Math.min(255, bright + 70);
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
const adjust = defaultState().adjust;
let fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fail++;
};

check('Tổng số filter = 65', FILTERS.length === 65, `thực tế ${FILTERS.length}`);
check('Nhóm LOMO = 7', listFiltersByGroup('LOMO').length === 7, `thực tế ${listFiltersByGroup('LOMO').length}`);
check('Nhóm CCD = 8', listFiltersByGroup('CCD').length === 8, `thực tế ${listFiltersByGroup('CCD').length}`);
check('Nhóm AI Flash = 3', listFiltersByGroup('AI Flash').length === 3);
check('Nhóm Phim = 10', listFiltersByGroup('Phim').length === 10, `thực tế ${listFiltersByGroup('Phim').length}`);
check('Nhóm Nghệ thuật = 2', listFiltersByGroup('Nghệ thuật').length === 2);
check('Nhóm Chân dung = 3', listFiltersByGroup('Chân dung').length === 3, `thực tế ${listFiltersByGroup('Chân dung').length}`);
check('Tìm "lomo" ra 7', searchFilters('lomo').length === 7, `thực tế ${searchFilters('lomo').length}`);
check('Tìm "kodak" ra Kodak Gold', searchFilters('kodak').some((f) => f.id === 'film-kodak-gold'));
check('Tìm "ccd" ra 8', searchFilters('ccd').length === 8, `thực tế ${searchFilters('ccd').length}`);
check('Preset cũ "natural" còn tồn tại', getFilter('natural').id === 'natural');
check('Preset cũ "bw" còn tồn tại', getFilter('bw').id === 'bw');

const diffFor = (id: string, strength = 1): number => {
  const d = new Uint8ClampedArray(base);
  applyColorPass(d, adjust, getFilter(id), strength, W, H);
  return meanAbsDiff(base, d);
};

for (const id of ['lomo-punch', 'ccd-flash', 'aiflash-vintage', 'film-kodak-gold', 'art-pop']) {
  const diff = diffFor(id);
  check(`Preset mới ${id} đổi pixel thật (diff ≥ 0.5)`, diff >= 0.5, `diff=${diff.toFixed(2)}`);
}
const oldDiff = diffFor('natural');
check('Preset cũ natural vẫn đổi pixel', oldDiff >= 0.5, `diff=${oldDiff.toFixed(2)}`);
const origDiff = diffFor('original');
check('Preset Gốc không đổi pixel', origDiff === 0, `diff=${origDiff}`);
const zeroDiff = diffFor('lomo-punch', 0);
check('Cường độ 0 → không đổi pixel', zeroDiff === 0, `diff=${zeroDiff}`);
// Tính ổn định: áp 2 lần cho cùng kết quả (grain xác định, không random)
const d1 = new Uint8ClampedArray(base);
applyColorPass(d1, adjust, getFilter('ccd-night'), 1, W, H);
const d2 = new Uint8ClampedArray(base);
applyColorPass(d2, adjust, getFilter('ccd-night'), 1, W, H);
check('Áp cùng preset 2 lần cho kết quả giống hệt', meanAbsDiff(d1, d2) === 0);
// Vignette/overlay nối thật: preset có vignette cao phải tối góc hơn tâm
const vig = new Uint8ClampedArray(base);
applyColorPass(vig, adjust, getFilter('lomo-turbo'), 1, W, H);
const cornerBefore = base[0] + base[1] + base[2];
const cornerAfter = vig[0] + vig[1] + vig[2];
check('Vignette làm tối góc ảnh', cornerAfter < cornerBefore, `góc ${cornerBefore} → ${cornerAfter}`);
// Overlay nối thật: preset cũ korea_peach (có overlay soft-light) phải đổi pixel
const ovDiff = diffFor('korea_peach');
check('Preset cũ có overlay (korea_peach) đổi pixel', ovDiff >= 0.5, `diff=${ovDiff.toFixed(2)}`);
// Grain: preset grain cao đổi pixel ngay cả trên vùng phẳng
const flat = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < flat.length; i += 4) { flat[i] = 128; flat[i + 1] = 128; flat[i + 2] = 128; flat[i + 3] = 255; }
const g = new Uint8ClampedArray(flat);
applyColorPass(g, adjust, getFilter('film-hp5'), 1, W, H);
check('Grain đổi pixel trên vùng phẳng (film-hp5)', meanAbsDiff(flat, g) > 0, `diff=${meanAbsDiff(flat, g).toFixed(2)}`);

console.log(fail === 0 ? '\nVÒNG 2 KIỂM CHỨNG: TẤT CẢ PASS' : `\nVÒNG 2 KIỂM CHỨNG: ${fail} MỤC FAIL`);
process.exit(fail === 0 ? 0 : 1);
