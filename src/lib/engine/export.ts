import { Renderer } from './render';
import type { PersonMaskData } from './render';
import { renderHDEnhance } from './hdenhance';
import { canvasToBlob } from '../image';
import type { EditState } from './types';
import type { PersonMasks } from './hair';

export type ExportFormat = 'png' | 'jpg' | 'webp';
export type ExportQuality = 'standard' | 'hd' | 'ultra';

export const EXPORT_FORMATS = {
  png: {
    label: 'PNG',
    mime: 'image/png',
    note: 'Không mất dữ liệu, giữ nền trong suốt',
  },
  jpg: {
    label: 'JPG',
    mime: 'image/jpeg',
    note: 'Nhẹ nhất, dùng chung mọi nơi (nền trong suốt → nền trắng)',
  },
  webp: {
    label: 'WebP',
    mime: 'image/webp',
    note: 'Nhẹ, chất lượng cao, giữ nền trong suốt',
  },
} as const;

export const EXPORT_QUALITIES = {
  standard: {
    label: 'Tiêu chuẩn',
    detail: 'Cạnh dài tối đa 1280px · JPEG q0.82 / WebP q0.80 · PNG thu nhỏ về 1280px',
    jpegQuality: 0.82,
    webpQuality: 0.8,
  },
  hd: {
    label: 'HD',
    detail: 'Độ phân giải gốc · JPEG q0.92 / WebP q0.90 · PNG giữ nguyên gốc, không nén mất dữ liệu',
    jpegQuality: 0.92,
    webpQuality: 0.9,
  },
  ultra: {
    label: 'Ultra — Gốc',
    detail: 'Độ phân giải gốc · PNG không nén mất dữ liệu, JPEG q1.0 / WebP q1.0',
    jpegQuality: 1.0,
    webpQuality: 1.0,
  },
} as const;

export const STANDARD_MAX_LONG_EDGE = 1280;

export function fitLongEdge(w: number, h: number, maxEdge: number): { w: number; h: number } {
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  return {
    w: Math.max(1, Math.round(w * scale)),
    h: Math.max(1, Math.round(h * scale)),
  };
}

export function photoOutputSize(srcW: number, srcH: number, quality: ExportQuality): { w: number; h: number } {
  if (quality === 'standard') {
    return fitLongEdge(srcW, srcH, STANDARD_MAX_LONG_EDGE);
  }
  return { w: srcW, h: srcH };
}

export function qualityFor(format: ExportFormat, quality: ExportQuality): number | undefined {
  if (format === 'png') {
    return undefined;
  }
  const config = EXPORT_QUALITIES[quality] || EXPORT_QUALITIES.hd;
  return format === 'jpg' ? config.jpegQuality : config.webpQuality;
}

export function formatBytes(bytes: number): string {
  if (typeof bytes !== 'number' || isNaN(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function exportFileName(base: string, suffix: string, ext: string): string {
  let clean = base ? base.replace(/\.[^/.]+$/, '') : '';
  clean = clean.replace(/[^a-zA-Z0-9_\-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!clean) {
    clean = 'meitu-studio';
  }
  return `${clean}${suffix}.${ext}`;
}

export interface ExportInput {
  format: ExportFormat;
  quality: ExportQuality;
  mask?: PersonMaskData;
  hairMasks?: PersonMasks;
  bgImage?: HTMLImageElement | null;
  isPremium?: boolean;
  fileBase?: string;
}

export interface ExportResult {
  blob: Blob;
  url: string;
  fileName: string;
  width: number;
  height: number;
  bytes: number;
  mime: string;
  /** Định dạng thật của file (có thể khác format yêu cầu khi tự đổi). */
  format: ExportFormat;
  /** true khi đã tự đổi format (vd JPG → PNG vì straighten ≠ 0). */
  switchedFormat: boolean;
  /** Thông báo cho người dùng khi tự đổi format, null = không đổi. */
  warning: string | null;
}

/**
 * VÒNG 20 (D16): JPG không có alpha — ảnh xoay nghiêng (straighten ≠ 0)
 * có góc trong suốt, xuất JPG sẽ lấp góc bằng nền trắng mà người dùng
 * không hay (góc đục im lặng). Quy tắc: JPG + straighten ≠ 0 → tự đổi
 * sang PNG (giữ trong suốt) và trả warning để UI hiện rõ. PNG/WebP giữ
 * alpha nên không đổi.
 */
export function resolveExportFormat(
  format: ExportFormat,
  state: EditState,
): { format: ExportFormat; switched: boolean; warning: string | null } {
  const straighten = state.straighten || 0;
  if (format === 'jpg' && straighten !== 0) {
    return {
      format: 'png',
      switched: true,
      warning: `Ảnh đang xoay nghiêng ${straighten > 0 ? '+' : ''}${straighten}° nên 4 góc trong suốt — đã tự đổi sang PNG để giữ góc trong suốt thay vì lấp trắng như JPG.`,
    };
  }
  return { format, switched: false, warning: null };
}

export async function renderPhotoExport(
  renderer: Renderer,
  state: EditState,
  input: ExportInput
): Promise<ExportResult | null> {
  const { format: requestedFormat, quality, mask, hairMasks, bgImage, isPremium, fileBase } = input;
  // VÒNG 20 (D16): JPG + straighten ≠ 0 → tự đổi sang PNG (giữ góc trong suốt).
  const { format, switched, warning } = resolveExportFormat(requestedFormat, state);

  const maxSide = quality === 'standard' ? STANDARD_MAX_LONG_EDGE : Math.max(renderer.baseW, renderer.baseH);

  let canvas = renderer.render(state, {
    maxSide,
    watermark: !isPremium,
    mask,
    hairMasks,
    bgImage,
  });

  if (state.hd && (state.hd.factor > 1 || state.hd.sharpen > 0 || state.hd.denoise > 0)) {
    canvas = renderHDEnhance(canvas, {
      scale: state.hd.factor,
      sharpen: Math.round(state.hd.sharpen * 100),
      denoise: Math.round(state.hd.denoise * 100),
    });
  }

  if (format === 'jpg') {
    const flattenedCanvas = document.createElement('canvas');
    flattenedCanvas.width = canvas.width;
    flattenedCanvas.height = canvas.height;
    const ctx = flattenedCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(canvas, 0, 0);
      canvas = flattenedCanvas;
    }
  }

  const formatConfig = EXPORT_FORMATS[format];
  const mime = formatConfig ? formatConfig.mime : 'image/png';
  const q = qualityFor(format, quality);

  const blob = await canvasToBlob(canvas, mime, q);
  if (!blob) {
    return null;
  }

  const url = URL.createObjectURL(blob);
  const ext = format === 'jpg' ? 'jpg' : format;
  const fileName = exportFileName(fileBase || '', '-edited', ext);

  return {
    blob,
    url,
    fileName,
    width: canvas.width,
    height: canvas.height,
    bytes: blob.size,
    mime,
    format,
    switchedFormat: switched,
    warning,
  };
}
