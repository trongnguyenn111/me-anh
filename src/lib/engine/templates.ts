/* Vòng 11 — Templates (port từ ref engine/viral/templates.ts).
 * Bản nháp: gpt-6.2-astra qua FreeLLMAPI (crew run 20261207-182146), đã rà soát.
 */
export type TemplateId = 'magazine' | 'filmstrip' | 'polaroid' | 'card';

export interface TemplateDefinition {
  id: TemplateId;
  label: string;
  desc: string;
}

export const TEMPLATE_DEFS: TemplateDefinition[] = [
  {
    id: 'magazine',
    label: 'Bìa tạp chí thời trang',
    desc: 'Tên tạp chí + dòng tít lớn',
  },
  {
    id: 'filmstrip',
    label: 'Cuộn phim Film Strip',
    desc: '3 ô ảnh + lỗ răng cưa',
  },
  {
    id: 'polaroid',
    label: 'Khung Polaroid viết tay',
    desc: 'Viền trắng + chữ tay',
  },
  {
    id: 'card',
    label: 'Thẻ bài bo góc',
    desc: 'Bo tròn, viền mảnh, caption',
  },
];

export interface TemplateOptions {
  magazineTitle: string;
  caption: string;
  accent: string;
}

export const DEFAULT_TEMPLATE_OPTIONS: TemplateOptions = {
  magazineTitle: 'MÊ ẢNH',
  caption: '',
  accent: '#E11D48',
};

/** Vẽ đường bao chữ nhật bo góc, tương thích với Canvas API cũ. */
export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));

  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCoverFit(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  if (source.width <= 0 || source.height <= 0 || width <= 0 || height <= 0) {
    return;
  }

  const scale = Math.max(width / source.width, height / source.height);
  const cropWidth = width / scale;
  const cropHeight = height / scale;
  const cropX = (source.width - cropWidth) / 2;
  const cropY = (source.height - cropHeight) / 2;

  ctx.drawImage(
    source,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    x,
    y,
    width,
    height,
  );
}

function drawMagazine(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  width: number,
  height: number,
  opts: TemplateOptions,
): void {
  drawCoverFit(ctx, source, 0, 0, width, height);

  const titleSize = Math.max(1, width * 0.11);
  const padding = width * 0.055;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `bold ${titleSize}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = width * 0.018;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = height * 0.006;
  ctx.fillText(opts.magazineTitle.toUpperCase(), width / 2, height * 0.045, width * 0.88);
  ctx.restore();

  const titleY = height * 0.045;
  const titleHeight = Math.min(titleSize * 1.2, height * 0.14);

  ctx.save();
  ctx.strokeStyle = opts.accent;
  ctx.lineWidth = Math.max(1, width * 0.004);
  ctx.beginPath();
  ctx.moveTo(padding, titleY + titleHeight);
  ctx.lineTo(width - padding, titleY + titleHeight);
  ctx.stroke();

  const tagX = padding;
  const tagY = titleY + titleHeight + height * 0.025;
  const tagHeight = height * 0.045;
  const tagPadding = width * 0.018;
  ctx.font = `bold ${Math.max(1, width * 0.022)}px Arial, sans-serif`;
  const tagWidth = ctx.measureText('SỐ ĐẶC BIỆT').width + tagPadding * 2;

  ctx.fillStyle = opts.accent;
  ctx.fillRect(tagX, tagY, tagWidth, tagHeight);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SỐ ĐẶC BIỆT', tagX + tagPadding, tagY + tagHeight / 2);

  if (opts.caption.trim()) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.font = `bold ${Math.max(1, width * 0.045)}px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = width * 0.015;
    ctx.fillText(opts.caption, width / 2, height - height * 0.045, width * 0.88);
  }
  ctx.restore();
}

