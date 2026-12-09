/* Xoá vật thể — inpaint 2 giai đoạn thật (port từ ref engine/eraser.ts).
 * VÒNG 9. Bản port ĐỒNG BỘ, thuần ImageData/Float32Array (không DOM, không
 * canvas) để test được bằng Node. Ghi chú: bản nháp qua gpt-6.2-astra đã thử
 * 3 lần đều fail (timeout 120s ×2, 429 ×1) nên điều phối viên port trực tiếp
 * từ ref eraser.ts; đã kiểm chứng bằng harness Node (xem GROUP-REPORT.md).
 *
 * Stage 1 — onion-peel diffusion: lấp từng lớp từ biên vào trong bằng trung
 * bình các neighbour đã biết (+ grain xác định để vùng phẳng không bị nhựa).
 * Stage 2 — exemplar patch synthesis: mỗi patch masked được match với patch
 * thật trong vùng known (SSD 5×5/7×7, known nặng hơn filled) rồi copy tâm
 * của match tốt nhất — tái tạo vân (cỏ, vải, da) thay vì làm mờ.
 * VÒNG 45 (F2) — Stage 1.6: lấp theo chu kỳ pattern 2 chiều
 * (periodicPatternFill), chạy sau stage 1.5 khi vành KHÔNG có hướng vân rõ:
 * đo chu kỳ lặp (px, py) của pattern từ vành rộng quanh vùng xoá bằng
 * autocorrelation 1D tách trục + tinh chỉnh 2D, rồi lấp mỗi pixel masked
 * bằng mẫu known gần nhất CÙNG PHA (x + k·px, y + l·py). Nền caro/chấm
 * đều: lệch vs nền sạch 11,8/4,1 → ~2/kênh. Nền trơn/phức tạp/sọc thì
 * các cổng loại ra → giữ nguyên hành vi cũ. Xem periodicPatternFill.
 * VÒNG 46 (F1) — Stage 1.7: lấp theo trường phổ (spectralFieldFill), chạy
 * sau stage 1.6 khi vành KHÔNG có hướng vân rõ và KHÔNG có chu kỳ lặp:
 * nền phức tạp không đều (sóng sin tổng hợp, M1 12,1) có các sóng phẳng
 * chủ đạo toàn cục — fit K sóng sin 2D (tần số từ đỉnh FFT cửa sổ 256×256
 * quanh lỗ, refit least-squares trên pixel known) rồi ngoại suy vào lỗ.
 * Đo thật (work/v46/f1/probe7-8): phức tạp 12,1 → ~8,5–9,5/kênh; cổng
 * validation (giữ vành 12px làm tập kiểm, chỉ bật khi MAE spectral <
 * 0,99× MAE plane-fit — V49 nới từ 0,9 vì nền c5 có chirp: spectral chỉ
 * thắng plane 2–8% trên vành nhưng tốt hơn hẳn trong lỗ khi cộng chirplet
 * 1.8; nhiễu vẫn bị loại vì ratio = 1,00) loại gradient/da/nhiễu.
 * Xem spectralFieldFill.
 * Cap theo PLAN: diffusion 512px, patch 384px; composite feather về full size.
 * Stage 2 chỉ chạy khi vùng masked ở patch scale ≤ 25000 px, nếu không thì
 * chỉ dùng diffusion (tránh chặn UI quá lâu với nét tô lớn).
 */

export interface InpaintStroke {
  x: number; // 0..1
  y: number; // 0..1
  r: number; // bán kính theo cạnh nhỏ của ảnh
}

export const MAX_DIFFUSION_EDGE = 512;
export const MAX_PATCH_EDGE = 384;
/** Ngưỡng pixel masked ở patch scale — quá ngưỡng thì bỏ stage 2. */
export const MAX_PATCH_MASKED = 25000;

/** Grain giả-ngẫu nhiên xác định trong [-3, +3] (y hệt ref).
 *  VÒNG 42 (F5) — SỬA BUG: bản cũ `(h % 7) - 3` với h âm (Math.imul trả
 *  int32 có dấu) cho số dư âm → grain thực tế [-9, +3], mean -3.0 (đo
 *  120000 điểm: mean -2.996, min -9, max +3). Mỗi lớp onion-peel cộng
 *  ~-3 nên vùng lấp lớn tối dần vào tâm (ảnh trắng + 1 nét tròn → tâm
 *  chỉ còn 129/255, đo ở verify-v42-f5). Bản sửa lấy số dư không âm nên
 *  grain đúng [-3, +3], mean ~0 — đúng ý đồ comment gốc. Cả 2 bản
 *  sync/async dùng chung hàm này nên vẫn cho pixel giống hệt nhau. */
function grain(x: number, y: number): number {
  let h = (x * 73856093) ^ (y * 19349663);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  h ^= h >>> 15;
  return (((h % 7) + 7) % 7) - 3;
}

/** Mask nhị phân từ strokes ở kích thước w×h (1 = cần lấp). */
function buildStrokeMask(w: number, h: number, strokes: InpaintStroke[]): Uint8Array {
  const mask = new Uint8Array(w * h);
  const minSide = Math.min(w, h);
  for (const s of strokes) {
    const cx = s.x * w;
    const cy = s.y * h;
    const r = Math.max(1.5, s.r * minSide);
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(h - 1, Math.ceil(cy + r));
    const r2 = r * r;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) mask[y * w + x] = 1;
      }
    }
  }
  return mask;
}

/** Dilate mask nhị phân (8-neighbour), lặp `iterations` lần. */
function dilate(mask: Uint8Array, w: number, h: number, iterations: number): void {
  for (let it = 0; it < iterations; it++) {
    const copy = mask.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (copy[i] === 1) continue;
        let hit = false;
        for (let dy = -1; dy <= 1 && !hit; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            if (copy[ny * w + nx] === 1) {
              hit = true;
              break;
            }
          }
        }
        if (hit) mask[i] = 1;
      }
    }
  }
}

/** Downscale ImageData về (tw×th) bằng bilinear thuần JS → RGB float. */
function downscaleRgb(img: ImageData, tw: number, th: number): Float32Array {
  const sw = img.width;
  const sh = img.height;
  const src = img.data;
  const out = new Float32Array(tw * th * 3);
  const sx = sw / tw;
  const sy = sh / th;
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      const gx = (x + 0.5) * sx - 0.5;
      const gy = (y + 0.5) * sy - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(gx)));
      const y0 = Math.max(0, Math.min(sh - 1, Math.floor(gy)));
      const x1 = Math.min(sw - 1, x0 + 1);
      const y1 = Math.min(sh - 1, y0 + 1);
      const fx = Math.max(0, Math.min(1, gx - x0));
      const fy = Math.max(0, Math.min(1, gy - y0));
      const o = (y * tw + x) * 3;
      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;
      for (let c = 0; c < 3; c++) {
        const top = src[i00 + c]! * (1 - fx) + src[i10 + c]! * fx;
        const bot = src[i01 + c]! * (1 - fx) + src[i11 + c]! * fx;
        out[o + c] = top * (1 - fy) + bot * fy;
      }
    }
  }
  return out;
}

/** Upscale RGB float (sw×sh) về kích thước img bằng bilinear, ghi vào img.data. */
function upscaleRgbToImageData(rgb: Float32Array, sw: number, sh: number, img: ImageData): void {
  const tw = img.width;
  const th = img.height;
  const dst = img.data;
  const sx = sw / tw;
  const sy = sh / th;
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      const gx = (x + 0.5) * sx - 0.5;
      const gy = (y + 0.5) * sy - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(gx)));
      const y0 = Math.max(0, Math.min(sh - 1, Math.floor(gy)));
      const x1 = Math.min(sw - 1, x0 + 1);
      const y1 = Math.min(sh - 1, y0 + 1);
      const fx = Math.max(0, Math.min(1, gx - x0));
      const fy = Math.max(0, Math.min(1, gy - y0));
      const o = (y * tw + x) * 4;
      const i00 = (y0 * sw + x0) * 3;
      const i10 = (y0 * sw + x1) * 3;
      const i01 = (y1 * sw + x0) * 3;
      const i11 = (y1 * sw + x1) * 3;
      for (let c = 0; c < 3; c++) {
        const top = rgb[i00 + c]! * (1 - fx) + rgb[i10 + c]! * fx;
        const bot = rgb[i01 + c]! * (1 - fx) + rgb[i11 + c]! * fx;
        dst[o + c] = Math.max(0, Math.min(255, Math.round(top * (1 - fy) + bot * fy)));
      }
      dst[o + 3] = 255;
    }
  }
}

/** Box blur tách ngang/dọc cho mask float 0..1. */
function blurMaskFloat(mask: Float32Array, w: number, h: number, r: number): Float32Array {
  if (r < 1) return mask;
  const tmp = new Float32Array(mask.length);
  const out = new Float32Array(mask.length);
  const denom = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += mask[y * w + Math.min(w - 1, Math.max(0, x))]!;
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / denom;
      sum += mask[y * w + Math.min(w - 1, x + r + 1)]! - mask[y * w + Math.max(0, x - r)]!;
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]!;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / denom;
      sum += tmp[Math.min(h - 1, y + r + 1) * w + x]! - tmp[Math.max(0, y - r) * w + x]!;
    }
  }
  return out;
}

/** Stage 1: onion-peel diffusion — lấp từng lớp từ biên vào trong (in-place rgb/known). */
function diffusionFill(
  rgb: Float32Array,
  known: Uint8Array,
  masked: Uint8Array,
  w: number,
  h: number,
): void {
  const hasKnownNeighbour = (x: number, y: number): boolean => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (known[ny * w + nx] === 1) return true;
      }
    }
    return false;
  };
  let frontier: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (masked[i] === 1 && hasKnownNeighbour(x, y)) frontier.push(i);
    }
  }
  const queued = new Uint8Array(w * h);
  for (const i of frontier) queued[i] = 1;
  let guard = 0;
  while (frontier.length > 0 && guard++ < w + h + 4) {
    const next: number[] = [];
    for (const i of frontier) {
      queued[i] = 0;
      const x = i % w;
      const y = Math.floor(i / w);
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (known[j] === 1) {
            sr += rgb[j * 3]!;
            sg += rgb[j * 3 + 1]!;
            sb += rgb[j * 3 + 2]!;
            cnt++;
          }
        }
      }
      if (cnt === 0) {
        next.push(i);
        continue;
      }
      const g = grain(x, y);
      rgb[i * 3] = sr / cnt + g;
      rgb[i * 3 + 1] = sg / cnt + g;
      rgb[i * 3 + 2] = sb / cnt + g;
      known[i] = 1;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (masked[j] === 1 && known[j] === 0 && queued[j] === 0) {
            next.push(j);
            queued[j] = 1;
          }
        }
      }
    }
    frontier = next;
  }
}

/** VÒNG 44 (F6) — Stage 1.5: lấp theo hướng vân/sọc.
 *
 * Vấn đề V43: diffusion trung bình neighbour + patch synthesis đều không nối
 * được sọc/vân qua vùng lấp (nền sọc: lệch vs nền sạch 12,1/kênh, tương quan
 * hàng giữa ≈ 0,03 — sọc gần như đứt hẳn). Nguyên nhân: diffusion làm mờ
 * theo mọi hướng nên tâm vùng lấp thành màu trung bình; patch match dùng
 * context đã mờ (trọng số filled 0,25) nên không bắt được pha sọc.
 *
 * Cách làm: đo hướng vân từ VÀNH quanh vùng xoá bằng structure tensor
 * (gradient xám trên các pixel known trong vành rộng 8px):
 *   T = Σ [[gx², gx·gy], [gx·gy, gy²]], λ1 ≥ λ2 là 2 trị riêng,
 *   coherence = (λ1 − λ2)/(λ1 + λ2).
 * Hướng gradient θg = ½·atan2(2·Txy, Txx − Tyy); hướng vân θs = θg + 90°.
 * Chỉ áp dụng khi (a) gradient đủ mạnh (√λ1 trung bình ≥ 4 — loại nền trơn
 * chỉ có nhiễu ±2) và (b) coherence ≥ 0,5 (loại nền không hướng: chấm, caro,
 * phức tạp). Khi đó mỗi pixel masked được lấp bằng trung bình có trọng số
 * nghịch đảo khoảng cách của 2 mẫu known gần nhất dọc ±hướng vân (đi từng
 * bước 1px tới khi gặp pixel known); chỉ tìm được 1 phía thì lấy phía đó;
 * không tìm được phía nào (vùng xoá chạm cả 2 mép ảnh dọc hướng vân) thì
 * giữ nguyên giá trị diffusion. Cộng grain(x,y) như diffusion để khớp nhiễu.
 *
 * Thuần xác định, không DOM — sync/async dùng chung nên pixel giống hệt nhau.
 * Chi phí O(masked × bước đi), đo thật ~10–60ms cho 1 vật 320px (xem
 * verify-v44-f6).
 */
export const STRIPE_RING_WIDTH = 8;
export const STRIPE_MIN_GRADIENT_RMS = 2.5;
export const STRIPE_MIN_COHERENCE = 0.9;
export const STRIPE_MIN_ANISOTROPY = 6;

export interface StripeOrientation {
  /** true = vành có hướng vân đủ rõ để lấp theo hướng. */
  directional: boolean;
  /** Hướng vân (radian, 0 = ngang, π/2 = dọc). */
  angle: number;
  /** (λ1 − λ2)/(λ1 + λ2), 0..1 (tensor Sobel có trọng số |grad|²). */
  coherence: number;
  /** √λ1 trung bình (Sobel, không trọng số) — độ mạnh gradient vành. */
  gradientRms: number;
  /** Tỉ lệ bất đẳng hướng = |Δ xám| ngang hướng vân / |Δ xám| dọc hướng vân
   * (offset 4px và 8px, lấy max ngang). Sọc đều: 6,5–14; nền phức tạp: 2,0;
   * chấm/caro: ~1. Đo thật V44 (xem debug-orient4/period). */
  anisotropy: number;
}

/** Đo hướng vân từ vành quanh mask (không sửa rgb/known/masked).
 *
 * Pipeline đo (đã thử nghiệm V44, xem work/v44/f6/debug-orient*.ts):
 * 1. Gray → blur hộp 5×5 (khử nhiễu cao tần — nhiễu tổng hợp của harness
 *    có cấu trúc chéo làm lệch góc tới 9,5° nếu dùng central difference
 *    thô; sau blur 5×5 + Sobel + chỉ lấy 25% gradient mạnh nhất thì góc
 *    sai ≤ 0,03° ở mọi hướng 0/30/45/60/90° — đo thật, xem debug-angle.ts).
 * 2. Gradient Sobel trên ảnh đã blur, chỉ tính ở pixel có đủ 8 neighbour
 *    known (không lấy gradient qua vùng xoá); tensor có trọng số |grad|²
 *    trên 25% mẫu mạnh nhất (pixel biên sọc át nhiễu) cho góc + coherence.
 * 3. Tỉ lệ bất đẳng hướng: |Δ gray| ngang hướng vân / dọc hướng vân.
 * Chỉ directional=true khi cả 3 cổng đều qua: gradientRms ≥ 2,5 (loại nền
 * trơn: 0,19), coherence ≥ 0,9 (loại nền phức tạp: 0,83; chấm: 0,07; caro:
 * 0,00), anisotropy ≥ 6 (V49: siết từ 3 — nền phức tạp gần mép ảnh cho
 * dương tính giả 3,3–3,7 ở c2/offB, c5/offB, c5/small, đo thật
 * work/v49/f1/diag49b; sọc thật 13,7–14,1 nên vẫn qua với biên lớn;
 * phức tạp còn lại ≤ 3,0; chấm/caro ~1; sọc chu kỳ 8–32px: 6,5–14).
 * Ba cổng đều cần — riêng coherence không đủ vì blur làm nền phức tạp
 * cũng coherent 0,83.
 */
