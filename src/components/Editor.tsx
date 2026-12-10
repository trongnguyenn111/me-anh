import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Columns2,
  Download,
  EllipsisVertical,
  IdCard,
  Layers,
  LayoutTemplate,
  Lock,
  Orbit,
  Redo2,
  Save,
  SmilePlus,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { BeautyFaceIcon } from './meitu-icons';
import type { EditState, OverlayItem, MosaicRegion } from '../lib/engine/types';
import { defaultState, normalizeState } from '../lib/engine/types';
import {
  EYESHADOW_COLORS,
  BLUSH_COLORS,
  FILTERS,
  FRAMES,
  LIP_COLORS,
  MAKEUP_COMBOS,
  STICKERS,
} from '../lib/engine/presets';
import { TEMPLATE_DEFS } from '../lib/engine/templates';
import { BRUSH_STYLES, anchorStickerToFace, type BrushStyle, type StickerAnchor, type StickerKind } from '../lib/engine/overlay';
import { TEXT_TEMPLATES, textTemplateDefault, type TextTemplateId } from '../lib/engine/texttemplates';
import { applyColorPass, detectBlemishes, toggleMoleMark, excludeMoleSpots } from '../lib/engine/pixels';
import { toggleOneTapSpot, toggleOneTapObject } from '../lib/engine/onetap'; // Vòng 42 (F4): tẩy 1 chạm từng nốt; Vòng 43 (F6): + xoá vật 1 chạm
import { createEraseBakeCache, transformLandmarks, type Renderer, type PersonMaskData } from '../lib/engine/render';
import { getHairPersonMasks, warmupAllModels } from '../lib/engine/landmarks';
/* VÒNG 20: Smart Selection — mask người + edit vùng chọn. */
import {
  maskCoverage as selectionCoverageOf,
  preloadSmartSelection,
  segmentPerson,
  type SelectionMask,
} from '../lib/engine/smartSelection';
/* VÒNG 10: kéo khung crop + phối cảnh trên canvas. */
import {
  basePointToDisplay,
  clampCropRect,
  displayPointToBase,
  type CropRect,
} from '../lib/engine/crop';
import {
  getHairSegmenterStatus,
  hairCoverage as hairCoverageOf,
  upscaleMask,
  type PersonMasks,
} from '../lib/engine/hair';
import type { Point } from '../lib/engine/types';
import { canvasToBlob, downloadBlob, openForSave, scaleCanvas } from '../lib/image';
import { ExportModal } from './ExportModal';
import { useSliderUndo } from './tools/panels/shared'; // VÒNG 76 (feat): undo cho Slider nội bộ
import { renderPhotoExport } from '../lib/engine/export';
import type { ExportFormat, ExportQuality, ExportResult } from '../lib/engine/export';
/* VÒNG 39 (F1): cache thống kê ảnh mẫu để render hook dùng. */
import { ensureReferenceStatsCached } from '../lib/engine/colorMatch';
import {
  dragRectToRegion,
  triangleFromDrag,
  pointsToRegion,
  thinFreehand,
  hitTestMosaicRegion,
  moveMosaicRegion,
  resolveMosaicTap,
  isMosaicCloseTap,
  mosaicBarPlacement,
  mosaicButtonIntersectsRegion,
  mosaicCollapsedBarPlacement,
  mosaicCollapsedBarPlacementWithOutside,
  mosaicCollapsedBarOverlapPlacement,
  mosaicClampRectToVisibleStage,
  mosaicClampBarDisplayRect,
  type MosaicStageMargins,
  type MosaicVisibleStage,
  resolveMosaicPausedGesture,
  clampBlock,
  MOSAIC_MIN_TAP_DIST,
  MOSAIC_MAX_POINTS,
  MOSAIC_MOVE_TAP_DIST,
} from '../lib/engine/mosaicTool';
/* VÒNG 43 (F3): mục thay chữ mới lấy mặc định từ DEFAULT_TEXT_REPLACE_ITEM. */
import { DEFAULT_TEXT_REPLACE_ITEM } from '../lib/engine/textreplace';
import { edits as editsApi, type EditRecord } from '../lib/api';
import { useApp } from '../lib/store';
import AuthScreen from '../screens/AuthScreen';
import Pricing from '../screens/Pricing';
/* Registry tool/panel data-driven (vòng 1): thêm tool mới = thêm file panel +
 * 1 dòng đăng ký trong src/components/tools/registry.ts, không sửa khối JSX này. */
import {
  getTool,
  type PanelProps,
  type ToolDef,
  type ToolKey,
} from './tools/registry';
/* VÒNG 76 (feat3) — dải chip kiểu Meitu: phân tầng Tự động / Thủ công
 * cho các tool đã có (toolStrip.ts thuần, không thêm tool mới). */
import { stripChipKeys, toolTier, type ToolTier } from './tools/toolStrip';

export type { ToolKey } from './tools/registry';

const PREVIEW_MAX = 1080;
const PREVIEW_FAST = 430;

