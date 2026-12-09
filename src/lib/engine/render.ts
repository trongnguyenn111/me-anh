/* Bộ dựng ảnh: ghép toàn bộ hiệu ứng thành 1 canvas */
import type { EditState, Point } from './types';
import { getFilter } from './presets';
import { applyBeautyExtras, applyColorPass, applySkinBeauty, buildMoleProtectMask, buildSkinMask, compositeBokeh, drawSpotHeal, excludeMoleSpots, inpaintStrokes, paintCutoutBackground, cutoutBackgroundReady } from './pixels';
import { drawTemplate, type TemplateId } from './templates';
import { anchorStickerToFace, drawSticker, drawStroke, type StickerAnchor, type StickerKind } from './overlay';
/* VÒNG 41 (F1) — quản lý lớp: lớp visible === false thì không vẽ. */
import { isLayerVisible } from './layers';
import { drawTextItem } from './texttemplates';
import { drawCustomWatermark, type WatermarkPosition } from './watermark';
import { renderOutpaint } from './outpaint';
import { warpReshape } from './warp';
import { drawMakeup, drawUnderEye } from './makeup';
import { blurCanvas } from './blur';
import { detectLandmarks, getPersonMaskCached } from './landmarks';
/* VÒNG 8: tóc + dáng — mask multiclass (hair.ts) và body warp (body.ts). */
import {
  applyHairDyeToImageData,
  applyHairVolume,
  hairBounds,
  upscaleMask,
  type PersonMasks,
} from './hair';
import { applyBodyWarp, bodySettingsFromState, isBodyActive } from './body';
/* VÒNG 10: straighten + phối cảnh. */
import { basePointToDisplay, rotatedSize } from './crop';
import { applyPerspectiveWarp, hasPerspectiveChange } from './perspective';
import { applyHomography, homographyFromPoints, type Pt2 } from './warp2d';
/* VÒNG 20: Smart Selection + inpaint async/chunk. */
import {
  applySelectionEditImageData,
  maskBounds,
  resampleSelectionMask,
  type SelectionEdit,
  type SelectionMask,
} from './smartSelection';
/* VÒNG 41 (F9): Trợ lý AI — lệnh có sẵn trên vùng người đã chọn. */
import { applyAiAssistImageData } from './aiassist';
/* VÒNG 42 (F1): Khảm che vùng — pixel hoá vùng kéo, không phải AI. */
import { applyMosaicRegions } from './mosaicTool';
import { inpaintImageDataAsync, type InpaintProgress } from './inpaint';
/* VÒNG 42 (F5) — Thay chữ: inpaint xoá chữ cũ + vẽ chữ mới đè lên ô. */
import { applyTextReplaceInpaint, drawTextReplacements } from './textreplace';

/* ── Thứ tự pipeline render (vòng 1 chuẩn hoá — các vòng sau giữ nguyên thứ tự
 *  này, pass mới chỉ chèn vào qua hook ở các mốc dưới, không đổi thứ tự cũ) ── */
export type RenderPassId =
  | 'stage'
  | 'warp'
  | 'beauty'
  | 'color'
  | 'erase'
  | 'spotHeal'
  | 'underEye'
  | 'makeup'
  | 'background'
  | 'overlays'
  | 'frame'
  | 'watermark';

export const RENDER_PIPELINE: RenderPassId[] = [
  'stage', // buildStage: crop/xoay/lật
  'warp', // warpReshape: nắn mặt
  'beauty', // applySkinBeauty: làm da
  'color', // applyColorPass: adjust + filter (LUT dùng chung)
  'erase', // inpaintStrokes: xoá vật thể + tẩy 1 chạm (vòng 42)
  'spotHeal', // drawSpotHeal: xoá mụn
  'underEye', // drawUnderEye: sáng quầng thâm
  'makeup', // drawMakeup: trang điểm
  'background', // cutout / bokeh: tách nền, xoá phông
  'overlays', // chữ / sticker / nét vẽ
  'frame', // khung viền
  'watermark', // watermark bản free (luôn cuối cùng)
];

/** Mốc chèn pass mới (vòng sau đăng ký hook thay vì sửa thân render()). */
export type RenderHookPhase = 'afterColor' | 'afterMakeup' | 'beforeOverlays' | 'afterOutpaint' | 'afterFrame';

export interface RenderHookContext {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  state: EditState;
  landmarks: Point[] | null;
}

export type RenderHook = (c: RenderHookContext) => void;

const renderHooks: Record<RenderHookPhase, RenderHook[]> = {
  afterColor: [],
  afterMakeup: [],
  beforeOverlays: [],
  afterOutpaint: [],
  afterFrame: [],
};

/** Đăng ký 1 pass mới vào pipeline. Trả về hàm huỷ đăng ký. */
export function registerRenderHook(phase: RenderHookPhase, hook: RenderHook): () => void {
  renderHooks[phase].push(hook);
  return () => {
    const list = renderHooks[phase];
    const i = list.indexOf(hook);
    if (i >= 0) list.splice(i, 1);
  };
}

function runRenderHooks(phase: RenderHookPhase, c: RenderHookContext) {
  for (const hook of renderHooks[phase]) hook(c);
}

export interface PersonMaskData {
  mask: Float32Array;
  w: number;
  h: number;
}