export function measureStripeOrientation(
  rgb: Float32Array,
  known: Uint8Array,
  masked: Uint8Array,
  w: number,
  h: number,
): StripeOrientation {
  const ring = masked.slice();
  dilate(ring, w, h, STRIPE_RING_WIDTH);
  const gray = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      gray[y * w + x] = (rgb[i]! + rgb[i + 1]! + rgb[i + 2]!) / 3;
    }
  }
  const blurred = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      let n = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          s += gray[ny * w + nx]!;
          n++;
        }
      }
      blurred[y * w + x] = s / n;
    }
  }
  const g = (x: number, y: number): number => blurred[y * w + x]!;
  const samples: { gx: number; gy: number }[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (ring[i] !== 1 || masked[i] === 1 || known[i] !== 1) continue;
      // Đủ 8 neighbour known (Sobel đọc cửa sổ 3×3 — không lấy qua vùng xoá).
      let allKnown = true;
      for (let dy = -1; dy <= 1 && allKnown; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (known[(y + dy) * w + (x + dx)] !== 1) {
            allKnown = false;
            break;
          }
        }
      }
      if (!allKnown) continue;
      const gx =
        (g(x + 1, y - 1) + 2 * g(x + 1, y) + g(x + 1, y + 1) -
          g(x - 1, y - 1) - 2 * g(x - 1, y) - g(x - 1, y + 1)) / 8;
      const gy =
        (g(x - 1, y + 1) + 2 * g(x, y + 1) + g(x + 1, y + 1) -
          g(x - 1, y - 1) - 2 * g(x, y - 1) - g(x + 1, y - 1)) / 8;
      samples.push({ gx, gy });
    }
  }
  if (samples.length < 20) return { directional: false, angle: 0, coherence: 0, gradientRms: 0, anisotropy: 0 };
  // Chỉ lấy 25% gradient mạnh nhất — pixel biên sọc quyết định hướng,
  // pixel nhiễu yếu không kéo lệch góc (D30: sai 0,72° → 0,03°).
  samples.sort((a, b) => b.gx * b.gx + b.gy * b.gy - (a.gx * a.gx + a.gy * a.gy));
  const use = samples.slice(0, Math.max(20, Math.floor(samples.length / 4)));
  let txx = 0;
  let tyy = 0;
  let txy = 0;
  let wsum = 0;
  let uxx = 0;
  let uyy = 0;
  for (const s of use) {
    const wgt = s.gx * s.gx + s.gy * s.gy;
    txx += wgt * s.gx * s.gx;
    tyy += wgt * s.gy * s.gy;
    txy += wgt * s.gx * s.gy;
    wsum += wgt;
    uxx += s.gx * s.gx;
    uyy += s.gy * s.gy;
  }
  if (wsum <= 0) return { directional: false, angle: 0, coherence: 0, gradientRms: 0, anisotropy: 0 };
  txx /= wsum;
  tyy /= wsum;
  txy /= wsum;
  const trace = txx + tyy;
  const disc = Math.sqrt(Math.max(0, (txx - tyy) * (txx - tyy) + 4 * txy * txy));
  const l1 = (trace + disc) / 2;
  const l2 = Math.max(0, (trace - disc) / 2);
  const coherence = trace > 0 ? (l1 - l2) / (l1 + l2) : 0;
  const gradientRms = Math.sqrt((uxx + uyy) / use.length);
  const thetaG = 0.5 * Math.atan2(2 * txy, txx - tyy);
  const angle = thetaG + Math.PI / 2;
  // Tỉ lệ bất đẳng hướng trên gray GỐC (không blur): dọc hướng vân giá trị
  // gần như không đổi, ngang hướng vân đổi mạnh nếu là sọc đều.
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const nx = -dy;
  const ny = dx;
  let along = 0;
  let across = 0;
  let m = 0;
  for (let y = 8; y < h - 8; y++) {
    for (let x = 8; x < w - 8; x++) {
      const i = y * w + x;
      if (ring[i] !== 1 || masked[i] === 1 || known[i] !== 1) continue;
      const ax = Math.round(x + dx * 8);
      const ay = Math.round(y + dy * 8);
      const b4x = Math.round(x + nx * 4);
      const b4y = Math.round(y + ny * 4);
      const b8x = Math.round(x + nx * 8);
      const b8y = Math.round(y + ny * 8);
      if (known[ay * w + ax] !== 1 || known[b4y * w + b4x] !== 1 || known[b8y * w + b8x] !== 1) continue;
      along += Math.abs(gray[ay * w + ax]! - gray[i]!);
      across += Math.max(
        Math.abs(gray[b4y * w + b4x]! - gray[i]!),
        Math.abs(gray[b8y * w + b8x]! - gray[i]!),
      );
      m++;
    }
  }
  const anisotropy = m > 0 ? across / Math.max(0.01, along) : 0;
  const directional =
    gradientRms >= STRIPE_MIN_GRADIENT_RMS &&
    coherence >= STRIPE_MIN_COHERENCE &&
    anisotropy >= STRIPE_MIN_ANISOTROPY;
  return { directional, angle, coherence, gradientRms, anisotropy };
}

/** Stage 1.5: lấp các pixel masked theo hướng vân đã đo (in-place rgb).
 * Không làm gì khi measureStripeOrientation báo directional = false. */
export function directionalStructureFill(
  rgb: Float32Array,
  masked: Uint8Array,
  w: number,
  h: number,
): StripeOrientation {
  // LƯU Ý: sau diffusionFill, mảng known đã = 1 ở cả pixel đã lấp (diffusion
  // đánh dấu "đã biết" khi lấp xong) nên KHÔNG dùng được làm nguồn mẫu thật.
  // Nguồn mẫu thật = pixel chưa bao giờ bị mask: suy ra từ masked.
  const origKnown = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) origKnown[i] = masked[i] === 1 ? 0 : 1;
  const o = measureStripeOrientation(rgb, origKnown, masked, w, h);
  if (!o.directional) return o;
  const dx = Math.cos(o.angle);
  const dy = Math.sin(o.angle);
  const maxWalk = Math.ceil(Math.hypot(w, h));
  // Lấy mẫu known gần nhất dọc 1 tia (trả [r,g,b, khoảng cách] hoặc null).
  const sampleRay = (x: number, y: number, sx: number, sy: number): [number, number, number, number] | null => {
    for (let d = 1; d <= maxWalk; d++) {
      const px = Math.round(x + sx * d);
      const py = Math.round(y + sy * d);
      if (px < 0 || py < 0 || px >= w || py >= h) return null;
      const j = py * w + px;
      if (origKnown[j] === 1) {
        const i = j * 3;
        return [rgb[i]!, rgb[i + 1]!, rgb[i + 2]!, d];
      }
    }
    return null;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (masked[i] !== 1) continue;
      const plus = sampleRay(x, y, dx, dy);
      const minus = sampleRay(x, y, -dx, -dy);
      if (!plus && !minus) continue; // giữ giá trị diffusion
      const g = grain(x, y);
      if (plus && minus) {
        const wp = 1 / (plus[3] + 1);
        const wm = 1 / (minus[3] + 1);
        const s = wp + wm;
        rgb[i * 3] = (plus[0] * wp + minus[0] * wm) / s + g;
        rgb[i * 3 + 1] = (plus[1] * wp + minus[1] * wm) / s + g;
        rgb[i * 3 + 2] = (plus[2] * wp + minus[2] * wm) / s + g;
      } else {
        const v = (plus ?? minus)!;
        rgb[i * 3] = v[0] + g;
        rgb[i * 3 + 1] = v[1] + g;
        rgb[i * 3 + 2] = v[2] + g;
      }
    }
  }
  return o;
}

/** VÒNG 45 (F2) — Stage 1.6: lấp theo chu kỳ pattern 2 chiều.
 *
 * Vấn đề V44: nền caro (lệch 11,76/kênh) và chấm đều (4,14/kênh) không cải
 * thiện — diffusion làm mờ, patch synthesis không bắt được pha pattern.
 * Cách làm: pattern lặp 2 chiều (caro, chấm lưới đều) có chu kỳ (px, py):
 * đo từ VÀNH RỘNG (40px) quanh vùng xoá bằng autocorrelation 1D tách trục:
 *   errX(lag) = mean |gray(x,y) − gray(x+lag,y)| trên các cặp known trong
 *   vành; tương tự errY. Chu kỳ ứng viên = lag NHỎ NHẤT có err < 0,35σ
 *   (σ = độ lệch chuẩn gray vành). Vì ô vuông rộng nên lag ±1 cũng gần
 *   đúng (chỉ sai ở biên ô) nên TINH CHỈNH 2D: thử mọi tổ hợp (px, py) với
 *   px, py là các lag trong [cand−1, cand+6] có err 1D < 0,5σ, chọn tổ hợp
 *   có err2D = mean |gray − gray(x+px,y+py)| nhỏ nhất — chu kỳ thật cho
 *   err2D ≈ nhiễu, lệch 1px cho err2D cao hơn rõ (caro 12px: (24,24) ≈ 0
 *   vs (25,25) ≈ 3,7 — đo thật, xem work/v45/f2/baseline-probe.ts).
 *
 * Cổng (cả 4 phải qua, đo thật trên ảnh tổng hợp 320×320 — xem probe):
 *   (a) σ ≥ 4 — loại nền trơn (σ ≈ 1,4, mọi lag đều "khớp" nhiễu).
 *   (b) cả 2 trục đều có lag < 0,35σ — loại nền phức tạp (chỉ lag 2 lọt
 *       0,32σ ở 1 trục) và sọc (trục dọc sọc khớp mọi lag).
 *   (c) biến thiên trong 1 chu kỳ: max err trên lag 2..px ≥ 0,8σ (cùng
 *       cho py) — pattern thật sự đổi giá trị trong 1 chu kỳ; sọc bị
 *       loại ở đây (trục dọc sọc: max err = 0,14σ), nền trơn/phức tạp
 *       mịn cũng vậy.
 *   (d) sau tinh chỉnh: err2D(px,py) < 0,35σ và err 1D tại (px,py) < 0,5σ.
 * Lấp: mỗi pixel masked = mẫu known gần nhất CÙNG PHA, tức vị trí
 * (x + k·px, y + l·py), k,l nguyên, tìm theo vỏ khoảng cách tăng dần;
 * không tìm được thì giữ giá trị diffusion. Cộng grain(x,y) như diffusion.
 * Khi lấp theo chu kỳ đã bật thì BỎ patch synthesis (như sọc V44) vì
 * patch khớp theo context đã mờ sẽ ghi đè phần lấp đúng pha.
 *
 * Thuần xác định, không DOM — sync/async dùng chung nên pixel giống hệt.
 * Chi phí: scan 47 lag × 2 trục trên ~17k pixel vành + lấp theo vỏ —
 * đo thật ~10–40ms cho 1 vật 320px (xem verify-v45-f2).
 */
export const PATTERN_BAND_WIDTH = 40;
export const PATTERN_MAX_LAG = 48;
export const PATTERN_MIN_PERIOD = 4;
export const PATTERN_MAX_PERIOD = 50;
export const PATTERN_MIN_SIGMA = 4;
export const PATTERN_MAX_PERIOD_ERR = 0.35;
export const PATTERN_MAX_REFINE_ERR_1D = 0.5;
export const PATTERN_MIN_VARIATION = 0.8;

export interface PeriodicPattern {
  /** true = vành có pattern lặp 2 chiều đủ rõ để lấp theo chu kỳ. */
  periodic: boolean;
  /** Chu kỳ pattern theo x / y (px, tính sau tinh chỉnh 2D). */
  px: number;
  py: number;
  /** Độ lệch chuẩn gray của vành (độ tương phản pattern). */
  sigma: number;
  /** err 1D / σ tại chu kỳ đã chọn (x / y). */
  errX: number;
  errY: number;
  /** err 2D / σ tại (px, py) — sai số khớp pha chéo. */
  err2d: number;
}

