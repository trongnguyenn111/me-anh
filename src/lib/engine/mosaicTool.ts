/* Khảm che vùng — VÒNG 42 (F1).
 *
 * Meitu có công cụ `Khảm` trong hàng công cụ (Nhãn Dán, Khung, Vẽ, Khảm,
 * Nhãn) — MEITU-COMPARISON-39.md dòng 58 + dòng 113. Mê Ảnh ĐÃ CÓ cọ
 * Mosaic (dạng cọ vẽ trong src/lib/engine/overlay.ts, 5 cọ) nhưng CHƯA CÓ
 * dạng công cụ che vùng riêng — file này làm đúng phần thiếu đó, KHÔNG
 * dùng hệ cọ overlay.
 *
 * CÁCH HOẠT ĐỘNG: người dùng kéo 1 hình chữ nhật trên canvas → vùng đó bị
 * pixel hoá (mỗi ô block×block thay bằng màu trung bình của ô). Đây là
 * phép che mờ ô vuông chạy trên máy, KHÔNG phải AI — panel ghi rõ.
 *
 * VÒNG 43 (F5): thêm 2 dạng vùng đa giác — `triangle` (tam giác: kéo tạo
 * tam giác nội tiếp khung kéo, hoặc chạm 3 điểm) và `free` (tự do: chạm
 * nhiều điểm tạo đa giác khép kín, hoặc kéo đường bao tự do). Đa giác
 * pixel hoá đúng vùng đó: trung bình ô chỉ tính pixel TRONG đa giác,
 * pixel ngoài đa giác (kể cả trong bbox của nó) giữ nguyên.
 *
 * TOẠ ĐỘ: vùng lưu theo toạ độ tương đối 0..1 của khung stage (ảnh sau
 * crop/xoay — cùng khung với điểm chạm point() trong Editor.tsx và cùng
 * khung với canvas mà render() pixel hoá). Tương đối nên resize không
 * lệch; crop/xoay đổi thì vùng đi theo khung stage như cọ/nét vẽ.
 * Đa giác lưu thêm `points` (toạ độ tương đối 0..1 khung stage); x/y/w/h
 * là bbox của đa giác.
 *
 * VÒNG 44 (F3): chọn vùng trực tiếp trên canvas — `regionContainsPoint` /
 * `hitTestMosaicRegion` (điểm trong đa giác nào thì chọn đúng đa giác đó,
 * chồng lấn thì chọn vùng trên cùng = vùng vẽ sau). Highlight chỉ là lớp
 * phủ UI trong Editor, không đổi pixel đã pixel hoá.
 *
 * VÒNG 46 (F5): `isMosaicCloseTap` (chạm khép đa giác dở — dùng chung
 * cho resolveMosaicTap và Editor.onCanvasDown) + `mosaicBarPlacement`
 * (đặt thanh tác vụ nổi sao cho không phủ lên vùng đã chọn: đo chiều
 * cao thanh thật rồi chọn phía trên/dưới còn đủ chỗ).
 *
 * VÒNG 47 (F5): `mosaicBarPlacement` trả thêm `collapsed` (cả 2 phía
 * đều không đủ chỗ đặt thanh đầy đủ — vùng cao gần kín stage) +
 * `mosaicCollapsedBarPlacement` (vị trí nút `⋯` thu gọn: đặt ở phía
 * trống hơn, lệch ngang ra ngoài vùng khi còn khe ngang để không phủ
 * lên vùng) + `resolveMosaicPausedGesture` (đang tạm dừng: chạm/tap
 * < 0,01 gần điểm đầu thì khép; KÉO ≥ 0,01 từ điểm gần điểm đầu thì
 * DỜI vùng thay vì khép — sửa giới hạn V46).
 *
 * VÒNG 48 (F5): sửa NỢ V47 — vùng phủ kín cả chiều ngang thì nút `⋯`
 * vẫn phủ 1 góc nhỏ của vùng. Nguyên nhân: V47 truyền chiều cao
 * THANH ĐẦY ĐỦ (barH) làm chiều cao nút, nên khe dọc không bao giờ
 * vừa cho nút khi vùng phủ kín ngang (khe vừa nút thì cũng vừa thanh
 * → đã không collapsed). V48 truyền cỡ THẬT của nút (28px / cỡ stage,
 * Editor đo bằng canvas.clientWidth/Height) nên nút — nhỏ hơn thanh —
 * đặt được vào khe dọc trên/dưới vùng; chỉ khi vùng phủ kín gần hết
 * stage (không còn khe nào) thì nút quét dọc 4 mép stage chọn chỗ
 * KHÔNG che đỉnh nào của vùng (điểm chạm = đỉnh đa giác, hoặc 4 góc
 * bbox khi vùng không có points) — nút có thể đè lên mép vùng nhưng
 * không che điểm chạm quan trọng nào.
 *
 * Hàm thuần trên ImageData (không chạm DOM/canvas) để harness Node đo
 * pixel thật được. render() gọi applyMosaicRegions() sau drawOverlays,
 * trước outpaint/khung/watermark (xem render.ts).
 */
import type { MosaicRegion, MosaicShape } from './types';

/** Cỡ ô pixel hoá nhỏ nhất / lớn nhất (px, theo đặc tả vòng 42). */
export const MOSAIC_BLOCK_MIN = 8;
export const MOSAIC_BLOCK_MAX = 64;
/** Cỡ ô mặc định. */
export const MOSAIC_BLOCK_DEFAULT = 16;
/** Số vùng tối đa (chống bản ghi phình). */
export const MOSAIC_MAX_REGIONS = 50;
/** Số đỉnh tối đa của 1 vùng tự do (chống bản ghi phình). */
export const MOSAIC_MAX_POINTS = 64;
/** Kéo nhỏ hơn ngưỡng này (mỗi chiều, toạ độ 0..1) thì không tạo vùng. */
export const MOSAIC_MIN_DRAG = 0.01;
/** Chạm cách điểm đã chạm trước < ngưỡng này thì coi là trùng điểm. */
export const MOSAIC_MIN_TAP_DIST = 0.004;
/** Chạm cách điểm ĐẦU < ngưỡng này (và đã ≥ 3 điểm) thì khép đa giác. */
export const MOSAIC_CLOSE_DIST = 0.03;
/** Kéo vùng đã chọn nhỏ hơn ngưỡng này (mỗi chiều, toạ độ 0..1) thì
 *  tính là CHẠM (chọn vùng), không phải di chuyển vùng. */
export const MOSAIC_MOVE_TAP_DIST = 0.01;

export function clampBlock(block: number): number {
  if (!Number.isFinite(block)) return MOSAIC_BLOCK_DEFAULT;
  return Math.min(MOSAIC_BLOCK_MAX, Math.max(MOSAIC_BLOCK_MIN, Math.round(block)));
}

export type ImageDataLike = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

/** Đổi vùng tương đối 0..1 sang pixel nguyên, kẹp trong ảnh. */
export function regionToPixels(
  region: MosaicRegion,
  w: number,
  h: number,
): { x0: number; y0: number; x1: number; y1: number } {
  const x0 = Math.max(0, Math.min(w, Math.floor(region.x * w)));
  const y0 = Math.max(0, Math.min(h, Math.floor(region.y * h)));
  const x1 = Math.max(0, Math.min(w, Math.ceil((region.x + region.w) * w)));
  const y1 = Math.max(0, Math.min(h, Math.ceil((region.y + region.h) * h)));
  return { x0, y0, x1, y1 };
}

export type Point = { x: number; y: number };

/** Điểm (tâm pixel) có nằm trong đa giác không — ray casting (even-odd).
 *  Đa giác < 3 đỉnh → không có vùng trong. Cạnh đi qua đúng tâm pixel
 *  thì tính là trong (nửa mở theo y để cạnh ngang không đếm đôi). */
export function pointInPolygon(px: number, py: number, pts: Point[]): boolean {
  if (!pts || pts.length < 3) return false;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i]!.x;
    const yi = pts[i]!.y;
    const xj = pts[j]!.x;
    const yj = pts[j]!.y;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Hình chữ nhật bao của danh sách điểm (toạ độ tương đối 0..1). */
export function polygonBBox(points: Point[]): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of points) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Tam giác nội tiếp khung bbox: đỉnh trên-giữa + 2 góc dưới. */
export function inscribedTriangle(bbox: { x: number; y: number; w: number; h: number }): Point[] {
  return [
    { x: bbox.x + bbox.w / 2, y: bbox.y },
    { x: bbox.x, y: bbox.y + bbox.h },
    { x: bbox.x + bbox.w, y: bbox.y + bbox.h },
  ];
}

/** 4 góc của bbox (fallback cho vùng tự do thiếu points). */
export function bboxCorners(bbox: { x: number; y: number; w: number; h: number }): Point[] {
  return [
    { x: bbox.x, y: bbox.y },
    { x: bbox.x + bbox.w, y: bbox.y },
    { x: bbox.x + bbox.w, y: bbox.y + bbox.h },
    { x: bbox.x, y: bbox.y + bbox.h },
  ];
}

/**
 * Từ danh sách điểm chạm (toạ độ 0..1) tạo 1 MosaicRegion đa giác.
 * < 3 điểm, bbox quá nhỏ (w/h < 0.01), hoặc > 64 điểm → null (quá 64
 * thì chỉ giữ 64 điểm đầu — không tạo vùng hỏng). Điểm trùng điểm trước
 * (< 0.004) thì bỏ. Diện tích 0 (mọi điểm thẳng hàng) → null.
 */
export function pointsToRegion(
  points: Point[],
  shape: 'triangle' | 'free',
  block: number,
  id: string,
): MosaicRegion | null {
  if (!points || points.length < 3) return null;
  const kept: Point[] = [];
  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const last = kept[kept.length - 1];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < MOSAIC_MIN_TAP_DIST) continue;
    kept.push({ x: Math.max(0, Math.min(1, p.x)), y: Math.max(0, Math.min(1, p.y)) });
    if (kept.length >= MOSAIC_MAX_POINTS) break;
  }
  if (kept.length < 3) return null;
  // Diện tích (shoelace) ≈ 0 → các điểm thẳng hàng, không tạo vùng.
  let area2 = 0;
  for (let i = 0, j = kept.length - 1; i < kept.length; j = i++) {
    area2 += (kept[j]!.x + kept[i]!.x) * (kept[j]!.y - kept[i]!.y);
  }
  if (Math.abs(area2) < 1e-6) return null;
  const bbox = polygonBBox(kept);
  if (bbox.w < MOSAIC_MIN_DRAG || bbox.h < MOSAIC_MIN_DRAG) return null;
  const pts = shape === 'triangle' ? kept.slice(0, 3) : kept;
  return {
    id,
    x: Math.max(0, Math.min(1, bbox.x)),
    y: Math.max(0, Math.min(1, bbox.y)),
    w: Math.max(0, Math.min(1 - bbox.x, bbox.w)),
    h: Math.max(0, Math.min(1 - bbox.y, bbox.h)),
    shape,
    block: clampBlock(block),
    points: pts,
  };
}

/**
 * Kéo tạo tam giác: khung kéo chuẩn hoá thành bbox, tam giác nội tiếp
 * (đỉnh trên-giữa + 2 góc dưới). Kéo quá nhỏ → null (như dragRectToRegion).
 */
export function triangleFromDrag(
  start: { x: number; y: number },
  end: { x: number; y: number },
  block: number,
  id: string,
): MosaicRegion | null {
  const base = dragRectToRegion(start, end, 'triangle', block, id);
  if (!base) return null;
  return { ...base, points: inscribedTriangle(base) };
}

/**
 * Lược đường bao tự do: giữ điểm đầu, chỉ giữ điểm cách điểm đã giữ
 * trước ≥ minDist (mặc định 0.004). Đường kéo tay thường có hàng trăm
 * điểm dày đặc — lược xong còn vài chục đỉnh mà vẫn giữ hình bao.
 */
export function thinFreehand(points: Point[], minDist = MOSAIC_MIN_TAP_DIST): Point[] {
  if (!points || points.length === 0) return [];
  const kept: Point[] = [points[0]!];
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    const last = kept[kept.length - 1]!;
    if (Math.hypot(p.x - last.x, p.y - last.y) >= minDist) kept.push(p);
  }
  return kept;
}

/**
 * Đổi dạng vùng đã có (từ panel): rect/ellipse ↔ triangle/free.
 * - Sang triangle: có points sẵn (≥3) thì giữ 3 điểm đầu, chưa có thì
 *   tam giác nội tiếp bbox. Sang free: có points thì giữ, chưa có thì
 *   4 góc bbox. Sang rect/ellipse: bỏ points, giữ nguyên bbox.
 */
