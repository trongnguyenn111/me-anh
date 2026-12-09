/* Trang điểm ảo: son, má hồng, kẻ mắt, lông mi, phấn mắt, highlight, contour */
import type { MakeupState, Point } from './types';

const LIP_OUTER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const LIP_INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];
const EYE_A_UP = [33, 246, 161, 160, 159, 158, 157, 173, 133];
const EYE_A_LOW = [33, 7, 163, 144, 145, 153, 154, 155, 133];
const EYE_B_UP = [362, 398, 384, 385, 386, 387, 388, 466, 263];
const EYE_B_LOW = [362, 382, 381, 380, 374, 373, 390, 249, 263];
const JAW = [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454, 356, 389];
const LEFT_EYEBROW = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
const RIGHT_EYEBROW = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
const LEFT_EYE_LOWER = [133, 173, 157, 158, 159, 160, 161, 246, 33];
const RIGHT_EYE_LOWER = [362, 398, 384, 385, 386, 387, 388, 466, 263];
const NOSE_BRIDGE = [168, 6, 197, 195, 5, 4];
const LEFT_IRIS = [468, 469, 470, 471, 472];
const RIGHT_IRIS = [473, 474, 475, 476, 477];

function px(lm: Point[], idx: number[], w: number, h: number): Point[] {
  return idx.filter((i) => lm[i]).map((i) => ({ x: lm[i].x * w, y: lm[i].y * h }));
}

function tracePath(ctx: CanvasRenderingContext2D, pts: Point[], close = true) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mid = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 };
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mid.x, mid.y);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  if (close) ctx.closePath();
}

