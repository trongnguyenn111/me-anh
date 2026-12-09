/* Nắn mặt / kéo dài chân bằng biến dạng lưới cục bộ */
import type { LiquifyState, Point, ReshapeState } from './types';

export function faceBox(lm: Point[]) {
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  // chỉ lấy các điểm vùng mặt (bỏ điểm tay/ thân nếu có)
  for (const p of lm) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}

export function isLiquifyActive(liquify?: LiquifyState | null): boolean {
  return !!liquify && (liquify.points.length > 0 || liquify.freeze.length > 0);
}

export function isReshapeActive(reshape: ReshapeState, liquify?: LiquifyState | null): boolean {
  return (
    reshape.face > 0.001 || reshape.eyes > 0.001 || reshape.nose > 0.001 ||
    reshape.lips > 0.001 || reshape.chin > 0.001 || reshape.legs > 0.001 ||
    reshape.cheekbones > 0.001 || reshape.lift > 0.001 || reshape.plump > 0.001 || reshape.forehead > 0.001 ||
    Math.abs(reshape.headSize ?? 0) > 0.001 ||
    reshape.hairline > 0.001 || reshape.eyeRound > 0.001 || reshape.eyeDistance > 0.001 ||
    reshape.eyeTail > 0.001 || reshape.noseBridge > 0.001 || reshape.smileLift > 0.001 ||
    isLiquifyActive(liquify)
  );
}

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

const LEFT_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246] as const;
const RIGHT_EYE = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466] as const;
const LEFT_EYEBROW = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46] as const;
const RIGHT_EYEBROW = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276] as const;
const NOSE = [168, 6, 197, 195, 5, 4, 1, 94, 2, 164, 129, 220, 237, 44, 45, 274, 275, 326, 327, 358] as const;
const MOUTH_LEFT = 61;
const MOUTH_RIGHT = 291;
const NOSE_TIP = 1;
const NOSE_WING_LEFT = 220;
const NOSE_WING_RIGHT = 326;
const CHIN = 152;
const FOREHEAD_TOP = [10, 338, 297, 332, 284, 251, 389, 356, 67, 109, 103, 54, 21, 162, 127, 234] as const;
/** Toàn bộ face oval MediaPipe (36 điểm, theo thứ tự vòng quanh đầu: 10 = đỉnh, 152 = cằm). */
const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
  152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
] as const;
const CHEEK_IDX = [205, 425, 187, 213, 192, 411, 433, 412, 376, 401, 345, 352, 116, 123] as const;
const LOWER_LIP = [17, 314, 405, 321, 375, 291, 178, 87, 14, 317] as const;
const EYE_TAIL_SETS: readonly [number, number, number][] = [
  [33, 7, 46],
  [263, 249, 276],
];

interface Influence {
  x: number;
  y: number;
  dx: number;
  dy: number;
  sigma: number;
}

