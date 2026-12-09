/* Retouch video — VÒNG 41 (F6).
 * Logic thuần cho tool "Retouch video": Low-Light Fix, Color Boost,
 * Noise Reduction — 3 chế độ trong Meitu Video Retouch / Video Editor
 * (MEITU-COMPARISON-39 §5, nguồn W O1/O2).
 *
 * TÁI DÙNG pipeline từng-khung của videoFilter.ts (V40 F1): cùng cap 720p/30s,
 * cùng validateVideoMeta / computeTargetSize / pickMimeType / pumpFrames,
 * cùng cách xuất canvas.captureStream() + MediaRecorder (xem panel
 * VideoRetouchPanel.tsx). File này CHỈ thêm toán tử pixel cho 3 chế độ
 * retouch — KHÔNG viết engine video thứ hai.
 *
 * Bản gần đúng: xử lý từng khung hình trên máy bằng CPU, KHÔNG phải engine
 * video của Meitu. Video xuất ra KHÔNG có tiếng (như F1).
 *
 * Mọi hàm trong file này đều thuần (không chạm DOM/window/MediaRecorder) để
 * kiểm chứng được bằng Node — xem work/v41/f6/verify-v41-f6.ts.
 *
 * Công thức (đơn giản, đo được, không giả vờ là AI):
 * - Low-Light Fix: gamma < 1 (sáng lên) nhưng CHỈ trộn vào theo trọng số
 *   vùng tối (1-c/255)^2 nên vùng sáng gần như không đổi.
 * - Color Boost: vibrance trong không gian RGB — tăng độ lệch khỏi luma,
 *   mạnh hơn ở pixel ít bão hoà, pixel xám giữ nguyên.
 * - Noise Reduction: box blur 3x3, trộn theo chênh lệch luma cục bộ
 *   (vùng phẳng → khử mạnh, biên cạnh → giữ) — khử nhiễu không gian nhẹ.
 * Cường độ 0 → hàm trả ngay, diff 0 chính xác (không chạm pixel).
 */
import { clampStrength } from './videoFilter';

/** Ba chế độ retouch video (Meitu Video Retouch — MEITU-COMPARISON-39 §5). */
export type VideoRetouchMode = 'lowlight' | 'colorboost' | 'denoise';

export const VIDEO_RETOUCH_MODES: readonly VideoRetouchMode[] = [
  'lowlight',
  'colorboost',
  'denoise',
] as const;

/** Nhãn tiếng Việt cho từng chế độ (panel dùng). */
export const VIDEO_RETOUCH_LABELS: Record<VideoRetouchMode, string> = {
  lowlight: 'Low-Light Fix',
  colorboost: 'Color Boost',
  denoise: 'Noise Reduction',
};

/** Cường độ từng chế độ, 0..1. 0 = tắt chế độ đó. */
export interface VideoRetouchSettings {
  lowlight: number;
  colorBoost: number;
  denoise: number;
}

/** Mặc định: tất cả tắt (ảnh/video không đổi cho tới khi người dùng bật). */
export function defaultVideoRetouchSettings(): VideoRetouchSettings {
  return { lowlight: 0, colorBoost: 0, denoise: 0 };
}

/** Kẹp từng cường độ về 0..1; NaN / vô hạn / sai kiểu → 0 (tắt, không đen khung). */
export function clampRetouchSettings(s: Partial<VideoRetouchSettings> | null | undefined): VideoRetouchSettings {
  return {
    lowlight: clampStrength(s?.lowlight),
    colorBoost: clampStrength(s?.colorBoost),
    denoise: clampStrength(s?.denoise),
  };
}

/** Có chế độ nào đang bật không (cường độ > 0). */
export function hasRetouchEnabled(s: VideoRetouchSettings): boolean {
  return s.lowlight > 0 || s.colorBoost > 0 || s.denoise > 0;
}

/** Kiểm tra data/w/h hợp lệ (cùng điều kiện với applyVideoFrame). */
function validFrame(data: Uint8ClampedArray, w: number, h: number): boolean {
  return (
    !!data &&
    data.length >= w * h * 4 &&
    Number.isFinite(w) &&
    Number.isFinite(h) &&
    w > 0 &&
    h > 0
  );
}

/**
 * (a) Low-Light Fix — nâng vùng tối + gamma.
 * LUT 256 mức: gamma = 1 - 0.45*s (s=1 → 0.55, sáng lên), trộn gamma
 * vào theo trọng số vùng tối w(c) = (1-c/255)^2: pixel tối (c=30) được
 * nâng ~+35 ở s=1, pixel sáng (c=220) chỉ +~0.3. Kênh alpha giữ nguyên.
 * Trả false khi data/w/h không hợp lệ; strength 0 → true, không đổi pixel.
 */