export function convertRegionShape(region: MosaicRegion, shape: MosaicShape): MosaicRegion {
  if (region.shape === shape) return region;
  if (shape === 'triangle') {
    const pts = region.points && region.points.length >= 3 ? region.points.slice(0, 3) : inscribedTriangle(region);
    return { ...region, shape, points: pts };
  }
  if (shape === 'free') {
    const pts = region.points && region.points.length >= 3 ? region.points : bboxCorners(region);
    return { ...region, shape, points: pts };
  }
  const { points: _dropped, ...rest } = region;
  void _dropped;
  return { ...rest, shape };
}

/** Đổi points tương đối 0..1 của vùng sang toạ độ pixel. */
export function regionPointsToPixels(region: MosaicRegion, w: number, h: number): Point[] {
  if (!region.points) return [];
  return region.points.map((p) => ({ x: p.x * w, y: p.y * h }));
}

/**
 * VÒNG 44 (F3): điểm chạm (toạ độ tương đối 0..1 khung stage) có nằm
 * trong vùng khảm không — dùng để CHỌN vùng trực tiếp trên canvas.
 * - rect: trong bbox (kể cả biên).
 * - ellipse: trong ellipse nội tiếp bbox (góc bbox ngoài ellipse → false).
 * - triangle/free: pointInPolygon theo `points` (≥ 3 đỉnh); thiếu points
 *   thì rơi về bbox (cùng fallback như applyMosaicRegions).
 * Chỉ là phép thử hình học — không đổi pixel nào.
 */
export function regionContainsPoint(region: MosaicRegion, p: Point): boolean {
  if (!region) return false;
  if (region.shape === 'ellipse') {
    if (region.w <= 0 || region.h <= 0) return false;
    const cx = region.x + region.w / 2;
    const cy = region.y + region.h / 2;
    const dx = (p.x - cx) / (region.w / 2);
    const dy = (p.y - cy) / (region.h / 2);
    return dx * dx + dy * dy <= 1;
  }
  if ((region.shape === 'triangle' || region.shape === 'free') && region.points && region.points.length >= 3) {
    return pointInPolygon(p.x, p.y, region.points);
  }
  return p.x >= region.x && p.x <= region.x + region.w && p.y >= region.y && p.y <= region.y + region.h;
}

/**
 * VÒNG 45 (F7): dời 1 vùng khảm theo (dx, dy) toạ độ tương đối 0..1.
 * Trả vùng MỚI (không sửa vùng cũ). dx/dy được kẹp sao cho bbox vẫn
 * nằm trọn trong khung 0..1 — vùng chạm mép thì chỉ dời được tới mép,
 * hình dạng không méo: đa giác dời toàn bộ đỉnh theo cùng (dx', dy')
 * rồi tính lại bbox từ đỉnh đã dời (khớp đúng dx'/dy' vì mọi đỉnh đều
 * nằm trong bbox). Vùng không points (rect/ellipse) chỉ dời x/y.
 * Di chuyển vùng rồi pixel hoá lại ở vị trí mới = vùng cũ không còn
 * pixel hoá, vùng mới pixel hoá đúng — Editor đo bằng diff pixel.
 */
export function moveMosaicRegion(region: MosaicRegion, dx: number, dy: number): MosaicRegion {
  if (!Number.isFinite(dx)) dx = 0;
  if (!Number.isFinite(dy)) dy = 0;
  const dxC = Math.max(-region.x, Math.min(1 - (region.x + region.w), dx));
  const dyC = Math.max(-region.y, Math.min(1 - (region.y + region.h), dy));
  if (dxC === 0 && dyC === 0) return { ...region, points: region.points ? region.points.map((p) => ({ ...p })) : undefined };
  if (region.points && region.points.length >= 3) {
    const pts = region.points.map((p) => ({
      x: Math.max(0, Math.min(1, p.x + dxC)),
      y: Math.max(0, Math.min(1, p.y + dyC)),
    }));
    const bbox = polygonBBox(pts);
    return {
      ...region,
      x: Math.max(0, Math.min(1, bbox.x)),
      y: Math.max(0, Math.min(1, bbox.y)),
      w: Math.max(0, Math.min(1 - bbox.x, bbox.w)),
      h: Math.max(0, Math.min(1 - bbox.y, bbox.h)),
      points: pts,
    };
  }
  return { ...region, x: region.x + dxC, y: region.y + dyC };
}

/** VÒNG 46 (F5): chạm này có khép đa giác dở không — dạng Tự do, đã
 * ≥ 3 điểm, chạm cách điểm ĐẦU < 0,03. Hàm thuần, dùng chung 2 nơi:
 * - `resolveMosaicTap`: khép ưu tiên trước cả nhánh tạm dừng (đang
 *   tạm dừng mà chạm gần điểm đầu thì khép luôn, không cần bấm
 *   “Tiếp tục vẽ” trước — hành vi mới V46, thay cho V45: tạm dừng
 *   thì chạm gần điểm đầu chỉ chọn vùng).
 * - `Editor.onCanvasDown`: đang tạm dừng mà chạm khép thì KHÔNG bắt
 *   đầu kéo-thả dời vùng (dù điểm đầu nằm trong vùng đã có) để lần
 *   chạm đó tới được cử chỉ đa giác và khép ở onCanvasUp.
 * Tam giác không có khép (đủ 3 điểm thì commit ngay) nên luôn false.
 */
export function isMosaicCloseTap(taps: Point[], shape: 'triangle' | 'free', p: Point): boolean {
  return (
    shape === 'free' &&
    taps.length >= 3 &&
    Math.hypot(p.x - taps[0]!.x, p.y - taps[0]!.y) < MOSAIC_CLOSE_DIST
  );
}

/**
 * VÒNG 46 (F5): vị trí thanh tác vụ nổi của vùng khảm đã chọn — thanh
 * KHÔNG được phủ lên vùng (đó là lỗi V45: thanh đặt trên vùng với độ
 * lệch cố định 0,085, trong khi chiều cao thật của thanh theo % stage
 * thay đổi theo chiều cao stage — ảnh rộng/thấp thì thanh cao tới
 * ~0,19 stage, mép dưới thanh tràn xuống phủ mép trên vùng và nuốt
 * chạm vào vùng).
 * - Đặt TRÊN vùng nếu khoảng trống trên ≥ chiều cao thanh + khe 0,01.
 * - Không đủ chỗ trên thì đặt DƯỚI vùng nếu đủ chỗ (dưới + cao thanh
 *   ≤ 1 — khác V44: V44 kẹp top ở 88% nên vùng cao gần kín stage thì
 *   thanh vẫn phủ mép dưới vùng).
 * - Cả hai phía đều không đủ (vùng cao gần kín stage): chọn phía có
 *   khoảng trống lớn hơn, kẹp top trong [0, 1 − barH] — V47: trả thêm
 *   `collapsed: true` để Editor thu gọn thanh thành nút `⋯` (đặt bằng
 *   mosaicCollapsedBarPlacement, không phủ lên vùng) thay vì để thanh
 *   đầy đủ phủ 1 phần vùng như V46; bấm `⋯` thì mở rộng lại thanh
 *   đầy đủ (người dùng tự chọn chấp nhận thanh phủ lên vùng lúc đó).
 * barH = chiều cao thanh / chiều cao stage (Editor đo thật bằng
 * offsetHeight/clientHeight; không hợp lệ → mặc định 0,085 như V44,
 * kẹp tối đa 0,5). Trả `top` theo toạ độ tương đối 0..1 của stage.
 */
export function mosaicBarPlacement(
  region: { x: number; y: number; w: number; h: number },
  barH: number,
): { side: 'above' | 'below'; top: number; collapsed: boolean } {
  const h = Number.isFinite(barH) && barH > 0 ? Math.min(0.5, barH) : 0.085;
  const gap = 0.01;
  const aboveTop = region.y - gap - h;
  if (aboveTop >= 0) return { side: 'above', top: aboveTop, collapsed: false };
  const belowTop = region.y + region.h + gap;
  if (belowTop + h <= 1) return { side: 'below', top: belowTop, collapsed: false };
  // Không đủ chỗ cả hai phía: phía nào trống hơn thì đặt phía đó,
  // kẹp trong stage. V47: đánh dấu collapsed để Editor thu gọn thành
  // nút `⋯` thay vì để thanh đầy đủ phủ lên vùng (giới hạn V46).
  if (region.y >= 1 - (region.y + region.h)) return { side: 'above', top: 0, collapsed: true };
  return { side: 'below', top: Math.max(0, 1 - h), collapsed: true };
}

/** VÒNG 49 (F5): 2 đoạn thẳng có cắt nhau không — bao cả chạm đầu
 *  mút và thẳng hàng chồng lấn (dung sai 1e-12 cho số thực). Dùng
 *  cho phép thử giao hình nút–đa giác dưới đây. */
function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const orient = (p: Point, q: Point, r: Point): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const onSeg = (p: Point, q: Point, r: Point): boolean =>
    q.x >= Math.min(p.x, r.x) - 1e-12 &&
    q.x <= Math.max(p.x, r.x) + 1e-12 &&
    q.y >= Math.min(p.y, r.y) - 1e-12 &&
    q.y <= Math.max(p.y, r.y) + 1e-12;
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return true;
  if (Math.abs(o1) < 1e-12 && onSeg(a, c, b)) return true;
  if (Math.abs(o2) < 1e-12 && onSeg(a, d, b)) return true;
  if (Math.abs(o3) < 1e-12 && onSeg(c, a, d)) return true;
  if (Math.abs(o4) < 1e-12 && onSeg(c, b, d)) return true;
  return false;
}

/**
 * VÒNG 49 (F5): hình chữ nhật của nút `⋯` (top/left, h/w theo %
 * stage) có GIAO với HÌNH THẬT của vùng khảm không — khác giao bbox
 * của V48 (vùng tam giác/tự do/ellipse nhỏ hơn bbox của nó nên nút
 * nằm trong bbox vẫn có thể không chạm vào vùng).
 * - rect (hoặc đa giác thiếu points): giao bbox có diện tích > 0
 *   (chỉ chạm mép = không giao, như phép thử rectsOverlap của V48).
 * - ellipse: điểm gần nhất trong hình nút tới tâm ellipse, chuẩn
 *   hoá theo bán trục, ≤ 1 thì giao (bao cả nút chứa tâm và ellipse
 *   chứa nút).
 * - triangle/free (≥ 3 points): 1 đỉnh đa giác nằm trong hình nút
 *   (bao cả biên) HOẶC 1 góc nút nằm trong đa giác HOẶC 1 cạnh đa
 *   giác cắt 1 cạnh nút → giao.
 * Hàm thuần, CHÍNH XÁC (không lấy mẫu) — harness đo và Editor dùng
 * chung để kiểm chứng vị trí nút, không tin model khi chưa có số đo.
 */
export function mosaicButtonIntersectsRegion(
  region: { x: number; y: number; w: number; h: number; points?: Point[]; shape?: MosaicShape },
  top: number,
  left: number,
  h: number,
  w: number,
): boolean {
  const rx0 = left;
  const ry0 = top;
  const rx1 = left + w;
  const ry1 = top + h;
  if (region.shape === 'ellipse') {
    const cx = region.x + region.w / 2;
    const cy = region.y + region.h / 2;
    const ex = region.w / 2;
    const ey = region.h / 2;
    if (ex <= 0 || ey <= 0) return false;
    const nx = Math.max(rx0, Math.min(cx, rx1));
    const ny = Math.max(ry0, Math.min(cy, ry1));
    const dx = (nx - cx) / ex;
    const dy = (ny - cy) / ey;
    return dx * dx + dy * dy <= 1;
  }
  if ((region.shape === 'triangle' || region.shape === 'free') && region.points && region.points.length >= 3) {
    const pts = region.points;
    const corners: Point[] = [
      { x: rx0, y: ry0 },
      { x: rx1, y: ry0 },
      { x: rx1, y: ry1 },
      { x: rx0, y: ry1 },
    ];
    for (const p of pts) {
      if (p.x >= rx0 - 1e-12 && p.x <= rx1 + 1e-12 && p.y >= ry0 - 1e-12 && p.y <= ry1 + 1e-12) return true;
    }
    for (const c of corners) {
      if (pointInPolygon(c.x, c.y, pts)) return true;
    }
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      for (let k = 0; k < 4; k++) {
        if (segmentsIntersect(pts[j]!, pts[i]!, corners[k]!, corners[(k + 1) % 4]!)) return true;
      }
    }
    return false;
  }
  // rect, hoặc đa giác thiếu points → rơi về bbox (như V48).
  const ox = Math.min(rx1, region.x + region.w) - Math.max(rx0, region.x);
  const oy = Math.min(ry1, region.y + region.h) - Math.max(ry0, region.y);
  return ox > 0 && oy > 0;
}