/**
 * Ánh xạ landmark (tọa độ ảnh gốc 0..1) sang tọa độ stage 0..1 — cùng
 * phép biến đổi như buildStage: crop → lật → xoay (rotate + straighten)
 * quanh tâm → phối cảnh 4 điểm.
 *
 * VÒNG 20 (D15): bản cũ chỉ tính crop/lật/xoay 90° bậc nên makeup/nắn
 * mặt lệch khi bật straighten/phối cảnh. Bản mới:
 * - straighten ≈ 0 và không có phối cảnh → giữ nguyên đường rời rạc cũ
 *   (kết quả pixel-identical với các vòng trước, không regression);
 * - ngược lại → dùng chung toán với crop.ts basePointToDisplay (đã kiểm
 *   chứng round-trip ở vòng 10) rồi áp homography thuận của phối cảnh.
 * baseW/baseH cần để tính tỉ lệ crop (sw/sh); không truyền thì chỉ dùng
 * được đường cũ (straighten/phối cảnh bị bỏ qua — ghi rõ, không bịa).
 */
export function transformLandmarks(
  lm: Point[] | null,
  state: EditState,
  baseW?: number,
  baseH?: number,
): Point[] | null {
  if (!lm) return null;
  const c = state.crop;
  const straighten = state.straighten || 0;
  const hasPersp = hasPerspectiveChange(state.perspective);
  const needGeneral =
    (Math.abs(straighten) > 0.001 || hasPersp) && baseW !== undefined && baseH !== undefined && baseW > 0 && baseH > 0;
  if (!needGeneral) {
    return lm.map((p) => {
      let x = (p.x - c.x) / c.w;
      let y = (p.y - c.y) / c.h;
      if (state.flipH) x = 1 - x;
      const rot = ((state.rotate % 360) + 360) % 360;
      if (rot === 90) {
        const t = x;
        x = 1 - y;
        y = t;
      } else if (rot === 180) {
        x = 1 - x;
        y = 1 - y;
      } else if (rot === 270) {
        const t = x;
        x = y;
        y = 1 - t;
      }
      return { x, y };
    });
  }
  // Đường tổng quát: chuẩn hoá theo crop, xoay (rotate + straighten)
  // bằng basePointToDisplay, rồi warp phối cảnh thuận.
  const sw = c.w * (baseW as number);
  const sh = c.h * (baseH as number);
  const pc = state.perspective;
  let H: number[] | null = null;
  if (hasPersp) {
    const src: Pt2[] = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ];
    const dst: Pt2[] = [pc.nw, pc.ne, pc.se, pc.sw];
    H = homographyFromPoints(src, dst);
  }
  return lm.map((p) => {
    const u = (p.x - c.x) / c.w;
    const v = (p.y - c.y) / c.h;
    let q = basePointToDisplay({ x: u, y: v }, sw, sh, state.rotate, state.flipH, straighten);
    if (H) q = applyHomography(H, q.x, q.y);
    return { x: q.x, y: q.y };
  });
}

/** Tâm + bán kính đầu (chuẩn hoá 0..1) từ landmark — dùng cho phồng tóc (vòng 8). */
function headCenterFromLandmarks(lm: Point[] | null): { center: Point; radius: number } | null {
  if (!lm || lm.length < 10) return null;
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  for (const p of lm) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  if (x1 - x0 <= 0.01) return null;
  return { center: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, radius: Math.max(0.05, x1 - x0) };
}

/** Fallback khi không có landmark: tâm/bán kính từ bbox mask tóc (HairBounds theo pixel). */
function headCenterFromHairMask(mask: { data: Float32Array; width: number; height: number }): { center: Point; radius: number } | null {
  const b = hairBounds(mask);
  if (!b) return null;
  return { center: { x: b.centerX / mask.width, y: b.centerY / mask.height }, radius: Math.max(0.05, b.height / mask.width) };
}

const perfEnabled = () => Boolean((globalThis as Record<string, unknown>).__MEO_PERF);
function mark(label: string, t0: number) {
  if (perfEnabled()) console.log('[perf]', label, Math.round(performance.now() - t0));
}

/* ── VÒNG 20 (D13): bake inpaint async cho render() ── */

/** Cache kết quả bake inpaint: render() dùng lại khi key không đổi. */
export interface EraseBakeCache {
  key: string;
  result: ImageData | null;
  busy: boolean;
  progress: number; // 0..100 lần bake gần nhất
  gen: number; // tăng mỗi lần bake mới bắt đầu — bake cũ thấy gen lệch thì bỏ
}

export function createEraseBakeCache(): EraseBakeCache {
  return { key: '', result: null, busy: false, progress: 0, gen: 0 };
}

/** Key bake: mọi thứ ảnh hưởng tới imgData trước pass xoá vật + nét tô + kích thước. */
export function eraseBakeKey(state: EditState, w: number, h: number): string {
  return JSON.stringify({
    w,
    h,
    e: state.erase,
    ot: state.oneTap ?? [], // Vòng 42 (F4): điểm tẩy 1 chạm lấp chung 1 lần bake với xoá vật
    oo: state.oneTapObjects ?? [], // Vòng 43 (F6): vật xoá 1 chạm lấp chung bake
    c: state.crop,
    r: state.rotate,
    f: state.flipH,
    s: state.straighten,
    p: state.perspective,
    a: state.adjust,
    fl: state.filter,
    fs: state.filterStrength,
    b: state.beauty,
    rs: state.reshape,
    lq: state.liquify,
    hr: state.hair,
    bd: state.body,
  });
}

