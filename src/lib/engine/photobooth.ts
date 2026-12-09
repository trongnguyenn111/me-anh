/* Engine photobooth — VÒNG 56 (P1)
 * Port y hệt từ artifact gốc ~/workspace/ts-spaces/photobooth/index.html
 * (thiết kế gốc của artifact — KHÔNG phải tính năng Meitu, không ghi là
 * parity Meitu, không bịa thêm tính năng). Chỉ đổi JS → TypeScript +
 * tách state thành tham số (artifact dùng state toàn cục); mọi hằng số,
 * công thức hình học, seed RNG, thứ tự vẽ giữ nguyên y hệt artifact.
 * UI (P2) dựa vào đúng hợp đồng export dưới đây — không đổi tên/kiểu.
 */

export interface PhotoboothPhoto {
  img: HTMLImageElement;
  scale: number;
  ox: number;
  oy: number;
}

export interface PhotoboothLayout {
  id: string;
  name: string;
  count: number;
}

export const PHOTOBOOTH_LAYOUTS: PhotoboothLayout[] = [
  { id: 'strip4', name: 'Dọc 4 tấm', count: 4 },
  { id: 'strip3', name: 'Dọc 3 tấm', count: 3 },
  { id: 'grid4', name: 'Lưới 4 tấm', count: 4 },
  { id: 'single', name: 'Vuông 1 tấm', count: 1 },
];

export interface PhotoboothFrame {
  id: string;
  name: string;
  bg: string | [string, string];
  ink: string;
  deco: string;
  decoColor?: string;
  sw: string;
}

export const PHOTOBOOTH_FRAMES: PhotoboothFrame[] = [
  { id: 'classic', name: 'Trắng cổ điển', bg: '#ffffff', ink: '#2b2135', deco: 'none', sw: '#ffffff' },
  { id: 'film', name: 'Đen Film', bg: '#141114', ink: '#f5efe6', deco: 'film', sw: '#141114' },
  { id: 'pink', name: 'Hồng Pastel', bg: ['#ffe3ee', '#ffc7dd'], ink: '#a4134f', deco: 'hearts', decoColor: 'rgba(255,93,143,.5)', sw: 'linear-gradient(160deg,#ffe3ee,#ffc7dd)' },
  { id: 'mint', name: 'Mint Chấm Bi', bg: ['#dcfff1', '#aef0d4'], ink: '#0b6b4f', deco: 'dots', decoColor: 'rgba(255,255,255,.75)', sw: 'linear-gradient(160deg,#dcfff1,#aef0d4)' },
  { id: 'retro', name: 'Vàng Retro', bg: '#ffd23f', ink: '#5c3a00', deco: 'checker', decoColor: '#2b2135', sw: '#ffd23f' },
  { id: 'violet', name: 'Tím Mơ', bg: ['#3b2566', '#7b4bc4'], ink: '#ffffff', deco: 'stars', decoColor: 'rgba(255,255,255,.85)', sw: 'linear-gradient(160deg,#3b2566,#7b4bc4)' },
  { id: 'sky', name: 'Xanh Trời', bg: ['#d8f1ff', '#9fd8ff'], ink: '#0b4f7c', deco: 'dots', decoColor: 'rgba(255,255,255,.8)', sw: 'linear-gradient(160deg,#d8f1ff,#9fd8ff)' },
  { id: 'sunset', name: 'Hoàng Hôn', bg: ['#ff9a5c', '#ff5d8f'], ink: '#ffffff', deco: 'stars', decoColor: 'rgba(255,255,255,.7)', sw: 'linear-gradient(160deg,#ff9a5c,#ff5d8f)' },
  { id: 'heart', name: 'Trái Tim', bg: ['#ff5d8f', '#d81b60'], ink: '#ffffff', deco: 'hearts', decoColor: 'rgba(255,255,255,.55)', sw: 'linear-gradient(160deg,#ff5d8f,#d81b60)' },
  { id: 'birthday', name: 'Sinh Nhật', bg: '#fff7e0', ink: '#8a4b00', deco: 'confetti', sw: '#fff7e0' },
  { id: 'noel', name: 'Noel', bg: ['#0d4d33', '#14664a'], ink: '#ffffff', deco: 'snow', decoColor: 'rgba(255,255,255,.9)', sw: 'linear-gradient(160deg,#0d4d33,#14664a)' },
  { id: 'tet', name: 'Tết Đỏ Vàng', bg: ['#b3122e', '#8f0d24'], ink: '#ffd94d', deco: 'lantern', decoColor: 'rgba(255,201,77,.9)', sw: 'linear-gradient(160deg,#b3122e,#8f0d24)' },
  { id: 'matcha', name: 'Matcha', bg: ['#eef7dc', '#cfe8a8'], ink: '#3d5a12', deco: 'flowers', decoColor: 'rgba(255,255,255,.85)', sw: 'linear-gradient(160deg,#eef7dc,#cfe8a8)' },
  { id: 'y2k', name: 'Y2K Bạc', bg: ['#e8eaf2', '#b9c0d8'], ink: '#333a55', deco: 'stars', decoColor: 'rgba(255,255,255,.95)', sw: 'linear-gradient(160deg,#e8eaf2,#b9c0d8)' },
  { id: 'kraft', name: 'Giấy Kraft', bg: '#d9b98c', ink: '#4d3312', deco: 'dots', decoColor: 'rgba(120,80,30,.28)', sw: '#d9b98c' },
];