/**
 * VÒNG 47 (F5) + SỬA VÒNG 48 (F5): vị trí nút `⋯` thu gọn của thanh
 * tác vụ nổi khi vùng đã chọn cao gần kín stage (mosaicBarPlacement
 * trả collapsed=true).
 * Nút thu gọn NHỎ (1 nút tròn 28×28px — btnH/btnW là cỡ thật của NÚT
 * theo % stage, Editor đo bằng 28 / clientWidth/Height của canvas;
 * không hợp lệ → mặc định 0,085/0,08 như V47) nên có thể đặt mà
 * KHÔNG phủ lên vùng, khác thanh đầy đủ (rộng, phủ cả chiều ngang
 * vùng). V48 đổi ý nghĩa tham số so với V47: V47 truyền chiều cao
 * THANH ĐẦY ĐỦ làm chiều cao nút nên khe dọc không bao giờ vừa
 * (khe vừa nút thì cũng vừa thanh → đã không collapsed) — đó là nợ
 * V47 khi vùng phủ kín chiều ngang; V48 truyền cỡ thật của nút nên
 * khe dọc CÓ THỂ vừa dù thanh đầy đủ không vừa.
 * Thứ tự ưu tiên (giữ hành vi đúng V47 khi còn khe ngang):
 * 1. Khe DỌC đủ cho nút (phía trống hơn trước): đặt nút TRONG khe
 *    dọc, sát mép trái stage — không giao vùng dù vùng phủ kín
 *    chiều ngang (trường hợp nợ V47, sửa ở vòng này).
 * 2. Khe NGANG đủ cho nút (trái ≥ btnW thì sát mép trái stage,
 *    không thì phải ≥ btnW thì sát mép phải) — hành vi V47 giữ
 *    nguyên; dọc lấy top phía trống hơn, kẹp trong [0, 1 − btnH].
 * 3. Không còn khe nào (vùng phủ kín gần hết stage): quét dọc 4
 *    mép stage (bước 0,02), chọn vị trí mà hình nút KHÔNG chứa
 *    điểm chạm nào của vùng (đỉnh đa giác, hoặc 4 góc bbox khi vùng
 *    không có points — xem mosaicCollapsedBarFallback); nút có thể
 *    đè lên mép vùng nhưng không che điểm chạm quan trọng nào.
 *    VÒNG 49 (F5): tiêu chí đầu tiên của fallback giờ là KHÔNG
 *    GIAO HÌNH THẬT của vùng (mosaicButtonIntersectsRegion) — vị
 *    trí không giao thắng trước mọi vị trí giao, kể cả khi vị trí
 *    giao có giao bbox nhỏ hơn (V48 chỉ tối thiểu giao bbox nên
 *    nút vẫn đè lên cạnh vùng ở đa giác lõm).
 * Trả top/left theo toạ độ tương đối 0..1 của stage.
 *
 * VÒNG 49 (F5): TRẢ NỢ V48 — vùng kín gần hết stage thì nút `⋯`
 * vẫn đành nằm ở mép stage, có thể đè lên 1 mép nhỏ của vùng (chỉ
 * tránh che ĐỈNH). V49 đo thật (quét 7680 case: 6560 rơi vào
 * fallback, 2000 nút V48 GIAO hình thật của vùng) rồi sửa bằng 2
 * lớp, đều đo được:
 * 1. `mosaicButtonIntersectsRegion` (phép thử giao hình nút–vùng
 *    CHÍNH XÁC theo hình thật: rect = giao bbox, ellipse = điểm
 *    gần nhất tới tâm, đa giác = đỉnh trong nút / góc nút trong đa
 *    giác / cạnh cắt cạnh) thành tiêu chí ĐẦU TIÊN của
 *    `mosaicCollapsedBarFallback` — vị trí không giao vùng thắng
 *    trước mọi vị trí giao vùng, kể cả khi vị trí giao có giao bbox
 *    nhỏ hơn. V48 chỉ tránh che đỉnh + tối thiểu giao bbox nên nút
 *    vẫn đè lên cạnh vùng ở đa giác lõm (chữ U/L, dải chéo, tam
 *    giác): quét đo được 688 case V48 giao hình nhưng có vị trí
 *    4-mép không giao — V49 chọn đúng vị trí đó. Vị trí V48 đã
 *    không giao thì KHÔNG đổi (không giao ⇒ 0 đỉnh trong nút + tâm
 *    ngoài vùng nên thứ tự còn lại trùng nhau).
 * 2. `mosaicCollapsedBarPlacementSized`: khi nút 28px không còn vị
 *    trí nào không giao vùng thì THU NHỎ nút theo bậc 28→24→20→
 *    16px (không xuống 12px — quá nhỏ để bấm), lấy cỡ đầu tiên đạt
 *    không giao; không cỡ nào đạt thì giữ 28px (dễ bấm nhất) ở vị
 *    trí fallback cũ. Đo được: 622/1312 case còn lại đạt không giao
 *    ở ≥16px. Editor chỉ thu nhỏ khi đã đo được cỡ stage (để cỡ
 *    render = cỡ tính toán), chưa đo được thì giữ hành vi V48.
 * Giới hạn còn lại: vùng (thường là chữ nhật) phủ kín tới mức khe
 * mọi phía < 16px thì không vị trí/cỡ nút nào tránh được giao vùng
 * — nút 28px vẫn đặt ở mép stage như V48 (đo được 690/6560 case
 * fallback trong quét vẫn giao hình ở mọi cỡ ≥16px).
 * VÒNG 50 (F5): TRẢ NỢ V49 — 690 case đó giờ đặt nút NGOÀI stage
 * (mosaicCollapsedBarPlacementWithOutside): lề letterbox quanh stage
 * đo thật luôn ≥ 54px ở phía lớn nhất (6 layout đã đo: 3 ảnh ×
 * desktop 1280×900 + mobile 414×896) nên nút 28px + khe 4px vừa ở
 * mọi layout; nút 12px cứu thêm 316/690 case nhưng dưới cỡ chạm
 * tối thiểu WCAG 2.5.8 (24px) nên KHÔNG thu nhỏ dưới 16px. Chỉ khi
 * stage lấp kín container mọi phía (lề < 32px, vd. zoom to) thì nút
 * 28px mới đành ở lại mép stage như V49.
 * VÒNG 51 (F5): TRẢ NỢ V50 (phần còn lại) — lề mọi phía < 20px thì
 * V50 cũng bó tay (nút ngoài-khe-4 cần lề ≥ 20px cho nút 16px). Thêm
 * bước 2,5 trong mosaicCollapsedBarPlacementWithOutside: nút NGOÀI
 * stage khe 0 (lề ≥ cỡ nút là vừa) rồi nút BÁM MÉP stage
 * (mosaicCollapsedBarEdgeHugPlacement: vắt qua mép stage, thò ra
 * ngoài đúng bằng lề, phần trong stage mỏng nhất `cỡ nút − lề`), thử
 * xen kẽ theo cỡ 28→24→20→16px. Đo thật trên lưới nợ 690 × 5 mẫu lề
 * × 10 mức lề (31.740 combo, mọi lề < 20px): cứu 19.753 combo
 * (62,2%), trong đó 6.663 combo giữ nút ≥ 24px; còn 11.987 combo
 * (lề + khe mọi phía đều không đủ cho nút 16px, riêng vùng tự do có
 * cạnh đúng biên stage thì cần nghiêm ngặt hơn vì nút chạm biên vẫn
 * tính giao). Lỗi đo tìm ra khi quét: nút ngoài-khe-0 tưởng không
 * giao nhưng 484 ca free-rect biên vẫn giao (cạnh nút trùng cạnh
 * vùng) — đã sửa bằng cách kiểm tra giao thật trước khi nhận nút
 * ngoài-khe-0. Giới hạn mới: chỉ khi lề + khe mọi phía đều không đủ
 * cho nút 16px thì nút 28px mới đành ở mép stage như V49.
 */
export function mosaicCollapsedBarPlacement(
  region: { x: number; y: number; w: number; h: number; points?: Point[]; shape?: MosaicShape },
  btnH: number,
  btnW = 0.08,
): { side: 'above' | 'below'; top: number; left: number } {
  const h = Number.isFinite(btnH) && btnH > 0 ? Math.min(0.5, btnH) : 0.085;
  const w = Number.isFinite(btnW) && btnW > 0 ? Math.min(0.5, btnW) : 0.08;
  const gap = 0.01;
  const aboveGap = region.y;
  const belowGap = 1 - (region.y + region.h);
  const above = aboveGap >= belowGap;
  // Top kiểu V47 (phía trống hơn, kẹp trong stage) — dùng cho nhánh
  // khe ngang khi khe dọc không vừa cho nút.
  const stripTop = above
    ? Math.max(0, Math.min(1 - h, region.y - gap - h))
    : Math.max(0, Math.min(1 - h, region.y + region.h + gap));
  // 1. Khe dọc đủ cho NÚT — phía trống hơn trước (V48, sửa nợ V47).
  // Kẹp top trong stage (vừa khít thì FP có thể cho top = −1e-17).
  if (above && aboveGap >= h + gap) return { side: 'above', top: Math.max(0, region.y - gap - h), left: 0 };
  if (!above && belowGap >= h + gap) return { side: 'below', top: Math.min(1 - h, region.y + region.h + gap), left: 0 };
  if (aboveGap >= h + gap) return { side: 'above', top: Math.max(0, region.y - gap - h), left: 0 };
  if (belowGap >= h + gap) return { side: 'below', top: Math.min(1 - h, region.y + region.h + gap), left: 0 };
  // 2. Khe ngang đủ cho nút (V47 giữ nguyên).
  if (region.x >= w) return { side: above ? 'above' : 'below', top: stripTop, left: 0 };
  if (1 - (region.x + region.w) >= w) return { side: above ? 'above' : 'below', top: stripTop, left: 1 - w };
  // 3. Không còn khe nào — quét mép stage tránh điểm chạm (V48).
  return mosaicCollapsedBarFallback(region, h, w, above);
}

/**
 * VÒNG 48 (F5): dự phòng khi vùng phủ kín gần hết stage — không còn
 * khe dọc/ngang nào đủ cho nút `⋯`. Quét vị trí dọc 4 mép stage
 * (bước 0,02 — nút luôn nằm trong stage, dễ thấy ở mép), chấm điểm
 * từng vị trí theo thứ tự từ điển, chọn điểm thấp nhất:
 * 0. VÒNG 49 (F5): hình nút có GIAO với HÌNH THẬT của vùng không —
 *    không giao thắng (phép thử chính xác mosaicButtonIntersects-
 *    Region, không phải giao bbox: đa giác lõm/ellipse/tam giác
 *    nhỏ hơn bbox nên vị trí trong bbox vẫn có thể không chạm
 *    vùng; vị trí không giao thì tự động 0 điểm chạm + tâm ngoài
 *    vùng nên không phá 2 tiêu chí dưới);
 * 1. số ĐIỂM CHẠM của vùng nằm trong hình nút — ít nhất thắng (đỉnh
 *    đa giác, hoặc 4 góc bbox khi vùng không có points; điểm trên
 *    biên nút vẫn tính là bị che, cho an toàn);
 * 2. tâm nút có nằm TRONG vùng không — ngoài thắng (nút đè lên pixel
 *    ngoài vùng thì vô hại, không che điểm chạm trong vùng);
 * 3. diện tích giao với bbox vùng — nhỏ nhất thắng;
 * 4. mép trên/dưới phía trống hơn trước, rồi mép trái/phải;
 * 5. vị trí nhỏ nhất (trái-trên trước) cho kết quả ổn định.
 * Hàm thuần, xác định — harness quét lại độc lập bằng cùng lưới
 * ứng viên để kiểm chứng điểm tối thiểu.
 */
