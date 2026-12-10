import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PanelProps } from '../registry';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)
import {
  BLUSH_COLORS,
  EYESHADOW_COLORS,
  LENS_COLORS,
  LIP_COLORS,
  MAKEUP_COMBOS,
} from '../../../lib/engine/presets';
import type { MakeupState } from '../../../lib/engine/types';

type SavedCombo = { id: string; name: string; makeup: MakeupState };
type MakeupTab = 'son' | 'ma' | 'mat' | 'mi' | 'phan' | 'sang' | 'khoi' | 'may' | 'lens' | 'matrieng';
type PerEyeSide = 'left' | 'right';
type PerEyePatch = Partial<{
  eyeliner: number;
  lashes: number;
  eyeshadow: string | null;
  eyeshadowIntensity: number;
}>;

const SAVED_COMBOS_KEY = 'meanh-saved-makeup-combos';

function Slider({
  label,
  value,
  onChange,
  onStart,
  onEnd,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
}) {
  // VÒNG 76 (feat): như Slider dùng chung.
  const undo = useSliderUndo(onStart, onEnd);
  return (
    <div className="mb-1">
      <div className="flex items-center justify-between text-xs font-medium text-text-dark">
        <span>{label}</span>
        <span className="text-pink-500">{Math.round(value * 100)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onPointerDown={undo.onPointerDown}
        onPointerUp={undo.onPointerUp}
        onPointerCancel={undo.onPointerCancel}
        onLostPointerCapture={undo.onLostPointerCapture}
        onBlur={undo.onBlur}
        onChange={(e) => undo.change(() => onChange(Number(e.target.value)))}
      />
    </div>
  );
}

function GroupTitle({ children }: { children: ReactNode }) {
  return (
    <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
      {children}
    </div>
  );
}

function ColorGrid({
  colors,
  selected,
  onSelect,
  columns,
  size,
}: {
  colors: string[];
  selected: string;
  onSelect: (color: string) => void;
  columns: 6 | 8;
  size: 'h-8 w-8' | 'h-9 w-9';
}) {
  return (
    <div className={`grid ${columns === 8 ? 'grid-cols-8' : 'grid-cols-6'} gap-2`}>
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`Chọn màu ${color}`}
          aria-pressed={selected === color}
          onClick={() => onSelect(color)}
          className={`${size} rounded-full border-2 ${
            selected === color ? 'border-pink-500 ring-2 ring-pink-200' : 'border-white'
          }`}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}

function getSavedCombos(): SavedCombo[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SAVED_COMBOS_KEY) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is SavedCombo =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.makeup === 'object' &&
        item.makeup !== null,
    );
  } catch {
    return [];
  }
}