export interface PhotoboothFilter {
  id: string;
  name: string;
  css: string;
  tint?: string;
  grain?: boolean;
  vignette?: boolean;
}

export const PHOTOBOOTH_FILTERS: PhotoboothFilter[] = [
  { id: 'none', name: 'Gốc', css: 'none' },
  { id: 'lofi', name: 'LOFI', css: 'contrast(1.12) saturate(1.25) sepia(.22) brightness(1.02)', tint: 'rgba(255,170,80,.10)', grain: true, vignette: true },
  { id: 'film', name: 'Film Retro', css: 'contrast(1.05) saturate(.88) sepia(.32) brightness(1.04)', tint: 'rgba(255,190,110,.12)', grain: true },
  { id: 'bw', name: 'Trắng Đen', css: 'grayscale(1) contrast(1.12)', vignette: true },
  { id: 'warm', name: 'Ấm Áp', css: 'sepia(.28) saturate(1.3) brightness(1.06) contrast(1.02)', tint: 'rgba(255,140,60,.10)' },
  { id: 'bright', name: 'Trong Trẻo', css: 'brightness(1.14) saturate(1.12) contrast(.96)' },
  { id: 'peach', name: 'Hồng Đào', css: 'brightness(1.08) saturate(1.18) hue-rotate(-8deg)', tint: 'rgba(255,130,170,.14)' },
  { id: 'cold', name: 'Xanh Lạnh', css: 'brightness(1.03) saturate(1.05) hue-rotate(12deg) contrast(1.04)', tint: 'rgba(90,150,255,.12)' },
  { id: 'vintage', name: 'Vintage Xanh', css: 'sepia(.2) saturate(.82) contrast(1.06) hue-rotate(8deg)', tint: 'rgba(60,140,110,.12)', grain: true },
  { id: 'pop', name: 'Tương Phản', css: 'contrast(1.28) saturate(1.38)' },
  { id: 'dream', name: 'Mơ Màng', css: 'brightness(1.16) contrast(.88) saturate(1.05)', tint: 'rgba(255,220,240,.16)' },
  { id: 'sepia', name: 'Sepia Xưa', css: 'sepia(.75) contrast(1.05) brightness(1.02)', vignette: true },
];

export const PHOTOBOOTH_CAPTIONS: string[] = [
  'hôm nay xinh quá trời',
  'bốn tấm, một kỷ niệm',
  'cười lên, máy chụp nè',
  'đi đâu cũng có nhau',
  'tuổi này là để lưu lại',
  'photobooth cùng hội bạn',
  'một ngày thật đáng nhớ',
  'xinh không cần filter',
];

