/* UI dùng chung cho panel tool (vòng 8): Slider + GroupTitle.
 * Tách từ Editor.tsx để các panel riêng trong src/components/tools/panels/ dùng chung.
 */
import type { ReactNode } from 'react';

export function Slider({
  label,
  value,
  onChange,
  onStart,
  onEnd,
  min = 0,
  max = 1,
  step = 0.01,
  format,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (v: number) => string;
}) {
  return (
    <div className="mb-1">
      <div className="flex items-center justify-between text-xs font-medium text-text-dark">
        <span>{label}</span>
        <span className="text-pink-500">{format ? format(value) : Math.round(value * 100)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--pct' as string]: `${((value - min) / (max - min)) * 100}%` }}
        onPointerDown={onStart}
        onPointerUp={onEnd}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function GroupTitle({ children }: { children: ReactNode }) {
  return <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">{children}</div>;
}