/**
 * Xoá vật trong render() bằng bake async: lần đầu gặp key mới thì kick
 * off inpaintImageDataAsync (chunk, có tiến trình) trên bản sao imgData
 * và trả về NGAY không chặn frame này (nét tô chưa lấp); khi bake xong,
 * onEraseBaked báo Editor re-render để dán kết quả. Trong lúc bake đang
 * chạy (busy) thì các frame sau cũng bỏ qua — không bake chồng nhau.
 * Kết quả bake chỉ dùng khi key khớp (pipeline trước pass xoá không đổi).
 */
function applyEraseBake(
  imgData: ImageData,
  state: EditState,
  w: number,
  h: number,
  cache: EraseBakeCache,
  onProgress?: (p: InpaintProgress) => void,
  onBaked?: () => void,
): void {
  const key = eraseBakeKey(state, w, h);
  if (cache.key === key && cache.result) {
    imgData.data.set(cache.result.data);
    return;
  }
  if (cache.busy) return;
  cache.key = key;
  cache.result = null;
  cache.busy = true;
  cache.progress = 0;
  const gen = ++cache.gen;
  const snapshot = new ImageData(new Uint8ClampedArray(imgData.data), w, h);
  // Vòng 42 (F4): tẩy 1 chạm lấp chung 1 lần bake với xoá vật (cùng inpaint
  // 2 giai đoạn, cùng key) — 1 chạm = 1 stroke inpaint, không quét tự động.
  // Vòng 43 (F6): vật xoá 1 chạm cũng lấp chung bake này (stroke lớn hơn).
  const strokes = [...state.erase, ...(state.oneTap ?? []), ...(state.oneTapObjects ?? [])];
  void inpaintImageDataAsync(snapshot, strokes, (p) => {
    if (cache.gen !== gen) return;
    cache.progress = p.percent;
    onProgress?.(p);
  }).then(() => {
    if (cache.gen !== gen) return;
    cache.result = snapshot;
    cache.busy = false;
    cache.progress = 100;
    onBaked?.();
  });
}

/** Đổi SelectionState thành SelectionEdit (pixel theo kích thước mask);
 *  null = không có gì để làm (vd move 0, scale 1, recolor intensity 0). */
export function selectionEditFor(
  sel: EditState['selection'],
  mask: SelectionMask,
): SelectionEdit | null {
  if (sel.mode === 'move') {
    if (Math.abs(sel.dx) < 0.0005 && Math.abs(sel.dy) < 0.0005) return null;
    return { type: 'move', dx: sel.dx * mask.width, dy: sel.dy * mask.height };
  }
  if (sel.mode === 'scale') {
    if (Math.abs(sel.scale - 1) < 0.001) return null;
    const b = maskBounds(mask);
    const cx = b ? (b.x + b.w / 2) * mask.width : mask.width / 2;
    const cy = b ? (b.y + b.h / 2) * mask.height : mask.height / 2;
    return { type: 'scale', factor: sel.scale, cx, cy };
  }
  if (sel.mode === 'delete') return { type: 'delete' };
  if (sel.mode === 'recolor') {
    if (sel.intensity <= 0) return null;
    return { type: 'recolor', color: sel.color, intensity: sel.intensity };
  }
  return null;
}

export class Renderer {
  base: HTMLImageElement | HTMLCanvasElement;
  lmBase: Point[] | null = null;
  analyzed = false;

  constructor(base: HTMLImageElement | HTMLCanvasElement) {
    this.base = base;
  }

  get baseW() {
    return this.base instanceof HTMLImageElement ? this.base.naturalWidth : this.base.width;
  }
  get baseH() {
    return this.base instanceof HTMLImageElement ? this.base.naturalHeight : this.base.height;
  }

  async analyze(): Promise<Point[] | null> {
    if (this.analyzed) return this.lmBase;
    const c = document.createElement('canvas');
    const maxSide = 640;
    const scale = Math.min(1, maxSide / Math.max(this.baseW, this.baseH));
    c.width = Math.max(1, Math.round(this.baseW * scale));
    c.height = Math.max(1, Math.round(this.baseH * scale));
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(this.base as CanvasImageSource, 0, 0, c.width, c.height);
    this.lmBase = await detectLandmarks(c);
    this.analyzed = true;
    return this.lmBase;
  }

