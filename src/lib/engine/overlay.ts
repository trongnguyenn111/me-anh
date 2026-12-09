/* Vòng 12 — Overlay: sticker (11 hình) + gắn theo landmark + 5 cọ vẽ (port từ ref engine/overlay.ts).
 * Bản nháp: Carbon qua Antigravity (agy gemini-4-carbon-high), đã rà soát.
 */
/* Lớp phủ sticker gắn khuôn mặt & cọ vẽ hiệu ứng cho Mê Ảnh (Canvas 2D thuần, không WebGL).
 * Mọi tọa độ chuẩn hoá trong khoảng 0..1 theo khung ảnh, kích thước tỉ lệ theo chiều rộng ảnh (w),
 * đảm bảo bản xem trước trực tiếp và ảnh xuất HD đồng nhất.
 */

export type StickerKind =
  | 'heart'
  | 'star'
  | 'sparkle'
  | 'flower'
  | 'crown'
  | 'sunglasses'
  | 'bow'
  | 'butterfly'
  | 'catears'
  | 'kiss'
  | 'blush';

export type StickerAnchor =
  | 'head'
  | 'face'
  | 'leftEye'
  | 'rightEye'
  | 'mouth'
  | 'leftCheek'
  | 'rightCheek'
  | 'none';

export type BrushStyle = 'neon' | 'sparkle' | 'hearts' | 'rainbow' | 'mosaic';

export interface BrushStyleOption {
  id: BrushStyle;
  label: string;
  hint: string;
}

export const BRUSH_STYLES: BrushStyleOption[] = [
  { id: 'neon', label: 'Neon phát sáng', hint: 'Nét sáng phát quang' },
  { id: 'sparkle', label: 'Sao lấp lánh', hint: 'Ngôi sao nhỏ dọc theo nét vẽ' },
  { id: 'hearts', label: 'Tim bay', hint: 'Trái tim nhỏ bay theo nét vẽ' },
  { id: 'rainbow', label: 'Cầu vồng', hint: 'Màu chuyển dần theo nét vẽ' },
  { id: 'mosaic', label: 'Mosaic che', hint: 'Làm mờ ô vuông để che vùng nhạy cảm' },
];

export interface StickerKindOption {
  kind: StickerKind;
  label: string;
  anchor?: StickerAnchor;
}

export const STICKER_KINDS: StickerKindOption[] = [
  { kind: 'heart', label: 'Trái tim' },
  { kind: 'star', label: 'Ngôi sao' },
  { kind: 'sparkle', label: 'Lấp lánh' },
  { kind: 'flower', label: 'Hoa' },
  { kind: 'crown', label: 'Vương miện' },
  { kind: 'sunglasses', label: 'Kính râm' },
  { kind: 'bow', label: 'Nơ' },
  { kind: 'butterfly', label: 'Bướm' },
  { kind: 'catears', label: 'Tai mèo', anchor: 'head' },
  { kind: 'kiss', label: 'Dấu hôn', anchor: 'mouth' },
  { kind: 'blush', label: 'Má hồng', anchor: 'face' },
];

export interface PlacedSticker {
  id: string;
  kind: StickerKind;
  /** Tâm sticker chuẩn hoá 0..1 theo khung ảnh. */
  x: number;
  y: number;
  /** Kích thước tỉ lệ theo chiều rộng ảnh (0.05..0.5). */
  scale: number;
  /** Góc xoay tính bằng độ. */
  rotation: number;
  color: string;
  /** Vị trí neo trên khuôn mặt; 'none' hoặc bỏ trống là đặt tự do. */
  anchor?: StickerAnchor;
}

export interface BrushPoint {
  x: number;
  y: number;
}

export interface BrushStroke {
  id: string;
  color: string;
  /** Độ rộng cọ tỉ lệ theo chiều rộng ảnh. */
  size: number;
  points: { x: number; y: number }[];
  style?: BrushStyle;
}

/** Sinh mã định danh ngắn cho sticker hoặc nét cọ mới. */
export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/* ── Các hàm vẽ hình dáng sticker quanh tâm (0, 0) với cỡ s ── */

function drawHeart(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s * 0.55, -s * 0.15, -s * 0.35, -s * 0.6, 0, -s * 0.25);
  ctx.bezierCurveTo(s * 0.35, -s * 0.6, s * 0.55, -s * 0.15, 0, s * 0.35);
  ctx.closePath();
  ctx.fill();
}