export interface PhotoboothSlot {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PhotoboothGeometry {
  W: number;
  H: number;
  pad: number;
  slots: PhotoboothSlot[];
  footer: number;
}

export interface PhotoboothState {
  layout: string;
  frame: string;
  filter: string;
  caption: string;
  showDate: boolean;
  grain: boolean;
  vignette: boolean;
  photos: (PhotoboothPhoto | null)[];
  selected: number;
}

export function defaultPhotoboothState(): PhotoboothState {
  return {
    layout: 'strip4',
    frame: 'pink',
    filter: 'lofi',
    caption: 'hôm nay xinh quá trời',
    showDate: true,
    grain: false,
    vignette: false,
    photos: [null, null, null, null],
    selected: 0,
  };
}

function frameDef(frameId: string): PhotoboothFrame {
  for (const f of PHOTOBOOTH_FRAMES) if (f.id === frameId) return f;
  return PHOTOBOOTH_FRAMES[0];
}

function filterDef(filterId: string): PhotoboothFilter {
  for (const f of PHOTOBOOTH_FILTERS) if (f.id === filterId) return f;
  return PHOTOBOOTH_FILTERS[0];
}

/* ---------- Hình học bố cục (y hệt artifact) ---------- */
export function photoboothGeometry(layoutId: string): PhotoboothGeometry {
  const id = layoutId;
  let W: number;
  let H: number;
  let pad: number;
  let footer: number;
  const slots: PhotoboothSlot[] = [];
  if (id === 'strip4' || id === 'strip3') {
    const n = id === 'strip4' ? 4 : 3;
    W = 900; pad = 64; const gap = 34; footer = 238;
    const pw = W - pad * 2;
    const ph = Math.round(pw * 0.75);
    H = pad + n * ph + (n - 1) * gap + footer;
    for (let i = 0; i < n; i++) slots.push({ x: pad, y: pad + i * (ph + gap), w: pw, h: ph });
  } else if (id === 'grid4') {
    W = 1200; pad = 60; const gap = 32; footer = 238;
    const gw = (W - pad * 2 - gap) / 2;
    const gh = Math.round(gw * 0.92);
    H = pad + 2 * gh + gap + footer;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++)
      slots.push({ x: pad + c * (gw + gap), y: pad + r * (gh + gap), w: gw, h: gh });
  } else { /* single (và mọi id lạ đều rơi về đây, y hệt artifact) */
    W = 1200; pad = 56; footer = 250;
    const sw = W - pad * 2;
    const sh = sw;
    H = pad + sh + footer;
    slots.push({ x: pad, y: pad, w: sw, h: sh });
  }
  return { W, H, pad, slots, footer };
}

/* ---------- Vẽ (y hệt artifact) ---------- */
function rng(seed: number): () => number {
  return function () {
    seed |= 0;
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string | undefined): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 30, s / 30);
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.bezierCurveTo(-18, -6, -9, -20, 0, -9);
  ctx.bezierCurveTo(9, -20, 18, -6, 0, 10);
  ctx.fillStyle = color ?? '#000000';
  ctx.fill();
  ctx.restore();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string | undefined): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? s * 0.42 : s;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color ?? '#000000';
  ctx.fill();
  ctx.restore();
}

function flower(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string | undefined): void {
  ctx.save();
  ctx.fillStyle = color ?? '#000000';
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62, s * 0.52, 0, 7);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, s * 0.4, 0, 7);
  ctx.fillStyle = '#ffc94d';
  ctx.fill();
  ctx.restore();
}