export function applyLowLightFix(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  strength: number,
): boolean {
  if (!validFrame(data, w, h)) return false;
  const s = clampStrength(strength);
  if (s === 0) return true;
  const gamma = 1 - 0.45 * s;
  const lut = new Uint8ClampedArray(256);
  for (let c = 0; c < 256; c++) {
    const g = 255 * Math.pow(c / 255, gamma);
    const weight = (1 - c / 255) * (1 - c / 255);
    lut[c] = Math.round(c + (g - c) * weight);
  }
  const n = w * h * 4;
  for (let i = 0; i < n; i += 4) {
    data[i] = lut[data[i]!]!;
    data[i + 1] = lut[data[i + 1]!]!;
    data[i + 2] = lut[data[i + 2]!]!;
  }
  return true;
}

/**
 * (b) Color Boost — tăng bão hoà / vibrance.
 * Mỗi pixel: sat HSV = (max-min)/max; hệ số f = 1 + 0.9*s*(1-sat)
 * (pixel ít bão hoà được tăng mạnh, pixel đã bão hoà tăng ít, pixel xám
 * sat=0 nhưng c-gray=0 nên không đổi). Mốc là luma Rec.709 nên độ sáng
 * giữ nguyên: out = luma + (c-luma)*f. Trả false khi input lỗi;
 * strength 0 → true, không đổi pixel.
 */
export function applyColorBoost(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  strength: number,
): boolean {
  if (!validFrame(data, w, h)) return false;
  const s = clampStrength(strength);
  if (s === 0) return true;
  const n = w * h * 4;
  for (let i = 0; i < n; i += 4) {
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max === min) continue; // xám: không có gì để tăng
    const sat = (max - min) / max;
    const f = 1 + 0.9 * s * (1 - sat);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    data[i] = luma + (r - luma) * f;
    data[i + 1] = luma + (g - luma) * f;
    data[i + 2] = luma + (b - luma) * f;
  }
  return true;
}

/**
 * (c) Noise Reduction — khử nhiễu không gian nhẹ.
 * Box blur 3x3 (tính trên bản sao — không blur in-place), trộn vào theo
 * chênh lệch luma cục bộ: w = s * 0.85 * clamp(1 - |luma - lumaBlur|/48).
 * Vùng phẳng có nhiễu (chênh nhỏ) → khử mạnh; biên cạnh (chênh lớn) →
 * w → 0, giữ cạnh. Biên ảnh (viền 1px) không đủ hàng xóm → giữ nguyên.
 * Trả false khi input lỗi; strength 0 → true, không đổi pixel.
 */
export function applyNoiseReduction(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  strength: number,
): boolean {
  if (!validFrame(data, w, h)) return false;
  const s = clampStrength(strength);
  if (s === 0) return true;
  const src = data.slice(); // bản sao làm nguồn blur (không blur in-place)
  const lumaAt = (x: number, y: number): number => {
    const i = (y * w + x) * 4;
    return 0.2126 * src[i]! + 0.7152 * src[i + 1]! + 0.0722 * src[i + 2]!;
  };
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      // Trung bình 3x3 từng kênh.
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sl = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const j = ((y + dy) * w + (x + dx)) * 4;
          sr += src[j]!;
          sg += src[j + 1]!;
          sb += src[j + 2]!;
          sl += 0.2126 * src[j]! + 0.7152 * src[j + 1]! + 0.0722 * src[j + 2]!;
        }
      }
      const br = sr / 9;
      const bg = sg / 9;
      const bb = sb / 9;
      const blurLuma = sl / 9;
      const centerLuma = lumaAt(x, y);
      const edge = Math.abs(centerLuma - blurLuma);
      const weight = s * 0.85 * Math.min(1, Math.max(0, 1 - edge / 48));
      if (weight <= 0) continue;
      data[i] = data[i]! + (br - data[i]!) * weight;
      data[i + 1] = data[i + 1]! + (bg - data[i + 1]!) * weight;
      data[i + 2] = data[i + 2]! + (bb - data[i + 2]!) * weight;
    }
  }
  return true;
}

/**
 * Áp toàn bộ chế độ đang bật lên 1 khung hình (in-place), theo thứ tự
 * Low-Light → Color Boost → Noise Reduction (khử nhiễu cuối để làm mịn
 * cả nhiễu do 2 bước trước khuếch đại). Settings lạ/null → kẹp về mặc
 * định tắt từng chế độ. Trả false khi data/w/h không hợp lệ.
 */
export function applyVideoRetouchFrame(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  settings: Partial<VideoRetouchSettings> | null | undefined,
): boolean {
  if (!validFrame(data, w, h)) return false;
  const s = clampRetouchSettings(settings);
  if (s.lowlight > 0) applyLowLightFix(data, w, h, s.lowlight);
  if (s.colorBoost > 0) applyColorBoost(data, w, h, s.colorBoost);
  if (s.denoise > 0) applyNoiseReduction(data, w, h, s.denoise);
  return true;
}
