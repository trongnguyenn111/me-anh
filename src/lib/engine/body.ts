import { clamp, gaussian1d, smoothstep, warpImageData } from './warp2d';
import type { Point } from './types';
import type { UpscaledMask } from './hair';

export interface BodySettings {
  legStretch: number;
  waistY: number;
  ankleY: number;
  waistSlim: number;
  shoulderSlim: number;
  shoulderY: number;
  brushRadius: number;
  wideAngle: number;
  lockBackground: boolean;
  fullHeight: number;
  forearmSlim: number;
  forearmY: number;
  /** VÒNG 42 (F3) — Cong / Cơ bắp (Meitu Body Shape curvier/muscular, bản gần
   *  đúng 2D): curvy -100..100 (dương = hông nở ra), muscular 0..100. */
  curvy: number;
  muscular: number;
}

export const DEFAULT_BODY: BodySettings = {
  legStretch: 0,
  waistY: 0.55,
  ankleY: 0.95,
  waistSlim: 0,
  shoulderSlim: 0,
  shoulderY: 0.42,
  brushRadius: 0.12,
  wideAngle: 0,
  lockBackground: true,
  fullHeight: 0,
  forearmSlim: 0,
  forearmY: 0.62,
  curvy: 0,
  muscular: 0,
};

/** VÒNG 39 (F3) — Khoá nền: trọng số feather từ mask người.
 * Box-blur tách được (ngang + dọc, sliding-window, biên replicate) rồi remap
 * `w = smoothstep(0.5, 1, blurred)`:
 * - `w = 0` ở mọi pixel ngoài mask (blurred <= 0.5) → pixel nền trả đúng identity
 *   (warp callback trả null → copy y hệt từng byte).
 * - `w` ramp 0→1 trong dải ~r px phía TRONG biên mask → không có viền cứng 1px.
 * - Sâu trong mask `w = 1` → warp đủ mạnh như cũ.
 * Bản nháp hàm này do Kado (crew FreeLLMAPI) viết; đã sửa lại pass dọc của bản nháp
 * (bản nháp trượt cửa sổ sai chỉ số khi mask khác kích thước đích) và kiểm chứng
 * bằng harness verify-v39-f3 (nền xa diff 0 + đo gradient biên). */
export function featherPersonMask(
  mask: UpscaledMask,
  w: number,
  h: number,
): Float32Array {
  // VÒNG 39 (F3) — guard: mask rỗng thì trả toàn 0 (không warp), tránh NaN.
  if (mask.width <= 0 || mask.height <= 0 || w <= 0 || h <= 0) {
    return new Float32Array(Math.max(0, w * h));
  }
  const src = mask.data;
  const mw = mask.width;
  const mh = mask.height;
  // Đưa về đúng w×h bằng nearest (thường mask đã là w×h vì render upscale trước).
  const base = new Float32Array(w * h);
  if (mw === w && mh === h) {
    base.set(src);
  } else {
    for (let y = 0; y < h; y += 1) {
      const my = Math.min(mh - 1, Math.floor(((y + 0.5) * mh) / h));
      for (let x = 0; x < w; x += 1) {
        const mx = Math.min(mw - 1, Math.floor(((x + 0.5) * mw) / w));
        base[y * w + x] = src[my * mw + mx]!;
      }
    }
  }
  const r = clamp(Math.round(Math.min(w, h) * 0.01), 2, 6);
  const win = 2 * r + 1;
  const tmp = new Float32Array(w * h);
  // Pass ngang: sliding-window, biên replicate.
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    let sum = 0;
    for (let k = -r; k <= r; k += 1) {
      sum += base[row + clamp(k, 0, w - 1)]!;
    }
    for (let x = 0; x < w; x += 1) {
      tmp[row + x] = sum / win;
      sum +=
        base[row + clamp(x + r + 1, 0, w - 1)]! -
        base[row + clamp(x - r, 0, w - 1)]!;
    }
  }
  // Pass dọc + remap smoothstep(0.5, 1, blurred).
  const out = new Float32Array(w * h);
  for (let x = 0; x < w; x += 1) {
    let sum = 0;
    for (let k = -r; k <= r; k += 1) {
      sum += tmp[clamp(k, 0, h - 1) * w + x]!;
    }
    for (let y = 0; y < h; y += 1) {
      out[y * w + x] = smoothstep(0.5, 1, sum / win);
      sum +=
        tmp[clamp(y + r + 1, 0, h - 1) * w + x]! -
        tmp[clamp(y - r, 0, h - 1) * w + x]!;
    }
  }
  return out;
}

