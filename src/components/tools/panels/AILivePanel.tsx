/* Panel Ảnh động (AI Live gần đúng) — VÒNG 40 (F2).
 * Từ 1 ảnh tĩnh tạo clip ngắn: Ken Burns (zoom/pan chậm) + parallax nhẹ
 * dùng mask người nếu có (xem src/lib/engine/aiLive.ts).
 *
 * GHI RÕ TRONG UI: "Ảnh động — bản gần đúng: Ken Burns/parallax trên máy,
 * không phải AI sinh chuyển động thật của Meitu".
 * Xuất video qua canvas.captureStream() + MediaRecorder (MP4/WebM tuỳ
 * trình duyệt, tối đa 720p); không có MediaRecorder → fallback xuất GIF.
 */
import { useEffect, useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import {
  AI_LIVE_MAX_EXPORT_EDGE,
  buildSubjectCanvas,
  drawAiLiveFrame,
  exportAiLiveGif,
  maskToCanvas,
  pickRecorderMimeType,
  recordAiLiveVideo,
  sanitizeAiLive,
} from '../../../lib/engine/aiLive';
import type { AiLiveDirection } from '../../../lib/engine/types';

const DIRECTIONS: { id: AiLiveDirection; label: string; hint: string }[] = [
  { id: 'in', label: 'Zoom vào', hint: 'Phóng to dần vào giữa ảnh' },
  { id: 'out', label: 'Zoom ra', hint: 'Thu nhỏ dần từ ảnh phóng to' },
  { id: 'left', label: 'Sang trái', hint: 'Khung hình trượt sang trái' },
  { id: 'right', label: 'Sang phải', hint: 'Khung hình trượt sang phải' },
];

const FPS_OPTIONS = [12, 24, 30];

export default function AILivePanel({
  state,
  patch,
  begin,
  end,
  getPreviewCanvas,
  selectionMask,
  selectionStatus,
  selectionCoverage,
  requestSelection,
}: PanelProps) {
  const s = sanitizeAiLive(state.aiLive);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const subjRef = useRef<{ key: string; canvas: HTMLCanvasElement | null }>({
    key: '',
    canvas: null,
  });
  const [playing, setPlaying] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [download, setDownload] = useState<{ url: string; name: string; label: string } | null>(null);
  const [recMime] = useState(() => pickRecorderMimeType());

  const update = (value: Partial<typeof s>) => {
    patch({ aiLive: { ...s, ...value } });
  };

  // Cache canvas chủ thể (đã cắt theo mask) theo kích thước ảnh + mask.
  // Mọi lần sửa ảnh (state đổi) đều reset cache để khỏi vẽ chủ thể cũ.
  useEffect(() => {
    subjRef.current = { key: '', canvas: null };
  }, [state, selectionMask]);

  const getSubjectCanvas = (src: HTMLCanvasElement): HTMLCanvasElement | null => {
    if (!selectionMask) return null;
    const key = `${src.width}x${src.height}:${selectionMask.width}x${selectionMask.height}`;
    if (subjRef.current.key !== key) {
      const mc = maskToCanvas(selectionMask, src.width, src.height);
      subjRef.current = {
        key,
        canvas: mc ? buildSubjectCanvas(src, mc, src.width, src.height) : null,
      };
    }
    return subjRef.current.canvas;
  };

  // Xem trước: vòng lặp rAF vẽ từng frame Ken Burns từ ảnh xem trước.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let cancelled = false;
    const t0 = performance.now();
    const loop = (now: number) => {
      if (cancelled) return;
      const src = getPreviewCanvas?.() ?? null;
      const cv = previewRef.current;
      if (src && cv && src.width > 0 && src.height > 0) {
        const cur = sanitizeAiLive(state.aiLive);
        const durMs = cur.durationSec * 1000;
        const p = ((now - t0) % durMs) / durMs;
        const pw = Math.min(320, src.width);
        const ph = Math.max(1, Math.round((pw * src.height) / src.width));
        if (cv.width !== pw || cv.height !== ph) {
          cv.width = pw;
          cv.height = ph;
        }
        const ctx = cv.getContext('2d');
        if (ctx) {
          drawAiLiveFrame(ctx, src, getSubjectCanvas(src), src.width, src.height, p, cur, cv.width, cv.height);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, state.aiLive, selectionMask]);

  const onExport = async () => {
    const src = getPreviewCanvas?.() ?? null;
    if (!src || src.width <= 0 || src.height <= 0) {
      setError('Chưa có ảnh xem trước — mở ảnh trước đã.');
      return;
    }
    const cur = sanitizeAiLive(state.aiLive);
    setExporting(true);
    setProgress(0);
    setError(null);
    setDownload(null);
    try {
      const rec = pickRecorderMimeType();
      if (rec) {
        const scale = Math.min(1, AI_LIVE_MAX_EXPORT_EDGE / Math.max(src.width, src.height));
        const w = Math.max(1, Math.round(src.width * scale));
        const h = Math.max(1, Math.round(src.height * scale));
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const ctx = off.getContext('2d');
        if (!ctx) throw new Error('Không tạo được canvas xuất.');
        // Canvas chủ thể làm mới ở lần xuất này (không dùng cache xem trước).
        let subj: HTMLCanvasElement | null = null;
        if (selectionMask) {
          const mc = maskToCanvas(selectionMask, w, h);
          if (mc) {
            const tmp = document.createElement('canvas');
            tmp.width = w;
            tmp.height = h;
            const tctx = tmp.getContext('2d');
            if (tctx) {
              tctx.drawImage(src, 0, 0, w, h);
              subj = buildSubjectCanvas(tmp, mc, w, h);
            }
          }
        }
        const blob = await recordAiLiveVideo(
          off,
          cur,
          (p) => {
            drawAiLiveFrame(ctx, src, subj, src.width, src.height, p, cur, w, h);
          },
          setProgress,
        );
        const url = URL.createObjectURL(blob);
        setDownload({
          url,
          name: `me-anh-ailive-${Date.now()}.${rec.ext}`,
          label: rec.ext.toUpperCase(),
        });
      } else {
        const blob = await exportAiLiveGif(src, cur, selectionMask ?? null, setProgress);
        const url = URL.createObjectURL(blob);
        setDownload({ url, name: `me-anh-ailive-${Date.now()}.gif`, label: 'GIF' });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xuất ảnh động thất bại.');
    } finally {
      setExporting(false);
    }
  };

  const hasMask = !!selectionMask;
  const coverage =
    selectionCoverage !== null && selectionCoverage !== undefined
      ? Math.round(selectionCoverage * 100)
      : null;

  return (
    <div>
      <GroupTitle>Xem trước</GroupTitle>
      <div className="mb-2 overflow-hidden rounded-lg border border-black/10 bg-black/5">
        <canvas ref={previewRef} className="block h-auto w-full" />
      </div>
      <div className="mb-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white"
          onClick={() => setPlaying((v) => !v)}
        >
          {playing ? 'Tạm dừng' : 'Phát lại'}
        </button>
      </div>

      <GroupTitle>Hiệu ứng</GroupTitle>
      <div className="mb-2 flex flex-wrap gap-2">
        {DIRECTIONS.map((d) => (
          <button
            key={d.id}
            type="button"
            title={d.hint}
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              s.direction === d.id ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
            }`}
            onClick={() => {
              // VÒNG 76 (feat): đổi hướng chuyển động là 1 thay đổi rời — 1 mục undo.
              begin();
              update({ direction: d.id });
              end();
            }}
          >
            {d.label}
          </button>
        ))}
      </div>

      <Slider
        label="Độ mạnh"
        value={s.strength}
        onStart={begin}
        onEnd={end}
        onChange={(v) => update({ strength: v })}
        format={(v) => `${Math.round(v * 100)}%`}
      />
      <Slider
        label="Thời lượng"
        value={s.durationSec}
        min={1}
        max={6}
        step={1}
        onStart={begin}
        onEnd={end}
        onChange={(v) => update({ durationSec: v })}
        format={(v) => `${v}s`}
      />

      <GroupTitle>Tốc độ khung hình</GroupTitle>
      <div className="mb-2 flex flex-wrap gap-2">
        {FPS_OPTIONS.map((f) => (
          <button
            key={f}
            type="button"
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              s.fps === f ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
            }`}
            onClick={() => {
              begin();
              update({ fps: f });
              end();
            }}
          >
            {f} fps
          </button>
        ))}
      </div>

      <GroupTitle>Parallax (chủ thể)</GroupTitle>
      {hasMask ? (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Đã có mask người
          {coverage !== null ? ` (che ${coverage}% ảnh)` : ''} — chủ thể trượt
          chậm hơn nền, tạo cảm giác nổi.
        </p>
      ) : selectionStatus === 'loading' ? (
        <p className="mb-2 text-[11px] text-text-dark/60">Đang nhận diện người…</p>
      ) : selectionStatus === 'no-person' ? (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Không tìm thấy người trong ảnh — chỉ dùng Ken Burns (không có parallax).
        </p>
      ) : (
        <div className="mb-2">
          <p className="mb-2 text-[11px] text-text-dark/60">
            Chưa có mask người — chỉ dùng Ken Burns. Nhận diện người để bật
            parallax (chủ thể nổi khỏi nền).
          </p>
          <button
            type="button"
            className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
            onClick={() => requestSelection?.()}
          >
            Nhận diện người
          </button>
        </div>
      )}
      <Slider
        label="Độ lệch chủ thể"
        value={s.parallax}
        onStart={begin}
        onEnd={end}
        onChange={(v) => update({ parallax: v })}
        format={(v) => `${Math.round(v * 100)}%`}
      />

      <GroupTitle>Xuất</GroupTitle>
      <div className="mb-2 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={exporting}
          className="rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
          onClick={() => void onExport()}
        >
          {exporting ? 'Đang xuất…' : 'Xuất ảnh động'}
        </button>
        {download && (
          <a
            href={download.url}
            download={download.name}
            className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
          >
            Tải xuống ({download.label})
          </a>
        )}
      </div>
      {exporting && (
        <div className="mb-2 h-2 overflow-hidden rounded-full bg-black/10">
          <div
            className="h-full bg-pink-500 transition-all"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      )}
      {error && <p className="mb-3 mt-2 text-[11px] text-red-600">{error}</p>}
      <p className="mb-3 text-[11px] text-text-dark/60">
        Ảnh động — bản gần đúng: Ken Burns/parallax trên máy, không phải AI
        sinh chuyển động thật của Meitu. Xuất video tối đa 720p
        {recMime
          ? ` (${recMime.ext.toUpperCase()} trên trình duyệt này)`
          : ' (trình duyệt này không ghi được video — sẽ xuất GIF thay thế)'}.
        Ảnh chỉ xử lý trên thiết bị của bạn, không tải lên máy chủ.
      </p>
    </div>
  );
}
