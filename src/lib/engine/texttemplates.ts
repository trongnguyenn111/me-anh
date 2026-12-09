/* Vòng 12 — Mẫu chữ (port từ ref engine/overlay.ts phần text).
 * Bản nháp: gpt-6.2-astra qua FreeLLMAPI (crew run 20261207-184750), đã rà soát.
 */
export type TextTemplateId = 'magazine' | 'polaroid' | 'retro';

export interface TextTemplate {
  id: TextTemplateId;
  label: string;
  hint: string;
}

export const TEXT_TEMPLATES: TextTemplate[] = [
  {
    id: 'magazine',
    label: 'Bìa tạp chí',
    hint: 'Tiêu đề lớn + phụ đề, đặt ở phía trên ảnh',
  },
  {
    id: 'polaroid',
    label: 'Khung Polaroid',
    hint: 'Khung trắng + dòng chú thích bên dưới',
  },
  {
    id: 'retro',
    label: 'Dấu thời gian Retro',
    hint: 'Ngày/giờ kiểu máy ảnh phim ở góc ảnh',
  },
];

export interface FontOption {
  id: string;
  label: string;
  family: string;
}

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'sans',
    label: 'Hiện đại',
    family: 'Arial, Helvetica, sans-serif',
  },
  {
    // V43 (F3): Be Vietnam Pro — đã đo thật bằng headless Chromium:
    // document.fonts.check(...) = true, chữ Ế vẽ ra pixel thật (dấu mũ +
    // sắc hiện, không tofu).
    // V44 (F5): font này ĐÃ BUNDLE OFFLINE — 2 weight 400/700 (subset
    // vietnamese + latin) nằm trong public/fonts/, khai báo @font-face
    // local trong src/index.css (SIL OFL 1.1, xem public/fonts/OFL.txt).
    // Thay chữ dùng đúng 2 weight này nên vẽ đúng dấu tiếng Việt cả khi
    // không mạng; các weight 300/500/600 của giao diện vẫn cần mạng.
    // V45 (F6): bundle THÊM 300/500/600 — giờ cả 5 weight 300–700 của
    // Be Vietnam Pro đều offline; Thay chữ cho chọn độ đậm
    // (textreplace.ts TEXT_WEIGHT_OPTIONS) và vẽ bằng đúng weight đó.
    // V46 (F4): bundle THÊM weight 900 — giờ cả 6 weight 300–900 đều
    // offline (mẫu 'magazine' vẽ tiêu đề bằng `900 ...px`); Thay chữ
    // cho chọn thêm 'Rất đậm 900'.
    // V47 (F4): bundle THÊM subset latin-ext cho cả 6 weight — giờ cả 3
    // subset latin/vietnamese/latin-ext đều offline (18 file), chữ
    // Pháp/Đức (Élève, naïve, façade, Größe) và chữ Ba Lan/Séc
    // (Žluťoučký, Łódź, Škoda — ký tự latin-ext thật U+0100+) vẽ đúng
    // bằng font này cả khi không mạng (xem @font-face latin-ext trong
    // src/index.css).
    id: 'bevn',
    label: 'Be Vietnam Pro',
    family: "'Be Vietnam Pro', Arial, Helvetica, sans-serif",
  },
  {
    id: 'serif',
    label: 'Tạp chí',
    family: "Georgia, 'Times New Roman', serif",
  },
  {
    id: 'mono',
    label: 'Máy đánh chữ',
    family: "'Courier New', Courier, monospace",
  },
];

export interface TextItem {
  id: string;
  template: TextTemplateId;
  text: string;
  subtext: string;
  x: number;
  y: number;
  size: number;
  color: string;
  font: string;
}

export interface TextTemplateDefault {
  text: string;
  subtext: string;
  x: number;
  y: number;
  size: number;
}

export function fontFamily(id: string): string {
  return FONT_OPTIONS.find((option) => option.id === id)?.family
    ?? FONT_OPTIONS[0].family;
}

export function drawTextItem(
  ctx: CanvasRenderingContext2D,
  t: TextItem,
  w: number,
  h: number,
): void {
  const sizePx = t.size * w;
  const family = fontFamily(t.font);
  const x = t.x * w;
  const y = t.y * h;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = t.color;

  switch (t.template) {
    case 'magazine': {
      ctx.font = `900 ${sizePx}px ${family}`;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = sizePx * 0.12;
      ctx.fillText(t.text.toUpperCase(), x, y, w * 0.94);

      if (t.subtext) {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.font = `500 ${sizePx * 0.34}px ${family}`;
        ctx.fillText(t.subtext, x, y + sizePx * 0.85, w * 0.9);
      }
      break;
    }

    case 'polaroid': {
      const frameWidth = w * 0.62;
      const frameHeight = frameWidth * 1.02;
      const frameX = x - frameWidth / 2;
      const frameY = y - frameHeight / 2;
      const inset = frameWidth * 0.05;
      const imageHeight = frameHeight * 0.78;

      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = Math.max(2, sizePx * 0.12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(frameX, frameY, frameWidth, frameHeight);

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(
        frameX + inset,
        frameY + inset,
        frameWidth - inset * 2,
        imageHeight,
      );

      ctx.fillStyle = t.color;
      ctx.font = `600 ${sizePx * 0.55}px ${family}`;
      ctx.fillText(
        t.text,
        x,
        frameY + imageHeight + sizePx * 0.38,
        frameWidth * 0.9,
      );

      if (t.subtext) {
        ctx.fillStyle = '#71717A';
        ctx.font = `400 ${sizePx * 0.36}px ${family}`;
        ctx.fillText(
          t.subtext,
          x,
          frameY + imageHeight + sizePx * 0.38 + sizePx * 0.55,
          frameWidth * 0.9,
        );
      }
      break;
    }

    case 'retro': {
      ctx.textAlign = 'right';
      ctx.font = `700 ${sizePx * 0.62}px ${family}`;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = sizePx * 0.12;
      ctx.fillText(t.text, x, y, w * 0.94);

      if (t.subtext) {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.font = `400 ${sizePx * 0.42}px ${family}`;
        ctx.fillText(t.subtext, x, y + sizePx * 0.62, w * 0.9);
      }
      break;
    }
  }

  ctx.restore();
}

export function textTemplateDefault(
  template: TextTemplateId,
): TextTemplateDefault {
  switch (template) {
    case 'magazine':
      return {
        text: 'MÊ ẢNH',
        subtext: 'Số đặc biệt',
        x: 0.5,
        y: 0.18,
        size: 0.09,
      };

    case 'polaroid':
      return {
        text: 'Kỉ niệm đẹp',
        subtext: '',
        x: 0.5,
        y: 0.5,
        size: 0.075,
      };

    case 'retro': {
      const now = new Date();
      const pad = (value: number): string => String(value).padStart(2, '0');
      const text = [
        `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`,
        `${pad(now.getHours())}:${pad(now.getMinutes())}`,
      ].join(' ');

      return {
        text,
        subtext: '',
        x: 0.92,
        y: 0.9,
        size: 0.055,
      };
    }
  }
}