function mosaicCollapsedBarFallback(
  region: { x: number; y: number; w: number; h: number; points?: Point[]; shape?: MosaicShape },
  h: number,
  w: number,
  above: boolean,
): { side: 'above' | 'below'; top: number; left: number } {
  const touch: Point[] =
    region.points && region.points.length >= 3 ? region.points : bboxCorners(region);
  const probe: MosaicRegion = {
    id: '',
    x: region.x,
    y: region.y,
    w: region.w,
    h: region.h,
    shape: region.shape ?? 'rect',
    block: 16,
    points: region.points,
  };
  const step = 0.02;
  type Cand = { top: number; left: number; edge: number };
  const cands: Cand[] = [];
  const nX = Math.round((1 - w) / step);
  for (let i = 0; i <= nX; i++) {
    const left = Math.min(1 - w, i * step);
    cands.push({ top: 0, left, edge: above ? 0 : 1 });
    cands.push({ top: 1 - h, left, edge: above ? 1 : 0 });
  }
  const nY = Math.round((1 - h) / step);
  for (let i = 0; i <= nY; i++) {
    const top = Math.min(1 - h, i * step);
    cands.push({ top, left: 0, edge: 2 });
    cands.push({ top, left: 1 - w, edge: 3 });
  }
  let best: Cand | null = null;
  let bestScore: number[] | null = null;
  for (const c of cands) {
    // VÒNG 49 (F5): tiêu chí 0 — hình nút có giao HÌNH THẬT của
    // vùng không (không giao thắng trước mọi tiêu chí dưới, kể cả
    // khi vị trí giao có giao bbox nhỏ hơn).
    const intersects = mosaicButtonIntersectsRegion(region, c.top, c.left, h, w) ? 1 : 0;
    let inside = 0;
    for (const p of touch) {
      if (p.x >= c.left && p.x <= c.left + w && p.y >= c.top && p.y <= c.top + h) inside++;
    }
    const centerInside = regionContainsPoint(probe, { x: c.left + w / 2, y: c.top + h / 2 }) ? 1 : 0;
    const ox = Math.max(0, Math.min(c.left + w, region.x + region.w) - Math.max(c.left, region.x));
    const oy = Math.max(0, Math.min(c.top + h, region.y + region.h) - Math.max(c.top, region.y));
    // Lượng tử hoá diện tích giao về 1e-9: tích float có nhiễu ~1e-17,
    // không lượng tử hoá thì nhiễu sẽ lấn át tiêu chí “trái/trên nhỏ
    // nhất” khi 2 vị trí hoà điểm thật sự (vị trí chọn nhảy lung tung
    // theo FP thay vì ổn định ở mép trái-trên).
    const overlap = Math.round(ox * oy * 1e9) / 1e9;
    const score = [intersects, inside, centerInside, overlap, c.edge, c.left, c.top];
    // So sánh từ điển: phần tử đầu tiên khác nhau quyết định.
    let less = bestScore === null;
    if (bestScore !== null) {
      for (let i = 0; i < score.length; i++) {
        if (score[i] !== bestScore[i]) {
          less = score[i]! < bestScore[i]!;
          break;
        }
      }
    }
    if (less) {
      bestScore = score;
      best = c;
    }
  }
  const b = best ?? { top: 0, left: 0 };
  return { side: b.top < 0.5 ? 'above' : 'below', top: b.top, left: b.left };
}

/** Bậc thu nhỏ nút `⋯` theo px danh nghĩa (tỉ lệ so với 28px): thử
 * từ lớn xuống nhỏ, dừng ở cỡ đầu tiên đặt được mà không giao vùng.
 * Không xuống 12px — quá nhỏ để bấm trên điện thoại. Khi cỡ danh
 * nghĩa bị kẹp (stage quá nhỏ, 28px > 0,5 stage) thì tỉ lệ vẫn giữ
 * nút vuông theo px (btnH/btnW cùng nhân 1 tỉ lệ). */
export const MOSAIC_COLLAPSED_BTN_SHRINK_PX = [28, 24, 20, 16] as const;

/**
 * VÒNG 49 (F5): vị trí nút `⋯` thu gọn KÈM cỡ nút — trả thêm btnH/
 * btnW thật đã dùng (theo % stage) và cờ `shrunk`. Thứ tự thử:
 * - Cỡ đầy đủ (28px danh nghĩa): đặt bằng mosaicCollapsedBarPlacement;
 *   nếu nút KHÔNG giao hình thật của vùng → dùng luôn, shrunk=false.
 * - Chưa đạt thì thu nhỏ theo bậc 24→20→16px (cùng nhân tỉ lệ px/28
 *   vào btnH/btnW), chạy lại toàn bộ placement (khe dọc/ngang +
 *   fallback không-giao) ở mỗi bậc; lấy bậc đầu tiên đạt không giao.
 * - Không bậc nào đạt (khe mọi phía < 16px) → giữ nút đầy đủ ở vị
 *   trí fallback cũ (dễ bấm nhất, giới hạn V48 giữ nguyên).
 * Editor render nút đúng bằng btnH/btnW trả về (btnH × cao stage,
 * btnW × rộng stage, làm tròn px) nên cỡ render = cỡ tính toán —
 * chỉ gọi hàm này khi đã đo được cỡ stage; chưa đo được thì dùng
 * mosaicCollapsedBarPlacement thường + nút 28px cố định (V48).
 */
export function mosaicCollapsedBarPlacementSized(
  region: { x: number; y: number; w: number; h: number; points?: Point[]; shape?: MosaicShape },
  btnH: number,
  btnW = 0.08,
): { side: 'above' | 'below'; top: number; left: number; btnH: number; btnW: number; shrunk: boolean } {
  const h0 = Number.isFinite(btnH) && btnH > 0 ? Math.min(0.5, btnH) : 0.085;
  const w0 = Number.isFinite(btnW) && btnW > 0 ? Math.min(0.5, btnW) : 0.08;
  for (const px of MOSAIC_COLLAPSED_BTN_SHRINK_PX) {
    const f = px / 28;
    const h = h0 * f;
    const w = w0 * f;
    const p = mosaicCollapsedBarPlacement(region, h, w);
    if (!mosaicButtonIntersectsRegion(region, p.top, p.left, h, w)) {
      return { ...p, btnH: h, btnW: w, shrunk: f !== 1 };
    }
  }
  const p = mosaicCollapsedBarPlacement(region, h0, w0);
  return { ...p, btnH: h0, btnW: w0, shrunk: false };
}

/**
 * VÒNG 50 (F5): lề letterbox quanh stage, theo pixel LAYOUT (chưa nhân
 * zoom) — khoảng trống giữa mép stage và mép container chứa nó (Editor
 * đo bằng getBoundingClientRect rồi chia cho zoom, vì nút nằm trong
 * stage div có transform scale nên cỡ hiển thị = px layout × zoom).
 * top/bottom đo theo chiều dọc, left/right theo chiều ngang.
 */
export type MosaicStageMargins = { top: number; right: number; bottom: number; left: number };

/** Khe tối thiểu (px layout) giữa nút ngoài stage và mép stage. */
export const MOSAIC_OUTSIDE_GAP_PX = 4;

/**
 * VÒNG 50 (F5): vị trí nút `⋯` đặt NGOÀI stage — đường thoát cuối cho
 * 690 case V49 (vùng phủ kín tới mức khe mọi phía < 16px, không vị
 * trí/cỡ nút nào ≥16px đặt trong stage mà tránh được giao vùng).
 * Đo thật trước vòng này:
 * - Nút 12px cứu thêm 316/690 case (45,8%) nhưng 12px < 24px (cỡ chạm
 *   tối thiểu WCAG 2.5.8, chưa kể Apple HIG 44pt) nên KHÔNG thu nhỏ
 *   dưới 16px — thay vào đó đặt nút ra ngoài stage, giữ nguyên 28px.
 * - Lề letterbox thật quanh stage (probe browser V50, viewport
 *   1280×900 và 414×896 iPhone 11, sau khi tạo vùng): phía lớn nhất
 *   luôn ≥ 54px (nhỏ nhất là ảnh dọc 240×320 ở 414×896: trên/dưới
 *   54,2px, trái/phải 87px) nên nút 28px + khe 4px (= 32px) vừa ở
 *   mọi layout đã đo; chỉ khi stage lấp kín container mọi phía (lề
 *   < 32px, vd. zoom to) thì mới không đặt được ngoài stage.
 * Nút đặt sát mép stage (cách 4px), canh giữa theo tâm vùng trên
 * trục còn lại, kẹp trong [0, 1 − btn] để không thò ra ngoài theo
 * trục ngang/dọc của stage. Thứ tự phía: lề LỚN NHẤT (px) trước;
 * hoà thì trên > dưới > trái > phải — lề lượng tử hoá về px nguyên
 * khi so sánh để hoà là hoà thật (lề đo bằng getBoundingClientRect
 * có nhiễu float ~1e-13 nên hoà tuyệt đối vẫn lật phía theo nhiễu
 * nếu so thô — đo thật ở browser V50: lề trái/phải cùng 480px mà
 * phía lật trái/phải qua các lần zoom).
 * Trả null khi không phía nào đủ chỗ (lề < btnPx + gapPx) hoặc
 * stage quá nhỏ (nút > 0,5 stage) — Editor giữ fallback V49 cũ.
 * top/left theo % stage, CÓ THỂ ÂM (trên/trái) hoặc > 1 (dưới/
 * phải): nút nằm trong stage div (không overflow-hidden) nên vẫn
 * hiện ở lề container; container ngoài (overflow-hidden) chỉ cắt
 * khi nút vượt mép container — đã chặn bằng điều kiện lề ở trên.
 */
export function mosaicCollapsedBarOutsidePlacement(
  region: { x: number; y: number; w: number; h: number },
  btnPx: number,
  stagePx: { w: number; h: number },
  margins: MosaicStageMargins,
  gapPx = MOSAIC_OUTSIDE_GAP_PX,
): { side: 'above' | 'below' | 'left' | 'right'; top: number; left: number } | null {
  if (!stagePx || stagePx.w <= 0 || stagePx.h <= 0) return null;
  if (!Number.isFinite(btnPx) || btnPx <= 0) return null;
  const g = Number.isFinite(gapPx) && gapPx >= 0 ? gapPx : MOSAIC_OUTSIDE_GAP_PX;
  const btnH = btnPx / stagePx.h;
  const btnW = btnPx / stagePx.w;
  // Stage quá nhỏ thì nút chiếm hơn nửa stage — không đặt ngoài.
  if (btnH > 0.5 || btnW > 0.5) return null;
  const gapH = g / stagePx.h;
  const gapW = g / stagePx.w;
  const m: MosaicStageMargins = {
    top: Number.isFinite(margins?.top) ? Math.max(0, margins.top) : 0,
    right: Number.isFinite(margins?.right) ? Math.max(0, margins.right) : 0,
    bottom: Number.isFinite(margins?.bottom) ? Math.max(0, margins.bottom) : 0,
    left: Number.isFinite(margins?.left) ? Math.max(0, margins.left) : 0,
  };
  const need = btnPx + g;
  const fits = { above: m.top >= need, below: m.bottom >= need, left: m.left >= need, right: m.right >= need };
  const order = ['above', 'below', 'left', 'right'] as const;
  const candidates = order.filter((s) => fits[s]);
  if (candidates.length === 0) return null;
  // Phía lề lớn nhất trước; hoà thì giữ thứ tự trên > dưới > trái >
  // phải. Lề đo bằng getBoundingClientRect nên có nhiễu float ~1e-13
  // (lề trái/phải "bằng nhau" trên màn hình vẫn có thể lệch 1 ulp) —
  // lượng tử hoá lề về px nguyên TRƯỚC khi so sánh để hoà là hoà thật
  // và phía chọn ổn định qua các lần render (không lật trái/phải theo
  // nhiễu đo); chỉ điều kiện VỪA (fits) mới dùng lề thô. Chênh < 1px
  // không đổi được phía nào nhìn tốt hơn nên hoà về thứ tự là đúng.
  const marginOf = (s: (typeof order)[number]): number =>
    s === 'above' ? m.top : s === 'below' ? m.bottom : s === 'left' ? m.left : m.right;
  const q = (v: number): number => Math.round(v);
  candidates.sort((a, b) => q(marginOf(b)) - q(marginOf(a)) || order.indexOf(a) - order.indexOf(b));
  const side = candidates[0]!;
  const cx = region.x + region.w / 2;
  const cy = region.y + region.h / 2;
  if (side === 'above') return { side, top: -(btnH + gapH), left: Math.max(0, Math.min(1 - btnW, cx - btnW / 2)) };
  if (side === 'below') return { side, top: 1 + gapH, left: Math.max(0, Math.min(1 - btnW, cx - btnW / 2)) };
  if (side === 'left') return { side, top: Math.max(0, Math.min(1 - btnH, cy - btnH / 2)), left: -(btnW + gapW) };
  return { side, top: Math.max(0, Math.min(1 - btnH, cy - btnH / 2)), left: 1 + gapW };
}