/** Đo chu kỳ pattern lặp 2 chiều từ vành quanh mask (không sửa rgb/known/masked). */
export function measurePeriodicPattern(
  rgb: Float32Array,
  known: Uint8Array,
  masked: Uint8Array,
  w: number,
  h: number,
): PeriodicPattern {
  const none = (sigma: number): PeriodicPattern => ({ periodic: false, px: 0, py: 0, sigma, errX: 0, errY: 0, err2d: 0 });
  const band = masked.slice();
  dilate(band, w, h, PATTERN_BAND_WIDTH);
  const gray = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      gray[y * w + x] = (rgb[i]! + rgb[i + 1]! + rgb[i + 2]!) / 3;
    }
  }
  // Danh sách pixel vành known (để scan lag không duyệt cả ảnh mỗi lần).
  const bandPx: number[] = [];
  let sum = 0;
  for (let i = 0; i < w * h; i++) {
    if (band[i] === 1 && masked[i] === 0 && known[i] === 1) {
      bandPx.push(i);
      sum += gray[i]!;
    }
  }
  if (bandPx.length < 100) return none(0);
  const mean = sum / bandPx.length;
  let vsum = 0;
  for (const i of bandPx) vsum += (gray[i]! - mean) ** 2;
  const sigma = Math.sqrt(vsum / bandPx.length);
  if (sigma < PATTERN_MIN_SIGMA) return none(sigma);
  // (a) Scan 1D tách trục: err(lag) = mean |gray − gray dịch lag|.
  const errX: number[] = [];
  const errY: number[] = [];
  for (let lag = 2; lag <= PATTERN_MAX_LAG; lag++) {
    let sx = 0;
    let nx = 0;
    let sy = 0;
    let ny = 0;
    for (const i of bandPx) {
      const x = i % w;
      const y = Math.floor(i / w);
      if (x + lag < w) {
        const j = i + lag;
        if (band[j] === 1 && masked[j] === 0 && known[j] === 1) {
          sx += Math.abs(gray[i]! - gray[j]!);
          nx++;
        }
      }
      if (y + lag < h) {
        const j = i + lag * w;
        if (band[j] === 1 && masked[j] === 0 && known[j] === 1) {
          sy += Math.abs(gray[i]! - gray[j]!);
          ny++;
        }
      }
    }
    errX.push(nx > 0 ? sx / nx : Infinity);
    errY.push(ny > 0 ? sy / ny : Infinity);
  }
  const firstBelow = (arr: number[]): number => {
    for (let k = 0; k < arr.length; k++) {
      if (arr[k]! / sigma < PATTERN_MAX_PERIOD_ERR) return k + 2;
    }
    return 0;
  };
  const candX = firstBelow(errX);
  const candY = firstBelow(errY);
  if (candX === 0 || candY === 0) return none(sigma);
  // (c) Biến thiên trong 1 chu kỳ — pattern thật sự đổi giá trị.
  const maxInCycle = (arr: number[], upto: number): number => {
    let m = 0;
    for (let k = 0; k < upto - 1 && k < arr.length; k++) m = Math.max(m, arr[k]!);
    return m;
  };
  if (
    maxInCycle(errX, candX) / sigma < PATTERN_MIN_VARIATION ||
    maxInCycle(errY, candY) / sigma < PATTERN_MIN_VARIATION
  ) {
    return none(sigma);
  }
  // (d) Tinh chỉnh 2D: ứng viên = mọi lag trong [cand−1, cand+6] có err 1D
  // < 0,5σ (lag đầu tiên dưới ngưỡng có thể lệch tới 2 so với chu kỳ thật:
  // vd. chấm sp=32: lag 30 đã < 0,35σ trong khi chu kỳ thật là 32 — cửa
  // sổ ±1 quanh 30 không với tới 32). Thử mọi tổ hợp (px, py) ứng viên,
  // chọn tổ hợp có err2D nhỏ nhất — chu kỳ thật cho err2D ≈ nhiễu.
  const cands = (arr: number[], cand: number): number[] => {
    const out: number[] = [];
    for (let lag = Math.max(PATTERN_MIN_PERIOD, cand - 1); lag <= Math.min(PATTERN_MAX_PERIOD, cand + 6); lag++) {
      if (arr[lag - 2]! / sigma < PATTERN_MAX_REFINE_ERR_1D) out.push(lag);
    }
    if (out.length === 0) out.push(cand);
    return out;
  };
  const candXs = cands(errX, candX);
  const candYs = cands(errY, candY);
  const err2d = (dx: number, dy: number): number => {
    let s = 0;
    let n = 0;
    for (const i of bandPx) {
      const x = i % w;
      const y = Math.floor(i / w);
      if (x + dx >= w || y + dy >= h) continue;
      const j = i + dy * w + dx;
      if (band[j] !== 1 || masked[j] === 1 || known[j] !== 1) continue;
      s += Math.abs(gray[i]! - gray[j]!);
      n++;
    }
    return n > 0 ? s / n : Infinity;
  };
  let bestPx = candX;
  let bestPy = candY;
  let bestErr = Infinity;
  for (const py of candYs) {
    for (const px of candXs) {
      const e = err2d(px, py);
      if (e < bestErr) {
        bestErr = e;
        bestPx = px;
        bestPy = py;
      }
    }
  }
  const eX = errX[bestPx - 2]!;
  const eY = errY[bestPy - 2]!;
  if (
    bestErr / sigma >= PATTERN_MAX_PERIOD_ERR ||
    eX / sigma >= PATTERN_MAX_REFINE_ERR_1D ||
    eY / sigma >= PATTERN_MAX_REFINE_ERR_1D
  ) {
    return none(sigma);
  }
  return {
    periodic: true,
    px: bestPx,
    py: bestPy,
    sigma,
    errX: eX / sigma,
    errY: eY / sigma,
    err2d: bestErr / sigma,
  };
}

/** Stage 1.6: lấp các pixel masked theo chu kỳ pattern đã đo (in-place rgb).
 * Không làm gì khi measurePeriodicPattern báo periodic = false. */
export function periodicPatternFill(
  rgb: Float32Array,
  masked: Uint8Array,
  w: number,
  h: number,
): PeriodicPattern {
  // Nguồn mẫu thật = pixel chưa bao giờ bị mask (như directionalStructureFill:
  // sau diffusionFill, known = 1 ở cả pixel đã lấp nên không dùng được).
  const origKnown = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) origKnown[i] = masked[i] === 1 ? 0 : 1;
  const p = measurePeriodicPattern(rgb, origKnown, masked, w, h);
  if (!p.periodic) return p;
  const { px, py } = p;
  const maxShell = Math.ceil(Math.max(w, h) / Math.min(px, py)) + 1;
  // Mẫu known gần nhất cùng pha: (x + k·px, y + l·py), tìm theo vỏ tăng dần.
  const samplePhase = (x: number, y: number): [number, number, number] | null => {
    for (let shell = 0; shell <= maxShell; shell++) {
      let best: [number, number, number] | null = null;
      let bestD2 = Infinity;
      for (let k = -shell; k <= shell; k++) {
        for (let l = -shell; l <= shell; l++) {
          if (Math.max(Math.abs(k), Math.abs(l)) !== shell) continue;
          const sx = x + k * px;
          const sy = y + l * py;
          if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
          const j = sy * w + sx;
          if (origKnown[j] !== 1) continue;
          const d2 = k * k * px * px + l * l * py * py;
          if (d2 < bestD2) {
            bestD2 = d2;
            const i = j * 3;
            best = [rgb[i]!, rgb[i + 1]!, rgb[i + 2]!];
          }
        }
      }
      if (best) return best;
    }
    return null;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (masked[i] !== 1) continue;
      const v = samplePhase(x, y);
      if (!v) continue; // giữ giá trị diffusion
      const g = grain(x, y);
      rgb[i * 3] = v[0] + g;
      rgb[i * 3 + 1] = v[1] + g;
      rgb[i * 3 + 2] = v[2] + g;
    }
  }
  return p;
}

/** VÒNG 46 (F1) — Stage 1.7: lấp theo trường phổ (spectral field fill).
 *
 * Vấn đề V45: nền phức tạp không đều (tổng các sóng sin, M1 12,13/kênh)
 * không cải thiện bằng cách nào đã thử — đo thật (work/v46/f1/probe1-6):
 * - fit đa thức (bậc 1–3) trên vành: tốt nhất 12,08 ≈ baseline; vành gần
 *   như không giải thích được bằng đa thức (resid/σ ≈ 0,92–0,99) vì trường
 *   dao động với chu kỳ ~22–37px, nhỏ hơn đường kính lỗ (~100px).
 * - Telea (diffusion có bù gradient): 14,16 — TỆ hơn (gradient ước lượng
 *   ồn, ngoại suy khuếch đại sai số vào trong).
 * - Kriging/GP với covariance thực nghiệm: 14,22 (complex2: 30,71 — mô
 *   hình đẳng hướng sai); autocorrelation rơi về ~0 ở lag 10–12px nên tâm
 *   lỗ gần như độc lập thống kê với vành — không phương pháp tuyến tính
 *   cục bộ nào dự đoán được.
 * - Shift-copy theo metric khớp vành: LÀM TỆ HƠN (12,35 → 14,21/14,77;
 *   complex2 → 18,02) — vành KHÔNG thấy shift tốt nhất (ringErr tại shift
 *   oracle 10,74 > 8,52 của shift sai): thành phần chirp làm pha ở vành
 *   và ở tâm lệch nhau, metric known-pixel không xác định được shift đúng.
 *   (Shift oracle "gian lận" — nhìn ground truth trong lỗ — thì đạt 7,33,
 *   chứng tỏ tiềm năng có thật nhưng không tìm được bằng vành.)
 * - Lấp bằng trung bình toàn ảnh: M1 12,17 ≈ pipeline hiện tại 12,13 —
 *   pipeline đã ở gần sàn của "dự đoán bằng giá trị trung bình".
 *
 * Cách làm (chỉ cách này cải thiện đo được): trường phức tạp là TỔNG CÁC
 * SÓNG PHẲNG toàn cục (2 sóng chủ đạo + chirp). Fit K sóng sin 2D:
 *   1. FFT cửa sổ 256×256 quanh lỗ (pixel masked lấp bằng mean để FFT),
 *      lấy K đỉnh tần số mạnh nhất (trừ DC, |k| ≥ 2 cycles/cửa sổ).
 *   2. Refit least-squares (mỗi kênh RGB, cùng design matrix [1, cos, sin]
 *      × K, toạ độ tuyệt đối) trên pixel known trong cửa sổ — KHÔNG dùng
 *      vành validation (12px quanh mask) để fit.
 *   3. CỔNG VALIDATION: đo MAE (gray) trên vành validation cho spectral
 *      vs plane-fit (bậc 1). Chỉ bật khi MAE_spec ≤ 0,99 × MAE_plane VÀ
 *      σ vành ≥ 4 (V49: nới từ 0,9 — đo thật work/v49/f1: nền c5 có chirp,
 *      ratio vành 0,92–0,98, spectral+chirplet trong lỗ 15,36 → 4,42;
 *      nhiễu ratio = 1,00 vẫn bị loại). Đo thật (probe8): phức tạp
 *      spec/plane = 0,75–0,89 (bật); nhiễu = 1,00, da = 1,07–1,61,
 *      gradient = 73–106 (tắt — plane gần như hoàn hảo nên spectral
 *      không bao giờ thắng). Thử K ∈ {4, 8}, chọn K có MAE validation
 *      thấp hơn.
 *   4. Lấp: mỗi pixel masked trong cửa sổ = giá trị fit + grain(x,y),
 *      clamp vào [min−15, max+15] của known trong cửa sổ (chống ngoại suy
 *      hoang); pixel masked ngoài cửa sổ giữ giá trị diffusion.
 * Khi lấp theo trường phổ đã bật thì BỎ patch synthesis (như sọc V44 /
 * caro V45) vì patch khớp theo context đã mờ sẽ ghi đè phần lấp đúng pha.
 *
 * Đo thật (probe7, đĩa r=20, chưa grain): phức tạp1 12,13 → 8,5–9,5;
 * phức tạp2 15,93 → 10,6–13,3 (tâm/lệch tâm/lỗ r=25). Giới hạn: chỉ bắt
 * được thành phần sóng phẳng toàn cục; thành phần chirp (tần số thay đổi
 * theo vị trí) vẫn không dự đoán được nên M1 không về ~2 như caro/chấm;
 * lỗ lớn hơn cửa sổ 256 hoặc nền có biên sắc trong cửa sổ thì fit kém.
 *
 * Thuần xác định, không DOM — sync/async dùng chung nên pixel giống hệt.
 * Chi phí: FFT 256² + 2 lần LS (9/17 ẩn, ~16k mẫu) + validation — đo thật
 * ~70–370ms cho 1 vật 320px (xem probe7).
 */
export const SPECTRAL_WINDOW = 256;
export const SPECTRAL_MIN_SIGMA = 4;
export const SPECTRAL_MAX_RATIO = 0.99;
export const SPECTRAL_VALIDATION_WIDTH = 12;
export const SPECTRAL_CLAMP_MARGIN = 15;
export const SPECTRAL_MIN_VALIDATION = 200;
export const SPECTRAL_MIN_TRAIN = 500;

export interface SpectralField {
  /** true = vành có sóng phẳng chủ đạo đủ rõ để lấp theo trường phổ. */
  spectral: boolean;
  /** Số tần số đã dùng (4 hoặc 8 — chọn theo MAE validation thấp hơn). */
  k: number;
  /** MAE_spec / MAE_plane trên vành validation (cổng ≤ 0,99 từ V49). */
  ratio: number;
  /** Độ lệch chuẩn gray của vành validation. */
  sigma: number;
  /** MAE (gray) của spectral / plane trên vành validation. */
  maeSpec: number;
  maePlane: number;
  /** Stage 1.8 (V48): true = đã lấp lại bằng sóng phẳng + 1 atom chirp. */
  chirplet?: boolean;
  /** maeRefined / maePlanes của stage 1.8 (cổng giữ atom ≤ 0,9). */
  chirpletMaeRatio?: number;
  /** MAE (gray) của model 1.7 đã chọn (bestK) trên cùng mẫu train stage 1.8. */
  chirpletMaeBestK?: number;
  /** (fx, fy, q) tinh chỉnh cuối của atom chirp (cycles/px, cycles/px²). */
  chirpletFx?: number;
  chirpletFy?: number;
  chirpletQ?: number;
  /** (fx, fy, q) xuất phát từ hồi quy tần số cục bộ (trước pattern search). */
  chirpletRegFx?: number;
  chirpletRegFy?: number;
  chirpletRegQ?: number;
  /** Số lần đánh giá MAE trong pattern search stage 1.8. */
  chirpletEvals?: number;
  /** Thời gian stage 1.8 (ms). */
  chirpletMs?: number;
  /** V50: true = fit cuối stage 1.8 dùng thêm RBF trơn (qua cổng vành). */
  chirpletRbf?: boolean;
}

/** VÒNG 48 (F1) — Stage 1.8: cổng giữ atom chirp (tỉ lệ MAE tinh chỉnh / sóng phẳng K=4). */
export const CHIRPLET_MAX_RATIO = 0.9;
/** Bước mẫu cho pattern search stage 1.8 (stride 2 trong cửa sổ phổ, như probe). */
export const CHIRPLET_SEARCH_STRIDE = 2;
/** Số lần đánh giá MAE tối đa trong pattern search stage 1.8 (V51: 60 —
 *  pha 1: 20, lưới q mịn vòng 1: 6, pha 2: ~26, lưới q mịn vòng 2: 4,
 *  cứu atom yếu: phần còn lại. V49: 30). */
export const CHIRPLET_MAX_EVALS = 60;
/** Số cửa sổ cục bộ tối thiểu để hồi quy tần số chirp. */
export const CHIRPLET_MIN_POINTS = 10;
/** VÒNG 50 (F1) — cổng vành cho RBF trơn (xem chirpletRefine): chỉ dùng RBF
 * khi MAE gray trên vành validation (dilate(mask,12) trừ mask) giảm ít
 * nhất 2% so với fit không RBF. Đo thật (work/v50/f1/oracle50d): các ô
 * RBF giúp giảm vành 2,7–36,0% (M1 giảm 0,38–5,77), các ô RBF hại hoặc
 * trung tính chỉ giảm ≤ 0,8% (M1 tăng tới +0,28) — ngưỡng 2% nằm giữa
 * khoảng tách. */
export const RBF_RING_MAX_RATIO = 0.98;

/** FFT 1D radix-2 tại chỗ (Cooley–Tukey lặp, không đệ quy). */
function fft1d(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]!; re[i] = re[j]!; re[j] = tr;
      const ti = im[i]!; im[i] = im[j]!; im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cwr = 1;
      let cwi = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k]!;
        const ui = im[i + k]!;
        const vr = re[i + k + len / 2]! * cwr - im[i + k + len / 2]! * cwi;
        const vi = re[i + k + len / 2]! * cwi + im[i + k + len / 2]! * cwr;
        re[i + k] = ur + vr;
        im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr;
        im[i + k + len / 2] = ui - vi;
        const nwr = cwr * wr - cwi * wi;
        cwi = cwr * wi + cwi * wr;
        cwr = nwr;
      }
    }
  }
}