function drawDeco(ctx: CanvasRenderingContext2D, g: PhotoboothGeometry, fr: PhotoboothFrame): void {
  const rand = rng(20261209);
  const W = g.W;
  const H = g.H;
  if (fr.deco === 'film') {
    ctx.fillStyle = 'rgba(245,239,230,.92)';
    const holeW = 26;
    const holeH = 38;
    const step = 76;
    for (let y = 34; y < H - 50; y += step) {
      roundRect(ctx, 14, y, holeW, holeH, 7); ctx.fill();
      roundRect(ctx, W - 14 - holeW, y, holeW, holeH, 7); ctx.fill();
    }
    return;
  }
  if (fr.deco === 'checker') {
    const cs = 34;
    ctx.fillStyle = fr.decoColor ?? '#000000';
    for (let x = 0; x < W; x += cs) {
      if (((x / cs) | 0) % 2 === 0) {
        ctx.fillRect(x, 0, cs, cs);
        ctx.fillRect(x, H - cs, cs, cs);
      } else {
        ctx.fillRect(x, cs, cs, cs);
        ctx.fillRect(x, H - 2 * cs, cs, cs);
      }
    }
    return;
  }
  if (fr.deco === 'none') return;
  const count = Math.round(W * H / 26000);
  for (let i = 0; i < count; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const s = 16 + rand() * 26;
    /* tránh vẽ đè lên vùng ảnh: chỉ vẽ ở viền/chân khung */
    let inPhoto = false;
    for (let j = 0; j < g.slots.length; j++) {
      const sl = g.slots[j];
      if (x > sl.x - 6 && x < sl.x + sl.w + 6 && y > sl.y - 6 && y < sl.y + sl.h + 6) { inPhoto = true; break; }
    }
    if (inPhoto) continue;
    if (fr.deco === 'hearts') heart(ctx, x, y, s, fr.decoColor);
    else if (fr.deco === 'stars') star(ctx, x, y, s * 0.62, fr.decoColor);
    else if (fr.deco === 'dots') {
      ctx.beginPath();
      ctx.arc(x, y, 4 + rand() * 8, 0, 7);
      ctx.fillStyle = fr.decoColor ?? '#000000';
      ctx.fill();
    }
    else if (fr.deco === 'flowers') flower(ctx, x, y, s * 0.8, fr.decoColor);
    else if (fr.deco === 'snow') {
      ctx.beginPath();
      ctx.arc(x, y, 3 + rand() * 7, 0, 7);
      ctx.fillStyle = fr.decoColor ?? '#000000';
      ctx.fill();
      star(ctx, x + 16, y + 12, 7, 'rgba(255,217,77,.85)');
    }
    else if (fr.deco === 'lantern') {
      ctx.strokeStyle = 'rgba(255,217,77,.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x, y - s * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y, s * 0.72, s * 0.55, 0, 0, 7);
      ctx.fillStyle = 'rgba(255,120,60,.9)';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, y, s * 0.4, s * 0.55, 0, 0, 7);
      ctx.strokeStyle = 'rgba(255,217,77,.9)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    else if (fr.deco === 'confetti') {
      const cols = ['#ff5d8f', '#ffc94d', '#4fe3b1', '#9b6bff', '#4db8ff'];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = cols[(rand() * cols.length) | 0];
      if (rand() < 0.5) ctx.fillRect(-s * 0.5, -3, s, 6);
      else {
        ctx.beginPath();
        ctx.arc(0, 0, 5 + rand() * 4, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

let noiseCanvas: HTMLCanvasElement | null = null;
function getNoise(): HTMLCanvasElement {
  if (noiseCanvas) return noiseCanvas;
  noiseCanvas = document.createElement('canvas');
  noiseCanvas.width = noiseCanvas.height = 180;
  const c = noiseCanvas.getContext('2d');
  if (!c) throw new Error('Photobooth: noise canvas 2d context unavailable');
  const img = c.createImageData(180, 180);
  const rand = rng(77);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (rand() * 255) | 0;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return noiseCanvas;
}

const PLACEHOLDER: [string, string][] = [
  ['#ffd9e4', '#ff9ec2'],
  ['#d9f6e8', '#7fe3bb'],
  ['#fff0c2', '#ffd166'],
  ['#e2d9ff', '#b79bff'],
];

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  slot: PhotoboothSlot,
  photo: PhotoboothPhoto | null | undefined,
  idx: number,
  fi: PhotoboothFilter,
  state: PhotoboothState,
): void {
  ctx.save();
  roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 18);
  ctx.clip();
  if (!photo) {
    const gr = ctx.createLinearGradient(slot.x, slot.y, slot.x + slot.w, slot.y + slot.h);
    const cols = PLACEHOLDER[idx % 4];
    gr.addColorStop(0, cols[0]);
    gr.addColorStop(1, cols[1]);
    ctx.fillStyle = gr;
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    /* icon máy ảnh */
    const cx = slot.x + slot.w / 2;
    const cy = slot.y + slot.h / 2 - 16;
    const s = Math.min(slot.w, slot.h) * 0.16;
    ctx.strokeStyle = 'rgba(90,40,110,.55)';
    ctx.lineWidth = Math.max(5, s * 0.14);
    ctx.lineJoin = 'round';
    roundRect(ctx, cx - s * 1.25, cy - s * 0.8, s * 2.5, s * 1.7, s * 0.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.52, 0, 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.45, cy - s * 0.8);
    ctx.lineTo(cx - s * 0.25, cy - s * 1.18);
    ctx.lineTo(cx + s * 0.25, cy - s * 1.18);
    ctx.lineTo(cx + s * 0.45, cy - s * 0.8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(90,40,110,.72)';
    ctx.font = '700 ' + Math.round(Math.min(slot.w, slot.h) * 0.072) + "px 'Be Vietnam Pro',sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Tấm ' + (idx + 1) + ' · chạm để thêm ảnh', cx, cy + s * 1.55);
    ctx.restore();
    return;
  }
  const img = photo.img;
  const base = Math.max(slot.w / img.naturalWidth, slot.h / img.naturalHeight) * photo.scale;
  const dw = img.naturalWidth * base;
  const dh = img.naturalHeight * base;
  const dx = slot.x + (slot.w - dw) / 2 + photo.ox * slot.w;
  const dy = slot.y + (slot.h - dh) / 2 + photo.oy * slot.h;
  try { ctx.filter = fi.css === 'none' ? 'none' : fi.css; } catch (e) { /* bỏ qua: trình duyệt không hỗ trợ ctx.filter */ }
  ctx.drawImage(img, dx, dy, dw, dh);
  try { ctx.filter = 'none'; } catch (e) { /* bỏ qua */ }
  if (fi.tint) {
    ctx.fillStyle = fi.tint;
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
  }
  if (state.vignette || fi.vignette) {
    const vg = ctx.createRadialGradient(
      slot.x + slot.w / 2, slot.y + slot.h / 2, Math.min(slot.w, slot.h) * 0.42,
      slot.x + slot.w / 2, slot.y + slot.h / 2, Math.max(slot.w, slot.h) * 0.78,
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(20,8,20,.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
  }
  if (state.grain || fi.grain) {
    ctx.globalAlpha = 0.13;
    ctx.globalCompositeOperation = 'overlay';
    const pat = ctx.createPattern(getNoise(), 'repeat');
    ctx.fillStyle = pat ?? '#000000';
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
  /* viền mỏng quanh ảnh */
  ctx.save();
  roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 18);
  ctx.strokeStyle = 'rgba(0,0,0,.14)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

export function renderPhotobooth(canvas: HTMLCanvasElement, state: PhotoboothState): PhotoboothGeometry {
  const g = photoboothGeometry(state.layout);
  const fr = frameDef(state.frame);
  const fi = filterDef(state.filter);
  canvas.width = g.W;
  canvas.height = g.H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Photobooth: canvas 2d context unavailable');
  if (Array.isArray(fr.bg)) {
    const gr = ctx.createLinearGradient(0, 0, g.W * 0.35, g.H);
    gr.addColorStop(0, fr.bg[0]);
    gr.addColorStop(1, fr.bg[1]);
    ctx.fillStyle = gr;
  } else {
    ctx.fillStyle = fr.bg;
  }
  ctx.fillRect(0, 0, g.W, g.H);
  drawDeco(ctx, g, fr);
  for (let i = 0; i < g.slots.length; i++) drawPhoto(ctx, g.slots[i], state.photos[i], i, fi, state);
  /* chân khung: caption + ngày */
  const footY = g.H - g.footer;
  ctx.fillStyle = fr.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cap = (state.caption || '').trim();
  if (cap) {
    let size = g.W > 1000 ? 70 : 66;
    ctx.font = '800 ' + size + "px 'Baloo 2',cursive";
    while (ctx.measureText(cap).width > g.W - g.pad * 2.1 && size > 26) {
      size -= 3;
      ctx.font = '800 ' + size + "px 'Baloo 2',cursive";
    }
    ctx.fillText(cap, g.W / 2, footY + g.footer * (state.showDate ? 0.40 : 0.5));
  }
  if (state.showDate) {
    const d = new Date();
    const pad2 = (n: number): string => (n < 10 ? '0' : '') + n;
    const ds = pad2(d.getDate()) + ' · ' + pad2(d.getMonth() + 1) + ' · ' + d.getFullYear();
    ctx.globalAlpha = 0.78;
    ctx.font = '600 ' + (g.W > 1000 ? 34 : 31) + "px 'Be Vietnam Pro',sans-serif";
    ctx.fillText(ds, g.W / 2, footY + g.footer * (cap ? 0.74 : 0.5));
    ctx.globalAlpha = 1;
  }
  return g;
}