export function isBodyActive(b: BodySettings): boolean {
  return (
    b.legStretch > 0 ||
    b.fullHeight > 0 ||
    b.waistSlim > 0 ||
    b.shoulderSlim !== 0 ||
    b.forearmSlim > 0 ||
    b.wideAngle !== 0 ||
    // V42 (F3): guard typeof — bản ghi/harness cũ có thể thiếu 2 field mới
    // (undefined !== 0 sẽ thành true sai).
    (typeof b.curvy === 'number' && b.curvy !== 0) ||
    (typeof b.muscular === 'number' && b.muscular > 0)
  );
}

export function applyBodyWarpToImageData(
  img: ImageData,
  personMask: UpscaledMask | null,
  body: BodySettings,
  landmarks?: Point[] | null,
): void {
  const { width: w, height: h } = img;
  if (w <= 0 || h <= 0) return;
  if (!isBodyActive(body)) return;

  const legT = clamp(body.legStretch, 0, 100) / 100;
  const fullT = clamp(body.fullHeight, 0, 100) / 100;
  const waistT = clamp(body.waistSlim, 0, 100) / 100;
  const shoulderT = clamp(body.shoulderSlim, -100, 100) / 100;
  const forearmT = clamp(body.forearmSlim, 0, 100) / 100;
  const wideT = clamp(body.wideAngle, -100, 100) / 100;
  // VÒNG 42 (F3): guard Number.isFinite — harness cũ (vd verify-v19 BASE_BODY)
  // gọi bodySettingsFromState bằng literal thiếu 2 field mới → undefined;
  // không guard thì NaN lan vào warp (sx = NaN → pixel thành 0).
  const curvyT =
    clamp(
      typeof body.curvy === 'number' && Number.isFinite(body.curvy) ? body.curvy : 0,
      -100,
      100,
    ) / 100;
  const muscularT =
    clamp(
      typeof body.muscular === 'number' && Number.isFinite(body.muscular) ? body.muscular : 0,
      0,
      100,
    ) / 100;

  const legFactor = 1 + legT * 0.5 + fullT * 0.25;
  const torsoFactor = 1 + fullT * 0.2;
  const y0 = clamp(body.waistY, 0.05, 0.95) * h;
  const y1 = clamp(body.ankleY, 0.05, 1) * h;
  const waistYPx = clamp(body.waistY, 0, 1) * h;
  const shoulderYPx = clamp(body.shoulderY, 0, 1) * h;
  const forearmYPx = clamp(body.forearmY, 0, 1) * h;
  // VÒNG 42 (F3): vị trí hông = 1/4 đường từ eo xuống cổ chân (không thêm neo
  // kéo thả mới — theo đúng đặc tả chỉ thêm 2 slider).
  const hipYPx = waistYPx + 0.25 * (y1 - waistYPx);
  const radiusPx = Math.max(6, clamp(body.brushRadius, 0.02, 0.4) * w);
  const maxPinch = w * 0.12;
  const k = -wideT * 0.22;
  const cx = w / 2;
  const cy = h / 2;
  const maxR = Math.hypot(cx, cy);

  // Mask thân ước lượng từ landmarks mặt khi chưa có personMask (bảo vệ vùng mặt).
  let fallbackMask: UpscaledMask | null = null;
  if (
    !personMask &&
    (waistT !== 0 || shoulderT !== 0) &&
    Array.isArray(landmarks) &&
    landmarks.length > 0
  ) {
    let lx0 = Infinity;
    let lx1 = -Infinity;
    let ly1 = -Infinity;
    for (let i = 0; i < landmarks.length; i += 1) {
      const pt = landmarks[i];
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
        lx0 = NaN;
        break;
      }
      if (pt.x < lx0) lx0 = pt.x;
      if (pt.x > lx1) lx1 = pt.x;
      if (pt.y > ly1) ly1 = pt.y;
    }

    const faceW = (lx1 - lx0) * w;
    const faceCx = ((lx0 + lx1) / 2) * w;
    const chinY = ly1 * h;

    if (
      Number.isFinite(faceW) &&
      Number.isFinite(faceCx) &&
      Number.isFinite(chinY) &&
      Number.isFinite(shoulderYPx) &&
      Number.isFinite(waistYPx) &&
      Number.isFinite(y1) &&
      faceW >= 0.03 * w &&
      faceW <= 0.5 * w &&
      chinY < shoulderYPx
    ) {
      const data = new Float32Array(w * h);
      const faceCutY = chinY + 0.01 * h;
      const hwShoulder = 1.3 * faceW;
      const hwWaist = 0.78 * hwShoulder;
      const hwAnkle = 0.95 * hwShoulder;

      for (let y = 0; y < h; y += 1) {
        if (y < faceCutY) continue;

        let hw: number;
        if (y < shoulderYPx) {
          hw = hwShoulder;
        } else if (y < waistYPx) {
          hw =
            hwShoulder +
            (hwWaist - hwShoulder) * ((y - shoulderYPx) / (waistYPx - shoulderYPx));
        } else if (y < y1) {
          hw =
            hwWaist +
            (hwAnkle - hwWaist) * ((y - waistYPx) / (y1 - waistYPx));
        } else {
          hw = hwAnkle;
        }

        const innerHw = 0.7 * hw;
        const rowOffset = y * w;
        for (let x = 0; x < w; x += 1) {
          const d = Math.abs(x - faceCx);
          if (d >= hw) continue;
          data[rowOffset + x] = d <= innerHw ? 1 : 1 - smoothstep(innerHw, hw, d);
        }
      }

      fallbackMask = { data, width: w, height: h };
    }
  }

  // VÒNG 36 (G11): cằm từ landmark mặt — số hạng forearm = 0 phía trên cằm
  // để không bao giờ méo mặt. Tính MỘT LẦN trước warp (không nằm trong callback).
  let chinYPx: number | null = null;
  if (Array.isArray(landmarks) && landmarks.length > 0) {
    let maxY = -Infinity;
    let valid = true;
    for (const pt of landmarks) {
      if (!pt || !Number.isFinite(pt.y)) {
        valid = false;
        break;
      }
      if (pt.y > maxY) maxY = pt.y;
    }
    if (valid && maxY >= -0.1 && maxY <= 1.1) {
      chinYPx = maxY * h;
    }
  }

  // VÒNG 39 (F3) — Khoá nền: khi BẬT và có mask người thật, mọi số hạng warp
  // nhân với trọng số feather lockWeight (0 ngoài mask, ramp trong biên, 1 sâu
  // trong mask). Khi TẮT hoặc không có mask, lockWeight = null và mọi dòng dưới
  // chạy y hệt code cũ (byte-identical — xem regression V19 v31-D7).
  const lockActive = body.lockBackground && personMask !== null;
  const lockWeight = lockActive
    ? featherPersonMask(personMask, w, h)
    : null;

  const warped = warpImageData(img, (x, y) => {
    const maskIndex = y * w + x;
    const m = lockWeight
      ? lockWeight[maskIndex]!
      : personMask
        ? personMask.data[maskIndex]!
        : 1;

    let sx = x;
    let sy = y;

    if (legT > 0 || fullT > 0) {
      const torsoTop = body.shoulderY * h;
      let stretchedY: number;

      if (y < torsoTop) {
        stretchedY = y;
      } else if (y <= y0) {
        stretchedY = torsoTop + (y - torsoTop) / torsoFactor;
      } else if (y <= y1) {
        stretchedY =
          torsoTop +
          (y0 - torsoTop) / torsoFactor +
          (y - y0) / legFactor;
      } else {
        stretchedY =
          torsoTop +
          (y0 - torsoTop) / torsoFactor +
          (y1 - y0) / legFactor +
          (y - y1);
      }

      sy = y + (stretchedY - y) * m;
    }

    if ((personMask || fallbackMask) && (waistT !== 0 || shoulderT !== 0 || forearmT !== 0 || curvyT !== 0 || muscularT !== 0)) {
      const pinchM = lockWeight
        ? lockWeight[maskIndex]!
        : personMask
          ? personMask.data[maskIndex]!
          : fallbackMask!.data[maskIndex]!;
      const dir = x < cx ? -1 : 1;
      const waistFall = gaussian1d(y - waistYPx, radiusPx);
      const shoulderFall = gaussian1d(y - shoulderYPx, radiusPx * 0.8);
      // Fallback chỉ bóp eo + vai; thon cẳng tay chỉ áp dụng khi có personMask thật.
      const basePush =
        waistT * maxPinch * waistFall +
        shoulderT * maxPinch * 0.8 * shoulderFall;
      // VÒNG 36 (G11): số hạng forearm — (a) cửa sổ smoothstep 2σ→3σ nên
      // về ĐÚNG 0 ngoài 3σ, đúng bằng gaussian cũ trong ±2σ; (b) = 0 phía
      // trên cằm (chinYPx từ landmark) để không méo mặt; (c) chỉ nhân với
      // mask ≥ 0.5 để không loang ra nền xa. Eo/vai không đổi: basePush vẫn
      // nhân pinchM như cũ; khi forearmT = 0 hoặc không có personMask thì
      // forearmPush = 0 nên sx giống hệt code cũ.
      const sigmaF = radiusPx * 0.7;
      const forearmFall =
        gaussian1d(y - forearmYPx, sigmaF) *
        (1 - smoothstep(2 * sigmaF, 3 * sigmaF, Math.abs(y - forearmYPx)));
      const forearmPush =
        personMask && (chinYPx === null || y >= chinYPx)
          ? forearmT * maxPinch * 0.7 * forearmFall
          : 0;
      // VÒNG 39 (F3): khi khoá bật, pinchM đã là trọng số feather (0 dưới ngưỡng
      // 0.5) nên không cần veto thêm; khi tắt giữ nguyên veto >= 0.5 của V36.
      const forearmM = lockWeight ? pinchM : pinchM >= 0.5 ? pinchM : 0;
      // VÒNG 42 (F3) — Gate 2 bước cho số hạng MỞ RỘNG (curvy + / muscular):
      // gate đích (curvyM/muscularM) KHÔNG đủ — pixel nền ngoài silhouette có
      // weight 0 nên biên không thể nở ra (ĐÃ ĐO với gate đích thuần: curvy
      // +100 cho Δ hông = 0; muscular +100 còn làm tay mòn đi, vai 95→91,
      // ngực 85→69, vì nội dung bị dịch mà biên không mở). Gate mới =
      // max(weight tại đích, mask THÔ tại nguồn sx0 = x + dir*push0): pixel
      // nền trong dải |push| quanh biên mà nguồn của nó nằm trong người thì
      // được đẩy (biên nở ra đúng |push|); nền xa (nguồn vẫn ngoài người)
      // giữ nguyên (gate 0). Chỉ dùng cho 2 số hạng mới; eo/vai/cẳng tay
      // giữ nguyên gate đích cũ (không đổi hành vi đã kiểm chứng).
      const sourceGate = (sx0: number): number => {
        if (!personMask) return 0;
        const ix = Math.round(sx0);
        if (ix < 0 || ix >= w) return 0;
        return personMask.data[y * w + ix]! >= 0.5 ? 1 : 0;
      };
      // VÒNG 42 (F3) — Cong: cửa sổ smoothstep 2σ→3σ quanh vùng hông (hipYPx),
      // = 0 tuyệt đối ngoài 3σ; = 0 phía trên cằm (như forearm); chỉ áp dụng
      // khi có personMask thật (như forearm). DẤU: push ÂM = mở rộng (cùng
      // quy ước với shoulder mở rộng: sx = x + dir*push, push âm → nội dung
      // dạt ra xa tâm → hông nở; push dương → hông thon). Hệ số 0.6*maxPinch:
      // +100 ≈ +14px mỗi bên trên ảnh 200px — đủ đo được, không phá dáng.
      const sigmaC = radiusPx * 0.7;
      const curvyFall =
        gaussian1d(y - hipYPx, sigmaC) *
        (1 - smoothstep(2 * sigmaC, 3 * sigmaC, Math.abs(y - hipYPx)));
      const curvyPush0 =
        personMask && (chinYPx === null || y >= chinYPx)
          ? -curvyT * maxPinch * 0.6 * curvyFall
          : 0;
      const curvyM = lockWeight ? pinchM : pinchM >= 0.5 ? pinchM : 0;
      const curvyPush =
        curvyPush0 === 0
          ? 0
          : curvyPush0 * Math.max(curvyM, sourceGate(x + dir * curvyPush0));
      // VÒNG 42 (F3) — Cơ bắp: cửa sổ smoothstep 2σ→3σ quanh vùng vai
      // (shoulderYPx, σ rộng hơn vai thường để phủ cả ngực/cánh tay),
      // = 0 phía trên cằm; chỉ personMask thật. DẤU: push ÂM = mở rộng.
      const sigmaM = radiusPx * 1.1;
      const muscularFall =
        gaussian1d(y - shoulderYPx, sigmaM) *
        (1 - smoothstep(2 * sigmaM, 3 * sigmaM, Math.abs(y - shoulderYPx)));
      const muscularPush0 =
        personMask && (chinYPx === null || y >= chinYPx)
          ? -muscularT * maxPinch * 0.7 * muscularFall
          : 0;
      const muscularM = lockWeight ? pinchM : pinchM >= 0.5 ? pinchM : 0;
      const muscularPush =
        muscularPush0 === 0
          ? 0
          : muscularPush0 * Math.max(muscularM, sourceGate(x + dir * muscularPush0));

      sx = x + dir * (basePush * pinchM + forearmPush * forearmM + curvyPush + muscularPush);
    }

    if (wideT !== 0) {
      const r = Math.hypot(x - cx, y - cy) / maxR;
      const factor = 1 + k * r * r;
      const gx = cx + (sx - cx) * factor;
      const gy = cy + (sy - cy) * factor;

      if (body.lockBackground && personMask) {
        sx += (gx - sx) * m;
        sy += (gy - sy) * m;
      } else {
        sx = gx;
        sy = gy;
      }
    }

    // VÒNG 39 (F3): khối "edge factor" cũ đã XOÁ — khoá nền nay thực hiện bằng
    // mask feather (pixel ngoài mask trả đúng identity nhờ `return null` ở dưới),
    // khối cũ làm giảm cả warp của người gần biên ảnh và vẫn chạy khi không có mask.

    if (sx === x && sy === y) return null;
    return { sx, sy };
  });

  img.data.set(warped.data);
}