/** FFT 2D (hàng rồi cột) tại chỗ trên mảng N×N. */
function fft2d(re: Float64Array, im: Float64Array, n: number): void {
  const rowRe = new Float64Array(n);
  const rowIm = new Float64Array(n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      rowRe[x] = re[y * n + x]!;
      rowIm[x] = im[y * n + x]!;
    }
    fft1d(rowRe, rowIm);
    for (let x = 0; x < n; x++) {
      re[y * n + x] = rowRe[x]!;
      im[y * n + x] = rowIm[x]!;
    }
  }
  const colRe = new Float64Array(n);
  const colIm = new Float64Array(n);
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      colRe[y] = re[y * n + x]!;
      colIm[y] = im[y * n + x]!;
    }
    fft1d(colRe, colIm);
    for (let y = 0; y < n; y++) {
      re[y * n + x] = colRe[y]!;
      im[y * n + x] = colIm[y]!;
    }
  }
}

/** Giải hệ tuyến tính nhỏ (Gauss-Jordan, partial pivot); null nếu suy biến. */
function solveSmallLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[piv]![c]!)) piv = r;
    if (Math.abs(M[piv]![c]!) < 1e-9) return null;
    const tmp = M[c]!;
    M[c] = M[piv]!;
    M[piv] = tmp;
    const d = M[c]![c]!;
    for (let j = c; j <= n; j++) M[c]![j]! /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r]![c]!;
      for (let j = c; j <= n; j++) M[r]![j]! -= f * M[c]![j]!;
    }
  }
  return M.map((row) => row[n]!);
}

interface SpectralAnalysis {
  diag: SpectralField;
  /** Hệ số fit [kênh][feature] của K đã chọn (null khi không bật). */
  coef: number[][] | null;
  freqs: { fx: number; fy: number }[];
  x0: number;
  y0: number;
  win: number;
  /** Min/max từng kênh của known trong cửa sổ (để clamp khi lấp). */
  lo: [number, number, number];
  hi: [number, number, number];
}

/** Phân tích trường phổ từ vành/cửa sổ quanh mask (không sửa rgb/known/masked). */
function analyzeSpectralField(
  rgb: Float32Array,
  known: Uint8Array,
  masked: Uint8Array,
  w: number,
  h: number,
): SpectralAnalysis {
  const none = (sigma: number, ratio: number, maeSpec: number, maePlane: number): SpectralAnalysis => ({
    diag: { spectral: false, k: 0, ratio, sigma, maeSpec, maePlane },
    coef: null,
    freqs: [],
    x0: 0,
    y0: 0,
    win: 0,
    lo: [0, 0, 0],
    hi: [255, 255, 255],
  });
  // Tâm + số pixel mask.
  let sx = 0;
  let sy = 0;
  let mcount = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (masked[y * w + x] === 1) {
        sx += x;
        sy += y;
        mcount++;
      }
    }
  }
  if (mcount < 50) return none(0, Infinity, Infinity, Infinity);
  const cx = sx / mcount;
  const cy = sy / mcount;
  // Cửa sổ FFT: lũy thừa 2 lớn nhất ≤ min(w,h), tối đa 256.
  let win = 256;
  while (win > Math.min(w, h)) win /= 2;
  if (win < 32) return none(0, Infinity, Infinity, Infinity);
  const x0 = Math.max(0, Math.min(w - win, Math.round(cx - win / 2)));
  const y0 = Math.max(0, Math.min(h - win, Math.round(cy - win / 2)));
  // Vành validation: dilate(mask, 12) trừ mask, chỉ pixel known trong cửa sổ.
  const dil = masked.slice();
  dilate(dil, w, h, SPECTRAL_VALIDATION_WIDTH);
  const inWin = (x: number, y: number) => x >= x0 && x < x0 + win && y >= y0 && y < y0 + win;
  const isVal = (x: number, y: number): boolean => {
    const i = y * w + x;
    return dil[i] === 1 && masked[i] === 0 && known[i] === 1 && inWin(x, y);
  };
  const isTrain = (x: number, y: number): boolean => {
    const i = y * w + x;
    return masked[i] === 0 && known[i] === 1 && !isVal(x, y) && inWin(x, y);
  };
  // Gray cửa sổ + mean known (để lấp masked khi FFT).
  const grayWin = new Float64Array(win * win);
  let gsum = 0;
  let gcnt = 0;
  const lo: [number, number, number] = [255, 255, 255];
  const hi: [number, number, number] = [0, 0, 0];
  for (let y = 0; y < win; y++) {
    for (let x = 0; x < win; x++) {
      const gx = x0 + x;
      const gy = y0 + y;
      const gi = gy * w + gx;
      const g = (rgb[gi * 3]! + rgb[gi * 3 + 1]! + rgb[gi * 3 + 2]!) / 3;
      grayWin[y * win + x] = g;
      if (known[gi] === 1) {
        gsum += g;
        gcnt++;
        for (let c = 0; c < 3; c++) {
          const v = rgb[gi * 3 + c]!;
          if (v < lo[c]!) lo[c] = v;
          if (v > hi[c]!) hi[c] = v;
        }
      }
    }
  }
  if (gcnt < 1000) return none(0, Infinity, Infinity, Infinity);
  const gmean = gsum / gcnt;
  // FFT: masked → mean, known giữ nguyên (cả vành validation — chỉ dùng FFT
  // để chọn tần số, không dùng để fit).
  const re = new Float64Array(win * win);
  const im = new Float64Array(win * win);
  for (let y = 0; y < win; y++) {
    for (let x = 0; x < win; x++) {
      const gx = x0 + x;
      const gy = y0 + y;
      re[y * win + x] = masked[gy * w + gx] === 1 ? gmean : grayWin[y * win + x]!;
    }
  }
  fft2d(re, im, win);
  // Top đỉnh tần số (trừ DC, |k| ≥ 2 cycles/cửa sổ), loại liên hợp.
  const peaks: { fx: number; fy: number; mag: number }[] = [];
  for (let fy = 0; fy < win; fy++) {
    for (let fx = 0; fx < win; fx++) {
      const kx = fx <= win / 2 ? fx : fx - win;
      const ky = fy <= win / 2 ? fy : fy - win;
      if (kx === 0 && ky === 0) continue;
      if (Math.hypot(kx, ky) < 2) continue;
      peaks.push({ fx: kx / win, fy: ky / win, mag: Math.hypot(re[fy * win + fx]!, im[fy * win + fx]!) });
    }
  }
  peaks.sort((a, b) => b.mag - a.mag);
  const freqs: { fx: number; fy: number }[] = [];
  const seen = new Set<string>();
  for (const p of peaks) {
    const key = `${p.fx.toFixed(4)},${p.fy.toFixed(4)}`;
    const keyNeg = `${(-p.fx).toFixed(4)},${(-p.fy).toFixed(4)}`;
    if (seen.has(key) || seen.has(keyNeg)) continue;
    seen.add(key);
    freqs.push({ fx: p.fx, fy: p.fy });
    if (freqs.length >= 8) break;
  }
  if (freqs.length < 4) return none(0, Infinity, Infinity, Infinity);
  // Mẫu train (bước 2) + validation (bước 1, gray).
  const train: { x: number; y: number; rgb: [number, number, number] }[] = [];
  for (let y = y0; y < y0 + win; y += 2) {
    for (let x = x0; x < x0 + win; x += 2) {
      if (!isTrain(x, y)) continue;
      const i = (y * w + x) * 3;
      train.push({ x, y, rgb: [rgb[i]!, rgb[i + 1]!, rgb[i + 2]!] });
    }
  }
  const val: { x: number; y: number; g: number }[] = [];
  for (let y = y0; y < y0 + win; y++) {
    for (let x = x0; x < x0 + win; x++) {
      if (!isVal(x, y)) continue;
      const i = (y * w + x) * 3;
      val.push({ x, y, g: (rgb[i]! + rgb[i + 1]! + rgb[i + 2]!) / 3 });
    }
  }
  if (train.length < SPECTRAL_MIN_TRAIN || val.length < SPECTRAL_MIN_VALIDATION) {
    return none(0, Infinity, Infinity, Infinity);
  }
  // σ vành validation.
  const vmean = val.reduce((a, p) => a + p.g, 0) / val.length;
  const sigma = Math.sqrt(val.reduce((a, p) => a + (p.g - vmean) ** 2, 0) / val.length);
  const fitModel = (feats: (x: number, y: number) => number[]): number[][] | null => {
    const k = feats(0, 0).length;
    const AtA: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    const Atb: number[][] = Array.from({ length: k }, () => [0, 0, 0]);
    for (const p of train) {
      const f = feats(p.x, p.y);
      for (let i = 0; i < k; i++) {
        for (let j = 0; j < k; j++) AtA[i]![j]! += f[i]! * f[j]!;
        for (let c = 0; c < 3; c++) Atb[i]![c]! += f[i]! * p.rgb[c]!;
      }
    }
    // Ridge nhỏ cho ổn định số.
    for (let i = 0; i < k; i++) AtA[i]![i]! += 1e-6;
    const coef: number[][] = [];
    for (let c = 0; c < 3; c++) {
      const sol = solveSmallLinear(AtA, Atb.map((row) => row[c]!));
      if (!sol) return null;
      coef.push(sol);
    }
    return coef;
  };
  const maeOnVal = (coef: number[][], feats: (x: number, y: number) => number[]): number => {
    let s = 0;
    for (const p of val) {
      const f = feats(p.x, p.y);
      let pred = 0;
      for (let c = 0; c < 3; c++) {
        let pc = 0;
        for (let i = 0; i < f.length; i++) pc += coef[c]![i]! * f[i]!;
        pred += pc;
      }
      s += Math.abs(p.g - pred / 3);
    }
    return s / val.length;
  };
  // Plane-fit đối chứng (chuẩn hoá theo bán kính mask ~ win/4 cho điều kiện số).
  const S = Math.max(1, win / 4);
  const featsPlane = (x: number, y: number): number[] => [1, (x - cx) / S, (y - cy) / S];
  const coefPlane = fitModel(featsPlane);
  if (!coefPlane) return none(sigma, Infinity, Infinity, Infinity);
  const maePlane = maeOnVal(coefPlane, featsPlane);
  // Thử K=4 và K=8, chọn MAE validation thấp hơn.
  let bestK = 0;
  let bestCoef: number[][] | null = null;
  let bestMae = Infinity;
  for (const K of [4, 8]) {
    const use = freqs.slice(0, K);
    const feats = (x: number, y: number): number[] => {
      const f = [1];
      for (const c of use) {
        const ph = 2 * Math.PI * (c.fx * x + c.fy * y);
        f.push(Math.cos(ph), Math.sin(ph));
      }
      return f;
    };
    const coef = fitModel(feats);
    if (!coef) continue;
    const mae = maeOnVal(coef, feats);
    if (mae < bestMae) {
      bestMae = mae;
      bestK = K;
      bestCoef = coef;
    }
  }
  if (!bestCoef || bestK === 0) return none(sigma, Infinity, bestMae, maePlane);
  const ratio = maePlane > 0 ? bestMae / maePlane : Infinity;
  const spectral = sigma >= SPECTRAL_MIN_SIGMA && ratio <= SPECTRAL_MAX_RATIO;
  return {
    diag: { spectral, k: bestK, ratio, sigma, maeSpec: bestMae, maePlane },
    coef: spectral ? bestCoef : null,
    freqs: freqs.slice(0, bestK),
    x0,
    y0,
    win,
    lo,
    hi,
  };
}

/** Đo trường phổ từ vành/cửa sổ quanh mask (không sửa rgb/known/masked). */
export function measureSpectralField(
  rgb: Float32Array,
  known: Uint8Array,
  masked: Uint8Array,
  w: number,
  h: number,
): SpectralField {
  return analyzeSpectralField(rgb, known, masked, w, h).diag;
}

/** VÒNG 48 (F1) — Stage 1.8: tinh chỉnh chirp (chirplet refinement).
 *
 * Vấn đề V46/V47: stage 1.7 chỉ bắt được thành phần sóng phẳng toàn cục
 * (phức tạp F6: M1 12,1 → 9,1/kênh, M3 59,8%); thành phần chirp — sóng sin
 * mà tần số cục bộ thay đổi tuyến tính theo vị trí, pha dạng song tuyến
 * (x−cx)(y−cy) — vẫn không dự đoán được. V47 chứng minh họ phổ (K lớn,
 * sub-bin, điều chế biên độ, trọng số vành, FFT 512) đã chạm trần, và cổng
 * validation trên vành không chọn đúng từng ô. Đo thật (work/v48/f1):
 * - Patch-based exemplar onion-peel: TỆ hẳn (headline M1 20,22) — patch
 *   copy từ vành lệch pha chirp; multi-scale spectral: tệ hơn (9,97–10,09);
 *   diffusion theo đường đẳng trị (isophote): giống hệt diffusion đều
 *   (nền trơn sin không có biên sắc để theo); local/blockwise spectral
 *   refit: cải thiện nhẹ nhưng làm tệ vài ô khác (c4 sóng-phẳng-only
 *   offA 4,97 → 6,65) nên không giữ.
 * - Oracle tham số thật: sóng phẳng thật + chirplet thật → M1 1,21 / M3
 *   100% (c1), 1,75 / 100% (c2) — toàn bộ phần dư là do chirp. Vấn đề chỉ
 *   còn là ước lượng (fx, fy, qxy) của chirp từ pixel known.
 *
 * Cách làm (3 bước, toàn bộ từ pixel known — không nhìn ground truth):
 *   1. Hồi quy tần số cục bộ: trừ fit sóng phẳng K=4 khỏi ảnh → phần dư;
 *      FFT cửa sổ 64×64 fully-known (bước 32), lấy đỉnh mạnh nhất ngoài
 *      lân cận tần số phẳng, nội suy parabolic sub-bin trên log-mag; tần
 *      số cục bộ của chirp biến thiên tuyến tính theo vị trí nên hồi quy
 *      fx ~ wy và fy ~ wx cho (fx0, fy0) tại tâm lỗ và qxy = độ dốc trung
 *      bình. Đo thật: q ước lượng 1,5–2,2e-4 so với thật 1,6–2,1e-4;
 *      (fx0, fy0) sai ~1 bin — chưa đủ (lưu vực tốt chỉ rộng ±0,001
 *      cycles/px ≈ ±0,26 bin) nên cần bước 2.
 *   2. Pattern search trên train-MAE (gray): từ điểm hồi quy, thử 4 hướng
 *      kề với bước 0,002 → 0,0005, rồi thử q × {0,8; 1,25}; mỗi ứng viên
 *      là 1 lần LS gray (khối sóng phẳng tiền tính, chỉ tính lại 2 cột
 *      của atom). Đo thật: sau tinh chỉnh, sai số (fx, fy) chỉ còn
 *      0,01–0,17 bin trên cả 20 ô nền×lỗ.
 *   3. CỔNG GIỮ: chỉ giữ atom khi maeRefined ≤ 0,9 × min(maePlanesK4,
 *      maeBestK) trên cùng mẫu train — so với cả K=4 lẫn model 1.7 đã
 *      chọn: đo thật (probe20) K=4+chirplet thắng cả K=8 trong lỗ trên mọi
 *      ô có chirp (c1/offA 5,43 vs K8 8,40; c2/ctr 3,09 vs 10,38), vì K=8
 *      thắng trên train nhưng không chuyển được vào lỗ (cùng bài học V47:
 *      metric pixel known không dự đoán được chất lượng trong lỗ); nền chỉ
 *      sóng phẳng (c4) thì atom bị loại ở 3/4 ô (giữ nguyên fill K=8 của
 *      1.7), ô còn lại atom đóng vai trò sóng thứ 5 và cải thiện thật
 *      (8,94 → 4,62).
 * Đo thật (probe19, 20 ô c1–c5 × tâm/lệch A/lệch B/lỗ nhỏ, chưa grain):
 * mean M1 9,41 → 5,01, M3 64,0% → 92,7%; headline c1 tâm 9,18 → 3,20,
 * M3 65% → 100%; không ô nào tệ đi. Chi phí đã tối ưu (phần dư tính 1
 * lần trên toàn ảnh, khối phẳng tiền tính, search stride 2, ≤ 22 lần
 * đánh giá, đặt trước 2 lượt cho thử q).
 * Giới hạn: chỉ bắt được 1 chirp pha song tuyến; nền có 2 chirp khác
 * nhau, chirp phi tuyến mạnh, hoặc lỗ lớn hơn cửa sổ 256 vẫn thấy vết.
 * Thuần xác định, không DOM — sync/async dùng chung nên pixel giống hệt.
 */
