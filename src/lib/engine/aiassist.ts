/* Trợ lý AI — VÒNG 41 (F9).
 *
 * Meitu có "AI Assistant — khoanh vùng + ra lệnh bằng chữ"
 * (MEITU-COMPARISON-39 §3, What's New v12.23.5, CẦN SERVER).
 * Bản Meitu thật cần server nên KHÔNG làm bản thật; đây là bản GẦN ĐÚNG
 * CLIENT: khoanh vùng người bằng mask smartSelection đã có, rồi chọn 1
 * trong 5 lệnh CÓ SẴN dưới đây — KHÔNG phải AI hiểu lời nói như Meitu.
 * Panel ghi rõ điều này; tool không nhận là AI hiểu lệnh chữ.
 *
 * ÁNH XẠ LỆNH → OP ENGINE ĐÃ CÓ (không viết lại bộ chọn vùng, không
 * viết lại bộ lấp nền):
 * - brighten: cộng sáng kiểu applyColorLut (v += brightness*0.6, thang
 *   0..1) với brightness = 0.35, chỉ trong vùng mask.
 * - saturate: nhân bão hoà quanh luma kiểu applyColorLut (hệ số 1.5),
 *   chỉ trong vùng mask.
 * - smooth: box blur (kiểu blur.ts, tách được, mép replicate) rồi blend
 *   trong vùng.
 * - blurOutside: cùng box blur đó, blend NGƯỢC (trong vùng giữ nguyên,
 *   ngoài vùng mờ) — kiểu bokeh nhưng theo mask người đã chọn.
 * - erase: GỌI applySelectionEditImageData({ type: 'delete' }) của
 *   smartSelection — lấp vùng bằng inpaint tái tạo nền từ vùng xung quanh
 *   (chỉ fallback làm mờ khi mask gần kín ảnh hoặc không tạo được stroke).
 *
 * Hàm thuần làm việc trên ImageData (test được bằng Node, không DOM);
 * chỉ applyAiAssist (wrapper canvas) dùng document.createElement.
 * Mọi lệnh giữ nguyên alpha. Mask sai kích thước → không làm gì.
 *
 * Bản nháp: Kado qua crew FreeLLMAPI (writer + reviewer, run
 * 20261208-194526). Worker sửa 3 chỗ sau khi đối chiếu code thật:
 * (1) boxBlur viết lại kiểu sliding-window O(w·h) theo blur.ts thay vì
 * bản nháp O(w·h·r²) — render 512×512 không bị chậm;
 * (2) default trong switch là no-op thay vì throw — render không được
 * crash vì 1 lệnh lạ trong bản ghi cũ (normalizeState đã lọc, đây là
 * phòng thủ tầng 2);
 * (3) kiểu AiAssistCommandId/AiAssistApplied chỉ định nghĩa 1 lần ở
 * types.ts (bản reviewer định nghĩa trùng sẽ xung đột).
 */

import type { SelectionMask } from './smartSelection';
import { applySelectionEditImageData } from './smartSelection';
import type { AiAssistCommandId, AiAssistApplied } from './types';

export type { AiAssistCommandId, AiAssistApplied };

export interface AiAssistCommandMeta {
  id: AiAssistCommandId;
  label: string;
  desc: string;
  defaultStrength: number;
}

/** Menu lệnh — nguồn duy nhất cho panel + harness (thứ tự hiển thị). */
export const AI_ASSIST_COMMANDS: readonly AiAssistCommandMeta[] = Object.freeze([
  {
    id: 'brighten',
    label: 'Làm sáng vùng',
    desc: 'Tăng độ sáng cho vùng đã chọn (+0,35 theo thang Điều chỉnh).',
    defaultStrength: 1,
  },
  {
    id: 'blurOutside',
    label: 'Làm mờ nền ngoài vùng',
    desc: 'Làm mờ nền ngoài vùng chọn, giữ nguyên vùng trong.',
    defaultStrength: 1,
  },
  {
    id: 'saturate',
    label: 'Tăng bão hoà vùng',
    desc: 'Tăng độ bão hoà màu trong vùng đã chọn (×1,5).',
    defaultStrength: 1,
  },
  {
    id: 'smooth',
    label: 'Làm mịn vùng',
    desc: 'Làm mịn (mờ nhẹ) vùng đã chọn.',
    defaultStrength: 1,
  },
  {
    id: 'erase',
    label: 'Xoá vùng',
    desc: 'Xoá vùng đã chọn, lấp bằng inpaint tái tạo nền từ vùng xung quanh.',
    defaultStrength: 1,
  },
]);