export function applyBodyWarp(
  canvas: HTMLCanvasElement,
  personMask: UpscaledMask | null,
  body: BodySettings,
  landmarks?: Point[] | null,
): void {
  const context = canvas.getContext('2d');
  if (!context) return;

  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  applyBodyWarpToImageData(image, personMask, body, landmarks);
  context.putImageData(image, 0, 0);
}

export function bodySettingsFromState(s: {
  waist: number;
  shoulder: number;
  height: number;
  lockBackground: boolean;
  waistY: number;
  ankleY: number;
  shoulderY: number;
  brushRadius: number;
  distort: number;
  forearm: number;
  forearmY: number;
  // V42 (F3): optional — harness cũ (vd verify-v19 BASE_BODY) truyền literal
  // thiếu 2 field; thiếu/sai kiểu → 0 (không để undefined thành NaN).
  curvy?: number;
  muscular?: number;
}): BodySettings {
  return {
    legStretch: 0,
    waistY: s.waistY,
    ankleY: s.ankleY,
    waistSlim: s.waist * 100,
    shoulderSlim: -s.shoulder * 100,
    shoulderY: s.shoulderY,
    brushRadius: s.brushRadius,
    wideAngle: s.distort * 100,
    lockBackground: s.lockBackground,
    fullHeight: s.height * 100,
    forearmSlim: s.forearm * 100,
    forearmY: s.forearmY,
    curvy: typeof s.curvy === 'number' && Number.isFinite(s.curvy) ? s.curvy : 0,
    muscular: typeof s.muscular === 'number' && Number.isFinite(s.muscular) ? s.muscular : 0,
  };
}