interface ChirpletRefineResult {
  kept: boolean;
  /** Hệ số RGB [kênh][feature] của sóng phẳng K=4 + atom (null khi không giữ). */
  coef: number[][] | null;
  maePlanes: number;
  maeBestK: number;
  maeRefined: number;
  fx: number;
  fy: number;
  q: number;
  /** Điểm xuất phát hồi quy (trước pattern search). */
  regFx: number;
  regFy: number;
  regQ: number;
  /** Tâm mask (gốc tọa độ của pha song tuyến). */
  cx: number;
  cy: number;
  /** σ của hàm RBF trơn tâm lỗ (V50, chỉ khi kept) — nội suy phần dư trơn. */
  rbfSigma?: number;
  evals: number;
  ms: number;
}

/** Hồi quy tuyến tính y ~ a + b·x; trả {a, b}. */
function linReg(xs: number[], ys: number[]): { a: number; b: number } {
  const n = xs.length;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i]! - mx) ** 2;
    sxy += (xs[i]! - mx) * (ys[i]! - my);
  }
  const b = sxx > 0 ? sxy / sxx : 0;
  return { a: my - b * mx, b };
}

/** Stage 1.8: ước lượng atom chirp từ pixel known; null khi không đủ dữ
 *  kiện (ít cửa sổ cục bộ / q ước lượng hoang). Không sửa rgb — chỉ trả hệ
 *  số để spectralFieldFill lấp lại khi kept = true. */
