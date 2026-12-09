/* Kiểu dữ liệu trạng thái chỉnh ảnh.
 *
 * VÒNG 1: mở rộng EditState với "chỗ" cho các vòng sau (điều chỉnh mở rộng,
 * tóc, body, recipes...) — mọi field mới đều có default = tắt/không đổi nên
 * bản ghi cũ trong PocketBase (edits.state) vẫn mở được qua normalizeState().
 */

import type { DocScanState } from './docscan';
import type { WallpaperState } from './wallpaper';
import { DEFAULT_WALLPAPER_STATE } from './wallpaper';
import type { DesignState } from './design';
import type { TextReplaceItem } from './textreplace';
import { normalizeTextReplacements } from './textreplace';

export interface CropState {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 4 góc phối cảnh (chuẩn hoá 0..1 theo ảnh stage) — vòng 10. */
export interface PerspectiveCorners {
  nw: { x: number; y: number };
  ne: { x: number; y: number };
  se: { x: number; y: number };
  sw: { x: number; y: number };
}

export const DEFAULT_PERSPECTIVE_CORNERS: PerspectiveCorners = {
  nw: { x: 0, y: 0 },
  ne: { x: 1, y: 0 },
  se: { x: 1, y: 1 },
  sw: { x: 0, y: 1 },
};

export interface HslChannel {
  hue: number;
  sat: number;
  light: number;
}

export interface CurvePoint {
  x: number;
  y: number;
}

export interface LocalStroke {
  x: number;
  y: number;
  r: number;
} // 1 chấm cọ cục bộ: tọa độ 0..1, r = bán kính theo cạnh nhỏ của ảnh (0.03..0.30)

export const HSL_CHANNEL_LABELS = ['Đỏ', 'Cam', 'Vàng', 'Lục', 'Lam', 'Tím'];
export const HSL_CHANNEL_COLORS = ['#EF4444', '#F97316', '#EAB308', '#22C55E', '#3B82F6', '#A855F7'];

export interface AdjustState {
  brightness: number; // -1..1
  contrast: number; // -1..1
  saturation: number; // -1..1
  temperature: number; // -1..1 (lạnh → ấm)
  // Mở rộng vòng 3–4 (mặc định 0 = không đổi):
  exposure: number; // -1..1
  highlights: number; // -1..1 (vùng sáng)
  shadows: number; // -1..1 (vùng tối)
  vibrance: number; // -1..1 (độ sinh động)
  fade: number; // 0..1 (phai màu)
  flash: number; // 0..1 đèn flash
  light: number; // -1..1 ánh sáng tổng
  ambient: number; // -1..1 môi trường
  tint: number; // -1..1 sắc điệu
  restore: number; // 0..1 khôi phục
  skinTone: number; // -1..1 tông da
  splitWarm: number; // 0..1 chia tách ấm vùng sáng
  splitCool: number; // 0..1 chia tách lạnh vùng tối
  hueShift: number; // -1..1 xoay hue toàn ảnh (-1..1 = -180..180 độ)
  hslSat: number; // -1..1 bão hòa HSL toàn ảnh
  hslLight: number; // -1..1 độ sáng HSL toàn ảnh
  curve: number; // 0..1 cường độ S-curve
  sharpen: number; // 0..1 làm sắc nét
  clarity: number; // 0..1 độ rõ
  definition: number; // 0..1 độ nét
  denoise: number; // 0..1 giảm nhiễu
  grain: number; // 0..1 hạt (điều chỉnh tay)
  chromatic: number; // 0..1 tán sắc
  vignette: number; // 0..1 viền tối (điều chỉnh tay)
  flashPro: number; // 0..1 đèn flash Pro
  lowLight: number; // 0..1 ánh sáng yếu
  backlit: number; // 0..1 ngược sáng
  underExp: number; // 0..1 thiếu sáng
  balanceLight: number; // -1..1 chỉnh sửa (cân bằng sáng tổng)
  bgLight: number; // 0..1 ánh sáng nền
  localBrightness: number; // -1..1 độ sáng vùng cọ cục bộ
  localBrushRadius: number; // 0.03..0.30 cỡ cọ cục bộ (theo chiều rộng ảnh)
  hslChannels: HslChannel[]; // 6 kênh hue Đỏ/Cam/Vàng/Lục/Lam/Tím
  curveRGB: CurvePoint[]; // điểm đường cong RGB 0..1
  localStrokes: LocalStroke[]; // các chấm cọ cục bộ đã quét
}

export interface BeautyState {
  smooth: number; // 0..1
  whiten: number; // 0..1
  evenTone: number; // 0..1
  detail: number; // 0..1 giữ chi tiết da
  underEye: number; // 0..1
  // Mở rộng vòng 5 (mặc định 0 = tắt):
  rosy: number; // 0..1 hồng ấm
  nasolabial: number; // 0..1 làm mờ rãnh cười
  wrinkle: number; // 0..1 xoá nếp nhăn
  teeth: number; // 0..1 trắng răng
  iris: number; // 0..1 sáng mống mắt
  // Vòng 40 (F7) — Mole retaining (Meitu W O5): giữ nốt ruồi khi quét/xoá mụn.
  // Boolean (không phải số) nên normalizeState xử lý riêng, không qua numGroup.
  protectMoles: boolean; // mặc định BẬT: quét mụn bỏ qua nốt ruồi
}

export interface ReshapeState {
  face: number; // 0..1
  eyes: number;
  nose: number;
  lips: number;
  chin: number;
  legs: number;
  // Mở rộng vòng 6 (mặc định 0 = tắt):
  cheekbones: number; // 0..1 gò má
  lift: number; // 0..1 nâng cơ mặt
  plump: number; // 0..1 làm đầy má/mặt (V40 F8 — bản gần đúng 2D)
  forehead: number; // 0..1 trán cao
  headSize: number; // -100..100 cỡ đầu (Head Size, Meitu) — 0 = tắt
  hairline: number; // 0..1 đường chân tóc
  eyeRound: number; // 0..1 mắt tròn / dài mắt
  eyeDistance: number; // 0..1 khoảng cách mắt
  eyeTail: number; // 0..1 đuôi mắt
  noseBridge: number; // 0..1 sống mũi & đầu mũi
  smileLift: number; // 0..1 nâng khóe cười
}

export interface Spot {
  x: number; // 0..1
  y: number;
  r: number; // bán kính theo cạnh nhỏ
}

/** 1 nét cọ liquify: đẩy pixel theo (dx,dy). Tọa độ chuẩn hoá 0..1. */
export interface LiquifyPoint { x: number; y: number; dx: number; dy: number; radius: number; strength: number; }
/** Vùng khoá: dịch chuyển bên trong bị triệt tiêu dần về 0. */
export interface FreezeRegion { x: number; y: number; radius: number; }
/** Trạng thái cọ liquify — vòng 6. */
export interface LiquifyState { points: LiquifyPoint[]; freeze: FreezeRegion[]; }

export interface LipstickState {
  on: boolean;
  color: string;
  style: 'matte' | 'gloss' | 'sheer' | 'gradient';
  intensity: number;
}

export interface SimpleMakeup {
  on: boolean;
  color: string;
  intensity: number;
}

export interface PerEyeMakeup {
  eyeliner: number;
  lashes: number;
  eyeshadow: string | null;
  eyeshadowIntensity: number;
}

export interface MakeupState {
  lipstick: LipstickState;
  blush: SimpleMakeup;
  brows: SimpleMakeup;
  eyeliner: SimpleMakeup;
  lashes: { on: boolean; intensity: number };
  eyeshadow: SimpleMakeup;
  highlight: { on: boolean; intensity: number };
  contour: { on: boolean; intensity: number };
  combo: string | null;
  // Mở rộng vòng 7 (mặc định = như cũ):
  blushPosition: 'cheek' | 'igari' | 'nose' | 'temple' | 'round';
  browStyle: 'natural' | 'straight' | 'arched' | 'willow';
  aegyoSal: { on: boolean; intensity: number };
  lens: { on: boolean; color: string; intensity: number };
  /** null = 2 mắt dùng chung tham số cũ; có giá trị = makeup riêng từng mắt. */
  perEye: { left: PerEyeMakeup; right: PerEyeMakeup } | null;
}

// Trạng thái template trang trí — vòng 11 (mặc định id = null: không áp template).
export interface TemplateState {
  id: string | null;
  title: string; // tiêu đề (dùng cho bìa tạp chí)
  caption: string; // dòng chú thích trên template
  accent: string; // màu nhấn (hex)
}

// Hiệu ứng AI giả lập client-side — vòng 14 (mặc định: tất cả tắt).
export interface RelightState {
  preset: 'off' | 'blinds' | 'sunset' | 'neon' | 'moon' | 'studio';
  intensity: number; // 0..1
  x: number; // 0..1 vị trí orb sáng (trái → phải)
  y: number; // 0..1 vị trí orb sáng (trên → dưới)
}
export interface ArtState {
  style: 'off' | 'anime' | 'clay' | 'manga' | 'watercolor' | 'oil';
  intensity: number; // 0..1
}
export interface SparkleState {
  kira: number; // 0..1 lấp lánh Kira-Kira
  prism: number; // 0..1 lăng kính cầu vồng
  film: number; // 0..1 phim 35mm
  dateStamp: boolean; // đóng dấu ngày kiểu máy phim
}
export interface AIPortraitState {
  style: 'off' | 'ngoc' | 'codien' | 'studio';
  intensity: number; // 0..1
}
export interface HDState {
  factor: 1 | 2 | 3; // hệ số upscale lúc xuất (1 = chỉ tăng nét/khử nhiễu)
  sharpen: number; // 0..1 unsharp
  denoise: number; // 0..1 khử nhiễu
}
export interface OutpaintState {
  ratio: 'off' | '1:1' | '4:5' | '9:16' | '16:9';
  blur: number; // 0..1 độ mờ phần mở rộng
}

// Chế độ iPhone — vòng 13 (mặc định style 'off' = tắt).
export interface IPhoneState {
  style: 'off' | 'rich' | 'vibrant' | 'warm' | 'cool';
  intensity: number; // 0..1 cường độ phong cách
  flash: number; // 0..1 đèn flash fill
  portrait: number; // 0..1 xoá phông chân dung
}

/** Nhuộm tóc — vòng 8 (mặc định: không nhuộm). */
export interface HairState {
  color: string; // '' = không nhuộm
  intensity: number; // 0..1 độ đậm
  shine: number; // 0..1 độ bóng
  volume: number; // 0..1 độ phồng
}

/** Dáng (body) — vòng 8 (mặc định 0 = không đổi, trừ các điểm neo có default riêng).
 * shoulder -1..1 = độ RỘNG vai (âm = thu hẹp, dương = mở rộng; 0 = không đổi).
 * VÒNG 19: mở từ 0..1 thành -1..1 cho khớp slider ±100 của ref. Mapping sang engine
 * giữ nguyên shoulderSlim = -shoulder*100 (engine dương = thu hẹp, đã đo). */
export interface BodyState {
  waist: number; // 0..1 eo thon
  shoulder: number; // -1..1 rộng vai (âm thu hẹp, dương mở rộng)
  height: number; // 0..1 cao toàn thân
  lockBackground: boolean; // khoá nền khi kéo dáng
  waistY: number; // 0..1 vị trí đường eo (kéo thả trên canvas)
  ankleY: number; // 0..1 vị trí cổ chân (kéo thả trên canvas)
  shoulderY: number; // 0..1 vị trí đường vai (kéo thả trên canvas)
  brushRadius: number; // 0..1 bán kính cọ pinch theo chiều rộng ảnh
  distort: number; // -1..1 chỉnh méo (âm = sửa phình barrel)
  forearm: number; // 0..1 thon cẳng tay
  forearmY: number; // 0..1 vị trí dải cẳng tay
  // VÒNG 42 (F3) — Cong / Cơ bắp (Meitu Body Shape: curvier / muscular,
  // MEITU-COMPARISON-39 dòng 85, nguồn W S6): bản gần đúng 2D, không phải
  // 3D như Meitu. curvy dương = hông nở ra, âm = hông thon lại.
  curvy: number; // -100..100 độ cong hông
  muscular: number; // 0..100 cơ bắp (vai/ngực/cánh tay nở hơn)
}

// Watermark chữ chìm — vòng 12 (opacity 0..1). CHỈ THÊM watermark, không xoá.
export interface WatermarkState {
  on: boolean;
  text: string;
  opacity: number;
  position: 'top-left' | 'top-center' | 'top-right' | 'center' | 'bottom-left' | 'bottom-center' | 'bottom-right';
  repeat: boolean;
}

export type OverlayItem =
  | {
      id: string;
      type: 'text';
      text: string;
      x: number;
      y: number;
      size: number;
      color: string;
      font: string;
      weight: number;
      rotate: number;
      bg: string | null;
      template?: 'magazine' | 'polaroid' | 'retro'; // vòng 12: mẫu chữ
      subtext?: string;
      /** VÒNG 41 (F1) — quản lý lớp: false = lớp đang ẩn (không vẽ).
       *  Thiếu field (bản ghi cũ) = hiện. Renderer chỉ vẽ khi visible !== false. */
      visible?: boolean;
    }
  | {
      id: string;
      type: 'sticker';
      shape: string;
      x: number;
      y: number;
      size: number;
      color: string;
      rotate: number;
      kind?: string; // vòng 12: loại sticker vẽ bằng Canvas (overlay.ts)
      anchor?: 'head' | 'face' | 'leftEye' | 'rightEye' | 'mouth' | 'leftCheek' | 'rightCheek' | 'none';
      /** VÒNG 41 (F1) — quản lý lớp: false = lớp đang ẩn (không vẽ). */
      visible?: boolean;
    }
  | {
      id: string;
      type: 'stroke';
      points: { x: number; y: number }[];
      color: string;
      width: number;
      brush?: 'neon' | 'sparkle' | 'hearts' | 'rainbow' | 'mosaic'; // vòng 12
      /** VÒNG 41 (F1) — quản lý lớp: false = lớp đang ẩn (không vẽ). */
      visible?: boolean;
    };

/** VÒNG 20 — Smart Selection: trạng thái edit vùng người đã chọn.
 *  Mask người KHÔNG nằm trong state (tính async, truyền qua opts như
 *  hairMasks/mask); state chỉ giữ tham số edit. dx/dy chuẩn hoá theo
 *  cạnh ảnh (-0.5..0.5), render đổi sang pixel theo kích thước stage. */
export interface SelectionState {
  on: boolean;
  mode: 'move' | 'scale' | 'delete' | 'recolor';
  dx: number;
  dy: number;
  scale: number; // 0.5..1.5, 1 = không đổi
  color: string; // hex, dùng cho recolor
  intensity: number; // 0..100, dùng cho recolor
}

/** VÒNG 39 (F1) — Copy màu từ ảnh mẫu.
 *  refImage: dataURL ảnh mẫu do người dùng chọn (null = chưa chọn).
 *  on=false / strength=0 → không đổi ảnh. LUT/CDF không nằm trong state
 *  (tính lúc nạp ảnh, cache theo refImage trong colorMatch.ts). */
export interface ColorMatchState {
  on: boolean;
  strength: number; // 0..1 độ mạnh copy màu
  refImage: string | null;
}

/** VÒNG 41 (F9) — Trợ lý AI (bản gần đúng client): lệnh đã áp lên vùng người đã chọn.
 *  Mỗi lệnh ánh xạ sang 1 op engine đã có, chỉ áp trong vùng mask người
 *  (xem src/lib/engine/aiassist.ts). Mask KHÔNG nằm trong state (tính async,
 *  truyền qua opts như selectionMask); state chỉ giữ danh sách lệnh.
 *  commands rỗng = chưa áp lệnh nào = không đổi ảnh. */
export type AiAssistCommandId = 'brighten' | 'blurOutside' | 'saturate' | 'smooth' | 'erase';
export interface AiAssistApplied {
  cmd: AiAssistCommandId;
  strength: number; // 0..1, 0 = bỏ qua lệnh
}
export interface AiAssistState {
  commands: AiAssistApplied[];
}

/** VÒNG 40 (F2) — Ảnh động (AI Live gần đúng: Ken Burns + parallax).
 *  Chỉ lưu tham số hiệu ứng; frame/video không nằm trong state (render
 *  lúc xem trước/xuất trong panel, xem src/lib/engine/aiLive.ts).
 *  direction: 'in' = zoom vào, 'out' = zoom ra, 'left'/'right' = pan ngang.
 *  strength 0 → ảnh tĩnh. parallax 0 = tắt parallax (chỉ Ken Burns),
 *  cần mask người (selectionMask) mới có tác dụng. */
export type AiLiveDirection = 'in' | 'out' | 'left' | 'right';

export interface AiLiveState {
  direction: AiLiveDirection;
  strength: number; // 0..1 độ mạnh zoom/pan
  durationSec: number; // 1..6 giây
  fps: number; // 12 | 24 | 30
  parallax: number; // 0..1 độ lệch chủ thể so với nền
}

/** VÒNG 40 (F3) — GIF Maker: chỉ lưu CÀI ĐẶT xuất (không lưu khung hình —
 *  khung hình là dataURL, giữ trong state cục bộ của panel để khỏi phình
 *  bản ghi PocketBase). frames: 2–10 ảnh, delay từng khung, size cap 512,
 *  loop vô hạn — xem src/lib/engine/gifEncode.ts. */
export interface GifMakerState {
  size: number; // cạnh dài xuất, 128..512, mặc định 256
  loop: boolean; // lặp vô hạn, mặc định true
  defaultDelayMs: number; // delay mặc định cho khung mới, 20..5000, mặc định 200
}

/** VÒNG 40 (F6) — Khử sương bằng dark-channel prior (He et al.).
 *  on=false / strength=0 → không đổi ảnh. Không có field ảnh mẫu. */
export interface DefogState {
  on: boolean;
  strength: number; // 0..1 độ mạnh khử sương ω, mặc định 0,7
}

/** VÒNG 41 (F3) — Đèn Flash (hiệu ứng flash; khác banner "Bật Flash").
 *  on=false / intensity=0 → không đổi ảnh. Bản gần đúng bằng relight,
 *  không phải đèn flash phần cứng (xem src/lib/engine/flash.ts). */
export interface FlashState {
  on: boolean;
  intensity: number; // 0..1 cường độ flash, mặc định 0,6
  cool: number; // 0..1 tông lạnh, mặc định 0,5
}

/** VÒNG 42 (F1) — Khảm che vùng (dạng công cụ riêng, khác cọ Mosaic trong
 *  overlay.ts). Vùng lưu theo toạ độ tương đối 0..1 của khung stage (ảnh
 *  sau crop/xoay — cùng khung với điểm chạm trong Editor.tsx), resize
 *  không lệch. `shape`/`block` lưu theo từng vùng; `shape`/`block` ngoài
 *  là mặc định cho vùng kéo mới. regions rỗng → không đổi ảnh.
 *  VÒNG 43 (F5): thêm 2 dạng vùng đa giác — `triangle` (3 điểm) và
 *  `free` (đa giác tự do ≥ 3 điểm). Đa giác lưu thêm `points` (toạ độ
 *  tương đối 0..1 của khung stage, cùng khung với x/y/w/h); x/y/w/h vẫn
 *  là hình chữ nhật bao của đa giác (dùng hiển thị khung + fallback khi
 *  thiếu points). */
export type MosaicShape = 'rect' | 'ellipse' | 'triangle' | 'free';

export interface MosaicRegion {
  id: string;
  x: number; // 0..1 góc trái (khung stage)
  y: number; // 0..1 góc trên (khung stage)
  w: number; // 0..1 chiều rộng
  h: number; // 0..1 chiều cao
  shape: MosaicShape;
  block: number; // cỡ ô pixel hoá, 8..64px
  /** VÒNG 43 (F5): đỉnh đa giác (toạ độ tương đối 0..1 khung stage).
   *  Chỉ có ý nghĩa khi shape = 'triangle' (đúng 3 điểm) hoặc 'free'
   *  (≥ 3 điểm). Thiếu/không hợp lệ → normalizeState suy ra từ bbox
   *  (tam giác nội tiếp / 4 góc bbox). */
  points?: { x: number; y: number }[];
}

export interface MosaicToolState {
  regions: MosaicRegion[];
  shape: MosaicShape; // mặc định cho vùng mới
  block: number; // mặc định cho vùng mới, 8..64
}

export interface EditState {
  crop: CropState;
  rotate: number; // 0 | 90 | 180 | 270
  flipH: boolean;
  /** Vòng 10: xoay tự do ±45° (độ) — cộng thêm vào rotate trong buildStage. */
  straighten: number;
  /** Vòng 10: phối cảnh 4 điểm (chuẩn hoá theo ảnh stage). */
  perspective: PerspectiveCorners;
  adjust: AdjustState;
  filter: string;
  filterStrength: number;
  beauty: BeautyState;
  reshape: ReshapeState;
  liquify: LiquifyState;
  spots: Spot[];
  erase: Spot[];
  /** Vòng 40 (F7): nốt ruồi người dùng chạm đánh dấu trên ảnh (toạ độ 0..1). */
  moles: Spot[];
  /** Vòng 42 (F4): điểm tẩy 1 chạm (toạ độ 0..1) — mỗi điểm = 1 nốt đã
   * tẩy bằng inpaint từ da xung quanh; chạm lại vào điểm đó thì khôi phục. */
  oneTap: Spot[];
  /** Vòng 43 (F6): chế độ của tool Tẩy 1 chạm — 'spot' tẩy nốt mụn,
   * 'object' xoá vật 1 chạm (vùng lấp lớn hơn nhiều, cùng inpaint). */
  oneTapMode: 'spot' | 'object';
  /** Vòng 43 (F6): bán kính xoá vật (tương đối theo cạnh nhỏ, 0.075..0.3
   * = 24..96px ở thang stage 320, mặc định 0.15 = 48px). */
  oneTapObjectRadius: number;
  /** Vòng 43 (F6): vật đã xoá 1 chạm (toạ độ 0..1) — lưu riêng khỏi
   * oneTap vì bán kính vật vượt kẹp r ≤ 0.1 của normSpots; cap 20. */
  oneTapObjects: Spot[];
  /** Vòng 20: Smart Selection — edit vùng người đã chọn. */
  selection: SelectionState;
  makeup: MakeupState;
  bokeh: { on: boolean; strength: number };
  /** Vòng 9: nền tách người — màu / trong suốt / gradient / ảnh upload riêng. */
  cutout: {
    on: boolean;
    mode: 'transparent' | 'color' | 'gradient' | 'image';
    color: string;
    gradient: { from: string; to: string; angle: number };
    /** DataURL ảnh nền do người dùng upload; null = chưa có ảnh. */
    bgImage: string | null;
  };
  overlays: OverlayItem[];
  frame: string;
  watermark: WatermarkState; // vòng 12
  hair: HairState;
  body: BodyState;
  // Vòng 11 — template trang trí
  template: TemplateState;
  /** Id công thức (recipe) đã áp gần nhất — vòng 13; null = chưa áp. */
  recipe: string | null;
  /** Chế độ iPhone — vòng 13. */
  iphone: IPhoneState;
  /** Hiệu ứng AI giả lập — vòng 14. */
  relight: RelightState;
  art: ArtState;
  sparkle: SparkleState;
  aiportrait: AIPortraitState;
  hd: HDState;
  outpaint: OutpaintState;
  /** VÒNG 39 (F1) — Copy màu từ ảnh mẫu (histogram matching client). */
  colorMatch: ColorMatchState;
  /** VÒNG 40 (F2) — Ảnh động (Ken Burns + parallax, xem aiLive.ts). */
  aiLive: AiLiveState;
  /** VÒNG 40 (F3) — GIF Maker: cài đặt xuất (khung hình ở panel, không lưu đây). */
  gifMaker: GifMakerState;
  /** VÒNG 40 (F5) — Quét tài liệu (heuristic, không phải AI Meitu). */
  docscan: DocScanState;
  /** VÒNG 40 (F6) — Khử sương (dark-channel prior client). */
  defog: DefogState;
  /** VÒNG 41 (F3) — Đèn Flash (hiệu ứng flash bằng relight, bản gần đúng). */
  flash: FlashState;
  /** VÒNG 41 (F4) — Hình nền (xuất theo cỡ màn hình). */
  wallpaper: WallpaperState;
  /** VÒNG 41 (F5) — Thiết kế poster (3 bố cục tổng hợp, không phải mẫu gốc Meitu). */
  design: DesignState;
  /** VÒNG 41 (F9) — Trợ lý AI (bản gần đúng client): lệnh đã áp lên vùng người. */
  aiassist: AiAssistState;
  /** VÒNG 42 (F5) — Thay chữ: danh sách ô chữ đã khoanh + chữ mới vẽ đè.
   *  Rỗng = chưa thay chữ nào. Chữ cũ trong ô được inpaint xoá lúc render,
   *  chữ mới vẽ đè sau overlays (xem textreplace.ts). */
  textReplacements: TextReplaceItem[];
  /** VÒNG 42 (F1) — Khảm che vùng (pixel hoá, không phải AI). */
  mosaicTool: MosaicToolState;
}

export const defaultState = (): EditState => ({
  crop: { x: 0, y: 0, w: 1, h: 1 },
  rotate: 0,
  flipH: false,
  straighten: 0,
  perspective: { nw: { x: 0, y: 0 }, ne: { x: 1, y: 0 }, se: { x: 1, y: 1 }, sw: { x: 0, y: 1 } },
  adjust: {
    brightness: 0,
    contrast: 0,
    saturation: 0,
    temperature: 0,
    exposure: 0,
    highlights: 0,
    shadows: 0,
    vibrance: 0,
    fade: 0,
    flash: 0,
    light: 0,
    ambient: 0,
    tint: 0,
    restore: 0,
    skinTone: 0,
    splitWarm: 0,
    splitCool: 0,
    hueShift: 0,
    hslSat: 0,
    hslLight: 0,
    curve: 0,
    sharpen: 0,
    clarity: 0,
    definition: 0,
    denoise: 0,
    grain: 0,
    chromatic: 0,
    vignette: 0,
    flashPro: 0,
    lowLight: 0,
    backlit: 0,
    underExp: 0,
    balanceLight: 0,
    bgLight: 0,
    localBrightness: 0,
    localBrushRadius: 0.12,
    hslChannels: [
      { hue: 0, sat: 0, light: 0 },
      { hue: 0, sat: 0, light: 0 },
      { hue: 0, sat: 0, light: 0 },
      { hue: 0, sat: 0, light: 0 },
      { hue: 0, sat: 0, light: 0 },
      { hue: 0, sat: 0, light: 0 },
    ],
    curveRGB: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    localStrokes: [],
  },
  filter: 'original',
  filterStrength: 1,
  beauty: { smooth: 0, whiten: 0, evenTone: 0, detail: 0.55, underEye: 0, rosy: 0, nasolabial: 0, wrinkle: 0, teeth: 0, iris: 0, protectMoles: true },
  reshape: { face: 0, eyes: 0, nose: 0, lips: 0, chin: 0, legs: 0, cheekbones: 0, lift: 0, plump: 0, forehead: 0, headSize: 0, hairline: 0, eyeRound: 0, eyeDistance: 0, eyeTail: 0, noseBridge: 0, smileLift: 0 },
  liquify: { points: [], freeze: [] },
  spots: [],
  erase: [],
  moles: [],
  oneTap: [],
  oneTapMode: 'spot',
  oneTapObjectRadius: 0.15,
  oneTapObjects: [],
  selection: { on: false, mode: 'move', dx: 0, dy: 0, scale: 1, color: '#3b82f6', intensity: 80 },
  makeup: {
    lipstick: { on: false, color: '#e0446a', style: 'matte', intensity: 0.7 },
    blush: { on: false, color: '#ff8fa8', intensity: 0.5 },
    brows: { on: false, color: '#5B3A29', intensity: 0.5 },
    eyeliner: { on: false, color: '#2b1a22', intensity: 0.7 },
    lashes: { on: false, intensity: 0.7 },
    eyeshadow: { on: false, color: '#c98a9e', intensity: 0.45 },
    highlight: { on: false, intensity: 0.5 },
    contour: { on: false, intensity: 0.45 },
    combo: null,
    blushPosition: 'cheek',
    browStyle: 'natural',
    aegyoSal: { on: false, intensity: 0.4 },
    lens: { on: false, color: '#6b4a2f', intensity: 0.5 },
    perEye: null,
  },
  bokeh: { on: false, strength: 0.6 },
  cutout: { on: false, mode: 'color', color: '#ffffff', gradient: { from: '#ffd9e8', to: '#a78bfa', angle: 135 }, bgImage: null },
  overlays: [],
  frame: 'none',
  watermark: { on: false, text: 'Mê Ảnh', opacity: 0.55, position: 'bottom-right', repeat: false },
  hair: { color: '', intensity: 0, shine: 0.5, volume: 0 },
  body: { waist: 0, shoulder: 0, height: 0, lockBackground: true, waistY: 0.55, ankleY: 0.95, shoulderY: 0.42, brushRadius: 0.12, distort: 0, forearm: 0, forearmY: 0.62, curvy: 0, muscular: 0 },
  template: { id: null, title: 'MÊ ẢNH', caption: '', accent: '#E11D48' },
  recipe: null,
  iphone: { style: 'off', intensity: 0.8, flash: 0, portrait: 0 },
  relight: { preset: 'off', intensity: 0.8, x: 0.5, y: 0.2 },
  art: { style: 'off', intensity: 0.85 },
  sparkle: { kira: 0, prism: 0, film: 0, dateStamp: false },
  aiportrait: { style: 'off', intensity: 0.85 },
  hd: { factor: 1, sharpen: 0, denoise: 0 },
  outpaint: { ratio: 'off', blur: 0.7 },
  colorMatch: { on: false, strength: 0.8, refImage: null },
  aiLive: { direction: 'in', strength: 0.7, durationSec: 3, fps: 24, parallax: 0.5 },
  gifMaker: { size: 256, loop: true, defaultDelayMs: 200 },
  docscan: { corners: null, enhance: true, shadowRemove: true, ratio: 'a4', format: 'png' },
  defog: { on: false, strength: 0.7 },
  flash: { on: false, intensity: 0.6, cool: 0.5 },
  wallpaper: { ...DEFAULT_WALLPAPER_STATE },
  design: { layout: 'quote', title: 'KHOẢNH KHẮC', subtitle: 'Mê Ảnh', bgId: 'sunset', fontId: 'sans', saleText: 'GIẢM 50%', saleShape: 'square', saleCorner: 'tr' },
  aiassist: { commands: [] },
  textReplacements: [],
  mosaicTool: { regions: [], shape: 'rect', block: 16 },
});

export type Point = { x: number; y: number };

/**
 * Deep-merge an toàn bản ghi state (vd JSON cũ trong PocketBase `edits.state`)
 * về EditState đầy đủ: field/object con thiếu hoặc sai kiểu thì lấy default,
 * key lạ thì bỏ. Không throw với mọi input.
 * (Bản nháp: gpt-6.2-astra qua FreeLLMAPI, đã rà soát + áp dụng.)
 */
function normHslChannels(v: unknown): HslChannel[] {
  const clamp100 = (val: unknown): number => {
    if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
    const c = Math.max(-100, Math.min(100, val));
    return c === 0 ? 0 : c;
  };
  if (!Array.isArray(v)) {
    return Array.from({ length: 6 }, () => ({ hue: 0, sat: 0, light: 0 }));
  }
  return Array.from({ length: 6 }, (_, i) => {
    const item = v[i];
    if (typeof item !== 'object' || item === null) {
      return { hue: 0, sat: 0, light: 0 };
    }
    const rec = item as { hue?: unknown; sat?: unknown; light?: unknown };
    return {
      hue: clamp100(rec.hue),
      sat: clamp100(rec.sat),
      light: clamp100(rec.light),
    };
  });
}

function normCurve(v: unknown): CurvePoint[] {
  if (!Array.isArray(v) || v.length < 2) {
    return [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ];
  }
  const clamp01 = (val: unknown): number => {
    if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
    if (val <= 0) return 0;
    if (val >= 1) return 1;
    return val;
  };
  const sorted = v
    .map((item) => {
      if (typeof item !== 'object' || item === null) return { x: 0, y: 0 };
      const rec = item as { x?: unknown; y?: unknown };
      return { x: clamp01(rec.x), y: clamp01(rec.y) };
    })
    .sort((a, b) => a.x - b.x);

  const deduped: CurvePoint[] = [];
  for (const pt of sorted) {
    const prev = deduped[deduped.length - 1];
    if (prev && prev.x === pt.x) {
      deduped[deduped.length - 1] = pt;
    } else {
      deduped.push(pt);
    }
  }

  const first = deduped[0];
  if (first && first.x !== 0) {
    deduped.unshift({ x: 0, y: first.y });
  }
  const last = deduped[deduped.length - 1];
  if (last && last.x !== 1) {
    deduped.push({ x: 1, y: last.y });
  }
  return deduped;
}

function normLocalStrokes(v: unknown): LocalStroke[] {
  if (!Array.isArray(v)) return [];
  const out: LocalStroke[] = [];
  for (const item of v) {
    if (typeof item !== 'object' || item === null) continue;
    const { x, y, r } = item as { x?: unknown; y?: unknown; r?: unknown };
    if (
      typeof x !== 'number' ||
      !Number.isFinite(x) ||
      typeof y !== 'number' ||
      !Number.isFinite(y) ||
      typeof r !== 'number' ||
      !Number.isFinite(r)
    ) {
      continue;
    }
    out.push({
      x: x <= 0 ? 0 : x >= 1 ? 1 : x,
      y: y <= 0 ? 0 : y >= 1 ? 1 : y,
      r: r <= 0.01 ? 0.01 : r >= 0.35 ? 0.35 : r,
    });
    if (out.length >= 2000) break;
  }
  return out;
}

/** VÒNG 41 (F1) — Quản lý lớp: chuẩn hoá mảng overlays từ bản ghi cũ.
 *  - Không phải mảng → [].
 *  - Mục thiếu/sai kiểu field cốt lõi (id, type, toạ độ, màu...) → bỏ mục đó.
 *  - `visible` thiếu hoặc không phải boolean → true (bản ghi cũ mặc định hiện).
 *  Không throw với mọi input; không sửa mảng gốc. */
export function normalizeOverlays(raw: unknown): OverlayItem[] {
  if (!Array.isArray(raw)) return [];
  const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const isStr = (v: unknown): v is string => typeof v === 'string';
  const out: OverlayItem[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue;
    const r = entry as Record<string, unknown>;
    if (!isStr(r.id) || r.id.length === 0) continue;
    const visible = typeof r.visible === 'boolean' ? r.visible : true;
    if (r.type === 'text') {
      if (
        !isStr(r.text) ||
        !isNum(r.x) ||
        !isNum(r.y) ||
        !isNum(r.size) ||
        !isStr(r.color) ||
        !isStr(r.font) ||
        !isNum(r.weight) ||
        !isNum(r.rotate) ||
        !(r.bg === null || isStr(r.bg))
      ) {
        continue;
      }
      const item: OverlayItem = {
        id: r.id,
        type: 'text',
        text: r.text,
        x: r.x,
        y: r.y,
        size: r.size,
        color: r.color,
        font: r.font,
        weight: r.weight,
        rotate: r.rotate,
        bg: r.bg,
        visible,
      };
      if (r.template === 'magazine' || r.template === 'polaroid' || r.template === 'retro') {
        item.template = r.template;
      }
      if (isStr(r.subtext)) item.subtext = r.subtext;
      out.push(item);
      continue;
    }
    if (r.type === 'sticker') {
      if (
        !isStr(r.shape) ||
        !isNum(r.x) ||
        !isNum(r.y) ||
        !isNum(r.size) ||
        !isStr(r.color) ||
        !isNum(r.rotate)
      ) {
        continue;
      }
      const item: OverlayItem = {
        id: r.id,
        type: 'sticker',
        shape: r.shape,
        x: r.x,
        y: r.y,
        size: r.size,
        color: r.color,
        rotate: r.rotate,
        visible,
      };
      if (isStr(r.kind) && r.kind.length > 0) item.kind = r.kind;
      const anchors = ['head', 'face', 'leftEye', 'rightEye', 'mouth', 'leftCheek', 'rightCheek', 'none'] as const;
      if (typeof r.anchor === 'string' && (anchors as readonly string[]).includes(r.anchor)) {
        item.anchor = r.anchor as (typeof anchors)[number];
      }
      out.push(item);
      continue;
    }
    if (r.type === 'stroke') {
      if (!Array.isArray(r.points) || !isStr(r.color) || !isNum(r.width)) continue;
      const points: { x: number; y: number }[] = [];
      let bad = false;
      for (const p of r.points) {
        if (typeof p !== 'object' || p === null || !isNum((p as Record<string, unknown>).x) || !isNum((p as Record<string, unknown>).y)) {
          bad = true;
          break;
        }
        points.push({ x: (p as { x: number }).x, y: (p as { y: number }).y });
      }
      if (bad) continue;
      const item: OverlayItem = {
        id: r.id,
        type: 'stroke',
        points,
        color: r.color,
        width: r.width,
        visible,
      };
      const brushes = ['neon', 'sparkle', 'hearts', 'rainbow', 'mosaic'] as const;
      if (typeof r.brush === 'string' && (brushes as readonly string[]).includes(r.brush)) {
        item.brush = r.brush as (typeof brushes)[number];
      }
      out.push(item);
      continue;
    }
    // type lạ → bỏ.
  }
  return out;
}

export function normalizeState(raw: unknown): EditState {
  const d = defaultState();
  const isObj = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!isObj(raw)) return d;

