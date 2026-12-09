// src/components/tools/panels/BatchPanel.tsx
import { useRef, useState } from 'react';
import {
  buildBatchZip,
  downloadZip,
  isBatchCancelled,
  validateBatchFiles,
  BATCH_MIN_FILES,
  BATCH_MAX_FILES,
  type BatchItem,
  type BatchOptions,
} from '../../../lib/engine/batch';
import {
  TRENDING_RECIPES,
  applyRecipeToState,
  loadSavedRecipes,
} from '../../../lib/engine/recipes';
import type { PanelProps } from '../registry';

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function BatchPanel({ state }: PanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<BatchItem[]>([]);
  const [opts, setOpts] = useState<Omit<BatchOptions, 'watermark'>>({
    maxLongEdge: 1280,
    format: 'jpg',
    quality: 0.92,
  });
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  // VÒNG 22 — recipe áp cho cả batch ('': dùng hiệu ứng hiện tại trong Editor).
  const [recipeId, setRecipeId] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const [zipBytes, setZipBytes] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [watermarkEnabled, setWatermarkEnabled] = useState(state.watermark.on);

  const handleFiles = (files: FileList | null) => {
    if (!files) return;

    const selected = Array.from(files);
    const validation = validateBatchFiles(selected);
    if (!validation.ok) {
      setMessage(validation.error ?? 'Danh sách ảnh không hợp lệ.');
      return;
    }

    setItems((current) => {
      current.forEach((item) => URL.revokeObjectURL(item.thumbUrl));
      return selected.map((file, index) => ({
        id: crypto.randomUUID?.() ?? `${Date.now()}-${index}`,
        file,
        name: file.name,
        thumbUrl: URL.createObjectURL(file),
        status: 'queued',
        message: '',
        bytes: 0,
        width: 0,
        height: 0,
      }));
    });
    setMessage('');
    setProgress('');
    setZipBytes(null);
  };

  const clearItems = () => {
    items.forEach((item) => URL.revokeObjectURL(item.thumbUrl));
    setItems([]);
    setProgress('');
    setMessage('');
    setZipBytes(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const processBatch = async () => {
    setBusy(true);
    setMessage('');
    setZipBytes(null);

    const watermark = watermarkEnabled && state.watermark.on
      ? {
          text: state.watermark.text,
          opacity: Math.round(state.watermark.opacity * 100),
          size: 0.045,
          color: '#FFFFFF',
          position: state.watermark.position,
          repeat: state.watermark.repeat,
          tileSpacing: 50,
        }
      : null;

    try {
      // VÒNG 22 — huỷ batch + áp recipe cho tất cả ảnh.
      const controller = new AbortController();
      abortRef.current = controller;
      const recipes = [...TRENDING_RECIPES, ...loadSavedRecipes()];
      const recipe = recipes.find((r) => r.id === recipeId);
      const batchState = recipe
        ? { ...state, ...applyRecipeToState(state, recipe) }
        : state;

      const { zip } = await buildBatchZip(
        items,
        batchState,
        { ...opts, watermark },
        (p) => {
          if (p.done < p.total) {
            setProgress(`Đang xử lý ảnh ${p.done + 1}/${p.total} — ${p.currentName}`);
          } else {
            setProgress(`Đã xử lý ${p.total}/${p.total}`);
          }
        },
        (id, patch) => {
          setItems((current) =>
            current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
          );
        },
        { signal: controller.signal },
      );
      downloadZip(zip);
      setZipBytes(zip.size);
      setProgress('');
    } catch (error) {
      if (isBatchCancelled(error)) {
        setMessage('Đã huỷ — không xuất file.');
      } else {
        setMessage(error instanceof Error ? error.message : 'Không thể xử lý danh sách ảnh.');
      }
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3">
      <input
        ref={inputRef}
        className="hidden"
        type="file"
        multiple
        accept="image/*"
        onChange={(event) => handleFiles(event.currentTarget.files)}
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
          onClick={() => inputRef.current?.click()}
        >
          Chọn ảnh ({BATCH_MIN_FILES}–{BATCH_MAX_FILES})
        </button>
        <button
          type="button"
          className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
          onClick={clearItems}
          disabled={busy || items.length === 0}
        >
          Xoá danh sách
        </button>
      </div>

      <h3 className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Kích thước cạnh dài
      </h3>
      <input
        className="w-full accent-pink-500"
        type="range"
        min={512}
        max={4096}
        step={128}
        value={opts.maxLongEdge}
        onPointerDown={() => undefined}
        onPointerUp={() => undefined}
        onChange={(event) => setOpts({ ...opts, maxLongEdge: Number(event.currentTarget.value) })}
      />
      <div className="text-[11px] text-text-dark/60">{opts.maxLongEdge}px</div>

      <h3 className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Định dạng
      </h3>
      <div className="flex gap-2">
        {(['jpg', 'png'] as const).map((format) => (
          <button
            key={format}
            type="button"
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              opts.format === format ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
            }`}
            onClick={() => setOpts({ ...opts, format })}
          >
            {format.toUpperCase()}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-2 text-[11px] text-text-dark/70">
        <input
          type="checkbox"
          checked={watermarkEnabled}
          onChange={(event) => setWatermarkEnabled(event.currentTarget.checked)}
        />
        Gắn watermark hiện tại
      </label>

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-2 text-[11px]">
              <img
                src={item.thumbUrl}
                alt=""
                className="h-10 w-10 rounded object-cover"
              />
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              <span className="shrink-0 text-text-dark/60">
                {item.status === 'queued' && 'Đang chờ'}
                {item.status === 'processing' && 'Đang xử lý'}
                {item.status === 'done' &&
                  `Xong ${item.width}×${item.height} · ${formatBytes(item.bytes)}`}
                {item.status === 'error' && (item.message || 'Lỗi')}
              </span>
            </li>
          ))}
        </ul>
      )}

      <h3 className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Công thức áp cho tất cả ảnh
      </h3>
      <select
        className="w-full rounded-lg border border-pink-200 bg-white px-2 py-1.5 text-[11px] text-text-dark"
        value={recipeId}
        onChange={(event) => setRecipeId(event.currentTarget.value)}
        disabled={busy}
      >
        <option value="">Hiệu ứng hiện tại trong Editor</option>
        {[...TRENDING_RECIPES, ...loadSavedRecipes()].map((recipe) => (
          <option key={recipe.id} value={recipe.id}>
            {recipe.name}
          </option>
        ))}
      </select>
      <p className="text-[11px] text-text-dark/60">
        Phần nhuộm tóc trong công thức cần nhận diện khuôn mặt nên batch sẽ bỏ qua phần tóc.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
          disabled={busy || items.length < BATCH_MIN_FILES || items.length > BATCH_MAX_FILES}
          onClick={processBatch}
        >
          {busy ? 'Đang xử lý…' : 'Xử lý & tải .zip'}
        </button>
        {busy && (
          <button
            type="button"
            className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
            onClick={() => abortRef.current?.abort()}
          >
            Huỷ
          </button>
        )}
      </div>

      {progress && <p className="text-[11px] text-text-dark/70">{progress}</p>}
      {zipBytes !== null && (
        <p className="text-[11px] text-text-dark/70">
          Đã tải file .zip — {formatBytes(zipBytes)}
        </p>
      )}
      {message && <p className="text-[11px] text-red-600">{message}</p>}
      <p className="mb-3 text-[11px] text-text-dark/60">
        Xử lý tuần tự từng ảnh để tiết kiệm RAM trên điện thoại; ảnh 2048px mất vài phút nếu batch nhiều ảnh.
      </p>
    </section>
  );
}