function chirpletRefine(
  rgb: Float32Array,
  masked: Uint8Array,
  w: number,
  h: number,
  a: SpectralAnalysis,
): ChirpletRefineResult | null {
  const t0 = Date.now();
  const { freqs, x0, y0, win } = a;
  if (freqs.length < 4 || win < 64) return null;
  const planes = freqs.slice(0, 4);
  // Tâm mask (trọng tâm pixel masked) — gốc tọa độ của pha song tuyến.
  let sx = 0;
  let sy = 0;
  let mc = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (masked[y * w + x] === 1) {
        sx += x;
        sy += y;
        mc++;
      }
    }
  }
  if (mc < 50) return null;
  const cx = sx / mc;
  const cy = sy / mc;
  const grayAt = (x: number, y: number): number => {
    const i = (y * w + x) * 3;
    return (rgb[i]! + rgb[i + 1]! + rgb[i + 2]!) / 3;
  };
  const planeFeats = (x: number, y: number): number[] => {
    const f = [1];
    for (const c of planes) {
      const ph = 2 * Math.PI * (c.fx * x + c.fy * y);
      f.push(Math.cos(ph), Math.sin(ph));
    }
    return f;
  };
  // 1. Fit gray K=4 planes trên known TOÀN ẢNH (stride 2, như probe — train
  // chỉ trong cửa sổ làm lệch fit ở lỗ lệch tâm) → phần dư gray toàn ảnh.
  const trainG: { x: number; y: number; g: number }[] = [];
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      if (masked[y * w + x] === 1) continue;
      trainG.push({ x, y, g: grayAt(x, y) });
    }
  }
  if (trainG.length < 500) return null;
  const nP = 9;
  const AtA: number[][] = Array.from({ length: nP }, () => new Array<number>(nP).fill(0));
  const Atb: number[] = new Array<number>(nP).fill(0);
  for (const p of trainG) {
    const f = planeFeats(p.x, p.y);
    for (let i = 0; i < nP; i++) {
      for (let j = 0; j < nP; j++) AtA[i]![j]! += f[i]! * f[j]!;
      Atb[i]! += f[i]! * p.g;
    }
  }
  for (let i = 0; i < nP; i++) AtA[i]![i]! += 1e-6;
  const coefG = solveSmallLinear(AtA, Atb);
  if (!coefG) return null;
  const res = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (masked[i] === 1) {
        res[i] = 0;
        continue;
      }
      // Nội tuyến planeFeats để tránh cấp phát mảng cho mỗi pixel.
      let pred = coefG[0]!;
      for (let k = 0; k < 4; k++) {
        const c = planes[k]!;
        const ph = 2 * Math.PI * (c.fx * x + c.fy * y);
        pred += coefG[1 + 2 * k]! * Math.cos(ph) + coefG[2 + 2 * k]! * Math.sin(ph);
      }
      res[i] = grayAt(x, y) - pred;
    }
  }
  // 2. Tần số cục bộ: FFT cửa sổ 64 fully-known trên TOÀN ẢNH (bước 32),
  // đỉnh sub-bin, hồi quy (như probe — giới hạn trong cửa sổ phổ làm lệch
  // điểm xuất phát ở lỗ lệch tâm).
  const N = 64;
  const pts: { wx: number; wy: number; fx: number; fy: number }[] = [];
  for (let wy = 32; wy <= h - 32; wy += 32) {
    for (let wx = 32; wx <= w - 32; wx += 32) {
      let ok = true;
      outer: for (let y = wy - 32; y < wy + 32; y++) {
        for (let x = wx - 32; x < wx + 32; x++) {
          if (masked[y * w + x] === 1) {
            ok = false;
            break outer;
          }
        }
      }
      if (!ok) continue;
      const re = new Float64Array(N * N);
      const im = new Float64Array(N * N);
      let sum = 0;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const v = res[(wy - 32 + y) * w + (wx - 32 + x)]!;
          re[y * N + x] = v;
          sum += v;
        }
      }
      const mean = sum / (N * N);
      for (let i = 0; i < N * N; i++) re[i]! -= mean;
      fft2d(re, im, N);
      const magAt = (fx: number, fy: number): number => {
        const ix = ((fx % N) + N) % N;
        const iy = ((fy % N) + N) % N;
        return Math.hypot(re[iy * N + ix]!, im[iy * N + ix]!);
      };
      let bestMag = -1;
      let bkx = 0;
      let bky = 0;
      for (let fy = 0; fy < N; fy++) {
        for (let fx = 0; fx < N; fx++) {
          const kx = fx <= N / 2 ? fx : fx - N;
          const ky = fy <= N / 2 ? fy : fy - N;
          if (kx === 0 && ky === 0) continue;
          if (Math.hypot(kx, ky) < 2) continue;
          const nearPlane = planes.some((c) => Math.hypot(kx - c.fx * N, ky - c.fy * N) < 2.5);
          if (nearPlane) continue;
          const m = Math.hypot(re[fy * N + fx]!, im[fy * N + fx]!);
          if (m > bestMag) {
            bestMag = m;
            bkx = kx;
            bky = ky;
          }
        }
      }
      if (bestMag <= 0) continue;
      const parab = (m0: number, mm: number, mp: number): number => {
        const l0 = Math.log(Math.max(1e-9, m0));
        const lm = Math.log(Math.max(1e-9, mm));
        const lp = Math.log(Math.max(1e-9, mp));
        const d = lm - 2 * l0 + lp;
        if (d >= 0) return 0;
        const v = (0.5 * (lm - lp)) / d;
        return Math.max(-0.5, Math.min(0.5, v));
      };
      const dx = parab(magAt(bkx, bky), magAt(bkx - 1, bky), magAt(bkx + 1, bky));
      const dy = parab(magAt(bkx, bky), magAt(bkx, bky - 1), magAt(bkx, bky + 1));
      let fx = (bkx + dx) / N;
      let fy = (bky + dy) / N;
      if (fy < 0 || (fy === 0 && fx < 0)) {
        fx = -fx;
        fy = -fy;
      }
      pts.push({ wx, wy, fx, fy });
    }
  }
  if (pts.length < CHIRPLET_MIN_POINTS) return null;
  const regX = linReg(
    pts.map((p) => p.wy - cy),
    pts.map((p) => p.fx),
  );
  const regY = linReg(
    pts.map((p) => p.wx - cx),
    pts.map((p) => p.fy),
  );
  let fx = regX.a;
  let fy = regY.a;
  let q = (regX.b + regY.b) / 2;
  if (!Number.isFinite(fx) || !Number.isFinite(fy) || !Number.isFinite(q) || Math.abs(q) > 5e-4) return null;
  // 3. Pattern search trên train-MAE gray (khối sóng phẳng tiền tính).
  const S: { x: number; y: number; g: number; fp: number[] }[] = [];
  for (let y = y0; y < y0 + win; y += CHIRPLET_SEARCH_STRIDE) {
    for (let x = x0; x < x0 + win; x += CHIRPLET_SEARCH_STRIDE) {
      if (masked[y * w + x] === 1) continue;
      S.push({ x, y, g: grayAt(x, y), fp: planeFeats(x, y) });
    }
  }
  if (S.length < 300) return null;
  const P: number[][] = Array.from({ length: nP }, () => new Array<number>(nP).fill(0));
  const bp: number[] = new Array<number>(nP).fill(0);
  for (const s of S) {
    for (let i = 0; i < nP; i++) {
      for (let j = 0; j < nP; j++) P[i]![j]! += s.fp[i]! * s.fp[j]!;
      bp[i]! += s.fp[i]! * s.g;
    }
  }
  for (let i = 0; i < nP; i++) P[i]![i]! += 1e-6;
  // Atom chirp: φ = 2π(fx·x + fy·y) + 2π·q·(x−cx)(y−cy) — tính nội tuyến
  // (cos/sin) trong evalMae để tránh cấp phát mảng cho mỗi mẫu.
  const evalMae = (fx2: number, fy2: number, q2: number): number => {
    const faCos = new Float64Array(S.length);
    const faSin = new Float64Array(S.length);
    const C: number[][] = Array.from({ length: nP }, () => [0, 0]);
    const Amat: number[][] = [
      [0, 0],
      [0, 0],
    ];
    const ba: number[] = [0, 0];
    for (let si = 0; si < S.length; si++) {
      const s = S[si]!;
      const ph = 2 * Math.PI * (fx2 * s.x + fy2 * s.y) + 2 * Math.PI * q2 * (s.x - cx) * (s.y - cy);
      const fc = Math.cos(ph);
      const fs = Math.sin(ph);
      faCos[si] = fc;
      faSin[si] = fs;
      for (let i = 0; i < nP; i++) {
        C[i]![0]! += s.fp[i]! * fc;
        C[i]![1]! += s.fp[i]! * fs;
      }
      Amat[0]![0]! += fc * fc;
      Amat[0]![1]! += fc * fs;
      Amat[1]![0]! += fs * fc;
      Amat[1]![1]! += fs * fs;
      ba[0] += fc * s.g;
      ba[1] += fs * s.g;
    }
    Amat[0]![0]! += 1e-6;
    Amat[1]![1]! += 1e-6;
    const M: number[][] = [];
    const rhs: number[] = [];
    for (let i = 0; i < nP; i++) {
      M.push([...P[i]!, C[i]![0]!, C[i]![1]!]);
      rhs.push(bp[i]!);
    }
    M.push([...C.map((r) => r[0]!), Amat[0]![0]!, Amat[0]![1]!]);
    rhs.push(ba[0]!);
    M.push([...C.map((r) => r[1]!), Amat[1]![0]!, Amat[1]![1]!]);
    rhs.push(ba[1]!);
    const coef = solveSmallLinear(M, rhs);
    if (!coef) return Infinity;
    let ssum = 0;
    for (let si = 0; si < S.length; si++) {
      const s = S[si]!;
      let pred = 0;
      for (let i = 0; i < nP; i++) pred += coef[i]! * s.fp[i]!;
      pred += coef[nP]! * faCos[si]! + coef[nP + 1]! * faSin[si]!;
      ssum += Math.abs(s.g - pred);
    }
    return ssum / S.length;
  };
  const maePlanes = ((): number => {
    const coef = solveSmallLinear(P, bp);
    if (!coef) return Infinity;
    let ssum = 0;
    for (const s of S) {
      let pred = 0;
      for (let i = 0; i < nP; i++) pred += coef[i]! * s.fp[i]!;
      ssum += Math.abs(s.g - pred);
    }
    return ssum / S.length;
  })();
  if (!Number.isFinite(maePlanes)) return null;
  // MAE của model 1.7 đã chọn (bestK) trên cùng mẫu — cổng giữ phải thắng
  // cả K=4 lẫn model 1.7 đã chọn: K=8 thắng trên train nhưng không chuyển
  // được vào lỗ (probe20: K=4+chirplet thắng K=8 trong lỗ mọi ô có chirp),
  // nên ngưỡng so với min() vẫn giữ được chirplet tốt (maeRefined ~0,6×)
  // trong khi loại atom giả trên nền sóng phẳng (c4/offA: maeRefined chỉ
  // ~0,97× K=4 nhưng tệ hơn K=8 trong lỗ).
  let maeBestK = Infinity;
  if (a.coef) {
    const bf = a.freqs;
    let ssum = 0;
    for (const s of S) {
      const f = [1];
      for (const c of bf) {
        const ph = 2 * Math.PI * (c.fx * s.x + c.fy * s.y);
        f.push(Math.cos(ph), Math.sin(ph));
      }
      let pred = 0;
      for (let ch = 0; ch < 3; ch++) {
        let pc = 0;
        for (let i = 0; i < f.length; i++) pc += a.coef[ch]![i]! * f[i]!;
        pred += pc;
      }
      ssum += Math.abs(s.g - pred / 3);
    }
    maeBestK = ssum / S.length;
  }
  const baseline = Math.min(maePlanes, maeBestK);
  const regFx = fx;
  const regFy = fy;
  const regQ = q;
  let mae = evalMae(fx, fy, q);
  let evals = 1;
  // VÒNG 49 (F1) — bước chéo CỨU atom yếu (không chạy cho mọi ô): mặt MAE
  // có thung lũng hẹp chạy chéo — từ điểm dừng của V48 (c2/tâm, mae 9,62),
  // không bước trục nào cải thiện nhưng bước chéo (+0,002, −0,002) cho
  // mae 10,16 → 8,33 (đo thật work/v49/f1/diag49c). Nhưng chạy chéo cho
  // MỌI ô làm tệ 8 ô khác (c3/lệch A 4,08 → 4,80; c2/lệch A 9,73 →
  // 10,06...) vì cực tiểu train sâu hơn không chuyển được vào lỗ (bài
  // học V47) — nên chỉ cứu khi atom ĐÃ ĐƯỢC CỔNG GIỮ nhưng còn yếu
  // (0,8 < mae/baseline ≤ 0,9): c2/tâm 0,86 → ~0,59; các ô atom đã tốt
  // (≤ 0,8) giữ nguyên đường V48; các ô atom bị loại (> 0,9, vd. nền
  // sóng phẳng c4) không cứu để khỏi lật atom giả qua cổng.
  // (Đã thử và loại: momentum đổi thứ tự hướng — c2/tâm 6,95 → 10,43;
  // tìm 2 pha không điều kiện + chéo mọi ô — cải thiện c2/tâm nhưng
  // tệ 8 ô; xem f1-report.)
  const DIRS: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const DIAG: [number, number][] = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  const searchXY = (step0: number, budget: number, useDiag: boolean): void => {
    let step = step0;
    while (step >= 0.000125 && evals < budget) {
      let moved = false;
      for (const [dfx, dfy] of DIRS) {
        if (evals >= budget) break;
        const m = evalMae(fx + dfx * step, fy + dfy * step, q);
        evals++;
        if (m < mae - 0.01) {
          mae = m;
          fx += dfx * step;
          fy += dfy * step;
          moved = true;
          break;
        }
      }
      if (moved) continue;
      if (!useDiag) {
        step /= 2;
        continue;
      }
      // Kẹt trục: thử 4 hướng chéo cùng bước trước khi giảm bước.
      for (const [dfx, dfy] of DIAG) {
        if (evals >= budget) break;
        const m = evalMae(fx + dfx * step, fy + dfy * step, q);
        evals++;
        if (m < mae - 0.01) {
          mae = m;
          fx += dfx * step;
          fy += dfy * step;
          moved = true;
          break;
        }
      }
      if (!moved) step /= 2;
    }
  };
  // Pha 1: trục-only như V48 (ngân sách 20), rồi thử q thô × {0,8; 1,25}.
  searchXY(0.002, 20, false);
  for (const qq of [q * 0.8, q * 1.25]) {
    if (evals >= CHIRPLET_MAX_EVALS) break;
    const m = evalMae(fx, fy, qq);
    evals++;
    if (m < mae - 0.01) {
      mae = m;
      q = qq;
    }
  }
  // Cứu atom yếu đã giữ (V49, chạy TRƯỚC tìm kiếm xen kẽ để mốc V50 dưới
  // đây là đúng điểm cuối V50): tìm lại (fx, fy) bằng cả bước chéo, rồi
  // thử q mịn × {0,9; 1,1} (q và (fx, fy) liên hợp — sau khi đổi q, điểm
  // tối ưu (fx, fy) dịch; lưới c2/tâm: q 1,57e-4 cho mae 6,54 so với 7,70).
  // Ngân sách tương đối (V50: tuyệt đối 28, tức ~6 eval sau pha 1) để
  // không đổi hành vi V50 khi CHIRPLET_MAX_EVALS đã tăng lên 60.
  if (mae > 0.8 * baseline && mae <= CHIRPLET_MAX_RATIO * baseline) {
    const rescueStart = evals;
    searchXY(0.002, rescueStart + 6, true);
    for (const qq of [q * 0.9, q * 1.1]) {
      if (evals >= rescueStart + 8) break;
      const m = evalMae(fx, fy, qq);
      evals++;
      if (m < mae - 0.01) {
        mae = m;
        q = qq;
      }
    }
  }
  // Điểm cuối V50 (sau pha 1 + q thô + cứu atom yếu) — mốc để cổng chấp
  // nhận kết quả xen kẽ. LƯU Ý: mốc phải là điểm cuối V50, KHÔNG phải
  // sau pha 1 — c3/tâm sau pha 1 có mae 7,04 nhưng cứu atom yếu đã đưa
  // về 5,80, nên so với mốc pha 1 (Δ1,29) sẽ giữ nhầm kết quả xen kẽ
  // chỉ hơn V50 có 0,05 mà M1 tệ đi 0,04 (phát hiện bằng log debug tạm thời
  // trong lúc đo, đã gỡ trước khi bàn giao).
  const maeV50 = mae;
  const fxV = fx;
  const fyV = fy;
  const qV = q;
  // VÒNG 51 (F1) — tìm kiếm xen kẽ xy ↔ q mịn (probe51c): pattern search
  // trục-only + q thô của V48/V49 kẹt ở cực tiểu cục bộ — vd. c2/lệch B
  // dừng ở trainMAE 7,76 trong khi tham số thật cho 5,73 (probe51b); q
  // cuối sai −9% (1,45e-4 so với thật 1,59e-4) làm M1 lỗ 5,52 thay vì
  // 3,00 khi cộng RBF. Lưới q mịn xen kẽ 2 vòng xy đưa q về 1,59e-4
  // (đúng tham số thật), trainMAE 5,76, M1 2,96 (probe51c: mean 16 ô
  // 3,81 → 3,29, tốt hơn 10 ô, tệ hơn 2 ô ≤ 0,07 ở metric probe). Cổng
  // chọn bằng MAE vành đã thử và LOẠI (probe51d: chặn cả ô cải thiện
  // thật c2/lệch A 3,86 → 3,43, chỉ tránh được +0,03 ở c3/tâm) — thay
  // bằng cổng ΔtrainMAE dưới đây.
  const qRound = (mults: number[]): void => {
    for (const mult of mults) {
      if (evals >= CHIRPLET_MAX_EVALS) break;
      const m = evalMae(fx, fy, q * mult);
      evals++;
      if (m < mae - 0.01) {
        mae = m;
        q *= mult;
      }
    }
  };
  qRound([0.85, 0.9, 0.95, 1.05, 1.1, 1.15]);
  searchXY(0.001, CHIRPLET_MAX_EVALS - 8, false);
  qRound([0.9, 0.95, 1.05, 1.1]);
  qRound([0.975, 1.025]);
  // Cổng chấp nhận (V51): chỉ giữ kết quả xen kẽ khi trainMAE cải thiện
  // ít nhất 0,20 so với điểm cuối V50 — cải thiện nhỏ hơn không chuyển
  // được vào lỗ (probe51b/c, Δ so với V50 cuối: c5/tâm 0,15 mà M1 +0,08;
  // c3/tâm 0,05 mà M1 +0,04; c5/lệch B 0,11 mà M1 −0,17 — chấp nhận mất
  // 2 ô cải thiện nhỏ này để đổi lấy 0 ô tệ đi; các ô giữ đều Δ≥0,26).
  // Không đạt thì về đúng điểm cuối V50.
  const maeAlt = mae;
  if (maeV50 - maeAlt < 0.2) {
    fx = fxV;
    fy = fyV;
    q = qV;
    mae = maeV50;
  }
  const kept = mae <= CHIRPLET_MAX_RATIO * baseline;
  if (!kept) {
    return { kept: false, coef: null, maePlanes, maeBestK, maeRefined: mae, fx, fy, q, regFx, regFy, regQ, cx, cy, evals, ms: Date.now() - t0 };
  }
  // Fit RGB cuối: sóng phẳng K=4 + atom, stride 2, mọi known TOÀN ẢNH (như probe).
  // VÒNG 50 (F1) — RBF trơn + cổng vành: đo thật (work/v50/f1/oracle50b)
  // cho thấy sau khi đã có atom chirp đúng, phần dư ở c2/lệch A và c2/lệch B
  // vẫn lớn (M1 9,35 / 8,09) vì lỗ nằm trên gò trơn (blob) mà sóng phẳng +
  // chirp không mô tả được; thêm 1 hàm Gauss tâm lỗ, σ = 2×bán kính lỗ, làm
  // đặc trưng thứ 12 — hệ số fit chủ yếu từ vành quanh lỗ (nơi RBF
  // ≈ 0,85–1,0) nên nội suy gò trơn qua lỗ: M1 9,35 → 3,06 (lệch A),
  // 8,09 → 2,90 (lệch B) ở tham số thật. σ quá hẹp (32–48px, ≈ bán kính
  // lỗ) ngoại suy hoang (M1 24–32) nên σ = 2×r là mức an toàn. Không đụng
  // cổng giữ hay tìm kiếm atom (evalMae không có RBF). RBF chỉ dùng khi
  // qua cổng vành (RBF_RING_MAX_RATIO): fit không RBF vẫn là mặc định, nên
  // ô không có gò trơn giữ nguyên hệ số V49.
  const rHole = Math.sqrt(mc / Math.PI);
  const rbfSigma = 2 * rHole;
  const featsFull = (withRbf: boolean, sigma: number = rbfSigma) => (x: number, y: number): number[] => {
    const f = planeFeats(x, y);
    const ph = 2 * Math.PI * (fx * x + fy * y) + 2 * Math.PI * q * (x - cx) * (y - cy);
    f.push(Math.cos(ph), Math.sin(ph));
    if (withRbf) {
      const dx = x - cx;
      const dy = y - cy;
      f.push(Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma)));
    }
    return f;
  };
  const fitRgb = (withRbf: boolean, sigma: number = rbfSigma): number[][] | null => {
    const feats = featsFull(withRbf, sigma);
    const nF = withRbf ? 12 : 11;
    const AtA2: number[][] = Array.from({ length: nF }, () => new Array<number>(nF).fill(0));
    const Atb2: number[][] = Array.from({ length: nF }, () => [0, 0, 0]);
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        if (masked[y * w + x] === 1) continue;
        const i = (y * w + x) * 3;
        const f = feats(x, y);
        for (let ii = 0; ii < nF; ii++) {
          for (let j = 0; j < nF; j++) AtA2[ii]![j]! += f[ii]! * f[j]!;
          for (let c = 0; c < 3; c++) Atb2[ii]![c]! += f[ii]! * rgb[i + c]!;
        }
      }
    }
    for (let i = 0; i < nF; i++) AtA2[i]![i]! += 1e-6;
    const coef: number[][] = [];
    for (let c = 0; c < 3; c++) {
      const sol = solveSmallLinear(AtA2, Atb2.map((row) => row[c]!));
      if (!sol) return null;
      coef.push(sol);
    }
    return coef;
  };
  const coef11 = fitRgb(false);
  if (!coef11) {
    return { kept: false, coef: null, maePlanes, maeBestK, maeRefined: mae, fx, fy, q, regFx, regFy, regQ, cx, cy, evals, ms: Date.now() - t0 };
  }
  // Cổng vành cho RBF: so MAE gray trên vành validation của fit có/không RBF.
  let coefRgb = coef11;
  let useRbf = false;
  let usedSigma = rbfSigma;
  {
    const dil = masked.slice();
    dilate(dil, w, h, SPECTRAL_VALIDATION_WIDTH);
    const ringMae = (coef: number[][], withRbf: boolean, sigma: number = rbfSigma): number => {
      const feats = featsFull(withRbf, sigma);
      let s = 0;
      let n = 0;
      for (let y = y0; y < y0 + win; y++) {
        for (let x = x0; x < x0 + win; x++) {
          const i = y * w + x;
          if (dil[i] !== 1 || masked[i] === 1) continue;
          const f = feats(x, y);
          let pred = 0;
          for (let c = 0; c < 3; c++) {
            let pc = 0;
            for (let k = 0; k < f.length; k++) pc += coef[c]![k]! * f[k]!;
            pred += pc;
          }
          const gi = i * 3;
          const g = (rgb[gi]! + rgb[gi + 1]! + rgb[gi + 2]!) / 3;
          s += Math.abs(g - pred / 3);
          n++;
        }
      }
      return n >= SPECTRAL_MIN_VALIDATION ? s / n : Infinity;
    };
    // VÒNG 52 (F2) — chọn σ RBF theo trainMAE (xem probe52b): σ cố định 2r
    // không tối ưu mọi ô — c2/lệch A,B thắng ở 1,5r (−0,87/−0,31 ở
    // pipeline) nhưng c5/lỗ nhỏ tệ đi +0,50 ở 1,5r. Đo thật (probe52b):
    // trainMAE gray trên mẫu S (cùng mẫu evalMae) xếp hạng σ đúng hướng
    // M1 trên cả 5 ô phân biệt (chọn 1,5r ở c2/lệch B, c5/tâm; 2,5r ở
    // c5/lỗ nhỏ; 2r ở c5/lệch B) trong khi ringMAE xếp sai ở c2/lệch B
    // (1,5r 3,95 so với 2r 3,93). Nên: trong các σ qua được cổng vành
    // (ring ≤ 0,98× không-RBF, như V50), chọn σ có trainMAE thấp nhất;
    // không σ nào qua cổng thì giữ không-RBF như cũ.
    const m11 = ringMae(coef11, false);
    const trainMaeOf = (coef: number[][], sigma: number): number => {
      const feats = featsFull(true, sigma);
      let s = 0;
      for (const p of S) {
        const f = feats(p.x, p.y);
        let pred = 0;
        for (let c = 0; c < 3; c++) {
          let pc = 0;
          for (let k = 0; k < f.length; k++) pc += coef[c]![k]! * f[k]!;
          pred += pc;
        }
        s += Math.abs(p.g - pred / 3);
      }
      return S.length > 0 ? s / S.length : Infinity;
    };
    let bestTrain = Infinity;
    for (const mult of [1.5, 1.75, 2, 2.5]) {
      const sigma = mult * rHole;
      const coef12 = fitRgb(true, sigma);
      if (!coef12) continue;
      const m12 = ringMae(coef12, true, sigma);
      if (!Number.isFinite(m11) || !Number.isFinite(m12) || m12 > RBF_RING_MAX_RATIO * m11) continue;
      const tm = trainMaeOf(coef12, sigma);
      if (tm < bestTrain) {
        bestTrain = tm;
        coefRgb = coef12;
        useRbf = true;
        usedSigma = sigma;
      }
    }
  }
  return { kept: true, coef: coefRgb, maePlanes, maeBestK, maeRefined: mae, fx, fy, q, regFx, regFy, regQ, cx, cy, rbfSigma: useRbf ? usedSigma : undefined, evals, ms: Date.now() - t0 };
}

/** Stage 1.7: lấp các pixel masked theo trường phổ đã đo (in-place rgb).
 * Không làm gì khi measureSpectralField báo spectral = false. */
