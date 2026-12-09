/* Tiện ích ảnh: đọc file, nén, tải về, watermark */

export function loadImageFromFile(file: File | Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không đọc được ảnh'));
    };
    img.src = url;
  });
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không tải được ảnh'));
    img.src = url;
  });
}

/** Thu nhỏ ảnh quá lớn (giữ tỉ lệ) để xử lý nhanh và không tràn bộ nhớ */
export function shrinkImage(img: HTMLImageElement, maxSide: number): HTMLImageElement | HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (Math.max(w, h) <= maxSide) return img;
  const scale = maxSide / Math.max(w, h);
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const ctx = c.getContext('2d');
  if (!ctx) return img;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/jpeg',
  quality = 0.92,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Xuất ảnh thất bại'))),
      type,
      quality,
    );
  });
}

export function scaleCanvas(src: HTMLCanvasElement, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(src.width, src.height));
  if (scale >= 1) return src;
  const c = document.createElement('canvas');
  c.width = Math.round(src.width * scale);
  c.height = Math.round(src.height * scale);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 2000);
}

/** iOS: mở ảnh trong tab mới để người dùng nhấn giữ → Lưu vào Ảnh */
export function openForSave(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank');
  if (!win) {
    downloadBlob(blob, `me-anh-${Date.now()}.jpg`);
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được file'));
    reader.readAsDataURL(file);
  });
}

// Các hàm bổ sung hỗ trợ EXIF Orientation và xoay ảnh tự động theo chuẩn Mê Ảnh

export interface BitmapSample {
  readonly width: number;
  readonly height: number;
  readonly pixels: readonly number[];
}

/**
 * Đọc thẻ EXIF Orientation (0x0112) từ file JPEG (ArrayBuffer)
 */
export function parseExifOrientation(buf: ArrayBuffer): number {
  const view = new DataView(buf);
  // Kiểm tra SOI marker (0xFFD8)
  if (view.byteLength < 2 || view.getUint16(0, false) !== 0xFFD8) {
    return 1;
  }

  let offset = 2;
  while (offset < view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;

    // Start of Scan - dừng lại nếu gặp dữ liệu ảnh thô
    if (marker === 0xFFDA) {
      break;
    }

    // Các marker không có độ dài theo sau
    if (marker === 0xFFD8 || (marker >= 0xFFD0 && marker <= 0xFFD7)) {
      continue;
    }

    if (offset + 2 > view.byteLength) break;
    const length = view.getUint16(offset, false);
    offset += 2;

    // Tìm marker APP1 (0xFFE1) chứa Exif
    if (marker === 0xFFE1) {
      if (offset + 6 > view.byteLength) break;
      // Kiểm tra chuỗi "Exif\0\0"
      if (
        view.getUint8(offset) === 0x45 &&
        view.getUint8(offset + 1) === 0x78 &&
        view.getUint8(offset + 2) === 0x69 &&
        view.getUint8(offset + 3) === 0x66 &&
        view.getUint8(offset + 4) === 0x00 &&
        view.getUint8(offset + 5) === 0x00
      ) {
        const tiffOffset = offset + 6;
        if (tiffOffset + 8 > view.byteLength) break;

        const endian = view.getUint16(tiffOffset, false);
        const isLittle = endian === 0x4949; // 'II'
        if (!isLittle && endian !== 0x4D4D) { // 'MM'
          return 1;
        }

        const magic = view.getUint16(tiffOffset + 2, isLittle);
        if (magic !== 42) return 1;

        const firstIfdOffset = view.getUint32(tiffOffset + 4, isLittle);
        let ifdOffset = tiffOffset + firstIfdOffset;

        if (ifdOffset + 2 > view.byteLength) break;
        const numEntries = view.getUint16(ifdOffset, isLittle);
        ifdOffset += 2;

        for (let i = 0; i < numEntries; i++) {
          const entryOffset = ifdOffset + i * 12;
          if (entryOffset + 12 > view.byteLength) break;

          const tag = view.getUint16(entryOffset, isLittle);
          if (tag === 0x0112) { // Orientation tag
            const type = view.getUint16(entryOffset + 2, isLittle);
            const count = view.getUint32(entryOffset + 4, isLittle);
            if (type === 3 && count === 1) {
              const val = view.getUint16(entryOffset + 8, isLittle);
              if (val >= 1 && val <= 8) return val;
            }
          }
        }
      }
    }

    offset += length - 2;
  }

  return 1;
}

/**
 * Đọc kích thước gốc từ SOF0/SOF2 marker trong JPEG
 */