  const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
  const isStr = (v: unknown): v is string => typeof v === 'string';
  const isEnum = <T extends string>(v: unknown, values: readonly T[]): v is T =>
    typeof v === 'string' && values.includes(v as T);
  const obj = (v: unknown): Record<string, unknown> => (isObj(v) ? v : {});
  const n = (r: Record<string, unknown>, k: string, fallback: number) =>
    isNum(r[k]) ? r[k] : fallback;
  const b = (r: Record<string, unknown>, k: string, fallback: boolean) =>
    isBool(r[k]) ? r[k] : fallback;
  const s = (r: Record<string, unknown>, k: string, fallback: string) =>
    isStr(r[k]) ? r[k] : fallback;

  const crop = obj(raw.crop);
  const perspective = obj(raw.perspective);
  const corner = (v: unknown, fallback: { x: number; y: number }) => {
    const o = obj(v);
    return { x: n(o, 'x', fallback.x), y: n(o, 'y', fallback.y) };
  };
  const adjust = obj(raw.adjust);
  const beauty = obj(raw.beauty);
  const reshape = obj(raw.reshape);
  const makeup = obj(raw.makeup);
  const lipstick = obj(makeup.lipstick);
  const blush = obj(makeup.blush);
  const brows = obj(makeup.brows);
  const eyeliner = obj(makeup.eyeliner);
  const lashes = obj(makeup.lashes);
  const eyeshadow = obj(makeup.eyeshadow);
  const highlight = obj(makeup.highlight);
  const contour = obj(makeup.contour);
  const aegyo = obj(makeup.aegyoSal);
  const lens = obj(makeup.lens);
  const hair = obj(raw.hair);
  const body = obj(raw.body);
  const bokeh = obj(raw.bokeh);
  const cutout = obj(raw.cutout);
  const selection = obj(raw.selection);
  const watermark = obj(raw.watermark);
  const template = obj(raw.template);
  const iphone = obj(raw.iphone);
  const relight = obj(raw.relight);
  const art = obj(raw.art);
  const sparkle = obj(raw.sparkle);
  const aiportrait = obj(raw.aiportrait);
  const hd = obj(raw.hd);
  const outpaint = obj(raw.outpaint);
  const colorMatch = obj(raw.colorMatch);
  const aiLive = obj(raw.aiLive);
  const gifMaker = obj(raw.gifMaker);
  const docscan = obj(raw.docscan);
  const defog = obj(raw.defog);
  const flash = obj(raw.flash);
  const wallpaper = obj(raw.wallpaper);
  const design = obj(raw.design);
  const aiassist = obj(raw.aiassist);
  const mosaicTool = obj(raw.mosaicTool);