export function spectralFieldFill(
  rgb: Float32Array,
  masked: Uint8Array,
  w: number,
  h: number,
): SpectralField {
  // Nguồn mẫu thật = pixel chưa bao giờ bị mask (như directional/periodic:
  // sau diffusionFill, known = 1 ở cả pixel đã lấp nên không dùng được).
  const origKnown = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) origKnown[i] = masked[i] === 1 ? 0 : 1;
  const a = analyzeSpectralField(rgb, origKnown, masked, w, h);
  if (!a.diag.spectral || !a.coef) return a.diag;
  const { coef, freqs, x0, y0, win, lo, hi } = a;
  const feats = (x: number, y: number): number[] => {
    const f = [1];
    for (const c of freqs) {
      const ph = 2 * Math.PI * (c.fx * x + c.fy * y);
      f.push(Math.cos(ph), Math.sin(ph));
    }
    return f;
  };
  for (let y = y0; y < y0 + win; y++) {
    for (let x = x0; x < x0 + win; x++) {
      const i = y * w + x;
      if (masked[i] !== 1) continue;
      const f = feats(x, y);
      const g = grain(x, y);
      for (let c = 0; c < 3; c++) {
        let v = 0;
        for (let k = 0; k < f.length; k++) v += coef[c]![k]! * f[k]!;
        v += g;
        rgb[i * 3 + c] = Math.max(0, Math.min(255, Math.max(lo[c]! - SPECTRAL_CLAMP_MARGIN, Math.min(hi[c]! + SPECTRAL_CLAMP_MARGIN, v))));
      }
    }
  }
  // Stage 1.8 (V48 F1): tinh chỉnh chirp — lấp lại bằng sóng phẳng K=4 +
  // 1 atom chirp khi cổng giữ qua (maeRefined ≤ 0,9 × baseline). Không giữ
  // thì để nguyên phần lấp 1.7 (kể cả khi 1.7 chọn K=8).
  const ch = chirpletRefine(rgb, masked, w, h, a);
  if (ch) {
    a.diag.chirplet = ch.kept;
    a.diag.chirpletMaeRatio = ch.maePlanes > 0 ? ch.maeRefined / ch.maePlanes : Infinity;
    a.diag.chirpletMaeBestK = ch.maeBestK;
    a.diag.chirpletFx = ch.fx;
    a.diag.chirpletFy = ch.fy;
    a.diag.chirpletQ = ch.q;
    a.diag.chirpletRegFx = ch.regFx;
    a.diag.chirpletRegFy = ch.regFy;
    a.diag.chirpletRegQ = ch.regQ;
    a.diag.chirpletEvals = ch.evals;
    a.diag.chirpletMs = ch.ms;
    a.diag.chirpletRbf = ch.rbfSigma !== undefined;
    if (ch.kept && ch.coef) {
      const planes4 = freqs.slice(0, 4);
      const featsCh = (x: number, y: number): number[] => {
        const f = [1];
        for (const c of planes4) {
          const ph = 2 * Math.PI * (c.fx * x + c.fy * y);
          f.push(Math.cos(ph), Math.sin(ph));
        }
        const ph = 2 * Math.PI * (ch.fx * x + ch.fy * y) + 2 * Math.PI * ch.q * (x - ch.cx) * (y - ch.cy);
        f.push(Math.cos(ph), Math.sin(ph));
        // V50: đặc trưng RBF trơn (thứ tự khớp featsFull trong chirpletRefine).
        if (ch.rbfSigma) {
          const dx = x - ch.cx;
          const dy = y - ch.cy;
          f.push(Math.exp(-(dx * dx + dy * dy) / (2 * ch.rbfSigma * ch.rbfSigma)));
        }
        return f;
      };
      for (let y = y0; y < y0 + win; y++) {
        for (let x = x0; x < x0 + win; x++) {
          const i = y * w + x;
          if (masked[i] !== 1) continue;
          const f = featsCh(x, y);
          const g = grain(x, y);
          for (let c = 0; c < 3; c++) {
            let v = 0;
            for (let k = 0; k < f.length; k++) v += ch.coef[c]![k]! * f[k]!;
            v += g;
            rgb[i * 3 + c] = Math.max(0, Math.min(255, Math.max(lo[c]! - SPECTRAL_CLAMP_MARGIN, Math.min(hi[c]! + SPECTRAL_CLAMP_MARGIN, v))));
          }
        }
      }
    }
  }
  return a.diag;
}

/** Stage 2: exemplar patch synthesis (2 scale: thô 7×7 copy 5×5, mịn 5×5 copy 3×3). */
function patchSynthesis(
  filledRgb: Float32Array,
  workMasked: Uint8Array,
  ww: number,
  wh: number,
): Float32Array {
  const pScale = Math.min(1, MAX_PATCH_EDGE / Math.max(ww, wh));
  const pw = Math.max(1, Math.round(ww * pScale));
  const ph = Math.max(1, Math.round(wh * pScale));
  // Downscale RGB + mask về patch size (bilinear cho RGB, nearest cho mask).
  const pRgb = new Float32Array(pw * ph * 3);
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const gx = Math.min(ww - 1, Math.floor((x + 0.5) / pScale - 0.5));
      const gy = Math.min(wh - 1, Math.floor((y + 0.5) / pScale - 0.5));
      const si = (gy * ww + gx) * 3;
      const di = (y * pw + x) * 3;
      pRgb[di] = filledRgb[si]!;
      pRgb[di + 1] = filledRgb[si + 1]!;
      pRgb[di + 2] = filledRgb[si + 2]!;
    }
  }
  const pMasked = new Uint8Array(pw * ph);
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const gx = Math.min(ww - 1, Math.floor((x + 0.5) / pScale - 0.5));
      const gy = Math.min(wh - 1, Math.floor((y + 0.5) / pScale - 0.5));
      pMasked[y * pw + x] = workMasked[gy * ww + gx]!;
    }
  }
  dilate(pMasked, pw, ph, 1);
  const pKnown = new Uint8Array(pw * ph);
  for (let i = 0; i < pw * ph; i++) pKnown[i] = pMasked[i] === 1 ? 0 : 1;

  const outRgb = pRgb.slice();

  function patchPass(patchR: number, copyR: number, targetStride: number, candStrideMul: number): void {
    const candidates: number[] = [];
    const candStride = Math.max(1, Math.floor(Math.sqrt((pw * ph) / 900) * candStrideMul));
    for (let y = patchR; y < ph - patchR; y += candStride) {
      for (let x = patchR; x < pw - patchR; x += candStride) {
        const i = y * pw + x;
        if (pKnown[i] !== 1) continue;
        let ok = true;
        for (let dy = -patchR; dy <= patchR && ok; dy++) {
          for (let dx = -patchR; dx <= patchR; dx++) {
            if (pKnown[(y + dy) * pw + (x + dx)] !== 1) {
              ok = false;
              break;
            }
          }
        }
        if (ok) candidates.push(i);
      }
    }
    if (candidates.length <= 40) return;
    const targets: number[] = [];
    for (let i = 0; i < pw * ph; i++) if (pMasked[i] === 1) targets.push(i);
    for (let ti = 0; ti < targets.length; ti += targetStride) {
      const t = targets[ti]!;
      const tx = t % pw;
      const ty = Math.floor(t / pw);
      if (tx < patchR || ty < patchR || tx >= pw - patchR || ty >= ph - patchR) continue;
      let wsum = 0;
      for (let dy = -patchR; dy <= patchR; dy++) {
        for (let dx = -patchR; dx <= patchR; dx++) {
          wsum += pKnown[(ty + dy) * pw + (tx + dx)] === 1 ? 1 : 0.25;
        }
      }
      const limit0 = wsum || 1;
      let best = -1;
      let bestScore = Infinity;
      for (let ci = 0; ci < candidates.length; ci++) {
        const c = candidates[ci]!;
        const cx = c % pw;
        const cy = Math.floor(c / pw);
        let score = 0;
        let aborted = false;
        for (let dy = -patchR; dy <= patchR && !aborted; dy++) {
          for (let dx = -patchR; dx <= patchR; dx++) {
            const ti2 = (ty + dy) * pw + (tx + dx);
            const ci2 = (cy + dy) * pw + (cx + dx);
            const wt = pKnown[ti2] === 1 ? 1 : 0.25;
            const dr = outRgb[ti2 * 3]! - pRgb[ci2 * 3]!;
            const dg = outRgb[ti2 * 3 + 1]! - pRgb[ci2 * 3 + 1]!;
            const db = outRgb[ti2 * 3 + 2]! - pRgb[ci2 * 3 + 2]!;
            score += wt * (dr * dr + dg * dg + db * db);
            if (score > bestScore * limit0) {
              aborted = true;
              break;
            }
          }
        }
        if (aborted) continue;
        score /= limit0;
        if (score < bestScore) {
          bestScore = score;
          best = c;
        }
      }
      if (best < 0) continue;
      const bx = best % pw;
      const by = Math.floor(best / pw);
      for (let dy = -copyR; dy <= copyR; dy++) {
        for (let dx = -copyR; dx <= copyR; dx++) {
          const ti2 = (ty + dy) * pw + (tx + dx);
          const ci2 = (by + dy) * pw + (bx + dx);
          if (ti2 < 0 || ti2 >= pw * ph || ci2 < 0 || ci2 >= pw * ph) continue;
          if (pMasked[ti2] !== 1) continue;
          outRgb[ti2 * 3] = pRgb[ci2 * 3]!;
          outRgb[ti2 * 3 + 1] = pRgb[ci2 * 3 + 1]!;
          outRgb[ti2 * 3 + 2] = pRgb[ci2 * 3 + 2]!;
        }
      }
    }
  }

  patchPass(3, 2, 3, 1.5);
  patchPass(2, 1, 2, 1);
  return outRgb;
}

/**
 * Xoá vật thể bằng inpaint (diffusion + V44 stage 1.5 lấp theo hướng vân +
 * V45 stage 1.6 lấp theo chu kỳ pattern + V46 stage 1.7 lấp theo trường phổ
 * + patch synthesis), làm việc IN-PLACE trên img.data.
 * Không throw với strokes rỗng hoặc không có pixel cần lấp.
 * opts.skipPatch (VÒNG 42 F5): bỏ stage 2 patch synthesis, chỉ diffusion —
 * đủ cho hộp chữ nhỏ trên nền tương đối phẳng, nhanh hơn hẳn (đo ở
 * verify-v42-f5: full ~4.4s → diffusion-only ~vài chục ms trên 400×300);
 * mặc định false = giữ nguyên hành vi cũ cho mọi đường gọi khác.
 */
export function inpaintImageData(img: ImageData, strokes: InpaintStroke[], opts?: { skipPatch?: boolean }): void {
  const w = img.width;
  const h = img.height;
  if (!strokes.length || w <= 0 || h <= 0) return;

  const orig = new Uint8ClampedArray(img.data);

  // Mask gốc + dilate 2px (che viền halo).
  const fullMask = buildStrokeMask(w, h, strokes);
  dilate(fullMask, w, h, 2);
  let maskedCount = 0;
  for (let i = 0; i < fullMask.length; i++) if (fullMask[i] === 1) maskedCount++;
  if (maskedCount === 0) return;
  if (maskedCount > w * h - 200) return; // gần như cả ảnh bị xoá → không đủ mẫu

  // Work size (cap 512) + mask work.
  const scale = Math.min(1, MAX_DIFFUSION_EDGE / Math.max(w, h));
  const ww = Math.max(1, Math.round(w * scale));
  const wh = Math.max(1, Math.round(h * scale));
  const workRgb = downscaleRgb(img, ww, wh);
  const workMasked = buildStrokeMask(ww, wh, strokes);
  dilate(workMasked, ww, wh, 2);
  const known = new Uint8Array(ww * wh);
  for (let i = 0; i < ww * wh; i++) known[i] = workMasked[i] === 1 ? 0 : 1;

  // Stage 1: diffusion.
  diffusionFill(workRgb, known, workMasked, ww, wh);

  // Stage 1.5 (V44 F6): lấp theo hướng vân/sọc khi vành có hướng rõ —
  // nền trơn/không hướng thì hàm tự bỏ qua, giữ nguyên hành vi cũ.
  const orientation = directionalStructureFill(workRgb, workMasked, ww, wh);

  // Stage 1.6 (V45 F2): lấp theo chu kỳ pattern 2 chiều (caro/chấm đều)
  // khi vành KHÔNG có hướng vân rõ. Chỉ chạy khi stage 1.5 không bật —
  // sọc đã được lấp đúng pha ở 1.5, không chạy thêm 1.6.
  const periodic = orientation.directional
    ? { periodic: false, px: 0, py: 0, sigma: 0, errX: 0, errY: 0, err2d: 0 }
    : periodicPatternFill(workRgb, workMasked, ww, wh);

  // Stage 1.7 (V46 F1): lấp theo trường phổ (sóng phẳng toàn cục) khi vành
  // KHÔNG có hướng vân rõ và KHÔNG có chu kỳ lặp. Chỉ chạy khi 1.5 và 1.6
  // đều không bật — sọc/caro/chấm đã được lấp đúng pha ở trên.
  const spectral =
    orientation.directional || periodic.periodic
      ? { spectral: false, k: 0, ratio: 0, sigma: 0, maeSpec: 0, maePlane: 0 }
      : spectralFieldFill(workRgb, workMasked, ww, wh);

  // Stage 2: patch synthesis (bỏ qua khi vùng xoá quá lớn ở patch scale).
  // Ngoại lệ V44 F6: khi lấp theo hướng đã bật (directional=true — 3 cổng
  // rms/coherence/anisotropy đều qua, chỉ sọc/vân đều mới qua) thì BỎ patch
  // vì patch khớp theo context đã mờ sẽ ghi đè phần lấp đúng pha sọc (đo
  // thật: giữ patch thì sọc dọc vẫn 12,1/kênh như V43; bỏ patch thì xuống
  // ~1,5/kênh). Nền phức tạp/chấm/caro không qua cổng nên vẫn chạy patch
  // như cũ.
  // Ngoại lệ V45 F2: tương tự khi lấp theo chu kỳ đã bật (periodic=true) —
  // patch sẽ ghi đè phần lấp đúng pha caro/chấm.
  // Ngoại lệ V46 F1: tương tự khi lấp theo trường phổ đã bật (spectral=true) —
  // patch sẽ ghi đè phần lấp theo sóng phẳng của nền phức tạp.
  const skipPatchForStripe = orientation.directional || periodic.periodic || spectral.spectral;
  const pScale = Math.min(1, MAX_PATCH_EDGE / Math.max(ww, wh));
  const pw = Math.max(1, Math.round(ww * pScale));
  const ph = Math.max(1, Math.round(wh * pScale));
  let patchMaskedCount = 0;
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const gx = Math.min(ww - 1, Math.floor((x + 0.5) / pScale - 0.5));
      const gy = Math.min(wh - 1, Math.floor((y + 0.5) / pScale - 0.5));
      if (workMasked[gy * ww + gx] === 1) patchMaskedCount++;
    }
  }
  let resultRgb: Float32Array;
  let resultW = ww;
  let resultH = wh;
  if (patchMaskedCount <= MAX_PATCH_MASKED && !opts?.skipPatch && !skipPatchForStripe) {
    resultRgb = patchSynthesis(workRgb, workMasked, ww, wh);
    resultW = pw;
    resultH = ph;
  } else {
    resultRgb = workRgb;
  }

  // Composite về full size với mask đã feather.
  upscaleRgbToImageData(resultRgb, resultW, resultH, img);
  const filled = new Uint8ClampedArray(img.data);
  const maskF = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) maskF[i] = fullMask[i]!;
  const blurPx = Math.max(2, Math.round(Math.min(w, h) * 0.004));
  const feathered = blurMaskFloat(maskF, w, h, blurPx);
  const d = img.data;
  for (let i = 0; i < w * h; i++) {
    const f = feathered[i]!;
    const o = i * 4;
    d[o] = orig[o]! * (1 - f) + filled[o]! * f;
    d[o + 1] = orig[o + 1]! * (1 - f) + filled[o + 1]! * f;
    d[o + 2] = orig[o + 2]! * (1 - f) + filled[o + 2]! * f;
    d[o + 3] = 255;
  }
}