/**
 * VÒNG 51 (F5): vị trí nút `⋯` BÁM MÉP stage — đường thoát mới cho nợ
 * V50 (vùng phủ kín tới mức khe mọi phía < 16px VÀ lề letterbox mọi
 * phía < 20px, vd. đang zoom to: nút ngoài stage kiểu V50 cũng không
 * vừa vì lề < 16+4). Thay vì chỉ 2 cực đã thử — hoàn toàn TRONG stage
 * (V49: nút bị kẹt vì phần trong ảnh chạm vùng) hoặc hoàn toàn NGOÀI
 * stage (V50: nút cần lề ≥ cỡ nút + 4px) — nút đặt VẮT QUA mép stage:
 * thò ra ngoài đúng bằng lề cho phép (mép ngoài của nút chạm đúng mép
 * container), phần còn lại nằm trong stage nhưng MỎNG NHẤT có thể:
 * sâu vào trong `d = max(0, cỡ nút − lề phía đó)` px. Nút không giao
 * vùng khi `d ≤ khe phía đó` (rect: chạm biên không tính giao; free-
 * rect: đỉnh trên biên vẫn tính giao nên cần `d < khe`, phép thử
 * mosaicButtonIntersectsRegion quyết định — không dùng bất đẳng thức
 * xấp xỉ). Điều kiện cứu: `cỡ nút ≤ lề + khe` — vd. lề 4px + khe 12px
 * cứu được nút 16px, trong khi V50 cần lề ≥ 20px. Đây là tổng quát
 * hoá của cả 2 cực: lề ≥ cỡ nút thì d = 0 (nút ngoài stage, khe 0 —
 * như mosaicCollapsedBarOutsidePlacement với gap 0); lề = 0 thì d =
 * cỡ nút (nút hoàn toàn trong stage — đã thử ở V49, không cứu thêm).
 * Vị trí dọc mép: giữa (canh tâm vùng, như V50) trước, rồi 2 góc mép,
 * rồi quét dọc mép (bước 0,02) — góc mép có thể thoát nhờ khe của
 * phía kề (nút ở góc chỉ giao vùng khi cả 2 trục đều chạm vùng), quét
 * dọc mép bắt khe lõm của đa giác không chữ nhật. Thứ tự phía: lề LỚN
 * NHẤT trước, hoà thì trên > dưới > trái > phải (lề lượng tử hoá về
 * px nguyên khi so sánh, như V50). Trả null khi không vị trí nào vừa
 * (lề + khe đều quá nhỏ) hoặc stage quá nhỏ. top/left theo % stage,
 * CÓ THỂ ÂM hoặc > 1 (nút nằm trong stage div, không overflow-hidden).
 */
export function mosaicCollapsedBarEdgeHugPlacement(
  region: { x: number; y: number; w: number; h: number; points?: Point[]; shape?: MosaicShape },
  btnPx: number,
  stagePx: { w: number; h: number },
  margins: MosaicStageMargins,
): { side: 'above' | 'below' | 'left' | 'right'; top: number; left: number } | null {
  if (!stagePx || stagePx.w <= 0 || stagePx.h <= 0) return null;
  if (!Number.isFinite(btnPx) || btnPx <= 0) return null;
  const btnH = btnPx / stagePx.h;
  const btnW = btnPx / stagePx.w;
  // Stage quá nhỏ thì nút chiếm hơn nửa stage — không bám mép.
  if (btnH > 0.5 || btnW > 0.5) return null;
  const m: MosaicStageMargins = {
    top: Number.isFinite(margins?.top) ? Math.max(0, margins.top) : 0,
    right: Number.isFinite(margins?.right) ? Math.max(0, margins.right) : 0,
    bottom: Number.isFinite(margins?.bottom) ? Math.max(0, margins.bottom) : 0,
    left: Number.isFinite(margins?.left) ? Math.max(0, margins.left) : 0,
  };
  const order = ['above', 'below', 'left', 'right'] as const;
  const marginOf = (s: (typeof order)[number]): number =>
    s === 'above' ? m.top : s === 'below' ? m.bottom : s === 'left' ? m.left : m.right;
  const q = (v: number): number => Math.round(v);
  const sides = [...order].sort((a, b) => q(marginOf(b)) - q(marginOf(a)) || order.indexOf(a) - order.indexOf(b));
  const cx = region.x + region.w / 2;
  const cy = region.y + region.h / 2;
  // Độ thò ra ngoài tối đa trên 1 phía (px): nút chạm đúng mép
  // container để phần trong stage mỏng nhất (d = cỡ nút − độ thò).
  const out = (side: (typeof order)[number]): number => Math.min(btnPx, marginOf(side));
  const fits = (topPx: number, leftPx: number): boolean =>
    leftPx >= -m.left - 1e-9 &&
    topPx >= -m.top - 1e-9 &&
    leftPx + btnPx <= stagePx.w + m.right + 1e-9 &&
    topPx + btnPx <= stagePx.h + m.bottom + 1e-9;
  const clear = (topPx: number, leftPx: number): boolean =>
    fits(topPx, leftPx) &&
    !mosaicButtonIntersectsRegion(region, topPx / stagePx.h, leftPx / stagePx.w, btnH, btnW);
  for (const side of sides) {
    if (side === 'above' || side === 'below') {
      const topPx = side === 'above' ? -out('above') : stagePx.h - btnPx + out('below');
      const lo = -out('left');
      const hi = stagePx.w + out('right') - btnPx;
      if (hi < lo - 1e-9) continue;
      const center = Math.max(lo, Math.min(hi, cx * stagePx.w - btnPx / 2));
      const cands = [center, lo, hi];
      const step = 0.02 * stagePx.w;
      for (let p = lo + step; p < hi - 1e-9; p += step) cands.push(p);
      for (const leftPx of cands) {
        if (clear(topPx, leftPx)) return { side, top: topPx / stagePx.h, left: leftPx / stagePx.w };
      }
    } else {
      const leftPx = side === 'left' ? -out('left') : stagePx.w - btnPx + out('right');
      const lo = -out('above');
      const hi = stagePx.h + out('below') - btnPx;
      if (hi < lo - 1e-9) continue;
      const center = Math.max(lo, Math.min(hi, cy * stagePx.h - btnPx / 2));
      const cands = [center, lo, hi];
      const step = 0.02 * stagePx.h;
      for (let p = lo + step; p < hi - 1e-9; p += step) cands.push(p);
      for (const topPx of cands) {
        if (clear(topPx, leftPx)) return { side, top: topPx / stagePx.h, left: leftPx / stagePx.w };
      }
    }
  }
  return null;
}

/**
 * VÒNG 50 (F5): vị trí nút `⋯` thu gọn KÈM cỡ nút + đường thoát ngoài
 * stage — bọc mosaicCollapsedBarPlacementSized, chỉ thêm 1 bước cuối:
 * 1. Trong stage đã có chỗ không giao (28px hoặc thu nhỏ tới 16px)
 *    → giữ nguyên như V49 (outside=false) — không đổi hành vi đúng.
 * 2. Chưa có (690 case V49) mà lề quanh stage đủ chỗ → đặt nút NGOÀI
 *    stage (mosaicCollapsedBarOutsidePlacement), thử cỡ 28→24→20→
 *    16px, lấy cỡ đầu tiên vừa lề; ngoài stage thì nút không thể
 *    giao vùng (vùng nằm trong stage) nên không cần kiểm tra giao.
 * 3. Lề cũng không đủ (stage lấp kín container mọi phía) → giữ nút
 *    28px ở fallback V49 cũ (outside=false) — giới hạn vật lý còn lại.
 * VÒNG 51 (F5): thêm bước 2,5 — TRƯỚC khi rơi về fallback V49: nút
 * BÁM MÉP stage (mosaicCollapsedBarEdgeHugPlacement) + nút ngoài stage
 * khe 0 (mosaicCollapsedBarOutsidePlacement với gap 0), thử xen kẽ
 * theo cỡ 28→24→20→16px (mỗi cỡ: ngoài-khe-0 trước — nút hoàn toàn
 * ngoài ảnh, sạch hơn — rồi bám mép; cỡ lớn thắng trước). Khe 0 cứu
 * lề [16,20) cho nút 16px; bám mép cứu khi `cỡ nút ≤ lề + khe phía
 * đó` (vd. lề 4px + khe 12px → nút 16px). Chỉ khi cả 2 cũng bó tay
 * (lề + khe đều quá nhỏ, vd. zoom rất to tới mức lề ≈ 0 và khe ≈ 0)
 * thì mới giữ fallback V49. Trả thêm `edgeHug` (nút đang vắt qua mép
 * stage — 1 phần trong, 1 phần ngoài) để Editor gắn data-btn-edge-hug
 * cho browser đo; `outside` giữ nghĩa V50 (nút hoàn toàn ngoài stage).
 * margins null (chưa đo được lề) → bỏ qua bước 2 như V49.
 * Trả thêm `outside` (nút đang ở ngoài stage) để Editor gắn
 * data-btn-outside cho browser đo.
 */
export function mosaicCollapsedBarPlacementWithOutside(
  region: { x: number; y: number; w: number; h: number; points?: Point[]; shape?: MosaicShape },
  btnH: number,
  btnW = 0.08,
  stagePx: { w: number; h: number } | null = null,
  margins: MosaicStageMargins | null = null,
): { side: 'above' | 'below' | 'left' | 'right'; top: number; left: number; btnH: number; btnW: number; shrunk: boolean; outside: boolean; edgeHug: boolean } {
  const sized = mosaicCollapsedBarPlacementSized(region, btnH, btnW);
  if (!mosaicButtonIntersectsRegion(region, sized.top, sized.left, sized.btnH, sized.btnW)) {
    return { ...sized, outside: false, edgeHug: false };
  }
  if (stagePx && margins) {
    for (const px of MOSAIC_COLLAPSED_BTN_SHRINK_PX) {
      const out = mosaicCollapsedBarOutsidePlacement(region, px, stagePx, margins);
      if (out) {
        return { ...out, btnH: Math.min(0.5, px / stagePx.h), btnW: Math.min(0.5, px / stagePx.w), shrunk: px !== 28, outside: true, edgeHug: false };
      }
    }
    // VÒNG 51 (F5): bước 2,5 — lề < 20px nên V50 bó tay: thử nút
    // ngoài stage khe 0 rồi nút bám mép, xen kẽ theo cỡ lớn → nhỏ.
    // LƯU Ý: nút ngoài-khe-0 KHÔNG được miễn kiểm tra giao như nút
    // ngoài-khe-4 của V50 — khe 0 nghĩa là cạnh nút chạm đúng mép
    // stage, mà vùng có đỉnh/cạnh đúng trên biên stage (bbox y=0/x=0)
    // thì phép thử V49 vẫn tính giao (đỉnh trên biên nút + cạnh trùng
    // cạnh đều tính — xem segmentsIntersect/mosaicButtonIntersects-
    // Region); đo thử lần đầu: 484/949 ca "ngoài-khe-0" hoá ra vẫn
    // giao vùng ở free-rect biên — nên chỉ nhận khi phép thử thật
    // nói không giao, không thì rơi xuống bám mép / cỡ nhỏ hơn.
    for (const px of MOSAIC_COLLAPSED_BTN_SHRINK_PX) {
      const out0 = mosaicCollapsedBarOutsidePlacement(region, px, stagePx, margins, 0);
      if (out0) {
        const h0 = Math.min(0.5, px / stagePx.h);
        const w0 = Math.min(0.5, px / stagePx.w);
        if (!mosaicButtonIntersectsRegion(region, out0.top, out0.left, h0, w0)) {
          return { ...out0, btnH: h0, btnW: w0, shrunk: px !== 28, outside: true, edgeHug: false };
        }
      }
      const hug = mosaicCollapsedBarEdgeHugPlacement(region, px, stagePx, margins);
      if (hug) {
        return { ...hug, btnH: Math.min(0.5, px / stagePx.h), btnW: Math.min(0.5, px / stagePx.w), shrunk: px !== 28, outside: false, edgeHug: true };
      }
    }
  }
  return { ...sized, outside: false, edgeHug: false };
}

/**
 * VÒNG 53 (F5): QUYẾT ĐỊNH X81 — bước 4: nút `⋯` che một phần vùng
 * CÓ KIỂM SOÁT. Đo thật trên lưới nợ V51 (690 vùng × 5 mẫu lề × 10
 * mức = 31.740 combo; 11.987 combo còn lại sau bước 3):
 * - Hướng (a) nút nhỏ hơn 16px BỊ LOẠI: bậc 12px chỉ cứu thêm
 *   7.942/11.987 combo (66,3%), 8px cũng chỉ lên 11.168/11.987
 *   (93,2%), còn 819 combo (6,8%) không cứu được cả ở 8px — và
 *   12px VI PHẠM WCAG 2.5.8 (tối thiểu 24×24 CSS px): ngoại lệ
 *   Spacing đạt 0/7.942 (vòng tròn Ø24px quanh tâm nút luôn cắt
 *   vùng), Equivalent không có (chỉ nút `⋯` mới mở được thanh),
 *   Inline / User Agent / Essential đều không áp dụng được.
 * - Hướng (b) ĐƯỢC CHỌN: cho nút che một phần vùng nhưng có kiểm
 *   soát — không che điểm chạm nào của vùng, nút ≥ 16px, vừa trong
 *   container, diện tích che ≤ 256px² (= 1 nút 16×16, ≤ 0,333%
 *   diện tích vùng trong lưới đo). Với trần này, quy tắc cỡ lớn
 *   nhất trước (28→24→20→16) cứu 11.987/11.987 combo (100%):
 *   16px: 404, 20px: 6.030, 24px: 5.553, 28px: 0 combo; chồng lấn
 *   ở cỡ đã chọn p50 192px² / p90 240px² / max 256px². So với
 *   fallback V49 hiện tại (nút 28px, chồng lấn trung vị 448px²,
 *   max 784px²): hướng (b) GIẢM chồng lấn ở 11.987/11.987 combo,
 *   không combo nào tăng. Trần 256px² là trần nhỏ nhất cứu 100%
 *   (trần 200px² chỉ cứu 11.935 = 99,6%); nó cũng là trần hiển
 *   nhiên đúng vì chồng lấn của nút 16px không bao giờ vượt quá
 *   chính diện tích nút — nên chỉ cần tồn tại 1 vị trí 16px vừa
 *   container mà không che điểm chạm là cứu được (đo được:
 *   11.987/11.987 combo đều có vị trí như vậy).
 * Hàm này CHỈ chạy khi bước 1–3 đã bó tay (Editor gọi sau
 * mosaicCollapsedBarPlacementWithOutside và chỉ khi nút trả về vẫn
 * giao vùng) nên không đổi hành vi đúng nào của V47–V52;
 * mosaicCollapsedBarPlacementWithOutside giữ nguyên để repoint
 * V51 còn đúng baseline (còn lại 11.987 — đó là số TRƯỚC bước 4).
 * Trả null khi không có vị trí nào vừa container mà không che điểm
 * chạm (ngoài lưới đo chưa gặp; khi đó Editor giữ fallback V49).
 * top/left theo % stage, CÓ THỂ ÂM hoặc > 1 (nút vắt qua mép stage
 * trong lề, như V50/V51); side = mép gần tâm nút nhất (chỉ để gắn
 * data-attr cho browser đo).
 */
