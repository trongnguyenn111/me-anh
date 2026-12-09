import type { PanelProps } from '../registry';

export default function SparklePanel({ state, patch, begin, end }: PanelProps) {
  const setSparkle = (changes: Partial<typeof state.sparkle>) => {
    patch({
      sparkle: {
        ...state.sparkle,
        ...changes,
      },
    });
  };

  return (
    <div>
      <label className="block">
        <span className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
          Lấp lánh Kira-Kira
        </span>
        <input
          className="w-full accent-pink-500"
          type="range"
          min="0"
          max="100"
          step="1"
          value={state.sparkle.kira * 100}
          onChange={(event) =>
            setSparkle({ kira: Number(event.currentTarget.value) / 100 })
          }
          onPointerDown={begin}
          onPointerUp={end}
        />
      </label>

      <label className="block">
        <span className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
          Lăng kính cầu vồng
        </span>
        <input
          className="w-full accent-pink-500"
          type="range"
          min="0"
          max="100"
          step="1"
          value={state.sparkle.prism * 100}
          onChange={(event) =>
            setSparkle({ prism: Number(event.currentTarget.value) / 100 })
          }
          onPointerDown={begin}
          onPointerUp={end}
        />
      </label>

      <label className="block">
        <span className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
          Phim 35mm
        </span>
        <input
          className="w-full accent-pink-500"
          type="range"
          min="0"
          max="100"
          step="1"
          value={state.sparkle.film * 100}
          onChange={(event) =>
            setSparkle({ film: Number(event.currentTarget.value) / 100 })
          }
          onPointerDown={begin}
          onPointerUp={end}
        />
      </label>

      <p className="mb-3 text-[11px] text-text-dark/60">
        Kira-Kira tìm điểm sáng nhất trong ảnh để gắn sao; phim 35mm thêm hạt +
        bụi + xước giả lập.
      </p>

      <label className="flex items-center gap-2 text-sm text-text-dark">
        <input
          type="checkbox"
          checked={state.sparkle.dateStamp}
          onChange={(event) =>
            setSparkle({ dateStamp: event.currentTarget.checked })
          }
        />
        <span>Đóng dấu ngày kiểu máy phim</span>
      </label>
    </div>
  );
}