  const emptyPerEye: PerEyeMakeup = { eyeliner: 0, lashes: 0, eyeshadow: null, eyeshadowIntensity: 0 };
  const perEyeOne = (v: unknown): PerEyeMakeup => {
    if (!isObj(v)) return { ...emptyPerEye };
    return {
      eyeliner: n(v, 'eyeliner', 0),
      lashes: n(v, 'lashes', 0),
      eyeshadow: v.eyeshadow === null || isStr(v.eyeshadow) ? v.eyeshadow : null,
      eyeshadowIntensity: n(v, 'eyeshadowIntensity', 0),
    };
  };
  const perEye: MakeupState['perEye'] =
    makeup.perEye === null || makeup.perEye === undefined
      ? null
      : isObj(makeup.perEye)
        ? { left: perEyeOne(obj(makeup.perEye).left), right: perEyeOne(obj(makeup.perEye).right) }
        : null;

  // Gộp các nhóm toàn-số theo key của default (tự động bao cả field mới sau này).
  // Chỉ key số đi qua n() — field boolean (vd beauty.protectMoles, vòng 40)
  // xử lý riêng bằng b() ở dưới, vì n() với fallback boolean sẽ nuốt giá trị false.
  const numGroup = <K extends 'adjust' | 'beauty' | 'reshape'>(key: K, src: Record<string, unknown>) =>
    Object.fromEntries(
      Object.keys(d[key])
        .filter((k) => typeof d[key][k as keyof (typeof d)[K]] === 'number')
        .map((k) => [
          k,
          n(src, k, d[key][k as keyof (typeof d)[K]] as number),
        ]),
    ) as unknown as (typeof d)[K];