function drawFilmstrip(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  width: number,
  height: number,
): void {
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, width, height);

  const sideMargin = width * 0.13;
  const topMargin = height * 0.055;
  const bottomMargin = height * 0.055;
  const gap = height * 0.025;
  const frameWidth = width - sideMargin * 2;
  const frameHeight = (height - topMargin - bottomMargin - gap * 2) / 3;
  const sliceHeight = source.height / 3;

  for (let index = 0; index < 3; index += 1) {
    const frameY = topMargin + index * (frameHeight + gap);
    const sourceY = index * sliceHeight;

    if (source.width > 0 && source.height > 0) {
      ctx.drawImage(
        source,
        0,
        sourceY,
        source.width,
        sliceHeight,
        sideMargin,
        frameY,
        frameWidth,
        frameHeight,
      );
    }
  }

  const holeSize = Math.min(width * 0.055, height * 0.035);
  const holeRadius = holeSize * 0.28;
  const holeGap = holeSize * 0.55;
  const columns = 2;
  const rows = Math.max(
    1,
    Math.floor((height - topMargin - bottomMargin + holeGap) / (holeSize + holeGap)),
  );
  const rowSpan = (rows - 1) * (holeSize + holeGap);
  const firstHoleY = (height - rowSpan - holeSize) / 2;

  ctx.fillStyle = '#EDEDED';
  for (let row = 0; row < rows; row += 1) {
    const holeY = firstHoleY + row * (holeSize + holeGap);
    for (let column = 0; column < columns; column += 1) {
      const holeX = column === 0 ? width * 0.035 : width - width * 0.035 - holeSize;
      roundRect(ctx, holeX, holeY, holeSize, holeSize, holeRadius);
      ctx.fill();
    }
  }
}

function drawPolaroid(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  width: number,
  height: number,
  opts: TemplateOptions,
): void {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const border = width * 0.055;
  const bottomBand = height * 0.16;
  const imageX = border;
  const imageY = border;
  const imageWidth = width - border * 2;
  const imageHeight = height - border - bottomBand;

  drawCoverFit(ctx, source, imageX, imageY, imageWidth, imageHeight);

  ctx.save();
  ctx.fillStyle = opts.caption.trim() ? '#222222' : '#B8B8B8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic ${Math.max(1, width * 0.047)}px "Segoe Print", "Comic Sans MS", cursive`;
  ctx.fillText(
    opts.caption.trim() || 'kỉ niệm đẹp ♡',
    width / 2,
    imageY + imageHeight + bottomBand / 2,
    imageWidth * 0.92,
  );
  ctx.restore();
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  width: number,
  height: number,
  opts: TemplateOptions,
): void {
  const radius = Math.min(width, height) * 0.06;

  ctx.save();
  roundRect(ctx, 0, 0, width, height, radius);
  ctx.clip();
  drawCoverFit(ctx, source, 0, 0, width, height);

  ctx.strokeStyle = opts.accent;
  ctx.lineWidth = Math.max(1, Math.min(width, height) * 0.012);
  roundRect(
    ctx,
    ctx.lineWidth,
    ctx.lineWidth,
    width - ctx.lineWidth * 2,
    height - ctx.lineWidth * 2,
    Math.max(0, radius - ctx.lineWidth),
  );
  ctx.stroke();

  if (opts.caption.trim()) {
    const fontSize = Math.max(1, width * 0.04);
    const chipHeight = fontSize * 1.8;
    const chipWidth = Math.min(width * 0.82, width * 0.08 + opts.caption.length * fontSize * 0.55);
    const chipX = (width - chipWidth) / 2;
    const chipY = height - chipHeight - height * 0.07;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    roundRect(ctx, chipX, chipY, chipWidth, chipHeight, chipHeight / 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `${fontSize}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.caption, width / 2, chipY + chipHeight / 2, chipWidth * 0.88);
  }

  ctx.restore();
}

/** Vẽ template lên canvas đích, giữ nguyên kích thước canvas. */
export function drawTemplate(
  target: HTMLCanvasElement,
  source: HTMLCanvasElement,
  templateId: TemplateId | null,
  opts: TemplateOptions,
): void {
  if (templateId === null) {
    return;
  }

  const ctx = target.getContext('2d');
  if (!ctx || target.width <= 0 || target.height <= 0) {
    return;
  }

  const { width, height } = target;

  switch (templateId) {
    case 'magazine':
      drawMagazine(ctx, source, width, height, opts);
      break;
    case 'filmstrip':
      drawFilmstrip(ctx, source, width, height);
      break;
    case 'polaroid':
      drawPolaroid(ctx, source, width, height, opts);
      break;
    case 'card':
      drawCard(ctx, source, width, height, opts);
      break;
  }
}
