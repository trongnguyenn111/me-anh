/* VÒNG 15 — Camera: chụp ảnh bằng getUserMedia (camera trước/sau) + 5 filter,
 * ảnh chụp đưa thẳng vào Editor. Filter xem trước bằng CSS filter trên <video>,
 * lúc chụp "nướng" cùng filter vào canvas qua ctx.filter (trình duyệt nào chưa
 * hỗ trợ ctx.filter thì ảnh chụp ra ảnh gốc, vẫn mở được Editor — ghi rõ trong UI).
 * LƯU Ý: chưa test trên thiết bị thật (subagent không có trình duyệt live / iPhone);
 * chỉ kiểm chứng bằng headless Chromium với camera giả (fake device). */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Images, RefreshCw, X } from 'lucide-react';

export interface CameraFilter {
  id: string;
  label: string;
  /** Chuỗi CSS filter — dùng chung cho preview (<video>) và lúc chụp (ctx.filter). */
  css: string;
}

/** 5 filter camera (theo PLAN vòng 15). */
export const CAMERA_FILTERS: CameraFilter[] = [
  { id: 'none', label: 'Gốc', css: '' },
  { id: 'bright', label: 'Sáng', css: 'brightness(1.15) contrast(1.05) saturate(1.1)' },
  { id: 'warm', label: 'Ấm', css: 'sepia(0.25) saturate(1.3) contrast(1.02)' },
  { id: 'cool', label: 'Lạnh', css: 'saturate(1.1) hue-rotate(-12deg) brightness(1.05)' },
  { id: 'bw', label: 'Đen trắng', css: 'grayscale(1) contrast(1.1)' },
];

export function getCameraFilter(id: string): CameraFilter {
  return CAMERA_FILTERS.find((f) => f.id === id) ?? CAMERA_FILTERS[0]!;
}

/**
 * Chụp 1 khung hình từ <video> ra canvas, nướng filter vào ảnh.
 * `mirror=true` (camera trước) lật ngang ảnh như ảnh selfie thường thấy.
 * Trả về canvas + cho biết filter có được nướng thật không (ctx.filter).
 */
export function capturePhotoFrame(
  video: HTMLVideoElement,
  filterCss: string,
  mirror: boolean,
): { canvas: HTMLCanvasElement; filterApplied: boolean } {
  const w = video.videoWidth || 1280;
  const h = video.videoHeight || 720;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Không tạo được canvas chụp ảnh');
  let filterApplied = false;
  if (filterCss) {
    try {
      const c = ctx as CanvasRenderingContext2D & { filter?: string };
      if ('filter' in ctx) {
        c.filter = filterCss;
        filterApplied = c.filter === filterCss;
      }
    } catch {
      filterApplied = false;
    }
  }
  if (mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, w, h);
  return { canvas, filterApplied };
}

/** Canvas → File JPEG để đưa vào luồng mở ảnh như file người dùng chọn. */
export function canvasToPhotoFile(canvas: HTMLCanvasElement): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error('Không xuất được ảnh chụp'));
        resolve(new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.92,
    );
  });
}

interface Props {
  onCapture: (file: File) => void;
  onClose: () => void;
}

export default function CameraCapture({ onCapture, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [filterId, setFilterId] = useState('none');
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);
  const [filterNote, setFilterNote] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let alive = true;
    setStarting(true);
    setError(null);
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('unsupported');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (!alive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const v = videoRef.current;
        if (v) {
          v.srcObject = stream;
          await v.play().catch(() => undefined);
        }
        setStarting(false);
      } catch (e) {
        if (!alive) return;
        setStarting(false);
        const name = (e as Error)?.name || '';
        const msg = (e as Error)?.message || '';
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setError('Quyền camera bị từ chối — bật quyền Camera cho Mê Ảnh trong Cài đặt trình duyệt rồi thử lại, hoặc chọn ảnh từ thư viện bên dưới.');
        } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
          setError('Không tìm thấy camera trên thiết bị này — chọn ảnh từ thư viện để chỉnh.');
        } else if (msg === 'unsupported') {
          setError('Trình duyệt này không hỗ trợ camera — chọn ảnh từ thư viện để chỉnh.');
        } else {
          setError('Không mở được camera — thử lại hoặc chọn ảnh từ thư viện.');
        }
      }
    };
    void start();
    return () => {
      alive = false;
      stopStream();
    };
  }, [facing, stopStream]);

  const filter = getCameraFilter(filterId);

  const takePhoto = async () => {
    const v = videoRef.current;
    if (!v || v.readyState < 2) return;
    try {
      const { canvas, filterApplied } = capturePhotoFrame(v, filter.css, facing === 'user');
      if (filter.css && !filterApplied) {
        setFilterNote('Trình duyệt này chưa hỗ trợ nướng filter lúc chụp — ảnh lưu là ảnh gốc, bạn vẫn chỉnh filter trong Editor được.');
      }
      const file = await canvasToPhotoFile(canvas);
      stopStream();
      onCapture(file);
    } catch {
      setFilterNote('Chụp ảnh thất bại, thử lại nhé.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="flex items-center justify-between px-4 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <p className="text-sm font-semibold text-white">Chụp ảnh</p>
        <button onClick={onClose} aria-label="Đóng camera" className="rounded-full bg-white/15 p-2 text-white">
          <X size={18} />
        </button>
      </div>

      <div className="relative mx-4 flex-1 overflow-hidden rounded-[24px] bg-neutral-900">
        {error ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <Camera size={32} className="text-white/60" />
            <p className="text-[13px] leading-relaxed text-white/85">{error}</p>
            <button
              onClick={() => fileRef.current?.click()}
              className="btn btn-primary !min-h-[44px]"
            >
              <Images size={17} /> Chọn ảnh từ thư viện
            </button>
          </div>
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="h-full w-full object-cover"
            style={{ filter: filter.css || undefined, transform: facing === 'user' ? 'scaleX(-1)' : undefined }}
          />
        )}
        {starting && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm font-semibold text-white">
            Đang mở camera...
          </div>
        )}
      </div>

      {!error && (
        <>
          <div className="mt-3 flex justify-center gap-2 overflow-x-auto px-4 no-scrollbar">
            {CAMERA_FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilterId(f.id)}
                className={`shrink-0 rounded-full px-3.5 py-2 text-[11px] font-semibold ${
                  f.id === filterId ? 'bg-pink-500 text-white' : 'bg-white/15 text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {filterNote && (
            <p className="mt-2 px-6 text-center text-[11px] leading-relaxed text-amber-200">{filterNote}</p>
          )}
          <div className="flex items-center justify-center gap-8 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
            <button
              onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
              aria-label="Đổi camera trước/sau"
              className="flex flex-col items-center gap-1 text-[10px] font-medium text-white/80"
            >
              <span className="rounded-full bg-white/15 p-3 text-white">
                <RefreshCw size={20} />
              </span>
              Đổi camera
            </button>
            <button
              onClick={() => void takePhoto()}
              aria-label="Chụp ảnh"
              disabled={starting}
              className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-white bg-pink-500 text-white shadow-lift disabled:opacity-50"
            >
              <Camera size={30} />
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              aria-label="Chọn ảnh từ thư viện"
              className="flex flex-col items-center gap-1 text-[10px] font-medium text-white/80"
            >
              <span className="rounded-full bg-white/15 p-3 text-white">
                <Images size={20} />
              </span>
              Thư viện
            </button>
          </div>
        </>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            stopStream();
            onCapture(f);
          }
          e.target.value = '';
        }}
      />
    </div>
  );
}
