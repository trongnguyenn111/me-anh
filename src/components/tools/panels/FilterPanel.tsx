import { useState } from 'react';
import { useSliderUndo } from './shared'; // VÒNG 76 (feat)
import {
  FILTERS,
  listFiltersByGroup,
  searchFilters,
} from '../../../lib/engine/presets';
import type { PanelProps } from '../registry';

type FilterGroup = (typeof FILTERS)[number]['group'];
type GroupOption = 'Tất cả' | FilterGroup;

const GROUPS: GroupOption[] = [
  'Tất cả',
  ...Array.from(new Set(FILTERS.map((f) => f.group))),
];

export default function FilterPanel({
  state,
  patch,
  begin,
  end,
  filterThumbs,
}: PanelProps) {
  // VÒNG 76 (feat): undo cho chọn filter + thanh cường độ.
  const undo = useSliderUndo(begin, end);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<GroupOption>('Tất cả');

  const visible = query.trim()
    ? searchFilters(query)
    : group !== 'Tất cả'
      ? listFiltersByGroup(group)
      : FILTERS;

  return (
    <div className="space-y-3">
      <input
        type="search"
        placeholder="Tìm filter… (vd: lomo, kodak, ccd)"
        className="field w-full !min-h-[40px] text-sm"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {GROUPS.map((g) => {
          const count =
            g === 'Tất cả' ? FILTERS.length : listFiltersByGroup(g).length;
          const active = group === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGroup(g);
                if (query) setQuery('');
              }}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                active
                  ? 'bg-pink-500 text-white'
                  : 'bg-pink-50 text-pink-600'
              }`}
            >
              {g} ({count})
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="text-xs text-text-dark">Không tìm thấy filter nào khớp.</p>
      ) : (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {visible.map((f) => {
            const thumb = filterThumbs.find((t) => t.id === f.id);
            const selected = state.filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  begin();
                  patch({ filter: f.id });
                  end();
                }}
                className="shrink-0 text-center"
              >
                <span
                  className={`block h-16 w-16 overflow-hidden rounded-xl border-2 ${
                    selected ? 'border-pink-500' : 'border-white'
                  } bg-pink-50 shadow-soft`}
                >
                  {thumb?.url && (
                    <img
                      src={thumb.url}
                      alt={f.name}
                      className="h-full w-full object-cover"
                    />
                  )}
                </span>
                <span
                  className={`mt-1 block w-16 truncate text-[10px] font-medium ${
                    selected ? 'text-pink-600' : 'text-text-dark'
                  }`}
                >
                  {f.name}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mb-1">
        <div className="flex items-center justify-between text-xs font-medium text-text-dark">
          <span>Cường độ</span>
          <span className="text-pink-500">
            {Math.round(state.filterStrength * 100)}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={state.filterStrength}
          style={{ ['--pct' as string]: `${state.filterStrength * 100}%` }}
          onPointerDown={undo.onPointerDown}
          onPointerUp={undo.onPointerUp}
          onPointerCancel={undo.onPointerCancel}
          onLostPointerCapture={undo.onLostPointerCapture}
          onBlur={undo.onBlur}
          onChange={(e) => undo.change(() => patch({ filterStrength: Number(e.target.value) }))}
        />
      </div>

      <p className="text-[11px] text-text-dark/70">
        {FILTERS.length} filter — gõ tên hoặc từ khoá (lomo, ccd, kodak, pastel…) để tìm nhanh.
      </p>
    </div>
  );
}