function drawStar(ctx: CanvasRenderingContext2D, s: number, color: string, points = 5): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? s * 0.5 : s * 0.22;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSparkle(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.5);
  ctx.quadraticCurveTo(s * 0.12, -s * 0.12, s * 0.5, 0);
  ctx.quadraticCurveTo(s * 0.12, s * 0.12, 0, s * 0.5);
  ctx.quadraticCurveTo(-s * 0.12, s * 0.12, -s * 0.5, 0);
  ctx.quadraticCurveTo(-s * 0.12, -s * 0.12, 0, -s * 0.5);
  ctx.closePath();
  ctx.fill();
}

function drawFlower(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  ctx.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.ellipse(
      Math.cos(a) * s * 0.26,
      Math.sin(a) * s * 0.26,
      s * 0.2,
      s * 0.13,
      a,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  // Nhuỵ hoa vàng ở tâm
  ctx.fillStyle = '#FFC93C';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrown(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, s * 0.3);
  ctx.lineTo(-s * 0.5, -s * 0.1);
  ctx.lineTo(-s * 0.25, s * 0.08);
  ctx.lineTo(0, -s * 0.35);
  ctx.lineTo(s * 0.25, s * 0.08);
  ctx.lineTo(s * 0.5, -s * 0.1);
  ctx.lineTo(s * 0.5, s * 0.3);
  ctx.closePath();
  ctx.fill();

  // 3 chấm trắng trang trí trên thân vương miện
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const dots: [number, number, number][] = [
    [0, s * 0.05, s * 0.07],
    [-s * 0.32, s * 0.05, s * 0.05],
    [s * 0.32, s * 0.05, s * 0.05],
  ];
  for (const [dx, dy, dr] of dots) {
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSunglasses(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  // 2 mắt kính ellipse
  ctx.fillStyle = color;
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.ellipse(side * s * 0.26, 0, s * 0.26, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cầu nối giữa và hai gọng kính hai bên
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.07;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, -s * 0.02);
  ctx.lineTo(s * 0.05, -s * 0.02);
  ctx.moveTo(-s * 0.5, -s * 0.05);
  ctx.lineTo(-s * 0.62, -s * 0.15);
  ctx.moveTo(s * 0.5, -s * 0.05);
  ctx.lineTo(s * 0.62, -s * 0.15);
  ctx.stroke();

  // Vệt phản chiếu sáng trắng trên mặt kính
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = s * 0.04;
  ctx.beginPath();
  ctx.moveTo(-s * 0.38, -s * 0.1);
  ctx.lineTo(-s * 0.18, s * 0.08);
  ctx.moveTo(s * 0.14, -s * 0.1);
  ctx.lineTo(s * 0.34, s * 0.08);
  ctx.stroke();
}

function drawBow(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  ctx.fillStyle = color;
  // Cánh tam giác bên trái
  ctx.beginPath();
  ctx.moveTo(-s * 0.08, 0);
  ctx.lineTo(-s * 0.55, -s * 0.32);
  ctx.lineTo(-s * 0.55, s * 0.32);
  ctx.closePath();
  ctx.fill();
  // Cánh tam giác bên phải
  ctx.beginPath();
  ctx.moveTo(s * 0.08, 0);
  ctx.lineTo(s * 0.55, -s * 0.32);
  ctx.lineTo(s * 0.55, s * 0.32);
  ctx.closePath();
  ctx.fill();
  // Nút tròn ở giữa
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

function drawButterfly(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  // 4 cánh bướm ellipse đối xứng
  ctx.fillStyle = color;
  const wings: [number, number, number, number, number][] = [
    [-s * 0.24, -s * 0.14, s * 0.26, s * 0.2, -0.5],
    [-s * 0.2, s * 0.2, s * 0.2, s * 0.16, 0.5],
    [s * 0.24, -s * 0.14, s * 0.26, s * 0.2, 0.5],
    [s * 0.2, s * 0.2, s * 0.2, s * 0.16, -0.5],
  ];
  for (const [wx, wy, rx, ry, rot] of wings) {
    ctx.beginPath();
    ctx.ellipse(wx, wy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  // Thân bướm tối màu ở chính giữa
  ctx.fillStyle = '#3F3F46';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.06, s * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCatEars(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  // 2 tai mèo nhọn hai bên, lòng tai trong màu hồng #FF9FB0
  for (const side of [-1, 1] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(side * 0.05 * s, -s * 0.05);
    ctx.lineTo(side * 0.5 * s, -s * 0.55);
    ctx.lineTo(side * 0.52 * s, s * 0.12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FF9FB0';
    ctx.beginPath();
    ctx.moveTo(side * 0.16 * s, -s * 0.02);
    ctx.lineTo(side * 0.42 * s, -s * 0.4);
    ctx.lineTo(side * 0.42 * s, s * 0.02);
    ctx.closePath();
    ctx.fill();
  }
}

function drawKiss(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  // Dấu hôn: môi trên 2 múi cong + môi dưới đầy đặn
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.05);
  ctx.bezierCurveTo(-s * 0.42, -s * 0.38, -s * 0.12, -s * 0.34, 0, -s * 0.1);
  ctx.bezierCurveTo(s * 0.12, -s * 0.34, s * 0.42, -s * 0.38, s * 0.5, -s * 0.05);
  ctx.bezierCurveTo(s * 0.34, s * 0.3, s * 0.12, s * 0.38, 0, s * 0.36);
  ctx.bezierCurveTo(-s * 0.12, s * 0.38, -s * 0.34, s * 0.3, -s * 0.5, -s * 0.05);
  ctx.closePath();
  ctx.fill();

  // Vệt sáng bóng trên môi
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-s * 0.18, s * 0.08, s * 0.12, s * 0.05, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawBlush(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  // 2 vệt hồng radial gradient đối xứng + tim nhỏ #FF6B81 mỗi bên
  for (const side of [-1, 1] as const) {
    const cx = side * s * 0.32;
    const g = ctx.createRadialGradient(cx, 0, 0, cx, 0, s * 0.26);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,159,176,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, 0, s * 0.26, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, -s * 0.02);
    ctx.scale(0.16, 0.16);
    drawHeart(ctx, s, '#FF6B81');
    ctx.restore();
  }
}

/** Vẽ hình dáng sticker theo loại tại gốc tọa độ (0, 0). */
export function drawStickerShape(
  ctx: CanvasRenderingContext2D,
  kind: StickerKind,
  sizePx: number,
  color: string,
): void {
  switch (kind) {
    case 'heart':
      drawHeart(ctx, sizePx, color);
      break;
    case 'star':
      drawStar(ctx, sizePx, color);
      break;
    case 'sparkle':
      drawSparkle(ctx, sizePx, color);
      break;
    case 'flower':
      drawFlower(ctx, sizePx, color);
      break;
    case 'crown':
      drawCrown(ctx, sizePx, color);
      break;
    case 'sunglasses':
      drawSunglasses(ctx, sizePx, color);
      break;
    case 'bow':
      drawBow(ctx, sizePx, color);
      break;
    case 'butterfly':
      drawButterfly(ctx, sizePx, color);
      break;
    case 'catears':
      drawCatEars(ctx, sizePx, color);
      break;
    case 'kiss':
      drawKiss(ctx, sizePx, color);
      break;
    case 'blush':
      drawBlush(ctx, sizePx, color);
      break;
  }
}

/* ── Gắn sticker theo landmark khuôn mặt MediaPipe (478 điểm, tọa độ 0..1) ── */

export const FACE_OVAL: number[] = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152,
  148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
];
export const LEFT_EYE: number[] = [
  33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246,
];
export const RIGHT_EYE: number[] = [
  263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466,
];
export const LEFT_EYEBROW: number[] = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
export const RIGHT_EYEBROW: number[] = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
export const LIPS_OUTER: number[] = [
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185,
];

export interface AnchorLandmark {
  x: number;
  y: number;
}

/** Tính trung bình cộng tọa độ nhóm điểm landmark, bỏ qua các điểm thiếu hoặc NaN. */
function centroid(
  lms: readonly AnchorLandmark[],
  indices: readonly number[],
): { x: number; y: number } | null {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const idx of indices) {
    const p = lms[idx];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    sx += p.x;
    sy += p.y;
    n++;
  }
  if (n === 0) return null;
  return { x: sx / n, y: sy / n };
}

/**
 * Tính vị trí, tỉ lệ và góc nghiêng của sticker bám theo vùng khuôn mặt.
 * Trả về `null` khi landmark < 468 điểm, không tính được hai mắt, hoặc anchor là 'none'.
 */
export function anchorStickerToFace(
  landmarks: { x: number; y: number }[],
  anchor: StickerAnchor,
  kind: StickerKind,
  color: string,
): PlacedSticker | null {
  if (!landmarks || landmarks.length < 468 || anchor === 'none') return null;

  const le = centroid(landmarks, LEFT_EYE);
  const re = centroid(landmarks, RIGHT_EYE);
  if (!le || !re) return null;

  const eyeDist = Math.hypot(re.x - le.x, re.y - le.y);
  if (eyeDist <= 0.01) return null;

  const rotation = (Math.atan2(re.y - le.y, re.x - le.x) * 180) / Math.PI;
  const midEyes = { x: (le.x + re.x) / 2, y: (le.y + re.y) / 2 };
  const mouth = centroid(landmarks, LIPS_OUTER);

  const faceBox = { xMin: Infinity, yMin: Infinity, xMax: -Infinity, yMax: -Infinity };
  for (const idx of FACE_OVAL) {
    const p = landmarks[idx];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    faceBox.xMin = Math.min(faceBox.xMin, p.x);
    faceBox.yMin = Math.min(faceBox.yMin, p.y);
    faceBox.xMax = Math.max(faceBox.xMax, p.x);
    faceBox.yMax = Math.max(faceBox.yMax, p.y);
  }
  if (!Number.isFinite(faceBox.xMin) || !Number.isFinite(faceBox.yMin)) return null;

  const faceW = faceBox.xMax - faceBox.xMin;
  const faceH = faceBox.yMax - faceBox.yMin;
  const browL = centroid(landmarks, LEFT_EYEBROW);
  const browR = centroid(landmarks, RIGHT_EYEBROW);
  const browMid =
    browL && browR ? { x: (browL.x + browR.x) / 2, y: (browL.y + browR.y) / 2 } : midEyes;

  let x = midEyes.x;
  let y = midEyes.y;
  let scale = eyeDist * 2.2;

  switch (anchor) {
    case 'head':
      x = browMid.x;
      y = browMid.y - faceH * 0.28;
      scale = faceW * 1.05;
      break;
    case 'face':
      x = (faceBox.xMin + faceBox.xMax) / 2;
      y = (faceBox.yMin + faceBox.yMax) / 2;
      scale = faceW * 1.15;
      break;
    case 'leftEye':
      x = le.x;
      y = le.y;
      scale = eyeDist * 1.5;
      break;
    case 'rightEye':
      x = re.x;
      y = re.y;
      scale = eyeDist * 1.5;
      break;
    case 'mouth':
      if (!mouth) return null;
      x = mouth.x;
      y = mouth.y;
      scale = eyeDist * 1.6;
      break;
    case 'leftCheek':
      x = le.x - eyeDist * 0.55;
      y = le.y + faceH * 0.16;
      scale = eyeDist * 1.1;
      break;
    case 'rightCheek':
      x = re.x + eyeDist * 0.55;
      y = re.y + faceH * 0.16;
      scale = eyeDist * 1.1;
      break;
  }

  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    x: Math.min(1, Math.max(0, x)),
    y: Math.min(1, Math.max(0, y)),
    scale: Math.min(0.5, Math.max(0.05, scale)),
    rotation,
    color,
    anchor,
  };
}

/**
 * Gắn lại các sticker có `anchor` theo bộ landmark mới, giữ nguyên `id` gốc.
 * Khi thiếu landmark hoặc không đủ điểm thì giữ nguyên vị trí hiện tại.
 */
export function resolveStickerAnchors(
  stickers: PlacedSticker[],
  landmarks: { x: number; y: number }[] | null,
): PlacedSticker[] {
  if (!landmarks || landmarks.length < 468) return stickers;
  return stickers.map((st) => {
    if (!st.anchor || st.anchor === 'none') return st;
    const placed = anchorStickerToFace(landmarks, st.anchor, st.kind, st.color);
    if (!placed) return st;
    return { ...placed, id: st.id };
  });
}

/** Vẽ sticker tại (st.x * w, st.y * h), xoay theo st.rotation (độ) với bóng đổ mờ. */
export function drawSticker(
  ctx: CanvasRenderingContext2D,
  st: PlacedSticker,
  w: number,
  h: number,
): void {
  const cx = st.x * w;
  const cy = st.y * h;
  const sizePx = st.scale * w;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((st.rotation * Math.PI) / 180);
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = sizePx * 0.08;
  ctx.shadowOffsetY = sizePx * 0.04;
  drawStickerShape(ctx, st.kind, sizePx, st.color);
  ctx.restore();
}

/* ── Vẽ nét cọ (neon / sparkle / hearts / rainbow / mosaic) ── */

function traceStrokePath(
  ctx: CanvasRenderingContext2D,
  points: readonly { x: number; y: number }[],
  w: number,
  h: number,
): void {
  const first = points[0];
  if (!first) return;
  ctx.beginPath();
  ctx.moveTo(first.x * w, first.y * h);
  if (points.length === 1) {
    ctx.lineTo(first.x * w, first.y * h);
    return;
  }
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    if (p) ctx.lineTo(p.x * w, p.y * h);
  }
}

/** Vẽ một nét cọ trang trí hoặc che mờ mosaic lên canvas kích thước (w, h). */
export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  w: number,
  h: number,
): void {
  if (stroke.points.length === 0) return;
  const style: BrushStyle = stroke.style ?? 'neon';
  const lineW = Math.max(1, stroke.size * w);

  if (style === 'mosaic') {
    // Từng điểm copy vùng vuông cạnh max(4, lineW) sang canvas tạm 4x4 (tắt smoothing) rồi vẽ phóng to lại
    const patch = Math.max(4, lineW);
    const tiny = document.createElement('canvas');
    tiny.width = 4;
    tiny.height = 4;
    const tctx = tiny.getContext('2d');
    if (!tctx) return;
    tctx.imageSmoothingEnabled = false;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const p of stroke.points) {
      const cx = p.x * w;
      const cy = p.y * h;
      tctx.clearRect(0, 0, 4, 4);
      tctx.drawImage(ctx.canvas, cx - patch / 2, cy - patch / 2, patch, patch, 0, 0, 4, 4);
      ctx.drawImage(tiny, cx - patch / 2, cy - patch / 2, patch, patch);
    }
    ctx.restore();
    return;
  }

  if (style === 'sparkle' || style === 'hearts') {
    // Đóng dấu sao/tim cách nhau một khoảng step dọc đường vẽ
    const first = stroke.points[0];
    if (!first) return;
    const step = Math.max(6, lineW * 0.9);
    let acc = 0;
    let prev = first;

    const stamp = (p: { x: number; y: number }): void => {
      ctx.save();
      ctx.translate(p.x * w, p.y * h);
      if (style === 'sparkle') {
        ctx.shadowColor = stroke.color;
        ctx.shadowBlur = lineW * 0.8;
        drawSparkle(ctx, lineW * 0.9, stroke.color);
      } else {
        ctx.shadowColor = 'rgba(0,0,0,0.25)';
        ctx.shadowBlur = lineW * 0.2;
        drawHeart(ctx, lineW * 0.8, stroke.color);
      }
      ctx.restore();
    };

    stamp(prev);
    for (let i = 1; i < stroke.points.length; i++) {
      const p = stroke.points[i];
      if (!p) continue;
      acc += Math.hypot((p.x - prev.x) * w, (p.y - prev.y) * h);
      if (acc >= step) {
        stamp(p);
        acc = 0;
      }
      prev = p;
    }
    return;
  }

  if (style === 'rainbow') {
    // Đổi màu cầu vồng theo từng đoạn dọc theo nét vẽ
    const n = stroke.points.length;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = lineW;

    if (n === 1) {
      const only = stroke.points[0];
      if (only) {
        const col = 'hsl(0, 90%, 62%)';
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = lineW * 0.5;
        ctx.beginPath();
        ctx.moveTo(only.x * w, only.y * h);
        ctx.lineTo(only.x * w, only.y * h);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    for (let i = 1; i < n; i++) {
      const prev = stroke.points[i - 1];
      const curr = stroke.points[i];
      if (!prev || !curr) continue;
      const hue = Math.round((i / (n - 1)) * 360);
      const col = `hsl(${hue}, 90%, 62%)`;
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = lineW * 0.5;
      ctx.beginPath();
      ctx.moveTo(prev.x * w, prev.y * h);
      ctx.lineTo(curr.x * w, curr.y * h);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Mặc định (neon): 2 lượt — lượt dưới phát quang mờ, lượt trên sắc nét không shadow
  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = lineW;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.globalAlpha = 0.55;
  ctx.shadowColor = stroke.color;
  ctx.shadowBlur = lineW * 1.2;
  traceStrokePath(ctx, stroke.points, w, h);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  traceStrokePath(ctx, stroke.points, w, h);
  ctx.stroke();

  ctx.restore();
}
