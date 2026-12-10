/* Panel Tóc — vòng 8: nhuộm tóc 6 màu + độ đậm/bóng/phồng.
 * Engine: src/lib/engine/hair.ts (MediaPipe selfie_multiclass, CPU).
 */
import { HAIR_DYE_COLORS } from '../../../lib/engine/hair';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';

export default function HairPanel({
  state,
  patch,
  begin,
  end,
  hairCoverage,
  hairStatus,
  requestHairAnalysis,
}: PanelProps) {
  const hair = state.hair;
  return (
    <>
      <GroupTitle>Màu nhuộm tóc</GroupTitle>
      <div className="mb-2 grid grid-cols-6 gap-2">
        {HAIR_DYE_COLORS.map((c) => (
          <button
            key={c.id}
            onClick={() => {
              // VÒNG 76 (feat): chọn màu tóc là 1 thay đổi rời — 1 mục undo.
              begin();
              patch({ hair: { ...hair, color: c.hex, intensity: hair.intensity > 0 ? hair.intensity : 0.7 } });
              end();
            }}
            className="flex flex-col items-center gap-1"
            aria-label={c.label}
            title={`${c.label} — ${c.desc}`}
          >
            <span
              className={`block h-10 w-10 rounded-full border-2 shadow-soft ${
                hair.color === c.hex ? 'border-pink-500' : 'border-white'
              }`}
              style={{ background: c.hex }}
            />
            <span className="w-12 truncate text-center text-[10px] font-medium text-text-dark">{c.label}</span>
          </button>
        ))}
      </div>
      <button
        onClick={() => {
          begin();
          patch({ hair: { ...hair, color: '' } });
          end();
        }}
        className="mb-1 text-xs text-text-dark underline"
      >
        Không nhuộm
      </button>
      <Slider label="Độ đậm" value={hair.intensity} onStart={begin} onEnd={end}
        onChange={(v) => patch({ hair: { ...hair, color: hair.color || '#7A5A44', intensity: v } })} />
      <Slider label="Độ bóng" value={hair.shine} onStart={begin} onEnd={end}
        onChange={(v) => patch({ hair: { ...hair, shine: v } })} />
      <Slider label="Độ phồng" value={hair.volume} onStart={begin} onEnd={end}
        onChange={(v) => patch({ hair: { ...hair, volume: v } })} />
      <p className="mt-1 text-xs text-text-dark">
        {hairStatus === 'loading' && 'Đang phân tích tóc...'}
        {hairStatus === 'ready' && hairCoverage != null &&
          `Đã tìm thấy tóc: ${Math.round(hairCoverage * 100)}% diện tích ảnh.`}
        {hairStatus === 'ready' && hairCoverage == null && 'Đã phân tích xong.'}
        {hairStatus === 'error' && 'Không tải được model tóc — thử lại khi có mạng (model sẽ tải từ CDN).'}
        {hairStatus === 'no-person' && 'Không tìm thấy người/tóc trong ảnh này.'}
        {(!hairStatus || hairStatus === 'idle') && 'Mở tool Tóc để phân tích vùng tóc trước khi nhuộm.'}
      </p>
      {requestHairAnalysis && (
        <button onClick={requestHairAnalysis} className="mt-1 text-xs font-semibold text-pink-600 underline">
          Phân tích lại tóc
        </button>
      )}
      <p className="mt-1 text-[11px] leading-snug text-text-dark/70">
        Nhuộm giữ độ sáng sợi tóc; model tóc 16 MB tải lần đầu (local, fallback CDN).
      </p>
    </>
  );
}