export const MOSAIC_OVERLAP_MAX_PX2 = 256;

function mosaicOverlapPolygonAreaPx(pts: Point[]): number {
  let s = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j]!.x + pts[i]!.x) * (pts[j]!.y - pts[i]!.y);
  return Math.abs(s / 2);
}

function mosaicClipPolyByRectPx(poly: Point[], x0: number, y0: number, x1: number, y1: number): Point[] {
  const clip = (pts: Point[], inside: (p: Point) => boolean, cross: (a: Point, b: Point) => Point): Point[] => {
    if (pts.length === 0) return [];
    const out: Point[] = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[j]!;
      const b = pts[i]!;
      const ia = inside(a);
      const ib = inside(b);
      if (ib) {
        if (!ia) out.push(cross(a, b));
        out.push(b);
      } else if (ia) {
        out.push(cross(a, b));
      }
    }
    return out;
  };
  let p = poly;
  p = clip(p, (q) => q.x >= x0, (a, b) => ({ x: x0, y: a.y + ((b.y - a.y) * (x0 - a.x)) / (b.x - a.x) }));
  p = clip(p, (q) => q.x <= x1, (a, b) => ({ x: x1, y: a.y + ((b.y - a.y) * (x1 - a.x)) / (b.x - a.x) }));
  p = clip(p, (q) => q.y >= y0, (a, b) => ({ x: a.x + ((b.x - a.x) * (y0 - a.y)) / (b.y - a.y), y: y0 }));
  p = clip(p, (q) => q.y <= y1, (a, b) => ({ x: a.x + ((b.x - a.x) * (y1 - a.y)) / (b.y - a.y), y: y1 }));
  return p;
}

function mosaicEllipsePolyPx(
  region: { x: number; y: number; w: number; h: number },
  sw: number,
  sh: number,
): Point[] {
  const cx = (region.x + region.w / 2) * sw;
  const cy = (region.y + region.h / 2) * sh;
  const ex = (region.w / 2) * sw;
  const ey = (region.h / 2) * sh;
  const pts: Point[] = [];
  for (let i = 0; i < 96; i++) {
    const t = (2 * Math.PI * i) / 96;
    pts.push({ x: cx + ex * Math.cos(t), y: cy + ey * Math.sin(t) });
  }
  return pts;
}

// Diện tích chồng lấn (px² layout) giữa nút vuông btnPx×btnPx tại
// (topPx, leftPx) và HÌNH THẬT của vùng. rect: chính xác; đa giác:
// cắt chính xác (Sutherland–Hodgman); ellipse: xấp xỉ bằng 96-giác
// (sai số diện tích < 0,05% — vùng ellipse không có trong lưới nợ
// V51 nên xấp xỉ này không ảnh hưởng số đo X81).
function mosaicOverlapAreaPx(
  region: { x: number; y: number; w: number; h: number; points?: Point[]; shape?: MosaicShape },
  topPx: number,
  leftPx: number,
  btnPx: number,
  sw: number,
  sh: number,
  cachedPoly?: Point[],
): number {
  const x0 = leftPx;
  const y0 = topPx;
  const x1 = leftPx + btnPx;
  const y1 = topPx + btnPx;
  if (region.shape === 'rect' || !region.shape) {
    const ox = Math.max(0, Math.min(x1, (region.x + region.w) * sw) - Math.max(x0, region.x * sw));
    const oy = Math.max(0, Math.min(y1, (region.y + region.h) * sh) - Math.max(y0, region.y * sh));
    return ox * oy;
  }
  let poly: Point[];
  if (region.shape === 'ellipse') {
    poly = cachedPoly ?? mosaicEllipsePolyPx(region, sw, sh);
  } else {
    poly = (region.points ?? []).map((p) => ({ x: p.x * sw, y: p.y * sh }));
  }
  if (poly.length < 3) return 0;
  return mosaicOverlapPolygonAreaPx(mosaicClipPolyByRectPx(poly, x0, y0, x1, y1));
}

type MosaicOverlapPlacement = {
  side: 'above' | 'below' | 'left' | 'right';
  top: number;
  left: number;
  btnH: number;
  btnW: number;
  shrunk: boolean;
  overlapPx2: number;
  /** Diện tích sau kẹp, vẫn theo px² layout (chưa nhân zoom). */
  displayedOverlapPx2?: number;
  /** 'a': bỏ xét điểm chạm sau kẹp; 'legacy': giữ placement V53. */
  windowFallback?: 'a' | 'legacy';
};

/**
 * VÒNG 54 (F5): A+ dùng cùng tập ứng viên bước 4 nhưng xét cả vị trí
 * sau kẹp V52. Ưu tiên cỡ lớn, rồi min-post, min-pre và thứ tự liệt kê.
 * Dữ liệu top/left và overlapPx2 vẫn là trước kẹp, kể cả khi chọn theo
 * cửa sổ. Không có cửa sổ → giữ nguyên kết quả V53, không thêm field.
 */
export function mosaicCollapsedBarOverlapPlacement(
  region: { x: number; y: number; w: number; h: number; points?: Point[]; shape?: MosaicShape },
  stagePx: { w: number; h: number },
  margins: MosaicStageMargins,
  visible?: MosaicVisibleStage | null,
): MosaicOverlapPlacement | null {
  if (!stagePx || stagePx.w <= 0 || stagePx.h <= 0) return null;
  const sw = stagePx.w;
  const sh = stagePx.h;
  const m: MosaicStageMargins = {
    top: Number.isFinite(margins?.top) ? Math.max(0, margins.top) : 0,
    right: Number.isFinite(margins?.right) ? Math.max(0, margins.right) : 0,
    bottom: Number.isFinite(margins?.bottom) ? Math.max(0, margins.bottom) : 0,
    left: Number.isFinite(margins?.left) ? Math.max(0, margins.left) : 0,
  };
  const touch = region.points && region.points.length >= 3 ? region.points : bboxCorners(region);
  const touchPx = touch.map((p) => ({ x: p.x * sw, y: p.y * sh }));
  const cachedPoly = region.shape === 'ellipse' ? mosaicEllipsePolyPx(region, sw, sh) : undefined;
  const cx = region.x + region.w / 2;
  const cy = region.y + region.h / 2;
  // Ứng viên vị trí (px, gốc stage; có thể âm = ngoài stage trong lề):
  // quét 4 mép trong stage (lưới V49, bước 0,02) + vắt qua mép stage
  // (liệt kê như V51) + ngoài stage khe 0/khe 4 + sát điểm chạm (mép
  // nút vừa qua khỏi 1 đỉnh của vùng 0,01px — vị trí tối ưu khi đặt ở
  // góc bị cấm vì che đỉnh). Đo kiểm chứng lưới 2px trên 150 combo
  // mẫu: tập ứng viên không bỏ sót hố chồng lấn nhỏ hơn (0/150).
  const candidates = (btnPx: number): Array<{ topPx: number; leftPx: number; mech: string }> => {
    const cands: Array<{ topPx: number; leftPx: number; mech: string }> = [];
    const seen = new Set<string>();
    const push = (topPx: number, leftPx: number, mech: string) => {
      const k = `${Math.round(topPx * 1000)},${Math.round(leftPx * 1000)}`;
      if (seen.has(k)) return;
      seen.add(k);
      cands.push({ topPx, leftPx, mech });
    };
    const btnH = btnPx / sh;
    const btnW = btnPx / sw;
    const step = 0.02;
    const nX = Math.round((1 - btnW) / step);
    for (let i = 0; i <= nX; i++) {
      const leftPx = Math.min(1 - btnW, i * step) * sw;
      push(0, leftPx, 'in-stage-top');
      push((1 - btnH) * sh, leftPx, 'in-stage-bottom');
    }
    const nY = Math.round((1 - btnH) / step);
    for (let i = 0; i <= nY; i++) {
      const topPx = Math.min(1 - btnH, i * step) * sh;
      push(topPx, 0, 'in-stage-left');
      push(topPx, (1 - btnW) * sw, 'in-stage-right');
    }
    const marginOf = (s: 'above' | 'below' | 'left' | 'right'): number =>
      s === 'above' ? m.top : s === 'below' ? m.bottom : s === 'left' ? m.left : m.right;
    for (const side of ['above', 'below', 'left', 'right'] as const) {
      const out = Math.min(btnPx, marginOf(side));
      if (side === 'above' || side === 'below') {
        const topPx = side === 'above' ? -out : sh - btnPx + out;
        const lo = -Math.min(btnPx, m.left);
        const hi = sw + Math.min(btnPx, m.right) - btnPx;
        if (hi < lo - 1e-9) continue;
        const center = Math.max(lo, Math.min(hi, cx * sw - btnPx / 2));
        push(topPx, center, `hug-${side}-center`);
        push(topPx, lo, `hug-${side}-lo`);
        push(topPx, hi, `hug-${side}-hi`);
        const st = 0.02 * sw;
        for (let p = lo + st; p < hi - 1e-9; p += st) push(topPx, p, `hug-${side}-scan`);
      } else {
        const leftPx = side === 'left' ? -out : sw - btnPx + out;
        const lo = -Math.min(btnPx, m.top);
        const hi = sh + Math.min(btnPx, m.bottom) - btnPx;
        if (hi < lo - 1e-9) continue;
        const center = Math.max(lo, Math.min(hi, cy * sh - btnPx / 2));
        push(center, leftPx, `hug-${side}-center`);
        push(lo, leftPx, `hug-${side}-lo`);
        push(hi, leftPx, `hug-${side}-hi`);
        const st = 0.02 * sh;
        for (let p = lo + st; p < hi - 1e-9; p += st) push(p, leftPx, `hug-${side}-scan`);
      }
    }
    for (const gap of [0, 4]) {
      for (const side of ['above', 'below', 'left', 'right'] as const) {
        const topPx =
          side === 'above' ? -(btnPx + gap) : side === 'below' ? sh + gap : Math.max(-m.top, Math.min(sh + m.bottom - btnPx, cy * sh - btnPx / 2));
        const leftPx =
          side === 'left' ? -(btnPx + gap) : side === 'right' ? sw + gap : Math.max(-m.left, Math.min(sw + m.right - btnPx, cx * sw - btnPx / 2));
        push(topPx, leftPx, `outside-gap${gap}-${side}`);
      }
    }
    const eps = 0.01;
    const topMin = -m.top;
    const topMax = sh + m.bottom - btnPx;
    const leftMin = -m.left;
    const leftMax = sw + m.right - btnPx;
    const clampT = (v: number) => Math.max(topMin, Math.min(topMax, v));
    const clampL = (v: number) => Math.max(leftMin, Math.min(leftMax, v));
    for (const p of touchPx) {
      for (const t of [topMin, topMax, clampT(cy * sh - btnPx / 2)]) {
        push(t, clampL(p.x + eps), 'near-touch-right');
        push(t, clampL(p.x - btnPx - eps), 'near-touch-left');
      }
      for (const l of [leftMin, leftMax, clampL(cx * sw - btnPx / 2)]) {
        push(clampT(p.y + eps), l, 'near-touch-below');
        push(clampT(p.y - btnPx - eps), l, 'near-touch-above');
      }
    }
    return cands;
  };
  const sideOf = (topPx: number, leftPx: number, btnPx: number, mech: string): 'above' | 'below' | 'left' | 'right' => {
    if (mech.includes('-top') || mech.includes('-above')) return 'above';
    if (mech.includes('-bottom') || mech.includes('-below')) return 'below';
    if (mech.includes('-left')) return 'left';
    if (mech.includes('-right')) return 'right';
    const ccx = leftPx + btnPx / 2;
    const ccy = topPx + btnPx / 2;
    const d = { above: ccy, below: sh - ccy, left: ccx, right: sw - ccx };
    const order = ['above', 'below', 'left', 'right'] as const;
    let bestSide: 'above' | 'below' | 'left' | 'right' = 'above';
    for (const s of order) if (d[s] < d[bestSide]) bestSide = s;
    return bestSide;
  };
  const eps = 1e-9;
  const cap = MOSAIC_OVERLAP_MAX_PX2 + eps;
  // Nếu cửa sổ chứa cả miền vừa container (kể cả dung sai), kẹp là
  // đồng nhất: giữ đúng scorer V53, kể cả tie-break ở sát trần.
  const windowContainsContainer = visible &&
    visible.top <= (-m.top - eps) / sh && visible.left <= (-m.left - eps) / sw &&
    visible.bottom >= (sh + m.bottom + eps) / sh && visible.right >= (sw + m.right + eps) / sw;
  const scoreWindow = windowContainsContainer ? null : visible;
  const coversTouch = (topPx: number, leftPx: number, px: number): boolean => {
    for (const p of touchPx) {
      if (p.x >= leftPx - eps && p.x <= leftPx + px + eps && p.y >= topPx - eps && p.y <= topPx + px + eps) return true;
    }
    return false;
  };
  type Scored = { topPx: number; leftPx: number; mech: string; overlap: number };
  type WindowScored = Scored & { post: number };
  const betterInWindow = (post: number, pre: number, best: WindowScored | null): boolean =>
    !best || post < best.post - eps || (Math.abs(post - best.post) <= eps && pre < best.overlap - eps);
  const placementOf = (c: Scored, px: number): MosaicOverlapPlacement => ({
    side: sideOf(c.topPx, c.leftPx, px, c.mech),
    top: c.topPx / sh,
    left: c.leftPx / sw,
    btnH: Math.min(0.5, px / sh),
    btnW: Math.min(0.5, px / sw),
    shrunk: px !== 28,
    overlapPx2: c.overlap,
  });
  // Một lượt cho mỗi cỡ: giữ sẵn nghiệm A và V53 ở cỡ lớn nhất.
  // Chỉ dùng fallback khi đã thử hết cỡ mà không có nghiệm A+.
  let fallbackA: MosaicOverlapPlacement | null = null;
  let legacy: MosaicOverlapPlacement | null = null;
  for (const px of MOSAIC_COLLAPSED_BTN_SHRINK_PX) {
    const btnH = px / sh;
    const btnW = px / sw;
    if (btnH > 0.5 || btnW > 0.5) continue;
    let best: (Scored & { post: number | undefined }) | null = null;
    let bestSafe: WindowScored | null = null;
    let bestForA: WindowScored | null = null;
    for (const cd of candidates(px)) {
      if (cd.leftPx < -m.left - eps || cd.topPx < -m.top - eps) continue;
      if (cd.leftPx + px > sw + m.right + eps || cd.topPx + px > sh + m.bottom + eps) continue;
      if (coversTouch(cd.topPx, cd.leftPx, px)) continue;
      const ov = mosaicOverlapAreaPx(region, cd.topPx, cd.leftPx, px, sw, sh, cachedPoly);
      let post: number | undefined;
      if (scoreWindow && ov <= cap) {
        const cl = mosaicClampRectToVisibleStage(cd.topPx / sh, cd.leftPx / sw, btnH, btnW, scoreWindow);
        const topPx = cl.top * sh;
        const leftPx = cl.left * sw;
        post = cl.clamped ? mosaicOverlapAreaPx(region, topPx, leftPx, px, sw, sh, cachedPoly) : ov;
        if (post <= cap) {
          const takeA = !fallbackA && betterInWindow(post, ov, bestForA);
          const takeSafe = betterInWindow(post, ov, bestSafe) && (!cl.clamped || !coversTouch(topPx, leftPx, px));
          if (takeA || takeSafe) {
            const scored = { ...cd, overlap: ov, post };
            if (takeA) bestForA = scored;
            if (takeSafe) bestSafe = scored;
          }
        }
      }
      if (!legacy && (!best || ov < best.overlap - eps)) best = { ...cd, overlap: ov, post };
    }
    if (bestSafe) return { ...placementOf(bestSafe, px), displayedOverlapPx2: bestSafe.post };
    if (bestForA) {
      fallbackA = { ...placementOf(bestForA, px), displayedOverlapPx2: bestForA.post, windowFallback: 'a' };
    }
    if (best && best.overlap <= cap) {
      const placement = placementOf(best, px);
      if (!scoreWindow) return visible ? { ...placement, displayedOverlapPx2: best.overlap } : placement;
      legacy = {
        ...placement,
        windowFallback: 'legacy',
        ...(best.post !== undefined && Number.isFinite(best.post) ? { displayedOverlapPx2: best.post } : {}),
      };
    }
  }
  return fallbackA ?? legacy;
}