/* ── VÒNG 20 (D13): inpaint chunk/async — xem ghi chú ở inpaintImageDataAsync ── */

/** Nhường event loop 1 lượt để UI (progress bar, kéo cọ) không bị chặn. */
function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export interface InpaintProgress {
  stage: 'diffusion' | 'patch' | 'composite';
  percent: number; // 0..100 toàn cục
  label: string;
}

/** Stage 1 async: onion-peel diffusion — như diffusionFill nhưng yield
 *  sau mỗi lớp biên để UI cập nhật tiến trình, không chặn main thread. */
async function diffusionFillAsync(
  rgb: Float32Array,
  known: Uint8Array,
  masked: Uint8Array,
  w: number,
  h: number,
  onLayer?: (done: number, total: number) => Promise<void>,
): Promise<void> {
  const hasKnownNeighbour = (x: number, y: number): boolean => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (known[ny * w + nx] === 1) return true;
      }
    }
    return false;
  };
  let frontier: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (masked[i] === 1 && hasKnownNeighbour(x, y)) frontier.push(i);
    }
  }
  const queued = new Uint8Array(w * h);
  for (const i of frontier) queued[i] = 1;
  let guard = 0;
  let layer = 0;
  while (frontier.length > 0 && guard++ < w + h + 4) {
    const next: number[] = [];
    for (const i of frontier) {
      queued[i] = 0;
      const x = i % w;
      const y = Math.floor(i / w);
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (known[j] === 1) {
            sr += rgb[j * 3]!;
            sg += rgb[j * 3 + 1]!;
            sb += rgb[j * 3 + 2]!;
            cnt++;
          }
        }
      }
      if (cnt === 0) {
        next.push(i);
        continue;
      }
      const g = grain(x, y);
      rgb[i * 3] = sr / cnt + g;
      rgb[i * 3 + 1] = sg / cnt + g;
      rgb[i * 3 + 2] = sb / cnt + g;
      known[i] = 1;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (masked[j] === 1 && known[j] === 0 && queued[j] === 0) {
            next.push(j);
            queued[j] = 1;
          }
        }
      }
    }
    frontier = next;
    layer++;
    if (onLayer) await onLayer(layer, guard);
    else await tick();
  }
}

/** Stage 2 async: exemplar patch synthesis — như patchSynthesis nhưng
 *  yield sau mỗi 32 target để UI cập nhật tiến trình. */
async function patchSynthesisAsync(
  filledRgb: Float32Array,
  workMasked: Uint8Array,
  ww: number,
  wh: number,
  onBatch?: (done: number, total: number) => Promise<void>,
): Promise<Float32Array> {
  const pScale = Math.min(1, MAX_PATCH_EDGE / Math.max(ww, wh));
  const pw = Math.max(1, Math.round(ww * pScale));
  const ph = Math.max(1, Math.round(wh * pScale));
  const pRgb = new Float32Array(pw * ph * 3);
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const gx = Math.min(ww - 1, Math.floor((x + 0.5) / pScale - 0.5));
      const gy = Math.min(wh - 1, Math.floor((y + 0.5) / pScale - 0.5));
      const si = (gy * ww + gx) * 3;
      const di = (y * pw + x) * 3;
      pRgb[di] = filledRgb[si]!;
      pRgb[di + 1] = filledRgb[si + 1]!;
      pRgb[di + 2] = filledRgb[si + 2]!;
    }
  }
  const pMasked = new Uint8Array(pw * ph);
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const gx = Math.min(ww - 1, Math.floor((x + 0.5) / pScale - 0.5));
      const gy = Math.min(wh - 1, Math.floor((y + 0.5) / pScale - 0.5));
      pMasked[y * pw + x] = workMasked[gy * ww + gx]!;
    }
  }
  dilate(pMasked, pw, ph, 1);
  const pKnown = new Uint8Array(pw * ph);
  for (let i = 0; i < pw * ph; i++) pKnown[i] = pMasked[i] === 1 ? 0 : 1;

  const outRgb = pRgb.slice();

  async function patchPass(patchR: number, copyR: number, targetStride: number, candStrideMul: number): Promise<void> {
    const candidates: number[] = [];
    const candStride = Math.max(1, Math.floor(Math.sqrt((pw * ph) / 900) * candStrideMul));
    for (let y = patchR; y < ph - patchR; y += candStride) {
      for (let x = patchR; x < pw - patchR; x += candStride) {
        const i = y * pw + x;
        if (pKnown[i] !== 1) continue;
        let ok = true;
        for (let dy = -patchR; dy <= patchR && ok; dy++) {
          for (let dx = -patchR; dx <= patchR; dx++) {
            if (pKnown[(y + dy) * pw + (x + dx)] !== 1) {
              ok = false;
              break;
            }
          }
        }
        if (ok) candidates.push(i);
      }
    }
    if (candidates.length <= 40) return;
    const targets: number[] = [];
    for (let i = 0; i < pw * ph; i++) if (pMasked[i] === 1) targets.push(i);
    for (let ti = 0; ti < targets.length; ti += targetStride) {
      const t = targets[ti]!;
      const tx = t % pw;
      const ty = Math.floor(t / pw);
      if (tx < patchR || ty < patchR || tx >= pw - patchR || ty >= ph - patchR) continue;
      let wsum = 0;
      for (let dy = -patchR; dy <= patchR; dy++) {
        for (let dx = -patchR; dx <= patchR; dx++) {
          wsum += pKnown[(ty + dy) * pw + (tx + dx)] === 1 ? 1 : 0.25;
        }
      }
      const limit0 = wsum || 1;
      let best = -1;
      let bestScore = Infinity;
      for (let ci = 0; ci < candidates.length; ci++) {
        const c = candidates[ci]!;
        const cx = c % pw;
        const cy = Math.floor(c / pw);
        let score = 0;
        let aborted = false;
        for (let dy = -patchR; dy <= patchR && !aborted; dy++) {
          for (let dx = -patchR; dx <= patchR; dx++) {
            const ti2 = (ty + dy) * pw + (tx + dx);
            const ci2 = (cy + dy) * pw + (cx + dx);
            const wt = pKnown[ti2] === 1 ? 1 : 0.25;
            const dr = outRgb[ti2 * 3]! - pRgb[ci2 * 3]!;
            const dg = outRgb[ti2 * 3 + 1]! - pRgb[ci2 * 3 + 1]!;
            const db = outRgb[ti2 * 3 + 2]! - pRgb[ci2 * 3 + 2]!;
            score += wt * (dr * dr + dg * dg + db * db);
            if (score > bestScore * limit0) {
              aborted = true;
              break;
            }
          }
        }
        if (aborted) continue;
        score /= limit0;
        if (score < bestScore) {
          bestScore = score;
          best = c;
        }
      }
      if (best < 0) continue;
      const bx = best % pw;
      const by = Math.floor(best / pw);
      for (let dy = -copyR; dy <= copyR; dy++) {
        for (let dx = -copyR; dx <= copyR; dx++) {
          const ti2 = (ty + dy) * pw + (tx + dx);
          const ci2 = (by + dy) * pw + (bx + dx);
          if (ti2 < 0 || ti2 >= pw * ph || ci2 < 0 || ci2 >= pw * ph) continue;
          if (pMasked[ti2] !== 1) continue;
          outRgb[ti2 * 3] = pRgb[ci2 * 3]!;
          outRgb[ti2 * 3 + 1] = pRgb[ci2 * 3 + 1]!;
          outRgb[ti2 * 3 + 2] = pRgb[ci2 * 3 + 2]!;
        }
      }
      if (onBatch && ti % 32 === 0) await onBatch(ti, targets.length);
    }
  }

  await patchPass(3, 2, 3, 1.5);
  await patchPass(2, 1, 2, 1);
  return outRgb;
}

/**
 * VÒNG 20 (D13): xoá vật thể bằng inpaint 2 giai đoạn, CHUNK/ASYNC —
 * cùng thuật toán + cùng cap với inpaintImageData (đồng bộ) nhưng yield
 * về event loop giữa các lớp/target để progress bar sống và kéo cọ
 * không chặn main thread. Kết quả pixel phải giống hệt bản đồng bộ
 * (cùng grain xác định, cùng thứ tự duyệt) — kiểm chứng trong verify-v20.
 * onProgress nhận percent tăng dần 0..100; lần cuối luôn là 100.
 */
export async function inpaintImageDataAsync(
  img: ImageData,
  strokes: InpaintStroke[],
  onProgress?: (p: InpaintProgress) => void,
): Promise<void> {
  const report = (stage: InpaintProgress['stage'], percent: number, label: string) => {
    // VÒNG 20: percent không bao giờ đi lùi (patch có 2 lượt, lượt sau bắt
    // đầu lại từ 0 — progress bar chỉ được tăng).
    const p = Math.max(lastReported, Math.min(100, Math.round(percent)));
    lastReported = p;
    onProgress?.({ stage, percent: p, label });
  };
  let lastReported = 0;
  const w = img.width;
  const h = img.height;
  if (!strokes.length || w <= 0 || h <= 0) {
    report('composite', 100, 'Xong');
    return;
  }
  const orig = new Uint8ClampedArray(img.data);
  const fullMask = buildStrokeMask(w, h, strokes);
  dilate(fullMask, w, h, 2);
  let maskedCount = 0;
  for (let i = 0; i < fullMask.length; i++) if (fullMask[i] === 1) maskedCount++;
  if (maskedCount === 0 || maskedCount > w * h - 200) {
    report('composite', 100, 'Xong');
    return;
  }
  const scale = Math.min(1, MAX_DIFFUSION_EDGE / Math.max(w, h));
  const ww = Math.max(1, Math.round(w * scale));
  const wh = Math.max(1, Math.round(h * scale));
  const workRgb = downscaleRgb(img, ww, wh);
  const workMasked = buildStrokeMask(ww, wh, strokes);
  dilate(workMasked, ww, wh, 2);
  const known = new Uint8Array(ww * wh);
  for (let i = 0; i < ww * wh; i++) known[i] = workMasked[i] === 1 ? 0 : 1;

  // Stage 1: diffusion 0..55%.
  report('diffusion', 0, 'Đang lấp vùng xoá (khuếch tán)…');
  const totalLayers = Math.max(1, Math.ceil(Math.sqrt(maskedCount)));
  await diffusionFillAsync(workRgb, known, workMasked, ww, wh, async (layer) => {
    report('diffusion', Math.min(55, (layer / totalLayers) * 55), 'Đang lấp vùng xoá (khuếch tán)…');
    await tick();
  });
  report('diffusion', 55, 'Đã lấp xong (khuếch tán)');

  // Stage 1.5 (V44 F6): lấp theo hướng vân/sọc khi vành có hướng rõ.
  const orientation = directionalStructureFill(workRgb, workMasked, ww, wh);
  const skipPatchForStripe = orientation.directional;

  // Stage 1.6 (V45 F2): lấp theo chu kỳ pattern 2 chiều khi 1.5 không bật.
  const periodic = orientation.directional
    ? { periodic: false, px: 0, py: 0, sigma: 0, errX: 0, errY: 0, err2d: 0 }
    : periodicPatternFill(workRgb, workMasked, ww, wh);
  const skipPatchForPattern = skipPatchForStripe || periodic.periodic;

  // Stage 1.7 (V46 F1): lấp theo trường phổ khi 1.5 và 1.6 đều không bật.
  const spectral =
    orientation.directional || periodic.periodic
      ? { spectral: false, k: 0, ratio: 0, sigma: 0, maeSpec: 0, maePlane: 0 }
      : spectralFieldFill(workRgb, workMasked, ww, wh);
  const skipPatchForSpectral = skipPatchForPattern || spectral.spectral;

  // Stage 2: patch synthesis 55..90% (bỏ qua khi vùng xoá quá lớn).
  const pScale = Math.min(1, MAX_PATCH_EDGE / Math.max(ww, wh));
  const pw = Math.max(1, Math.round(ww * pScale));
  const ph = Math.max(1, Math.round(wh * pScale));
  let patchMaskedCount = 0;
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const gx = Math.min(ww - 1, Math.floor((x + 0.5) / pScale - 0.5));
      const gy = Math.min(wh - 1, Math.floor((y + 0.5) / pScale - 0.5));
      if (workMasked[gy * ww + gx] === 1) patchMaskedCount++;
    }
  }
  let resultRgb: Float32Array;
  let resultW = ww;
  let resultH = wh;
  if (patchMaskedCount <= MAX_PATCH_MASKED && !skipPatchForSpectral) {
    report('patch', 55, 'Đang tổng hợp vân nền…');
    resultRgb = await patchSynthesisAsync(workRgb, workMasked, ww, wh, async (done, total) => {
      report('patch', 55 + Math.min(35, (done / Math.max(1, total)) * 35), 'Đang tổng hợp vân nền…');
      await tick();
    });
    resultW = pw;
    resultH = ph;
    report('patch', 90, 'Đã tổng hợp vân xong');
  } else {
    resultRgb = workRgb;
    report('patch', 90, skipPatchForStripe ? 'Vân sọc đều — giữ phần lấp theo hướng vân' : periodic.periodic ? 'Pattern lặp đều — giữ phần lấp theo chu kỳ' : spectral.spectral ? 'Nền phức tạp có sóng đều — giữ phần lấp theo trường phổ' : 'Vùng xoá lớn — bỏ qua tổng hợp vân');
  }

  // Composite về full size với mask đã feather 90..100%.
  report('composite', 92, 'Đang ghép vào ảnh…');
  upscaleRgbToImageData(resultRgb, resultW, resultH, img);
  const filled = new Uint8ClampedArray(img.data);
  const maskF = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) maskF[i] = fullMask[i]!;
  const blurPx = Math.max(2, Math.round(Math.min(w, h) * 0.004));
  const feathered = blurMaskFloat(maskF, w, h, blurPx);
  const d = img.data;
  for (let i = 0; i < w * h; i++) {
    const f = feathered[i]!;
    const o = i * 4;
    d[o] = orig[o]! * (1 - f) + filled[o]! * f;
    d[o + 1] = orig[o + 1]! * (1 - f) + filled[o + 1]! * f;
    d[o + 2] = orig[o + 2]! * (1 - f) + filled[o + 2]! * f;
    d[o + 3] = 255;
  }
  report('composite', 100, 'Xong');
}