interface Props {
  renderer: Renderer;
  initial?: EditState;
  existing?: EditRecord | null;
  onClose: () => void;
  onSaved: () => void;
  startTool?: ToolKey | null;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const EDITOR_CATEGORIES = [
  { key: 'fx', label: 'Hiệu ứng', icon: Sparkles, tools: ['sparkle', 'art', 'gifmaker', 'filter', 'colormatch', 'videofilter', 'videoretouch', 'videoeditor', 'defog', 'flash'] },
  { key: 'ai', label: 'Ảnh AI', icon: Orbit, tools: ['aiportrait', 'ailive', 'relight', 'outpaint', 'livephoto', 'aiassist'] },
  { key: 'tpl', label: 'Mẫu', icon: LayoutTemplate, tools: ['recipes', 'wallpaper', 'design', 'frame', 'text', 'textreplace', 'sticker', 'draw', 'mosaictool', 'watermark', 'layers', 'photobooth'] },
  { key: 'uhd', label: 'UHD', icon: null, tools: ['hd'] },
  { key: 'restore', label: 'AI phục hồi', icon: SmilePlus, tools: ['restore'] },
  { key: 'id', label: 'Ảnh ID', icon: IdCard, tools: ['idphoto', 'docscan'] },
  {
    key: 'beauty',
    label: 'Làm đẹp',
    icon: BeautyFaceIcon,
    tools: ['beauty', 'autobeautify', 'reshape', 'makeup', 'hair', 'body', 'heal', 'onetap', 'adjust', 'crop', 'slice9', 'longslice', 'background', 'eraser', 'select', 'iphone', 'batch'],
  },
] as const;

export default function Editor({
  renderer,
  initial,
  existing,
  onClose,
  onSaved,
  startTool,
}: Props) {
  const { user, isPremium, flag, freeSaveLimit, revalidatePremium } = useApp();
  const [state, setState] = useState<EditState>(initial ? normalizeState(initial) : defaultState());
  const [tool, setTool] = useState<ToolKey | null>(startTool || null);
  const [undoStack, setUndoStack] = useState<EditState[]>([]);
  const [redoStack, setRedoStack] = useState<EditState[]>([]);
  const [mask, setMask] = useState<PersonMaskData | null>(null);
  const [maskBusy, setMaskBusy] = useState(false);
  /* ── VÒNG 8: mask tóc/người (multiclass) cho nhuộm tóc + dáng ── */
  const [hairMasks, setHairMasks] = useState<PersonMasks | null>(null);
  const [hairStatus, setHairStatus] = useState('idle');
  const [hairCoverage, setHairCoverage] = useState<number | null>(null);
  const [hairReq, setHairReq] = useState(0);
  const requestHairAnalysis = () => setHairReq((n) => n + 1);
  /* ── VÒNG 20: Smart Selection — mask người + trạng thái nhận diện ── */
  const [selectionMask, setSelectionMask] = useState<SelectionMask | null>(null);
  const [selectionStatus, setSelectionStatus] = useState('idle');
  const [selectionCoverage, setSelectionCoverage] = useState<number | null>(null);
  const [selectionReq, setSelectionReq] = useState(0);
  const requestSelection = () => setSelectionReq((n) => n + 1);
  const selectionKeyRef = useRef('');
  /* ── VÒNG 20 (D13): bake inpaint async — progress + re-render khi xong ── */
  const eraseCacheRef = useRef(createEraseBakeCache());
  const [eraseProgress, setEraseProgress] = useState<{ percent: number; label: string } | null>(null);
  const [eraseBump, setEraseBump] = useState(0);
  /* ── VÒNG 20: kéo vùng chọn trực tiếp trên canvas (mode Di chuyển) ── */
  const selectDrag = useRef<{ startX: number; startY: number; baseDx: number; baseDy: number } | null>(null);
  // VÒNG 21 (D18) — kéo orb Relight trực tiếp trên canvas.
  const relightDrag = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null);
  /* VÒNG 42 (F1): kéo tạo vùng khảm — điểm bắt đầu + khung nháp hiển thị
   * khi đang kéo (chưa commit vào state; commit ở onCanvasUp). */
  const mosaicDrag = useRef<{ startX: number; startY: number; endX: number; endY: number } | null>(null);
  const [mosaicDraft, setMosaicDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  /* VÒNG 43 (F5): cử chỉ chạm/kéo cho vùng Tam giác + Tự do.
   * gesture = 1 lần chạm-xuống → thả: nếu di chuyển đủ xa thì là kéo
   * đường bao tự do (thu thập điểm theo đường kéo); nếu chỉ chạm thì là
   * 1 điểm đa giác (tam giác đủ 3 điểm thì commit; tự do chạm gần điểm
   * đầu để khép, hoặc bấm “Hoàn tất đa giác”). Điểm nháp hiển thị qua
   * mosaicPolyDraft (chưa commit vào state). */
  const mosaicGesture = useRef<{
    start: { x: number; y: number };
    points: { x: number; y: number }[];
    moved: boolean;
    /* VÒNG 47 (F5): cử chỉ bắt đầu gần điểm đầu khi đang tạm dừng —
     * ứng viên khép (tap thì khép, kéo ≥ 0,01 thì dời vùng thay vì
     * khép — resolveMosaicPausedGesture phân biệt ở onCanvasMove). */
    pausedClose?: boolean;
  } | null>(null);
  // Điểm đa giác đã chạm dồn qua nhiều lần chạm (tam giác: đủ 3 thì
  // commit; tự do: chạm gần điểm đầu để khép, hoặc nút Hoàn tất).
  const mosaicTapPoints = useRef<{ x: number; y: number }[]>([]);
  const [mosaicPolyDraft, setMosaicPolyDraft] = useState<{
    points: { x: number; y: number }[];
    freehand: boolean;
  } | null>(null);
  /* VÒNG 44 (F3): vùng khảm đang được CHỌN bằng cách chạm trực tiếp lên
   * canvas (id trong state.mosaicTool.regions; null = không chọn vùng
   * nào). Đồng bộ với panel qua props mosaicSelectedId — panel hiện đúng
   * vùng đang chọn để sửa/xoá mà không cần mở danh sách. Highlight chỉ
   * là lớp phủ UI, không đổi pixel đã pixel hoá. */
  const [mosaicSelectedId, setMosaicSelectedId] = useState<string | null>(null);
  const mosaicSelected =
    (state.mosaicTool?.regions ?? []).find((r) => r.id === mosaicSelectedId) ?? null;
  /* VÒNG 45 (F7): TẠM DỪNG vẽ đa giác dở — chạm vào vùng đã có khi đang
   * vẽ dở thì chọn vùng đó + tạm dừng (điểm đã chạm được giữ trong
   * mosaicTapPoints); bấm “Tiếp tục vẽ” để quay lại, lần chạm sau đó
   * được tính là điểm đa giác dù nằm trong vùng (resumeOnce bỏ qua
   * hit-test 1 lần — đường duy nhất để đặt điểm đa giác mới vào trong
   * vùng đã có). Kéo-thả vùng đã chọn: mosaicMoveDrag giữ vùng gốc +
   * điểm bắt đầu kéo; kéo < 0.01 thì tính là chạm-chọn, không dời vùng. */
  const [mosaicPaused, setMosaicPaused] = useState(false);
  const mosaicResumeOnce = useRef(false);
  /* VÒNG 46 (F5): chiều cao thật của thanh tác vụ nổi theo % chiều
   * cao stage (đo bằng offsetHeight/clientHeight, mặc định 0,085 như
   * V44) — mosaicBarPlacement dùng số này để đặt thanh trên/dưới vùng
   * sao cho không phủ lên vùng; đo lại khi chọn vùng khác / stage
   * đổi cỡ (ResizeObserver trên canvas + thanh). */
  const mosaicBarRef = useRef<HTMLDivElement>(null);
  const [mosaicBarH, setMosaicBarH] = useState(0.085);
  /* VÒNG 48 (F5): cỡ stage theo pixel (đo bằng canvas.clientWidth/
   * Height) — nút `⋯` thu gọn cao/rộng cố định 28px nên cỡ thật của
   * nút theo % stage là 28 / cỡ stage; mosaicCollapsedBarPlacement
   * dùng số này (không dùng chiều cao thanh đầy đủ — thanh cao hơn
   * nút nên V47 không bao giờ đặt được nút vào khe dọc khi vùng phủ
   * kín ngang). Đo cỡ stage NGAY CẢ khi thanh đang thu gọn (cỡ canvas
   * không phụ thuộc thanh nên không gây lật quyết định như đo chiều
   * cao thanh); chưa đo được thì dùng chiều cao thanh đầy đủ làm chặn
   * trên an toàn cho nút.
   * VÒNG 49 (F5): nút có thể THU NHỎ xuống 16px (mosaicCollapsed-
   * BarPlacementSized) khi vùng quá kín — cỡ render lấy từ btnH/btnW
   * placement trả về (× cỡ stage) nên luôn bằng cỡ tính toán. */
  const [mosaicStagePx, setMosaicStagePx] = useState<{ w: number; h: number } | null>(null);
  /* VÒNG 50 (F5): lề letterbox quanh stage theo pixel LAYOUT (chưa nhân
   * zoom) — khoảng trống giữa mép stage và mép container chứa nó; nút
   * `⋯` đặt NGOÀI stage khi trong stage không còn chỗ nào không giao
   * vùng (690 case V49). Đo bằng effect riêng dưới đây (sau khai báo
   * zoom/pan — effect phụ thuộc zoom/pan vì transform đổi lề hiển thị;
   * ResizeObserver trên canvas + container đo lại khi panel/cỡ
   * viewport đổi). Chưa đo được → null, Editor giữ fallback V49. */
  const [mosaicStageMargins, setMosaicStageMargins] = useState<MosaicStageMargins | null>(null);
  /* VÒNG 52 (F5): cửa sổ stage NHÌN THẤY ĐƯỢC theo toạ độ tương đối
   * của stage (có thể < 0 / > 1 khi stage nhỏ hơn container — xem
   * MosaicVisibleStage) — dùng để kẹp nút `⋯` thu gọn (b) về trong
   * tầm bấm khi zoom to. Đo cùng effect với lề ở dưới (rect
   * stage/container đã có sẵn, chỉ thêm phép chia). Chưa đo được →
   * null, nút giữ vị trí placement như V47–V51. */
  const [mosaicStageVisible, setMosaicStageVisible] = useState<MosaicVisibleStage | null>(null);
  /* VÒNG 52 (F5): vị trí đã kẹp của thanh đầy đủ khi đang mở rộng (a)
   * — top/left theo % stage, null = chưa kẹp (dùng mosaicBarPlacement
   * như cũ). Đặt bằng effect đo rect thật sau khi mở rộng (thanh có
   * bề rộng nội dung nên không tính trước được ở render); reset về
   * null khi thu gọn/đổi vùng chọn. */
  const [mosaicExpandedBarClamp, setMosaicExpandedBarClamp] = useState<{ top: number; left: number } | null>(null);
  /* VÒNG 47 (F5): thanh nổi đang MỞ RỘNG sau khi bấm nút `⋯` thu gọn
   * (chỉ có ý nghĩa khi vùng cao gần kín stage — place.collapsed);
   * đổi vùng chọn thì thu gọn lại từ đầu. */
  const [mosaicBarExpanded, setMosaicBarExpanded] = useState(false);
  useEffect(() => {
    setMosaicBarExpanded(false);
    const canvas = canvasRef.current;
    const bar = mosaicBarRef.current;
    if (!canvas || !bar) return;
    const measure = () => {
      // VÒNG 48 (F5): ghi cỡ stage (pixel) NGAY CẢ khi thanh đang
      // thu gọn — cỡ canvas không phụ thuộc thanh nên không gây lật
      // quyết định; dùng để tính cỡ thật của nút `⋯` (28px / cỡ stage).
      const ch0 = canvas.clientHeight;
      const cw0 = canvas.clientWidth;
      if (ch0 > 0 && cw0 > 0) setMosaicStagePx({ w: cw0, h: ch0 });
      // VÒNG 47 (F5): KHÔNG đo chiều cao khi thanh đang thu gọn —
      // nút `⋯` thấp hơn thanh đầy đủ nên đo nó sẽ làm barH nhỏ đi
      // và có thể lật quyết định thu gọn liên tục (nhấp nháy); giữ
      // chiều cao thanh đầy đủ đo được lần trước (mặc định 0,085).
      if (bar.getAttribute('data-bar-collapsed') === 'true') return;
      const ch = canvas.clientHeight;
      const bh = bar.offsetHeight;
      if (ch > 0 && bh > 0) setMosaicBarH(Math.min(0.5, bh / ch));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(canvas);
    ro.observe(bar);
    return () => ro.disconnect();
  }, [mosaicSelectedId]);
  const mosaicMoveDrag = useRef<{
    id: string;
    startX: number;
    startY: number;
    base: MosaicRegion;
    moved: boolean;
  } | null>(null);
  // Đổi sang công cụ khác thì huỷ điểm nháp đang chạm dở.
  useEffect(() => {
    if (tool !== 'mosaictool') {
      mosaicGesture.current = null;
      mosaicTapPoints.current = [];
      setMosaicPolyDraft(null);
      setMosaicSelectedId(null);
      setMosaicPaused(false);
      mosaicResumeOnce.current = false;
      mosaicMoveDrag.current = null;
    }
  }, [tool]);
  const [comparePos, setComparePos] = useState(50);
  const [interacting, setInteracting] = useState(false);
  const [comparing, setComparing] = useState(false);
  /* ── VÒNG 17: pan/zoom + split curtain + modal xuất ── */
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  /* VÒNG 50 (F5): đo lề letterbox quanh stage (pixel LAYOUT, chưa nhân
   * zoom) để nút `⋯` biết có đặt được NGOÀI stage không. Stage div là
   * con của container flex (overflow-hidden); lề = hiệu rect stage −
   * rect container, chia cho zoom (rect đã nhân transform scale của
   * stage div; pan chỉ dời stage nên đã nằm trong rect). Phụ thuộc
   * tool/vùng chọn/zoom/pan (transform không kích hoạt ResizeObserver
   * nên phải đo lại khi zoom/pan đổi); ResizeObserver trên canvas +
   * container đo lại khi panel/cỡ viewport đổi (panel mọc danh sách
   * vùng làm stage co lại). Chưa đo được thì giữ null (không dùng
   * ngoài stage). */
  useEffect(() => {
    const canvas = canvasRef.current;
    const stageEl = canvas?.parentElement ?? null;
    const containerEl = stageEl?.parentElement ?? null;
    if (!canvas || !stageEl || !containerEl) return;
    const measure = () => {
      const cr = canvas.getBoundingClientRect();
      const sr = stageEl.getBoundingClientRect();
      const xr = containerEl.getBoundingClientRect();
      const z = canvas.clientWidth > 0 && cr.width > 0 ? cr.width / canvas.clientWidth : 1;
      const zoomF = Number.isFinite(z) && z > 0 ? z : 1;
      setMosaicStageMargins({
        top: Math.max(0, (sr.top - xr.top) / zoomF),
        bottom: Math.max(0, (xr.bottom - sr.bottom) / zoomF),
        left: Math.max(0, (sr.left - xr.left) / zoomF),
        right: Math.max(0, (xr.right - sr.right) / zoomF),
      });
      // VÒNG 52 (F5): cửa sổ stage nhìn thấy được (toạ độ tương đối
      // stage, KHÔNG kẹp về [0,1] — stage nhỏ hơn container thì cửa
      // sổ rộng hơn stage; nút ngoài stage vẫn nằm trong cửa sổ nên
      // không bị kẹp sai ở zoom 1). sr.height/width là cỡ stage hiển
      // thị (đã nhân zoom) nên chia trực tiếp, không chia zoomF.
      if (sr.width > 0 && sr.height > 0) {
        setMosaicStageVisible({
          top: (xr.top - sr.top) / sr.height,
          bottom: (xr.bottom - sr.top) / sr.height,
          left: (xr.left - sr.left) / sr.width,
          right: (xr.right - sr.left) / sr.width,
        });
      }
    };
    measure();
    // VÒNG 50 (F5): stage div có `transition-transform duration-100`
    // nên rect đo ngay sau khi zoom/pan đổi vẫn là giá trị ĐANG CHẠY
    // (transition chưa tới zoom mới) — đo lại sau khi transition xong
    // (transitionend + hẹn giờ 150ms dự phòng) để lề theo đúng zoom
    // mới; nếu không, lề kẹt đúng 1 bước zoom sau (đo thật ở browser
    // V50: effect chạy với zoom 4,22 mà rect đo được vẫn là zoom 3,16
    // nên nút ở ngoài stage dù mọi lề đã âm).
    const t = window.setTimeout(measure, 150);
    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.propertyName === 'transform') measure();
    };
    stageEl.addEventListener('transitionend', onTransitionEnd);
    const ro = new ResizeObserver(measure);
    ro.observe(canvas);
    ro.observe(containerEl);
    return () => {
      window.clearTimeout(t);
      stageEl.removeEventListener('transitionend', onTransitionEnd);
      ro.disconnect();
    };
  }, [tool, mosaicSelectedId, zoom, pan.x, pan.y]);
  /* VÒNG 52 (F5): kẹp thanh đầy đủ đang MỞ RỘNG (a) về trong container
   * khi zoom to — đo rect thật sau khi thanh render (bề rộng thanh
   * phụ thuộc nội dung nên render không tính trước được). Chỉ chạy
   * khi thanh đang mở rộng (place.collapsed + mosaicBarExpanded);
   * thanh đã gọn trong container thì không đặt state (moved=false)
   * nên zoom 1 không đổi gì. Đặt state chỉ khi cần dời > 1px hiển
   * thị và vị trí mới lệch > 0,0005 (tránh vòng lặp đo → đặt → đo).
   * Đo lại sau 150ms như effect lề (stage có transition-transform
   * 100ms). Thu gọn/đổi vùng thì reset clamp về null. */
  useEffect(() => {
    if (!mosaicBarExpanded || !mosaicSelected) {
      setMosaicExpandedBarClamp((prev) => (prev === null ? prev : null));
      return;
    }
    const measure = () => {
      const canvas = canvasRef.current;
      const barEl = mosaicBarRef.current;
      const stageEl = canvas?.parentElement ?? null;
      const containerEl = stageEl?.parentElement ?? null;
      if (!canvas || !barEl || !stageEl || !containerEl) return;
      if (barEl.getAttribute('data-bar-collapsed') !== 'false') return;
      const br = barEl.getBoundingClientRect();
      const sr = stageEl.getBoundingClientRect();
      const xr = containerEl.getBoundingClientRect();
      if (sr.width <= 0 || sr.height <= 0 || br.width <= 0 || br.height <= 0) return;
      const target = mosaicClampBarDisplayRect(
        { x: br.x, y: br.y, w: br.width, h: br.height },
        { x: xr.x, y: xr.y, w: xr.width, h: xr.height },
      );
      if (!target.moved) return;
      if (Math.abs(target.x - br.x) <= 1 && Math.abs(target.y - br.y) <= 1) return;
      const place = mosaicBarPlacement(mosaicSelected, mosaicBarH);
      const leftFrac = Math.min(62, Math.max(0, mosaicSelected.x * 100)) / 100;
      const curTop = mosaicExpandedBarClamp?.top ?? place.top;
      const curLeft = mosaicExpandedBarClamp?.left ?? leftFrac;
      const next = {
        top: (target.y - sr.y) / sr.height,
        left: (target.x - sr.x) / sr.width,
      };
      if (Math.abs(next.top - curTop) > 0.0005 || Math.abs(next.left - curLeft) > 0.0005) {
        setMosaicExpandedBarClamp(next);
      }
    };
    measure();
    const t = window.setTimeout(measure, 150);
    return () => window.clearTimeout(t);
  }, [mosaicBarExpanded, mosaicSelectedId, mosaicSelected, mosaicBarH, mosaicExpandedBarClamp, zoom, pan.x, pan.y]);
  const [splitCurtain, setSplitCurtain] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);
  const panPointers = useRef(new Map<number, { x: number; y: number; t?: number }>());
  const pinchRef = useRef<{ dist: number; zoom: number; panX: number; panY: number } | null>(null);
  const lastTapRef = useRef(0);
  /* V76 feat2 (NV2a): pinch phải chạy cả khi đang dùng tool vẽ (xoá mụn/
   * xoá vật) — V17 chỉ đăng ký panPointers ở nhánh rơi xuống cuối
   * onCanvasDown nên ngón thứ 2 trong tool heal/eraser lại thành 1 điểm
   * chấm mới thay vì bắt đầu pinch. downPaintRef ghi điểm chấm ở
   * pointerdown của ngón đầu để khi ngón thứ 2 xuống (bắt đầu pinch) thì
   * gỡ điểm đó — cú chấm đó thực ra là khởi đầu của cử chỉ chụm, không
   * phải xoá mụn; paintDraggedRef cho biết ngón đầu đã kéo thành nét
   * (đã kéo thì giữ các điểm đã tô, chỉ huỷ nét dở). */
  const downPaintRef = useRef<{ kind: 'heal' | 'eraser'; index: number } | null>(null);
  const paintDraggedRef = useRef(false);
  /* V76 feat2 (NV2-zoom, bổ sung): kéo 1 ngón khi đã zoom — điểm bắt đầu
   * cử chỉ + trạng thái kéo-pan. Khi zoom > 1, kéo 1 ngón trong tool vẽ
   * là kéo xem ảnh (pan), không phải tô; cú chấm nhanh (không kéo quá
   * ngưỡng) vẫn là điểm xoá. */
  const paintStartRef = useRef<{ x: number; y: number } | null>(null);
  const panDragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null);
  /* Gỡ điểm chấm ở pointerdown của ngón đầu khi cử chỉ hoá ra không phải
   * chấm (bắt đầu pinch / kéo-pan). Bản có guard: chỉ gỡ khi ngón đầu
   * chưa kéo thành nét thật (dùng cho pinch — nét đang tô dở được giữ).
   * Bản không guard: gỡ toàn bộ điểm của cử chỉ này (dùng cho kéo-pan
   * khi đã zoom — các dab nhỏ lúc đầu kéo cũng là phần của cử chỉ pan). */
  const cancelDownPaintSpot = () => {
    const d = downPaintRef.current;
    downPaintRef.current = null;
    if (!d || paintDraggedRef.current) return;
    if (d.kind === 'heal') setState((s) => ({ ...s, spots: s.spots.filter((_, i) => i !== d.index) }));
    else setState((s) => ({ ...s, erase: s.erase.filter((_, i) => i !== d.index) }));
  };
  const cancelGesturePaintSpots = () => {
    const d = downPaintRef.current;
    downPaintRef.current = null;
    if (!d) return;
    if (d.kind === 'heal') setState((s) => ({ ...s, spots: s.spots.filter((_, i) => i < d.index) }));
    else setState((s) => ({ ...s, erase: s.erase.filter((_, i) => i !== d.index) }));
  };
  /* V76 feat2 (NV2b): vòng tròn trắng ngắn tại đúng chỗ vừa chấm xoá mụn
   * (như Meitu) — phản hồi nhìn thấy ngay rằng cú chạm đã ghi, tự biến
   * mất sau ~0,5s. Chỉ là overlay UI, không đổi pixel ảnh. */
  const [healRing, setHealRing] = useState<{ x: number; y: number; r: number; key: number } | null>(null);
  const healRingTimer = useRef<number | null>(null);
  const showHealRing = (p: { x: number; y: number }) => {
    if (healRingTimer.current !== null) window.clearTimeout(healRingTimer.current);
    setHealRing({ ...p, r: brush * 0.5, key: Date.now() });
    healRingTimer.current = window.setTimeout(() => {
      setHealRing(null);
      healRingTimer.current = null;
    }, 500);
  };
  const [localBrushActive, setLocalBrushActive] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'none' | 'export' | 'upgrade'>('none');
  const [modal, setModal] = useState<'none' | 'auth' | 'pricing'>('none');
  const [faceState, setFaceState] = useState<'unknown' | 'loading' | 'ok' | 'none'>('unknown');
  const [landmarks, setLandmarks] = useState<Point[] | null>(null);
  const reshapeDrag = useRef<{ key: 'face' | 'chin' | 'eyes'; sign: number; startX: number; startY: number; base: number } | null>(null);
  // Vòng 6: cọ liquify (đẩy / khoá vùng)
  const [liquifyMode, setLiquifyMode] = useState<'off' | 'push' | 'freeze'>('off');
  const [liquifySize, setLiquifySize] = useState(0.12);
  const [liquifyStrength, setLiquifyStrength] = useState(0.7);
  const liquifyDrag = useRef<{ x: number; y: number } | null>(null);
  /* VÒNG 8: kéo đường neo dáng (eo/vai/cổ chân) trực tiếp trên canvas. */
  const bodyDrag = useRef<{ key: 'waistY' | 'ankleY' | 'shoulderY'; startY: number; base: number } | null>(null);
  const [brush, setBrush] = useState(0.03);
  /* VÒNG 40 (F7): chế độ chạm đánh dấu nốt ruồi (trong tool Xoá mụn) —
   * BẬT thì chạm lên ảnh sẽ đánh dấu/bỏ đánh dấu nốt ruồi thay vì chấm xoá. */
  const [moleMark, setMoleMark] = useState(false);
  /* VÒNG 42 (F5) — Thay chữ: kéo hình chữ nhật khoanh vùng chữ cũ.
   * textReplaceDrag giữ điểm bắt đầu + điểm hiện tại; textReplaceDraft là
   * hộp đang kéo (hiển thị viền đứt trên canvas), commit ở onCanvasUp. */
  const textReplaceDrag = useRef<{ startX: number; startY: number; curX: number; curY: number } | null>(null);
  const [textReplaceDraft, setTextReplaceDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [textReplaceSelected, setTextReplaceSelected] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const beforeRef = useRef<HTMLCanvasElement>(null);
  const snapshotRef = useRef<EditState | null>(null);
  /* VÒNG 76 (feat): stateRef — ảnh chụp mới nhất của state, đồng bộ sau
   * mỗi render (effect bên dưới) VÀ đồng bộ ngay trong patch(). Cần cho
   * end(): trước đây end() so snapshot với `state` của closure lúc render
   * — với begin()/patch()/end() đồng bộ trong 1 handler thì state chưa kịp
   * đổi nên end() tưởng không có gì thay đổi và KHÔNG đẩy mục undo nào
   * (xem chú thích V43 ở commitMosaicRegion). */
  const stateRef = useRef<EditState>(state);
  useEffect(() => {
    stateRef.current = state;
  });
  const lastPaint = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const strokeRef = useRef<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  /* ── VÒNG 9: ảnh nền riêng (đã preload) cho chế độ nền ảnh ── */
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const url = state.cutout.bgImage;
    if (!url) {
      setBgImage(null);
      return;
    }
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (alive) setBgImage(img);
    };
    img.onerror = () => {
      if (alive) setBgImage(null);
    };
    img.src = url;
    return () => {
      alive = false;
    };
  }, [state.cutout.bgImage]);

  /* ── VÒNG 39 (F1): cache thống kê ảnh mẫu cho Copy màu (mở bản ghi cũ
   *  có refImage cũng nạp lại — panel chỉ cache lúc chọn file mới). Khi
   *  cache đầy thì bump tick để preview render lại kèm copy màu. ── */
  const [colorMatchTick, setColorMatchTick] = useState(0);
  useEffect(() => {
    const url = state.colorMatch.refImage;
    if (!url) return;
    let alive = true;
    void ensureReferenceStatsCached(url).then((ok) => {
      if (alive && ok) setColorMatchTick((n) => n + 1);
    });
    return () => {
      alive = false;
    };
  }, [state.colorMatch.refImage]);

  /* ── VÒNG 9 + 15: nạp trước model AI khi mở Editor (mặt + tách nền) ── */
  useEffect(() => {
    warmupAllModels();
  }, []);
  /* VÒNG 17: hint thao tác tự mờ sau 5 giây (như ref EditorCanvas). */
  useEffect(() => {
    setShowHint(true);
    const t = window.setTimeout(() => setShowHint(false), 5000);
    return () => window.clearTimeout(t);
  }, []);

  /* ── VÒNG 10: kéo khung crop / 4 góc phối cảnh ── */
  const [cropLock, setCropLock] = useState(false);
  const [perspectiveMode, setPerspectiveMode] = useState(false);
  const cropDrag = useRef<{
    mode: 'move' | 'nw' | 'ne' | 'se' | 'sw' | 'n' | 'e' | 's' | 'w' | 'persp-nw' | 'persp-ne' | 'persp-se' | 'persp-sw';
    startBase: { x: number; y: number };
    startCrop: CropRect;
    startPersp: EditState['perspective'];
    aspect: number;
  } | null>(null);

  /** Điểm (chuẩn hoá 0..1) trong overlay canvas từ sự kiện pointer. */
  const overlayPoint = (e: React.PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    return {
      x: clamp01((e.clientX - rect.left) / rect.width),
      y: clamp01((e.clientY - rect.top) / rect.height),
    };
  };

  const cropDisplayCorners = (): [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }] => {
    const c = state.crop;
    const map = (x: number, y: number) =>
      basePointToDisplay({ x, y }, renderer.baseW, renderer.baseH, state.rotate, state.flipH, state.straighten);
    return [map(c.x, c.y), map(c.x + c.w, c.y), map(c.x + c.w, c.y + c.h), map(c.x, c.y + c.h)];
  };

  const pointInQuad = (p: { x: number; y: number }, quad: { x: number; y: number }[]): boolean => {
    // Tứ giác lồi: điểm trong khi mọi tích chéo cùng dấu.
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const a = quad[i]!;
      const b = quad[(i + 1) % 4]!;
      const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
      if (Math.abs(cross) < 1e-9) continue;
      const s = cross > 0 ? 1 : -1;
      if (sign === 0) sign = s;
      else if (sign !== s) return false;
    }
    return true;
  };

  const onCropOverlayDown = (e: React.PointerEvent) => {
    if (busyMsg) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    const p = overlayPoint(e);
    begin();
    if (perspectiveMode) {
      const corners = state.perspective;
      const order = ['nw', 'ne', 'se', 'sw'] as const;
      let best: (typeof order)[number] | null = null;
      let bestD = 0.06;
      for (const k of order) {
        const d = Math.hypot(corners[k].x - p.x, corners[k].y - p.y);
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
      if (best) {
        cropDrag.current = {
          mode: `persp-${best}` as 'persp-nw' | 'persp-ne' | 'persp-se' | 'persp-sw',
          startBase: p,
          startCrop: { ...state.crop },
          startPersp: JSON.parse(JSON.stringify(state.perspective)) as EditState['perspective'],
          aspect: 1,
        };
      }
      return;
    }
    // Hit-test tay cầm (góc/cạnh) theo tọa độ hiển thị, rồi mới tới di chuyển khung.
    const corners = cropDisplayCorners();
    const handles: { mode: 'nw' | 'ne' | 'se' | 'sw' | 'n' | 'e' | 's' | 'w'; x: number; y: number }[] = [
      { mode: 'nw', ...corners[0] },
      { mode: 'ne', ...corners[1] },
      { mode: 'se', ...corners[2] },
      { mode: 'sw', ...corners[3] },
      { mode: 'n', x: (corners[0].x + corners[1].x) / 2, y: (corners[0].y + corners[1].y) / 2 },
      { mode: 'e', x: (corners[1].x + corners[2].x) / 2, y: (corners[1].y + corners[2].y) / 2 },
      { mode: 's', x: (corners[2].x + corners[3].x) / 2, y: (corners[2].y + corners[3].y) / 2 },
      { mode: 'w', x: (corners[3].x + corners[0].x) / 2, y: (corners[3].y + corners[0].y) / 2 },
    ];
    let best: (typeof handles)[number] | null = null;
    let bestD = 0.05;
    for (const hd of handles) {
      const d = Math.hypot(hd.x - p.x, hd.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = hd;
      }
    }
    const base = displayPointToBase(p, renderer.baseW, renderer.baseH, state.rotate, state.flipH, state.straighten);
    const aspect = state.crop.w / Math.max(0.01, state.crop.h);
    if (best) {
      cropDrag.current = {
        mode: best.mode,
        startBase: base,
        startCrop: { ...state.crop },
        startPersp: JSON.parse(JSON.stringify(state.perspective)) as EditState['perspective'],
        aspect,
      };
    } else if (pointInQuad(p, corners)) {
      cropDrag.current = {
        mode: 'move',
        startBase: base,
        startCrop: { ...state.crop },
        startPersp: JSON.parse(JSON.stringify(state.perspective)) as EditState['perspective'],
        aspect,
      };
    }
  };

  const onCropOverlayMove = (e: React.PointerEvent) => {
    const d = cropDrag.current;
    if (!d || !e.buttons) return;
    const p = overlayPoint(e);
    if (d.mode.startsWith('persp-')) {
      const key = d.mode.slice(6) as 'nw' | 'ne' | 'se' | 'sw';
      setState((s2) => ({
        ...s2,
        perspective: { ...s2.perspective, [key]: { x: clamp01(p.x), y: clamp01(p.y) } },
      }));
      return;
    }
    const cur = displayPointToBase(p, renderer.baseW, renderer.baseH, state.rotate, state.flipH, state.straighten);
    const dx = cur.x - d.startBase.x;
    const dy = cur.y - d.startBase.y;
    const s = d.startCrop;
    let next: CropRect;
    if (d.mode === 'move') {
      next = { x: s.x + dx, y: s.y + dy, w: s.w, h: s.h };
    } else {
      const fixX = s.x + s.w;
      const fixY = s.y + s.h;
      let x = s.x;
      let y = s.y;
      let w = s.w;
      let h = s.h;
      if (d.mode === 'nw' || d.mode === 'sw' || d.mode === 'w') {
        w = s.w - dx;
        x = fixX - w;
      } else if (d.mode === 'ne' || d.mode === 'se' || d.mode === 'e') {
        w = s.w + dx;
      }
      if (d.mode === 'nw' || d.mode === 'ne' || d.mode === 'n') {
        h = s.h - dy;
        y = fixY - h;
      } else if (d.mode === 'sw' || d.mode === 'se' || d.mode === 's') {
        h = s.h + dy;
      }
      if (cropLock) {
        // Giữ tỉ lệ w/h (theo fraction): chỉnh h theo w với góc, w theo h với cạnh.
        if (d.mode === 'nw' || d.mode === 'ne' || d.mode === 'se' || d.mode === 'sw') {
          h = w / d.aspect;
          if (d.mode === 'nw' || d.mode === 'ne') y = fixY - h;
          if (d.mode === 'nw' || d.mode === 'sw') x = fixX - w;
        } else if (d.mode === 'e' || d.mode === 'w') {
          h = w / d.aspect;
          y = s.y + s.h / 2 - h / 2;
        } else {
          w = h * d.aspect;
          x = s.x + s.w / 2 - w / 2;
        }
      }
      next = { x, y, w, h };
    }
    const clamped = clampCropRect(next);
    patch({ crop: clamped });
  };

  const onCropOverlayUp = () => {
    cropDrag.current = null;
    end();
  };

  /* ── vẽ preview ── */
  const renderPreview = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    /* VÒNG 10: ở tool Cắt thì preview hiện TOÀN ảnh (crop tạm full) để kéo khung;
     * mask tóc/nền tạm tắt vì chúng tính theo crop thật, không khớp ảnh full. */
    const previewState = tool === 'crop' ? { ...state, crop: { x: 0, y: 0, w: 1, h: 1 } } : state;
    const out = renderer.render(previewState, {
      maxSide: interacting ? PREVIEW_FAST : PREVIEW_MAX,
      watermark: !isPremium,
      mask: tool === 'crop' ? null : mask,
      hairMasks: tool === 'crop' ? null : hairMasks,
      bgImage: tool === 'crop' ? null : bgImage,
      /* VÒNG 20: Smart Selection + bake inpaint async (chỉ preview; export dùng đường đồng bộ). */
      selectionMask: tool === 'crop' ? null : selectionMask,
      eraseCache: eraseCacheRef.current,
      onEraseProgress: (p) => {
        setEraseProgress((prev) => (prev && prev.percent === p.percent ? prev : { percent: p.percent, label: p.label }));
      },
      onEraseBaked: () => {
        setEraseProgress(null);
        setEraseBump((n) => n + 1);
      },
    });
    c.width = out.width;
    c.height = out.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(out, 0, 0);
  }, [state, tool, mask, hairMasks, bgImage, isPremium, renderer, interacting, selectionMask, eraseBump, colorMatchTick]);

  useEffect(() => {
    const t = window.setTimeout(renderPreview, 20);
    return () => window.clearTimeout(t);
  }, [renderPreview]);

  useEffect(() => {
    return () => {
      renderPreview();
    };
  }, []);

  /* ── vẽ ảnh gốc để so sánh ── */
  const renderBefore = useCallback(() => {
    const c = beforeRef.current;
    if (!c) return;
    const stage = renderer.buildStage(state, PREVIEW_MAX);
    c.width = stage.width;
    c.height = stage.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(stage, 0, 0);
  }, [renderer, state]);

  useEffect(() => {
    if (comparing) renderBefore();
  }, [comparing, renderBefore]);

  /* ── phân tích khuôn mặt khi cần (tool nào cần thì khai needsLandmarks ở registry) ── */
  useEffect(() => {
    if (!getTool(tool)?.needsLandmarks) return;
    if (faceState === 'loading' || faceState === 'ok' || faceState === 'none') return;
    setFaceState('loading');
    void renderer.analyze().then((lm) => {
      setLandmarks(lm);
      setFaceState(lm ? 'ok' : 'none');
    });
  }, [tool, faceState, renderer]);

  useEffect(() => {
    if (faceState === 'none' && getTool(tool)?.needsLandmarks) {
      showToast('Không tìm thấy khuôn mặt rõ ràng trong ảnh này');
      setFaceState('unknown');
    }
  }, [faceState, tool]);

  /* ── mask nền ── */
  const maskKey = `${state.crop.x}-${state.crop.y}-${state.crop.w}-${state.crop.h}-${state.rotate}-${state.flipH}-${state.straighten}-${state.perspective.nw.x},${state.perspective.nw.y}|${state.perspective.ne.x},${state.perspective.ne.y}|${state.perspective.se.x},${state.perspective.se.y}|${state.perspective.sw.x},${state.perspective.sw.y}`;
  const maskKeyRef = useRef('');
  useEffect(() => {
    if (!(state.bokeh.on || state.cutout.on)) return;
    if (mask && maskKeyRef.current === maskKey) return;
    setMaskBusy(true);
    const run = async () => {
      const m = await renderer.computePersonMask(state);
      maskKeyRef.current = maskKey;
      setMask(m);
      setMaskBusy(false);
      if (!m) showToast('Không tách được nền ảnh này');
    };
    void run();
  }, [state.bokeh.on, state.cutout.on, maskKey, mask, renderer]);

  /* ── VÒNG 8: mask tóc/người — chạy khi mở tool Tóc/Dáng hoặc đã bật nhuộm/dáng,
   *  hoặc khi người dùng bấm "Phân tích lại tóc" (hairReq). Cache theo maskKey. ── */
  const hairKeyRef = useRef('');
  const bodyActive =
    state.body.waist > 0.001 ||
    Math.abs(state.body.shoulder) > 0.001 ||
    state.body.height > 0.001 ||
    state.body.distort !== 0 ||
    state.body.forearm > 0.001;
  useEffect(() => {
    const needHair = tool === 'hair' || tool === 'body' || state.hair.color !== '' || bodyActive;
    if (!needHair) return;
    const runKey = `${maskKey}#${hairReq}`;
    if (hairMasks && hairKeyRef.current === runKey) return;
    setHairStatus('loading');
    const run = async () => {
      const stage = renderer.buildStage(state, 512);
      const key = `hair@${renderer.baseW}x${renderer.baseH}@${maskKey}`;
      const m = await getHairPersonMasks(stage, key);
      hairKeyRef.current = runKey;
      if (!m || !m.masks[1]) {
        setHairMasks(null);
        setHairCoverage(null);
        setHairStatus(getHairSegmenterStatus() === 'error' ? 'error' : 'no-person');
        return;
      }
      setHairMasks(m);
      setHairStatus('ready');
      const small = upscaleMask(m.masks[1], m.width, m.height, 128, 128);
      setHairCoverage(hairCoverageOf(small));
    };
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, state.hair.color, bodyActive, maskKey, hairReq, renderer]);

  /* ── VÒNG 20: Smart Selection — nhận diện người khi mở tool Chọn vùng
   *  hoặc bấm "Nhận diện" (selectionReq). Mask tính trên stage 512 theo
   *  crop/xoay hiện tại; đổi crop/xoay thì mask cũ hết hiệu lực (xoá để
   *  khỏi lệch rồi tự nhận diện lại). ── */
  const selectionReqHandledRef = useRef(0);
  useEffect(() => {
    if (tool === 'select') preloadSmartSelection();
  }, [tool]);
  useEffect(() => {
    if (selectionMask && selectionKeyRef.current !== maskKey) {
      selectionKeyRef.current = maskKey;
      setSelectionMask(null);
      setSelectionCoverage(null);
      setSelectionStatus('idle');
    }
  }, [maskKey, selectionMask]);
  useEffect(() => {
    if (tool !== 'select') return;
    const wantRun =
      selectionReq !== selectionReqHandledRef.current ||
      (selectionStatus === 'idle' && !selectionMask);
    if (!wantRun || selectionStatus === 'loading') return;
    selectionReqHandledRef.current = selectionReq;
    setSelectionStatus('loading');
    const run = async () => {
      const stage = renderer.buildStage(state, 512);
      const key = `select@${renderer.baseW}x${renderer.baseH}@${maskKey}`;
      const m = await segmentPerson(stage, key);
      selectionKeyRef.current = maskKey;
      if (!m) {
        setSelectionMask(null);
        setSelectionCoverage(null);
        setSelectionStatus('no-person');
        return;
      }
      setSelectionMask(m);
      setSelectionCoverage(selectionCoverageOf(m));
      setSelectionStatus('ready');
    };
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, selectionReq, maskKey, renderer]);

  /* ── undo / redo ── */
  /* VÒNG 76 (feat): begin() chỉ chụp khi chưa có transaction mở (1 cử chỉ
   * = tối đa 1 mục undo — begin lồng nhau không ghi đè snapshot gốc);
   * end() so với stateRef (mới nhất, kể cả patch đồng bộ trong cùng
   * handler) và không đẩy trùng mục đã ở đỉnh stack. */
  const begin = () => {
    if (snapshotRef.current) return;
    snapshotRef.current = JSON.parse(JSON.stringify(stateRef.current)) as EditState;
  };
  const end = () => {
    const snap = snapshotRef.current;
    snapshotRef.current = null;
    if (!snap) return;
    if (JSON.stringify(snap) === JSON.stringify(stateRef.current)) return;
    setUndoStack((s) => {
      if (s.length && JSON.stringify(s[s.length - 1]) === JSON.stringify(snap)) return s;
      return [...s.slice(-29), snap];
    });
    setRedoStack([]);
  };
  const undo = () => {
    // Commit trước mọi sửa đang dở (vd. kéo slider mà pointerup/cancel đều
    // mất): lần bấm ↩ này vừa lưu bước kéo vừa quay về trước lúc kéo.
    end();
    setUndoStack((s) => {
      if (!s.length) return s;
      const prev = s[s.length - 1];
      setRedoStack((r) => [...r, state]);
      setState(prev);
      return s.slice(0, -1);
    });
  };
  const redo = () => {
    end();
    setRedoStack((r) => {
      if (!r.length) return r;
      const next = r[r.length - 1];
      setUndoStack((s) => [...s, state]);
      setState(next);
      return r.slice(0, -1);
    });
  };

  /* VÒNG 76 (feat): patch() cập nhật stateRef đồng bộ để end() gọi ngay
   * sau patch trong cùng handler vẫn thấy state mới (xem stateRef). */
  const patch = (p: Partial<EditState>) => {
    stateRef.current = { ...stateRef.current, ...p };
    setState((s) => ({ ...s, ...p }));
  };

  /* ── chọn công cụ (khoá premium / feature flag theo registry) ── */
  const handleAutoHeal = () => {
    if (!landmarks) {
      showToast('Chưa phân tích được khuôn mặt');
      return;
    }
    const stage = renderer.buildStage(state, 640);
    const sctx = stage.getContext('2d', { willReadFrequently: true });
    if (!sctx) return;
    const img = sctx.getImageData(0, 0, stage.width, stage.height);
    const lm = transformLandmarks(landmarks, state, renderer.baseW, renderer.baseH);
    // VÒNG 40 (F7): quét mụn tôn trọng Giữ nốt ruồi + nốt người dùng đánh dấu.
    const found = detectBlemishes(img, lm, 24, {
      protectMoles: state.beauty.protectMoles !== false,
      userMoles: state.moles ?? [],
    });
    if (!found.length) {
      showToast('Không tìm thấy nốt mụn rõ ràng');
      return;
    }
    begin();
    patch({ spots: [...state.spots, ...found] });
    end();
    showToast(`Đã chấm ${found.length} nốt — chạm vào nốt để xoá nếu chấm nhầm`);
  };

  /* V36 mục 25 (D4): làm tươi profile từ server ngay trước khi mở tool
   * premium — user hết hạn giữa phiên thì bị khoá ngay, không chờ mở app lại. */
  const pickTool = async (t: ToolDef) => {
    if (t.premium) {
      const ok = await revalidatePremium();
      if (!ok) {
        setSheet('upgrade');
        return;
      }
    }
    if (t.flag && !flag(t.flag)) return showToast('Tính năng đang tạm tắt');
    if (t.key !== 'reshape') setLiquifyMode('off');
    // VÒNG 21 (D25) — "AI phục hồi" (dock ref #20): không có engine phục hồi
    // riêng — mở panel UHD đã có và nói rõ bằng toast (đúng hành vi ref).
    if (t.key === 'restore') showToast('AI phục hồi dùng công cụ UHD đã có: tăng nét + khử nhiễu.');
    setTool(t.key);
  };

  /* ── thao tác trên canvas ── */
  /* ── VÒNG 17: pan/zoom (port từ ref EditorCanvas: zoom 0.5–5, lăn chuột
   * exp(-deltaY*0.0012), chụm 2 ngón, double-tap reset 100%) ── */
  const resetZoomPan = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleWheelZoom = (e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.min(5, Math.max(0.5, z * Math.exp(-e.deltaY * 0.0012))));
  };

  const handleSplitDrag = (e: React.PointerEvent) => {
    const wrap = (e.currentTarget as HTMLElement).parentElement;
    const rect = wrap?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    setComparePos(Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100)));
  };

  const point = (e: React.PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    return {
      x: clamp01((e.clientX - rect.left) / rect.width),
      y: clamp01((e.clientY - rect.top) / rect.height),
    };
  };

  /* VÒNG 43 (F5): commit 1 vùng khảm đa giác (tam giác/tự do) vào state.
   * Đẩy 1 mục undo bằng state trước khi patch để nút Hoàn tất / chạm khép
   * vẫn undo được. Trả false nếu điểm không tạo được vùng (quá ít / quá nhỏ).
   * VÒNG 76 (feat): mở transaction + xoá snapshot sau khi tự đẩy, vì
   * patch() giờ cập nhật stateRef đồng bộ nên end() cuối onCanvasUp THẤY
   * thay đổi và sẽ đẩy trùng mục này lần nữa nếu snapshot còn mở (trước
   * đây end() so với closure cũ nên tự bỏ qua). */
  const commitMosaicRegion = (region: MosaicRegion | null): boolean => {
    if (!region) return false;
    const mt = state.mosaicTool ?? { regions: [], shape: 'rect' as const, block: 16 };
    const prev = state;
    begin();
    patch({ mosaicTool: { ...mt, regions: [...mt.regions, region] } });
    setUndoStack((s) => [...s.slice(-29), prev]);
    setRedoStack([]);
    snapshotRef.current = null;
    return true;
  };
  /* VÒNG 44 (F3): xoá / chỉnh cỡ ô vùng đang chọn ngay tại chỗ trên canvas
   * (thanh tác vụ nổi) — không cần mở danh sách trong panel. Xoá và đổi
   * cỡ ô đi qua begin()/end() nên undo được như xoá trong panel; cỡ ô
   * kẹp 8..64 (clampBlock) và đổi theo bước 4px cho bấm tay dễ trúng. */
  const deleteMosaicSelected = () => {
    if (!mosaicSelected) return;
    const mt = state.mosaicTool ?? { regions: [], shape: 'rect' as const, block: 16 };
    const id = mosaicSelected.id;
    begin();
    patch({ mosaicTool: { ...mt, regions: mt.regions.filter((r) => r.id !== id) } });
    setMosaicSelectedId(null);
    end();
  };
  const stepMosaicSelectedBlock = (delta: number) => {
    if (!mosaicSelected) return;
    const mt = state.mosaicTool ?? { regions: [], shape: 'rect' as const, block: 16 };
    const id = mosaicSelected.id;
    const next = clampBlock(mosaicSelected.block + delta);
    if (next === mosaicSelected.block) return;
    begin();
    patch({
      mosaicTool: { ...mt, regions: mt.regions.map((r) => (r.id === id ? { ...r, block: next } : r)) },
    });
    end();
  };

  const onCanvasDown = (e: React.PointerEvent) => {
    if (busyMsg) return;
    const p = point(e);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);

    // V76 feat2 (NV2a): ngón thứ 2 xuống trong lúc 1 ngón đang giữ thì
    // bắt đầu pinch-zoom thay vì để nhánh tool chấm thêm 1 điểm (V17 chỉ
    // đăng ký panPointers ở nhánh rơi xuống cuối hàm nên trong tool heal/
    // eraser ngón thứ 2 thành 1 điểm chấm mới, pinch không bao giờ chạy).
    // Mục cũ trong panPointers quá 5s thì coi là sót lại do pointerup mất
    // tín hiệu (họ lỗi này trên iPhone) — dọn trước khi xét, khỏi ăn mất
    // cú chấm đơn sau đó.
    const nowMs = Date.now();
    for (const [id, pt] of panPointers.current) {
      if (nowMs - (pt.t ?? 0) > 5000) panPointers.current.delete(id);
    }
    if (panPointers.current.size >= 1 && !panPointers.current.has(e.pointerId)) {
      panPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, t: nowMs });
      const [a, b] = Array.from(panPointers.current.values());
      pinchRef.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom, panX: pan.x, panY: pan.y };
      lastPaint.current = null;
      cancelDownPaintSpot();
      return;
    }
    panPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, t: nowMs });

    if (tool === 'body') {
      const anchors: { key: 'waistY' | 'ankleY' | 'shoulderY'; y: number }[] = [
        { key: 'waistY', y: state.body.waistY },
        { key: 'ankleY', y: state.body.ankleY },
        { key: 'shoulderY', y: state.body.shoulderY },
      ];
      let best: { key: 'waistY' | 'ankleY' | 'shoulderY'; dist: number } | null = null;
      for (const a of anchors) {
        const dist = Math.abs(a.y - p.y);
        if (dist < 0.035 && (!best || dist < best.dist)) best = { key: a.key, dist };
      }
      if (best) {
        begin();
        bodyDrag.current = { key: best.key, startY: p.y, base: state.body[best.key] };
        return;
      }
    }

    if (tool === 'reshape' && landmarks) {
      const pts = transformLandmarks(landmarks, state, renderer.baseW, renderer.baseH);
      if (pts) {
        const anchors: { i: number; key: 'face' | 'chin' | 'eyes'; sign: number }[] = [
          { i: 172, key: 'face', sign: 1 },
          { i: 397, key: 'face', sign: -1 },
          { i: 152, key: 'chin', sign: 1 },
          { i: 468, key: 'eyes', sign: 1 },
          { i: 473, key: 'eyes', sign: 1 },
        ];
        let best: { key: 'face' | 'chin' | 'eyes'; sign: number; dist: number } | null = null;
        for (const a of anchors) {
          const pt = pts[a.i];
          if (!pt) continue;
          const dist = Math.hypot(pt.x - p.x, pt.y - p.y);
          if (dist < 0.12 && (!best || dist < best.dist)) best = { key: a.key, sign: a.sign, dist };
        }
        if (best) {
          begin();
          reshapeDrag.current = {
            key: best.key,
            sign: best.sign,
            startX: p.x,
            startY: p.y,
            base: state.reshape[best.key],
          };
          return;
        }
      }
    }

    // Vòng 6: cọ liquify (đẩy / khoá) — ưu tiên sau anchor kéo trực tiếp.
    if (tool === 'reshape' && liquifyMode !== 'off') {
      begin();
      if (liquifyMode === 'freeze') {
        patch({
          liquify: {
            ...state.liquify,
            freeze: [...state.liquify.freeze, { x: p.x, y: p.y, radius: liquifySize }],
          },
        });
      } else {
        liquifyDrag.current = { x: p.x, y: p.y };
      }
      return;
    }

    if (tool === 'heal') {
      begin();
      // VÒNG 40 (F7): chế độ đánh dấu nốt ruồi — chạm để đánh dấu/bỏ đánh
      // dấu; khi thêm nốt mới thì gỡ luôn spot chấm xoá trùng vùng đó.
      if (moleMark) {
        const { moles, removed } = toggleMoleMark(state.moles ?? [], p, brush * 0.5);
        const nextSpots = removed
          ? state.spots
          : excludeMoleSpots(state.spots, moles.slice(-1));
        patch({ moles, spots: nextSpots });
        end();
        showHealRing(p);
        showToast(removed ? 'Đã bỏ đánh dấu nốt ruồi' : 'Đã đánh dấu nốt ruồi — nốt này sẽ không bị xoá khi Giữ nốt ruồi đang bật');
        return;
      }
      // V76 feat2 (NV2c): điểm xoá ghi NGAY ở pointerdown (không chờ
      // pointerup — tín hiệu thả tay hay mất trên iPhone), như cũ; thêm
      // vòng trắng phản hồi + ghi lại điểm để gỡ nếu hoá ra là pinch.
      lastPaint.current = p;
      paintDraggedRef.current = false;
      paintStartRef.current = p;
      downPaintRef.current = { kind: 'heal', index: state.spots.length };
      patch({ spots: [...state.spots, { ...p, r: brush * 0.5 }] });
      showHealRing(p);
      return;
    }
    // VÒNG 42 (F4): tẩy 1 chạm — chạm vào 1 nốt thì chỉ nốt đó bị tẩy
    // (inpaint từ da xung quanh qua state.oneTap, lấp chung bake với xoá
    // vật); chạm lại vào điểm đã tẩy thì khôi phục nốt đó. Tôn trọng Giữ
    // nốt ruồi (V40/V41): chạm vào nốt ruồi đang giữ thì chỉ hiện toast,
    // không đổi pixel. Phân tích nốt ruồi ở thang 320 (như quét mụn V5).
    // VÒNG 43 (F6): chế độ xoá vật — chạm vào 1 vật thì inpaint lấp vùng
    // quanh điểm đó (bán kính state.oneTapObjectRadius, mặc định 48px
    // @320); chạm lại vào vật đã xoá thì khôi phục. Tôn trọng Giữ nốt
    // ruồi như tẩy nốt: chạm vào nốt ruồi đang giữ thì chỉ hiện toast.
    if (tool === 'onetap' && state.oneTapMode === 'object') {
      const stage = renderer.buildStage(state, 320);
      const sctx = stage.getContext('2d', { willReadFrequently: true });
      const img = sctx ? sctx.getImageData(0, 0, stage.width, stage.height) : null;
      const lm = landmarks ? transformLandmarks(landmarks, state, renderer.baseW, renderer.baseH) : null;
      const { objects, status } = toggleOneTapObject(state.oneTapObjects ?? [], p, state.oneTapObjectRadius ?? 0.15, {
        img,
        lm,
        protectMoles: state.beauty.protectMoles !== false,
        userMoles: state.moles ?? [],
      });
      if (status === 'mole') {
        showToast('Đây là nốt ruồi đang giữ — tắt Giữ nốt ruồi để xoá');
        return;
      }
      if (status === 'capped') {
        showToast('Đã xoá tối đa 20 vật');
        return;
      }
      begin();
      patch({ oneTapObjects: objects });
      showToast(status === 'removed' ? 'Đã khôi phục vật' : 'Đã xoá 1 vật');
      return;
    }
    if (tool === 'onetap') {
      // Lưu ý: begin() gọi SAU khi phân tích xong (ngay trước patch) để
      // buildStage/getImageData có throw cũng không kẹt transaction undo.
      const stage = renderer.buildStage(state, 320);
      const sctx = stage.getContext('2d', { willReadFrequently: true });
      const img = sctx ? sctx.getImageData(0, 0, stage.width, stage.height) : null;
      const lm = landmarks ? transformLandmarks(landmarks, state, renderer.baseW, renderer.baseH) : null;
      // r = brush*0.5: cùng quy ước bán kính điểm chấm với Xoá mụn / Xoá vật.
      const { spots, status } = toggleOneTapSpot(state.oneTap ?? [], p, brush * 0.5, {
        img,
        lm,
        protectMoles: state.beauty.protectMoles !== false,
        userMoles: state.moles ?? [],
      });
      if (status === 'mole') {
        showToast('Đây là nốt ruồi đang giữ — tắt Giữ nốt ruồi để tẩy');
        return;
      }
      if (status === 'capped') {
        showToast('Đã tẩy tối đa 100 nốt');
        return;
      }
      begin();
      patch({ oneTap: spots });
      showToast(status === 'removed' ? 'Đã khôi phục nốt' : 'Đã tẩy 1 nốt');
      return;
    }
    if (tool === 'eraser') {
      begin();
      lastPaint.current = p;
      paintDraggedRef.current = false;
      paintStartRef.current = p;
      downPaintRef.current = { kind: 'eraser', index: state.erase.length };
      patch({ erase: [...state.erase, { ...p, r: brush * 0.5 }] });
      return;
    }
    // VÒNG 20: kéo vùng người đã chọn (mode Di chuyển) trực tiếp trên canvas.
    if (tool === 'select' && selectionMask && state.selection.mode === 'move' && state.selection.on) {
      begin();
      selectDrag.current = { startX: p.x, startY: p.y, baseDx: state.selection.dx, baseDy: state.selection.dy };
      return;
    }
    // VÒNG 21 (D18): kéo orb Relight trực tiếp trên canvas — trúng orb
    // (trong vòng 0.07 tọa độ hiển thị) thì kéo, không thì rơi xuống pan.
    // Toạ độ hiển thị dùng chung quy ước với neo dáng/nắn mặt (display ==
    // base); VÒNG 29 (F2): khi bật outpaint, hook relight map ngược tọa độ
    // orb (canvas cuối) về pre-outpaint nên orb khớp tâm vệt sáng.
    if (tool === 'relight' && state.relight.preset !== 'off') {
      const d = Math.hypot(p.x - state.relight.x, p.y - state.relight.y);
      if (d < 0.07) {
        begin();
        relightDrag.current = { startX: p.x, startY: p.y, baseX: state.relight.x, baseY: state.relight.y };
        return;
      }
    }
    if (tool === 'adjust' && localBrushActive) {
      begin();
      lastPaint.current = p;
      const r = state.adjust.localBrushRadius || 0.12;
      patch({
        adjust: {
          ...state.adjust,
          localStrokes: [...state.adjust.localStrokes, { x: p.x, y: p.y, r }],
        },
      });
      return;
    }
    if (tool === 'draw') {
      begin();
      const id = `s${Date.now()}`;
      strokeRef.current = id;
      const item: OverlayItem = { id, type: 'stroke', points: [p], color: drawColor, width: brush * 0.6, brush: drawBrush };
      patch({ overlays: [...state.overlays, item] });
      return;
    }
    // VÒNG 42 (F1): Khảm che vùng — bắt đầu kéo khung; vùng chỉ commit
    // ở onCanvasUp (qua dragRectToRegion, kéo quá nhỏ thì không tạo vùng).
    // VÒNG 43 (F5): dạng Tam giác/Tự do không kéo khung — bắt đầu 1 cử
    // chỉ chạm/kéo: chạm = thêm 1 điểm đa giác, kéo = đường bao tự do.
    // Commit ở onCanvasUp (chạm đủ điểm / kéo thả) hoặc nút Hoàn tất.
    // VÒNG 45 (F7): nhấn xuống TRONG 1 vùng đã có (khi chưa vẽ dở đa
    // giác, hoặc đang tạm dừng vẽ) thì bắt đầu KÉO-THẢ dời vùng đó —
    // nhấn mà thả ra không dời (< 0.01) thì vẫn là chạm-chọn như cũ.
    // Đang vẽ dở (đã có điểm, chưa tạm dừng) thì nhấn vẫn là cử chỉ
    // đa giác: chạm vào vùng đã có sẽ tạm dừng vẽ ở onCanvasUp.
    // VÒNG 46 (F5): đang TẠM DỪNG mà chạm gần điểm đầu đa giác dở
    // (< 0,03, tự do ≥ 3 điểm) thì KHÉP luôn — không bắt đầu kéo-thả
    // dời vùng dù điểm đầu nằm trong vùng đã có, để lần chạm đó tới
    // được cử chỉ đa giác và khép ở onCanvasUp (resolveMosaicTap đã
    // ưu tiên khép trước nhánh tạm dừng). VÒNG 47 (F5): chỉ TAP mới
    // khép — KÉO (di chuyển ≥ 0,01) từ điểm đó thì DỜI vùng, nên cử
    // chỉ vẫn ghi lại `pausedClose` để onCanvasMove phân biệt tap/kéo
    // (resolveMosaicPausedGesture) thay vì khép mọi cử chỉ như V46.
    if (tool === 'mosaictool') {
      const mtShape = state.mosaicTool?.shape ?? 'rect';
      const drawing = mosaicTapPoints.current.length > 0 && !mosaicPaused;
      const pausedClose =
        mosaicPaused &&
        mtShape === 'free' &&
        isMosaicCloseTap(mosaicTapPoints.current, 'free', p);
      if (!drawing && !pausedClose) {
        const hit = hitTestMosaicRegion(state.mosaicTool?.regions ?? [], p);
        if (hit) {
          begin();
          mosaicMoveDrag.current = { id: hit.id, startX: p.x, startY: p.y, base: hit, moved: false };
          setMosaicSelectedId(hit.id);
          return;
        }
      }
      if (mtShape === 'triangle' || mtShape === 'free') {
        mosaicGesture.current = { start: p, points: [p], moved: false, pausedClose };
        return;
      }
      begin();
      mosaicDrag.current = { startX: p.x, startY: p.y, endX: p.x, endY: p.y };
      setMosaicDraft({ x: p.x, y: p.y, w: 0, h: 0 });
      return;
    }
    if (tool === 'text' || tool === 'sticker') {
      const hit = [...state.overlays].reverse().find((it) => {
        if (it.type === 'stroke') return false;
        const size = it.type === 'text' ? Math.max(0.06, it.size * 1.4) : it.size * 0.9;
        return Math.abs(it.x - p.x) < size && Math.abs(it.y - p.y) < size;
      });
      if (hit && hit.type !== 'stroke') {
        begin();
        dragRef.current = { id: hit.id, dx: hit.x - p.x, dy: hit.y - p.y };
        setSelectedId(hit.id);
      }
    }
    // VÒNG 42 (F5) — Thay chữ: kéo hình chữ nhật khoanh vùng chữ cũ.
    // Hộp quá nhỏ (< 2% cạnh) thì bỏ ở onCanvasUp, không tạo mục.
    if (tool === 'textreplace') {
      begin();
      textReplaceDrag.current = { startX: p.x, startY: p.y, curX: p.x, curY: p.y };
      setTextReplaceDraft({ x: p.x, y: p.y, w: 0, h: 0 });
      return;
    }
    // VÒNG 17: không trúng công cụ nào → bắt đầu pan; double-tap (<300ms) reset 100%.
    if (!bodyDrag.current && !reshapeDrag.current && !liquifyDrag.current && !dragRef.current && !strokeRef.current && !lastPaint.current && !relightDrag.current && !mosaicDrag.current && !mosaicGesture.current) {
      panPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (panPointers.current.size === 2) {
        const [a, b] = Array.from(panPointers.current.values());
        pinchRef.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom, panX: pan.x, panY: pan.y };
      }
      const now = Date.now();
      if (now - lastTapRef.current < 300 && panPointers.current.size === 1) resetZoomPan();
      lastTapRef.current = now;
    }
  };

  const onCanvasMove = (e: React.PointerEvent) => {
    if (busyMsg) return;
    const p = point(e);
    // V76 feat2 (NV2-zoom): đang kéo-pan 1 ngón sau khi đã zoom (tool vẽ)
    // thì pan tiếp, không tô thêm.
    if (panDragRef.current && panPointers.current.has(e.pointerId) && e.buttons > 0) {
      const d = panDragRef.current;
      setPan({ x: d.baseX + (e.clientX - d.startX), y: d.baseY + (e.clientY - d.startY) });
      return;
    }
    // Vòng 6: cọ liquify đẩy — thêm dab theo từng đoạn kéo.
    if (tool === 'reshape' && liquifyMode === 'push' && liquifyDrag.current && e.buttons > 0) {
      const last = liquifyDrag.current;
      const dx = (p.x - last.x) * 1.6;
      const dy = (p.y - last.y) * 1.6;
      if (Math.hypot(dx, dy) > 0.002) {
        liquifyDrag.current = p;
        setState((s) => ({
          ...s,
          liquify: {
            ...s.liquify,
            points: [
              ...s.liquify.points,
              { x: last.x, y: last.y, dx, dy, radius: liquifySize, strength: liquifyStrength },
            ],
          },
        }));
      }
      return;
    }
    if ((tool === 'heal' || tool === 'eraser') && e.buttons > 0 && lastPaint.current && panPointers.current.size < 2) {
      // V76 feat2 (NV2-zoom): đã zoom > 1 mà kéo 1 ngón quá ngưỡng (0,02
      // tọa độ ~ 8px trên màn 390) thì đó là kéo xem ảnh, không phải tô —
      // gỡ (các) điểm chấm của cử chỉ này rồi chuyển sang pan. Chấm nhanh
      // (không kéo quá ngưỡng) vẫn giữ điểm xoá đã ghi ở pointerdown.
      // Kéo tô khi đã zoom thì không còn: muốn tô bằng kéo thì zoom về 1x
      // (hoặc chấm nhiều lần khi đang zoom).
      if (zoom > 1 && paintStartRef.current && !panDragRef.current) {
        if (Math.hypot(p.x - paintStartRef.current.x, p.y - paintStartRef.current.y) > 0.02) {
          cancelGesturePaintSpots();
          lastPaint.current = null;
          panDragRef.current = { startX: e.clientX, startY: e.clientY, baseX: pan.x, baseY: pan.y };
          return;
        }
      }
      // VÒNG 40 (F7): đang đánh dấu nốt ruồi thì kéo không chấm xoá.
      if (tool === 'heal' && moleMark) return;
      const last = lastPaint.current;
      if (Math.hypot(p.x - last.x, p.y - last.y) > 0.008) {
        lastPaint.current = p;
        paintDraggedRef.current = true;
        if (tool === 'heal') setState((s) => ({ ...s, spots: [...s.spots, { ...p, r: brush * 0.5 }] }));
        else setState((s) => ({ ...s, erase: [...s.erase, { ...p, r: brush * 0.5 }] }));
      }
      return;
    }
    // VÒNG 20: kéo vùng chọn — dx/dy chuẩn hoá theo cạnh ảnh.
    if (tool === 'select' && selectDrag.current && e.buttons > 0) {
      const d = selectDrag.current;
      const dx = Math.min(0.2, Math.max(-0.2, d.baseDx + (p.x - d.startX)));
      const dy = Math.min(0.2, Math.max(-0.2, d.baseDy + (p.y - d.startY)));
      setState((s) => ({ ...s, selection: { ...s.selection, dx, dy } }));
      return;
    }
    // VÒNG 21 (D18): kéo orb — dời nguồn sáng theo con trỏ, kẹp 0..1.
    if (tool === 'relight' && relightDrag.current && e.buttons > 0) {
      const d = relightDrag.current;
      setState((s) => ({
        ...s,
        relight: {
          ...s.relight,
          x: clamp01(d.baseX + (p.x - d.startX)),
          y: clamp01(d.baseY + (p.y - d.startY)),
        },
      }));
      return;
    }
    if (tool === 'adjust' && localBrushActive && e.buttons > 0 && lastPaint.current) {
      const last = lastPaint.current;
      if (Math.hypot(p.x - last.x, p.y - last.y) > 0.008) {
        lastPaint.current = p;
        const r = state.adjust.localBrushRadius || 0.12;
        setState((s) => ({
          ...s,
          adjust: {
            ...s.adjust,
            localStrokes: [...s.adjust.localStrokes, { x: p.x, y: p.y, r }],
          },
        }));
      }
      return;
    }
    if (tool === 'draw' && strokeRef.current && e.buttons > 0) {
      const id = strokeRef.current;
      setState((s) => ({
        ...s,
        overlays: s.overlays.map((it) =>
          it.id === id && it.type === 'stroke' ? { ...it, points: [...it.points, p] } : it,
        ),
      }));
      return;
    }
    // VÒNG 45 (F7): đang kéo-thả dời vùng khảm đã chọn — dời theo
    // tổng độ lệch từ điểm bắt đầu (tính trên vùng gốc, không cộng
    // dồn), kẹp trong khung qua moveMosaicRegion; kéo < 0.01 thì chưa
    // tính là dời (thả ra vẫn là chạm-chọn). Cập nhật live qua setState
    // dạng hàm (như selectDrag); undo đẩy ở onCanvasUp qua begin/end.
    if (tool === 'mosaictool' && mosaicMoveDrag.current && e.buttons > 0) {
      const m = mosaicMoveDrag.current;
      const dx = p.x - m.startX;
      const dy = p.y - m.startY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= MOSAIC_MOVE_TAP_DIST) m.moved = true;
      const movedRegion = moveMosaicRegion(m.base, dx, dy);
      setState((s) => ({
        ...s,
        mosaicTool: {
          ...(s.mosaicTool ?? { regions: [], shape: 'rect' as const, block: 16 }),
          regions: (s.mosaicTool?.regions ?? []).map((r) => (r.id === m.id ? movedRegion : r)),
        },
      }));
      return;
    }
    // VÒNG 42 (F1): đang kéo khung khảm — chỉ cập nhật khung nháp + điểm cuối.
    if (tool === 'mosaictool' && mosaicDrag.current && e.buttons > 0) {
      const d = mosaicDrag.current;
      mosaicDrag.current = { ...d, endX: p.x, endY: p.y };
      setMosaicDraft({
        x: Math.min(d.startX, p.x),
        y: Math.min(d.startY, p.y),
        w: Math.abs(p.x - d.startX),
        h: Math.abs(p.y - d.startY),
      });
      return;
    }
    // VÒNG 43 (F5): đang kéo đường bao tự do (tam giác/tự do) — thu thập
    // điểm theo đường kéo (chỉ thêm khi cách điểm trước ≥ 0.004 để khỏi
    // dày đặc); chạm không di chuyển thì không thêm điểm ở đây.
    // VÒNG 45 (F7): đang tạm dừng vẽ thì kéo không thu thập điểm (kéo
    // trong vùng đã có đã thành kéo-thả dời vùng ở nhánh trên; kéo ở
    // chỗ trống khi tạm dừng thì bỏ qua, không vẽ thêm).
    // VÒNG 47 (F5): ngoại lệ — cử chỉ bắt đầu gần điểm đầu khi tạm
    // dừng (pausedClose) thì phân biệt TAP/KÉO: kéo ≥ 0,01 từ điểm
    // trong vùng đã có → chuyển thành kéo-thả dời vùng (không khép);
    // kéo mà điểm bắt đầu không trong vùng nào → đánh dấu đã kéo để
    // lúc thả không khép nhầm; tap (< 0,01) thì giữ nguyên để
    // onCanvasUp khép qua resolveMosaicTap như V46.
    if (tool === 'mosaictool' && mosaicGesture.current && e.buttons > 0) {
      if (mosaicPaused) {
        const g = mosaicGesture.current;
        if (g.pausedClose) {
          const mtShape = state.mosaicTool?.shape ?? 'free';
          const shape = mtShape === 'triangle' || mtShape === 'free' ? mtShape : 'free';
          const decision = resolveMosaicPausedGesture({
            taps: mosaicTapPoints.current,
            shape,
            start: g.start,
            current: p,
            regions: state.mosaicTool?.regions ?? [],
          });
          if (decision.action === 'move') {
            const hit = (state.mosaicTool?.regions ?? []).find((r) => r.id === decision.regionId);
            if (hit) {
              begin();
              mosaicGesture.current = null;
              mosaicMoveDrag.current = { id: hit.id, startX: g.start.x, startY: g.start.y, base: hit, moved: true };
              setMosaicSelectedId(hit.id);
              const movedRegion = moveMosaicRegion(hit, p.x - g.start.x, p.y - g.start.y);
              setState((s) => ({
                ...s,
                mosaicTool: {
                  ...(s.mosaicTool ?? { regions: [], shape: 'rect' as const, block: 16 }),
                  regions: (s.mosaicTool?.regions ?? []).map((r) => (r.id === hit.id ? movedRegion : r)),
                },
              }));
            }
          } else if (decision.action === 'ignore') {
            g.moved = true;
          }
        }
        return;
      }
      const g = mosaicGesture.current;
      const last = g.points[g.points.length - 1]!;
      if (Math.hypot(p.x - last.x, p.y - last.y) >= MOSAIC_MIN_TAP_DIST) {
        g.points.push(p);
        g.moved = true;
        setMosaicPolyDraft({ points: [...g.points], freehand: true });
      }
      return;
    }
    if (bodyDrag.current) {
      const d = bodyDrag.current;
      const v = clamp01(d.base + (p.y - d.startY));
      setState((s2) => ({ ...s2, body: { ...s2.body, [d.key]: v } }));
      return;
    }
    if (reshapeDrag.current) {
      const d = reshapeDrag.current;
      let delta = 0;
      if (d.key === 'face') {
        delta = (d.sign > 0 ? p.x - d.startX : d.startX - p.x) * 3.2;
      } else if (d.key === 'chin') {
        delta = (d.startY - p.y) * 3.2;
      } else {
        delta = Math.hypot(p.x - d.startX, p.y - d.startY) * 3.2;
      }
      const v = clamp01(d.base + delta);
      setState((s2) => ({ ...s2, reshape: { ...s2.reshape, [d.key]: v } }));
      return;
    }
    if (dragRef.current) {
      const d = dragRef.current;
      setState((s) => ({
        ...s,
        overlays: s.overlays.map((it) =>
          it.id === d.id && it.type !== 'stroke'
            ? { ...it, x: clamp01(p.x + d.dx), y: clamp01(p.y + d.dy) }
            : it,
        ),
      }));
    }
    // VÒNG 42 (F5) — Thay chữ: cập nhật hộp đang kéo (chuẩn hoá min/max).
    if (textReplaceDrag.current && e.buttons > 0) {
      const d = textReplaceDrag.current;
      d.curX = p.x;
      d.curY = p.y;
      const x = Math.min(d.startX, p.x);
      const y = Math.min(d.startY, p.y);
      setTextReplaceDraft({ x, y, w: Math.abs(p.x - d.startX), h: Math.abs(p.y - d.startY) });
      return;
    }
    // VÒNG 17: pan / pinch-zoom (chỉ khi không có cử chỉ công cụ nào đang chạy).
    if (panPointers.current.has(e.pointerId) && !bodyDrag.current && !reshapeDrag.current && !liquifyDrag.current && !dragRef.current && !strokeRef.current && !relightDrag.current && !mosaicDrag.current) {
      const prev = panPointers.current.get(e.pointerId)!;
      panPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (panPointers.current.size === 2 && pinchRef.current) {
        const [a, b] = Array.from(panPointers.current.values());
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const ratio = pinchRef.current.dist > 0 ? dist / pinchRef.current.dist : 1;
        setZoom(Math.min(5, Math.max(0.5, pinchRef.current.zoom * ratio)));
        setPan({ x: pinchRef.current.panX + (e.clientX - prev.x), y: pinchRef.current.panY + (e.clientY - prev.y) });
      } else if (panPointers.current.size === 1) {
        setPan((pp) => ({ x: pp.x + (e.clientX - prev.x), y: pp.y + (e.clientY - prev.y) }));
      }
    }
  };

  const onCanvasUp = () => {
    // VÒNG 42 (F5) — Thay chữ: thả tay thì commit hộp đã kéo thành mục mới
    // (chữ mới để trống — chỉ xoá chữ cũ cho tới khi user gõ chữ mới).
    if (textReplaceDrag.current) {
      const d = textReplaceDrag.current;
      const box = {
        x: clamp01(Math.min(d.startX, d.curX)),
        y: clamp01(Math.min(d.startY, d.curY)),
        w: Math.abs(d.curX - d.startX),
        h: Math.abs(d.curY - d.startY),
      };
      textReplaceDrag.current = null;
      setTextReplaceDraft(null);
      if (box.w >= 0.02 && box.h >= 0.02) {
        const items = state.textReplacements ?? [];
        setState((s) => ({
          ...s,
          textReplacements: [
            ...(s.textReplacements ?? []),
            // V43: mục mới dùng font tiếng Việt mặc định (bevn) + căn giữa +
            // giãn dòng 1.2 — dùng DEFAULT_TEXT_REPLACE_ITEM làm gốc.
            { ...DEFAULT_TEXT_REPLACE_ITEM, box, newText: '' },
          ],
        }));
        setTextReplaceSelected(items.length);
        // Commit xảy ra TRONG onCanvasUp nên end() cuối hàm không thấy
        // state mới (closure cũ) — đẩy entry undo thủ công từ snapshot
        // đã chụp ở onCanvasDown; end() sau đó thấy snapshot null thì thôi.
        const snap = snapshotRef.current;
        if (snap) {
          snapshotRef.current = null;
          setUndoStack((s) => [...s.slice(-29), snap]);
          setRedoStack([]);
        }
        showToast('Đã khoanh vùng chữ cũ — gõ chữ mới trong panel Thay chữ');
      }
    }
    // VÒNG 45 (F7): thả sau khi kéo-thả dời vùng khảm.
    // - Dời thật (≥ 0.01): vùng đã cập nhật live trong onCanvasMove,
    //   giữ chọn vùng đó; end() cuối hàm đẩy 1 mục undo (begin ở down).
    // - Chỉ chạm (không dời): chạm-chọn như V44 — trong vùng thì chọn
    //   vùng đó, chỗ trống thì bỏ chọn (đang tạm dừng thì vẫn tạm dừng).
    if (mosaicMoveDrag.current) {
      const m = mosaicMoveDrag.current;
      mosaicMoveDrag.current = null;
      if (!m.moved) {
        const mt = state.mosaicTool ?? { regions: [], shape: 'rect' as const, block: 16 };
        const hit = hitTestMosaicRegion(mt.regions, { x: m.startX, y: m.startY });
        setMosaicSelectedId(hit ? hit.id : null);
      }
    }
    // VÒNG 42 (F1): thả chuột/chạm sau khi kéo khung khảm → commit vùng
    // (kéo quá nhỏ thì dragRectToRegion trả null, không tạo vùng).
    // VÒNG 44 (F3): kéo tạo được vùng mới thì CHỌN luôn vùng đó; còn
    // chạm (kéo quá nhỏ, không tạo vùng) thì là chạm-chọn: điểm chạm
    // trong vùng nào thì chọn đúng vùng đó, chạm chỗ trống thì bỏ chọn.
    if (mosaicDrag.current) {
      const d = mosaicDrag.current;
      mosaicDrag.current = null;
      setMosaicDraft(null);
      const mt = state.mosaicTool ?? { regions: [], shape: 'rect' as const, block: 16 };
      const region = dragRectToRegion(
        { x: d.startX, y: d.startY },
        { x: d.endX, y: d.endY },
        mt.shape,
        mt.block,
        `m${Date.now()}`,
      );
      if (region) {
        patch({ mosaicTool: { ...mt, regions: [...mt.regions, region] } });
        setMosaicSelectedId(region.id);
      } else {
        const hit = hitTestMosaicRegion(mt.regions, { x: d.startX, y: d.startY });
        setMosaicSelectedId(hit ? hit.id : null);
      }
    }
    // VÒNG 43 (F5): thả sau cử chỉ tam giác/tự do.
    // - Kéo (moved): đường bao tự do → lược điểm rồi khép thành đa giác
    //   (tự do); tam giác thì lấy tam giác nội tiếp bbox của đường kéo.
    //   Đường quá nhỏ / thẳng hàng → không tạo vùng.
    // - Chạm (không moved): 1 lần chạm, giải quyết bằng resolveMosaicTap
    //   (V45 F7): khép khi chạm gần điểm đầu; chưa vẽ dở thì chạm-chọn;
    //   đang vẽ dở mà chạm vào vùng đã có thì chọn vùng đó + TẠM DỪNG
    //   vẽ (điểm giữ nguyên, bấm “Tiếp tục vẽ” để quay lại — lần chạm
    //   sau đó là điểm đa giác dù nằm trong vùng); còn lại thêm điểm.
    // Vùng mới tạo xong (kéo/tam giác/khép) thì chọn luôn vùng đó.
    // VÒNG 45 (F7): đang tạm dừng vẽ mà kéo đường bao thì bỏ qua (không
    // tạo vùng mới, điểm đã chạm giữ nguyên).
    if (mosaicGesture.current) {
      const g = mosaicGesture.current;
      mosaicGesture.current = null;
      const mt = state.mosaicTool ?? { regions: [], shape: 'rect' as const, block: 16 };
      const shape = mt.shape === 'triangle' || mt.shape === 'free' ? mt.shape : 'free';
      if (g.moved) {
        if (mosaicPaused) {
          setMosaicPolyDraft({ points: [...mosaicTapPoints.current], freehand: false });
        } else {
          const thinned = thinFreehand(g.points);
          let ok = false;
          let newId: string | null = null;
          if (shape === 'triangle') {
            const xs = thinned.map((pt) => pt.x);
            const ys = thinned.map((pt) => pt.y);
            newId = `m${Date.now()}`;
            const region = triangleFromDrag(
              { x: Math.min(...xs), y: Math.min(...ys) },
              { x: Math.max(...xs), y: Math.max(...ys) },
              mt.block,
              newId,
            );
            ok = commitMosaicRegion(region);
          } else {
            newId = `m${Date.now()}`;
            const region = pointsToRegion(thinned, 'free', mt.block, newId);
            ok = commitMosaicRegion(region);
          }
          mosaicTapPoints.current = [];
          setMosaicPolyDraft(null);
          if (ok && newId) setMosaicSelectedId(newId);
          else if (!ok) showToast('Đường bao quá nhỏ — kéo rộng hơn để tạo vùng khảm');
        }
      } else {
        const p = g.start;
        const taps = mosaicTapPoints.current;
        const decision = resolveMosaicTap({
          taps,
          shape,
          p,
          regions: mt.regions,
          paused: mosaicPaused,
          resumeOnce: mosaicResumeOnce.current,
        });
        mosaicResumeOnce.current = false;
        if (decision.action === 'close') {
          // Chạm gần điểm đầu → khép đa giác.
          const newId = `m${Date.now()}`;
          const region = pointsToRegion(taps, 'free', mt.block, newId);
          const ok = commitMosaicRegion(region);
          mosaicTapPoints.current = [];
          setMosaicPolyDraft(null);
          setMosaicPaused(false);
          if (ok) setMosaicSelectedId(newId);
          else showToast('Đa giác quá nhỏ — chạm rộng hơn để tạo vùng khảm');
        } else if (decision.action === 'pause-select') {
          // Đang vẽ dở mà chạm vào vùng đã có → chọn vùng đó + tạm
          // dừng vẽ; điểm đã chạm được giữ nguyên.
          setMosaicSelectedId(decision.regionId);
          setMosaicPaused(true);
          showToast('Đã tạm dừng vẽ — bấm “Tiếp tục vẽ” để vẽ tiếp đa giác');
        } else if (decision.action === 'select') {
          // Chỉ chọn/bỏ chọn (chưa vẽ dở, hoặc đang tạm dừng vẽ).
          setMosaicSelectedId(decision.regionId);
        } else {
          // Thêm 1 điểm đa giác (chạm chỗ trống, hoặc lần chạm đầu sau
          // khi bấm “Tiếp tục vẽ”). Chưa vẽ dở thì đồng thời bỏ chọn.
          if (taps.length === 0) setMosaicSelectedId(null);
          const last = taps[taps.length - 1];
          if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= MOSAIC_MIN_TAP_DIST) {
            taps.push(p);
          }
          if (shape === 'triangle' && taps.length >= 3) {
            const newId = `m${Date.now()}`;
            const region = pointsToRegion(taps.slice(0, 3), 'triangle', mt.block, newId);
            const ok = commitMosaicRegion(region);
            mosaicTapPoints.current = [];
            setMosaicPolyDraft(null);
            setMosaicPaused(false);
            if (ok) setMosaicSelectedId(newId);
            else showToast('Tam giác quá nhỏ — chạm rộng hơn để tạo vùng khảm');
          } else if (shape === 'free' && taps.length >= MOSAIC_MAX_POINTS) {
            const newId = `m${Date.now()}`;
            const region = pointsToRegion(taps, 'free', mt.block, newId);
            const ok = commitMosaicRegion(region);
            mosaicTapPoints.current = [];
            setMosaicPolyDraft(null);
            setMosaicPaused(false);
            if (ok) setMosaicSelectedId(newId);
          } else {
            setMosaicPolyDraft({ points: [...taps], freehand: false });
          }
        }
      }
    }
    lastPaint.current = null;
    downPaintRef.current = null;
    paintDraggedRef.current = false;
    paintStartRef.current = null;
    panDragRef.current = null;
    strokeRef.current = null;
    dragRef.current = null;
    mosaicMoveDrag.current = null;
    reshapeDrag.current = null;
    liquifyDrag.current = null;
    bodyDrag.current = null;
    selectDrag.current = null;
    relightDrag.current = null;
    panPointers.current.clear();
    pinchRef.current = null;
    end();
  };

  /* ── text / sticker ── */
  const [textValue, setTextValue] = useState('Xinh quá trời');
  const [textColor, setTextColor] = useState('#ffffff');
  const [drawColor, setDrawColor] = useState('#ff4d94');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stickerColor, setStickerColor] = useState('#ff9ac1');
  const [drawBrush, setDrawBrush] = useState<BrushStyle>('neon');

  const addText = () => {
    if (!textValue.trim()) return;
    begin();
    const item: OverlayItem = {
      id: `t${Date.now()}`,
      type: 'text',
      text: textValue,
      x: 0.5,
      y: 0.82,
      size: 0.075,
      color: textColor,
      font: 'body',
      weight: 700,
      rotate: 0,
      bg: null,
    };
    patch({ overlays: [...state.overlays, item] });
    setSelectedId(item.id);
    end();
  };

  const addSticker = (shape: string, kind?: string) => {
    begin();
    const item: OverlayItem = {
      id: `k${Date.now()}`,
      type: 'sticker',
      shape,
      x: 0.5,
      y: 0.3,
      size: 0.22,
      color: stickerColor,
      rotate: 0,
      ...(kind ? { kind } : {}),
    };
    patch({ overlays: [...state.overlays, item] });
    setSelectedId(item.id);
    end();
  };


  // Vòng 12 — gắn sticker đang chọn theo landmark khuôn mặt (mắt/miệng/đỉnh đầu).
  const anchorSticker = (anchor: StickerAnchor) => {
    if (!selected || selected.type !== 'sticker' || !landmarks || !selected.kind) return;
    const lm = transformLandmarks(landmarks, state, renderer.baseW, renderer.baseH);
    if (!lm || lm.length < 468) return;
    const placed = anchorStickerToFace(lm, anchor, selected.kind as StickerKind, selected.color);
    if (!placed) return;
    begin();
    updateSelected({ x: placed.x, y: placed.y, size: placed.scale, rotate: placed.rotation, anchor });
    end();
  };

  // Vòng 12 — thêm chữ theo mẫu (bìa tạp chí / Polaroid / Retro).
  const addTextTemplate = (t: TextTemplateId) => {
    begin();
    const d = textTemplateDefault(t);
    const item: OverlayItem = {
      id: `t${Date.now()}`,
      type: 'text',
      text: d.text,
      subtext: d.subtext,
      template: t,
      x: d.x,
      y: d.y,
      size: d.size,
      color: textColor,
      font: 'sans',
      weight: 700,
      rotate: 0,
      bg: null,
    };
    patch({ overlays: [...state.overlays, item] });
    setSelectedId(item.id);
    end();
  };

  const selected = state.overlays.find((o) => o.id === selectedId) as
    | (OverlayItem & { type: 'text' | 'sticker' })
    | undefined;

  const updateSelected = (p: Record<string, unknown>) => {
    if (!selectedId) return;
    // VÒNG 76 (feat): đồng bộ stateRef như patch() để end() thấy đổi mới.
    stateRef.current = {
      ...stateRef.current,
      overlays: stateRef.current.overlays.map((it) =>
        it.id === selectedId ? ({ ...it, ...p } as OverlayItem) : it,
      ),
    };
    setState((s) => ({
      ...s,
      overlays: s.overlays.map((it) => (it.id === selectedId ? ({ ...it, ...p } as OverlayItem) : it)),
    }));
  };

  /* ── crop ── */
  const applyRatio = (label: string) => {
    const bw = renderer.baseW;
    const bh = renderer.baseH;
    if (label === 'Gốc') {
      patch({ crop: { x: 0, y: 0, w: 1, h: 1 } });
      return;
    }
    const [rw, rh] = label.split(':').map(Number);
    const target = rw / rh;
    const baseAspect = bw / bh;
    let w = 1;
    let h = 1;
    if (baseAspect > target) {
      w = target / baseAspect;
    } else {
      h = baseAspect / target;
    }
    patch({ crop: { x: (1 - w) / 2, y: (1 - h) / 2, w, h } });
  };

  /* ── VÒNG 17: xuất qua ExportModal (render blob thật theo format/tier) ── */
  const renderExport = useCallback(
    async (format: ExportFormat, quality: ExportQuality): Promise<ExportResult | null> => {
      /* V36 mục 25 (D4): làm tươi premium trước khi xuất — hết hạn giữa
       * phiên thì ảnh xuất ra có watermark trở lại. */
      const premiumNow = await revalidatePremium();
      let m = mask;
      if ((state.bokeh.on || state.cutout.on) && !m) {
        m = await renderer.computePersonMask(state);
      }
      return renderPhotoExport(renderer, state, {
        format,
        quality,
        mask: m ?? undefined,
        hairMasks: hairMasks ?? undefined,
        bgImage,
        isPremium: premiumNow,
        fileBase: existing?.title || 'me-anh',
      });
    },
    [renderer, state, mask, hairMasks, bgImage, existing, revalidatePremium],
  );

  const handleModalDownload = useCallback((blob: Blob, fileName: string) => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS) openForSave(blob);
    else downloadBlob(blob, fileName);
  }, []);

  /* ── xuất / lưu ── */
  const doSave = async () => {
    if (!user) {
      setSheet('none');
      setModal('auth');
      return;
    }
    setBusyMsg('Đang lưu vào thư viện...');
    try {
      /* V36 mục 25 (D4): làm tươi premium trước khi lưu — hết hạn giữa
       * phiên thì giới hạn lưu free + watermark áp theo quyền mới nhất. */
      const premiumNow = await revalidatePremium();
      if (!premiumNow) {
        const count = await editsApi.count(user.id);
        if (count.totalItems >= freeSaveLimit) {
          setBusyMsg(null);
          setSheet('upgrade');
          return;
        }
      }
      const full = renderer.render(state, { maxSide: 2600, watermark: !premiumNow, mask, hairMasks, bgImage });
      const thumb = scaleCanvas(full, 480);
      const src = renderer.getBaseCanvas(1800);
      const [imgBlob, thumbBlob, srcBlob] = await Promise.all([
        canvasToBlob(full, 'image/jpeg', 0.93),
        canvasToBlob(thumb, 'image/jpeg', 0.85),
        canvasToBlob(src, 'image/jpeg', 0.86),
      ]);
      const fd = new FormData();
      fd.append('user', user.id);
      fd.append('title', `Ảnh ${new Date().toLocaleDateString('vi-VN')}`);
      fd.append('group_id', existing?.group_id || `g${Date.now()}`);
      fd.append('version', String((existing?.version || 0) + 1));
      fd.append('state', JSON.stringify(state));
      fd.append('image', imgBlob, 'image.jpg');
      fd.append('thumb', thumbBlob, 'thumb.jpg');
      fd.append('source', srcBlob, 'source.jpg');
      await editsApi.create(fd);
      setSheet('none');
      showToast('Đã lưu vào thư viện');
      onSaved();
    } catch {
      showToast('Lưu thất bại, kiểm tra kết nối rồi thử lại');
    } finally {
      setBusyMsg(null);
    }
  };

  /* ── filter thumbnails ── */
  const filterThumbs = useMemo(() => {
    const stage = renderer.buildStage(state, 150);
    const srcCtx = stage.getContext('2d', { willReadFrequently: true });
    if (!srcCtx) return [];
    const base = srcCtx.getImageData(0, 0, stage.width, stage.height);
    const list: { id: string; url: string }[] = [];
    for (const f of FILTERS) {
      const c = document.createElement('canvas');
      c.width = base.width;
      c.height = base.height;
      const ctx = c.getContext('2d')!;
      const copy = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
      applyColorPass(copy.data, state.adjust, f, 1, base.width, base.height);
      ctx.putImageData(copy, 0, 0);
      list.push({ id: f.id, url: c.toDataURL('image/jpeg', 0.75) });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderer, state.crop.x, state.crop.y, state.crop.w, state.crop.h, state.rotate, state.flipH]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCat, setActiveCat] = useState<string>('beauty');
  /* VÒNG 76 (feat3) — tầng đang chọn của dải chip kiểu Meitu
   * ('auto' = Tự động, 'manual' = Thủ công). Đồng bộ theo tool đang mở
   * (xem useEffect [tool] bên dưới) để chip đang mở luôn hiện trong dải. */
  const [stripTier, setStripTier] = useState<ToolTier>('manual');
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tool) return;
    const found = EDITOR_CATEGORIES.find((c) => (c.tools as readonly string[]).includes(tool));
    if (found) {
      setActiveCat((prev) => (prev === found.key ? prev : found.key));
    }
    setStripTier(toolTier(tool));
  }, [tool]);

  useEffect(() => {
    dockRef.current?.scrollTo({ left: dockRef.current.scrollWidth });
  }, [activeCat]);

  const catTools = EDITOR_CATEGORIES.find((c) => c.key === activeCat)!;
  const dockTools = catTools.tools.map((k) => getTool(k)).filter(Boolean) as ToolDef[];
  /* VÒNG 76 (feat3) — chip của dải Meitu: tool cùng category với tool
   * đang mở, lọc theo tầng đang chọn (fallback toàn bộ category khi
   * tầng đó trống — xem stripChipKeys). Dock bên dưới giữ nguyên. */
  const stripTools = stripChipKeys(catTools.tools as unknown as ToolKey[], stripTier)
    .map((k) => getTool(k))
    .filter(Boolean) as ToolDef[];

  /* ── UI ── */
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-black"
      onPointerDown={() => {
        if (!interacting) setInteracting(true);
      }}
      onPointerUp={() => {
        if (interacting) setInteracting(false);
      }}
      onPointerCancel={() => setInteracting(false)}
    >
      {/* Top bar */}
      <header className="relative flex items-center justify-between px-3 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <button
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1F1F1F] text-white"
          aria-label="Đóng"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="flex items-center gap-5">
          <button
            onClick={undo}
            disabled={!undoStack.length && !snapshotRef.current}
            aria-label="Hoàn tác"
            className="text-white disabled:opacity-30"
          >
            <Undo2 size={20} strokeWidth={2} />
          </button>
          <button
            onClick={redo}
            disabled={!redoStack.length}
            aria-label="Làm lại"
            className="text-white disabled:opacity-30"
          >
            <Redo2 size={20} strokeWidth={2} />
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSheet('export')}
            className="flex h-[29px] items-center justify-center rounded-full bg-[#F8F8F8] px-3.5 text-sm font-semibold text-black"
          >
            Lưu
          </button>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menu"
            className="flex h-[29px] w-[29px] items-center justify-center rounded-full bg-[#F8F8F8] px-0 text-black"
          >
            <EllipsisVertical size={16} />
          </button>
        </div>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-3 top-12 z-50 w-44 rounded-2xl border border-white/10 bg-[#1C1C1E] py-1 text-sm text-white shadow-xl">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setSheet('export');
                }}
                className="w-full px-4 py-2.5 text-left"
              >
                Xuất ảnh
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  void doSave();
                }}
                className="w-full px-4 py-2.5 text-left"
              >
                Lưu vào thư viện
              </button>
            </div>
          </>
        )}
      </header>

      {/* Canvas */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden"
        onWheel={handleWheelZoom}
      >
        <div
          className="relative inline-block max-h-full transition-transform duration-100 ease-out will-change-transform"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          <canvas
            ref={canvasRef}
            className={`${tool === null ? 'max-h-[62vh]' : 'max-h-[50vh]'} w-auto max-w-full rounded-none`}
            style={{ touchAction: 'none' }}
            onPointerDown={onCanvasDown}
            onPointerMove={onCanvasMove}
            onPointerUp={onCanvasUp}
            onPointerCancel={onCanvasUp}
          />
          {/* V76 feat2 (NV2b): vòng tròn trắng ngắn tại chỗ vừa chấm xoá
            mụn (như Meitu) — chỉ là overlay phản hồi, không đổi pixel. */}
          {tool === 'heal' && healRing && (
            <span
              key={healRing.key}
              data-testid="heal-ring"
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.3)]"
              style={{ left: `${healRing.x * 100}%`, top: `${healRing.y * 100}%`, width: `${healRing.r * 200}%`, aspectRatio: '1 / 1' }}
            />
          )}
          {/* VÒNG 42 (F4): vòng tròn marker nhỏ tại mỗi điểm đã tẩy 1 chạm
            (chỉ hiện khi đang mở tool Tẩy 1 chạm). */}
          {tool === 'onetap' &&
            (state.oneTap ?? []).map((s, i) => (
              <span
                key={`onetap-${i}`}
                className="pointer-events-none absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-pink-500 bg-pink-500/25"
                style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: 18, height: 18 }}
              >
                <span className="block h-1 w-1 rounded-full bg-pink-500" />
              </span>
            ))}
          {/* VÒNG 43 (F6): vòng tròn đứt nét tại mỗi vật đã xoá 1 chạm
            (đường kính theo bán kính vật, chỉ hiện khi mở tool Tẩy 1 chạm). */}
          {tool === 'onetap' &&
            (state.oneTapObjects ?? []).map((s, i) => (
              <span
                key={`onetap-object-${i}`}
                className="pointer-events-none absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-pink-500 bg-pink-500/10"
                style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${s.r * 200}%` }}
              />
            ))}
          {/* VÒNG 42 (F5) — Thay chữ: viền đứt của hộp đang kéo khoanh vùng. */}
          {tool === 'textreplace' && textReplaceDraft && textReplaceDraft.w > 0 && textReplaceDraft.h > 0 && (
            <div
              className="pointer-events-none absolute z-10 rounded-[2px] border-2 border-dashed border-pink-500 bg-pink-500/10"
              style={{
                left: `${textReplaceDraft.x * 100}%`,
                top: `${textReplaceDraft.y * 100}%`,
                width: `${textReplaceDraft.w * 100}%`,
                height: `${textReplaceDraft.h * 100}%`,
              }}
            />
          )}
          {/* VÒNG 42 (F1): khung vùng khảm đã tạo + khung nháp đang kéo
              (chỉ hiện khi tool Khảm đang mở; pixel hoá thật do render()).
              VÒNG 43 (F5): vùng tam giác/tự do vẽ bằng SVG polygon theo
              `points` (toạ độ tương đối khung stage); nháp đa giác đang
              chạm/kéo + nút Hoàn tất / Huỷ điểm.
              VÒNG 44 (F3): vùng đang CHỌN (chạm trực tiếp lên canvas) tô
              sáng — viền liền + tô đậm hơn vùng thường; chỉ là lớp phủ UI
              (div/svg trên canvas), KHÔNG đổi pixel đã pixel hoá. Thanh
              tác vụ nổi đặt sát vùng đã chọn: chỉnh cỡ ô tại chỗ + Xoá.
              VÒNG 46 (F5): thanh đặt bằng mosaicBarPlacement với chiều
              cao đo thật — trên vùng nếu đủ chỗ, không thì dưới vùng,
              không phủ lên vùng. VÒNG 47 (F5): vùng cao gần kín stage
              thì thanh thu gọn thành nút `⋯` đặt lệch ra ngoài vùng
              (không phủ lên vùng); bấm `⋯` để mở rộng lại thanh đầy đủ. */}
          {tool === 'mosaictool' && (
            <>
              {(state.mosaicTool?.regions ?? []).map((r) => {
                // VÒNG 44 (F3): vùng được chọn tô sáng để nhận biết.
                const isSel = r.id === mosaicSelectedId;
                return (r.shape === 'triangle' || r.shape === 'free') && r.points && r.points.length >= 3 ? (
                  <svg
                    key={r.id}
                    className="pointer-events-none absolute inset-0 z-10 h-full w-full"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    <polygon
                      points={r.points.map((pt) => `${pt.x * 100},${pt.y * 100}`).join(' ')}
                      fill={isSel ? 'rgba(236,72,153,0.30)' : 'rgba(244,114,182,0.08)'}
                      stroke={isSel ? '#ec4899' : '#f472b6'}
                      strokeWidth={isSel ? 1.1 : 0.6}
                      strokeDasharray={isSel ? undefined : '2 1.2'}
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                ) : (
                  <div
                    key={r.id}
                    className={`pointer-events-none absolute z-10 border-2 ${
                      isSel ? 'border-solid border-pink-500 bg-pink-500/20' : 'border-dashed border-pink-400'
                    }`}
                    style={{
                      left: `${r.x * 100}%`,
                      top: `${r.y * 100}%`,
                      width: `${r.w * 100}%`,
                      height: `${r.h * 100}%`,
                      borderRadius: r.shape === 'ellipse' ? '50%' : undefined,
                    }}
                  />
                );
              })}
              {mosaicSelected &&
                (() => {
                  const r = mosaicSelected;
                  const idx = (state.mosaicTool?.regions ?? []).findIndex((x) => x.id === r.id);
                  // VÒNG 46 (F5): đặt thanh bằng mosaicBarPlacement với
                  // chiều cao thanh ĐO THẬT (mosaicBarH) — trên vùng nếu
                  // đủ chỗ, không thì dưới vùng; thanh không bao giờ phủ
                  // lên vùng khi còn đủ chỗ ở 1 trong 2 phía (lỗi V45:
                  // lệch cố định 0,085 trong khi thanh thật cao tới
                  // ~0,19 stage với ảnh rộng/thấp nên mép dưới thanh
                  // tràn xuống phủ mép trên vùng và nuốt chạm).
                  // VÒNG 47 (F5): vùng cao gần kín stage (cả 2 phía
                  // đều không đủ chỗ → place.collapsed) thì thanh THU
                  // GỌN thành nút `⋯` đặt lệch ngang ra ngoài vùng
                  // (mosaicCollapsedBarPlacement) để không phủ lên
                  // vùng; bấm `⋯` thì mở rộng lại thanh đầy đủ (lúc
                  // đó thanh phủ 1 phần vùng — người dùng tự chọn),
                  // bấm `⋯` trên thanh đầy đủ thì thu gọn lại.
                  // VÒNG 48 (F5): vùng phủ kín cả chiều ngang thì
                  // nút `⋯` đặt vào khe dọc trên/dưới vùng (cỡ thật
                  // của nút 28px, nhỏ hơn thanh đầy đủ); vùng phủ
                  // kín gần hết stage thì nút quét dọc mép stage
                  // chọn chỗ không che đỉnh nào của vùng.
                  // VÒNG 49 (F5): TRẢ NỢ V48 — fallback giờ chọn vị
                  // trí KHÔNG GIAO HÌNH THẬT của vùng trước (đa giác
                  // lõm/tam giác: nút trong bbox vẫn có thể không
                  // chạm vùng); khi nút 28px không còn vị trí nào
                  // không giao thì THU NHỎ nút theo bậc 28→24→20→
                  // 16px (mosaicCollapsedBarPlacementSized) — chỉ
                  // khi đã đo được cỡ stage để cỡ render = cỡ tính
                  // toán; chưa đo được thì giữ nút 28px + placement
                  // thường như V48.
                  // VÒNG 50 (F5): khi thu nhỏ tới 16px vẫn giao (690
                  // case V49) thì nút đặt NGOÀI stage (xem khối
                  // isCollapsed dưới: WithOutside + lề đo thật).
                  const place = mosaicBarPlacement(r, mosaicBarH);
                  const isCollapsed = place.collapsed && !mosaicBarExpanded;
                  // VÒNG 48 (F5): nút `⋯` cao/rộng cố định 28px
                  // (h-7 w-7) — truyền cỡ THẬT của nút theo % stage
                  // (28 / cỡ stage đo được) cho mosaicCollapsed-
                  // BarPlacement; V47 truyền chiều cao thanh đầy đủ
                  // nên khe dọc không bao giờ vừa cho nút khi vùng
                  // phủ kín ngang (nợ V47, sửa ở vòng này). Chưa đo
                  // được cỡ stage thì dùng chiều cao thanh đầy đủ
                  // làm chặn trên an toàn cho nút.
                  const btnH = mosaicStagePx ? Math.min(0.5, 28 / mosaicStagePx.h) : mosaicBarH;
                  const btnW = mosaicStagePx ? Math.min(0.5, 28 / mosaicStagePx.w) : 0.08;
                  // VÒNG 50 (F5): TRẢ NỢ V49 — trong stage không còn chỗ
                  // nào không giao vùng (690 case: khe mọi phía < 16px)
                  // thì nút đặt NGOÀI stage vào lề letterbox quanh ảnh
                  // (mosaicCollapsedBarPlacementWithOutside, nút 28px
                  // giữ nguyên, thu nhỏ tới 16px nếu lề hẹp); chỉ khi
                  // lề cũng không đủ (stage lấp kín container) thì giữ
                  // fallback V49 cũ trong stage. Chưa đo được cỡ stage
                  // thì giữ nút 28px + placement thường như V48.
                  if (isCollapsed) {
                    const best = mosaicStagePx ? mosaicCollapsedBarPlacementWithOutside(r, btnH, btnW, mosaicStagePx, mosaicStageMargins) : null;
                    const cPlace = best ?? mosaicCollapsedBarPlacement(r, btnH, btnW);
                    // VÒNG 53 (F5): bước 4 — QUYẾT ĐỊNH X81: khi bước
                    // 1–3 đã bó tay (nút trả về vẫn giao vùng) thì cho
                    // nút che một phần vùng CÓ KIỂM SOÁT (không che
                    // điểm chạm nào, diện tích che ≤ 256px²) thay vì
                    // giữ fallback V49 (nút 28px che tới 784px²).
                    // Chỉ chạy khi đã đo được cỡ stage + lề; chưa đo
                    // được thì giữ fallback như cũ. WithOutside giữ
                    // nguyên (repoint V51 còn đúng baseline) — bước
                    // 4 nằm ngoài, sau nó.
                    // VÒNG 54 (F5): bước 4 mô phỏng cả kẹp V52 để giữ
                    // trần hiển thị; ưu tiên vị trí không che điểm chạm
                    // sau kẹp. Chưa đo cửa sổ thì dùng đúng placement V53.
                    const overlap =
                      best && mosaicStagePx && mosaicStageMargins && mosaicButtonIntersectsRegion(r, best.top, best.left, best.btnH, best.btnW)
                        ? mosaicCollapsedBarOverlapPlacement(r, mosaicStagePx, mosaicStageMargins, mosaicStageVisible)
                        : null;
                    // Vị trí/cỡ HIỂN THỊ: bước 4 thắng khi có, không
                    // thì giữ đúng cPlace/best của V50 như trên.
                    const shownPlace = overlap ?? cPlace;
                    const shown = overlap ?? best;
                    // VÒNG 49 (F5): cỡ nút render (px) = cỡ placement
                    // đã dùng (btnH × cao stage, btnW × rộng stage);
                    // chưa đo được stage thì giữ 28px cố định như V48.
                    const btnPxW = best && mosaicStagePx ? Math.max(1, Math.round(best.btnW * mosaicStagePx.w)) : 28;
                    const btnPxH = best && mosaicStagePx ? Math.max(1, Math.round(best.btnH * mosaicStagePx.h)) : 28;
                    // VÒNG 53 (F5): bước 4 có thể đổi cỡ nút — cỡ
                    // render cuối cùng lấy theo nút hiển thị (shown).
                    const btnPxWShown = overlap && mosaicStagePx ? Math.max(1, Math.round(overlap.btnW * mosaicStagePx.w)) : btnPxW;
                    const btnPxHShown = overlap && mosaicStagePx ? Math.max(1, Math.round(overlap.btnH * mosaicStagePx.h)) : btnPxH;
                    // VÒNG 52 (F5): (b) kẹp nút `⋯` vào cửa sổ stage
                    // nhìn thấy được khi zoom to — nút fallback ở
                    // mép stage trên (top=0) khi stage tràn khỏi
                    // container sẽ bị kẹp xuống mép trên container
                    // (đo thật H6 desktop: y=−160 → y=48) để bấm
                    // được bằng chuột thật; nút đã trong cửa sổ
                    // (zoom 1, ngoài stage, bám mép) thì kẹp trả
                    // đúng vị trí cũ, không đổi gì. Kẹp chỉ đổi vị
                    // trí hiển thị của kết quả đã chọn; bước 4 V54 đã
                    // tính trước cùng phép kẹp này.
                    const viewClamp = mosaicClampRectToVisibleStage(
                      shownPlace.top,
                      shownPlace.left,
                      shown ? shown.btnH : btnH,
                      shown ? shown.btnW : btnW,
                      mosaicStageVisible,
                    );
                    return (
                      <div
                        ref={mosaicBarRef}
                        role="button"
                        tabIndex={0}
                        data-testid="mosaic-bar-expand"
                        data-bar-side={place.side}
                        data-bar-collapsed="true"
                        // V53: data-btn-shrunk giữ nghĩa V49/V50 (bước
                        // WithOutside có thu nhỏ không — luôn false khi
                        // bước 4 chạy, vì fallback V49 không thu nhỏ);
                        // cỡ nút hiển thị thật khi bước 4 chạy xem
                        // data-btn-overlap-px2 + box đo được.
                        data-btn-shrunk={best?.shrunk ? 'true' : 'false'}
                        data-btn-outside={best?.outside ? 'true' : 'false'}
                        data-btn-outside-side={best?.outside ? best.side : undefined}
                        data-btn-edge-hug={best?.edgeHug ? 'true' : 'false'}
                        data-btn-edge-hug-side={best?.edgeHug ? best.side : undefined}
                        data-btn-overlap={overlap ? 'true' : 'false'}
                        data-btn-overlap-side={overlap ? overlap.side : undefined}
                        data-btn-overlap-px2={overlap ? String(Math.round(overlap.overlapPx2 * 10) / 10) : undefined}
                        data-btn-overlap-displayed-px2={
                          overlap?.displayedOverlapPx2 !== undefined
                            ? String(Math.round(overlap.displayedOverlapPx2 * 10) / 10)
                            : undefined
                        }
                        data-btn-overlap-window-fallback={overlap?.windowFallback}
                        data-btn-view-clamped={viewClamp.clamped ? 'true' : 'false'}
                        aria-label="Mở rộng thanh tác vụ vùng"
                        className={`absolute z-20 flex items-center justify-center rounded-full bg-black/75 font-semibold text-white shadow ${
                          btnPxHShown < 28 ? 'text-[10px]' : 'text-[11px]'
                        }`}
                        style={{ left: `${viewClamp.left * 100}%`, top: `${viewClamp.top * 100}%`, width: `${btnPxWShown}px`, height: `${btnPxHShown}px` }}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => setMosaicBarExpanded(true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setMosaicBarExpanded(true);
                        }}
                      >
                        ⋯
                      </div>
                    );
                  }
                  const topPct = place.top * 100;
                  const leftPct = Math.min(62, Math.max(0, r.x * 100));
                  // VÒNG 52 (F5): (a) thanh đầy đủ đang mở rộng ở
                  // zoom to thì dùng vị trí đã kẹp vào container
                  // (effect đo rect thật đặt mosaicExpandedBarClamp);
                  // chưa kẹp / không cần kẹp thì dùng vị trí V47 như
                  // cũ. Chỉ áp dụng khi thanh đang mở rộng từ nút
                  // thu gọn (place.collapsed) — thanh thường (không
                  // thu gọn) giữ nguyên vị trí V46/V47.
                  const barTopPct = place.collapsed && mosaicExpandedBarClamp ? mosaicExpandedBarClamp.top * 100 : topPct;
                  const barLeftPct = place.collapsed && mosaicExpandedBarClamp ? mosaicExpandedBarClamp.left * 100 : leftPct;
                  return (
                    <div
                      ref={mosaicBarRef}
                      data-testid="mosaic-selected-bar"
                      data-bar-side={place.side}
                      data-bar-collapsed="false"
                      data-bar-view-clamped={place.collapsed && mosaicExpandedBarClamp ? 'true' : 'false'}
                      className="absolute z-20 flex items-center gap-1 rounded-full bg-black/75 px-2 py-1 text-[11px] font-semibold text-white shadow"
                      style={{ left: `${barLeftPct}%`, top: `${barTopPct}%` }}
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <span>
                        Vùng {idx + 1} · ô {r.block}px
                      </span>
                      <button
                        type="button"
                        aria-label="Giảm cỡ ô vùng đã chọn"
                        className="rounded-full bg-white/20 px-2 py-0.5"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => stepMosaicSelectedBlock(-4)}
                      >
                        Ô −
                      </button>
                      <button
                        type="button"
                        aria-label="Tăng cỡ ô vùng đã chọn"
                        className="rounded-full bg-white/20 px-2 py-0.5"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => stepMosaicSelectedBlock(4)}
                      >
                        Ô +
                      </button>
                      <button
                        type="button"
                        className="rounded-full bg-pink-500 px-2 py-0.5"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={deleteMosaicSelected}
                      >
                        Xoá vùng
                      </button>
                      <button
                        type="button"
                        aria-label="Bỏ chọn vùng"
                        className="rounded-full bg-white/20 px-2 py-0.5"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => setMosaicSelectedId(null)}
                      >
                        ✕
                      </button>
                      {place.collapsed && (
                        <button
                          type="button"
                          aria-label="Thu gọn thanh tác vụ vùng"
                          className="rounded-full bg-white/20 px-2 py-0.5"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => setMosaicBarExpanded(false)}
                        >
                          ⋯
                        </button>
                      )}
                    </div>
                  );
                })()}
              {mosaicDraft && mosaicDraft.w > 0 && mosaicDraft.h > 0 && (
                <div
                  className="pointer-events-none absolute z-10 border-2 border-solid border-pink-500 bg-pink-500/10"
                  style={{
                    left: `${mosaicDraft.x * 100}%`,
                    top: `${mosaicDraft.y * 100}%`,
                    width: `${mosaicDraft.w * 100}%`,
                    height: `${mosaicDraft.h * 100}%`,
                    borderRadius: (state.mosaicTool?.shape ?? 'rect') === 'ellipse' ? '50%' : undefined,
                  }}
                />
              )}
              {mosaicPolyDraft && mosaicPolyDraft.points.length > 0 && (
                <svg
                  className="pointer-events-none absolute inset-0 z-10 h-full w-full"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  <polyline
                    points={mosaicPolyDraft.points.map((pt) => `${pt.x * 100},${pt.y * 100}`).join(' ')}
                    fill="none"
                    stroke="#ec4899"
                    strokeWidth={0.6}
                    vectorEffect="non-scaling-stroke"
                  />
                  {mosaicPolyDraft.points.map((pt, i) => (
                    <circle
                      key={i}
                      cx={pt.x * 100}
                      cy={pt.y * 100}
                      r={i === 0 ? 1.1 : 0.7}
                      fill={i === 0 ? '#ec4899' : '#fff'}
                      stroke="#ec4899"
                      strokeWidth={0.3}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                </svg>
              )}
              {mosaicPolyDraft && mosaicPolyDraft.points.length >= 1 && (
                <div className="absolute bottom-2 left-1/2 z-20 flex -translate-x-1/2 gap-2">
                  {mosaicPaused && (
                    <button
                      type="button"
                      data-testid="mosaic-resume-draw"
                      className="pointer-events-auto rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white shadow"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        // VÒNG 45 (F7): quay lại vẽ — lần chạm sau đó là
                        // điểm đa giác dù nằm trong vùng đã có.
                        setMosaicPaused(false);
                        mosaicResumeOnce.current = true;
                      }}
                    >
                      Tiếp tục vẽ ({mosaicPolyDraft.points.length} điểm đã giữ)
                    </button>
                  )}
                  {(state.mosaicTool?.shape ?? 'rect') === 'free' && mosaicPolyDraft.points.length >= 3 && (
                    <button
                      type="button"
                      className="pointer-events-auto rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white shadow"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        const newId = `m${Date.now()}`;
                        const region = pointsToRegion(mosaicPolyDraft.points, 'free', state.mosaicTool?.block ?? 16, newId);
                        const ok = commitMosaicRegion(region);
                        mosaicTapPoints.current = [];
                        setMosaicPolyDraft(null);
                        setMosaicPaused(false);
                        mosaicResumeOnce.current = false;
                        if (ok) setMosaicSelectedId(newId);
                        else showToast('Đa giác quá nhỏ — chạm rộng hơn để tạo vùng khảm');
                      }}
                    >
                      Hoàn tất đa giác ({mosaicPolyDraft.points.length} điểm)
                    </button>
                  )}
                  <button
                    type="button"
                    className="pointer-events-auto rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-pink-600 shadow"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      mosaicTapPoints.current = [];
                      setMosaicPolyDraft(null);
                      setMosaicPaused(false);
                      mosaicResumeOnce.current = false;
                    }}
                  >
                    Huỷ điểm đã chạm
                  </button>
                </div>
              )}
            </>
          )}
          {comparing && (
            <canvas
              ref={beforeRef}
              className="pointer-events-none absolute inset-0 h-full w-full rounded-none"
              style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
            />
          )}
          {comparing && splitCurtain && (
            <>
              <div
                className="absolute inset-y-0 z-10 w-11 -translate-x-1/2 cursor-ew-resize touch-none"
                style={{ left: `${comparePos}%` }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.target as HTMLElement).setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (e.buttons === 1) handleSplitDrag(e);
                }}
              >
                <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white shadow" />
                <div className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-zinc-900 shadow-lg">
                  <span className="text-[11px] font-bold">⇔</span>
                </div>
              </div>
              <span className="absolute left-2 top-2 z-10 rounded-full bg-black/60 px-2 py-1 text-[11px] font-medium text-white">
                Trước
              </span>
              <span className="absolute right-2 top-2 z-10 rounded-full bg-pink-500/90 px-2 py-1 text-[11px] font-medium text-white">
                Sau
              </span>
            </>
          )}
          {maskBusy && (
            <div className="absolute inset-0 flex items-center justify-center rounded-none bg-black/70 text-sm font-medium text-white">
              Đang tách nền...
            </div>
          )}
          {busyMsg && (
            <div className="absolute inset-0 flex items-center justify-center rounded-none bg-black/80 text-sm font-semibold text-white">
              {busyMsg}
            </div>
          )}
          {/* VÒNG 8: đường neo dáng — kéo trực tiếp trên ảnh */}
          {tool === 'body' && (
            <div className="pointer-events-none absolute inset-0">
              {[
                { y: state.body.shoulderY, label: 'Vai' },
                { y: state.body.waistY, label: 'Eo' },
                { y: state.body.ankleY, label: 'Cổ chân' },
              ].map((g) => (
                <div key={g.label} className="absolute left-0 right-0" style={{ top: `${g.y * 100}%` }}>
                  <div className="border-t-2 border-dashed border-pink-500/70" />
                  <span className="absolute -top-2.5 left-2 rounded-full bg-pink-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                    {g.label}
                  </span>
                </div>
              ))}
            </div>
          )}
          {/* VÒNG 21 (D18): orb Relight kéo được trực tiếp trên canvas */}
          {tool === 'relight' && state.relight.preset !== 'off' && (
            <div className="pointer-events-none absolute inset-0">
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${state.relight.x * 100}%`, top: `${state.relight.y * 100}%` }}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-amber-400/85 shadow-[0_0_16px_4px_rgba(251,191,36,0.65)]">
                  <div className="h-3 w-3 rounded-full bg-white" />
                </div>
              </div>
            </div>
          )}
          {/* VÒNG 10: khung crop kéo tự do / 4 góc phối cảnh */}
          {tool === 'crop' && (
            <CropOverlay
              cropCorners={cropDisplayCorners()}
              perspective={state.perspective}
              perspectiveMode={perspectiveMode}
              onDown={onCropOverlayDown}
              onMove={onCropOverlayMove}
              onUp={onCropOverlayUp}
            />
          )}
        </div>
        {showHint && (
          <div className="pointer-events-none absolute bottom-2 left-1/2 max-w-[calc(100%-2rem)] -translate-x-1/2 whitespace-nowrap rounded-full bg-black/50 px-2.5 py-1 text-center text-[11px] leading-snug text-zinc-300">
            {Math.round(zoom * 100)}% · Kéo để di chuyển · Lăn/chụm để zoom
          </div>
        )}
      </div>

      {/* Hàng dưới ảnh: Trước/sau (Layers) + Chia đôi (Columns2) */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <button
          onPointerDown={() => setComparing(true)}
          onPointerUp={() => setComparing(false)}
          onPointerLeave={() => setComparing(false)}
          aria-label="Trước/sau"
          className="text-white/90"
        >
          <Layers size={16} />
        </button>
        <button
          onClick={() => {
            const next = !splitCurtain;
            setSplitCurtain(next);
            setComparing(next);
          }}
          aria-label="Chia đôi"
          aria-pressed={splitCurtain}
          className={splitCurtain ? 'text-[#F01E47]' : 'text-white/90'}
        >
          <Columns2 size={16} />
        </button>
      </div>

      {comparing && (
        <div className="px-6">
          <input
            type="range"
            min={0}
            max={100}
            value={comparePos}
            onChange={(e) => setComparePos(Number(e.target.value))}
            style={{ ['--pct' as string]: `${comparePos}%` }}
          />
        </div>
      )}

      {/* Panel + Dock — V74 feat (3): thanh công cụ nổi kiểu Facebook:
          nhấc khỏi mép dưới (mb = safe-area + 12px đệm) để chừa chỗ cho
          thanh Home iPhone, bo tròn + bóng + viền, nền tách khỏi mép màn hình.
          Trước đây: flush mép dưới (safe-bottom, border-t, nền đen liền mép). */}
      <div className="mx-3 mb-[calc(env(safe-area-inset-bottom,0px)+12px)] rounded-[28px] bg-[#1a1a1a] px-1 pb-2 pt-2 shadow-[0_16px_40px_rgba(0,0,0,0.6)] ring-1 ring-white/10">
        {/* VÒNG 76 (feat3) — Dải chip kiểu Meitu: chỉ hiện khi 1 tool đang
            mở. Hàng tầng Tự động / Thủ công + nút ✓ xác nhận (đóng panel,
            giữ nguyên chỉnh sửa) ở trên; dải chip cuộn ngang (icon + tên)
            ở dưới — chạm chip nào thì pickTool mở ĐÚNG panel tool đó
            (tool state duy nhất nên panel cũ tự đóng), dải vẫn hiện để
            đổi tool khác. Dock nổi V74 bên dưới giữ nguyên, không che
            dải (dải nằm trong cùng khung dock, phía trên panel). */}
        {tool && (
          <div data-testid="tool-strip" className="px-2 pb-1 pt-1">
            <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
              <div className="flex gap-1 rounded-full bg-white/10 p-0.5" role="tablist" aria-label="Tầng công cụ">
                {(
                  [
                    ['auto', 'Tự động'],
                    ['manual', 'Thủ công'],
                  ] as const
                ).map(([tier, label]) => (
                  <button
                    key={tier}
                    type="button"
                    role="tab"
                    aria-selected={stripTier === tier}
                    data-testid={`strip-tier-${tier}`}
                    onClick={() => setStripTier(tier)}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition ${
                      stripTier === tier ? 'bg-white text-black' : 'text-white/80'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                data-testid="strip-confirm"
                aria-label="Xác nhận"
                title="Xác nhận"
                onClick={() => setTool(null)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F01E47] text-white"
              >
                <Check size={16} strokeWidth={3} />
              </button>
            </div>
            <div data-testid="tool-chip-strip" className="flex gap-1 overflow-x-auto no-scrollbar">
              {stripTools.map((t) => {
                const Icon = t.icon;
                const locked = t.premium && !isPremium;
                const active = tool === t.key;
                return (
                  <button
                    key={`strip-${t.key}`}
                    type="button"
                    data-testid={`tool-chip-${t.key}`}
                    aria-pressed={active}
                    onClick={() => void pickTool(t)}
                    className={`flex min-w-[56px] shrink-0 flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[11px] font-medium transition ${
                      active ? 'bg-[#F01E47] text-white' : 'bg-white/10 text-white'
                    }`}
                  >
                    <span className="relative flex h-6 w-6 items-center justify-center">
                      <Icon size={22} strokeWidth={1.8} />
                      {locked && (
                        <span className="absolute -right-1.5 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#CB6F84] text-white">
                          <Lock size={9} />
                        </span>
                      )}
                    </span>
                    <span className="max-w-[64px] truncate leading-tight">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {tool && (
          <div className="meitu-panel mb-2 max-h-[34vh] overflow-y-auto no-scrollbar px-4 text-white">
            <Panel
              tool={tool}
              state={state}
              patch={patch}
              begin={begin}
              end={end}
              brush={brush}
              setBrush={setBrush}
              filterThumbs={filterThumbs}
              applyRatio={applyRatio}
              textValue={textValue}
              setTextValue={setTextValue}
              textColor={textColor}
              setTextColor={setTextColor}
              drawColor={drawColor}
              setDrawColor={setDrawColor}
              stickerColor={stickerColor}
              setStickerColor={setStickerColor}
              addText={addText}
              addSticker={addSticker}
              drawBrush={drawBrush}
              setDrawBrush={setDrawBrush}
              landmarks={landmarks}
              anchorSticker={anchorSticker}
              addTextTemplate={addTextTemplate}
              selected={selected}
              updateSelected={updateSelected}
              onSelectOverlay={setSelectedId}
              faceState={faceState}
              hairCoverage={hairCoverage}
              hairStatus={hairStatus}
              requestHairAnalysis={requestHairAnalysis}
              cropLock={cropLock}
              setCropLock={setCropLock}
              perspectiveMode={perspectiveMode}
              setPerspectiveMode={setPerspectiveMode}
              renderer={renderer}
              onLocalBrushChange={setLocalBrushActive}
              onAutoHeal={handleAutoHeal}
              /* VÒNG 76 (feat3) — panel Làm đẹp (đã tách) trỏ sang chip Xoá mụn. */
              onOpenTool={(k) => {
                const d = getTool(k);
                if (d) void pickTool(d);
              }}
              liquifyMode={liquifyMode}
              setLiquifyMode={setLiquifyMode}
              moleMark={moleMark}
              setMoleMark={setMoleMark}
              liquifySize={liquifySize}
              setLiquifySize={setLiquifySize}
              liquifyStrength={liquifyStrength}
              setLiquifyStrength={setLiquifyStrength}
              selectionMask={selectionMask}
              selectionStatus={selectionStatus}
              selectionCoverage={selectionCoverage}
              requestSelection={requestSelection}
              eraseProgress={eraseProgress}
              getPreviewCanvas={() => canvasRef.current}
              renderExport={renderExport}
              textReplaceDraft={textReplaceDraft}
              textReplaceSelected={textReplaceSelected}
              selectTextReplace={setTextReplaceSelected}
              mosaicSelectedId={mosaicSelectedId}
              setMosaicSelectedId={setMosaicSelectedId}
            />
          </div>
        )}
        <div ref={dockRef} className="flex gap-0 overflow-x-auto no-scrollbar px-2 pb-1">
          {dockTools.map((t) => {
            const Icon = t.icon;
            const locked = t.premium && !isPremium;
            const active = tool === t.key;
            return (
              <button
                key={`tool-${t.key}`}
                onClick={() => pickTool(t)}
                className={`flex min-w-[52px] shrink-0 flex-col items-center gap-0.5 px-0.5 py-1.5 text-[12px] font-medium transition ${
                  active ? 'text-[#F01E47]' : 'text-white'
                }`}
              >
                <span className="relative flex h-6 w-6 items-center justify-center">
                  <Icon size={24} strokeWidth={1.8} />
                  {locked && (
                    <span className="absolute -right-1.5 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#CB6F84] text-white">
                      <Lock size={9} />
                    </span>
                  )}
                </span>
                <span className="leading-tight">{t.label}</span>
              </button>
            );
          })}
          {EDITOR_CATEGORIES.map((c) => {
            const Icon = c.icon;
            const active = activeCat === c.key;
            return (
              <button
                key={`cat-${c.key}`}
                onClick={() => {
                  setActiveCat(c.key);
                  const firstTool = getTool(c.tools[0]);
                  if (firstTool) pickTool(firstTool);
                }}
                className={`flex min-w-[52px] shrink-0 flex-col items-center gap-0.5 px-0.5 py-1.5 text-[12px] font-medium transition ${
                  active ? 'text-[#F01E47]' : 'text-white'
                }`}
              >
                {Icon ? (
                  <Icon size={24} strokeWidth={1.8} />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-current text-[10px] font-bold">
                    HD
                  </span>
                )}
                <span className="leading-tight">{c.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {modal !== 'none' && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#fff6fa]">
          <div className="mx-auto w-full max-w-[560px]">
            {modal === 'auth' ? (
              <AuthScreen onBack={() => setModal('none')} />
            ) : (
              <Pricing onRequireLogin={() => setModal('auth')} onBack={() => setModal('none')} />
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="meitu-toast pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-medium shadow-lift">
          {toast}
        </div>
      )}

      {/* Export sheet */}
      {sheet !== 'none' && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={() => setSheet('none')}>
          <div
            className="w-full max-w-md rounded-t-3xl bg-[#161616] p-5 pb-[calc(1.2rem+env(safe-area-inset-bottom))] text-white"
            onClick={(e) => e.stopPropagation()}
          >
            {sheet === 'export' ? (
              <>
                <h3 className="fs-heading mb-1 text-white">Xuất ảnh</h3>
                <p className="fs-small mb-4 text-white/70">
                  {isPremium ? 'Gói Premium: ảnh HD không watermark.' : 'Bản miễn phí có watermark nhỏ ở góc ảnh.'}
                </p>
                <button onClick={doSave} className="btn btn-primary mb-2 w-full">
                  <Save size={18} /> Lưu vào thư viện
                </button>
                <button
                  onClick={() => {
                    setSheet('none');
                    setExportOpen(true);
                  }}
                  className="btn btn-ghost mb-2 w-full"
                >
                  <Download size={18} /> Tải ảnh (PNG/JPG/WebP)
                </button>
                {!isPremium && (
                  <button onClick={() => setSheet('upgrade')} className="btn btn-soft w-full">
                    <Sparkles size={18} /> Mở khoá Premium
                  </button>
                )}
              </>
            ) : (
              <>
                <h3 className="fs-heading mb-1 text-white">Tính năng Premium</h3>
                <p className="fs-small mb-4 text-white/70">
                  Nắn mặt, trang điểm ảo, 24+ filter, tách nền AI, xoá vật thể, lưu không giới hạn và ảnh không watermark.
                </p>
                <button
                  onClick={() => {
                    setSheet('none');
                    setModal('pricing');
                  }}
                  className="btn btn-primary mb-2 w-full"
                >
                  Xem các gói
                </button>
                <button onClick={() => setSheet('none')} className="btn btn-ghost w-full">
                  Để sau
                </button>
              </>
            )}
          </div>
        </div>
      )}
      {/* VÒNG 17: modal xuất PNG/JPG/WebP × 3 tier */}
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        sourceW={renderer.baseW}
        sourceH={renderer.baseH}
        fileBase={existing?.title || 'me-anh'}
        transparent={state.cutout.on && state.cutout.mode === 'transparent'}
        renderExport={renderExport}
        onDownloadBlob={handleModalDownload}
      />
    </div>
  );
}

/* VÒNG 10: overlay khung crop / phối cảnh trên canvas (SVG + tay cầm HTML). */
function CropOverlay({
  cropCorners,
  perspective,
  perspectiveMode,
  onDown,
  onMove,
  onUp,
}: {
  cropCorners: { x: number; y: number }[];
  perspective: EditState['perspective'];
  perspectiveMode: boolean;
  onDown: (e: React.PointerEvent) => void;
  onMove: (e: React.PointerEvent) => void;
  onUp: () => void;
}) {
  const pts = (quad: { x: number; y: number }[]) =>
    quad.map((p) => `${p.x * 100},${p.y * 100}`).join(' ');
  const quad = perspectiveMode ? [perspective.nw, perspective.ne, perspective.se, perspective.sw] : cropCorners;
  const handles = perspectiveMode
    ? (['nw', 'ne', 'se', 'sw'] as const).map((k) => ({ key: k, ...perspective[k] }))
    : [
        { key: 'nw', ...cropCorners[0]! },
        { key: 'ne', ...cropCorners[1]! },
        { key: 'se', ...cropCorners[2]! },
        { key: 'sw', ...cropCorners[3]! },
        { key: 'n', x: (cropCorners[0]!.x + cropCorners[1]!.x) / 2, y: (cropCorners[0]!.y + cropCorners[1]!.y) / 2 },
        { key: 'e', x: (cropCorners[1]!.x + cropCorners[2]!.x) / 2, y: (cropCorners[1]!.y + cropCorners[2]!.y) / 2 },
        { key: 's', x: (cropCorners[2]!.x + cropCorners[3]!.x) / 2, y: (cropCorners[2]!.y + cropCorners[3]!.y) / 2 },
        { key: 'w', x: (cropCorners[3]!.x + cropCorners[0]!.x) / 2, y: (cropCorners[3]!.y + cropCorners[0]!.y) / 2 },
      ];
  const lerp = (a: { x: number; y: number }, b: { x: number; y: number }, t: number) => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  });
  const thirds = [1 / 3, 2 / 3].flatMap((t) => [
    [lerp(quad[0]!, quad[1]!, t), lerp(quad[3]!, quad[2]!, t)],
    [lerp(quad[0]!, quad[3]!, t), lerp(quad[1]!, quad[2]!, t)],
  ]);
  return (
    <div
      className="absolute inset-0"
      style={{ touchAction: 'none' }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
        {/* Làm tối ngoài khung */}
        <path
          d={`M0,0 H100 V100 H0 Z M${pts(quad)} Z`}
          fillRule="evenodd"
          fill="rgba(0,0,0,0.45)"
        />
        {/* Khung + lưới 1/3 */}
        <polygon points={pts(quad)} fill="none" stroke="#ec4899" strokeWidth={0.7} />
        {!perspectiveMode &&
          thirds.map(([a, b], i) => (
            <line
              key={i}
              x1={a!.x * 100}
              y1={a!.y * 100}
              x2={b!.x * 100}
              y2={b!.y * 100}
              stroke="rgba(255,255,255,0.7)"
              strokeWidth={0.35}
            />
          ))}
      </svg>
      {handles.map((hd) => (
        <span
          key={hd.key}
          className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pink-500 bg-white shadow"
          style={{ left: `${hd.x * 100}%`, top: `${hd.y * 100}%` }}
        />
      ))}
    </div>
  );
}

function Slider({
  label,
  value,
  onChange,
  onStart,
  onEnd,
  min = 0,
  max = 1,
  step = 0.01,
  format,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (v: number) => string;
}) {
  // VÒNG 76 (feat): như Slider dùng chung — commit ở lần đổi đầu tiên +
  // kết thúc ở pointerup/cancel/lostpointercapture/blur.
  const undo = useSliderUndo(onStart, onEnd);
  return (
    <div className="mb-1">
      <div className="flex items-center justify-between text-xs font-medium text-text-dark">
        <span>{label}</span>
        <span className="text-pink-500">{format ? format(value) : Math.round(value * 100)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--pct' as string]: `${((value - min) / (max - min)) * 100}%` }}
        onPointerDown={undo.onPointerDown}
        onPointerUp={undo.onPointerUp}
        onPointerCancel={undo.onPointerCancel}
        onLostPointerCapture={undo.onLostPointerCapture}
        onBlur={undo.onBlur}
        onChange={(e) => undo.change(() => onChange(Number(e.target.value)))}
      />
    </div>
  );
}

function GroupTitle({ children }: { children: React.ReactNode }) {
  return <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">{children}</div>;
}

/* Dispatcher panel (vòng 1): tool nào có panel riêng trong registry thì render
 * panel đó; còn lại rơi về LegacyPanel (chuỗi if cũ bên dưới, giữ nguyên hành vi). */
function Panel(props: PanelProps) {
  const def = getTool(props.tool);
  if (def?.panel) {
    const CustomPanel = def.panel;
    return <CustomPanel {...props} />;
  }
  return <LegacyPanel {...props} />;
}

function LegacyPanel({
  tool,
  state,
  patch,
  begin,
  end,
  brush,
  setBrush,
  filterThumbs,
  applyRatio,
  textValue,
  setTextValue,
  textColor,
  setTextColor,
  drawColor,
  setDrawColor,
  stickerColor,
  setStickerColor,
  addText,
  addSticker,
  selected,
  updateSelected,
  faceState,
  drawBrush,
  setDrawBrush,
  anchorSticker,
  addTextTemplate,
  cropLock,
  setCropLock,
  perspectiveMode,
  setPerspectiveMode,
  eraseProgress,
  moleMark,
  setMoleMark,
  /* VÒNG 76 (feat3) — tách: quét mụn tự động + Giữ nốt ruồi chuyển từ
   * panel Làm đẹp sang đây (panel Xoá mụn — đúng tool của nó). */
  onAutoHeal,
}: PanelProps) {
  const [mkTab, setMkTab] = useState<'son' | 'ma' | 'mat' | 'mi' | 'phan' | 'sang' | 'khoi'>('son');

  if (tool === 'beauty') {
    return (
      <>
        <GroupTitle>Làm đẹp da</GroupTitle>
        <Slider label="Làm mịn da" value={state.beauty.smooth} onStart={begin} onEnd={end}
          onChange={(v) => patch({ beauty: { ...state.beauty, smooth: v } })} />
        <Slider label="Làm trắng" value={state.beauty.whiten} onStart={begin} onEnd={end}
          onChange={(v) => patch({ beauty: { ...state.beauty, whiten: v } })} />
        <Slider label="Đều màu da" value={state.beauty.evenTone} onStart={begin} onEnd={end}
          onChange={(v) => patch({ beauty: { ...state.beauty, evenTone: v } })} />
        <Slider label="Giữ chi tiết da thật" value={state.beauty.detail} onStart={begin} onEnd={end}
          onChange={(v) => patch({ beauty: { ...state.beauty, detail: v } })} />
        <Slider label="Xoá quầng thâm mắt" value={state.beauty.underEye} onStart={begin} onEnd={end}
          onChange={(v) => patch({ beauty: { ...state.beauty, underEye: v } })} />
      </>
    );
  }

  if (tool === 'reshape') {
    return (
      <>
        <GroupTitle>Nắn mặt</GroupTitle>
        <p className="mb-1 text-[11px] leading-snug text-text-dark">
          Kéo trực tiếp trên ảnh: 2 bên má để thu nhỏ mặt, cằm để V-line, mắt để to hơn — hoặc dùng thanh trượt bên dưới.
        </p>
        {faceState !== 'ok' && <p className="text-xs text-text-dark">Đang phân tích khuôn mặt...</p>}
        <Slider label="Thu nhỏ mặt" value={state.reshape.face} onStart={begin} onEnd={end}
          onChange={(v) => patch({ reshape: { ...state.reshape, face: v } })} />
        <Slider label="Mắt to" value={state.reshape.eyes} onStart={begin} onEnd={end}
          onChange={(v) => patch({ reshape: { ...state.reshape, eyes: v } })} />
        <Slider label="Mũi cao, thon" value={state.reshape.nose} onStart={begin} onEnd={end}
          onChange={(v) => patch({ reshape: { ...state.reshape, nose: v } })} />
        <Slider label="Môi đầy" value={state.reshape.lips} onStart={begin} onEnd={end}
          onChange={(v) => patch({ reshape: { ...state.reshape, lips: v } })} />
        <Slider label="Cằm V-line" value={state.reshape.chin} onStart={begin} onEnd={end}
          onChange={(v) => patch({ reshape: { ...state.reshape, chin: v } })} />
        <Slider label="Kéo dài chân" value={state.reshape.legs} onStart={begin} onEnd={end}
          onChange={(v) => patch({ reshape: { ...state.reshape, legs: v } })} />
      </>
    );
  }

  if (tool === 'makeup') {
    const combos = MAKEUP_COMBOS;
    return (
      <>
        <GroupTitle>Combo trang điểm</GroupTitle>
        <div className="mb-2 flex gap-2 overflow-x-auto no-scrollbar">
          {combos.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                begin();
                patch({
                  makeup: {
                    ...state.makeup,
                    combo: c.id,
                    lipstick: { on: true, color: c.lip.color, style: c.lip.style, intensity: c.lip.intensity },
                    blush: { on: true, color: c.blush.color, intensity: c.blush.intensity },
                    eyeshadow: { on: true, color: c.eye.color, intensity: c.eye.intensity },
                    eyeliner: { on: c.liner > 0, color: '#2b1a22', intensity: c.liner },
                    lashes: { on: c.lashes > 0, intensity: c.lashes },
                    highlight: { on: true, intensity: c.highlight },
                    contour: { on: true, intensity: c.contour },
                  },
                });
                end();
              }}
              className={`shrink-0 rounded-2xl border px-3 py-2 text-xs font-semibold ${
                state.makeup.combo === c.id ? 'border-pink-400 bg-pink-50 text-pink-600' : 'border-pink-100 bg-white'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="mb-2 flex gap-1 overflow-x-auto no-scrollbar">
          {[
            ['son', 'Son môi'],
            ['ma', 'Má hồng'],
            ['mat', 'Kẻ mắt'],
            ['mi', 'Lông mi'],
            ['phan', 'Phấn mắt'],
            ['sang', 'Highlight'],
            ['khoi', 'Contour'],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setMkTab(k as typeof mkTab)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                mkTab === k ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {mkTab === 'son' && (
          <div>
            <div className="mb-2 flex gap-1">
              {(['matte', 'gloss', 'sheer'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => { begin(); patch({ makeup: { ...state.makeup, lipstick: { ...state.makeup.lipstick, on: true, style: s } } }); end(); }}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                    state.makeup.lipstick.style === s ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
                  }`}
                >
                  {s === 'matte' ? 'Lì' : s === 'gloss' ? 'Bóng' : 'Mờ'}
                </button>
              ))}
            </div>
            <div className="mb-2 grid grid-cols-8 gap-2">
              {LIP_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => { begin(); patch({ makeup: { ...state.makeup, lipstick: { ...state.makeup.lipstick, on: true, color: c } } }); end(); }}
                  className={`h-8 w-8 rounded-full border-2 ${
                    state.makeup.lipstick.color === c ? 'border-pink-500' : 'border-white'
                  } shadow-soft`}
                  style={{ background: c }}
                  aria-label={c}
                />
              ))}
            </div>
            <Slider onStart={begin} onEnd={end} label="Độ đậm" value={state.makeup.lipstick.intensity}
              onChange={(v) => patch({ makeup: { ...state.makeup, lipstick: { ...state.makeup.lipstick, on: true, intensity: v } } })} />
            <button onClick={() => { begin(); patch({ makeup: { ...state.makeup, lipstick: { ...state.makeup.lipstick, on: false } } }); end(); }} className="text-xs text-text-dark underline">
              Tắt son
            </button>
          </div>
        )}

        {(mkTab === 'ma' || mkTab === 'phan') && (
          <div>
            <div className="mb-2 grid grid-cols-6 gap-2">
              {(mkTab === 'ma' ? BLUSH_COLORS : EYESHADOW_COLORS).map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    begin();
                    patch({
                      makeup: {
                        ...state.makeup,
                        ...(mkTab === 'ma'
                          ? { blush: { on: true, color: c, intensity: state.makeup.blush.intensity } }
                          : { eyeshadow: { on: true, color: c, intensity: state.makeup.eyeshadow.intensity } }),
                      },
                    });
                    end();
                  }}
                  className="h-9 w-9 rounded-full border-2 border-white shadow-soft"
                  style={{ background: c }}
                  aria-label={c}
                />
              ))}
            </div>
            <Slider onStart={begin} onEnd={end}
              label="Độ đậm"
              value={mkTab === 'ma' ? state.makeup.blush.intensity : state.makeup.eyeshadow.intensity}
              onChange={(v) =>
                patch({
                  makeup: {
                    ...state.makeup,
                    ...(mkTab === 'ma'
                      ? { blush: { ...state.makeup.blush, on: true, intensity: v } }
                      : { eyeshadow: { ...state.makeup.eyeshadow, on: true, intensity: v } }),
                  },
                })
              }
            />
          </div>
        )}

        {(mkTab === 'mat' || mkTab === 'mi' || mkTab === 'sang' || mkTab === 'khoi') && (
          <div>
            <Slider onStart={begin} onEnd={end}
              label="Độ đậm"
              value={
                mkTab === 'mat'
                  ? state.makeup.eyeliner.intensity
                  : mkTab === 'mi'
                    ? state.makeup.lashes.intensity
                    : mkTab === 'sang'
                      ? state.makeup.highlight.intensity
                      : state.makeup.contour.intensity
              }
              onChange={(v) =>
                patch({
                  makeup: {
                    ...state.makeup,
                    ...(mkTab === 'mat'
                      ? { eyeliner: { ...state.makeup.eyeliner, on: true, intensity: v } }
                      : mkTab === 'mi'
                        ? { lashes: { on: true, intensity: v } }
                        : mkTab === 'sang'
                          ? { highlight: { on: true, intensity: v } }
                          : { contour: { on: true, intensity: v } }),
                  },
                })
              }
            />
            <button
              onClick={() => {
                begin();
                patch({
                  makeup: {
                    ...state.makeup,
                    ...(mkTab === 'mat'
                      ? { eyeliner: { ...state.makeup.eyeliner, on: false } }
                      : mkTab === 'mi'
                        ? { lashes: { on: false, intensity: state.makeup.lashes.intensity } }
                        : mkTab === 'sang'
                          ? { highlight: { on: false, intensity: state.makeup.highlight.intensity } }
                          : { contour: { on: false, intensity: state.makeup.contour.intensity } }),
                  },
                });
                end();
              }}
              className="text-xs text-text-dark underline"
            >
              Tắt
            </button>
          </div>
        )}
      </>
    );
  }

  if (tool === 'filter') {
    return (
      <>
        <GroupTitle>Filter</GroupTitle>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {FILTERS.map((f) => {
            const thumb = filterThumbs.find((t) => t.id === f.id);
            return (
              <button
                key={f.id}
                onClick={() => { begin(); patch({ filter: f.id }); end(); }}
                className={`shrink-0 text-center ${state.filter === f.id ? 'text-pink-600' : 'text-text-dark'}`}
              >
                <span
                  className={`block h-16 w-16 overflow-hidden rounded-xl border-2 ${
                    state.filter === f.id ? 'border-pink-500' : 'border-white'
                  } bg-pink-50 shadow-soft`}
                >
                  {thumb && <img src={thumb.url} alt={f.name} className="h-full w-full object-cover" />}
                </span>
                <span className="mt-1 block w-16 truncate text-[10px] font-medium">{f.name}</span>
              </button>
            );
          })}
        </div>
        <Slider onStart={begin} onEnd={end} label="Cường độ" value={state.filterStrength} onChange={(v) => patch({ filterStrength: v })} />
      </>
    );
  }

  if (tool === 'adjust') {
    return (
      <>
        <GroupTitle>Chỉnh màu</GroupTitle>
        <Slider onStart={begin} onEnd={end} label="Độ sáng" value={state.adjust.brightness} min={-1} max={1}
          format={(v) => (v > 0 ? `+${Math.round(v * 100)}` : `${Math.round(v * 100)}`)}
          onChange={(v) => patch({ adjust: { ...state.adjust, brightness: v } })} />
        <Slider onStart={begin} onEnd={end} label="Tương phản" value={state.adjust.contrast} min={-1} max={1}
          format={(v) => (v > 0 ? `+${Math.round(v * 100)}` : `${Math.round(v * 100)}`)}
          onChange={(v) => patch({ adjust: { ...state.adjust, contrast: v } })} />
        <Slider onStart={begin} onEnd={end} label="Bão hoà" value={state.adjust.saturation} min={-1} max={1}
          format={(v) => (v > 0 ? `+${Math.round(v * 100)}` : `${Math.round(v * 100)}`)}
          onChange={(v) => patch({ adjust: { ...state.adjust, saturation: v } })} />
        <Slider onStart={begin} onEnd={end} label="Nhiệt độ màu" value={state.adjust.temperature} min={-1} max={1}
          onChange={(v) => patch({ adjust: { ...state.adjust, temperature: v } })} />
      </>
    );
  }

  if (tool === 'crop') {
    return (
      <>
        <GroupTitle>Tỉ lệ khung</GroupTitle>
        <p className="mb-1 text-[11px] leading-snug text-text-dark">
          Kéo khung trực tiếp trên ảnh: góc/cạnh để đổi cỡ, trong khung để di chuyển. Bật phối cảnh để kéo 4 góc méo ảnh.
        </p>
        <div className="mb-2 flex gap-2 overflow-x-auto no-scrollbar">
          {['Gốc', '1:1', '4:5', '3:4', '9:16', '16:9', '3:2'].map((r) => (
            <button key={r} onClick={() => applyRatio(r)} className="shrink-0 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600">
              {r}
            </button>
          ))}
        </div>
        <label className="mb-1 flex items-center justify-between text-sm font-medium">
          <span>Giữ tỉ lệ khi kéo khung</span>
          <input
            type="checkbox"
            checked={!!cropLock}
            onChange={(e) => setCropLock?.(e.target.checked)}
            className="h-5 w-9 appearance-none rounded-full bg-pink-200 transition checked:bg-pink-500"
          />
        </label>
        <Slider onStart={begin} onEnd={end} label="Xoay tự do (straighten)" value={state.straighten} min={-45} max={45} step={1}
          format={(v) => `${Math.round(v)}°`}
          onChange={(v) => patch({ straighten: Math.max(-45, Math.min(45, v)) })} />
        <label className="mb-2 flex items-center justify-between rounded-2xl bg-pink-50 px-3 py-2 text-sm font-medium">
          <span>Phối cảnh 4 điểm (kéo 4 góc trên ảnh)</span>
          <input
            type="checkbox"
            checked={!!perspectiveMode}
            onChange={(e) => setPerspectiveMode?.(e.target.checked)}
            className="h-5 w-9 appearance-none rounded-full bg-pink-200 transition checked:bg-pink-500"
          />
        </label>
        {perspectiveMode && (
          <button
            onClick={() => { begin(); patch({ perspective: { nw: { x: 0, y: 0 }, ne: { x: 1, y: 0 }, se: { x: 1, y: 1 }, sw: { x: 0, y: 1 } } }); end(); }}
            className="mb-2 text-xs text-text-dark underline"
          >
            Đặt lại 4 góc phối cảnh
          </button>
        )}
        <div className="flex gap-2">
          <button onClick={() => { begin(); patch({ rotate: (state.rotate + 90) % 360 }); end(); }} className="btn btn-ghost flex-1 !py-2 !text-xs">
            Xoay 90°
          </button>
          <button onClick={() => { begin(); patch({ flipH: !state.flipH }); end(); }} className="btn btn-ghost flex-1 !py-2 !text-xs">
            Lật ngang
          </button>
          <button
            onClick={() => {
              begin();
              patch({
                crop: { x: 0, y: 0, w: 1, h: 1 },
                rotate: 0,
                flipH: false,
                straighten: 0,
                perspective: { nw: { x: 0, y: 0 }, ne: { x: 1, y: 0 }, se: { x: 1, y: 1 }, sw: { x: 0, y: 1 } },
              });
              end();
            }}
            className="btn btn-ghost flex-1 !py-2 !text-xs"
          >
            Đặt lại
          </button>
        </div>
      </>
    );
  }

  if (tool === 'heal') {
    return (
      <>
        <GroupTitle>Xoá mụn / nốt ruồi</GroupTitle>
        <p className="mb-2 text-xs text-text-dark">Chạm hoặc kéo lên vùng cần xoá trên ảnh.</p>
        <Slider label="Cỡ cọ" value={brush} min={0.01} max={0.12} onChange={setBrush} />
        {/* VÒNG 40 (F7): đánh dấu nốt ruồi thủ công — chạm vào nốt trên ảnh
          * để đánh dấu/bỏ đánh dấu; nốt đã đánh dấu không bị xoá khi Giữ nốt
          * ruồi đang bật (xem panel Làm đẹp). */}
        <label className="mb-1 flex items-center justify-between text-sm font-medium">
          <span>Chạm để đánh dấu nốt ruồi</span>
          <input
            type="checkbox"
            checked={!!moleMark}
            onChange={(e) => setMoleMark?.(e.target.checked)}
            className="h-5 w-9 appearance-none rounded-full bg-pink-200 transition checked:bg-pink-500"
          />
        </label>
        {moleMark && (
          <p className="mb-2 text-xs text-text-dark">
            Đang ở chế độ đánh dấu: chạm vào 1 nốt trên ảnh để đánh dấu là nốt ruồi, chạm lại để bỏ đánh dấu.
          </p>
        )}
        {(state.moles ?? []).length > 0 && (
          <p className="mb-2 text-xs text-text-dark">
            Đã đánh dấu {(state.moles ?? []).length} nốt ruồi — các nốt này được giữ lại khi Giữ nốt ruồi đang bật.
          </p>
        )}
        <button onClick={() => { begin(); patch({ spots: [] }); end(); }} className="text-xs text-text-dark underline">
          Xoá tất cả điểm đã chấm
        </button>
        {(state.moles ?? []).length > 0 && (
          <button onClick={() => { begin(); patch({ moles: [] }); end(); }} className="ml-3 text-xs text-text-dark underline">
            Xoá tất cả nốt ruồi đã đánh dấu
          </button>
        )}
        {/* VÒNG 76 (feat3) — tách từ panel Làm đẹp sang đây: quét mụn tự
          * động + Giữ nốt ruồi là chức năng của Xoá mụn, không phải của
          * Làm đẹp da. Nút quét dùng đúng handleAutoHeal cũ của Editor
          * (quét qua detectBlemishes, tôn trọng Giữ nốt ruồi); toggle
          * Giữ nốt ruồi ghi state.beauty.protectMoles như trước.
          * Giữ nốt ruồi phân biệt bằng heuristic V40 (đốm tối trung tính,
          * tròn/đặc), KHÔNG phải AI — nốt ruồi nâu đỏ / mụn thâm có thể
          * bị nhầm; chạm đánh dấu thủ công trong tool này để sửa ca biên. */}
        <button
          type="button"
          className="mt-2 w-full rounded-2xl bg-pink-500 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          disabled={!onAutoHeal || faceState !== 'ok'}
          onClick={() => onAutoHeal?.()}
        >
          Quét mụn tự động
        </button>
        <label className="mt-2 flex items-center justify-between rounded-2xl bg-pink-50 px-3 py-2 text-sm font-medium">
          <span>Giữ nốt ruồi</span>
          <input
            type="checkbox"
            checked={state.beauty.protectMoles !== false}
            onChange={(e) => {
              // VÒNG 76 (feat): bật/tắt giữ nốt ruồi là 1 thay đổi rời — 1 mục undo (chuyển từ BeautyPanel sang panel Xoá mụn ở feat3, giữ nguyên bọc undo).
              begin();
              patch({ beauty: { ...state.beauty, protectMoles: e.target.checked } });
              end();
            }}
            className="h-5 w-9 appearance-none rounded-full bg-pink-200 transition checked:bg-pink-500"
          />
        </label>
        <div className="text-xs">
          {state.beauty.protectMoles !== false
            ? 'Đang bật: quét mụn tự động bỏ qua nốt ruồi (tự phát hiện bằng heuristic + nốt bạn đánh dấu). Tắt đi thì nốt ruồi cũng bị xoá như mụn.'
            : 'Đang tắt: nốt ruồi sẽ bị xoá như mụn khi quét/xoá.'}
        </div>
        <div className="text-xs">
          {faceState === 'ok'
            ? 'Tìm nốt mụn/quầng thâm trên toàn mặt rồi chấm xoá tự động — chạm vào nốt đã chấm để xoá nếu chấm nhầm.'
            : 'Cần phân tích được khuôn mặt trước (mở tool Xoá mụn khi ảnh có mặt rõ).'}
        </div>
      </>
    );
  }

  if (tool === 'eraser') {
    return (
      <>
        <GroupTitle>Xoá vật thể</GroupTitle>
        <p className="mb-2 text-xs text-text-dark">Tô lên vật thể muốn xoá — hệ thống lấp lại 2 giai đoạn (khuếch tán + tổng hợp vân nền xung quanh). Nét tô nhỏ cho kết quả tốt nhất.</p>
        <Slider label="Cỡ cọ" value={brush} min={0.01} max={0.15} onChange={setBrush} />
        {/* VÒNG 20 (D13): tiến trình bake inpaint async — kéo cọ không chặn UI, kết quả lấp sau ~0,5s. */}
        {eraseProgress && eraseProgress.percent < 100 && (
          <div className="mb-2">
            <div className="mb-1 flex justify-between text-[11px] font-medium text-text-dark">
              <span>{eraseProgress.label}</span>
              <span>{eraseProgress.percent}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-pink-100">
              <div className="h-full rounded-full bg-pink-500 transition-all" style={{ width: `${eraseProgress.percent}%` }} />
            </div>
          </div>
        )}
        <button onClick={() => { begin(); patch({ erase: [] }); end(); }} className="text-xs text-text-dark underline">
          Xoá nét đã tô
        </button>
      </>
    );
  }

  if (tool === 'background') {
    const gradients = [
      { name: 'Hồng–Tím', from: '#ffd9e8', to: '#a78bfa' },
      { name: 'Vàng–Cam', from: '#fde68a', to: '#f97316' },
      { name: 'Xanh lá–Xanh', from: '#a7f3d0', to: '#38bdf8' },
      { name: 'Hồng–Đỏ', from: '#fbcfe8', to: '#f43f5e' },
    ];
    return (
      <>
        <GroupTitle>Tách nền AI</GroupTitle>
        <label className="mb-2 flex items-center justify-between rounded-2xl bg-pink-50 px-3 py-2 text-sm font-medium">
          <span>Tách người khỏi nền</span>
          <input
            type="checkbox"
            checked={state.cutout.on}
            onChange={(e) => { begin(); patch({ cutout: { ...state.cutout, on: e.target.checked } }); end(); }}
            className="h-5 w-9 appearance-none rounded-full bg-pink-200 transition checked:bg-pink-500"
          />
        </label>
        <div className="mb-2 flex gap-1">
          {(['color', 'gradient', 'image', 'transparent'] as const).map((m) => (
            <button
              key={m}
              onClick={() => { begin(); patch({ cutout: { ...state.cutout, on: true, mode: m } }); end(); }}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                state.cutout.mode === m ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
            >
              {m === 'color' ? 'Màu' : m === 'gradient' ? 'Gradient' : m === 'image' ? 'Ảnh riêng' : 'Trong suốt'}
            </button>
          ))}
        </div>
        {state.cutout.mode === 'color' && (
          <div className="mb-2 flex gap-2">
            {['#ffffff', '#ffd9e8', '#f3e8ff', '#fff3e0', '#e8f5ff'].map((c) => (
              <button
                key={c}
                onClick={() => { begin(); patch({ cutout: { ...state.cutout, on: true, mode: 'color', color: c } }); end(); }}
                className={`h-8 w-8 rounded-full border-2 ${
                  state.cutout.color === c ? 'border-pink-500' : 'border-white'
                } shadow-soft`}
                style={{ background: c }}
                aria-label={c}
              />
            ))}
          </div>
        )}
        {state.cutout.mode === 'gradient' && (
          <>
            <div className="mb-2 flex gap-2">
              {gradients.map((g) => (
                <button
                  key={g.name}
                  onClick={() => {
                    begin();
                    patch({ cutout: { ...state.cutout, on: true, mode: 'gradient', gradient: { ...state.cutout.gradient, from: g.from, to: g.to } } });
                    end();
                  }}
                  className={`h-10 flex-1 rounded-xl border-2 ${
                    state.cutout.gradient.from === g.from ? 'border-pink-500' : 'border-white'
                  } shadow-soft`}
                  style={{ background: `linear-gradient(135deg, ${g.from}, ${g.to})` }}
                  aria-label={g.name}
                />
              ))}
            </div>
            <Slider onStart={begin} onEnd={end} label="Góc gradient" value={state.cutout.gradient.angle} min={0} max={360} step={5}
              format={(v) => `${Math.round(v)}°`}
              onChange={(v) => patch({ cutout: { ...state.cutout, gradient: { ...state.cutout.gradient, angle: v } } })} />
          </>
        )}
        {state.cutout.mode === 'image' && (
          <div className="mb-2">
            <label className="btn btn-ghost flex w-full cursor-pointer justify-center !py-2 !text-xs">
              {state.cutout.bgImage ? 'Đổi ảnh nền khác' : 'Tải ảnh nền lên'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    const url = String(reader.result || '');
                    if (!url) return;
                    // VÒNG 20 (D14): preload ảnh nền TRƯỚC khi patch state để
                    // lần render đầu đã có ảnh (không fallback trắng); lỗi tải
                    // thì vẫn patch (render giữ nền cũ thay vì trắng).
                    const img = new Image();
                    img.onload = () => {
                      begin();
                      patch({ cutout: { ...state.cutout, on: true, mode: 'image', bgImage: url } });
                      end();
                    };
                    img.onerror = () => {
                      begin();
                      patch({ cutout: { ...state.cutout, on: true, mode: 'image', bgImage: url } });
                      end();
                    };
                    img.src = url;
                  };
                  reader.readAsDataURL(f);
                }}
              />
            </label>
            {state.cutout.bgImage && (
              <p className="mt-1 text-[11px] text-text-dark">Đã có ảnh nền riêng — đổi ảnh bất cứ lúc nào.</p>
            )}
          </div>
        )}
        <GroupTitle>Xoá phông (bokeh)</GroupTitle>
        <label className="mb-1 flex items-center justify-between text-sm font-medium">
          <span>Làm mờ hậu cảnh</span>
          <input
            type="checkbox"
            checked={state.bokeh.on}
            onChange={(e) => { begin(); patch({ bokeh: { ...state.bokeh, on: e.target.checked } }); end(); }}
            className="h-5 w-9 appearance-none rounded-full bg-pink-200 transition checked:bg-pink-500"
          />
        </label>
        <Slider onStart={begin} onEnd={end} label="Độ mờ" value={state.bokeh.strength} onChange={(v) => patch({ bokeh: { on: true, strength: v } })} />
        <p className="mt-1 text-[11px] leading-snug text-text-dark/70">
          Lần tách nền đầu dùng model nhẹ (~250 KB) đã nạp trước khi mở editor; lần sau dùng lại mask đã tách.
        </p>
      </>
    );
  }

  if (tool === 'text') {
    return (
      <>
        <GroupTitle>Thêm chữ</GroupTitle>
        <div className="mb-2 flex gap-2 overflow-x-auto no-scrollbar">
          {TEXT_TEMPLATES.map((t) => (
            <button
              key={t.id}
              onClick={() => addTextTemplate(t.id)}
              title={t.hint}
              className="shrink-0 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
            >
              {t.label}
            </button>
          ))}
        </div>
        <textarea
          value={textValue}
          onChange={(e) => setTextValue(e.target.value)}
          rows={2}
          className="field mb-2 !min-h-[60px] text-sm"
          placeholder="Nhập chữ muốn thêm..."
        />
        <div className="mb-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {['#ffffff', '#3f2233', '#ff4d94', '#ffd166', '#7cc4ff', '#a78bfa'].map((c) => (
            <button
              key={c}
              onClick={() => setTextColor(c)}
              className={`h-8 w-8 shrink-0 rounded-full border-2 ${textColor === c ? 'border-pink-500' : 'border-white'} shadow-soft`}
              style={{ background: c }}
              aria-label={c}
            />
          ))}
          <button onClick={addText} className="btn btn-primary ml-auto !py-2 !text-xs">
            <Check size={14} /> Thêm
          </button>
        </div>
        {selected && selected.type === 'text' && (
          <>
            <Slider onStart={begin} onEnd={end} label="Cỡ chữ" value={selected.size} min={0.02} max={0.2} onChange={(v) => updateSelected({ size: v })} />
            <Slider onStart={begin} onEnd={end} label="Xoay" value={selected.rotate} min={-45} max={45} step={1}
              format={(v) => `${Math.round(v)}°`} onChange={(v) => updateSelected({ rotate: v })} />
            <button
              onClick={() => { begin(); patch({ overlays: state.overlays.filter((o) => o.id !== selected.id) }); end(); }}
              className="text-xs text-text-dark underline"
            >
              Xoá chữ này
            </button>
          </>
        )}
      </>
    );
  }

  if (tool === 'sticker') {
    return (
      <>
        <GroupTitle>Sticker</GroupTitle>
        <div className="mb-2 grid grid-cols-6 gap-2">
          {STICKERS.map((s) => (
            <button key={s.id} onClick={() => addSticker(s.path, s.kind)} className="rounded-xl bg-pink-50 p-1.5">
              {s.path ? (
                <svg viewBox="0 0 100 100" className="h-9 w-9">
                  <path d={s.path} fill={stickerColor} />
                </svg>
              ) : (
                <span className="flex h-9 items-center justify-center text-center text-[10px] font-semibold leading-tight">
                  {s.name}
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="mb-2 flex gap-2">
          {['#ff9ac1', '#ff5c8a', '#ffd166', '#a78bfa', '#7cc4ff', '#ffffff'].map((c) => (
            <button
              key={c}
              onClick={() => setStickerColor(c)}
              className={`h-7 w-7 rounded-full border-2 ${stickerColor === c ? 'border-pink-500' : 'border-white'} shadow-soft`}
              style={{ background: c }}
              aria-label={c}
            />
          ))}
        </div>
        {selected && selected.type === 'sticker' && (
          <>
            <Slider onStart={begin} onEnd={end} label="Cỡ" value={selected.size} min={0.06} max={0.6} onChange={(v) => updateSelected({ size: v })} />
            <Slider onStart={begin} onEnd={end} label="Xoay" value={selected.rotate} min={-180} max={180} step={1}
              format={(v) => `${Math.round(v)}°`} onChange={(v) => updateSelected({ rotate: v })} />
            {selected.kind && (
              <>
                <p className="mb-1 text-[11px] font-semibold text-text-dark">Gắn theo khuôn mặt</p>
                <div className="mb-2 flex gap-2 overflow-x-auto no-scrollbar">
                  {(
                    [
                      ['Mắt trái', () => anchorSticker('leftEye')],
                      ['Mắt phải', () => anchorSticker('rightEye')],
                      ['Miệng', () => anchorSticker('mouth')],
                      ['Đỉnh đầu', () => anchorSticker('head')],
                    ] as const
                  ).map(([label, onClick]) => (
                    <button
                      key={label}
                      onClick={onClick}
                      className="shrink-0 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    onClick={() => updateSelected({ anchor: 'none' })}
                    className="shrink-0 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
                  >
                    Tự do
                  </button>
                </div>
              </>
            )}
            <button
              onClick={() => { begin(); patch({ overlays: state.overlays.filter((o) => o.id !== selected.id) }); end(); }}
              className="text-xs text-text-dark underline"
            >
              Xoá sticker này
            </button>
          </>
        )}
      </>
    );
  }

  if (tool === 'draw') {
    return (
      <>
        <GroupTitle>Vẽ tay</GroupTitle>
        <div className="mb-2 flex gap-2 overflow-x-auto no-scrollbar">
          {BRUSH_STYLES.map((b) => (
            <button
              key={b.id}
              onClick={() => setDrawBrush(b.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                drawBrush === b.id ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
        <div className="mb-2 flex gap-2">
          {['#ff4d94', '#3f2233', '#ffffff', '#ffd166', '#7cc4ff', '#a78bfa'].map((c) => (
            <button
              key={c}
              onClick={() => setDrawColor(c)}
              className={`h-8 w-8 rounded-full border-2 ${drawColor === c ? 'border-pink-500' : 'border-white'} shadow-soft`}
              style={{ background: c }}
              aria-label={c}
            />
          ))}
        </div>
        <Slider label="Nét vẽ" value={brush} min={0.005} max={0.06} onChange={setBrush} />
        <button
          onClick={() => { begin(); patch({ overlays: state.overlays.filter((o) => o.type !== 'stroke') }); end(); }}
          className="text-xs text-text-dark underline"
        >
          Xoá nét đã vẽ
        </button>
      </>
    );
  }

  if (tool === 'frame') {
    return (
      <>
        <GroupTitle>Khung viền</GroupTitle>
        <div className="grid grid-cols-3 gap-2">
          {FRAMES.map((f) => (
            <button
              key={f.id}
              onClick={() => { begin(); patch({ frame: f.id }); end(); }}
              className={`rounded-xl border px-2 py-3 text-[11px] font-semibold ${
                state.frame === f.id ? 'border-pink-400 bg-pink-50 text-pink-600' : 'border-pink-100 bg-white'
              }`}
            >
              {f.name}
            </button>
          ))}
        </div>

        <GroupTitle>Mẫu trang trí</GroupTitle>
        <p className="mb-2 text-[11px] text-slate-500">
          Mẫu vẽ lên ảnh sau khi áp khung — xuất ảnh giữ nguyên mẫu.
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => { begin(); patch({ template: { ...state.template, id: null } }); end(); }}
            className={`rounded-xl border px-3 py-2 text-[11px] font-semibold ${
              state.template.id === null
                ? 'border-pink-400 bg-pink-50 text-pink-600'
                : 'border-pink-100 bg-white'
            }`}
          >
            Không dùng
          </button>

          {TEMPLATE_DEFS.map((template) => (
            <button
              key={template.id}
              onClick={() => { begin(); patch({ template: { ...state.template, id: template.id } }); end(); }}
              className={`rounded-xl border px-3 py-2 text-[11px] font-semibold ${
                state.template.id === template.id
                  ? 'border-pink-400 bg-pink-50 text-pink-600'
                  : 'border-pink-100 bg-white'
              }`}
            >
              {template.label}
            </button>
          ))}
        </div>

        {state.template.id !== null && (
          <div className="mt-3 space-y-2">
            <input
              className="field"
              type="text"
              placeholder="Tiêu đề tạp chí"
              value={state.template.title}
              // VÒNG 76 (feat): gõ chữ là 1 phiên sửa — commit 1 mục undo
              // khi rời ô nhập, thay vì 1 mục/ký tự.
              onFocus={begin}
              onBlur={end}
              onChange={(e) =>
                patch({ template: { ...state.template, title: e.target.value } })
              }
            />
            <input
              className="field"
              type="text"
              placeholder="Caption"
              value={state.template.caption}
              // VÒNG 76 (feat): như ô tiêu đề — 1 phiên gõ = 1 mục undo.
              onFocus={begin}
              onBlur={end}
              onChange={(e) =>
                patch({ template: { ...state.template, caption: e.target.value } })
              }
            />
            <div className="flex gap-2">
              {['#E11D48', '#2563EB', '#059669', '#D97706'].map((c) => (
                <button
                  key={c}
                  aria-label={`Chọn màu ${c}`}
                  onClick={() => {
                    begin();
                    patch({ template: { ...state.template, accent: c } });
                    end();
                  }}
                  className={`h-8 w-8 rounded-full border-2 shadow-soft ${
                    state.template.accent === c ? 'border-pink-500' : 'border-white'
                  }`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