/**
 * VÒNG 52 (F5): cửa sổ stage NHÌN THẤY ĐƯỢC — phần stage nằm trong
 * container (overflow-hidden) theo toạ độ tương đối của stage (1 =
 * 1 chiều stage). Cửa sổ CÓ THỂ < 0 hoặc > 1 khi stage nhỏ hơn
 * container (zoom 1: stage nằm gọn trong container nên cửa sổ rộng
 * hơn cả stage, vd. dọc ≈ −0,30..1,50 — nút ngoài stage vẫn nằm
 * trong cửa sổ nên không bị kẹp sai). Editor đo bằng rect
 * stage/container rồi chia cho cỡ stage hiển thị; zoom to thì cửa sổ
 * hẹp lại (vd. desktop z=3,68, ảnh 320×240: cửa sổ dọc ≈ 0,256..
 * 0,744, ngang ≈ −0,044..1,044; mobile z=1,60: cửa sổ ngang ≈
 * 0,096..0,904, dọc 0..1). Cửa sổ rỗng/không đo được → null.
 */
export type MosaicVisibleStage = { top: number; left: number; bottom: number; right: number };

/**
 * VÒNG 52 (F5): kẹp 1 hình chữ nhật (top/left/h/w theo % stage — vd.
 * nút `⋯` thu gọn) vào trong cửa sổ stage nhìn thấy được (b).
 * - Nút đã nằm gọn trong cửa sổ → trả đúng top/left cũ, clamped=false
 *   (không đổi 1 ulp nào: hồi quy zoom 1 giữ nguyên vị trí V47–V51).
 * - Nút tràn ra ngoài → dời tới mép cửa sổ gần nhất, sao cho toàn bộ
 *   nút nằm trong cửa sổ (top ∈ [vis.top, vis.bottom − h]).
 * - Cửa sổ hẹp hơn nút (zoom cực to tới mức phần stage nhìn thấy nhỏ
 *   hơn nút) → neo nút ở mép đầu cửa sổ (vis.top/vis.left): nút vẫn
 *   tràn nhưng mép đầu của nó nhìn thấy được, bấm được 1 phần.
 * Kẹp CHỈ đổi vị trí hiển thị, không đổi quyết định placement (nút
 * fallback vẫn giao vùng như V49 khi lề+khe ≤ 16px — kẹp không cứu
 * thêm ca nào khỏi giao, chỉ đưa nút đã chọn về trong tầm bấm được;
 * đo thật H6 desktop: nút y=−160 → y=48, tức mép trên container).
 */
export function mosaicClampRectToVisibleStage(
  top: number,
  left: number,
  h: number,
  w: number,
  visible: MosaicVisibleStage | null,
): { top: number; left: number; clamped: boolean } {
  if (!visible) return { top, left, clamped: false };
  // KHÔNG kẹp cửa sổ về [0,1]: cửa sổ có thể < 0 / > 1 khi stage nhỏ
  // hơn container (xem MosaicVisibleStage) — kẹp về [0,1] sẽ kéo sai
  // nút ngoài stage (top âm) ở zoom 1 về mép stage, phá hồi quy V50.
  const vt = Number.isFinite(visible.top) ? visible.top : -Infinity;
  const vb = Number.isFinite(visible.bottom) ? visible.bottom : Infinity;
  const vl = Number.isFinite(visible.left) ? visible.left : -Infinity;
  const vr = Number.isFinite(visible.right) ? visible.right : Infinity;
  const hh = Number.isFinite(h) && h > 0 ? h : 0;
  const ww = Number.isFinite(w) && w > 0 ? w : 0;
  const clampAxis = (v: number, lo: number, hi: number, size: number): number => {
    if (hi - lo >= size) return Math.max(lo, Math.min(hi - size, v));
    return lo;
  };
  const nt = clampAxis(top, vt, vb, hh);
  const nl = clampAxis(left, vl, vr, ww);
  return { top: nt, left: nl, clamped: nt !== top || nl !== left };
}

/** Hình chữ nhật theo pixel hiển thị (getBoundingClientRect). */
export type MosaicDisplayRect = { x: number; y: number; w: number; h: number };

/**
 * VÒNG 52 (F5): kẹp vị trí HIỂN THỊ của thanh đầy đủ (a) vào trong
 * container — thanh nằm trong stage div bị transform scale(zoom) nên
 * ở zoom to nó tràn khỏi container (đo thật desktop z=3,68: thanh
 * 1129×105px ở y=−178, phần nhìn thấy 0%, nút thu gọn `⋯` ở y=−163
 * nên chuột thật bấm không được; mobile z=1,60: thanh 491px rộng hơn
 * container 414px, nút thu gọn tràn mép phải x=396..440).
 * - Thanh vừa container cả 2 chiều → kẹp cả 2 trục vào trong container.
 * - Thanh RỘNG hơn container (mobile) → căn mép PHẢI thanh vào mép
 *   phải container: nút thu gọn `⋯` nằm ở cuối thanh nên được ưu tiên
 *   nhìn thấy; phần đầu thanh (chữ "Vùng…") tràn trái, chấp nhận được
 *   vì nút thu gọn là lối thoát duy nhất về nút `⋯`.
 * - Thanh CAO hơn container (chưa gặp ở zoom ≤ 5: thanh ~105px hiển
 *   thị ở z=3,68, container cao 431px) → neo mép trên vào mép trên
 *   container.
 * Trả vị trí hiển thị mới + cờ moved (false khi thanh đã gọn trong
 * container — zoom 1 không đổi gì). Chỉ kẹp theo container (vùng clip
 * thật, overflow-hidden), không kẹp theo stage: thanh được phép thò
 * ra ngoài stage như trước.
 */
export function mosaicClampBarDisplayRect(
  bar: MosaicDisplayRect,
  container: MosaicDisplayRect,
): { x: number; y: number; moved: boolean } {
  const clampFit = (v: number, size: number, lo: number, hi: number): number =>
    hi - lo >= size ? Math.max(lo, Math.min(hi - size, v)) : lo;
  const nx = bar.w <= container.w
    ? clampFit(bar.x, bar.w, container.x, container.x + container.w)
    : container.x + container.w - bar.w;
  const ny = bar.h <= container.h
    ? clampFit(bar.y, bar.h, container.y, container.y + container.h)
    : container.y;
  return { x: nx, y: ny, moved: nx !== bar.x || ny !== bar.y };
}

/** VÒNG 47 (F5): đang TẠM DỪNG vẽ đa giác dở mà cử chỉ bắt đầu gần
 * điểm đầu (< 0,03, tự do ≥ 3 điểm) được giải quyết thế nào khi đã
 * biết điểm hiện tại của cử chỉ — phân biệt TAP với KÉO (giới hạn
 * V46: mọi cử chỉ bắt đầu gần điểm đầu đều khép, kể cả kéo-thả dời
 * vùng):
 * - 'close': TAP — di chuyển từ điểm bắt đầu < 0,01 (ngưỡng chạm
 *   MOSAIC_MOVE_TAP_DIST, cùng ngưỡng kéo-thả V45) → khép như V46.
 * - 'move': KÉO — di chuyển ≥ 0,01 VÀ điểm bắt đầu nằm trong 1 vùng
 *   đã có → DỜI vùng đó (không khép); Editor chuyển cử chỉ thành
 *   kéo-thả dời vùng (mosaicMoveDrag) ngay khi phát hiện kéo.
 * - 'ignore': không phải ứng viên khép (xa điểm đầu / < 3 điểm /
 *   không phải tự do), hoặc KÉO mà điểm bắt đầu không nằm trong vùng
 *   nào → không khép, không dời (cử chỉ bỏ qua, điểm đã chạm giữ
 *   nguyên như kéo chỗ trống khi tạm dừng ở V45).
 * Quyết định 'close' chỉ chốt ở lúc THẢ tay (di chuyển cuối < 0,01);
 * giữa chừng cử chỉ vẫn có thể đổi thành 'move' khi kéo đủ xa.
 * Hàm thuần — Editor gọi ở onCanvasMove (phát hiện kéo → chuyển
 * thành dời vùng) và harness đo được; onCanvasUp vẫn dùng
 * resolveMosaicTap cho lần chạm (tap) như cũ.
 */