/** Bán kính + số pass box blur dùng cho smooth / blurOutside. */
export const AI_ASSIST_BLUR_RADIUS = 2;
export const AI_ASSIST_BLUR_PASSES = 2;

/** Độ sáng cộng thêm của lệnh brighten (thang AdjustState, xem file header). */
export const AI_ASSIST_BRIGHTEN = 0.35;
/** Hệ số bão hoà của lệnh saturate (1 = giữ nguyên). */
export const AI_ASSIST_SATURATE_FACTOR = 1.5;

/**
 * Box blur tách được (separable) trên Uint8ClampedArray, IN-PLACE.
 * Kiểu blur.ts (sliding window, O(w·h), mép replicate, chia cho 2r+1
 * cố định) — chỉ blur kênh RGB, giữ nguyên alpha.
 * radius < 1 / passes < 1 / w,h <= 0 / buffer ngắn → không làm gì.
 */
export function boxBlurImageData(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  radius: number,
  passes: number,
): void {
  const r = Math.floor(radius);
  if (r < 1 || passes < 1 || !Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) return;
  if (data.length < w * h * 4) return;
  const div = 2 * r + 1;
  const tmp = new Uint8ClampedArray(data.length);
  for (let p = 0; p < passes; p++) {
    // Pass ngang: data -> tmp (sliding window, mép replicate).
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let x = -r; x <= r; x++) {
        const i = (row + Math.min(w - 1, Math.max(0, x))) * 4;
        sr += data[i]!;
        sg += data[i + 1]!;
        sb += data[i + 2]!;
      }
      for (let x = 0; x < w; x++) {
        const o = (row + x) * 4;
        tmp[o] = sr / div;
        tmp[o + 1] = sg / div;
        tmp[o + 2] = sb / div;
        tmp[o + 3] = data[o + 3]!;
        const ai = (row + Math.min(w - 1, x + r + 1)) * 4;
        const si = (row + Math.max(0, x - r)) * 4;
        sr += data[ai]! - data[si]!;
        sg += data[ai + 1]! - data[si + 1]!;
        sb += data[ai + 2]! - data[si + 2]!;
      }
    }
    // Pass dọc: tmp -> data (sliding window, mép replicate).
    for (let x = 0; x < w; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let y = -r; y <= r; y++) {
        const i = (Math.min(h - 1, Math.max(0, y)) * w + x) * 4;
        sr += tmp[i]!;
        sg += tmp[i + 1]!;
        sb += tmp[i + 2]!;
      }
      for (let y = 0; y < h; y++) {
        const o = (y * w + x) * 4;
        data[o] = sr / div;
        data[o + 1] = sg / div;
        data[o + 2] = sb / div;
        data[o + 3] = tmp[o + 3]!;
        const ai = (Math.min(h - 1, y + r + 1) * w + x) * 4;
        const si = (Math.max(0, y - r) * w + x) * 4;
        sr += tmp[ai]! - tmp[si]!;
        sg += tmp[ai + 1]! - tmp[si + 1]!;
        sb += tmp[ai + 2]! - tmp[si + 2]!;
      }
    }
  }
}

/**
 * Áp 1 lệnh lên ImageData, IN-PLACE, giữ nguyên alpha.
 * Mask sai kích thước / strength kẹp về 0 → không làm gì.
 * Lệnh lạ (không thuộc AiAssistCommandId) → no-op, KHÔNG throw
 * (render không được crash vì bản ghi cũ).
 */