  /** Ảnh gốc (chưa cắt) thu nhỏ để lưu làm nguồn chỉnh tiếp */
  getBaseCanvas(maxSide: number): HTMLCanvasElement {
    const scale = Math.min(1, maxSide / Math.max(this.baseW, this.baseH));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(this.baseW * scale));
    c.height = Math.max(1, Math.round(this.baseH * scale));
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.base as CanvasImageSource, 0, 0, c.width, c.height);
    return c;
  }

  /** Vẽ ảnh gốc đã cắt + xoay, kích thước tối đa maxSide.
   *  VÒNG 10: góc xoay tổng = rotate (90° bậc) + straighten (±45°); kích thước
   *  đầu ra là bounding-box của ảnh đã xoay (góc xoay thừa sẽ trong suốt). */
  buildStage(state: EditState, maxSide: number): HTMLCanvasElement {
    const c = state.crop;
    const sw = this.baseW * c.w;
    const sh = this.baseH * c.h;
    const rot = ((state.rotate % 360) + 360) % 360;
    const totalDeg = rot + (state.straighten || 0);
    const { w: outW, h: outH } = rotatedSize(sw, sh, totalDeg);
    const scale = Math.min(1, maxSide / Math.max(outW, outH));
    const w = Math.max(1, Math.round(outW * scale));
    const h = Math.max(1, Math.round(outH * scale));

    const stage = document.createElement('canvas');
    stage.width = w;
    stage.height = h;
    const ctx = stage.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((totalDeg * Math.PI) / 180);
    if (state.flipH) ctx.scale(-1, 1);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.drawImage(
      this.base as CanvasImageSource,
      c.x * this.baseW,
      c.y * this.baseH,
      sw,
      sh,
      -dw / 2,
      -dh / 2,
      dw,
      dh,
    );
    ctx.restore();
    return stage;
  }

  /** Áp phối cảnh 4 điểm lên stage (vòng 10); trả stage gốc nếu không kéo góc. */
  applyPerspective(stage: HTMLCanvasElement, state: EditState): HTMLCanvasElement {
    if (!hasPerspectiveChange(state.perspective)) return stage;
    return applyPerspectiveWarp(stage, state.perspective) ?? stage;
  }

  /** Mask người (có cache theo crop/xoay/lật — vòng 9: lần 2+ không chạy lại model). */
  async computePersonMask(state: EditState): Promise<PersonMaskData | null> {
    const stage0 = this.buildStage(state, 512);
    const stage = this.applyPerspective(stage0, state);
    const pc = state.perspective;
    const key = `person@${this.baseW}x${this.baseH}@${state.crop.x}-${state.crop.y}-${state.crop.w}-${state.crop.h}-${state.rotate}-${state.flipH}-${state.straighten}@${pc.nw.x},${pc.nw.y}|${pc.ne.x},${pc.ne.y}|${pc.se.x},${pc.se.y}|${pc.sw.x},${pc.sw.y}`;
    return getPersonMaskCached(stage, key);
  }

  render(
    state: EditState,
    opts: {
      maxSide: number;
      watermark?: boolean;
      mask?: PersonMaskData | null;
      hairMasks?: PersonMasks | null;
      bgImage?: HTMLImageElement | null;
      /** VÒNG 20: mask người cho Smart Selection (kích thước tuỳ ý — render tự resample về w×h). */
      selectionMask?: SelectionMask | null;
      /** VÒNG 20 (D13): cache bake inpaint async — có thì render dùng bake
       *  + không chặn UI khi kéo cọ; không có thì dùng đường đồng bộ cũ (export). */
      eraseCache?: EraseBakeCache | null;
      onEraseProgress?: (p: InpaintProgress) => void;
      onEraseBaked?: () => void;
    },
  ): HTMLCanvasElement {
    let _t = performance.now();
    const stage0 = this.buildStage(state, opts.maxSide);
    const stage = this.applyPerspective(stage0, state);
    mark('stage ' + stage.width + 'x' + stage.height, _t);
    _t = performance.now();
    let w = stage.width;
    let h = stage.height;
    const lm = transformLandmarks(this.lmBase, state, this.baseW, this.baseH);

    // 1. biến dạng
    let warped = warpReshape(stage, state.reshape, lm, state.liquify);
    mark('warp', _t); _t = performance.now();
    let ctx = warped.getContext('2d', { willReadFrequently: true })!;

    // 1b. VÒNG 8 — dáng + phồng tóc (warp trên canvas stage, trước color pass).
    // Mask multiclass do Editor tải async và truyền qua opts.hairMasks.
    const bodySettings = bodySettingsFromState(state.body);
    if (isBodyActive(bodySettings)) {
      const personMask = opts.hairMasks
        ? (() => {
            const combined = new Float32Array(opts.hairMasks!.width * opts.hairMasks!.height);
            for (let c = 1; c <= 4; c++) {
              const cls = opts.hairMasks!.masks[c];
              if (!cls) continue;
              for (let i = 0; i < combined.length; i++) combined[i] = Math.max(combined[i]!, cls[i] ?? 0);
            }
            return upscaleMask(combined, opts.hairMasks!.width, opts.hairMasks!.height, w, h);
          })()
        : null;
      applyBodyWarp(warped, personMask, bodySettings, lm);
      mark('body', _t); _t = performance.now();
    }
    if (state.hair.volume > 0.001 && opts.hairMasks?.masks[1]) {
      const hairMask = upscaleMask(opts.hairMasks.masks[1], opts.hairMasks.width, opts.hairMasks.height, w, h);
      const head = headCenterFromLandmarks(lm) ?? headCenterFromHairMask(hairMask);
      if (head) {
        applyHairVolume(ctx, hairMask, state.hair.volume, head.center, head.radius);
        mark('hairVolume', _t); _t = performance.now();
      }
    }

    // 2. làm da + chỉnh màu + filter
    const imgData = ctx.getImageData(0, 0, w, h);
    mark('getImageData', _t); _t = performance.now();

    // bản mờ để làm da
    const needsBlur =
      state.beauty.smooth > 0.001 ||
      state.beauty.evenTone > 0.001 ||
      state.beauty.whiten > 0.001 ||
      state.beauty.nasolabial > 0.001 ||
      state.beauty.wrinkle > 0.001;
    if (needsBlur) {
      const radius = Math.max(1.5, Math.min(w, h) * 0.006 * (0.6 + state.beauty.smooth));
      const bc = blurCanvas(warped, w, h, radius);
      const bctx = bc.getContext('2d', { willReadFrequently: true })!;
      const blurred = bctx.getImageData(0, 0, w, h);
      mark('blur', _t); _t = performance.now();
      const skin = buildSkinMask(imgData.data, w, h);
      mark('skinMask', _t); _t = performance.now();
      // VÒNG 41 (F7): protectMoles BẬT (mặc định) thì làm mịn da toàn mặt
      // (beauty.smooth) chừa vùng nốt ruồi — mask từ cùng heuristic V40
      // (isMoleLike + nốt user-marked) với detectBlemishes. protect TẮT thì
      // smooth như cũ (mask null). lm=null vẫn giữ được nốt đánh dấu tay.
      const moleMask =
        state.beauty.smooth > 0.001 && state.beauty.protectMoles !== false
          ? buildMoleProtectMask(imgData, lm, w, h, { userMoles: state.moles ?? [] })
          : null;
      applySkinBeauty(imgData, blurred, skin, state.beauty, moleMask);
      mark('beauty', _t); _t = performance.now();
      // Vòng 5: 5 slider mới (rosy/nasolabial/wrinkle/teeth/iris).
      applyBeautyExtras(imgData, blurred, skin, w, h, lm, state.beauty);
    } else if (
      state.beauty.rosy > 0.001 ||
      state.beauty.teeth > 0.001 ||
      state.beauty.iris > 0.001
    ) {
      const skin = buildSkinMask(imgData.data, w, h);
      mark('skinMask', _t); _t = performance.now();
      applyBeautyExtras(imgData, null, skin, w, h, lm, state.beauty);
      mark('beauty', _t); _t = performance.now();
    }

    const filter = getFilter(state.filter);
    applyColorPass(imgData.data, state.adjust, filter, state.filterStrength, w, h);
    mark('color', _t); _t = performance.now();

    if (state.erase.length || (state.oneTap ?? []).length || (state.oneTapObjects ?? []).length) {
      if (opts.eraseCache) {
        applyEraseBake(imgData, state, w, h, opts.eraseCache, opts.onEraseProgress, opts.onEraseBaked);
      } else {
        // Vòng 42 (F4): đường đồng bộ (xuất ảnh) cũng lấp điểm tẩy 1 chạm.
        // Vòng 43 (F6): + vật xoá 1 chạm, cùng inpaint.
        inpaintStrokes(imgData, [...state.erase, ...(state.oneTap ?? []), ...(state.oneTapObjects ?? [])]);
      }
    }

    // VÒNG 42 (F5) — Thay chữ: inpaint xoá chữ cũ trong từng ô đã khoanh
    // (đồng bộ, cap 512px như inpaintStrokes; chữ mới vẽ ở bước 6 sau
    // overlays nên không bị inpaint ăn lại).
    if (state.textReplacements?.length) {
      applyTextReplaceInpaint(imgData, state.textReplacements);
    }

    // 2b. VÒNG 8 — nhuộm tóc (sau color pass để màu nhuộm không bị grade lại).
    if (state.hair.color && state.hair.intensity > 0.001 && opts.hairMasks?.masks[1]) {
      const hairMask = upscaleMask(opts.hairMasks.masks[1], opts.hairMasks.width, opts.hairMasks.height, w, h);
      applyHairDyeToImageData(imgData, hairMask, state.hair.color, state.hair.intensity, state.hair.shine);
      mark('hairDye', _t); _t = performance.now();
    }

    ctx.putImageData(imgData, 0, 0);
    mark('put', _t); _t = performance.now();

    // hook: pass mới chèn sau color (vd relight, tóc — vòng sau)
    runRenderHooks('afterColor', { ctx, canvas: warped, w, h, state, landmarks: lm });

    // 3. xoá mụn — VÒNG 40 (F7): protectMoles BẬT (mặc định) thì spot nào
    // nằm trong vùng nốt ruồi người dùng đánh dấu sẽ không bị xoá, kể cả
    // spot đã chấm từ trước khi đánh dấu (nốt tự phát hiện đã bị loại ngay
    // trong detectBlemishes).
    if (state.spots.length) {
      const healSpots =
        state.beauty.protectMoles === false
          ? state.spots
          : excludeMoleSpots(state.spots, state.moles ?? []);
      if (healSpots.length) drawSpotHeal(ctx, healSpots, w, h);
    }

    // 4. làm sáng quầng thâm + trang điểm
    if (lm) {
      if (state.beauty.underEye > 0.001) drawUnderEye(ctx, w, h, lm, state.beauty.underEye);
      drawMakeup(ctx, w, h, lm, state.makeup);
    }

    // hook: pass mới chèn sau makeup (vd lens/aegyo-sal riêng — vòng sau)
    runRenderHooks('afterMakeup', { ctx, canvas: warped, w, h, state, landmarks: lm });

    // VÒNG 20 — Smart Selection: áp edit vùng người đã chọn SAU makeup để
    // trang điểm di chuyển cùng người. Mask resample về đúng kích thước
    // stage. Giới hạn đã biết: tách nền (cutout/bokeh) tính mask theo
    // ảnh chưa dời nên dùng chung với Chọn vùng sẽ lệch — panel ghi rõ.
    if (state.selection?.on && opts.selectionMask) {
      const selMask = resampleSelectionMask(opts.selectionMask, w, h);
      const edit = selectionEditFor(state.selection, selMask);
      if (edit) {
        const selImg = ctx.getImageData(0, 0, w, h);
        applySelectionEditImageData(selImg, selMask, edit);
        ctx.putImageData(selImg, 0, 0);
      }
    }

    // VÒNG 41 (F9) — Trợ lý AI (bản gần đúng client): áp các lệnh đã chọn
    // lên vùng người (mask resample như trên). Chạy SAU Smart Selection để
    // lệnh tác động lên vùng ở vị trí cuối cùng. Không có lệnh / không có
    // mask thì không đổi ảnh. Xem src/lib/engine/aiassist.ts.
    if (state.aiassist?.commands.length && opts.selectionMask) {
      const aiMask = resampleSelectionMask(opts.selectionMask, w, h);
      const aiImg = ctx.getImageData(0, 0, w, h);
      applyAiAssistImageData(aiImg, aiMask, state.aiassist.commands);
      ctx.putImageData(aiImg, 0, 0);
    }

    // 5. nền: xoá nền / xoá phông
    if ((state.bokeh.on || state.cutout.on) && opts.mask) {
      const { mask, w: mw, h: mh } = opts.mask;
      if (state.cutout.on) {
        applyCutout(ctx, w, h, mask, mw, mh, state.cutout, opts.bgImage ?? null);
      }
      if (state.bokeh.on) {
        const bokehRadius = Math.max(4, Math.min(w, h) * 0.012 * (0.4 + state.bokeh.strength));
        const blurred = blurCanvas(warped, w, h, bokehRadius);
        compositeBokeh(warped, blurred, mask, mw, mh);
      }
    }

    // hook: pass mới chèn trước overlays (vd hiệu ứng sparkle — vòng sau)
    runRenderHooks('beforeOverlays', { ctx, canvas: warped, w, h, state, landmarks: lm });

    // 6. lớp phủ (chữ, sticker, nét vẽ)
    drawOverlays(ctx, w, h, state, lm);

    // VÒNG 42 (F5) — Thay chữ: vẽ chữ mới đè lên đúng ô đã khoanh (sau
    // overlays để chữ mới luôn nằm trên; trước outpaint để mở rộng đúng).
    if (state.textReplacements?.length) {
      drawTextReplacements(ctx, w, h, state.textReplacements);
    }

    // VÒNG 42 (F1) — Khảm che vùng: pixel hoá các vùng mosaicTool SAU mọi
    // chỉnh sửa + overlay (che cả sticker/chữ đè lên vùng), TRƯỚC
    // outpaint/khung/watermark. Vùng lưu theo khung stage nên áp trực tiếp
    // trên canvas stage này (không cần đổi toạ độ). Không có vùng → bỏ qua.
    if (state.mosaicTool?.regions.length) {
      const mosaicImg = ctx.getImageData(0, 0, w, h);
      applyMosaicRegions(mosaicImg, state.mosaicTool.regions);
      ctx.putImageData(mosaicImg, 0, 0);
    }

    // VÒNG 21 (D21) — outpaint TRƯỚC khung/mẫu/watermark: mở rộng canvas
    // trước (mirror/blur, KHÔNG sinh nội dung mới), rồi khung + mẫu trang trí
    // + watermark chữ chìm + watermark free mới áp lên toàn bộ canvas đã mở
    // rộng — watermark/khung không còn nằm trong vùng ảnh gốc. Trước vòng này
    // outpaint chạy cuối render nên watermark/khung bị kẹt trong vùng gốc.
    if (state.outpaint?.ratio && state.outpaint.ratio !== 'off') {
      const expanded = renderOutpaint(warped, state.outpaint.ratio, {
        blur: Math.round(state.outpaint.blur * 100),
        fade: 60,
      });
      if (expanded) {
        warped = expanded;
        w = expanded.width;
        h = expanded.height;
        ctx = warped.getContext('2d', { willReadFrequently: true })!;
      }
    }

    // VÒNG 31 (F2) — hook chạy ngay sau khi mở rộng canvas, trước khung: pass nào cần canvas cuối (vd relight) đăng ký ở đây.
    runRenderHooks('afterOutpaint', { ctx, canvas: warped, w, h, state, landmarks: lm });

    // 7. khung
    drawFrame(ctx, w, h, state.frame);

    // Vòng 11 — áp template trang trí (nếu có chọn template)
    if (state.template?.id) {
      const src = document.createElement('canvas');
      src.width = w;
      src.height = h;
      const sctx = src.getContext('2d');
      if (sctx) {
        sctx.drawImage(warped, 0, 0);
        drawTemplate(warped, src, state.template.id as TemplateId, {
          magazineTitle: state.template.title,
          caption: state.template.caption,
          accent: state.template.accent,
        });
      }
    }

    // Vòng 12 — watermark chữ chìm tuỳ chỉnh (chỉ THÊM, không xoá watermark)
    if (state.watermark?.on && state.watermark.text.trim()) {
      drawCustomWatermark(ctx, w, h, {
        text: state.watermark.text,
        opacity: Math.round(state.watermark.opacity * 100),
        size: 0.045,
        color: '#FFFFFF',
        position: state.watermark.position as WatermarkPosition,
        repeat: state.watermark.repeat,
        tileSpacing: 50,
      });
    }

    // hook: pass mới chèn sau frame (vd watermark tuỳ chỉnh — vòng sau)
    runRenderHooks('afterFrame', { ctx, canvas: warped, w, h, state, landmarks: lm });

    // 8. watermark
    if (opts.watermark) drawWatermark(ctx, w, h);

    return warped;
  }
}