export type MosaicPausedGestureDecision =
  | { action: 'close' }
  | { action: 'move'; regionId: string }
  | { action: 'ignore' };

export function resolveMosaicPausedGesture(opts: {
  taps: Point[];
  shape: 'triangle' | 'free';
  start: Point;
  current: Point;
  regions: MosaicRegion[];
}): MosaicPausedGestureDecision {
  const { taps, shape, start, current, regions } = opts;
  if (!isMosaicCloseTap(taps, shape, start)) return { action: 'ignore' };
  if (Math.hypot(current.x - start.x, current.y - start.y) < MOSAIC_MOVE_TAP_DIST) {
    return { action: 'close' };
  }
  const hit = hitTestMosaicRegion(regions, start);
  return hit ? { action: 'move', regionId: hit.id } : { action: 'ignore' };
}

/** VÒNG 45 (F7): 1 lần chạm (tam giác/tự do) được giải quyết thế nào.
 * - 'close': khép đa giác (tự do, ≥ 3 điểm, chạm gần điểm đầu).
 * - 'pause-select': đang vẽ dở mà chạm vào vùng đã có → chọn vùng đó
 *   và TẠM DỪNG vẽ (điểm đã chạm được giữ; bấm “Tiếp tục vẽ” để quay
 *   lại, lần chạm sau đó được tính là điểm đa giác dù nằm trong vùng).
 * - 'select': chỉ chọn/bỏ chọn (chưa vẽ dở, hoặc đang tạm dừng).
 * - 'add-point': thêm 1 điểm đa giác (chạm chỗ trống, hoặc lần chạm
 *   đầu sau khi bấm “Tiếp tục vẽ” — resumeOnce bỏ qua hit-test 1 lần).
 * Thứ tự ưu tiên: khép → tạm dừng → tiếp-tục-vẽ 1 lần → chạm-vùng.
 * VÒNG 46 (F5): khép lên ĐẦU (trước cả nhánh tạm dừng) — đang tạm
 * dừng mà chạm gần điểm đầu thì khép luôn, không cần bấm “Tiếp tục
 * vẽ” trước; chạm vào vùng đã có mà XA điểm đầu thì vẫn chỉ chọn
 * vùng + giữ tạm dừng như V45.
 * Hàm thuần — Editor chỉ việc thực thi quyết định, harness đo được.
 */
export type MosaicTapDecision =
  | { action: 'close' }
  | { action: 'pause-select'; regionId: string }
  | { action: 'select'; regionId: string | null }
  | { action: 'add-point' };

export function resolveMosaicTap(opts: {
  taps: Point[];
  shape: 'triangle' | 'free';
  p: Point;
  regions: MosaicRegion[];
  paused: boolean;
  resumeOnce: boolean;
}): MosaicTapDecision {
  const { taps, shape, p, regions, paused, resumeOnce } = opts;
  // VÒNG 46 (F5): khép ƯU TIÊN TRƯỚC cả nhánh tạm dừng — đang tạm
  // dừng mà chạm gần điểm đầu (< 0,03, tự do ≥ 3 điểm) thì khép luôn
  // (không cần bấm “Tiếp tục vẽ” trước), kể cả khi điểm đầu nằm trong
  // vùng đã có. Khép vẫn ưu tiên trước hit-test như cũ.
  if (isMosaicCloseTap(taps, shape, p)) {
    return { action: 'close' };
  }
  // Đang tạm dừng: chạm chỉ chọn/bỏ chọn, không bao giờ thêm điểm
  // (trừ chạm khép ở trên — đã trả về trước nhánh này).
  if (paused) {
    const hit = hitTestMosaicRegion(regions, p);
    return { action: 'select', regionId: hit ? hit.id : null };
  }
  // Vừa bấm “Tiếp tục vẽ”: lần chạm này là điểm đa giác, kể cả khi
  // nó nằm trong vùng đã có (đây là đường duy nhất để đặt điểm đầu
  // của đa giác mới vào trong vùng đã có).
  if (resumeOnce) return { action: 'add-point' };
  const hit = hitTestMosaicRegion(regions, p);
  if (hit) {
    // Chưa vẽ dở → chỉ chọn vùng (hành vi V44). Đang vẽ dở → chọn
    // vùng + tạm dừng vẽ, điểm đã chạm được giữ nguyên.
    return taps.length === 0
      ? { action: 'select', regionId: hit.id }
      : { action: 'pause-select', regionId: hit.id };
  }
  // Chạm chỗ trống → thêm điểm đa giác (chưa vẽ dở thì Editor đồng
  // thời bỏ chọn vùng cũ, như V44).
  return { action: 'add-point' };
}

/**
 * VÒNG 44 (F3): vùng nào đang ở dưới điểm chạm — duyệt NGƯỢC danh sách
 * (vùng vẽ sau nằm trên cùng nên trúng trước). Chạm vào phần giao của
 * 2 vùng chồng lấn → chọn vùng trên cùng. Không vùng nào chứa điểm →
 * null (Editor dùng để bỏ chọn). Vùng rỗng / điểm ngoài mọi vùng → null.
 */
export function hitTestMosaicRegion(regions: MosaicRegion[], p: Point): MosaicRegion | null {
  if (!regions || regions.length === 0) return null;
  for (let i = regions.length - 1; i >= 0; i--) {
    const r = regions[i]!;
    if (regionContainsPoint(r, p)) return r;
  }
  return null;
}

function insideShape(
  px: number,
  py: number,
  r: { x0: number; y0: number; x1: number; y1: number },
  shape: MosaicShape,
): boolean {
  if (shape === 'rect') return true;
  // Ellipse: tâm + bán trục của hình chữ nhật bao; lấy tâm pixel (+0.5).
  const cx = (r.x0 + r.x1) / 2;
  const cy = (r.y0 + r.y1) / 2;
  const rx = (r.x1 - r.x0) / 2;
  const ry = (r.y1 - r.y0) / 2;
  if (rx <= 0 || ry <= 0) return false;
  const dx = (px + 0.5 - cx) / rx;
  const dy = (py + 0.5 - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

/**
 * Pixel hoá 1 khung (theo pixel) của ImageData, IN-PLACE, chỉ trên các
 * pixel mà `inside(x, y)` trả true. Mỗi ô block×block thay bằng màu
 * trung bình của các pixel TRONG mặt nạ của ô đó (pixel ngoài mặt nạ
 * không tính trung bình và không bị ghi). block ≤ 0 / không hữu hạn →
 * kẹp về 8..64. Ảnh rỗng / khung rỗng → không đổi. Alpha giữ nguyên.
 */
export function pixelateMasked(
  image: ImageDataLike,
  rect: { x0: number; y0: number; x1: number; y1: number },
  block: number,
  inside: (x: number, y: number) => boolean,
): void {
  const { data, width: w, height: h } = image;
  if (!data || w <= 0 || h <= 0 || data.length < w * h * 4) return;
  const b = clampBlock(block);
  const x0 = Math.max(0, Math.min(w, rect.x0));
  const y0 = Math.max(0, Math.min(h, rect.y0));
  const x1 = Math.max(0, Math.min(w, rect.x1));
  const y1 = Math.max(0, Math.min(h, rect.y1));
  if (x1 <= x0 || y1 <= y0) return;
  for (let by = y0; by < y1; by += b) {
    for (let bx = x0; bx < x1; bx += b) {
      const ex = Math.min(bx + b, x1);
      const ey = Math.min(by + b, y1);
      // Pass 1: trung bình màu các pixel trong mặt nạ.
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let n = 0;
      for (let y = by; y < ey; y++) {
        for (let x = bx; x < ex; x++) {
          if (!inside(x, y)) continue;
          const i = (y * w + x) * 4;
          sr += data[i]!;
          sg += data[i + 1]!;
          sb += data[i + 2]!;
          n++;
        }
      }
      if (n === 0) continue;
      const ar = Math.round(sr / n);
      const ag = Math.round(sg / n);
      const ab = Math.round(sb / n);
      // Pass 2: ghi màu trung bình vào đúng các pixel trong mặt nạ.
      for (let y = by; y < ey; y++) {
        for (let x = bx; x < ex; x++) {
          if (!inside(x, y)) continue;
          const i = (y * w + x) * 4;
          data[i] = ar;
          data[i + 1] = ag;
          data[i + 2] = ab;
        }
      }
    }
  }
}

/**
 * Pixel hoá 1 vùng hình chữ nhật/ellipse (theo pixel) của ImageData,
 * IN-PLACE. Mỗi ô block×block được thay bằng màu trung bình của các
 * pixel TRONG HÌNH DẠNG của ô đó (ellipse: chỉ pixel trong ellipse mới
 * tính trung bình và mới bị ghi — góc ngoài ellipse giữ nguyên).
 * block ≤ 0 / không hữu hạn → kẹp về 8..64. Ảnh rỗng / vùng rỗng → không đổi.
 * Alpha giữ nguyên từng pixel (chỉ đổi RGB).
 */
export function pixelateRegion(
  image: ImageDataLike,
  rect: { x0: number; y0: number; x1: number; y1: number },
  block: number,
  shape: MosaicShape = 'rect',
): void {
  const r = {
    x0: Math.max(0, Math.min(image.width, rect.x0)),
    y0: Math.max(0, Math.min(image.height, rect.y0)),
    x1: Math.max(0, Math.min(image.width, rect.x1)),
    y1: Math.max(0, Math.min(image.height, rect.y1)),
  };
  pixelateMasked(image, r, block, (x, y) => insideShape(x, y, r, shape));
}

/**
 * Pixel hoá 1 đa giác (điểm theo pixel) của ImageData, IN-PLACE.
 * VÒNG 43 (F5): lưới ô block×block neo theo bbox của đa giác; mỗi ô
 * chỉ tính trung bình + chỉ ghi các pixel có tâm nằm TRONG đa giác
 * (ray casting). Pixel ngoài đa giác — kể cả trong bbox — giữ nguyên.
 * Đa giác < 3 đỉnh → không đổi. Alpha giữ nguyên.
 */
export function pixelatePolygon(image: ImageDataLike, pointsPx: Point[], block: number): void {
  if (!pointsPx || pointsPx.length < 3) return;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pointsPx) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  const rect = {
    x0: Math.floor(x0),
    y0: Math.floor(y0),
    x1: Math.ceil(x1),
    y1: Math.ceil(y1),
  };
  pixelateMasked(image, rect, block, (x, y) => pointInPolygon(x + 0.5, y + 0.5, pointsPx));
}

/**
 * Áp toàn bộ vùng khảm (toạ độ tương đối 0..1) lên ImageData, IN-PLACE.
 * Vùng rỗng / vùng ngoài ảnh → bỏ qua. Vùng tam giác/tự do có points
 * hợp lệ → pixel hoá đúng đa giác; thiếu points → pixel hoá bbox
 * (fallback, normalizeState luôn suy points từ bbox nên hiếm gặp).
 * Thứ tự vùng giữ nguyên (vùng sau đè lên vùng trước ở phần giao nhau).
 */
export function applyMosaicRegions(image: ImageDataLike, regions: MosaicRegion[]): void {
  if (!regions || regions.length === 0) return;
  for (const region of regions) {
    if (!region) continue;
    if ((region.shape === 'triangle' || region.shape === 'free') && region.points && region.points.length >= 3) {
      pixelatePolygon(image, regionPointsToPixels(region, image.width, image.height), region.block);
      continue;
    }
    const rect = regionToPixels(region, image.width, image.height);
    // Fallback khi đa giác thiếu points: pixel hoá bbox dạng rect (không
    // rơi vào nhánh ellipse của insideShape).
    pixelateRegion(image, rect, region.block, region.shape === 'rect' || region.shape === 'ellipse' ? region.shape : 'rect');
  }
}

/**
 * Từ 2 điểm kéo (toạ độ 0..1, đầu/cuối tuỳ hướng kéo) tạo 1 MosaicRegion.
 * Kéo ngược (cuối < đầu) vẫn chuẩn hoá về x/y = góc trái-trên. Kéo quá
 * nhỏ (w < 0.01 hoặc h < 0.01) → null (không tạo vùng).
 */
export function dragRectToRegion(
  start: { x: number; y: number },
  end: { x: number; y: number },
  shape: MosaicShape,
  block: number,
  id: string,
): MosaicRegion | null {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  const w = Math.abs(end.x - start.x);
  const h = Math.abs(end.y - start.y);
  if (w < MOSAIC_MIN_DRAG || h < MOSAIC_MIN_DRAG) return null;
  return {
    id,
    x: Math.max(0, Math.min(1, x)),
    y: Math.max(0, Math.min(1, y)),
    w: Math.max(0, Math.min(1 - x, w)),
    h: Math.max(0, Math.min(1 - y, h)),
    shape,
    block: clampBlock(block),
  };
}
