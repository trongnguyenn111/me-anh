import { useEffect, useMemo, useRef, useState } from 'react';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)
import { RotateCcw } from 'lucide-react';
import type { AdjustState, CurvePoint } from '../../../lib/engine/types';
import { HSL_CHANNEL_LABELS, HSL_CHANNEL_COLORS } from '../../../lib/engine/types';
import '../../../lib/engine/adjustHooks';
import {
  computeAutoAdjustments,
  computeNaturalPreset,
  downsampleMask,
  NATURAL_PRESET,
} from '../../../lib/engine/autoAdjust';
import type { PanelProps } from '../registry';

type TabId = 'sang' | 'mau' | 'chitiet' | 'anhsang';

/** Key số của AdjustState (loại trừ 3 field mảng hslChannels/curveRGB/localStrokes). */
type NumAdjustKey = {
  [K in keyof AdjustState]: AdjustState[K] extends number ? K : never;
}[keyof AdjustState];

type ToolDef = {
  id: string;
  label: string;
  tab: TabId;
  kind: 'slider' | 'auto' | 'preset' | 'hsl' | 'curve' | 'local';
  key?: NumAdjustKey;
  min?: number;
  max?: number;
  subs?: { key: NumAdjustKey; label: string; min: number; max: number }[];
  hint?: string;
};