function rgba(hex: string, alpha: number) {
  const c = hex.replace('#', '');
  const full = c.length === 3 ? c.split('').map((x) => x + x).join('') : c;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function radialBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  alpha: number,
  op: GlobalCompositeOperation = 'soft-light',
) {
  if (r <= 0 || alpha <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = op;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function effectiveEye(mk: MakeupState, side: 'left' | 'right'): { liner: number; lashes: number; shadowColor: string | null; shadowIntensity: number } {
  const pe = mk.perEye ? mk.perEye[side] : null;
  if (pe) return { liner: pe.eyeliner, lashes: pe.lashes, shadowColor: pe.eyeshadow, shadowIntensity: pe.eyeshadowIntensity };
  return {
    liner: mk.eyeliner.on ? mk.eyeliner.intensity : 0,
    lashes: mk.lashes.on ? mk.lashes.intensity : 0,
    shadowColor: mk.eyeshadow.on ? mk.eyeshadow.color : null,
    shadowIntensity: mk.eyeshadow.intensity,
  };
}

function eyeAperture(w: number, h: number, upper: Point[], lower: Point[]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#ffffff';
    const pts = [...upper, ...[...lower].reverse()];
    if (pts.length) {
      g.beginPath();
      g.moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
      g.closePath();
      g.fill();
    }
  }
  return c;
}

function faceSize(lm: Point[], w: number, h: number) {
  const xs = lm.map((p) => p.x * w);
  const ys = lm.map((p) => p.y * h);
  const fw = Math.max(...xs) - Math.min(...xs);
  const fh = Math.max(...ys) - Math.min(...ys);
  return { fw, fh, cx: (Math.max(...xs) + Math.min(...xs)) / 2, top: Math.min(...ys) };
}

/** Quầng thâm mắt: làm sáng nhẹ vùng dưới mắt */
export function drawUnderEye(ctx: CanvasRenderingContext2D, w: number, h: number, lm: Point[], amount: number) {
  if (amount <= 0.001) return;
  const { fw } = faceSize(lm, w, h);
  const sets = [
    [EYE_A_LOW[2], EYE_A_LOW[3], EYE_A_LOW[4], EYE_A_LOW[5], EYE_A_LOW[6]],
    [EYE_B_LOW[2], EYE_B_LOW[3], EYE_B_LOW[4], EYE_B_LOW[5], EYE_B_LOW[6]],
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  for (const set of sets) {
    const pts = px(lm, set, w, h);
    if (!pts.length) continue;
    const cxp = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cyp = pts.reduce((s, p) => s + p.y, 0) / pts.length + fw * 0.035;
    const r = fw * 0.13;
    const g = ctx.createRadialGradient(cxp, cyp, 0, cxp, cyp, r);
    g.addColorStop(0, `rgba(255,244,238,${0.75 * amount})`);
    g.addColorStop(0.6, `rgba(255,240,236,${0.35 * amount})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cxp, cyp, r * 1.25, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawMakeup(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  lm: Point[] | null,
  mk: MakeupState,
) {
  if (!lm) return;
  const { fw } = faceSize(lm, w, h);

  // má hồng
  if (mk.blush.on) {
    const t = mk.blush.intensity;
    const spots = [205, 425].filter((i) => lm[i]);

    if (mk.blushPosition === 'cheek') {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      for (const i of spots) {
        const cx = lm[i].x * w;
        const cy = lm[i].y * h;
        const r = fw * 0.19;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, rgba(mk.blush.color, 0.55 * t));
        g.addColorStop(0.55, rgba(mk.blush.color, 0.3 * t));
        g.addColorStop(1, rgba(mk.blush.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 1.15, r * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'multiply';
      for (const i of spots) {
        const cx = lm[i].x * w;
        const cy = lm[i].y * h;
        const r = fw * 0.14;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, rgba(mk.blush.color, 0.22 * t));
        g.addColorStop(1, rgba(mk.blush.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (mk.blushPosition === 'igari') {
      const eyes = [EYE_A_UP.concat(EYE_A_LOW), EYE_B_UP.concat(EYE_B_LOW)];

      for (const indices of eyes) {
        const valid = indices.filter((i) => lm[i]);
        if (!valid.length) continue;

        const points = valid.map((i) => ({
          x: lm[i].x * w,
          y: lm[i].y * h,
        }));
        const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length;
        const centerY = points.reduce((sum, p) => sum + p.y, 0) / points.length;
        const minY = Math.min(...points.map((p) => p.y));
        const maxY = Math.max(...points.map((p) => p.y));
        const eyeH = maxY - minY;
        const cy = centerY + eyeH * 1.15;

        radialBlob(ctx, cx, cy, fw * 0.13, mk.blush.color, 0.62 * t, 'soft-light');
        radialBlob(ctx, cx, cy, fw * 0.13, mk.blush.color, 0.3 * t, 'source-over');
      }
    } else if (mk.blushPosition === 'nose') {
      const nosePoints = NOSE_BRIDGE.filter((i) => lm[i]).map((i) => ({
        x: lm[i].x * w,
        y: lm[i].y * h,
      }));

      if (nosePoints.length) {
        const cx = nosePoints.reduce((sum, p) => sum + p.x, 0) / nosePoints.length;
        const cy = nosePoints.reduce((sum, p) => sum + p.y, 0) / nosePoints.length;
        radialBlob(ctx, cx, cy, fw * 0.07, mk.blush.color, 0.55 * t, 'soft-light');
      }

      if (lm[1]) {
        const cx = lm[1].x * w;
        const cy = lm[1].y * h;
        radialBlob(ctx, cx, cy, fw * 0.06, mk.blush.color, 0.5 * t);
      }

      for (const i of spots) {
        radialBlob(
          ctx,
          lm[i].x * w,
          lm[i].y * h,
          fw * 0.1,
          mk.blush.color,
          0.4 * t,
        );
      }
    } else if (mk.blushPosition === 'temple') {
      if (lm[1]) {
        const noseX = lm[1].x * w;

        for (const i of spots) {
          const x = lm[i].x * w;
          const y = lm[i].y * h;
          const dir = Math.sign(x - noseX) || 1;

          radialBlob(
            ctx,
            x + dir * fw * 0.05,
            y - fw * 0.045,
            fw * 0.13,
            mk.blush.color,
            0.58 * t,
            'soft-light',
          );
          radialBlob(
            ctx,
            x + dir * fw * 0.02,
            y - fw * 0.01,
            fw * 0.11,
            mk.blush.color,
            0.35 * t,
            'source-over',
          );
        }
      }
    } else if (mk.blushPosition === 'round') {
      for (const i of spots) {
        const x = lm[i].x * w;
        const y = lm[i].y * h;
        const cy = y + fw * 0.015;

        radialBlob(ctx, x, cy, fw * 0.09, mk.blush.color, 0.7 * t, 'soft-light');
        radialBlob(ctx, x, cy, fw * 0.09, mk.blush.color, 0.35 * t, 'source-over');
      }
    }
  }

  // phấn mắt
  const effL = effectiveEye(mk, 'left');
  const effR = effectiveEye(mk, 'right');
  if (
    (effL.shadowColor !== null && effL.shadowIntensity > 0.001) ||
    (effR.shadowColor !== null && effR.shadowIntensity > 0.001)
  ) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const lids = [
      { lid: px(lm, EYE_A_UP, w, h), eff: effL },
      { lid: px(lm, EYE_B_UP, w, h), eff: effR },
    ];
    for (const { lid, eff } of lids) {
      if (eff.shadowColor === null || eff.shadowIntensity <= 0.001 || lid.length < 3) continue;
      const top = Math.min(...lid.map((p) => p.y));
      const bottom = Math.max(...lid.map((p) => p.y));
      const left = Math.min(...lid.map((p) => p.x));
      const right = Math.max(...lid.map((p) => p.x));
      const g = ctx.createLinearGradient(0, bottom, 0, top - (bottom - top) * 1.5);
      g.addColorStop(0, rgba(eff.shadowColor, 0.45 * eff.shadowIntensity));
      g.addColorStop(1, rgba(eff.shadowColor, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(left, bottom);
      ctx.quadraticCurveTo((left + right) / 2, top - (bottom - top) * 0.35, right, bottom);
      ctx.quadraticCurveTo((left + right) / 2, bottom + (bottom - top) * 0.6, left, bottom);
      ctx.fill();
    }
    ctx.restore();
  }

  // kẻ mắt
  if (effL.liner > 0.001 || effR.liner > 0.001) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [idx, liner] of [
      [EYE_A_UP, effL.liner],
      [EYE_B_UP, effR.liner],
    ] as const) {
      if (liner <= 0.001) continue;
      ctx.strokeStyle = rgba(mk.eyeliner.color, 0.85 * liner);
      ctx.lineWidth = Math.max(1.1, fw * 0.0075 * (0.6 + liner));
      const pts = px(lm, idx, w, h);
      if (pts.length < 3) continue;
      tracePath(ctx, pts, false);
      ctx.stroke();
      // đuôi mắt
      const outer = pts[0];
      const inner = pts[pts.length - 1];
      const dir = Math.sign(outer.x - inner.x);
      ctx.beginPath();
      ctx.moveTo(outer.x, outer.y);
      ctx.quadraticCurveTo(
        outer.x + dir * fw * 0.06,
        outer.y - fw * 0.02,
        outer.x + dir * fw * 0.09,
        outer.y - fw * 0.055,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // lông mi
  if (effL.lashes > 0.001 || effR.lashes > 0.001) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.9, fw * 0.005);
    for (const [idx, lashes] of [
      [EYE_A_UP, effL.lashes],
      [EYE_B_UP, effR.lashes],
    ] as const) {
      if (lashes <= 0.001) continue;
      ctx.strokeStyle = rgba('#241018', 0.75 * lashes);
      const pts = px(lm, idx, w, h);
      if (pts.length < 4) continue;
      for (let i = 1; i < pts.length - 1; i += 1) {
        const p = pts[i];
        const len = fw * (0.028 + 0.012 * Math.sin((i / pts.length) * Math.PI)) * lashes;
        const dirX = (p.x - pts[i - 1].x) * 0.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(p.x + dirX * 0.3, p.y - len * 0.75, p.x + dirX * 1.1, p.y - len);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // lông mày
  if (mk.brows.on && mk.brows.intensity > 0.001) {
    const eyebrows = [LEFT_EYEBROW, RIGHT_EYEBROW];
    const t = mk.brows.intensity;

    for (const indices of eyebrows) {
      const pts = px(lm, indices, w, h);
      if (pts.length < 2) continue;

      const head = pts[0];
      const tail = pts[pts.length - 1];
      const dx = tail.x - head.x;
      const dy = tail.y - head.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const thickness = Math.max(2, fw * 0.045);

      const morphed = pts.map((p) => {
        const relX = p.x - head.x;
        const relY = p.y - head.y;
        const along = (relX * ux + relY * uy) / len;
        const off = relX * nx + relY * ny;
        let newAlong = along;
        let newOff = off;

        if (mk.browStyle === 'straight') {
          newOff = off * 0.55;
        } else if (mk.browStyle === 'arched') {
          const peak = Math.exp(-((along - 0.55) ** 2) / 0.08);
          newOff = off * 0.9 - peak * thickness * 0.55;
          if (along > 0.8) {
            newOff += (along - 0.8) * thickness * 0.9;
          }
        } else if (mk.browStyle === 'willow') {
          newOff = off * 0.45 - Math.sin(along * Math.PI) * thickness * 0.28;
          if (along > 0.75) {
            newAlong = along - (along - 0.75) * 0.25;
          }
        }

        return {
          x: head.x + ux * (newAlong * len) + nx * newOff,
          y: head.y + uy * (newAlong * len) + ny * newOff,
        };
      });

      ctx.save();
      tracePath(ctx, morphed, true);
      ctx.fillStyle = rgba(mk.brows.color, 0.75 * t);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fill();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = rgba(mk.brows.color, 0.45 * t);
      ctx.fill();

      ctx.strokeStyle = rgba(mk.brows.color, 0.5 * t);
      ctx.lineWidth = Math.max(1, fw * 0.006);
      ctx.lineCap = 'round';

      for (let i = 0; i < 7; i += 1) {
        const a0 = 0.08 + (i / 7) * 0.8;
        const x0 = head.x + ux * (a0 * len);
        const y0 = head.y + uy * (a0 * len) - thickness * 0.28;
        const x1 = x0 + ux * len * 0.09;
        const y1 = y0 + uy * len * 0.09 + thickness * 0.18;

        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  // aegyo-sal
  if (mk.aegyoSal.on && mk.aegyoSal.intensity > 0.001) {
    const eyes = [LEFT_EYE_LOWER, RIGHT_EYE_LOWER];
    const t = mk.aegyoSal.intensity;

    for (const indices of eyes) {
      const pts = px(lm, indices, w, h);
      if (pts.length < 2) continue;

      const minY = Math.min(...pts.map((p) => p.y));
      const maxY = Math.max(...pts.map((p) => p.y));
      const eyeH = Math.max(1, maxY - minY);
      const bandY = eyeH * 0.28;
      const band = pts.map((p) => ({ x: p.x, y: p.y + bandY }));

      ctx.save();

      ctx.globalCompositeOperation = 'soft-light';
      ctx.strokeStyle = rgba('#ffffff', 0.85 * t);
      ctx.lineWidth = Math.max(2, eyeH * 0.42);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      tracePath(ctx, band, false);
      ctx.stroke();

      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = rgba('#fff0e6', 0.35 * t);
      ctx.lineWidth = Math.max(1.5, eyeH * 0.3);
      tracePath(ctx, band, false);
      ctx.stroke();

      ctx.globalCompositeOperation = 'multiply';
      ctx.strokeStyle = rgba('#784632', 0.35 * t);
      ctx.lineWidth = Math.max(1, fw * 0.006);
      tracePath(
        ctx,
        pts.map((p) => ({ x: p.x, y: p.y + bandY * 2.1 })),
        false,
      );
      ctx.stroke();

      ctx.restore();
    }
  }

  if (mk.lens.on && mk.lens.intensity > 0.001) {
    const temp = document.createElement('canvas');
    temp.width = w;
    temp.height = h;
    const tempCtx = temp.getContext('2d');

    if (tempCtx) {
      const eyes = [
        {
          iris: LEFT_IRIS,
          upper: EYE_A_UP,
          lower: EYE_A_LOW,
        },
        {
          iris: RIGHT_IRIS,
          upper: EYE_B_UP,
          lower: EYE_B_LOW,
        },
      ];

      for (const eye of eyes) {
        const irisPts = px(lm, eye.iris, w, h);
        if (irisPts.length < 3) continue;

        const center = irisPts.reduce(
          (sum, point) => ({
            x: sum.x + point.x / irisPts.length,
            y: sum.y + point.y / irisPts.length,
          }),
          { x: 0, y: 0 },
        );

        const averageRadius =
          irisPts.reduce(
            (sum, point) =>
              sum + Math.hypot(point.x - center.x, point.y - center.y),
            0,
          ) / irisPts.length;
        const radius = averageRadius > 0 ? averageRadius : fw * 0.03;
        const t = mk.lens.intensity;

        tempCtx.clearRect(0, 0, w, h);
        tempCtx.globalCompositeOperation = 'source-over';
        tempCtx.fillStyle = mk.lens.color;
        tempCtx.beginPath();
        tempCtx.arc(center.x, center.y, radius * 1.05, 0, Math.PI * 2);
        tempCtx.fill();

        tempCtx.globalCompositeOperation = 'destination-out';
        tempCtx.beginPath();
        tempCtx.arc(center.x, center.y, radius * 0.42, 0, Math.PI * 2);
        tempCtx.fill();

        tempCtx.globalCompositeOperation = 'source-over';
        tempCtx.strokeStyle = rgba('#000000', 0.35);
        tempCtx.lineWidth = Math.max(1, radius * 0.12);
        tempCtx.beginPath();
        tempCtx.arc(center.x, center.y, radius * 0.98, 0, Math.PI * 2);
        tempCtx.stroke();

        tempCtx.globalCompositeOperation = 'destination-in';
        tempCtx.drawImage(
          eyeAperture(
            w,
            h,
            px(lm, eye.upper, w, h),
            px(lm, eye.lower, w, h),
          ),
          0,
          0,
        );

        ctx.save();
        ctx.globalAlpha = 0.85 * t;
        ctx.globalCompositeOperation = 'overlay';
        ctx.drawImage(temp, 0, 0);
        ctx.globalCompositeOperation = 'soft-light';
        ctx.drawImage(temp, 0, 0);
        ctx.restore();
      }
    }
  }

  // highlight
  if (mk.highlight.on) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const targets: { x: number; y: number; r: number; a: number }[] = [];
    if (lm[168] && lm[2]) {
      targets.push({ x: lm[168].x * w, y: (lm[168].y + lm[2].y) / 2 * h, r: fw * 0.055, a: 0.85 });
    }
    if (lm[50] && lm[280]) {
      targets.push({ x: lm[50].x * w, y: (lm[50].y - fw * 0.02) * 1, r: fw * 0.1, a: 0.7 });
      targets.push({ x: lm[280].x * w, y: (lm[280].y - fw * 0.02) * 1, r: fw * 0.1, a: 0.7 });
    }
    if (lm[199]) targets.push({ x: lm[199].x * w, y: lm[199].y * h, r: fw * 0.07, a: 0.5 });
    for (const t of targets) {
      const g = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, t.r);
      g.addColorStop(0, `rgba(255,255,255,${0.8 * t.a * mk.highlight.intensity})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // contour
  if (mk.contour.on) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const pts = px(lm, JAW, w, h);
    if (pts.length > 3) {
      const grad = ctx.createLinearGradient(0, Math.min(...pts.map((p) => p.y)) - fw * 0.1, 0, Math.max(...pts.map((p) => p.y)));
      grad.addColorStop(0, 'rgba(150,100,80,0)');
      grad.addColorStop(1, `rgba(150,100,80,${0.3 * mk.contour.intensity})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      tracePath(ctx, pts, true);
      ctx.closePath();
      ctx.fill();
    }
    // gò má
    for (const i of [116, 345]) {
      if (!lm[i]) continue;
      const cx = lm[i].x * w;
      const cy = lm[i].y * h + fw * 0.05;
      const r = fw * 0.11;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(160,110,90,${0.26 * mk.contour.intensity})`);
      g.addColorStop(1, 'rgba(160,110,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.9, r * 0.6, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // son môi
  if (mk.lipstick.on) {
    const lip = mk.lipstick;
    const outer = px(lm, LIP_OUTER, w, h);
    if (outer.length > 4) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      if (lip.style === 'gradient') {
        ctx.fillStyle = rgba(lip.color, 0.38 * lip.intensity);
        tracePath(ctx, outer, true);
        ctx.fill();

        const center = outer.reduce(
          (sum, point) => ({
            x: sum.x + point.x / outer.length,
            y: sum.y + point.y / outer.length,
          }),
          { x: 0, y: 0 },
        );
        const radius = fw * 0.11;
        const gradient = ctx.createRadialGradient(
          center.x,
          center.y,
          0,
          center.x,
          center.y,
          radius,
        );
        gradient.addColorStop(0, rgba(lip.color, 0.85 * lip.intensity));
        gradient.addColorStop(0.7, rgba(lip.color, 0.45 * lip.intensity));
        gradient.addColorStop(1, rgba(lip.color, 0));

        const minX = Math.min(...outer.map((point) => point.x));
        const minY = Math.min(...outer.map((point) => point.y));
        const maxX = Math.max(...outer.map((point) => point.x));
        const maxY = Math.max(...outer.map((point) => point.y));

        ctx.save();
        tracePath(ctx, outer, true);
        ctx.clip();
        ctx.fillStyle = gradient;
        ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
        ctx.restore();

        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = rgba(lip.color, 0.3 * lip.intensity);
        tracePath(ctx, outer, true);
        ctx.fill();
        ctx.restore();
      } else {
        const baseAlpha =
          lip.style === 'matte' ? 0.62 : lip.style === 'gloss' ? 0.5 : 0.3;
        ctx.fillStyle = rgba(lip.color, baseAlpha * lip.intensity);
        tracePath(ctx, outer, true);
        ctx.fill();
      }

      // viền môi đậm hơn cho tự nhiên
      ctx.strokeStyle = rgba(lip.color, 0.35 * lip.intensity);
      ctx.lineWidth = Math.max(1, fw * 0.004);
      ctx.stroke();

      // bóng gloss
      if (lip.style === 'gloss') {
        ctx.globalCompositeOperation = 'screen';
        const inner = px(lm, LIP_INNER, w, h);
        if (inner.length > 3) {
          const cx = inner.reduce((s, p) => s + p.x, 0) / inner.length;
          const cy = inner.reduce((s, p) => s + p.y, 0) / inner.length;
          const g = ctx.createRadialGradient(cx, cy + fw * 0.02, 0, cx, cy + fw * 0.02, fw * 0.07);
          g.addColorStop(0, `rgba(255,255,255,${0.55 * lip.intensity})`);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          tracePath(ctx, inner, true);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
}