function applyCutout(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mask: Float32Array,
  mw: number,
  mh: number,
  cutout: EditState['cutout'],
  bgImage: HTMLImageElement | null,
) {
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = mw;
  maskCanvas.height = mh;
  const mctx = maskCanvas.getContext('2d')!;
  const img = mctx.createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) {
    const a = Math.round(Math.max(0, Math.min(1, mask[i])) * 255);
    img.data[i * 4 + 3] = a;
  }
  mctx.putImageData(img, 0, 0);

  const cut = document.createElement('canvas');
  cut.width = w;
  cut.height = h;
  const cctx = cut.getContext('2d')!;
  cctx.drawImage(ctx.canvas, 0, 0);
  cctx.globalCompositeOperation = 'destination-in';
  cctx.imageSmoothingEnabled = true;
  cctx.drawImage(maskCanvas, 0, 0, w, h);

  // VÒNG 20 (D14): mode 'image' mà ảnh nền chưa preload xong thì GIỮ
  // nền hiện tại (ảnh gốc phía sau) thay vì fallback trắng ở lần render
  // đầu. Mode 'transparent' vẫn clear như cũ (cần nền trong suốt thật).
  if (cutout.mode === 'transparent' || cutoutBackgroundReady(cutout, bgImage)) {
    ctx.clearRect(0, 0, w, h);
    paintCutoutBackground(ctx, w, h, cutout, cutout.mode === 'image' ? bgImage : null);
  }
  ctx.drawImage(cut, 0, 0);
}

