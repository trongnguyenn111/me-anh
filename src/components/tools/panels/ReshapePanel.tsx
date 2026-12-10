import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PanelProps } from '../registry';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)
import type { LiquifyState, ReshapeState } from '../../../lib/engine/types';

type SavedFace = {
  id: string;
  name: string;
  reshape: ReshapeState;
  liquify: LiquifyState;
};

function Slider({
  label,
  value,
  onChange,
  onStart,
  onEnd,
  min = 0,
  max = 1,
  step = 0.01,
  formatValue,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
  min?: number;
  max?: number;
  step?: number;
  formatValue?: (v: number) => string;
}) {
  // VÒNG 76 (feat): như Slider dùng chung.
  const undo = useSliderUndo(onStart, onEnd);
  const percentage = ((value - min) / (max - min)) * 100;

  return (
    <div className="mb-1">
      <div className="flex items-center justify-between text-xs font-medium text-text-dark">
        <span>{label}</span>
        <span className="text-pink-500">
          {formatValue
            ? formatValue(value)
            : min === 0 && max === 1
              ? Math.round(value * 100)
              : `${Math.round(value * 100)}%`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--pct' as string]: `${percentage}%` }}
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

export default function ReshapePanel({
  state,
  patch,
  begin,
  end,
  faceState,
  liquifyMode,
  setLiquifyMode,
  liquifySize,
  setLiquifySize,
  liquifyStrength,
  setLiquifyStrength,
}: PanelProps) {
  const [savedList, setSavedList] = useState<SavedFace[]>([]);

  const currentLiquifyMode = liquifyMode ?? 'off';
  const currentLiquifySize = liquifySize ?? 0.12;
  const currentLiquifyStrength = liquifyStrength ?? 0.7;

  useEffect(() => {
    try {
      const raw = localStorage.getItem('meanh-saved-faces');
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      setSavedList(Array.isArray(parsed) ? (parsed as SavedFace[]) : []);
    } catch {
      setSavedList([]);
    }
  }, []);

  const updateSavedList = (list: SavedFace[]) => {
    setSavedList(list);
    localStorage.setItem('meanh-saved-faces', JSON.stringify(list));
  };

  const saveFace = () => {
    let oldList: SavedFace[] = [];

    try {
      const raw = localStorage.getItem('meanh-saved-faces');
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      oldList = Array.isArray(parsed) ? (parsed as SavedFace[]) : [];
    } catch {
      oldList = [];
    }

    const now = new Date();
    const savedFace: SavedFace = {
      id: `face-${Date.now()}`,
      name: `Khuôn mặt ${now.toLocaleDateString('vi-VN')} ${now.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      })}`,
      reshape: state.reshape,
      liquify: state.liquify,
    };

    updateSavedList([...oldList, savedFace]);
  };

  const applyFace = (face: SavedFace) => {
    begin();
    patch({
      reshape: face.reshape,
      liquify: face.liquify,
    });
    end();
  };

  const deleteFace = (id: string) => {
    const nextList = savedList.filter((face) => face.id !== id);
    updateSavedList(nextList);
  };

  return (
    <div>
      <GroupTitle>Nắn mặt</GroupTitle>

      <p className="mb-1 text-[11px] leading-snug text-text-dark">
        Kéo trực tiếp trên ảnh: 2 bên má để thu nhỏ mặt, cằm để V-line, mắt để to hơn — hoặc dùng
        thanh trượt bên dưới.
      </p>

      {faceState !== 'ok' && <p className="text-xs text-text-dark">Đang phân tích khuôn mặt...</p>}

      <Slider
        label="Thu nhỏ mặt"
        value={state.reshape.face}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, face: v } })}
      />
      <Slider
        label="Mắt to"
        value={state.reshape.eyes}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, eyes: v } })}
      />
      <Slider
        label="Mũi cao, thon"
        value={state.reshape.nose}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, nose: v } })}
      />
      <Slider
        label="Môi đầy"
        value={state.reshape.lips}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, lips: v } })}
      />
      <Slider
        label="Cằm V-line"
        value={state.reshape.chin}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, chin: v } })}
      />
      <Slider
        label="Kéo dài chân"
        value={state.reshape.legs}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, legs: v } })}
      />
      <Slider
        label="Gò má"
        value={state.reshape.cheekbones}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, cheekbones: v } })}
      />
      <Slider
        label="Nâng cơ mặt"
        value={state.reshape.lift}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, lift: v } })}
      />
      <Slider
        label="Đầy mặt (Plump)"
        value={state.reshape.plump}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, plump: v } })}
      />
      <p className="mb-1 text-[11px] leading-snug text-text-dark">
        Plump — làm đầy má/mặt (bản gần đúng 2D).
      </p>
      <Slider
        label="Trán cao"
        value={state.reshape.forehead}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, forehead: v } })}
      />
      <Slider
        label="Cỡ đầu (Head Size)"
        value={state.reshape.headSize ?? 0}
        min={-100}
        max={100}
        step={1}
        formatValue={(v) => `${Math.round(v)}%`}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, headSize: v } })}
      />
      <p className="mb-1 text-[11px] leading-snug text-text-dark">
        Cỡ đầu — chỉnh kích thước đầu (bản gần đúng 2D).
      </p>
      <Slider
        label="Đường chân tóc"
        value={state.reshape.hairline}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, hairline: v } })}
      />
      <Slider
        label="Mắt dài"
        value={state.reshape.eyeRound}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, eyeRound: v } })}
      />
      <Slider
        label="Giãn khoảng cách mắt"
        value={state.reshape.eyeDistance}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, eyeDistance: v } })}
      />
      <Slider
        label="Đuôi mắt xếch"
        value={state.reshape.eyeTail}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, eyeTail: v } })}
      />
      <Slider
        label="Sống mũi & đầu mũi"
        value={state.reshape.noseBridge}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, noseBridge: v } })}
      />
      <Slider
        label="Nâng khóe cười"
        value={state.reshape.smileLift}
        onStart={begin}
        onEnd={end}
        onChange={(v) => patch({ reshape: { ...state.reshape, smileLift: v } })}
      />

      <GroupTitle>Cọ liquify</GroupTitle>

      <div className="mb-2 flex gap-1">
        <button
          type="button"
          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
            currentLiquifyMode === 'off' ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
          }`}
          onClick={() => setLiquifyMode?.('off')}
        >
          Tắt cọ
        </button>
        <button
          type="button"
          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
            currentLiquifyMode === 'push' ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
          }`}
          onClick={() => setLiquifyMode?.('push')}
        >
          Đẩy
        </button>
        <button
          type="button"
          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
            currentLiquifyMode === 'freeze'
              ? 'bg-pink-500 text-white'
              : 'bg-pink-50 text-pink-600'
          }`}
          onClick={() => setLiquifyMode?.('freeze')}
        >
          Khoá vùng
        </button>
      </div>

      {currentLiquifyMode !== 'off' && (
        <>
          <Slider
            label="Cỡ cọ"
            value={currentLiquifySize}
            min={0.03}
            max={0.3}
            step={0.01}
            onChange={(v) => setLiquifySize?.(v)}
          />
          <Slider
            label="Độ mạnh"
            value={currentLiquifyStrength}
            min={0.1}
            max={1}
            step={0.05}
            onChange={(v) => setLiquifyStrength?.(v)}
          />
        </>
      )}

      {state.liquify.points.length + state.liquify.freeze.length > 0 && (
        <button
          type="button"
          className="text-xs text-text-dark underline"
          onClick={() => {
            begin();
            patch({ liquify: { points: [], freeze: [] } });
            end();
          }}
        >
          Xoá hết nét cọ
        </button>
      )}

      <p className="text-[11px] leading-snug text-text-dark">
        Chế độ Đẩy: kéo trên ảnh để đẩy vùng mặt theo hướng kéo. Chế độ Khoá: chạm để khoá vùng
        không bị đẩy.
      </p>

      <GroupTitle>Khuôn mặt đã lưu</GroupTitle>

      <button
        type="button"
        className="mt-1 w-full rounded-2xl bg-pink-500 py-2.5 text-sm font-semibold text-white"
        onClick={saveFace}
      >
        Lưu khuôn mặt này
      </button>

      <div className="mt-2 space-y-1">
        {savedList.length === 0 ? (
          <p className="text-xs text-text-dark">Chưa lưu khuôn mặt nào.</p>
        ) : (
          savedList.map((face) => (
            <div key={face.id} className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-xs text-text-dark">{face.name}</span>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  className="rounded-full bg-pink-50 px-2 py-1 text-[11px] font-semibold text-pink-600"
                  onClick={() => applyFace(face)}
                >
                  Áp dụng
                </button>
                <button
                  type="button"
                  className="rounded-full bg-pink-50 px-2 py-1 text-[11px] font-semibold text-pink-600"
                  onClick={() => deleteFace(face.id)}
                >
                  Xoá
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