export default function MakeupPanel({ state, patch, begin, end, faceState }: PanelProps) {
  const [mkTab, setMkTab] = useState<MakeupTab>('son');
  const [savedCombos, setSavedCombos] = useState<SavedCombo[]>(() => getSavedCombos());

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_COMBOS_KEY, JSON.stringify(savedCombos));
    } catch {
      // localStorage may be unavailable or full.
    }
  }, [savedCombos]);

  const makeup = state.makeup;
  const updateMakeup = (next: MakeupState) => patch({ makeup: next });
  const setPerEye = (side: PerEyeSide, p: PerEyePatch) => {
    const cur = state.makeup.perEye;
    if (!cur) return;
    patch({
      makeup: {
        ...state.makeup,
        perEye: { ...cur, [side]: { ...cur[side], ...p } },
      },
    });
  };

  // VÒNG 76 (feat): các nút bấm rời (chọn màu, bật/tắt, combo...) gọi qua
  // wrapper này để để lại 1 mục undo; slider vẫn gọi updateMakeup /
  // setPerEye trực tiếp với onStart/onEnd của Slider nên 1 lần kéo chỉ
  // ra 1 mục (wrapper mà gọi từ onChange của slider sẽ tách nhỏ — cấm).
  const applyMakeupClick = (next: MakeupState) => {
    begin();
    updateMakeup(next);
    end();
  };
  const setPerEyeClick = (side: PerEyeSide, p: PerEyePatch) => {
    begin();
    setPerEye(side, p);
    end();
  };

  const tabs: { id: MakeupTab; label: string }[] = [
    { id: 'son', label: 'Son môi' },
    { id: 'ma', label: 'Má hồng' },
    { id: 'mat', label: 'Kẻ mắt' },
    { id: 'mi', label: 'Lông mi' },
    { id: 'phan', label: 'Phấn mắt' },
    { id: 'sang', label: 'Highlight' },
    { id: 'khoi', label: 'Contour' },
    { id: 'may', label: 'Lông mày' },
    { id: 'lens', label: 'Lens & bọng mắt' },
    { id: 'matrieng', label: 'Riêng từng mắt' },
  ];

  const savedMakeup = (makeup: MakeupState, key: string) => {
    const id = `${key}-${Date.now()}`;
    const name = new Date().toLocaleString('vi-VN');
    setSavedCombos((current) => [...current, { id, name: `Combo ${name}`, makeup }]);
  };

  const applySavedCombo = (face: SavedCombo) => {
    begin();
    patch({ makeup: face.makeup });
    end();
  };

  const renderPerEye = (side: PerEyeSide) => {
    const eye = makeup.perEye?.[side];
    if (!eye) return null;

    return (
      <div key={side} className="rounded-lg border border-pink-100 p-2">
        <GroupTitle>{side === 'left' ? 'Mắt trái' : 'Mắt phải'}</GroupTitle>
        <Slider
          label={`Kẻ mắt ${side === 'left' ? 'trái' : 'phải'}`}
          value={eye.eyeliner}
          onStart={begin}
          onEnd={end}
          onChange={(v) => setPerEye(side, { eyeliner: v })}
        />
        <Slider
          label={`Lông mi ${side === 'left' ? 'trái' : 'phải'}`}
          value={eye.lashes}
          onStart={begin}
          onEnd={end}
          onChange={(v) => setPerEye(side, { lashes: v })}
        />
        <div className="my-2 flex flex-wrap gap-1">
          <button
            type="button"
            className={`rounded-full border px-2 py-1 text-xs ${
              eye.eyeshadow === null ? 'border-pink-400 bg-pink-50 text-pink-600' : 'border-pink-100'
            }`}
            onClick={() => setPerEyeClick(side, { eyeshadow: null })}
          >
            Không phấn
          </button>
          {EYESHADOW_COLORS.slice(0, 4).map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Chọn màu phấn ${color}`}
              aria-pressed={eye.eyeshadow === color}
              className={`h-7 w-7 rounded-full border-2 ${
                eye.eyeshadow === color ? 'border-pink-500 ring-2 ring-pink-200' : 'border-white'
              }`}
              style={{ backgroundColor: color }}
              onClick={() =>
                setPerEyeClick(side, {
                  eyeshadow: color,
                  eyeshadowIntensity: eye.eyeshadowIntensity || 0.5,
                })
              }
            />
          ))}
        </div>
        <Slider
          label={`Phấn mắt ${side === 'left' ? 'trái' : 'phải'}`}
          value={eye.eyeshadowIntensity}
          onStart={begin}
          onEnd={end}
          onChange={(v) =>
            setPerEye(side, {
              eyeshadow: eye.eyeshadow ?? makeup.eyeshadow.color,
              eyeshadowIntensity: v,
            })
          }
        />
      </div>
    );
  };

  return (
    <div className="space-y-2">
      {faceState !== 'ok' && (
        <p className="rounded-lg bg-pink-50 px-3 py-2 text-xs text-pink-600">
          Đang phân tích khuôn mặt...
        </p>
      )}

      <div className="flex gap-1 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMkTab(tab.id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs ${
              mkTab === tab.id
                ? 'border-pink-400 bg-pink-50 text-pink-600'
                : 'border-pink-100 bg-white text-text-dark'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <GroupTitle>Combo trang điểm</GroupTitle>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {MAKEUP_COMBOS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              begin();
              patch({
                makeup: {
                  ...state.makeup,
                  combo: c.id,
                  lipstick: {
                    on: true,
                    color: c.lip.color,
                    style: c.lip.style,
                    intensity: c.lip.intensity,
                  },
                  blush: { on: true, color: c.blush.color, intensity: c.blush.intensity },
                  blushPosition: c.blushPosition ?? 'cheek',
                  brows: {
                    on: !!c.brow,
                    color: c.brow?.color ?? '#5B3A29',
                    intensity: c.brow?.intensity ?? 0.5,
                  },
                  browStyle: c.brow?.style ?? 'natural',
                  eyeshadow: {
                    on: c.eye.intensity > 0,
                    color: c.eye.color,
                    intensity: c.eye.intensity,
                  },
                  eyeliner: { on: c.liner > 0, color: '#2b1a22', intensity: c.liner },
                  lashes: { on: c.lashes > 0, intensity: c.lashes },
                  highlight: { on: c.highlight > 0, intensity: c.highlight },
                  contour: { on: c.contour > 0, intensity: c.contour },
                  aegyoSal: { on: (c.aegyo ?? 0) > 0, intensity: c.aegyo ?? 0.4 },
                  lens: {
                    on: !!c.lens,
                    color: c.lens?.color ?? '#6b4a2f',
                    intensity: c.lens?.intensity ?? 0.5,
                  },
                  perEye: null,
                },
              });
              end();
            }}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs ${
              makeup.combo === c.id
                ? 'border-pink-400 bg-pink-50 text-pink-600'
                : 'border-pink-100 bg-white'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {mkTab === 'son' && (
        <div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['matte', 'Lì'],
                ['gloss', 'Bóng'],
                ['sheer', 'Mờ'],
                ['gradient', 'Ombre'],
              ] as const
            ).map(([style, label]) => (
              <button
                key={style}
                type="button"
                onClick={() =>
                  applyMakeupClick({
                    ...makeup,
                    lipstick: { ...makeup.lipstick, on: true, style },
                  })
                }
                className="rounded-full border border-pink-200 px-3 py-1 text-xs"
              >
                {label}
              </button>
            ))}
          </div>
          <ColorGrid
            colors={LIP_COLORS}
            selected={makeup.lipstick.color}
            columns={8}
            size="h-8 w-8"
            onSelect={(color) =>
              applyMakeupClick({
                ...makeup,
                lipstick: { ...makeup.lipstick, on: true, color },
              })
            }
          />
          <Slider
            label="Độ đậm"
            value={makeup.lipstick.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(intensity) =>
              updateMakeup({
                ...makeup,
                lipstick: { ...makeup.lipstick, on: true, intensity },
              })
            }
          />
          <button
            type="button"
            className="rounded-full border border-pink-200 px-3 py-1 text-xs"
            onClick={() =>
              applyMakeupClick({
                ...makeup,
                lipstick: { ...makeup.lipstick, on: false },
              })
            }
          >
            Tắt son
          </button>
        </div>
      )}

      {mkTab === 'ma' && (
        <div>
          <ColorGrid
            colors={BLUSH_COLORS}
            selected={makeup.blush.color}
            columns={6}
            size="h-9 w-9"
            onSelect={(color) =>
              applyMakeupClick({ ...makeup, blush: { ...makeup.blush, on: true, color } })
            }
          />
          <Slider
            label="Độ đậm"
            value={makeup.blush.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(intensity) =>
              updateMakeup({
                ...makeup,
                blush: { ...makeup.blush, on: true, intensity },
              })
            }
          />
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['cheek', 'Gò má'],
                ['igari', 'Say rượu'],
                ['nose', 'Sống mũi'],
                ['temple', 'Thái dương'],
                ['round', 'Tròn xinh'],
              ] as const
            ).map(([position, label]) => (
              <button
                key={position}
                type="button"
                onClick={() =>
                  applyMakeupClick({
                    ...makeup,
                    blushPosition: position,
                    blush: { ...makeup.blush, on: true },
                  })
                }
                className={`rounded-full border px-2 py-1 text-xs ${
                  makeup.blushPosition === position
                    ? 'border-pink-500 bg-pink-500 text-white'
                    : 'border-pink-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {mkTab === 'mat' && (
        <div>
          <Slider
            label="Độ đậm"
            value={makeup.eyeliner.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(intensity) =>
              updateMakeup({
                ...makeup,
                eyeliner: { ...makeup.eyeliner, on: true, intensity },
              })
            }
          />
          <button
            type="button"
            className="rounded-full border border-pink-200 px-3 py-1 text-xs"
            onClick={() =>
              applyMakeupClick({
                ...makeup,
                eyeliner: { ...makeup.eyeliner, on: false },
              })
            }
          >
            Tắt
          </button>
        </div>
      )}

      {mkTab === 'mi' && (
        <div>
          <Slider
            label="Độ đậm"
            value={makeup.lashes.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(intensity) =>
              updateMakeup({ ...makeup, lashes: { ...makeup.lashes, on: true, intensity } })
            }
          />
          <button
            type="button"
            className="rounded-full border border-pink-200 px-3 py-1 text-xs"
            onClick={() =>
              applyMakeupClick({ ...makeup, lashes: { ...makeup.lashes, on: false } })
            }
          >
            Tắt
          </button>
        </div>
      )}

      {mkTab === 'phan' && (
        <div>
          <ColorGrid
            colors={EYESHADOW_COLORS}
            selected={makeup.eyeshadow.color}
            columns={8}
            size="h-8 w-8"
            onSelect={(color) =>
              applyMakeupClick({
                ...makeup,
                eyeshadow: { ...makeup.eyeshadow, on: true, color },
              })
            }
          />
          <Slider
            label="Độ đậm"
            value={makeup.eyeshadow.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(intensity) =>
              updateMakeup({
                ...makeup,
                eyeshadow: { ...makeup.eyeshadow, on: true, intensity },
              })
            }
          />
        </div>
      )}

      {mkTab === 'sang' && (
        <div>
          <Slider
            label="Độ đậm"
            value={makeup.highlight.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(intensity) =>
              updateMakeup({
                ...makeup,
                highlight: { ...makeup.highlight, on: true, intensity },
              })
            }
          />
          <button
            type="button"
            className="rounded-full border border-pink-200 px-3 py-1 text-xs"
            onClick={() =>
              applyMakeupClick({
                ...makeup,
                highlight: { ...makeup.highlight, on: false },
              })
            }
          >
            Tắt
          </button>
        </div>
      )}

      {mkTab === 'khoi' && (
        <div>
          <Slider
            label="Độ đậm"
            value={makeup.contour.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(intensity) =>
              updateMakeup({
                ...makeup,
                contour: { ...makeup.contour, on: true, intensity },
              })
            }
          />
          <button
            type="button"
            className="rounded-full border border-pink-200 px-3 py-1 text-xs"
            onClick={() =>
              applyMakeupClick({
                ...makeup,
                contour: { ...makeup.contour, on: false },
              })
            }
          >
            Tắt
          </button>
        </div>
      )}

      {mkTab === 'may' && (
        <div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['natural', 'Tự nhiên'],
                ['straight', 'Mày ngang'],
                ['arched', 'Mày cong'],
                ['willow', 'Lá liễu'],
              ] as const
            ).map(([style, label]) => (
              <button
                key={style}
                type="button"
                onClick={() =>
                  applyMakeupClick({
                    ...makeup,
                    browStyle: style,
                    brows: { ...makeup.brows, on: true },
                  })
                }
                className="rounded-full border border-pink-200 px-3 py-1 text-xs"
              >
                {label}
              </button>
            ))}
          </div>
          <ColorGrid
            colors={['#5B3A29', '#4A3428', '#2B1D16', '#7A5A44', '#8A6D4B']}
            selected={makeup.brows.color}
            columns={6}
            size="h-9 w-9"
            onSelect={(color) =>
              applyMakeupClick({ ...makeup, brows: { ...makeup.brows, on: true, color } })
            }
          />
          <Slider
            label="Độ đậm"
            value={makeup.brows.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(intensity) =>
              updateMakeup({
                ...makeup,
                brows: { ...makeup.brows, on: true, intensity },
              })
            }
          />
          <button
            type="button"
            className="rounded-full border border-pink-200 px-3 py-1 text-xs"
            onClick={() =>
              applyMakeupClick({ ...makeup, brows: { ...makeup.brows, on: false } })
            }
          >
            Tắt lông mày
          </button>
        </div>
      )}

      {mkTab === 'lens' && (
        <div>
          <GroupTitle>Lens màu mắt</GroupTitle>
          <ColorGrid
            colors={LENS_COLORS}
            selected={makeup.lens.color}
            columns={8}
            size="h-8 w-8"
            onSelect={(color) =>
              applyMakeupClick({ ...makeup, lens: { ...makeup.lens, on: true, color } })
            }
          />
          <Slider
            label="Độ đậm lens"
            value={makeup.lens.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(intensity) =>
              updateMakeup({ ...makeup, lens: { ...makeup.lens, on: true, intensity } })
            }
          />
          <button
            type="button"
            className="rounded-full border border-pink-200 px-3 py-1 text-xs"
            onClick={() => applyMakeupClick({ ...makeup, lens: { ...makeup.lens, on: false } })}
          >
            Tắt lens
          </button>
          <GroupTitle>Bọng mắt cười (aegyo-sal)</GroupTitle>
          <Slider
            label="Độ rõ"
            value={makeup.aegyoSal.intensity}
            onStart={begin}
            onEnd={end}
            onChange={(intensity) =>
              updateMakeup({
                ...makeup,
                aegyoSal: { ...makeup.aegyoSal, on: true, intensity },
              })
            }
          />
          <button
            type="button"
            className="rounded-full border border-pink-200 px-3 py-1 text-xs"
            onClick={() =>
              applyMakeupClick({ ...makeup, aegyoSal: { ...makeup.aegyoSal, on: false } })
            }
          >
            Tắt bọng mắt
          </button>
        </div>
      )}

      {mkTab === 'matrieng' && (
        <div className="space-y-2">
          <button
            type="button"
            className="w-full rounded-lg border border-pink-200 px-3 py-2 text-sm"
            onClick={() => {
              if (makeup.perEye) {
                applyMakeupClick({ ...makeup, perEye: null });
                return;
              }
              applyMakeupClick({
                ...makeup,
                perEye: {
                  left: {
                    eyeliner: makeup.eyeliner.intensity,
                    lashes: makeup.lashes.intensity,
                    eyeshadow: makeup.eyeshadow.color,
                    eyeshadowIntensity: makeup.eyeshadow.intensity,
                  },
                  right: {
                    eyeliner: makeup.eyeliner.intensity,
                    lashes: makeup.lashes.intensity,
                    eyeshadow: makeup.eyeshadow.color,
                    eyeshadowIntensity: makeup.eyeshadow.intensity,
                  },
                },
              });
            }}
          >
            Trang điểm riêng từng mắt: {makeup.perEye ? 'Bật' : 'Tắt'}
          </button>
          {makeup.perEye && (
            <div className="space-y-2">
              {renderPerEye('left')}
              {renderPerEye('right')}
            </div>
          )}
        </div>
      )}

      <GroupTitle>Combo đã lưu</GroupTitle>
      <button
        type="button"
        className="w-full rounded-lg bg-pink-500 px-3 py-2 text-sm font-medium text-white"
        onClick={() => savedMakeup(makeup, 'mk')}
      >
        Lưu combo này
      </button>
      <div className="space-y-1">
        {savedCombos.map((face) => (
          <div
            key={face.id}
            className="flex items-center gap-2 rounded-lg border border-pink-100 px-2 py-1.5 text-xs"
          >
            <span className="min-w-0 flex-1 truncate">{face.name}</span>
            <button
              type="button"
              className="rounded-full border border-pink-200 px-2 py-1"
              onClick={() => applySavedCombo(face)}
            >
              Áp dụng
            </button>
            <button
              type="button"
              className="rounded-full border border-pink-200 px-2 py-1"
              onClick={() => setSavedCombos((current) => current.filter((item) => item.id !== face.id))}
            >
              Xoá
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