export function applyAiAssistCommandImageData(
  img: ImageData,
  mask: SelectionMask,
  cmd: AiAssistCommandId,
  strength: number,
): void {
  if (!mask || mask.width !== img.width || mask.height !== img.height) return;
  const s = Number.isFinite(strength) ? Math.min(1, Math.max(0, strength)) : 0;
  if (s === 0) return;
  const { data, width, height } = img;
  const mData = mask.data;
  const len = data.length;

  switch (cmd) {
    case 'brighten': {
      // Cùng thang brightness của applyColorLut: v += brightness*0.6
      // (thang 0..1) → +0.35*0.6*255 ≈ +53,6 mỗi kênh, nhân mask m.
      const delta = AI_ASSIST_BRIGHTEN * 0.6 * 255 * s;
      for (let i = 0; i < len; i += 4) {
        const m = mData[i / 4]!;
        if (m <= 0) continue;
        const d = delta * m;
        data[i] = data[i]! + d;
        data[i + 1] = data[i + 1]! + d;
        data[i + 2] = data[i + 2]! + d;
      }
      break;
    }
    case 'saturate': {
      // Cùng toán bão hoà của applyColorLut: v = luma + (v-luma)*factor,
      // blend theo mask: out = orig*(1-m) + sat*m.
      const factor = 1 + (AI_ASSIST_SATURATE_FACTOR - 1) * s;
      for (let i = 0; i < len; i += 4) {
        const m = mData[i / 4]!;
        if (m <= 0) continue;
        const r = data[i]!;
        const g = data[i + 1]!;
        const b = data[i + 2]!;
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        data[i] = r * (1 - m) + (luma + (r - luma) * factor) * m;
        data[i + 1] = g * (1 - m) + (luma + (g - luma) * factor) * m;
        data[i + 2] = b * (1 - m) + (luma + (b - luma) * factor) * m;
      }
      break;
    }
    case 'smooth': {
      // Box blur toàn ảnh rồi blend TRONG vùng: out = orig*(1-m) + blurred*m.
      const blurred = new Uint8ClampedArray(data);
      boxBlurImageData(blurred, width, height, AI_ASSIST_BLUR_RADIUS, AI_ASSIST_BLUR_PASSES);
      for (let i = 0; i < len; i += 4) {
        const m = mData[i / 4]!;
        if (m <= 0) continue;
        const inv = 1 - m;
        data[i] = data[i]! * inv + blurred[i]! * m;
        data[i + 1] = data[i + 1]! * inv + blurred[i + 1]! * m;
        data[i + 2] = data[i + 2]! * inv + blurred[i + 2]! * m;
      }
      break;
    }
    case 'blurOutside': {
      // Cùng box blur, blend NGƯỢC: out = orig*m + blurred*(1-m).
      // Trong vùng (m=1) giữ nguyên tuyệt đối; ngoài vùng (m=0) lấy mờ.
      const blurred = new Uint8ClampedArray(data);
      boxBlurImageData(blurred, width, height, AI_ASSIST_BLUR_RADIUS, AI_ASSIST_BLUR_PASSES);
      for (let i = 0; i < len; i += 4) {
        const m = mData[i / 4]!;
        const inv = 1 - m;
        data[i] = data[i]! * m + blurred[i]! * inv;
        data[i + 1] = data[i + 1]! * m + blurred[i + 1]! * inv;
        data[i + 2] = data[i + 2]! * m + blurred[i + 2]! * inv;
      }
      break;
    }
    case 'erase': {
      // TÁI DÙNG op đã có: lấp vùng bằng inpaint tái tạo nền từ vùng xung quanh (smartSelection).
      // Hàm đó chỉ sửa pixel m > 0.05 và chỉ kênh RGB (đã đọc code).
      applySelectionEditImageData(img, mask, { type: 'delete' });
      break;
    }
    default:
      break;
  }
}

/**
 * Áp tuần tự danh sách lệnh lên ImageData, IN-PLACE.
 * Guard: mask null/sai kích thước, commands rỗng → không làm gì;
 * strength từng lệnh kẹp 0..1, strength 0 → bỏ qua lệnh đó.
 */
export function applyAiAssistImageData(
  img: ImageData,
  mask: SelectionMask,
  commands: AiAssistApplied[],
): void {
  if (!mask || mask.width !== img.width || mask.height !== img.height) return;
  if (!commands || commands.length === 0) return;
  for (const c of commands) {
    const s = typeof c.strength === 'number' && Number.isFinite(c.strength)
      ? Math.min(1, Math.max(0, c.strength))
      : 0;
    if (s === 0) continue;
    applyAiAssistCommandImageData(img, mask, c.cmd, s);
  }
}

/**
 * Wrapper canvas (kiểu applySelectionEdit): tạo canvas MỚI, copy ảnh gốc,
 * áp lệnh, trả canvas mới — canvas gốc không đổi. Mask sai kích thước
 * thì trả canvas copy nguyên.
 */
export function applyAiAssist(
  canvas: HTMLCanvasElement,
  mask: SelectionMask,
  commands: AiAssistApplied[],
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const octx = out.getContext('2d');
  if (!octx) return out;
  octx.drawImage(canvas, 0, 0);
  if (!mask || mask.width !== canvas.width || mask.height !== canvas.height) return out;
  const img = octx.getImageData(0, 0, canvas.width, canvas.height);
  applyAiAssistImageData(img, mask, commands);
  octx.putImageData(img, 0, 0);
  return out;
}