const TOOLS: ToolDef[] = [
  // Tab Sáng
  { id: 'brightness', label: 'Độ sáng', tab: 'sang', kind: 'slider', key: 'brightness', min: -100, max: 100 },
  { id: 'contrast', label: 'Tương phản', tab: 'sang', kind: 'slider', key: 'contrast', min: -100, max: 100 },
  { id: 'exposure', label: 'Phơi sáng', tab: 'sang', kind: 'slider', key: 'exposure', min: -100, max: 100 },
  {
    id: 'ai-exposure',
    label: 'Phơi sáng AI',
    tab: 'sang',
    kind: 'auto',
    hint: 'Một chạm: chống cháy/chết đen + cứu ngược sáng.',
  },
  { id: 'flash', label: 'Đèn flash', tab: 'sang', kind: 'slider', key: 'flash', min: 0, max: 100 },
  { id: 'light', label: 'Ánh sáng', tab: 'sang', kind: 'slider', key: 'light', min: -100, max: 100 },
  { id: 'highlights', label: 'Vùng sáng', tab: 'sang', kind: 'slider', key: 'highlights', min: -100, max: 100 },
  { id: 'shadows', label: 'Vùng tối', tab: 'sang', kind: 'slider', key: 'shadows', min: -100, max: 100 },
  { id: 'ambient', label: 'Môi trường', tab: 'sang', kind: 'slider', key: 'ambient', min: -100, max: 100 },
  {
    id: 'auto',
    label: 'Tự động',
    tab: 'sang',
    kind: 'auto',
    hint: 'Một chạm: cân bằng theo chủ thể + cân bằng trắng.',
  },
  { id: 'local', label: 'Cục bộ', tab: 'sang', kind: 'local', hint: 'Quét cọ lên vùng cần sáng/tối trên ảnh.' },

  // Tab Màu sắc
  { id: 'saturation', label: 'Bão hòa', tab: 'mau', kind: 'slider', key: 'saturation', min: -100, max: 100 },
  { id: 'temperature', label: 'Nhiệt độ', tab: 'mau', kind: 'slider', key: 'temperature', min: -100, max: 100 },
  { id: 'tint', label: 'Sắc điệu', tab: 'mau', kind: 'slider', key: 'tint', min: -100, max: 100 },
  { id: 'restore', label: 'Khôi phục', tab: 'mau', kind: 'slider', key: 'restore', min: 0, max: 100 },
  {
    id: 'hsl',
    label: 'HSL',
    tab: 'mau',
    kind: 'slider',
    key: 'hueShift',
    min: -100,
    max: 100,
    subs: [
      { key: 'hslSat', label: 'Bão hòa (toàn ảnh)', min: -100, max: 100 },
      { key: 'hslLight', label: 'Độ sáng (toàn ảnh)', min: -100, max: 100 },
    ],
  },
  {
    id: 'hsl-channels',
    label: 'HSL kênh',
    tab: 'mau',
    kind: 'hsl',
    hint: 'Chỉnh Hue/Bão hòa/Độ sáng theo từng kênh màu.',
  },
  { id: 'vibrance', label: 'Độ sinh động', tab: 'mau', kind: 'slider', key: 'vibrance', min: 0, max: 100 },
  { id: 'fade', label: 'Phai màu', tab: 'mau', kind: 'slider', key: 'fade', min: 0, max: 100 },
  { id: 'skinTone', label: 'Tông da', tab: 'mau', kind: 'slider', key: 'skinTone', min: -100, max: 100 },
  {
    id: 'split',
    label: 'Chia tách',
    tab: 'mau',
    kind: 'slider',
    subs: [
      { key: 'splitWarm', label: 'Vùng sáng (ấm)', min: 0, max: 100 },
      { key: 'splitCool', label: 'Vùng tối (lạnh)', min: 0, max: 100 },
    ],
  },
  {
    id: 'curve',
    label: 'Đường cong',
    tab: 'mau',
    kind: 'curve',
    key: 'curve',
    min: 0,
    max: 100,
  },

  // Tab Chi tiết
  { id: 'sharpen', label: 'Sắc nét', tab: 'chitiet', kind: 'slider', key: 'sharpen', min: 0, max: 100 },
  { id: 'clarity', label: 'Độ rõ', tab: 'chitiet', kind: 'slider', key: 'clarity', min: 0, max: 100 },
  { id: 'definition', label: 'Độ nét', tab: 'chitiet', kind: 'slider', key: 'definition', min: 0, max: 100 },
  { id: 'denoise', label: 'Giảm nhiễu', tab: 'chitiet', kind: 'slider', key: 'denoise', min: 0, max: 100 },
  { id: 'grain', label: 'Hạt', tab: 'chitiet', kind: 'slider', key: 'grain', min: 0, max: 100 },
  { id: 'chromatic', label: 'Tán sắc', tab: 'chitiet', kind: 'slider', key: 'chromatic', min: 0, max: 100 },
  { id: 'vignette', label: 'Viền tối', tab: 'chitiet', kind: 'slider', key: 'vignette', min: 0, max: 100 },

  // Tab Ánh sáng
  { id: 'flash', label: 'Đèn flash', tab: 'anhsang', kind: 'slider', key: 'flash', min: 0, max: 100 },
  { id: 'flashPro', label: 'Flash Pro', tab: 'anhsang', kind: 'slider', key: 'flashPro', min: 0, max: 100 },
  {
    id: 'natural',
    label: 'Tự nhiên',
    tab: 'anhsang',
    kind: 'preset',
  },
  { id: 'lowLight', label: 'Ánh sáng yếu', tab: 'anhsang', kind: 'slider', key: 'lowLight', min: 0, max: 100 },
  { id: 'backlit', label: 'Ngược sáng', tab: 'anhsang', kind: 'slider', key: 'backlit', min: 0, max: 100 },
  { id: 'underExp', label: 'Thiếu sáng', tab: 'anhsang', kind: 'slider', key: 'underExp', min: 0, max: 100 },
  { id: 'balanceLight', label: 'Chỉnh sửa', tab: 'anhsang', kind: 'slider', key: 'balanceLight', min: -100, max: 100 },
  { id: 'bgLight', label: 'Ánh sáng nền', tab: 'anhsang', kind: 'slider', key: 'bgLight', min: 0, max: 100 },
];

const TABS: { id: TabId; label: string }[] = [
  { id: 'sang', label: 'Sáng' },
  { id: 'mau', label: 'Màu sắc' },
  { id: 'chitiet', label: 'Chi tiết' },
  { id: 'anhsang', label: 'Ánh sáng' },
];

const fmt = (v: number) => (v > 0 ? '+' + v : '' + v);

interface CurveEditorProps {
  points: CurvePoint[];
  histogram?: number[] | null;
  onChange: (pts: CurvePoint[]) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}

