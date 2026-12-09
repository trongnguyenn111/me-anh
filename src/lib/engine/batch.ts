// src/lib/engine/batch.ts
import JSZip from 'jszip';
import { Renderer } from './render';
import type { EditState } from './types';
import { canvasToBlob, downloadBlob, loadImageOriented } from '../image';
import { drawCustomWatermark, type WatermarkOptions } from './watermark';

export const BATCH_MIN_FILES = 2;
export const BATCH_MAX_FILES = 30;

export interface BatchOptions {
  maxLongEdge: number;
  format: 'jpg' | 'png';
  quality: number;
  watermark: WatermarkOptions | null;
}

export interface BatchItem {
  id: string;
  file: File;
  name: string;
  thumbUrl: string;
  status: 'queued' | 'processing' | 'done' | 'error';
  message: string;
  bytes: number;
  width: number;
  height: number;
}

export interface BatchProgress {
  done: number;
  total: number;
  currentName: string;
}

/** VÒNG 22 — lỗi huỷ batch: ném ra khỏi buildBatchZip, panel bắt để không xuất file dở. */
export class BatchCancelledError extends Error {
  constructor() {
    super('Đã huỷ xử lý hàng loạt.');
    this.name = 'BatchCancelledError';
  }
}

export function isBatchCancelled(e: unknown): boolean {
  return (
    e instanceof BatchCancelledError ||
    (e instanceof DOMException && e.name === 'AbortError')
  );
}

function getOutputName(fileName: string, format: BatchOptions['format']): string {
  const baseName = fileName.replace(/\.[^./\\]+$/, '');
  const sanitized = baseName
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return `${sanitized || 'image'}-edited.${format}`;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Không thể xử lý ảnh này.';
}

export async function processBatchFile(
  file: File,
  state: EditState,
  opts: BatchOptions,
  signal?: AbortSignal,
): Promise<{ blob: Blob; width: number; height: number; outName: string }> {
  // VÒNG 22 (D22) — nạp ảnh đã xoay theo EXIF (V17) để ảnh dọc/ngang
  // không bị lật trong file zip xuất ra.
  const image = await loadImageOriented(file);
  if (signal?.aborted) {
    throw new BatchCancelledError();
  }
  const canvas = new Renderer(image).render(state, {
    maxSide: opts.maxLongEdge,
    watermark: false,
    mask: null,
  });

  if (opts.watermark && opts.watermark.text.trim()) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Không thể tạo vùng vẽ watermark.');
    }
    drawCustomWatermark(context, canvas.width, canvas.height, opts.watermark);
  }

  const mimeType = opts.format === 'png' ? 'image/png' : 'image/jpeg';
  const blob = await canvasToBlob(canvas, mimeType, opts.quality);

  return {
    blob,
    width: canvas.width,
    height: canvas.height,
    outName: getOutputName(file.name, opts.format),
  };
}

export async function buildBatchZip(
  items: BatchItem[],
  state: EditState,
  opts: BatchOptions,
  onProgress?: (progress: BatchProgress) => void,
  onItem?: (id: string, patch: Partial<BatchItem>) => void,
  control?: { signal?: AbortSignal },
): Promise<{ zip: Blob; results: { name: string; bytes: number }[] }> {
  const archive = new JSZip();
  const results: { name: string; bytes: number }[] = [];

  for (let index = 0; index < items.length; index += 1) {
    // VÒNG 22 — huỷ: dừng trước khi xử lý ảnh tiếp theo, không tạo zip dở.
    if (control?.signal?.aborted) {
      throw new BatchCancelledError();
    }
    const item = items[index];

    onProgress?.({
      done: index,
      total: items.length,
      currentName: item.name,
    });
    onItem?.(item.id, { status: 'processing', message: '', bytes: 0 });

    try {
      const result = await processBatchFile(item.file, state, opts, control?.signal);
      archive.file(result.outName, result.blob);
      results.push({ name: result.outName, bytes: result.blob.size });
      onItem?.(item.id, {
        status: 'done',
        message: '',
        bytes: result.blob.size,
        width: result.width,
        height: result.height,
      });
    } catch (error: unknown) {
      // VÒNG 22 — huỷ thì ném ra ngoài, không ghi thành lỗi của ảnh.
      if (isBatchCancelled(error)) {
        throw error;
      }
      onItem?.(item.id, {
        status: 'error',
        message: getErrorMessage(error),
        bytes: 0,
      });
    }

    // VÒNG 22 — huỷ trong lúc xử lý ảnh vừa xong thì dừng, không tạo zip dở.
    if (control?.signal?.aborted) {
      throw new BatchCancelledError();
    }
    onProgress?.({
      done: index + 1,
      total: items.length,
      currentName: item.name,
    });
  }

  const zip = await archive.generateAsync({ type: 'blob' });
  return { zip, results };
}

export function downloadZip(
  zip: Blob,
  fileName = 'me-anh-batch.zip',
): void {
  downloadBlob(zip, fileName);
}

export function validateBatchFiles(
  files: File[],
): { ok: boolean; error?: string } {
  if (files.length < BATCH_MIN_FILES || files.length > BATCH_MAX_FILES) {
    return {
      ok: false,
      error: `Vui lòng chọn từ ${BATCH_MIN_FILES} đến ${BATCH_MAX_FILES} ảnh.`,
    };
  }

  if (files.some((file) => !file.type.startsWith('image/'))) {
    return { ok: false, error: 'Tất cả tệp được chọn phải là ảnh.' };
  }

  return { ok: true };
}
