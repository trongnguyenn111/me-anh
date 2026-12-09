/* Vòng 11 — Màn hình Ghép ảnh: collage 10 layout + stitcher + nền + templates.
 * Bản nháp: gpt-6.2-astra qua FreeLLMAPI (crew run 20261207-182349), đã rà soát + sửa (thumbnail grid, kiểu layout/ratio).
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ImagePlus, Loader2, X } from 'lucide-react';
import { COLLAGE_LAYOUTS } from '../lib/engine/presets';
import {
  collageSize,
  renderCollage,
  COLLAGE_RATIOS,
  COLLAGE_BG_SOLIDS,
  COLLAGE_BG_PATTERNS,
} from '../lib/engine/collage';
import { renderStitch } from '../lib/engine/stitch';
import type { CollageLayoutId, CollageRatioId } from '../lib/engine/collage';
import {
  TEMPLATE_DEFS,
  drawTemplate,
  DEFAULT_TEMPLATE_OPTIONS,
  type TemplateId,
} from '../lib/engine/templates';
import { loadImageFromFile } from '../lib/image';

type Mode = 'collage' | 'stitch';
type StitchDirection = 'vertical' | 'horizontal';

const STITCH_BACKGROUNDS = [
  '#FFFFFF',
  '#FFF1F2',
  '#FEF3C7',
  '#ECFDF5',
  '#EFF6FF',
  '#18181B',
];

const ACCENT_COLORS = ['#E11D48', '#2563EB', '#059669', '#D97706'];

export default function Collage({
  onDone,
  onBack,
}: {
  onDone: (canvas: HTMLCanvasElement) => void;
  onBack: () => void;
}) {
  const [images, setImages] = useState<HTMLImageElement[]>([]);
  const [mode, setMode] = useState<Mode>('collage');
  const [layoutId, setLayoutId] = useState<CollageLayoutId>((COLLAGE_LAYOUTS[0]?.id as CollageLayoutId) ?? '4');
  const [ratioKey, setRatioKey] = useState<CollageRatioId>('1:1');
  const [collageBg, setCollageBg] = useState(COLLAGE_BG_SOLIDS[0]?.id ?? '#FFF1F2');
  const [spacing, setSpacing] = useState(12);
  const [radius, setRadius] = useState(10);
  const [stitchDirection, setStitchDirection] =
    useState<StitchDirection>('vertical');
  const [stitchBg, setStitchBg] = useState(STITCH_BACKGROUNDS[0]);
  const [templateId, setTemplateId] = useState<TemplateId | null>(null);
  const [magazineTitle, setMagazineTitle] = useState(
    DEFAULT_TEMPLATE_OPTIONS.magazineTitle,
  );
  const [caption, setCaption] = useState(DEFAULT_TEMPLATE_OPTIONS.caption);
  const [accent, setAccent] = useState(DEFAULT_TEMPLATE_OPTIONS.accent);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const layout =
    COLLAGE_LAYOUTS.find((item) => item.id === layoutId) ?? COLLAGE_LAYOUTS[0];

  useEffect(() => {
    let cancelled = false;

    const compose = async (): Promise<HTMLCanvasElement | null> => {
      if (mode === 'stitch') {
        if (images.length < 2) return null;
        return renderStitch(images, {
          direction: stitchDirection,
          gap: spacing,
          bg: stitchBg,
          radius,
        });
      }

      if (!layout) return null;

      const canvas = document.createElement('canvas');
      const size = collageSize(ratioKey);
      canvas.width = size.w;
      canvas.height = size.h;
      renderCollage(
        canvas,
        {
          layoutId,
          ratio: ratioKey,
          spacing,
          radius,
          bg: collageBg,
        },
        images,
      );
      return canvas;
    };

    void compose().then((source) => {
      if (cancelled) return;

      if (!source) {
        setPreview('');
        return;
      }

      if (!templateId) {
        setPreview(source.toDataURL('image/jpeg', 0.8));
        return;
      }

      const output = document.createElement('canvas');
      output.width = source.width;
      output.height = source.height;

      const context = output.getContext('2d');
      if (!context) {
        setPreview('');
        return;
      }

      context.drawImage(source, 0, 0);
      drawTemplate(output, source, templateId, {
        magazineTitle,
        caption,
        accent,
      });

      if (!cancelled) setPreview(output.toDataURL('image/jpeg', 0.8));
    });

    return () => {
      cancelled = true;
    };
  }, [
    images,
    mode,
    layoutId,
    ratioKey,
    collageBg,
    spacing,
    radius,
    stitchDirection,
    stitchBg,
    templateId,
    magazineTitle,
    caption,
    accent,
    layout,
  ]);

  const addFiles = async (files: FileList) => {
    const remaining = Math.max(0, 6 - images.length);
    if (remaining === 0) return;

    setBusy(true);
    const selected = Array.from(files).slice(0, remaining);
    const loaded = await Promise.all(
      selected.map(async (file) => {
        try {
          return await loadImageFromFile(file);
        } catch {
          return null;
        }
      }),
    );

    setImages((current) => [
      ...current,
      ...loaded.filter((image): image is HTMLImageElement => image !== null).slice(
        0,
        Math.max(0, 6 - current.length),
      ),
    ]);
    setBusy(false);
  };

  const finish = async () => {
    if (images.length === 0) return;
    setBusy(true);

    let source: HTMLCanvasElement | null = null;
    if (mode === 'stitch') {
      source = await renderStitch(images, {
        direction: stitchDirection,
        gap: spacing,
        bg: stitchBg,
        radius,
      });
    } else if (layout) {
      source = document.createElement('canvas');
      const size = collageSize(ratioKey);
      source.width = size.w;
      source.height = size.h;
      renderCollage(
        source,
        { layoutId, ratio: ratioKey, spacing, radius, bg: collageBg },
        images,
      );
    }

    if (!source) {
      setBusy(false);
      return;
    }

    if (templateId) {
      const output = document.createElement('canvas');
      output.width = source.width;
      output.height = source.height;
      const context = output.getContext('2d');

      if (context) {
        context.drawImage(source, 0, 0);
        drawTemplate(output, source, templateId, {
          magazineTitle,
          caption,
          accent,
        });
        source = output;
      }
    }

    setBusy(false);
    onDone(source);
  };

  // Thumbnail mini: cell [x,y,w,h] tỉ lệ 0..1 -> lưới 12x12 (hàng theo y, cột theo x).
  const renderLayoutThumbnail = (grid: number[][]) => {
    const N = 12;
    return (
      <span
        className="grid h-10 w-10 shrink-0 gap-0.5 overflow-hidden rounded bg-white p-0.5"
        style={{
          gridTemplateRows: `repeat(${N}, minmax(0, 1fr))`,
          gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))`,
        }}
        aria-hidden="true"
      >
        {grid.map((cell, index) => {
          const col = Math.floor((cell[0] ?? 0) * N) + 1;
          const row = Math.floor((cell[1] ?? 0) * N) + 1;
          const colSpan = Math.max(1, Math.round((cell[2] ?? 1) * N));
          const rowSpan = Math.max(1, Math.round((cell[3] ?? 1) * N));
          return (
            <span
              key={index}
              className="rounded-sm bg-pink-200"
              style={{ gridRow: `${row} / span ${rowSpan}`, gridColumn: `${col} / span ${colSpan}` }}
            />
          );
        })}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#fff6fa] px-4 pb-8 text-zinc-800">
      <header className="mx-auto flex max-w-3xl items-center justify-between py-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full p-2 text-zinc-600 hover:bg-white"
          aria-label="Quay lại"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-base font-semibold">Ghép ảnh</h1>
        <button
          type="button"
          onClick={() => void finish()}
          disabled={images.length === 0 || busy}
          className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
          Xong
        </button>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-4">
        <section className="card-soft rounded-2xl bg-white p-4 shadow-sm">
          <div className="mb-3 flex rounded-xl bg-pink-50 p-1">
            {([
              ['collage', 'Ghép lưới'],
              ['stitch', 'Dài ảnh'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium ${
                  mode === id ? 'bg-white text-pink-600 shadow-sm' : 'text-zinc-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {images.map((image, index) => (
              <div key={`${image.src}-${index}`} className="relative aspect-square">
                <img
                  src={image.src}
                  alt={`Ảnh ${index + 1}`}
                  className="h-full w-full rounded-xl object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    setImages((current) => current.filter((_, itemIndex) => itemIndex !== index))
                  }
                  className="absolute -right-1.5 -top-1.5 rounded-full bg-zinc-900/75 p-1 text-white"
                  aria-label={`Xoá ảnh ${index + 1}`}
                >
                  <X size={13} />
                </button>
              </div>
            ))}

            {images.length < 6 && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-pink-200 bg-pink-50 text-pink-500 disabled:opacity-50"
              >
                {busy ? <Loader2 size={20} className="animate-spin" /> : <ImagePlus size={20} />}
                <span className="text-[10px]">Thêm ảnh</span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(event) => {
                if (event.currentTarget.files) void addFiles(event.currentTarget.files);
                event.currentTarget.value = '';
              }}
            />
          </div>
        </section>

        {mode === 'collage' ? (
          <section className="card-soft rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-xs font-semibold">Bố cục</h2>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {COLLAGE_LAYOUTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLayoutId(item.id as CollageLayoutId)}
                  className={`flex min-w-24 items-center gap-2 rounded-xl border p-2 text-left ${
                    layoutId === item.id
                      ? 'border-pink-400 bg-pink-50'
                      : 'border-zinc-100'
                  }`}
                >
                  {renderLayoutThumbnail(item.grid)}
                  <span className="text-xs">{item.label}</span>
                </button>
              ))}
            </div>

            <h2 className="mb-2 mt-4 text-xs font-semibold">Tỉ lệ</h2>
            <div className="flex flex-wrap gap-2">
              {COLLAGE_RATIOS.map((ratio) => (
                <button
                  key={ratio.id}
                  type="button"
                  onClick={() => setRatioKey(ratio.id as CollageRatioId)}
                  className={`rounded-full px-3 py-1.5 text-xs ${
                    ratioKey === ratio.id
                      ? 'bg-pink-500 text-white'
                      : 'bg-zinc-100 text-zinc-600'
                  }`}
                >
                  {ratio.label}
                </button>
              ))}
            </div>

            <h2 className="mb-2 mt-4 text-xs font-semibold">Nền</h2>
            <div className="flex flex-wrap gap-2">
              {COLLAGE_BG_SOLIDS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => setCollageBg(item.id)}
                  className={`h-8 w-8 rounded-full border ${
                    collageBg === item.id ? 'ring-2 ring-pink-500 ring-offset-2' : ''
                  }`}
                  style={{ backgroundColor: item.color }}
                />
              ))}
              {COLLAGE_BG_PATTERNS.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => setCollageBg(item.id)}
                  className={`h-8 w-8 rounded-full border ${
                    collageBg === item.id ? 'ring-2 ring-pink-500 ring-offset-2' : ''
                  }`}
                  style={{ backgroundColor: item.base }}
                >
                  <span className="text-[9px] text-zinc-500">✦</span>
                </button>
              ))}
            </div>

            <label className="mt-4 block text-xs">
              <span className="mb-1 flex justify-between">
                <span>Khoảng cách</span>
                <span>{spacing}</span>
              </span>
              <input
                type="range"
                min="0"
                max="40"
                value={spacing}
                onChange={(event) => setSpacing(Number(event.target.value))}
                className="w-full accent-pink-500"
              />
            </label>
            <label className="mt-3 block text-xs">
              <span className="mb-1 flex justify-between">
                <span>Bo góc</span>
                <span>{radius}</span>
              </span>
              <input
                type="range"
                min="0"
                max="40"
                value={radius}
                onChange={(event) => setRadius(Number(event.target.value))}
                className="w-full accent-pink-500"
              />
            </label>
          </section>
        ) : (
          <section className="card-soft rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-xs font-semibold">Hướng ghép</h2>
            <div className="flex gap-2">
              {([
                ['vertical', 'Dọc'],
                ['horizontal', 'Ngang'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStitchDirection(value)}
                  className={`rounded-full px-3 py-1.5 text-xs ${
                    stitchDirection === value
                      ? 'bg-pink-500 text-white'
                      : 'bg-zinc-100 text-zinc-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <h2 className="mb-2 mt-4 text-xs font-semibold">Màu nền</h2>
            <div className="flex flex-wrap gap-2">
              {STITCH_BACKGROUNDS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={color}
                  onClick={() => setStitchBg(color)}
                  className={`h-8 w-8 rounded-full border ${
                    stitchBg === color ? 'ring-2 ring-pink-500 ring-offset-2' : ''
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>

            <label className="mt-4 block text-xs">
              <span className="mb-1 flex justify-between">
                <span>Khoảng cách</span>
                <span>{spacing}</span>
              </span>
              <input
                type="range"
                min="0"
                max="40"
                value={spacing}
                onChange={(event) => setSpacing(Number(event.target.value))}
                className="w-full accent-pink-500"
              />
            </label>
            <label className="mt-3 block text-xs">
              <span className="mb-1 flex justify-between">
                <span>Bo góc</span>
                <span>{radius}</span>
              </span>
              <input
                type="range"
                min="0"
                max="30"
                value={radius}
                onChange={(event) => setRadius(Number(event.target.value))}
                className="w-full accent-pink-500"
              />
            </label>
          </section>
        )}

        <section className="card-soft rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-2 text-xs font-semibold">Mẫu trang trí</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTemplateId(null)}
              className={`rounded-full px-3 py-1.5 text-xs ${
                templateId === null ? 'bg-pink-500 text-white' : 'bg-zinc-100 text-zinc-600'
              }`}
            >
              Không dùng
            </button>
            {TEMPLATE_DEFS.map((template) => (
              <button
                key={template.id}
                type="button"
                title={template.desc}
                onClick={() => setTemplateId(template.id)}
                className={`rounded-full px-3 py-1.5 text-xs ${
                  templateId === template.id
                    ? 'bg-pink-500 text-white'
                    : 'bg-zinc-100 text-zinc-600'
                }`}
              >
                {template.label}
              </button>
            ))}
          </div>

          {templateId && (
            <div className="mt-4 space-y-3">
              <label className="block text-xs">
                <span className="mb-1 block">Tiêu đề tạp chí</span>
                <input
                  value={magazineTitle}
                  onChange={(event) => setMagazineTitle(event.target.value)}
                  className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs outline-none focus:border-pink-400"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block">Caption</span>
                <input
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs outline-none focus:border-pink-400"
                />
              </label>
              <div>
                <span className="mb-2 block text-xs">Màu nhấn</span>
                <div className="flex gap-2">
                  {ACCENT_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={color}
                      onClick={() => setAccent(color)}
                      className={`h-7 w-7 rounded-full ${
                        accent === color ? 'ring-2 ring-zinc-800 ring-offset-2' : ''
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="card-soft rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-xs font-semibold">Xem trước</h2>
          {mode === 'stitch' && images.length < 2 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              Cần ít nhất 2 ảnh để ghép dài
            </p>
          ) : preview ? (
            <img
              src={preview}
              alt="Bản xem trước ảnh ghép"
              className="mx-auto max-h-[70vh] max-w-full rounded-xl object-contain"
            />
          ) : (
            <p className="py-8 text-center text-xs text-zinc-400">
              Thêm ảnh để xem trước
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