function buildInfluenceGrid(
  w: number,
  h: number,
  lm: Point[] | null,
  reshape: ReshapeState,
  liquify?: LiquifyState | null,
): { dx: Float32Array; dy: Float32Array; cols: number; rows: number } {
  const cols = 25;
  const rows = 25;
  const dx = new Float32Array(cols * rows);
  const dy = new Float32Array(cols * rows);

  const getPt = (idx: number): { x: number; y: number } | null => {
    if (!lm) return null;
    const p = lm[idx];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    return { x: p.x * w, y: p.y * h };
  };

  const getOutlineStats = (
    indices: readonly number[],
  ): { pts: { x: number; y: number }[]; cx: number; cy: number; eyeW: number; eyeH: number } | null => {
    const pts: { x: number; y: number }[] = [];
    for (const idx of indices) {
      const p = getPt(idx);
      if (p) pts.push(p);
    }
    if (pts.length === 0) return null;
    let sumX = 0;
    let sumY = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      sumX += p.x;
      sumY += p.y;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return {
      pts,
      cx: sumX / pts.length,
      cy: sumY / pts.length,
      eyeW: maxX - minX,
      eyeH: maxY - minY,
    };
  };

  // 1. Gom influence từ 10 slider mới (chỉ chiều dương, t = slider 0..1).
  const influences: Influence[] = [];
  if (lm) {
    const wingL = getPt(NOSE_WING_LEFT);
    const wingR = getPt(NOSE_WING_RIGHT);
    const chinPt = getPt(CHIN);
    const topPt = getPt(10);
    const noseTip = getPt(NOSE_TIP);

    const fw = wingL && wingR ? Math.hypot(wingR.x - wingL.x, wingR.y - wingL.y) : null;
    const fh = chinPt && topPt ? chinPt.y - topPt.y : null;
    const faceCenterX = noseTip ? noseTip.x : null;

    if (reshape.cheekbones > 0.001 && fw !== null && fw > 0.001 && fh !== null && faceCenterX !== null) {
      const t = reshape.cheekbones;
      for (const idx of CHEEK_IDX) {
        const p = getPt(idx);
        if (!p) continue;
        const side = Math.sign(p.x - faceCenterX) || 1;
        influences.push({
          x: p.x,
          y: p.y,
          dx: side * fw * 0.012 * t,
          dy: -fh * 0.022 * t,
          sigma: fw * 0.3,
        });
      }
    }

    if (reshape.lift > 0.001 && fw !== null && fw > 0.001 && fh !== null) {
      const t = reshape.lift;
      for (const idx of CHEEK_IDX) {
        const p = getPt(idx);
        if (!p) continue;
        influences.push({ x: p.x, y: p.y, dx: 0, dy: -fh * 0.028 * t, sigma: fw * 0.22 });
      }
      for (const idx of [MOUTH_LEFT, MOUTH_RIGHT]) {
        const p = getPt(idx);
        if (!p) continue;
        influences.push({ x: p.x, y: p.y, dx: 0, dy: -fh * 0.02 * t, sigma: fw * 0.16 });
      }
    }

    if (reshape.plump > 0.001 && fw !== null && fw > 0.001 && fh !== null && faceCenterX !== null) {
      // Plump (V40 F8): làm đầy má/mặt — đẩy xuyên tâm ra ngoài quanh tâm má,
      // đối xứng 2 bên (mỗi điểm má đẩy theo hướng từ tâm má ra điểm đó).
      const t = reshape.plump;
      let ccx = 0;
      let ccy = 0;
      let cn = 0;
      for (const idx of CHEEK_IDX) {
        const p = getPt(idx);
        if (!p) continue;
        ccx += p.x;
        ccy += p.y;
        cn += 1;
      }
      if (cn > 0) {
        ccx /= cn;
        ccy /= cn;
        for (const idx of CHEEK_IDX) {
          const p = getPt(idx);
          if (!p) continue;
          const vx = p.x - ccx;
          const vy = p.y - ccy;
          const len = Math.hypot(vx, vy);
          if (len <= 0.001) continue;
          const mag = fw * 0.05 * t;
          influences.push({
            x: p.x,
            y: p.y,
            dx: (vx / len) * mag,
            dy: (vy / len) * mag * 0.6,
            sigma: fw * 0.3,
          });
        }
      }
    }

    if (reshape.forehead > 0.001 && fw !== null && fw > 0.001 && fh !== null && faceCenterX !== null) {
      const t = reshape.forehead;
      for (const idx of FOREHEAD_TOP) {
        const p = getPt(idx);
        if (!p) continue;
        const side = Math.sign(p.x - faceCenterX) || 1;
        influences.push({
          x: p.x,
          y: p.y,
          dx: side * fw * 0.012 * t,
          dy: -fh * 0.05 * t,
          sigma: fw * 0.4,
        });
      }
    }

    if (reshape.hairline > 0.001 && fw !== null && fw > 0.001 && fh !== null) {
      const t = reshape.hairline;
      for (const idx of FOREHEAD_TOP) {
        const p = getPt(idx);
        if (!p) continue;
        influences.push({ x: p.x, y: p.y, dx: 0, dy: -fh * 0.03 * t, sigma: fw * 0.13 });
      }
    }

    if (reshape.eyeRound > 0.001) {
      const t = reshape.eyeRound;
      for (const outline of [LEFT_EYE, RIGHT_EYE]) {
        const stats = getOutlineStats(outline);
        if (!stats || stats.eyeW <= 0.001) continue;
        const { pts, cx, cy, eyeW, eyeH } = stats;
        for (const p of pts) {
          const isCorner = Math.abs(p.x - cx) > eyeW * 0.38;
          const dir = Math.sign(p.x - cx) || 1;
          influences.push({
            x: p.x,
            y: p.y,
            dx: isCorner ? dir * eyeW * 0.1 * t : dir * eyeW * 0.02 * t,
            dy: isCorner ? 0 : -Math.sign(p.y - cy) * eyeH * 0.05 * t,
            sigma: eyeW * 1.1,
          });
        }
      }
    }

    if (reshape.eyeDistance > 0.001 && fw !== null && fw > 0.001 && faceCenterX !== null) {
      const t = reshape.eyeDistance;
      const pairs: readonly [readonly number[], readonly number[]][] = [
        [LEFT_EYE, LEFT_EYEBROW],
        [RIGHT_EYE, RIGHT_EYEBROW],
      ];
      for (const [eyeOutline, browOutline] of pairs) {
        const stats = getOutlineStats(eyeOutline);
        if (!stats || stats.eyeW <= 0.001) continue;
        const { pts, cx, eyeW } = stats;
        const dir = cx < faceCenterX ? -1 : 1;
        for (const p of pts) {
          influences.push({
            x: p.x,
            y: p.y,
            dx: dir * fw * 0.045 * t,
            dy: 0,
            sigma: eyeW * 1.3,
          });
        }
        for (const bIdx of browOutline) {
          const bp = getPt(bIdx);
          if (!bp) continue;
          influences.push({
            x: bp.x,
            y: bp.y,
            dx: dir * fw * 0.03 * t,
            dy: 0,
            sigma: eyeW * 1.2,
          });
        }
      }
    }

    if (reshape.eyeTail > 0.001 && fw !== null && fw > 0.001 && fh !== null && faceCenterX !== null) {
      const t = reshape.eyeTail;
      for (const [outerIdx, nextIdx, browTailIdx] of EYE_TAIL_SETS) {
        const pOuter = getPt(outerIdx);
        if (!pOuter) continue;
        const dir = Math.sign(pOuter.x - faceCenterX) || 1;
        influences.push({
          x: pOuter.x,
          y: pOuter.y,
          dx: dir * fw * 0.012 * t,
          dy: -fh * 0.028 * t,
          sigma: fw * 0.14,
        });
        const pNext = getPt(nextIdx);
        if (pNext) {
          influences.push({
            x: pNext.x,
            y: pNext.y,
            dx: dir * fw * 0.006 * t,
            dy: -fh * 0.014 * t,
            sigma: fw * 0.14,
          });
        }
        const pBrow = getPt(browTailIdx);
        if (pBrow) {
          influences.push({
            x: pBrow.x,
            y: pBrow.y,
            dx: dir * fw * 0.008 * t,
            dy: -fh * 0.016 * t,
            sigma: fw * 0.16,
          });
        }
      }
    }

    if (reshape.noseBridge > 0.001 && fw !== null && fw > 0.001 && fh !== null && noseTip !== null) {
      const t = reshape.noseBridge;
      const tipX = noseTip.x;
      for (const idx of NOSE) {
        const p = getPt(idx);
        if (!p) continue;
        influences.push({
          x: p.x,
          y: p.y,
          dx: (tipX - p.x) * 0.28 * t,
          dy: -fh * 0.006 * t,
          sigma: fw * 0.16,
        });
      }
      influences.push({
        x: noseTip.x,
        y: noseTip.y,
        dx: 0,
        dy: -fh * 0.012 * t,
        sigma: fw * 0.12,
      });
    }

    if (reshape.smileLift > 0.001 && fw !== null && fw > 0.001 && fh !== null) {
      const t = reshape.smileLift;
      if (faceCenterX !== null) {
        for (const idx of [MOUTH_LEFT, MOUTH_RIGHT]) {
          const p = getPt(idx);
          if (!p) continue;
          const dir = p.x < faceCenterX ? -1 : 1;
          influences.push({
            x: p.x,
            y: p.y,
            dx: dir * fw * 0.015 * t,
            dy: -fh * 0.035 * t,
            sigma: fw * 0.16,
          });
        }
      }
      for (const idx of LOWER_LIP) {
        const p = getPt(idx);
        if (!p) continue;
        influences.push({
          x: p.x,
          y: p.y,
          dx: 0,
          dy: -fh * 0.012 * t,
          sigma: fw * 0.2,
        });
      }
    }
  }

  const spanX = Math.max(0, w - 1);
  const spanY = Math.max(0, h - 1);
  const dabs = liquify ? liquify.points : [];
  const freezes = liquify ? liquify.freeze : [];

  for (let gy = 0; gy < rows; gy++) {
    const py = (gy * spanY) / (rows - 1);
    for (let gx = 0; gx < cols; gx++) {
      const px = (gx * spanX) / (cols - 1);
      let ndx = 0;
      let ndy = 0;

      // 2. Cộng mọi influence trên nút lưới
      for (const inf of influences) {
        if (inf.sigma <= 0.001) continue;
        const ddx = px - inf.x;
        const ddy = py - inf.y;
        const g = Math.exp(-(ddx * ddx + ddy * ddy) / (2 * inf.sigma * inf.sigma));
        if (g > 0.001) {
          ndx += inf.dx * g;
          ndy += inf.dy * g;
        }
      }

      // 3. Liquify dabs
      for (const pt of dabs) {
        const cx = pt.x * w;
        const cy = pt.y * h;
        const sigma = Math.max(4, pt.radius * w);
        const ddx = px - cx;
        const ddy = py - cy;
        const g = Math.exp(-(ddx * ddx + ddy * ddy) / (2 * sigma * sigma)) * pt.strength;
        if (g > 0.001) {
          ndx += pt.dx * w * g;
          ndy += pt.dy * h * g;
        }
      }

      // 4. Freeze (chạy SAU khi cộng influence + dabs)
      for (const f of freezes) {
        const r = Math.max(4, f.radius * w);
        const dist = Math.hypot(px - f.x * w, py - f.y * h);
        if (dist < r) {
          const factor = dist <= r * 0.7 ? 0 : (dist - r * 0.7) / (r * 0.3);
          ndx *= factor;
          ndy *= factor;
        }
      }

      const nodeIdx = gy * cols + gx;
      dx[nodeIdx] = ndx;
      dy[nodeIdx] = ndy;
    }
  }

  return { dx, dy, cols, rows };
}