/* VÒNG 41 (F1): export để harness Node kiểm chứng pixel (ẩn/hiện, đổi thứ tự, xoá).
 * Thứ tự vẽ = thứ tự mảng: mục sau vẽ sau nên nằm trên ở vùng chồng lấn. */
export function drawOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: EditState,
  lm?: Point[] | null,
) {
  for (const item of state.overlays) {
    // VÒNG 41 (F1) — lớp đang ẩn thì bỏ qua hoàn toàn (không vẽ, không shadow).
    if (!isLayerVisible(item)) continue;
    if (item.type === 'text') {
      if (item.template) {
        drawTextItem(
          ctx,
          {
            id: item.id,
            template: item.template,
            text: item.text,
            subtext: item.subtext ?? '',
            x: item.x,
            y: item.y,
            size: item.size,
            color: item.color,
            font: item.font === 'body' ? 'sans' : item.font,
          },
          w,
          h,
        );
        continue;
      }

      const size = item.size * Math.min(w, h);
      ctx.save();
      ctx.translate(item.x * w, item.y * h);
      ctx.rotate((item.rotate * Math.PI) / 180);
      ctx.font = `${item.weight} ${size}px "Be Vietnam Pro", "Fraunces", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const lines = item.text.split('\n');
      const lineH = size * 1.2;
      const totalH = lineH * lines.length;

      if (item.bg) {
        let maxW = 0;
        for (const line of lines) {
          maxW = Math.max(maxW, ctx.measureText(line).width);
        }

        ctx.fillStyle = item.bg;
        const padX = size * 0.28;
        const r = size * 0.3;
        roundRect(
          ctx,
          -maxW / 2 - padX,
          -totalH / 2 - size * 0.2,
          maxW + padX * 2,
          totalH + size * 0.4,
          r,
        );
        ctx.fill();
      }

      ctx.fillStyle = item.color;
      ctx.shadowColor = 'rgba(0,0,0,0.18)';
      ctx.shadowBlur = size * 0.12;

      lines.forEach((line, index) => {
        ctx.fillText(line, 0, -totalH / 2 + lineH * (index + 0.5));
      });

      ctx.restore();
      continue;
    }

    if (item.type === 'sticker') {
      if (item.kind) {
        if (item.anchor && item.anchor !== 'none' && lm && lm.length >= 468) {
          const placed = anchorStickerToFace(
            lm,
            item.anchor as StickerAnchor,
            item.kind as StickerKind,
            item.color,
          );

          if (placed) {
            drawSticker(ctx, placed, w, h);
            continue;
          }
        }

        drawSticker(
          ctx,
          {
            id: item.id,
            kind: item.kind as StickerKind,
            x: item.x,
            y: item.y,
            scale: (item.size * Math.min(w, h)) / w,
            rotation: item.rotate,
            color: item.color,
            anchor: 'none',
          },
          w,
          h,
        );
        continue;
      }

      const path = new Path2D(item.shape);
      ctx.save();
      ctx.translate(item.x * w, item.y * h);
      ctx.rotate((item.rotate * Math.PI) / 180);

      const s = (item.size * Math.min(w, h)) / 100;
      ctx.scale(s, s);
      ctx.fillStyle = item.color;
      ctx.translate(-50, -50);
      ctx.shadowColor = 'rgba(0,0,0,0.15)';
      ctx.shadowBlur = 6;
      ctx.fill(path);
      ctx.restore();
      continue;
    }

    if (item.type === 'stroke') {
      if (item.brush) {
        drawStroke(
          ctx,
          {
            id: item.id,
            color: item.color,
            size: item.width,
            points: item.points,
            style: item.brush,
          },
          w,
          h,
        );
        continue;
      }

      if (item.points.length > 1) {
        ctx.save();
        ctx.strokeStyle = item.color;
        ctx.lineWidth = item.width * Math.min(w, h);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(item.points[0].x * w, item.points[0].y * h);

        for (let i = 1; i < item.points.length; i++) {
          ctx.lineTo(item.points[i].x * w, item.points[i].y * h);
        }

        ctx.stroke();
        ctx.restore();
      }

      continue;
    }
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFrame(ctx: CanvasRenderingContext2D, w: number, h: number, frame: string) {
  if (!frame || frame === 'none') return;
  const pad = Math.round(Math.min(w, h) * 0.045);
  if (frame === 'white') {
    // VÒNG 29 (F1) — viền trắng vẽ trong canvas (trước đây strokeRect(-pad,-pad) nằm ngoài canvas nên vô hình)
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = pad * 1.4;
    ctx.strokeRect((pad * 1.4) / 2, (pad * 1.4) / 2, w - pad * 1.4, h - pad * 1.4);
    ctx.restore();
  } else if (frame === 'polaroid') {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, pad);
    ctx.fillRect(0, 0, pad, h);
    ctx.fillRect(w - pad, 0, pad, h);
    ctx.fillRect(0, h - pad * 2.6, w, pad * 2.6);
    ctx.restore();
  } else if (frame === 'rose') {
    // VÒNG 29 (F1) — viền hồng vẽ trong canvas
    ctx.save();
    ctx.strokeStyle = '#f9a8d4';
    ctx.lineWidth = pad;
    ctx.strokeRect(pad / 2, pad / 2, w - pad, h - pad);
    ctx.restore();
  } else if (frame === 'film') {
    ctx.save();
    ctx.fillStyle = '#141014';
    ctx.fillRect(0, 0, w, pad * 0.9);
    ctx.fillRect(0, h - pad * 0.9, w, pad * 0.9);
    ctx.fillStyle = '#fce7f3';
    const holeW = pad * 0.6;
    const gap = pad * 0.9;
    for (let x = gap; x < w - holeW; x += holeW + gap) {
      roundRect(ctx, x, pad * 0.2, holeW, pad * 0.42, pad * 0.12);
      ctx.fill();
      roundRect(ctx, x, h - pad * 0.62, holeW, pad * 0.42, pad * 0.12);
      ctx.fill();
    }
    ctx.restore();
  } else if (frame === 'double') {
    // Vòng 11 — Viền đôi: 2 đường viền trắng song song
    const min = Math.min(w, h);
    const outer = Math.max(3, Math.round(min * 0.028));
    const inner = Math.max(2, Math.round(min * 0.008));
    const gap = Math.max(4, Math.round(min * 0.012));
    const innerInset = outer + gap + inner / 2;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = outer;
    ctx.strokeRect(outer / 2, outer / 2, w - outer, h - outer);
    ctx.lineWidth = inner;
    ctx.strokeRect(innerInset, innerInset, w - innerInset * 2, h - innerInset * 2);
    ctx.restore();
  } else if (frame === 'vintage') {
    // Vòng 11 — Cổ điển: dải viền kem + chỉ vàng + chấm tròn 4 góc
    const min = Math.min(w, h);
    const bw = Math.max(4, Math.round(min * 0.03));
    ctx.save();
    ctx.fillStyle = '#E8D9B0';
    ctx.fillRect(0, 0, w, bw);
    ctx.fillRect(0, h - bw, w, bw);
    ctx.fillRect(0, 0, bw, h);
    ctx.fillRect(w - bw, 0, bw, h);
    ctx.strokeStyle = '#C9A227';
    ctx.lineWidth = Math.max(1.5, min * 0.004);
    ctx.strokeRect(bw + 3, bw + 3, w - bw * 2 - 6, h - bw * 2 - 6);
    ctx.strokeStyle = 'rgba(120,90,40,0.8)';
    ctx.lineWidth = Math.max(1, min * 0.002);
    ctx.strokeRect(bw * 2 + 4, bw * 2 + 4, w - bw * 4 - 8, h - bw * 4 - 8);
    ctx.fillStyle = '#C9A227';
    const cr = Math.max(6, min * 0.02);
    for (const [cx, cy] of [[bw, bw], [w - bw, bw], [bw, h - bw], [w - bw, h - bw]] as const) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (frame === 'minimal') {
    // Vòng 11 — Tối giản: viền trắng mỏng 1,5% cạnh nhỏ
    const min = Math.min(w, h);
    const lineWidth = Math.max(2, Math.round(min * 0.015));
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = lineWidth;
    ctx.strokeRect(lineWidth / 2, lineWidth / 2, w - lineWidth, h - lineWidth);
    ctx.restore();
  } else if (frame === 'rounded') {
    // VÒNG 29 (F1b) — Bo góc: xoá 4 góc ngoài hình chữ nhật bo tròn (trước đây không có nhánh nên khung vô hình)
    const min = Math.min(w, h);
    const r = Math.max(4, Math.round(min * 0.06));
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.moveTo(r, 0);
    ctx.lineTo(w - r, 0);
    ctx.arcTo(w, 0, w, r, r);
    ctx.lineTo(w, h - r);
    ctx.arcTo(w, h, w - r, h, r);
    ctx.lineTo(r, h);
    ctx.arcTo(0, h, 0, h - r, r);
    ctx.lineTo(0, r);
    ctx.arcTo(0, 0, r, 0, r);
    ctx.closePath();
    ctx.fill('evenodd');
    ctx.restore();
  }
}

function drawWatermark(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const size = Math.max(12, Math.min(w, h) * 0.032);
  ctx.save();
  ctx.font = `600 ${size}px "Be Vietnam Pro", sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = size * 0.3;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText('Mê Ảnh', w - size * 0.7, h - size * 0.6);
  ctx.restore();
}