function CurveEditor({
  points,
  histogram,
  onChange,
  onDragStart,
  onDragEnd,
}: CurveEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragIdx = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#f3f4f6';
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75].forEach((p) => {
      ctx.beginPath();
      ctx.moveTo(p * w, 0);
      ctx.lineTo(p * w, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p * h);
      ctx.lineTo(w, p * h);
      ctx.stroke();
    });

    if (histogram && histogram.length === 64) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      const binWidth = w / 64;
      histogram.forEach((val, i) => {
        const barH = val * h;
        ctx.fillRect(i * binWidth, h - barH, binWidth, barH);
      });
    }

    if (points.length > 0) {
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = 2;
      ctx.beginPath();
      points.forEach((pt, i) => {
        const px = pt.x * w;
        const py = (1 - pt.y) * h;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      points.forEach((pt) => {
        const px = pt.x * w;
        const py = (1 - pt.y) * h;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, 2 * Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }
  }, [points, histogram]);

  const toXY = (e: React.PointerEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const findNearestIndex = (e: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current;
    if (!canvas) return -1;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    let nearestIdx = -1;
    let minDistance = 14;

    points.forEach((pt, i) => {
      const px = pt.x * rect.width;
      const py = (1 - pt.y) * rect.height;
      const dist = Math.hypot(clickX - px, clickY - py);
      if (dist < minDistance) {
        minDistance = dist;
        nearestIdx = i;
      }
    });

    return nearestIdx;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const nearest = findNearestIndex(e);

    if (nearest !== -1) {
      dragIdx.current = nearest;
      onDragStart();
    } else {
      const { x, y } = toXY(e);
      const filtered = points.filter((p) => p.x !== x);
      const nextPoints = [...filtered, { x, y }].sort((a, b) => a.x - b.x);
      const newIdx = nextPoints.findIndex((p) => p.x === x && p.y === y);
      onChange(nextPoints);
      dragIdx.current = newIdx;
      onDragStart();
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragIdx.current === null) return;
    const idx = dragIdx.current;
    const { x, y } = toXY(e);

    const prevX = idx > 0 ? points[idx - 1].x : 0;
    const nextX = idx < points.length - 1 ? points[idx + 1].x : 1;

    const clampedX = Math.min(nextX, Math.max(prevX, x));
    const clampedY = Math.min(1, Math.max(0, y));

    const nextPoints = points.map((pt, i) =>
      i === idx ? { x: clampedX, y: clampedY } : pt
    );
    onChange(nextPoints);
  };

  const handlePointerUp = () => {
    if (dragIdx.current !== null) {
      dragIdx.current = null;
      onDragEnd();
    }
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    const nearest = findNearestIndex(e);
    if (nearest !== -1 && points.length > 2) {
      onDragStart();
      const nextPoints = points.filter((_, i) => i !== nearest);
      onChange(nextPoints);
      onDragEnd();
    }
  };

  return (
    <div className="space-y-2">
      <canvas
        ref={canvasRef}
        width={320}
        height={180}
        className="w-full touch-none rounded-xl border border-pink-100 bg-white"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            onDragStart();
            onChange([
              { x: 0, y: 0 },
              { x: 0.25, y: 0.2 },
              { x: 0.75, y: 0.8 },
              { x: 1, y: 1 },
            ]);
            onDragEnd();
          }}
          className="rounded-full bg-pink-50 px-3 py-1.5 text-xs font-semibold text-pink-600 active:scale-[0.98]"
        >
          S-curve
        </button>
        <button
          type="button"
          onClick={() => {
            onDragStart();
            onChange([
              { x: 0, y: 0 },
              { x: 1, y: 1 },
            ]);
            onDragEnd();
          }}
          className="rounded-full bg-pink-50 px-3 py-1.5 text-xs font-semibold text-pink-600 active:scale-[0.98]"
        >
          Đặt lại
        </button>
      </div>
    </div>
  );
}