function sampleGrid(
  grid: { dx: Float32Array; dy: Float32Array; cols: number; rows: number },
  w: number,
  h: number,
  x: number,
  y: number,
): { dx: number; dy: number } {
  const { dx, dy, cols, rows } = grid;
  const u = w > 1 ? (x * (cols - 1)) / (w - 1) : 0;
  const v = h > 1 ? (y * (rows - 1)) / (h - 1) : 0;
  const cu = u < 0 ? 0 : u > cols - 1 ? cols - 1 : u;
  const cv = v < 0 ? 0 : v > rows - 1 ? rows - 1 : v;

  const x0 = Math.floor(cu);
  const y0 = Math.floor(cv);
  const x1 = x0 + 1 < cols ? x0 + 1 : cols - 1;
  const y1 = y0 + 1 < rows ? y0 + 1 : rows - 1;
  const fx = cu - x0;
  const fy = cv - y0;

  const i00 = y0 * cols + x0;
  const i10 = y0 * cols + x1;
  const i01 = y1 * cols + x0;
  const i11 = y1 * cols + x1;

  const topX = dx[i00] + (dx[i10] - dx[i00]) * fx;
  const botX = dx[i01] + (dx[i11] - dx[i01]) * fx;
  const topY = dy[i00] + (dy[i10] - dy[i00]) * fx;
  const botY = dy[i01] + (dy[i11] - dy[i01]) * fx;

  return {
    dx: topX + (botX - topX) * fy,
    dy: topY + (botY - topY) * fy,
  };
}

