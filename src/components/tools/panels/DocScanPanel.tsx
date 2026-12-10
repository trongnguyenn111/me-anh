import { useCallback, useEffect, useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import {
  DEFAULT_CORNERS,
  applyPerspectiveWarp,
  type PerspectiveCorners,
} from '../../../lib/engine/perspective';
import {
  detectDocumentCorners,
  docScanOutputSize,
  enhanceScan,
  DOCSCAN_MAX_SIDE,
  type DocScanState,
} from '../../../lib/engine/docscan';
import { canvasToBlob, downloadBlob } from '../../../lib/image';

const CORNER_KEYS: (keyof PerspectiveCorners)[] = ['nw', 'ne', 'se', 'sw'];
const CORNER_LABELS: Record<keyof PerspectiveCorners, string> = {
  nw: 'Trên-trái',
  ne: 'Trên-phải',
  se: 'Dưới-phải',
  sw: 'Dưới-trái',
};
const EDIT_W = 360;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Dựng canvas scan đầy đủ: warp phối cảnh (tái dùng
 * applyPerspectiveWarp — tứ giác kéo về đầy khung) -> tỉ lệ A4
 * (nếu chọn) -> tăng chất lượng scan (nếu bật).
 */
function buildScanCanvas(
  source: HTMLCanvasElement,
  corners: PerspectiveCorners,
  opts: DocScanState,
): HTMLCanvasElement | null {
  const warped = applyPerspectiveWarp(source, corners);
  if (!warped) return null;
  let out = warped;
  if (opts.ratio === 'a4') {
    const size = docScanOutputSize(corners, source.width, source.height, 'a4');
    const sized = document.createElement('canvas');
    sized.width = size.w;
    sized.height = size.h;
    const ctx = sized.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(warped, 0, 0, size.w, size.h);
    out = sized;
  }
  if (opts.enhance) {
    const ctx = out.getContext('2d');
    if (!ctx) return out;
    const img = ctx.getImageData(0, 0, out.width, out.height);
    const enhanced = enhanceScan(img.data, out.width, out.height, {
      enabled: true,
      shadowRemove: opts.shadowRemove,
    });
    ctx.putImageData(new ImageData(new Uint8ClampedArray(enhanced), out.width, out.height), 0, 0);
  }
  return out;
}

export default function DocScanPanel({ state, patch, begin, end, renderer }: PanelProps) {
  const docscan = state.docscan;
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [corners, setCorners] = useState<PerspectiveCorners | null>(docscan.corners);
  const [detected, setDetected] = useState<boolean>(docscan.corners !== null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const editRef = useRef<HTMLCanvasElement | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const dragKey = useRef<keyof PerspectiveCorners | null>(null);
  const cornersRef = useRef<PerspectiveCorners | null>(corners);
  cornersRef.current = corners;

  // Nạp ảnh gốc (render hiện tại, tối đa 1024px) + tự phát hiện góc 1 lần.
  useEffect(() => {
    let alive = true;
    try {
      const canvas = renderer.render(state, { maxSide: 1024, watermark: false, mask: null });
      if (!alive) return;
      setSource(canvas);
      if (docscan.corners) {
        setMsg('Đã dùng 4 góc đã lưu — kéo tay để chỉnh lại.');
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const found = detectDocumentCorners(img.data, canvas.width, canvas.height);
      if (found) {
        setCorners(found);
        setDetected(true);
        // VÒNG 76 (feat): tự phát hiện góc khi mở panel cũng để lại 1 mục undo.
        begin();
        patch({ docscan: { ...docscan, corners: found } });
        end();
        setMsg('Đã tự phát hiện 4 góc tài liệu — kéo tay để chỉnh lại nếu lệch.');
      } else {
        setCorners(DEFAULT_CORNERS);
        setDetected(false);
        setMsg('Không tự phát hiện được góc — kéo tay 4 góc trên ảnh.');
      }
    } catch {
      setMsg('Không đọc được ảnh gốc. Vui lòng thử lại.');
    }
    return () => {
      alive = false;
    };
    // Chỉ chạy 1 lần khi mở panel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runDetect = useCallback(() => {
    if (!source) return;
    const ctx = source.getContext('2d');
    if (!ctx) return;
    const img = ctx.getImageData(0, 0, source.width, source.height);
    const found = detectDocumentCorners(img.data, source.width, source.height);
    if (found) {
      setCorners(found);
      setDetected(true);
      patch({ docscan: { ...docscan, corners: found } });
      setMsg('Đã tự phát hiện 4 góc tài liệu — kéo tay để chỉnh lại nếu lệch.');
    } else {
      setDetected(false);
      setMsg('Không tự phát hiện được góc — kéo tay 4 góc trên ảnh.');
    }
    setPreviewKey((k) => k + 1);
  }, [source, docscan, patch]);

  // Vẽ ảnh gốc + tứ giác + tay kéo lên canvas chỉnh sửa.
  useEffect(() => {
    const canvas = editRef.current;
    if (!canvas || !source || !corners) return;
    const scale = Math.min(1, EDIT_W / source.width);
    const w = Math.round(source.width * scale);
    const h = Math.round(source.height * scale);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(source, 0, 0, w, h);
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 2;
    ctx.beginPath();
    CORNER_KEYS.forEach((k, i) => {
      const x = corners[k].x * w;
      const y = corners[k].y * h;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    CORNER_KEYS.forEach((k) => {
      const x = corners[k].x * w;
      const y = corners[k].y * h;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#ec4899';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    });
  }, [source, corners, previewKey]);

  // Vẽ bản scan xem trước (thu nhỏ hiển thị).
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas || !source || !corners) return;
    const scan = buildScanCanvas(source, corners, docscan);
    if (!scan) return;
    const scale = Math.min(1, EDIT_W / scan.width);
    canvas.width = Math.round(scan.width * scale);
    canvas.height = Math.round(scan.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(scan, 0, 0, canvas.width, canvas.height);
  }, [source, corners, docscan, previewKey]);

  const canvasPos = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } | null => {
    const canvas = editRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = canvasPos(e);
    const canvas = editRef.current;
    if (!pos || !canvas || !corners) return;
    let best: keyof PerspectiveCorners | null = null;
    let bestD = Infinity;
    CORNER_KEYS.forEach((k) => {
      const d = Math.hypot(corners[k].x * canvas.width - pos.x, corners[k].y * canvas.height - pos.y);
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    });
    if (best !== null && bestD <= 18) {
      dragKey.current = best;
      // VÒNG 76 (feat): bắt đầu kéo góc — snapshot để thả tay commit 1 mục undo.
      begin();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const key = dragKey.current;
    const pos = canvasPos(e);
    const canvas = editRef.current;
    if (!key || !pos || !canvas || !cornersRef.current) return;
    const next: PerspectiveCorners = {
      ...cornersRef.current,
      [key]: { x: clamp01(pos.x / canvas.width), y: clamp01(pos.y / canvas.height) },
    };
    setCorners(next);
  };

  const handlePointerUp = () => {
    if (dragKey.current !== null && cornersRef.current) {
      patch({ docscan: { ...docscan, corners: cornersRef.current } });
      setDetected(false);
      setPreviewKey((k) => k + 1);
    }
    dragKey.current = null;
    // VÒNG 76 (feat): thả tay (kể cả pointercancel — đã gắn chung handler)
    // thì commit 1 mục undo cho lần kéo góc; không kéo thì end() tự bỏ qua.
    end();
  };

  const handleExport = async () => {
    if (!source || !corners) return;
    setBusy(true);
    setMsg(null);
    try {
      const scan = buildScanCanvas(source, corners, docscan);
      if (!scan) {
        setMsg('Không thể dựng ảnh scan (4 góc không hợp lệ).');
        return;
      }
      const type = docscan.format === 'jpg' ? 'image/jpeg' : 'image/png';
      const blob = await canvasToBlob(scan, type, 0.92);
      downloadBlob(blob, `me-anh-scan-${Date.now()}.${docscan.format}`);
      setMsg(`Đã tải ảnh scan ${scan.width}×${scan.height}px (${docscan.format.toUpperCase()}).`);
    } catch {
      setMsg('Không thể xuất ảnh scan. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const setOpt = (p: Partial<DocScanState>) => {
    patch({ docscan: { ...docscan, ...p } });
    setPreviewKey((k) => k + 1);
  };

  return (
    <div>
      <p className="mb-2 text-[11px] leading-relaxed text-text-dark/60">
        Quét tài liệu — bản gần đúng: phát hiện góc bằng heuristic, không phải AI của Meitu.
        Tự phát hiện có thể lệch khi nền sáng, tài liệu xoay mạnh, bị cắt mép hoặc có tay che góc
        — kéo tay 4 góc để chỉnh.
      </p>

      <div className="mb-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white"
          onClick={() => {
            // VÒNG 76 (feat): tự phát hiện lại góc là 1 thay đổi rời — 1 mục undo.
            begin();
            runDetect();
            end();
          }}
          disabled={!source}
        >
          Tự phát hiện góc
        </button>
        <button
          type="button"
          className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
          onClick={() => {
            // VÒNG 76 (feat): đặt lại góc là 1 thay đổi rời — 1 mục undo.
            begin();
            setCorners(DEFAULT_CORNERS);
            setDetected(false);
            patch({ docscan: { ...docscan, corners: DEFAULT_CORNERS } });
            end();
            setMsg('Đã đặt lại 4 góc về toàn khung ảnh — kéo tay để chỉnh.');
            setPreviewKey((k) => k + 1);
          }}
          disabled={!source}
        >
          Đặt lại góc
        </button>
      </div>

      {corners && (
        <p className="mb-1 text-[11px] text-text-dark/60">
          Góc hiện tại: {detected ? 'tự phát hiện' : 'kéo tay / toàn khung'} — chạm và kéo các chấm
          hồng ({CORNER_KEYS.map((k) => CORNER_LABELS[k]).join(', ')}).
        </p>
      )}

      <canvas
        ref={editRef}
        className="max-w-full touch-none rounded-lg border border-black/10"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />

      <div className="mb-1 mt-3 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Tăng chất lượng scan
      </div>
      <label className="mb-1 flex items-center gap-2 text-[12px]">
        <input
          type="checkbox"
          checked={docscan.enhance}
          onChange={(e) => setOpt({ enhance: e.target.checked })}
        />
        Grayscale + kéo giãn tương phản
      </label>
      <label className="mb-2 flex items-center gap-2 text-[12px]">
        <input
          type="checkbox"
          checked={docscan.shadowRemove}
          disabled={!docscan.enhance}
          onChange={(e) => setOpt({ shadowRemove: e.target.checked })}
        />
        Khử bóng (chuẩn hoá nền)
      </label>

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Tỉ lệ ảnh ra
      </div>
      <div className="mb-2 flex flex-wrap gap-2">
        {(
          [
            { id: 'a4', label: 'A4 (210:297)' },
            { id: 'auto', label: 'Giữ tỉ lệ tài liệu' },
          ] as const
        ).map((r) => (
          <button
            key={r.id}
            type="button"
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              docscan.ratio === r.id ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
            }`}
            aria-pressed={docscan.ratio === r.id}
            onClick={() => setOpt({ ratio: r.id })}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Xem trước scan
      </div>
      <canvas ref={previewRef} className="max-w-full rounded-lg border border-black/10 bg-white" />
      <p className="mb-2 text-[11px] text-text-dark/60">
        Ảnh ra tối đa {DOCSCAN_MAX_SIDE}px cạnh dài.
      </p>

      <div className="mb-2 flex flex-wrap gap-2">
        {(['png', 'jpg'] as const).map((f) => (
          <button
            key={f}
            type="button"
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              docscan.format === f ? 'bg-pink-500 text-white' : 'bg-pink-50 text-pink-600'
            }`}
            aria-pressed={docscan.format === f}
            onClick={() => setOpt({ format: f })}
          >
            {f.toUpperCase()}
          </button>
        ))}
        <button
          type="button"
          className="rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
          onClick={handleExport}
          disabled={busy || !source || !corners}
        >
          {busy ? 'Đang xuất…' : 'Xuất ảnh scan'}
        </button>
      </div>

      {msg && <p className="text-[11px] text-text-dark/70">{msg}</p>}
    </div>
  );
}