export default function AdjustPanel({
  state,
  patch,
  begin,
  end,
  renderer,
  onLocalBrushChange,
}: PanelProps) {
  const [tab, setTab] = useState<TabId>('sang');
  const [toolId, setToolId] = useState<string>(
    () => TOOLS.find((t) => t.tab === 'sang')?.id ?? 'brightness',
  );
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [hslCh, setHslCh] = useState(0);
  // VÒNG 76 (feat): undo cho 3 thanh trượt (sliderRow / HSL / cỡ cọ).
  const undo = useSliderUndo(begin, end);

  useEffect(() => {
    onLocalBrushChange?.(toolId === 'local');
    return () => {
      onLocalBrushChange?.(false);
    };
  }, [toolId, onLocalBrushChange]);

  const histogram = useMemo(() => {
    if (!renderer) return null;
    try {
      const c = renderer.getBaseCanvas(64);
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const bins = new Array<number>(64).fill(0);
      for (let i = 0; i < d.length; i += 4) {
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        bins[Math.min(63, Math.floor(l / 4))]++;
      }
      const mx = Math.max(1, ...bins);
      return bins.map((b) => b / mx);
    } catch {
      return null;
    }
  }, [renderer]);

  const applyAuto = async (tool: ToolDef) => {
    if (!renderer) {
      setActionMsg('Chưa có ảnh để phân tích.');
      return;
    }
    const img = renderer.getBaseCanvas(64);
    const mode = tool.id === 'ai-exposure' ? 'ai' : 'auto';
    setActionMsg('Đang phân tích ảnh…');
    let personMask: Float32Array | null = null;
    try {
      const m = await Promise.race([
        renderer.computePersonMask(state),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 10000)),
      ]);
      if (m) personMask = downsampleMask(m.mask, m.w, m.h, 64, 64);
    } catch {
      personMask = null;
    }
    const r = computeAutoAdjustments(img, mode, personMask, null);
    begin();
    patch({
      adjust: {
        ...state.adjust,
        exposure: r.exposure / 100,
        contrast: r.contrast / 100,
        shadows: r.shadows / 100,
        highlights: r.highlights / 100,
        ...(mode === 'ai'
          ? {
              lowLight: (r.lowLight ?? 0) / 100,
              backlit: (r.backlit ?? 0) / 100,
            }
          : {}),
        ...(mode === 'auto'
          ? {
              temperature: (r.warmth ?? 0) / 100,
              tint: (r.tint ?? 0) / 100,
            }
          : {}),
      },
    });
    end();
    setActionMsg(
      'Đã áp dụng ' +
        tool.label +
        ' (' +
        (r.usedPersonMask ? 'theo chủ thể' : 'toàn ảnh') +
        '): phơi sáng ' +
        fmt(r.exposure) +
        ', tương phản ' +
        fmt(r.contrast) +
        ', vùng tối ' +
        fmt(r.shadows) +
        ', vùng sáng ' +
        fmt(r.highlights) +
        (mode === 'auto'
          ? ', nhiệt độ ' + fmt(r.warmth ?? 0) + ', sắc điệu ' + fmt(r.tint ?? 0)
          : mode === 'ai' && (r.backlit || r.lowLight)
            ? ', ngược sáng +' + (r.backlit ?? 0) + ', ánh sáng yếu +' + (r.lowLight ?? 0)
            : '') +
        '.',
    );
  };

  const applyNatural = () => {
    const p = renderer
      ? computeNaturalPreset(renderer.getBaseCanvas(64))
      : NATURAL_PRESET;
    begin();
    patch({
      adjust: {
        ...state.adjust,
        exposure: p.exposure / 100,
        temperature: p.warmth / 100,
        highlights: p.highlights / 100,
        saturation: p.saturation / 100,
      },
    });
    end();
    setActionMsg(
      'Đã áp dụng Tự nhiên (theo ảnh): phơi sáng ' +
        fmt(p.exposure) +
        ', nhiệt độ ' +
        fmt(p.warmth) +
        ', vùng sáng ' +
        fmt(p.highlights) +
        ', bão hòa ' +
        fmt(p.saturation) +
        '.',
    );
  };

  const pickTool = (t: ToolDef) => {
    setToolId(t.id);
    setActionMsg(null);
    if (t.kind === 'auto') void applyAuto(t);
    if (t.kind === 'preset') applyNatural();
  };

  const sliderRow = (
    key: NumAdjustKey,
    label: string,
    min: number,
    max: number,
  ) => {
    const val = state.adjust[key] ?? 0;
    const v = Math.round(val * 100);
    const pct = Math.min(
      100,
      Math.max(0, ((val * 100 - min) / (max - min)) * 100),
    );
    return (
      <div key={key} className="flex items-center gap-3">
        <span className="w-9 shrink-0 text-center text-sm font-medium text-text-dark">
          {fmt(v)}
        </span>
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={1}
          value={val * 100}
          style={{ ['--pct' as string]: `${pct}%` }}
          onPointerDown={undo.onPointerDown}
          onPointerUp={undo.onPointerUp}
          onPointerCancel={undo.onPointerCancel}
          onLostPointerCapture={undo.onLostPointerCapture}
          onBlur={undo.onBlur}
          onChange={(e) =>
            undo.change(() =>
              patch({
                adjust: {
                  ...state.adjust,
                  [key]: Number(e.target.value) / 100,
                },
              }),
            )
          }
          className="min-w-0 flex-1"
        />
        <button
          type="button"
          aria-label={`Đặt lại ${label}`}
          onClick={() => {
            begin();
            patch({ adjust: { ...state.adjust, [key]: 0 } });
            end();
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-dark/60 hover:bg-pink-50 active:scale-95"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    );
  };

  const hslSliderRow = (
    idx: number,
    field: 'hue' | 'sat' | 'light',
    label: string,
    min: number,
    max: number
  ) => {
    const ch = state.adjust.hslChannels[idx] ?? { hue: 0, sat: 0, light: 0 };
    const val = ch[field];
    const v = Math.round(val);
    const pct = Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100));

    return (
      <div key={field} className="flex items-center gap-3">
        <span className="w-9 shrink-0 text-center text-sm font-medium text-text-dark">
          {fmt(v)}
        </span>
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={1}
          value={val}
          style={{ ['--pct' as string]: `${pct}%` }}
          onPointerDown={undo.onPointerDown}
          onPointerUp={undo.onPointerUp}
          onPointerCancel={undo.onPointerCancel}
          onLostPointerCapture={undo.onLostPointerCapture}
          onBlur={undo.onBlur}
          onChange={(e) =>
            undo.change(() => {
              const next = state.adjust.hslChannels.map((c, i) =>
                i === idx ? { ...c, [field]: Number(e.target.value) } : c
              );
              patch({ adjust: { ...state.adjust, hslChannels: next } });
            })
          }
          className="min-w-0 flex-1"
        />
        <button
          type="button"
          aria-label={`Đặt lại ${label}`}
          onClick={() => {
            begin();
            const next = state.adjust.hslChannels.map((c, i) =>
              i === idx ? { ...c, [field]: 0 } : c
            );
            patch({ adjust: { ...state.adjust, hslChannels: next } });
            end();
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-dark/60 hover:bg-pink-50 active:scale-95"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    );
  };

  const tabTools = TOOLS.filter((t) => t.tab === tab);
  const currentTool = tabTools.find((t) => t.id === toolId) ?? tabTools[0];

  return (
    <div className="space-y-3">
      {currentTool && (
  currentTool.kind === 'slider' ? (
    <div className="space-y-2">
      {currentTool.key &&
        sliderRow(
          currentTool.key,
          currentTool.label,
          currentTool.min ?? -100,
          currentTool.max ?? 100,
        )}
      {currentTool.subs?.map((sub) => (
        <div key={sub.key} className="space-y-0.5">
          <div className="pl-12 text-[11px] text-text-dark/60">
            {sub.label}
          </div>
          {sliderRow(sub.key, sub.label, sub.min, sub.max)}
        </div>
      ))}
      {currentTool.hint && (
        <p className="text-center text-[11px] text-text-dark/60">
          {currentTool.hint}
        </p>
      )}
    </div>
  ) : currentTool.kind === 'hsl' ? (
    <div className="space-y-2">
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {HSL_CHANNEL_LABELS.map((lb, i) => (
          <button
            key={lb}
            type="button"
            onClick={() => setHslCh(i)}
            className={`flex w-10 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium ${
              hslCh === i ? 'bg-pink-50 text-pink-600 ring-2 ring-pink-500' : 'text-text-dark'
            }`}
          >
            <span className="h-4 w-4 rounded-full" style={{ backgroundColor: HSL_CHANNEL_COLORS[i] }} />
            {lb}
          </button>
        ))}
      </div>
      {hslSliderRow(hslCh, 'hue', 'Hue', -100, 100)}
      {hslSliderRow(hslCh, 'sat', 'Bão hòa', -100, 100)}
      {hslSliderRow(hslCh, 'light', 'Độ sáng', -100, 100)}
      <button
        type="button"
        onClick={() => {
          begin();
          const next = state.adjust.hslChannels.map((c, i) =>
            i === hslCh ? { hue: 0, sat: 0, light: 0 } : c
          );
          patch({ adjust: { ...state.adjust, hslChannels: next } });
          end();
        }}
        className="rounded-full bg-pink-50 px-3 py-1.5 text-xs font-semibold text-pink-600 active:scale-[0.98]"
      >
        Đặt lại kênh này
      </button>
      <p className="text-center text-[11px] text-text-dark/60">
        Chỉnh Hue/Bão hòa/Độ sáng theo từng kênh màu.
      </p>
    </div>
  ) : currentTool.kind === 'curve' ? (
    <div className="space-y-2">
      {sliderRow('curve', 'Cường độ S-curve', 0, 100)}
      <CurveEditor
        points={state.adjust.curveRGB}
        histogram={histogram}
        onChange={(pts) => patch({ adjust: { ...state.adjust, curveRGB: pts } })}
        onDragStart={begin}
        onDragEnd={end}
      />
      <p className="text-center text-[11px] text-text-dark/60">
        Kéo điểm để vẽ đường cong, chạm để thêm điểm, chạm đúp để xóa.
      </p>
    </div>
  ) : currentTool.kind === 'local' ? (
    <div className="space-y-2">
      {sliderRow('localBrightness', 'Độ sáng vùng cọ', -100, 100)}
      <div className="pl-12 text-[11px] text-text-dark/60">
        Cỡ cọ (3–30% chiều rộng ảnh)
      </div>
      <div className="flex items-center gap-3">
        <span className="w-9 shrink-0 text-center text-sm font-medium text-text-dark">
          {Math.round(state.adjust.localBrushRadius * 100)}%
        </span>
        <input
          type="range"
          aria-label="Cỡ cọ"
          min={3}
          max={30}
          step={1}
          value={Math.round(state.adjust.localBrushRadius * 100)}
          style={{ ['--pct' as string]: `${((Math.round(state.adjust.localBrushRadius * 100) - 3) / 27) * 100}%` }}
          onPointerDown={undo.onPointerDown}
          onPointerUp={undo.onPointerUp}
          onPointerCancel={undo.onPointerCancel}
          onLostPointerCapture={undo.onLostPointerCapture}
          onBlur={undo.onBlur}
          onChange={(e) =>
            undo.change(() =>
              patch({ adjust: { ...state.adjust, localBrushRadius: Number(e.target.value) / 100 } }),
            )
          }
          className="min-w-0 flex-1"
        />
        <button
          type="button"
          aria-label="Đặt lại cỡ cọ"
          onClick={() => {
            begin();
            patch({ adjust: { ...state.adjust, localBrushRadius: 0.12 } });
            end();
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-dark/60 hover:bg-pink-50 active:scale-95"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={() => {
          begin();
          patch({ adjust: { ...state.adjust, localStrokes: [] } });
          end();
        }}
        className="rounded-full bg-pink-50 px-3 py-1.5 text-xs font-semibold text-pink-600 active:scale-[0.98]"
      >
        Xóa hết nét cọ
      </button>
      <p className="text-center text-[11px] text-text-dark/60">
        Chạm và kéo trên ảnh để quét cọ. Cọ đang bật khi chọn công cụ này.
      </p>
    </div>
  ) : (
    <div className="space-y-2">
      <div className="flex">
        <button
          type="button"
          onClick={() =>
            currentTool.kind === 'auto'
              ? void applyAuto(currentTool)
              : applyNatural()
          }
          className="min-w-0 flex-1 rounded-full bg-pink-500 px-4 py-2.5 text-sm font-bold text-white active:scale-[0.98]"
        >
          Áp dụng {currentTool.label} ngay
        </button>
      </div>
      {(actionMsg ?? currentTool.hint) && (
        <p className="text-center text-[11px] text-text-dark/60">
          {actionMsg ?? currentTool.hint}
        </p>
      )}
    </div>
  )
)}

      <div className="flex gap-2 border-b border-pink-100">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                const first = TOOLS.find((item) => item.tab === t.id);
                if (first) setToolId(first.id);
                setActionMsg(null);
              }}
              className={`px-2 py-2 text-sm ${
                active
                  ? 'border-b-2 border-pink-500 font-semibold text-pink-600'
                  : 'text-text-dark/60'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {tabTools.map((t) => {
          const active = currentTool?.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => pickTool(t)}
              className={`flex w-[64px] shrink-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium ${
                active ? 'bg-pink-50 text-pink-600' : 'text-text-dark'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
