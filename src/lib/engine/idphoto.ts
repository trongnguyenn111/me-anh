// src/lib/engine/idphoto.ts
export type IDSizeId = '3x4' | '4x6' | '2x2';

export interface IDSize {
  id: IDSizeId;
  label: string;
  note: string;
  w: number;
  h: number;
}

export const ID_SIZES: IDSize[] = [
  {
    id: '3x4',
    label: '3 × 4 cm',
    note: 'Ảnh thẻ phổ biến nhất (hồ sơ, CV)',
    w: 354,
    h: 472,
  },
  {
    id: '4x6',
    label: '4 × 6 cm',
    note: 'Ảnh hộ chiếu / visa',
    w: 472,
    h: 709,
  },
  {
    id: '2x2',
    label: '2 × 2 inch',
    note: 'Chuẩn 5 × 5 cm (visa Mỹ, hộ chiếu)',
    w: 600,
    h: 600,
  },
];

export function getIDSize(id: IDSizeId): IDSize {
  const size = ID_SIZES.find((item) => item.id === id);
  if (!size) {
    throw new Error(`Kích thước ảnh thẻ không hợp lệ: ${id}`);
  }
  return size;
}

export const ID_BG_COLORS: { color: string; label: string }[] = [
  { color: '#FFFFFF', label: 'Trắng' },
  { color: '#3B82F6', label: 'Xanh dương' },
  { color: '#DC2626', label: 'Đỏ' },
  { color: '#F1F5F9', label: 'Xám nhạt' },
  { color: '#DBEAFE', label: 'Xanh pastel' },
  { color: '#FDE68A', label: 'Vàng nhạt' },
];

export interface FaceBox {
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
}

export function faceBoxFromLandmarks(
  landmarks: { x: number; y: number }[] | null,
): FaceBox | null {
  if (!landmarks || landmarks.length < 468) {
    return null;
  }

  const validPoints = landmarks.filter(
    (point) =>
      Number.isFinite(point.x) &&
      Number.isFinite(point.y) &&
      point.x >= 0 &&
      point.x <= 1 &&
      point.y >= 0 &&
      point.y <= 1,
  );

  if (validPoints.length === 0) {
    return null;
  }

  return {
    xMin: Math.min(...validPoints.map((point) => point.x)),
    yMin: Math.min(...validPoints.map((point) => point.y)),
    xMax: Math.max(...validPoints.map((point) => point.x)),
    yMax: Math.max(...validPoints.map((point) => point.y)),
  };
}

export function renderIDPhoto(
  source: HTMLCanvasElement,
  sizeId: IDSizeId,
  bgColor: string,
  face: FaceBox | null,
  cutout: HTMLCanvasElement | null,
): HTMLCanvasElement {
  const size = getIDSize(sizeId);
  const canvas = document.createElement('canvas');
  canvas.width = size.w;
  canvas.height = size.h;

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Không thể tạo ảnh thẻ.');
  }

  const targetRatio = size.w / size.h;

  if (cutout) {
    context.fillStyle = bgColor;
    context.fillRect(0, 0, size.w, size.h);

    const scale = Math.min(size.w / cutout.width, size.h / cutout.height);
    const drawWidth = cutout.width * scale;
    const drawHeight = cutout.height * scale;
    const faceCenterX = face ? (face.xMin + face.xMax) / 2 : 0.5;
    const faceCenterY = face ? (face.yMin + face.yMax) / 2 : 0.5;
    const drawX = (size.w - drawWidth) / 2 - faceCenterX * drawWidth + size.w / 2;
    const desiredFaceY = size.h * 0.42;
    const drawY = face
      ? desiredFaceY - faceCenterY * drawHeight
      : (size.h - drawHeight) / 2;

    context.drawImage(cutout, drawX, drawY, drawWidth, drawHeight);
    return canvas;
  }

  // Không có cutout thì giữ nguyên nền gốc của ảnh nguồn.
  const sourceRatio = source.width / source.height;
  let cropWidth = source.width;
  let cropHeight = source.height;

  if (sourceRatio > targetRatio) {
    cropWidth = source.height * targetRatio;
  } else {
    cropHeight = source.width / targetRatio;
  }

  let cropX = (source.width - cropWidth) / 2;
  let cropY = (source.height - cropHeight) / 2;

  if (face) {
    const faceCenterX = ((face.xMin + face.xMax) / 2) * source.width;
    const faceCenterY = ((face.yMin + face.yMax) / 2) * source.height;
    cropX = Math.min(
      Math.max(faceCenterX - cropWidth / 2, 0),
      source.width - cropWidth,
    );
    cropY = Math.min(
      Math.max(faceCenterY - cropHeight * 0.42, 0),
      source.height - cropHeight,
    );
  }

  context.drawImage(
    source,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    0,
    0,
    size.w,
    size.h,
  );

  return canvas;
}

export function idPhotoFileName(sizeId: IDSizeId): string {
  return `anh-id-${sizeId}.jpg`;
}