export function parseJpegDimensions(buf: ArrayBuffer): { width: number; height: number } | null {
  const view = new DataView(buf);
  if (view.byteLength < 2 || view.getUint16(0, false) !== 0xFFD8) {
    return null;
  }

  let offset = 2;
  while (offset < view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;

    if (marker === 0xFFDA) break;
    if (marker === 0xFFD8 || (marker >= 0xFFD0 && marker <= 0xFFD7)) continue;

    if (offset + 2 > view.byteLength) break;
    const length = view.getUint16(offset, false);
    offset += 2;

    // SOF0 (0xC0) hoặc SOF2 (0xC2)
    if (marker === 0xFFC0 || marker === 0xC0 || marker === 0xC2) {
      if (offset + 5 > view.byteLength) break;
      const height = view.getUint16(offset + 1, false);
      const width = view.getUint16(offset + 3, false);
      return { width, height };
    }

    offset += length - 2;
  }

  return null;
}

/**
 * Tính toán ma trận biến đổi dựa trên EXIF Orientation
 */
export function orientationTransform(
  orientation: number,
  w: number,
  h: number
): { width: number; height: number; matrix: [number, number, number, number, number, number] } {
  switch (orientation) {
    case 2:
      return { width: w, height: h, matrix: [-1, 0, 0, 1, w, 0] };
    case 3:
      return { width: w, height: h, matrix: [-1, 0, 0, -1, w, h] };
    case 4:
      return { width: w, height: h, matrix: [1, 0, 0, -1, 0, h] };
    case 5:
      return { width: h, height: w, matrix: [0, 1, 1, 0, 0, 0] };
    case 6:
      return { width: h, height: w, matrix: [0, 1, -1, 0, h, 0] };
    case 7:
      return { width: h, height: w, matrix: [0, -1, -1, 0, h, w] };
    case 8:
      return { width: h, height: w, matrix: [0, -1, 1, 0, 0, w] };
    case 1:
    default:
      return { width: w, height: h, matrix: [1, 0, 0, 1, 0, 0] };
  }
}

/**
 * Vẽ ảnh lên canvas đã áp dụng hướng xoay EXIF
 */
export function drawOriented(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  orientation: number
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const t = orientationTransform(orientation, img.width, img.height);
  canvas.width = t.width;
  canvas.height = t.height;

  ctx.setTransform(t.matrix[0], t.matrix[1], t.matrix[2], t.matrix[3], t.matrix[4], t.matrix[5]);
  ctx.drawImage(img, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/**
 * So sánh hai mảng pixel RGB xem có giống nhau trong giới hạn sai số không
 */
export function samplesMatch(a: readonly number[], b: readonly number[], tolerance = 8): boolean {
  if (a.length === 0 || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff += Math.abs(a[i] - b[i]);
  }
  return diff / a.length < tolerance;
}

/**
 * Quyết định chiến lược xử lý Orientation cho ảnh Bitmap
 */
export function decideOrientationFix(params: {
  orientation: number;
  stored: { width: number; height: number } | null;
  raw: BitmapSample | null;
  oriented: BitmapSample | null;
}): 'use-raw-as-is' | 'use-oriented' | 'transform-raw' {
  const { orientation, stored, raw, oriented } = params;

  if (stored !== null && orientation >= 5 && orientation <= 8 && raw && raw.width === stored.height && raw.height === stored.width) {
    return 'use-raw-as-is';
  }
  if (oriented !== null && raw && samplesMatch(raw.pixels, oriented.pixels)) {
    return 'use-raw-as-is';
  }
  if (oriented !== null) {
    return 'use-oriented';
  }
  return 'transform-raw';
}

/**
 * Chuyển đổi nguồn (Blob hoặc string URL) thành Blob
 */
async function sourceToBlob(source: Blob | string): Promise<Blob> {
  if (source instanceof Blob) return source;
  const res = await fetch(source);
  if (!res.ok) throw new Error('Không tải được ảnh');
  return await res.blob();
}

/**
 * Lấy màu các góc của ảnh để kiểm tra định hướng
 */
function cornerColors(src: HTMLImageElement | HTMLCanvasElement | ImageBitmap, w: number, h: number): number[][] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(src, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h).data;
  
  const getPixel = (x: number, y: number) => {
    const idx = (y * w + x) * 4;
    return [imgData[idx], imgData[idx + 1], imgData[idx + 2]];
  };

  return [
    getPixel(0, 0),
    getPixel(w - 1, 0),
    getPixel(0, h - 1),
    getPixel(w - 1, h - 1)
  ];
}

function colorDist(a: number[], b: number[]): number {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
}

function expectedCornerOrder(orientation: number): number[] {
  switch (orientation) {
    case 2: return [1, 0, 3, 2];
    case 3: return [3, 2, 1, 0];
    case 4: return [2, 3, 0, 1];
    case 5: return [0, 2, 1, 3];
    case 6: return [1, 3, 0, 2];
    case 7: return [3, 1, 2, 0];
    case 8: return [2, 0, 3, 1];
    default: return [0, 1, 2, 3];
  }
}

function bitmapMatchesOrientation(
  rawCorners: number[][],
  bitmapCorners: number[][],
  orientation: number
): boolean {
  if (rawCorners.length !== 4 || bitmapCorners.length !== 4) return false;
  const order = expectedCornerOrder(orientation);
  let distinguishableCount = 0;
  let matchCount = 0;

  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      if (colorDist(rawCorners[i], rawCorners[j]) > 60) {
        distinguishableCount++;
      }
    }
  }

  if (distinguishableCount < 2) return true; // Ảnh đơn điệu, bỏ qua kiểm tra góc

  for (let i = 0; i < 4; i++) {
    const expectedIdx = order[i];
    if (colorDist(rawCorners[i], bitmapCorners[expectedIdx]) < 40) {
      matchCount++;
    }
  }

  return matchCount >= 3;
}

