/* Làm mờ canvas: dùng ctx.filter nếu trình duyệt hỗ trợ, không thì tự blur bằng JS
   (Safari iOS cũ chưa hỗ trợ ctx.filter — nếu thiếu, da sẽ không được làm mịn) */

let filterSupport: boolean | null = null;

export function supportsCanvasFilter(): boolean {
  if (filterSupport !== null) return filterSupport;
  try {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const ctx = c.getContext('2d');
    if (!ctx) return (filterSupport = false);
    ctx.filter = 'blur(2px)';
    filterSupport = ctx.filter === 'blur(2px)';
  } catch {
    filterSupport = false;
  }
  return filterSupport;
}

export function blurCanvas(
  src: CanvasImageSource & { width?: number; height?: number },
  w: number,
  h: number,
  radius: number,
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  // Luôn blur ở độ phân giải nhỏ rồi phóng lại: nhanh hơn nhiều lần mà mắt thường
  // không phân biệt được (đằng nào cũng chỉ dùng làm lớp mờ tham chiếu).
  const r = Math.max(1, radius);
  const scale = Math.min(1, 4 / r);
  const sw = Math.max(2, Math.round(w * scale));
  const sh = Math.max(2, Math.round(h * scale));

  const small = document.createElement('canvas');
  small.width = sw;
  small.height = sh;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  if (!sctx) return out;

  if (supportsCanvasFilter()) {
    sctx.imageSmoothingQuality = 'high';
    sctx.filter = `blur(${(r * scale).toFixed(2)}px)`;
    sctx.drawImage(src, 0, 0, sw, sh);
    sctx.filter = 'none';
  } else {
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(src, 0, 0, sw, sh);
    const img = sctx.getImageData(0, 0, sw, sh);
    boxBlur(img.data, sw, sh, Math.max(1, Math.round(r * scale * 0.6)), 2);
    sctx.putImageData(img, 0, 0);
  }

  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, sw, sh, 0, 0, w, h);
  return out;
}

function boxBlur(data: Uint8ClampedArray, w: number, h: number, r: number, passes: number) {
  if (r < 1) return;
  const tmp = new Uint8ClampedArray(data.length);
  for (let p = 0; p < passes; p++) {
    blurH(data, tmp, w, h, r);
    blurV(tmp, data, w, h, r);
  }
}

function blurH(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, r: number) {
  const div = r * 2 + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let x = -r; x <= r; x++) {
      const i = (row + Math.min(w - 1, Math.max(0, x))) * 4;
      sr += src[i]; sg += src[i + 1]; sb += src[i + 2]; sa += src[i + 3];
    }
    for (let x = 0; x < w; x++) {
      const o = (row + x) * 4;
      dst[o] = sr / div;
      dst[o + 1] = sg / div;
      dst[o + 2] = sb / div;
      dst[o + 3] = sa / div;
      const ai = (row + Math.min(w - 1, x + r + 1)) * 4;
      const si = (row + Math.max(0, x - r)) * 4;
      sr += src[ai] - src[si];
      sg += src[ai + 1] - src[si + 1];
      sb += src[ai + 2] - src[si + 2];
      sa += src[ai + 3] - src[si + 3];
    }
  }
}

function blurV(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, r: number) {
  const div = r * 2 + 1;
  for (let x = 0; x < w; x++) {
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let y = -r; y <= r; y++) {
      const i = (Math.min(h - 1, Math.max(0, y)) * w + x) * 4;
      sr += src[i]; sg += src[i + 1]; sb += src[i + 2]; sa += src[i + 3];
    }
    for (let y = 0; y < h; y++) {
      const o = (y * w + x) * 4;
      dst[o] = sr / div;
      dst[o + 1] = sg / div;
      dst[o + 2] = sb / div;
      dst[o + 3] = sa / div;
      const ai = (Math.min(h - 1, y + r + 1) * w + x) * 4;
      const si = (Math.max(0, y - r) * w + x) * 4;
      sr += src[ai] - src[si];
      sg += src[ai + 1] - src[si + 1];
      sb += src[ai + 2] - src[si + 2];
      sa += src[ai + 3] - src[si + 3];
    }
  }
}
