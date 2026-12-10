/* Registry tool/panel của Editor — data-driven.
 *
 * VÒNG 1: tách danh sách tool ra khỏi Editor.tsx để các vòng sau thêm tool mới
 * chỉ bằng cách: (1) thêm file panel mới (vd src/components/tools/panels/HairPanel.tsx),
 * (2) thêm 1 dòng đăng ký ở TOOLS bên dưới (panel: HairPanel, hidden: false).
 * Không sửa chung khối JSX trong Editor.tsx nữa.
 *
 * Quy ước:
 * - Tool có `hidden: true` đã đăng ký sẵn "chỗ" cho vòng sau nhưng chưa hiện trên
 *   thanh công cụ và chưa có panel (panel: null). Editor chỉ render tool visible.
 * - Tool có `panel` riêng thì Panel dispatcher trong Editor.tsx render panel đó;
 *   tool chưa có panel riêng thì rơi về LegacyPanel (chuỗi if cũ trong Editor.tsx).
 * - `flag` là tên feature flag trong store (xem src/lib/store.tsx): tool bị tắt flag
 *   thì bấm vào hiện toast "Tính năng đang tạm tắt".
 * - `needsLandmarks`: tool cần phân tích khuôn mặt (MediaPipe) khi được mở.
 */
import {
  Aperture,
  BadgeCheck,
  BookOpen,
  Bot,
  Brush,
  Camera,
  Clapperboard,
  CloudFog,
  Copy,
  CreditCard,
  Crop,
  Droplets,
  Eraser,
  Expand,
  Film,
  Flashlight,
  Frame,
  Grid2x2,
  Grid3x3,
  Image as ImageIcon,
  ImagePlay,
  Layers,
  LayoutTemplate,
  MousePointerClick,
  ListVideo,
  Palette,
  Pencil,
  PersonStanding,
  Pipette,
  Rows3,
  Replace,
  Scan,
  Scissors,
  SlidersHorizontal,
  Smartphone,
  Smile,
  Sparkles,
  Stamp,
  Sun,
  Type,
  Video,
  Wand2,
  Wallpaper,
  Zap,
  ZoomIn,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { EditState, OverlayItem, Point } from '../../lib/engine/types';
import type { ExportFormat, ExportQuality, ExportResult } from '../../lib/engine/export';
import type { FeatureFlags } from '../../lib/store';
import HairPanel from './panels/HairPanel';
import BodyPanel from './panels/BodyPanel';
import type { Renderer } from '../../lib/engine/render';
import FilterPanel from './panels/FilterPanel';
import AdjustPanel from './panels/AdjustPanel';
import BeautyPanel from './panels/BeautyPanel';
import ReshapePanel from './panels/ReshapePanel';
import MakeupPanel from './panels/MakeupPanel';
import type { BrushStyle, StickerAnchor } from '../../lib/engine/overlay';
import type { TextTemplateId } from '../../lib/engine/texttemplates';
import WatermarkPanel from './panels/WatermarkPanel';
import SelectPanel from './panels/SelectPanel';
import BatchPanel from './panels/BatchPanel';
import RecipesPanel from './panels/RecipesPanel';
import IDPhotoPanel from './panels/IDPhotoPanel';
import DocScanPanel from './panels/DocScanPanel';
import IPhonePanel from './panels/IPhonePanel';
import RelightPanel from './panels/RelightPanel';
import ArtPanel from './panels/ArtPanel';
import SparklePanel from './panels/SparklePanel';
import VideoFilterPanel from './panels/VideoFilterPanel';
import LivePhotoPanel from './panels/LivePhotoPanel';
import VideoRetouchPanel from './panels/VideoRetouchPanel';
import VideoEditorPanel from './panels/VideoEditorPanel';
import AIPortraitPanel from './panels/AIPortraitPanel';
import AILivePanel from './panels/AILivePanel';
import HDPanel from './panels/HDPanel';
import OutpaintPanel from './panels/OutpaintPanel';
import { installIPhoneHook } from '../../lib/engine/iphone';
import { installArtHook } from '../../lib/engine/art';
import { installRelightHook } from '../../lib/engine/relight';
import { installAIPortraitHook } from '../../lib/engine/aiportrait';
import { installSparkleHook } from '../../lib/engine/sparkle';
import { installColorMatchHook } from '../../lib/engine/colorMatch';
import ColorMatchPanel from './panels/ColorMatchPanel';
import GifMakerPanel from './panels/GifMakerPanel';
import Slice9Panel from './panels/Slice9Panel';
import LongSlicePanel from './panels/LongSlicePanel';
import LayersPanel from './panels/LayersPanel';
import { installDefogHook } from '../../lib/engine/defog';
import DefogPanel from './panels/DefogPanel';
import { installFlashHook } from '../../lib/engine/flash';
import FlashPanel from './panels/FlashPanel';
import WallpaperPanel from './panels/WallpaperPanel';
import DesignPanel from './panels/DesignPanel';
import AIAssistPanel from './panels/AIAssistPanel';
import AutoBeautifyPanel from './panels/AutoBeautifyPanel';
import OneTapPanel from './panels/OneTapPanel';
import TextReplacePanel from './panels/TextReplacePanel';
import type { TextReplaceBox } from '../../lib/engine/textreplace';
import MosaicToolPanel from './panels/MosaicToolPanel';
import PhotoboothPanel from './panels/PhotoboothPanel';

// Vòng 13 — đăng ký pass iPhone (grade + flash sau color, portrait blur trước overlays).
installIPhoneHook();
// Vòng 14 — thứ tự pass sau color: art → relight → AI portrait (càng sau càng cụ thể);
// sparkle chèn trước overlays (nằm trên mọi pass màu).
installArtHook();
installRelightHook();
installAIPortraitHook();
installSparkleHook();
// Vòng 39 (F1) — copy màu: pass sau color cuối cùng (grade cuối sau filter/art/AI portrait).
installColorMatchHook();
// Vòng 40 (F6) — khử sương: pass sau color cuối cùng (sau copy màu).
installDefogHook();
// Vòng 41 (F3) — đèn flash: pass sau color cuối cùng (sau khử sương).
installFlashHook();

/** Toàn bộ props mà một panel tool nhận được (giống props của Panel cũ). */
export interface PanelProps {
  tool: ToolKey;
  state: EditState;
  patch: (p: Partial<EditState>) => void;
  begin: () => void;
  end: () => void;
  brush: number;
  setBrush: (v: number) => void;
  filterThumbs: { id: string; url: string }[];
  applyRatio: (r: string) => void;
  textValue: string;
  setTextValue: (v: string) => void;
  textColor: string;
  setTextColor: (v: string) => void;
  drawColor: string;
  setDrawColor: (v: string) => void;
  stickerColor: string;
  setStickerColor: (v: string) => void;
  addText: () => void;
  addSticker: (shape: string, kind?: string) => void;
  /** Vòng 12: cọ vẽ tay đang chọn (Neon/Sao/Tim bay/Cầu vồng/Mosaic). */
  drawBrush: BrushStyle;
  setDrawBrush: (v: BrushStyle) => void;
  /** Vòng 12: landmarks khuôn mặt (null = chưa phân tích) để gắn sticker theo mặt. */
  landmarks: Point[] | null;
  /** Vòng 12: gắn sticker đang chọn vào vị trí trên khuôn mặt. */
  anchorSticker: (anchor: StickerAnchor) => void;
  /** Vòng 12: thêm chữ theo mẫu (bìa tạp chí / Polaroid / Retro). */
  addTextTemplate: (t: TextTemplateId) => void;
  selected: (OverlayItem & { type: 'text' | 'sticker' }) | undefined;
  updateSelected: (p: Record<string, unknown>) => void;
  faceState: string;
  /** Vòng 8 — tóc: tỉ lệ tóc tìm được (0..1), null = chưa phân tích. */
  hairCoverage?: number | null;
  /** Vòng 8 — tóc: trạng thái segmenter ('idle' | 'loading' | 'ready' | 'no-person' | 'error'). */
  hairStatus?: string;
  /** Vòng 8 — tóc: bấm để chạy phân tích tóc ngay (Editor nạp mask async). */
  requestHairAnalysis?: () => void;
  /** Vòng 10 — cắt: khoá tỉ lệ khung crop khi kéo. */
  cropLock?: boolean;
  setCropLock?: (v: boolean) => void;
  /** Vòng 10 — cắt: đang ở chế độ kéo 4 góc phối cảnh. */
  perspectiveMode?: boolean;
  setPerspectiveMode?: (v: boolean) => void;
  /** Renderer của Editor — panel Điều chỉnh dùng để phân tích ảnh (auto/natural); vòng 13: panel Ảnh ID dùng để render + xuất. */
  renderer: Renderer;
  /** Callback báo Editor bật/tắt chế độ cọ cục bộ (tool Cục bộ trong panel Điều chỉnh). */
  onLocalBrushChange?: (active: boolean) => void;
  /** Vòng 5: quét mụn tự động — Editor cung cấp; undefined = chưa hỗ trợ. */
  onAutoHeal?: () => void;
  /** VÒNG 76 (feat3) — mở tool khác từ trong panel (vd panel Làm đẹp
   *  đã tách: trỏ sang chip Xoá mụn). undefined = panel không chuyển tool. */
  onOpenTool?: (key: ToolKey) => void;
  /** Vòng 44 (F3) — Khảm: vùng đang được chọn bằng cách chạm trực tiếp
   *  lên canvas (id trong state.mosaicTool.regions; null = không chọn).
   *  Editor là nguồn thật duy nhất; panel chỉ đọc + đổi qua setter này
   *  để panel hiện đúng vùng đang chọn mà không cần mở danh sách. */
  mosaicSelectedId?: string | null;
  setMosaicSelectedId?: (id: string | null) => void;
  /** Vòng 20 — Smart Selection: mask người đã nhận diện (null = chưa có). */
  selectionMask?: import('../../lib/engine/smartSelection').SelectionMask | null;
  /** Vòng 20 — trạng thái nhận diện người ('idle' | 'loading' | 'ready' | 'no-person' | 'error'). */
  selectionStatus?: string;
  /** Vòng 20 (D13): tiến trình bake inpaint async, null = không bake. */
  eraseProgress?: { percent: number; label: string } | null;
  /** Vòng 20 — tỉ lệ người tìm được (0..1), null = chưa phân tích. */
  selectionCoverage?: number | null;
  /** Vòng 20 — bấm để chạy nhận diện người ngay (Editor nạp mask async). */
  requestSelection?: () => void;
  /** Vòng 21 — HD xem trước: canvas preview hiện tại của Editor (null = chưa có). */
  getPreviewCanvas?: () => HTMLCanvasElement | null;
  /** Vòng 41 (F8) — xuất Cắt 9 ô full-res: Editor cung cấp renderExport
   * (renderPhotoExport + mask/hairMasks/bgImage/premium đã nối sẵn, giống
   * ExportModal). undefined = panel chưa được nối đường full-res. */
  renderExport?: (format: ExportFormat, quality: ExportQuality) => Promise<ExportResult | null>;
  /** Vòng 6: chế độ cọ liquify — Editor giữ state, panel hiển thị/chuyển chế độ. */
  liquifyMode?: 'off' | 'push' | 'freeze';
  setLiquifyMode?: (m: 'off' | 'push' | 'freeze') => void;
  /** Vòng 41 (F1): chọn lớp đang sửa từ panel Lớp (đặt selectedId của Editor).
   *  undefined = panel không chọn lớp (tool cũ). */
  onSelectOverlay?: (id: string | null) => void;
  /** Vòng 40 (F7): chế độ chạm đánh dấu nốt ruồi (tool Xoá mụn). */
  moleMark?: boolean;
  setMoleMark?: (v: boolean) => void;
  liquifySize?: number;
  setLiquifySize?: (v: number) => void;
  liquifyStrength?: number;
  setLiquifyStrength?: (v: number) => void;
  /** VÒNG 42 (F5) — Thay chữ: hộp đang kéo dở trên canvas (null = không kéo).
   *  Editor cung cấp; panel chỉ hiển thị trạng thái. */
  textReplaceDraft?: TextReplaceBox | null;
  /** VÒNG 42 (F5) — Thay chữ: chỉ số mục đang chọn trong state.textReplacements. */
  textReplaceSelected?: number | null;
  /** VÒNG 42 (F5) — Thay chữ: đổi mục đang chọn (Editor giữ state). */
  selectTextReplace?: (i: number | null) => void;
}

export type ToolKey =
  | 'beauty'
  | 'autobeautify' // Vòng 42 (F2) — Làm đẹp 1 chạm (preset look)
  | 'reshape'
  | 'makeup'
  | 'filter'
  | 'adjust'
  | 'defog' // Vòng 40 (F6) — Khử sương
  | 'flash' // Vòng 41 (F3) — Đèn Flash
  | 'crop'
  | 'background'
  | 'eraser'
  | 'heal'
  | 'onetap' // Vòng 42 (F4) — Tẩy 1 chạm từng nốt
  | 'text'
  | 'textreplace' // Vòng 42 (F5) — Thay chữ (khoanh vùng → inpaint xoá → vẽ chữ mới)
  | 'sticker'
  | 'draw'
  | 'mosaictool' // Vòng 42 (F1) — Khảm che vùng riêng (pixel hoá vùng kéo)
  | 'layers' // Vòng 41 (F1) — Quản lý lớp thật (ẩn/hiện, đổi thứ tự, xoá, chọn)
  | 'frame'
  // Đăng ký trước cho các vòng sau (đang ẩn, chưa có panel):
  | 'hair' // Vòng 8 — Tóc
  | 'body' // Vòng 8 — Dáng
  | 'batch' // Vòng 13 — Hàng loạt
  | 'recipes' // Vòng 13 — Công thức
  | 'idphoto' // Vòng 13 — Ảnh ID
  | 'docscan' // Vòng 40 (F5) — Quét tài liệu (heuristic, không phải AI Meitu)
  | 'iphone' // Vòng 13 — Chế độ iPhone
  | 'relight' // Vòng 14 — Ánh sáng AI
  | 'art' // Vòng 14 — Nghệ thuật
  | 'gifmaker' // Vòng 40 (F3) — Tạo GIF
  | 'sparkle' // Vòng 14 — Hiệu ứng
  | 'videofilter' // Vòng 40 (F1) — Filter video
  | 'livephoto' // Vòng 41 (F2) — Chỉnh Live (bản gần đúng, không phải Live Photo gốc Apple)
  | 'videoretouch' // Vòng 41 (F6) — Retouch video (Low-Light / Color Boost / Noise Reduction)
  | 'videoeditor' // Vòng 42 (F7) — Video Editor (ghép clip + transitions + nhạc)
  | 'aiportrait' // Vòng 14 — Ảnh AI
  | 'ailive' // Vòng 40 — Ảnh động
  | 'hd' // Vòng 14 — UHD
  | 'outpaint' // Vòng 14 — Mở rộng
  | 'watermark' // Vòng 12 — Watermark (thêm chữ chìm)
  | 'select' // Vòng 20 — Chọn vùng (Smart Selection)
  | 'aiassist' // Vòng 41 (F9) — Trợ lý AI (bản gần đúng client)
  | 'restore' // Vòng 21 — AI phục hồi (dock ref #20: mở panel HD + toast)
  | 'colormatch' // Vòng 39 (F1) — Copy màu từ ảnh mẫu
  | 'design' // Vòng 41 (F5) — Thiết kế poster (6 bố cục tổng hợp)
  | 'slice9' // Vòng 40 (F4) — Cắt 9 ô để đăng mạng xã hội
  | 'longslice' // Vòng 42 (F6) — Cắt ảnh dài thành dải dọc
  | 'wallpaper' // Vòng 41 (F4) — Hình nền (xuất theo cỡ màn hình)
  | 'photobooth' // Vòng 56 (P2) — Photobooth (tính năng gốc Mê Ảnh: chụp/ghép khung, không phải Meitu)
  | 'camera'; // Vòng 15 — Camera

export interface ToolDef {
  key: ToolKey;
  label: string;
  icon: LucideIcon;
  /** Khóa premium: chưa premium thì bấm vào mở sheet nâng cấp. */
  premium?: boolean;
  /** Tên feature flag trong store; tắt flag thì bấm vào chỉ hiện toast. */
  flag?: keyof FeatureFlags;
  /** Ẩn khỏi thanh công cụ (đăng ký trước cho vòng sau). */
  hidden?: boolean;
  /** Cần phân tích khuôn mặt khi mở tool. */
  needsLandmarks?: boolean;
  /** Panel riêng của tool. null = chưa có, dùng LegacyPanel / chưa hiện UI. */
  panel?: ComponentType<PanelProps> | null;
}

export const TOOLS: ToolDef[] = [
  { key: 'beauty', label: 'Làm đẹp', icon: Sparkles, panel: BeautyPanel },
  // ── Vòng 42 (F2) — Làm đẹp 1 chạm: preset look (bộ giá trị slider đặt
  // sẵn, không phải AI phân tích da). Icon Droplets (giọt sương — hợp
  // look Natural Dewy) chưa dùng trong registry. Lưu ý: WandSparkles
  // KHÔNG dùng được vì trong lucide-react 1.16 nó là alias của Wand2
  // (tool heal) — cùng một component, displayName 'WandSparkles'.
  { key: 'autobeautify', label: 'Làm đẹp 1 chạm', icon: Droplets, panel: AutoBeautifyPanel },
  {
    key: 'reshape',
    label: 'Nắn mặt',
    icon: Smile,
    premium: true,
    flag: 'reshape',
    needsLandmarks: true,
    panel: ReshapePanel,
  },
  {
    key: 'makeup',
    label: 'Trang điểm',
    icon: Palette,
    premium: true,
    flag: 'makeup',
    needsLandmarks: true,
    panel: MakeupPanel,
  },
  { key: 'filter', label: 'Bộ Lọc', icon: Layers, panel: FilterPanel },
  { key: 'adjust', label: 'Điều chỉnh', icon: SlidersHorizontal, panel: AdjustPanel },
  // ── Vòng 40 (F6) — Khử sương (dark-channel prior client, không phải AI Meitu) ──
  { key: 'defog', label: 'Khử sương', icon: CloudFog, panel: DefogPanel },
  // ── Vòng 41 (F3) — Đèn Flash (hiệu ứng flash bằng relight, bản gần đúng) ──
  { key: 'flash', label: 'Đèn Flash', icon: Flashlight, needsLandmarks: true, panel: FlashPanel },
  { key: 'crop', label: 'Chỉnh sửa', icon: Crop },
  // ── Vòng 40 (F4) — Cắt 9 ô để đăng mạng xã hội (lưới 3×3, xuất .zip) ──
  { key: 'slice9', label: 'Cắt 9 ô', icon: Grid3x3, panel: Slice9Panel },
  // ── Vòng 42 (F6) — Cắt ảnh dài thành dải dọc (2–10 dải hoặc cao tối đa mỗi dải, xuất .zip) ──
  { key: 'longslice', label: 'Cắt ảnh dài', icon: Rows3, panel: LongSlicePanel },
  { key: 'heal', label: 'Xoá mụn', icon: Wand2 },
  // ── Vòng 42 (F4) — Tẩy 1 chạm từng nốt (Meitu W O1/O2, What's New
  // v12.23.5): chạm vào 1 nốt thì chỉ nốt đó bị tẩy bằng inpaint từ da
  // xung quanh (không phải AI), tôn trọng Giữ nốt ruồi (V40/V41). ──
  { key: 'onetap', label: 'Tẩy 1 chạm', icon: MousePointerClick, panel: OneTapPanel },
  { key: 'background', label: 'Tách nền', icon: ImageIcon, premium: true, flag: 'background' },
  { key: 'eraser', label: 'Tẩy', icon: Eraser, premium: true, flag: 'objectRemove' },
  { key: 'text', label: 'Văn bản', icon: Type },
  // ── Vòng 42 (F5) — Thay chữ: khoanh vùng chữ cũ → inpaint xoá → gõ chữ
  // mới vẽ đè đúng ô (font có thể khác font gốc — xem textreplace.ts). ──
  { key: 'textreplace', label: 'Thay chữ', icon: Replace, panel: TextReplacePanel },
  { key: 'sticker', label: 'Nhãn Dán', icon: Stamp, needsLandmarks: true },
  { key: 'draw', label: 'Vẽ', icon: Pencil },
  // ── Vòng 42 (F1) — Khảm che vùng: kéo hình chữ nhật trên canvas để
  // pixel hoá vùng đó (khác cọ Mosaic trong overlay.ts). Icon Grid2x2
  // (lưới ô vuông) chưa dùng trong registry.
  { key: 'mosaictool', label: 'Khảm', icon: Grid2x2, panel: MosaicToolPanel },
  // ── Vòng 41 (F1) — Quản lý lớp thật: danh sách lớp overlay + ẩn/hiện,
  // đổi thứ tự vẽ, xoá, chạm chọn lớp đang sửa. Icon Layers ở đây là TOOL
  // (khác nút Layers xem Trước/sau dưới canvas trong Editor.tsx — giữ nguyên).
  { key: 'layers', label: 'Lớp', icon: Layers, panel: LayersPanel },
  { key: 'frame', label: 'Khung', icon: Frame },
  // ── Vòng 8 — Tóc + Dáng (panel riêng, hiện trên thanh công cụ) ──
  { key: 'hair', label: 'Tóc', icon: Scissors, needsLandmarks: true, panel: HairPanel },
  { key: 'body', label: 'Dáng', icon: PersonStanding, needsLandmarks: true, panel: BodyPanel },
  // ── Đăng ký trước, đang ẩn — các vòng sau điền panel + bỏ hidden ──
  { key: 'batch', label: 'Hàng loạt', icon: Copy, panel: BatchPanel },
  { key: 'recipes', label: 'Mẫu', icon: BookOpen, panel: RecipesPanel },
  // ── Vòng 41 (F4) — Hình nền: xuất ảnh theo cỡ màn hình (iPhone / Full HD / QHD+) ──
  { key: 'wallpaper', label: 'Hình Nền', icon: Wallpaper, panel: WallpaperPanel },
  { key: 'idphoto', label: 'Ảnh ID', icon: CreditCard, needsLandmarks: true, panel: IDPhotoPanel },
  // ── Vòng 40 (F5) — Quét tài liệu: phát hiện 4 góc bằng heuristic +
  // warp phối cảnh + tăng chất lượng scan (bản gần đúng, không phải AI Meitu).
  { key: 'docscan', label: 'Quét tài liệu', icon: Scan, panel: DocScanPanel },
  { key: 'iphone', label: 'iPhone', icon: Smartphone, needsLandmarks: true, panel: IPhonePanel },
  { key: 'relight', label: 'Ánh sáng AI', icon: Sun, needsLandmarks: true, panel: RelightPanel },
  { key: 'art', label: 'Nghệ thuật', icon: Brush, panel: ArtPanel },
  // ── Vòng 40 (F3) — Tạo GIF từ ảnh trên máy (encoder GIF89a client) ──
  { key: 'gifmaker', label: 'Tạo GIF', icon: Film, panel: GifMakerPanel },
  { key: 'sparkle', label: 'Hiệu ứng', icon: Zap, panel: SparklePanel },
  // ── Vòng 40 (F1) — Filter video (preset ảnh tĩnh áp từng khung hình, xuất MediaRecorder) ──
  { key: 'videofilter', label: 'Filter video', icon: Clapperboard, panel: VideoFilterPanel },
  // ── Vòng 41 (F2) — Chỉnh Live: key frame + clip ≤3s quanh key frame (bản gần đúng,
  // không ghi lại định dạng Live Photo gốc của Apple) ──
  { key: 'livephoto', label: 'Chỉnh Live', icon: ImagePlay, panel: LivePhotoPanel },
  // ── Vòng 41 (F6) — Retouch video (Low-Light Fix / Color Boost / Noise Reduction, từng khung hình) ──
  { key: 'videoretouch', label: 'Retouch video', icon: Video, panel: VideoRetouchPanel },
  // ── Vòng 42 (F7) — Video Editor: ghép 2–3 clip + transitions (dissolve/wipe/slide)
  // + nhạc nền do người dùng tải lên (bản gần đúng client, chữ động từ V43 F1) ──
  { key: 'videoeditor', label: 'Video Editor', icon: ListVideo, panel: VideoEditorPanel },
  { key: 'aiportrait', label: 'Ảnh AI', icon: Sparkles, needsLandmarks: true, panel: AIPortraitPanel },
  { key: 'ailive', label: 'Ảnh động', icon: Film, panel: AILivePanel },
  { key: 'hd', label: 'UHD', icon: ZoomIn, panel: HDPanel },
  // ── Vòng 21 — AI phục hồi (dock ref #20): không có engine phục hồi riêng,
  // mở panel UHD đã có + toast nói rõ (đúng hành vi ref ToolDock.tsx).
  { key: 'restore', label: 'AI phục hồi', icon: Sparkles, panel: HDPanel },
  { key: 'outpaint', label: 'Mở rộng', icon: Expand, panel: OutpaintPanel },
  { key: 'watermark', label: 'Dấu chìm', icon: BadgeCheck, panel: WatermarkPanel },
  // ── Vòng 20 — Chọn vùng (Smart Selection) ──
  { key: 'select', label: 'Chọn vùng', icon: Scan, panel: SelectPanel },
  // ── Vòng 41 (F9) — Trợ lý AI: khoanh vùng → menu lệnh có sẵn (bản gần đúng
  // client, không phải AI hiểu lệnh chữ như Meitu — cần server) ──
  { key: 'aiassist', label: 'Trợ lý AI', icon: Bot, panel: AIAssistPanel },
  // ── Vòng 39 (F1) — Copy màu từ ảnh mẫu (histogram matching client) ──
  { key: 'colormatch', label: 'Copy màu', icon: Pipette, panel: ColorMatchPanel },
  // ── Vòng 41 (F5) — Thiết kế poster: 6 bố cục tổng hợp (không phải mẫu gốc Meitu) ──
  { key: 'design', label: 'Thiết kế', icon: LayoutTemplate, panel: DesignPanel },
  // ── Vòng 56 (P2) — Photobooth: chụp camera / tải ảnh, 4 bố cục,
  // 15 khung, 12 filter, caption, xuất PNG (tính năng gốc Mê Ảnh,
  // port từ artifact photobooth — không phải Meitu, công cụ free).
  // Icon Aperture (ống kính) chưa dùng trong registry, không phải
  // alias của icon nào khác (đã kiểm tra Aperture !== Camera).
  { key: 'photobooth', label: 'Photobooth', icon: Aperture, panel: PhotoboothPanel },
  { key: 'camera', label: 'Camera', icon: Camera, hidden: true, panel: null },
];

export function getTool(key: ToolKey | null | undefined): ToolDef | undefined {
  if (!key) return undefined;
  return TOOLS.find((t) => t.key === key);
}

/** Tool hiện trên thanh công cụ (bỏ các tool đang ẩn). */
export function visibleTools(): ToolDef[] {
  return TOOLS.filter((t) => !t.hidden);
}