/**
 * Lấy mẫu pixel kích thước nhỏ từ nguồn ảnh
 */
async function sampleBitmap(
  src: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  size = 8
): Promise<BitmapSample> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: src.width, height: src.height, pixels: [] };
  ctx.drawImage(src, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;
  const pixels: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    pixels.push(data[i], data[i + 1], data[i + 2]);
  }
  return { width: src.width, height: src.height, pixels };
}

async function bitmapToDataUrlImage(bitmap: ImageBitmap, mime: string): Promise<HTMLImageElement> {
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(bitmap, 0, 0);
  }
  const url = canvas.toDataURL(mime, 0.92);
  return await loadImageFromUrl(url);
}

/**
 * Đọc ảnh từ nguồn có tích hợp xử lý hướng xoay EXIF (Không bao giờ xoay 2 lần)
 */
export async function loadImageOriented(source: Blob | string): Promise<HTMLImageElement> {
  const blob = await sourceToBlob(source);
  const mime = blob.type === 'image/png' ? 'image/png' : 'image/jpeg';

  if (blob.type && blob.type !== 'image/jpeg' && blob.type !== 'image/jpg') {
    const url = URL.createObjectURL(blob);
    try {
      return await loadImageFromUrl(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const buf = await blob.arrayBuffer();
  const orientation = parseExifOrientation(buf);

  if (orientation === 1) {
    const url = URL.createObjectURL(blob);
    try {
      return await loadImageFromUrl(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const stored = parseJpegDimensions(buf);

  if (typeof createImageBitmap === 'function') {
    let rawBitmap: ImageBitmap | null = null;
    let orientedBitmap: ImageBitmap | null = null;

    try {
      rawBitmap = await createImageBitmap(blob, { imageOrientation: 'none' } as ImageBitmapOptions);
    } catch {
      rawBitmap = null;
    }

    try {
      orientedBitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    } catch {
      orientedBitmap = null;
    }

    try {
      const rawSample = rawBitmap ? await sampleBitmap(rawBitmap) : null;
      const orientedSample = orientedBitmap ? await sampleBitmap(orientedBitmap) : null;

      const decision = decideOrientationFix({
        orientation,
        stored,
        raw: rawSample,
        oriented: orientedSample
      });

      if (decision === 'use-raw-as-is' && rawBitmap) {
        return await bitmapToDataUrlImage(rawBitmap, mime);
      }

      if (decision === 'use-oriented' && orientedBitmap && rawBitmap) {
        const rawCorners = cornerColors(rawBitmap, rawBitmap.width, rawBitmap.height);
        const orientedCorners = cornerColors(orientedBitmap, orientedBitmap.width, orientedBitmap.height);
        if (bitmapMatchesOrientation(rawCorners, orientedCorners, orientation)) {
          return await bitmapToDataUrlImage(orientedBitmap, mime);
        }
      }

      if (rawBitmap) {
        const canvas = document.createElement('canvas');
        drawOriented(canvas, rawBitmap, orientation);
        const url = canvas.toDataURL(mime, 0.92);
        return await loadImageFromUrl(url);
      }
    } finally {
      if (rawBitmap) rawBitmap.close();
      if (orientedBitmap) orientedBitmap.close();
    }
  }

  // Fallback khi không có createImageBitmap
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImageFromUrl(url);
    const swap = orientation >= 5 && orientation <= 8;
    const alreadyOriented = stored !== null && swap && img.naturalWidth === stored.height && img.naturalHeight === stored.width;

    const canvas = document.createElement('canvas');
    if (alreadyOriented) {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0);
    } else {
      drawOriented(canvas, img, orientation);
    }

    const fixedUrl = canvas.toDataURL(mime, 0.92);
    return await loadImageFromUrl(fixedUrl);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Đọc file ảnh và trả về Data URL đã được chuẩn hóa hướng xoay
 */
export async function fileToOrientedDataUrl(file: File): Promise<string> {
  const img = await loadImageOriented(file);
  return img.src;
}

/**
 * Đọc nhanh 64KB đầu của file để lấy EXIF Orientation
 */
export async function readFileOrientation(file: File): Promise<number> {
  try {
    const slice = file.slice(0, 65536);
    const buf = await slice.arrayBuffer();
    return parseExifOrientation(buf);
  } catch {
    return 1;
  }
}