/** Biến dạng ảnh theo thông số nắn mặt. Trả về canvas mới. */
export function warpReshape(
  src: HTMLCanvasElement,
  reshape: ReshapeState,
  lm: Point[] | null,
  liquify?: LiquifyState | null,
): HTMLCanvasElement {
  const active = isReshapeActive(reshape, liquify);
  if (!active) return src;

  const w = src.width;
  const h = src.height;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  if (!sctx) return src;
  const srcData = sctx.getImageData(0, 0, w, h).data;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  if (!octx) return src;
  const outImg = octx.createImageData(w, h);
  const d = outImg.data;

  const box = lm ? faceBox(lm) : null;
  const face = box
    ? {
        cx: box.cx * w,
        cy: box.cy * h,
        w: box.w * w,
        h: box.h * h,
        x0: box.x0 * w,
        x1: box.x1 * w,
        y0: box.y0 * h,
        y1: box.y1 * h,
      }
    : null;

  const eyeL = lm ? lm[468] : null; // tâm mống mắt
  const eyeR = lm ? lm[473] : null;

  const legY = h * 0.58;
  const legAmt = reshape.legs;
  const faceAmt = reshape.face;
  const eyeAmt = reshape.eyes;
  const noseAmt = reshape.nose;
  const lipAmt = reshape.lips;
  const chinAmt = reshape.chin;
  // Cỡ đầu (Head Size): -100..100 → hệ số scale s = 1 + headSize/100*0.25
  // (+100 → đầu to hơn 25%, -100 → nhỏ hơn 25%). ?? 0 để bản ghi cũ
  // (saved face / PocketBase chưa có field) không làm NaN. Floor 0.5 để
  // giá trị ngoài khoảng (vd. -400 → s=0 → 1/s vô cùng) không phá warp.
  const headAmt = Number.isFinite(reshape.headSize) ? reshape.headSize : 0;
  const headScale = Math.max(0.5, 1 + (headAmt / 100) * 0.25);

  // Tâm đầu + cằm từ face oval (tọa độ pixel).
  let head: { cx: number; cy: number; w: number; h: number; chinY: number } | null = null;
  if (lm && headAmt !== 0) {
    let hx0 = Infinity;
    let hy0 = Infinity;
    let hx1 = -Infinity;
    let hy1 = -Infinity;
    for (const idx of FACE_OVAL) {
      const p = lm[idx];
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      const px = p.x * w;
      const py = p.y * h;
      if (px < hx0) hx0 = px;
      if (py < hy0) hy0 = py;
      if (px > hx1) hx1 = px;
      if (py > hy1) hy1 = py;
    }
    const chinPt = lm[CHIN];
    if (
      hx0 <= hx1 && hy0 <= hy1 && hx1 - hx0 > 0.001 && hy1 - hy0 > 0.001 &&
      chinPt && Number.isFinite(chinPt.y)
    ) {
      head = {
        cx: (hx0 + hx1) / 2,
        cy: (hy0 + hy1) / 2,
        w: hx1 - hx0,
        h: hy1 - hy0,
        chinY: chinPt.y * h,
      };
    }
  }

  const faceR = face ? Math.max(face.w, face.h) : 0;
  const grid = lm || isLiquifyActive(liquify) ? buildInfluenceGrid(w, h, lm, reshape, liquify) : null;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sx = x;
      let sy = y;

      // kéo dài chân
      if (legAmt > 0.001 && y > legY) {
        const span = h - legY;
        const t = (y - legY) / span;
        const factor = 1 + legAmt * 0.22 * smooth(t * 3);
        sy = legY + (y - legY) / factor;
      }

      if (face) {
        const dx = x - face.cx;
        const dy = y - face.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const inFace = smooth(1 - Math.max(0, (dist - faceR * 0.42) / (faceR * 0.5)));

        // thu nhỏ mặt
        if (faceAmt > 0.001 && inFace > 0.001) {
          const k = 1 + faceAmt * 0.3 * inFace;
          sx = face.cx + (sx - face.cx) * k;
        }

        // mắt to
        if (eyeAmt > 0.001 && eyeL && eyeR) {
          for (const e of [eyeL, eyeR]) {
            const ex = e.x * w;
            const ey = e.y * h;
            const r = faceR * 0.16;
            const dd = Math.hypot(sx - ex, sy - ey);
            if (dd < r) {
              const win = smooth(1 - dd / r);
              const m = 1 - eyeAmt * 0.3 * win;
              sx = ex + (sx - ex) * m;
              sy = ey + (sy - ey) * m;
            }
          }
        }

        // mũi cao / thon
        if (noseAmt > 0.001 && lm) {
          const noseCx = ((lm[168].x + lm[6].x + lm[1].x) / 3) * w;
          const noseTop = lm[168].y * h;
          const noseBottom = lm[2].y * h;
          if (sy > noseTop - face.h * 0.05 && sy < noseBottom + face.h * 0.03) {
            const inNose = 1 - Math.abs(sx - noseCx) / (face.w * 0.28);
            if (inNose > 0) {
              const k = 1 + noseAmt * 0.22 * smooth(inNose);
              sx = noseCx + (sx - noseCx) * k;
            }
          }
        }

        // môi đầy
        if (lipAmt > 0.001 && lm) {
          const lcx = ((lm[61].x + lm[291].x) / 2) * w;
          const lcy = ((lm[13].y + lm[14].y) / 2) * h;
          const rx = Math.hypot(lm[61].x - lm[291].x, 0) * w;
          const ry = Math.abs(lm[13].y - lm[14].y) * h * 2.4;
          const nx = (sx - lcx) / Math.max(1, rx);
          const ny = (sy - lcy) / Math.max(1, ry);
          const dd = nx * nx + ny * ny;
          if (dd < 1) {
            const win = smooth(1 - Math.sqrt(dd));
            const m = 1 - lipAmt * 0.26 * win;
            sx = lcx + (sx - lcx) * m;
            sy = lcy + (sy - lcy) * m;
          }
        }

        // cằm V-line
        if (chinAmt > 0.001 && lm) {
          const chinY = lm[152].y * h;
          const chinCy = lm[175] ? lm[175].y * h : chinY;
          if (sy > chinCy && sy < chinY + face.h * 0.16) {
            const t = smooth(1 - Math.abs(sy - chinY) / (face.h * 0.22));
            const k = 1 + chinAmt * 0.22 * t;
            sx = face.cx + (sx - face.cx) * k;
            sy = sy + chinAmt * 0.012 * h * t;
          }
        }

        // cỡ đầu (Head Size): scale vùng đầu quanh tâm đầu.
        // m < 1 phóng to (cùng quy ước với mắt to: sx = c + (sx - c) * m,
        // m < 1 → lấy mẫu gần tâm hơn → nội dung giãn ra); m > 1 thu nhỏ.
        // Trọng số tính theo tọa độ ĐÍCH (x, y): 1 trong vùng đầu, mờ dần
        // về 0 ở chinY + 0.25*headH — pixel thân dưới đó có w = 0 tuyệt đối
        // nên sx/sy giữ nguyên, ảnh thân không đổi.
        if (headAmt !== 0 && head) {
          const headR = Math.max(head.w, head.h);
          const dhx = x - head.cx;
          const dhy = y - head.cy;
          const distH = Math.sqrt(dhx * dhx + dhy * dhy);
          const inHead = smooth(1 - Math.max(0, (distH - headR * 0.55) / (headR * 0.55)));
          const wy = smooth(1 - Math.max(0, (y - head.chinY) / (head.h * 0.25)));
          const hw = inHead * wy;
          if (hw > 0.001) {
            const m = 1 + (1 / headScale - 1) * hw;
            sx = head.cx + (sx - head.cx) * m;
            sy = head.cy + (sy - head.cy) * m;
          }
        }
      }

      // Dịch chuyển mới (10 slider + liquify): xấp xỉ nghịch đảo bậc 1.
      if (grid) {
        const g = sampleGrid(grid, w, h, x, y);
        sx -= g.dx;
        sy -= g.dy;
      }

      // lấy mẫu song tuyến
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;
      const p = (y * w + x) * 4;
      const idx = (xx: number, yy: number) => {
        const cx = xx < 0 ? 0 : xx >= w ? w - 1 : xx;
        const cy = yy < 0 ? 0 : yy >= h ? h - 1 : yy;
        return (cy * w + cx) * 4;
      };
      const i00 = idx(x0, y0);
      const i10 = idx(x0 + 1, y0);
      const i01 = idx(x0, y0 + 1);
      const i11 = idx(x0 + 1, y0 + 1);

      for (let ch = 0; ch < 3; ch++) {
        const top = srcData[i00 + ch] + (srcData[i10 + ch] - srcData[i00 + ch]) * fx;
        const bot = srcData[i01 + ch] + (srcData[i11 + ch] - srcData[i01 + ch]) * fx;
        d[p + ch] = top + (bot - top) * fy;
      }
      d[p + 3] = 255;
    }
  }

  octx.putImageData(outImg, 0, 0);
  return out;
}