  // Vòng 40 (F7): validate danh sách Spot (nốt ruồi đánh dấu) — bỏ mục sai
  // kiểu, kẹp toạ độ 0..1 và bán kính 0.005..0.1, tối đa 100 điểm.
  const normSpots = (v: unknown): Spot[] => {
    if (!Array.isArray(v)) return [];
    const out: Spot[] = [];
    for (const item of v) {
      if (typeof item !== 'object' || item === null) continue;
      const { x, y, r } = item as { x?: unknown; y?: unknown; r?: unknown };
      if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y) || typeof r !== 'number' || !Number.isFinite(r)) continue;
      out.push({
        x: x <= 0 ? 0 : x >= 1 ? 1 : x,
        y: y <= 0 ? 0 : y >= 1 ? 1 : y,
        r: r <= 0.005 ? 0.005 : r >= 0.1 ? 0.1 : r,
      });
      if (out.length >= 100) break;
    }
    return out;
  };

  // Vòng 43 (F6): validate danh sách vật xoá 1 chạm — như normSpots
  // nhưng bán kính 0.075..0.3 (24..96px @320) và tối đa 20 vật.
  const normObjectSpots = (v: unknown): Spot[] => {
    if (!Array.isArray(v)) return [];
    const out: Spot[] = [];
    for (const item of v) {
      if (typeof item !== 'object' || item === null) continue;
      const { x, y, r } = item as { x?: unknown; y?: unknown; r?: unknown };
      if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y) || typeof r !== 'number' || !Number.isFinite(r)) continue;
      out.push({
        x: x <= 0 ? 0 : x >= 1 ? 1 : x,
        y: y <= 0 ? 0 : y >= 1 ? 1 : y,
        r: r <= 0.075 ? 0.075 : r >= 0.3 ? 0.3 : r,
      });
      if (out.length >= 20) break;
    }
    return out;
  };

  const liqRaw = obj(raw.liquify);
  const numArr = (v: unknown, keys: string[]): number[] | null => {
    if (!Array.isArray(v)) return null;
    const out: number[] = [];
    for (const it of v) {
      if (!isObj(it)) return null;
      for (const k of keys) {
        if (!isNum(it[k])) return null;
        out.push(it[k] as number);
      }
    }
    return out;
  };
  const rawPts = numArr(liqRaw.points, ['x', 'y', 'dx', 'dy', 'radius', 'strength']);
  const points: LiquifyPoint[] = [];
  if (rawPts) {
    for (let i = 0; i < rawPts.length; i += 6) {
      points.push({
        x: rawPts[i],
        y: rawPts[i + 1],
        dx: rawPts[i + 2],
        dy: rawPts[i + 3],
        radius: rawPts[i + 4],
        strength: rawPts[i + 5],
      });
    }
  }
  const rawFreeze = numArr(liqRaw.freeze, ['x', 'y', 'radius']);
  const freeze: FreezeRegion[] = [];
  if (rawFreeze) {
    for (let i = 0; i < rawFreeze.length; i += 3) {
      freeze.push({
        x: rawFreeze[i],
        y: rawFreeze[i + 1],
        radius: rawFreeze[i + 2],
      });
    }
  }
  const liquify: LiquifyState = { points, freeze };

  return {
    ...d,
    crop: { x: n(crop, 'x', d.crop.x), y: n(crop, 'y', d.crop.y), w: n(crop, 'w', d.crop.w), h: n(crop, 'h', d.crop.h) },
    rotate: n(raw, 'rotate', d.rotate),
    flipH: b(raw, 'flipH', d.flipH),
    straighten: n(raw, 'straighten', d.straighten),
    perspective: {
      nw: corner(perspective.nw, d.perspective.nw),
      ne: corner(perspective.ne, d.perspective.ne),
      se: corner(perspective.se, d.perspective.se),
      sw: corner(perspective.sw, d.perspective.sw),
    },
    // numGroup đặt 3 field mảng về default — override lại bằng giá trị đã validate.
    adjust: {
      ...numGroup('adjust', adjust),
      hslChannels: normHslChannels(adjust.hslChannels),
      curveRGB: normCurve(adjust.curveRGB),
      localStrokes: normLocalStrokes(adjust.localStrokes),
    },
    filter: s(raw, 'filter', d.filter),
    filterStrength: n(raw, 'filterStrength', d.filterStrength),
    beauty: { ...numGroup('beauty', beauty), protectMoles: b(beauty, 'protectMoles', d.beauty.protectMoles) },
    reshape: numGroup('reshape', reshape),
    liquify,
    spots: Array.isArray(raw.spots) ? (raw.spots as EditState['spots']) : d.spots,
    erase: Array.isArray(raw.erase) ? (raw.erase as EditState['erase']) : d.erase,
    moles: normSpots(raw.moles),
    oneTap: normSpots(raw.oneTap),
    // Vòng 43 (F6): vật xoá 1 chạm — validate riêng (r 0.075..0.3, cap 20)
    // vì normSpots kẹp r ≤ 0.1; bản ghi cũ thiếu 3 field → default.
    oneTapMode: isEnum(raw.oneTapMode, ['spot', 'object'] as const) ? raw.oneTapMode : d.oneTapMode,
    oneTapObjectRadius: Math.min(0.3, Math.max(0.075, n(raw, 'oneTapObjectRadius', d.oneTapObjectRadius))),
    oneTapObjects: normObjectSpots(raw.oneTapObjects),
    selection: {
      on: b(selection, 'on', d.selection.on),
      mode: isEnum(selection.mode, ['move', 'scale', 'delete', 'recolor'] as const) ? selection.mode : d.selection.mode,
      dx: Math.min(0.5, Math.max(-0.5, n(selection, 'dx', d.selection.dx))),
      dy: Math.min(0.5, Math.max(-0.5, n(selection, 'dy', d.selection.dy))),
      scale: Math.min(1.5, Math.max(0.5, n(selection, 'scale', d.selection.scale))),
      color: s(selection, 'color', d.selection.color),
      intensity: Math.min(100, Math.max(0, n(selection, 'intensity', d.selection.intensity))),
    },
    makeup: {
      ...d.makeup,
      lipstick: {
        ...d.makeup.lipstick,
        on: b(lipstick, 'on', d.makeup.lipstick.on),
        color: s(lipstick, 'color', d.makeup.lipstick.color),
        style: isEnum(lipstick.style, ['matte', 'gloss', 'sheer', 'gradient'] as const)
          ? lipstick.style
          : d.makeup.lipstick.style,
        intensity: n(lipstick, 'intensity', d.makeup.lipstick.intensity),
      },
      blush: { ...d.makeup.blush, on: b(blush, 'on', d.makeup.blush.on), color: s(blush, 'color', d.makeup.blush.color), intensity: n(blush, 'intensity', d.makeup.blush.intensity) },
      brows: { on: b(brows, 'on', d.makeup.brows.on), color: s(brows, 'color', d.makeup.brows.color), intensity: n(brows, 'intensity', d.makeup.brows.intensity) },
      eyeliner: { ...d.makeup.eyeliner, on: b(eyeliner, 'on', d.makeup.eyeliner.on), color: s(eyeliner, 'color', d.makeup.eyeliner.color), intensity: n(eyeliner, 'intensity', d.makeup.eyeliner.intensity) },
      lashes: { ...d.makeup.lashes, on: b(lashes, 'on', d.makeup.lashes.on), intensity: n(lashes, 'intensity', d.makeup.lashes.intensity) },
      eyeshadow: { ...d.makeup.eyeshadow, on: b(eyeshadow, 'on', d.makeup.eyeshadow.on), color: s(eyeshadow, 'color', d.makeup.eyeshadow.color), intensity: n(eyeshadow, 'intensity', d.makeup.eyeshadow.intensity) },
      highlight: { ...d.makeup.highlight, on: b(highlight, 'on', d.makeup.highlight.on), intensity: n(highlight, 'intensity', d.makeup.highlight.intensity) },
      contour: { ...d.makeup.contour, on: b(contour, 'on', d.makeup.contour.on), intensity: n(contour, 'intensity', d.makeup.contour.intensity) },
      combo: makeup.combo === null || isStr(makeup.combo) ? makeup.combo : d.makeup.combo,
      blushPosition: isEnum(makeup.blushPosition, ['cheek', 'igari', 'nose', 'temple', 'round'] as const)
        ? makeup.blushPosition
        : d.makeup.blushPosition,
      browStyle: isEnum(makeup.browStyle, ['natural', 'straight', 'arched', 'willow'] as const)
        ? makeup.browStyle
        : d.makeup.browStyle,
      aegyoSal: { on: b(aegyo, 'on', d.makeup.aegyoSal.on), intensity: n(aegyo, 'intensity', d.makeup.aegyoSal.intensity) },
      lens: { on: b(lens, 'on', d.makeup.lens.on), color: s(lens, 'color', d.makeup.lens.color), intensity: n(lens, 'intensity', d.makeup.lens.intensity) },
      perEye,
    },
    bokeh: { on: b(bokeh, 'on', d.bokeh.on), strength: n(bokeh, 'strength', d.bokeh.strength) },
    cutout: {
      on: b(cutout, 'on', d.cutout.on),
      mode: isEnum(cutout.mode, ['transparent', 'color', 'gradient', 'image'] as const) ? cutout.mode : d.cutout.mode,
      color: s(cutout, 'color', d.cutout.color),
      gradient: {
        from: s(obj(cutout.gradient), 'from', d.cutout.gradient.from),
        to: s(obj(cutout.gradient), 'to', d.cutout.gradient.to),
        angle: n(obj(cutout.gradient), 'angle', d.cutout.gradient.angle),
      },
      bgImage: cutout.bgImage === null || isStr(cutout.bgImage) ? cutout.bgImage : d.cutout.bgImage,
    },
    overlays: normalizeOverlays(raw.overlays),
    frame: s(raw, 'frame', d.frame),
    watermark: {
      on: b(watermark, 'on', d.watermark.on),
      text: s(watermark, 'text', d.watermark.text),
      opacity: n(watermark, 'opacity', d.watermark.opacity),
      position: isEnum(watermark.position, ['top-left', 'top-center', 'top-right', 'center', 'bottom-left', 'bottom-center', 'bottom-right'] as const)
        ? watermark.position
        : d.watermark.position,
      repeat: b(watermark, 'repeat', d.watermark.repeat),
    },
    hair: { color: s(hair, 'color', d.hair.color), intensity: n(hair, 'intensity', d.hair.intensity), shine: n(hair, 'shine', d.hair.shine), volume: n(hair, 'volume', d.hair.volume) },
    // V19: shoulder kẹp [-1,1]; bản ghi trước V19 lưu 0..1 nghĩa thu hẹp sẽ đọc thành mở rộng (backend chưa live nên chưa có bản ghi nào).
    // V42 (F3): curvy kẹp [-100,100], muscular kẹp [0,100]; bản ghi cũ thiếu 2 field → default 0.
    body: { waist: n(body, 'waist', d.body.waist), shoulder: Math.min(1, Math.max(-1, n(body, 'shoulder', d.body.shoulder))), height: n(body, 'height', d.body.height), lockBackground: b(body, 'lockBackground', d.body.lockBackground), waistY: n(body, 'waistY', d.body.waistY), ankleY: n(body, 'ankleY', d.body.ankleY), shoulderY: n(body, 'shoulderY', d.body.shoulderY), brushRadius: n(body, 'brushRadius', d.body.brushRadius), distort: n(body, 'distort', d.body.distort), forearm: n(body, 'forearm', d.body.forearm), forearmY: n(body, 'forearmY', d.body.forearmY), curvy: Math.min(100, Math.max(-100, n(body, 'curvy', d.body.curvy))), muscular: Math.min(100, Math.max(0, n(body, 'muscular', d.body.muscular))) },
    template: {
      id: template.id === null || isStr(template.id) ? template.id : d.template.id,
      title: s(template, 'title', d.template.title),
      caption: s(template, 'caption', d.template.caption),
      accent: s(template, 'accent', d.template.accent),
    },
    recipe: raw.recipe === null || isStr(raw.recipe) ? raw.recipe : d.recipe,
    iphone: {
      style: isEnum(iphone.style, ['off', 'rich', 'vibrant', 'warm', 'cool'] as const) ? iphone.style : d.iphone.style,
      intensity: n(iphone, 'intensity', d.iphone.intensity),
      flash: n(iphone, 'flash', d.iphone.flash),
      portrait: n(iphone, 'portrait', d.iphone.portrait),
    },
    relight: {
      preset: isEnum(relight.preset, ['off', 'blinds', 'sunset', 'neon', 'moon', 'studio'] as const) ? relight.preset : d.relight.preset,
      intensity: n(relight, 'intensity', d.relight.intensity),
      x: n(relight, 'x', d.relight.x),
      y: n(relight, 'y', d.relight.y),
    },
    art: {
      style: isEnum(art.style, ['off', 'anime', 'clay', 'manga', 'watercolor', 'oil'] as const) ? art.style : d.art.style,
      intensity: n(art, 'intensity', d.art.intensity),
    },
    sparkle: {
      kira: n(sparkle, 'kira', d.sparkle.kira),
      prism: n(sparkle, 'prism', d.sparkle.prism),
      film: n(sparkle, 'film', d.sparkle.film),
      dateStamp: b(sparkle, 'dateStamp', d.sparkle.dateStamp),
    },
    aiportrait: {
      style: isEnum(aiportrait.style, ['off', 'ngoc', 'codien', 'studio'] as const) ? aiportrait.style : d.aiportrait.style,
      intensity: n(aiportrait, 'intensity', d.aiportrait.intensity),
    },
    hd: {
      factor: hd.factor === 2 || hd.factor === 3 ? hd.factor : 1,
      sharpen: n(hd, 'sharpen', d.hd.sharpen),
      denoise: n(hd, 'denoise', d.hd.denoise),
    },
    outpaint: {
      ratio: isEnum(outpaint.ratio, ['off', '1:1', '4:5', '9:16', '16:9'] as const) ? outpaint.ratio : d.outpaint.ratio,
      blur: n(outpaint, 'blur', d.outpaint.blur),
    },
    colorMatch: {
      on: b(colorMatch, 'on', d.colorMatch.on),
      strength: Math.min(1, Math.max(0, n(colorMatch, 'strength', d.colorMatch.strength))),
      refImage: colorMatch.refImage === null || isStr(colorMatch.refImage) ? colorMatch.refImage : d.colorMatch.refImage,
    },
    aiLive: {
      direction: isEnum(aiLive.direction, ['in', 'out', 'left', 'right'] as const)
        ? aiLive.direction
        : d.aiLive.direction,
      strength: Math.min(1, Math.max(0, n(aiLive, 'strength', d.aiLive.strength))),
      durationSec: Math.min(6, Math.max(1, n(aiLive, 'durationSec', d.aiLive.durationSec))),
      fps: aiLive.fps === 12 || aiLive.fps === 24 || aiLive.fps === 30 ? aiLive.fps : d.aiLive.fps,
      parallax: Math.min(1, Math.max(0, n(aiLive, 'parallax', d.aiLive.parallax))),
    },
    gifMaker: {
      size: Math.min(512, Math.max(128, n(gifMaker, 'size', d.gifMaker.size))),
      loop: b(gifMaker, 'loop', d.gifMaker.loop),
      defaultDelayMs: Math.min(5000, Math.max(20, n(gifMaker, 'defaultDelayMs', d.gifMaker.defaultDelayMs))),
    },
    docscan: {
      corners: (() => {
        const c = obj(docscan.corners);
        const pt = (v: unknown): { x: number; y: number } | null => {
          const o = obj(v);
          const x = n(o, 'x', NaN);
          const y = n(o, 'y', NaN);
          if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
          return { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
        };
        const nw = pt(c.nw);
        const ne = pt(c.ne);
        const se = pt(c.se);
        const sw = pt(c.sw);
        return nw && ne && se && sw ? { nw, ne, se, sw } : d.docscan.corners;
      })(),
      enhance: b(docscan, 'enhance', d.docscan.enhance),
      shadowRemove: b(docscan, 'shadowRemove', d.docscan.shadowRemove),
      ratio: isEnum(docscan.ratio, ['a4', 'auto'] as const) ? docscan.ratio : d.docscan.ratio,
      format: isEnum(docscan.format, ['png', 'jpg'] as const) ? docscan.format : d.docscan.format,
    },
    defog: {
      on: b(defog, 'on', d.defog.on),
      strength: Math.min(1, Math.max(0, n(defog, 'strength', d.defog.strength))),
    },
    flash: {
      on: b(flash, 'on', d.flash.on),
      intensity: Math.min(1, Math.max(0, n(flash, 'intensity', d.flash.intensity))),
      cool: Math.min(1, Math.max(0, n(flash, 'cool', d.flash.cool))),
    },
    wallpaper: {
      sizeId: isEnum(
        wallpaper.sizeId,
        ['iphone', 'fhd', 'fhdplus', 'qhd', 'iphone14promax', 'iphonese', 'galaxys24', 'qhd169', 'ipadpro129', 'ipadair11', 'galaxytabs9', 'ipadpro13m4', 'ipadpro11m4', 'galaxytabs9plus', 'galaxytabs9ultra', 'ipadpro11old', 'iphone17', 'galaxys25ultra', 'iphone17promax', 'ipadmini7', 'galaxyzfold7cover', 'iphoneair', 'pixel9proxl', 'oneplus13', 'pixel9pro', 'iphone15', 'pixel9', 'iphone14plus', 'galaxys23ultra', 'iphone11', 'iphonex', 'iphonexsmax', 'galaxyzfold6cover'] as const,
      )
        ? wallpaper.sizeId
        : d.wallpaper.sizeId,
      fit: isEnum(wallpaper.fit, ['fill', 'fit-blur', 'fit-color'] as const) ? wallpaper.fit : d.wallpaper.fit,
      bgColor:
        typeof wallpaper.bgColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(wallpaper.bgColor)
          ? wallpaper.bgColor
          : d.wallpaper.bgColor,
      blur: Math.min(64, Math.max(0, n(wallpaper, 'blur', d.wallpaper.blur))),
      // V43 (F7): mẫu nền lạ → về 'none' (giữ hành vi V41).
      bgPresetId: isEnum(
        wallpaper.bgPresetId,
        ['none', 'solid-rose', 'solid-mint', 'gradient-sunset', 'gradient-ocean', 'gradient-dusk', 'blur-dark', 'blur-light'] as const,
      )
        ? wallpaper.bgPresetId
        : d.wallpaper.bgPresetId,
      showSafeArea: b(wallpaper, 'showSafeArea', d.wallpaper.showSafeArea),
      exportSafeArea: b(wallpaper, 'exportSafeArea', d.wallpaper.exportSafeArea),
    },
    design: {
      layout: isEnum(design.layout, ['quote', 'portrait', 'promo', 'sale', 'greeting', 'showcase', 'birthday', 'travel', 'cafe', 'thanks', 'newyear', 'album', 'flash', 'photobooth', 'beforeafter', 'ninegrid', 'longstrip', 'diptych', 'quadgrid', 'freestyle', 'sixgrid', 'idsheet'] as const)
        ? design.layout
        : d.design.layout,
      title: isStr(design.title) ? design.title.slice(0, 120) : d.design.title,
      subtitle: isStr(design.subtitle) ? design.subtitle.slice(0, 120) : d.design.subtitle,
      bgId: isStr(design.bgId) ? design.bgId : d.design.bgId,
      fontId: isEnum(design.fontId, ['sans', 'serif', 'mono'] as const)
        ? design.fontId
        : d.design.fontId,
      saleText: isStr(design.saleText) ? design.saleText.slice(0, 30) : d.design.saleText,
      saleShape: isEnum(design.saleShape, ['circle', 'square', 'ribbon'] as const)
        ? design.saleShape
        : d.design.saleShape,
      saleCorner: isEnum(design.saleCorner, ['tl', 'tr', 'bl', 'br'] as const)
        ? design.saleCorner
        : d.design.saleCorner,
    },
    // Vòng 41 (F9): danh sách lệnh trợ lý AI — chỉ giữ mục đúng enum + strength
    // số 0..1, tối đa 20 lệnh (chống bản ghi phình); mục lạ thì bỏ.
    aiassist: {
      commands: (() => {
        const rawList = aiassist.commands;
        if (!Array.isArray(rawList)) return d.aiassist.commands;
        const out: AiAssistApplied[] = [];
        for (const item of rawList) {
          if (!isObj(item)) continue;
          if (!isEnum(item.cmd, ['brighten', 'blurOutside', 'saturate', 'smooth', 'erase'] as const)) continue;
          out.push({
            cmd: item.cmd,
            strength: Math.min(1, Math.max(0, n(item, 'strength', 1))),
          });
          if (out.length >= 20) break;
        }
        return out;
      })(),
    },
    // VÒNG 42 (F5) — Thay chữ: bản ghi cũ không có field này → [] (tương thích ngược).
    textReplacements: normalizeTextReplacements(raw.textReplacements),
    // Vòng 42 (F1): vùng khảm che — bản ghi cũ (không có field) → mặc
    // định rỗng, vẫn mở được. Mục sai kiểu / toạ độ NaN → bỏ; toạ độ kẹp
    // 0..1, w/h kẹp tối thiểu 0.001; shape lạ → 'rect'; block kẹp 8..64;
    // tối đa 50 vùng (chống bản ghi phình).
    // VÒNG 43 (F5): shape thêm 'triangle' | 'free'; vùng đa giác giữ
    // `points` (tối đa 64 đỉnh, mỗi đỉnh kẹp 0..1, điểm hỏng thì bỏ).
    // Đa giác thiếu points / còn < 3 điểm hợp lệ → suy ra từ bbox
    // (tam giác nội tiếp: đỉnh trên-giữa + 2 góc dưới; free: 4 góc bbox).
    mosaicTool: {
      regions: (() => {
        const rawList = mosaicTool.regions;
        if (!Array.isArray(rawList)) return d.mosaicTool.regions;
        const out: MosaicRegion[] = [];
        for (const item of rawList) {
          if (!isObj(item)) continue;
          if (!isStr(item.id) || item.id.length === 0) continue;
          if (!isNum(item.x) || !isNum(item.y) || !isNum(item.w) || !isNum(item.h)) continue;
          const x = Math.min(1, Math.max(0, item.x));
          const y = Math.min(1, Math.max(0, item.y));
          const w = Math.min(1, Math.max(0.001, item.w));
          const h = Math.min(1, Math.max(0.001, item.h));
          const shape: MosaicShape = isEnum(item.shape, ['rect', 'ellipse', 'triangle', 'free'] as const)
            ? (item.shape as MosaicShape)
            : 'rect';
          const region: MosaicRegion = {
            id: item.id,
            x,
            y,
            w,
            h,
            shape,
            block: Math.min(64, Math.max(8, n(item, 'block', 16))),
          };
          if (shape === 'triangle' || shape === 'free') {
            const rawPts = (item as { points?: unknown }).points;
            let pts: { x: number; y: number }[] = [];
            if (Array.isArray(rawPts)) {
              for (const p of rawPts) {
                if (!isObj(p) || !isNum(p.x) || !isNum(p.y)) continue;
                pts.push({ x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) });
                if (pts.length >= 64) break;
              }
            }
            if (pts.length < 3) {
              pts =
                shape === 'triangle'
                  ? [
                      { x: x + w / 2, y },
                      { x, y: y + h },
                      { x: x + w, y: y + h },
                    ]
                  : [
                      { x, y },
                      { x: x + w, y },
                      { x: x + w, y: y + h },
                      { x, y: y + h },
                    ];
            }
            region.points = pts;
          }
          out.push(region);
          if (out.length >= 50) break;
        }
        return out;
      })(),
      shape: isEnum(mosaicTool.shape, ['rect', 'ellipse', 'triangle', 'free'] as const)
        ? mosaicTool.shape
        : d.mosaicTool.shape,
      block: Math.min(64, Math.max(8, n(mosaicTool, 'block', d.mosaicTool.block))),
    },
  };
}
