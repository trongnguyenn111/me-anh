/* Panel Photobooth — VÒNG 56 (P2).
 * Tính năng GỐC của Mê Ảnh (không phải Meitu), port từ artifact
 * ~/workspace/ts-spaces/photobooth/index.html: chụp bằng camera /
 * tải ảnh lên, 4 bố cục, 15 khung, 12 filter, caption, xuất PNG.
 * Khung/filter là thiết kế gốc Mê Ảnh — panel ghi rõ, không nhận là
 * tính năng Meitu. Ảnh chỉ xử lý trên máy người dùng, không upload
 * server. Công cụ miễn phí (không premium gate, không flag).
 * Engine render ở src/lib/engine/photobooth.ts (P1 sở hữu); panel chỉ
 * giữ PhotoboothState cục bộ (không lưu vào EditState để khỏi phình
 * bản ghi). Camera thật chưa test trên iPhone — xem p2-report.md.
 */
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  Camera,
  Frame,
  Images,
  LayoutGrid,
  Palette,
  RefreshCw,
  Share2,
  Trash2,
  Type,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import {
  PHOTOBOOTH_CAPTIONS,
  PHOTOBOOTH_FILTERS,
  PHOTOBOOTH_FRAMES,
  PHOTOBOOTH_LAYOUTS,
  defaultPhotoboothState,
  photoboothGeometry,
  renderPhotobooth,
  type PhotoboothPhoto,
  type PhotoboothSlot,
  type PhotoboothState,
} from '../../../lib/engine/photobooth';
import { canvasToBlob, downloadBlob, loadImageFromFile, loadImageFromUrl } from '../../../lib/image';

type TabKey = 'photos' | 'frames' | 'filters' | 'text';

const TABS: { key: TabKey; label: string; Icon: typeof LayoutGrid }[] = [
  { key: 'photos', label: 'Bố cục', Icon: LayoutGrid },
  { key: 'frames', label: 'Khung', Icon: Frame },
  { key: 'filters', label: 'Filter', Icon: Palette },
  { key: 'text', label: 'Chữ', Icon: Type },
];

const TIMER_OPTIONS = [0, 3, 5];
const BURST_GAP_MS = 650;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function Toggle({ checked, onClick, label }: { checked: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-pink-500' : 'bg-white/20'}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`}
      />
    </button>
  );
}

export default function PhotoboothPanel(_props: PanelProps) {
  const [pb, setPb] = useState<PhotoboothState>(() => defaultPhotoboothState());
  const [tab, setTab] = useState<TabKey>('photos');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [shareSupported] = useState(
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
  );

  const previewRef = useRef<HTMLCanvasElement>(null);
  const fileMultiRef = useRef<HTMLInputElement>(null);
  const fileSingleRef = useRef<HTMLInputElement>(null);

  /* Mirror mới nhất của state cho handler bất đồng bộ (camera/kéo). */
  const pbRef = useRef(pb);
  useEffect(() => {
    pbRef.current = pb;
  }, [pb]);

  const layoutCount = PHOTOBOOTH_LAYOUTS.find((l) => l.id === pb.layout)?.count ?? 4;
  const selectedPhoto: PhotoboothPhoto | null = pb.photos[pb.selected] ?? null;
  const hasPhoto = pb.photos.slice(0, layoutCount).some(Boolean);
  const firstPhoto: PhotoboothPhoto | null = pb.photos.find((p) => p) ?? null;

  /* Vẽ lại xem trước mỗi khi state đổi; vẽ lại 1 lần khi font nạp xong
   * (caption dùng Be Vietnam Pro 800 — lần vẽ đầu có thể rơi về font dự phòng). */
  useEffect(() => {
    const canvas = previewRef.current;
    if (canvas) renderPhotobooth(canvas, pb);
  }, [pb]);
  useEffect(() => {
    let alive = true;
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!alive) return;
        const canvas = previewRef.current;
        if (canvas) renderPhotobooth(canvas, pbRef.current);
      });
    }
    return () => {
      alive = false;
    };
  }, []);

  const setPhoto = (img: HTMLImageElement, idx: number) => {
    setPb((prev) => {
      const photos = prev.photos.slice();
      photos[idx] = { img, scale: 1, ox: 0, oy: 0 };
      return { ...prev, photos };
    });
  };

  const setPhotoFromSrc = async (src: string, idx: number) => {
    try {
      const img = await loadImageFromUrl(src);
      setPhoto(img, idx);
    } catch {
      setError('Không đọc được ảnh này, thử ảnh khác nhé');
    }
  };

  const addFiles = async (files: FileList | null, singleIdx: number | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (list.length === 0) {
      setError('Chưa chọn được ảnh nào');
      return;
    }
    setError(null);
    setInfo(null);
    if (singleIdx !== null) {
      try {
        const img = await loadImageFromFile(list[0]!);
        setPhoto(img, singleIdx);
        setInfo(`Đã đổi tấm ${singleIdx + 1}`);
      } catch {
        setError('Không đọc được ảnh này, thử ảnh khác nhé');
      }
      return;
    }
    const n = layoutCount;
    const empties = pbRef.current.photos.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
    const slots = empties.length > 0 ? empties : Array.from({ length: n }, (_, i) => i);
    const take = list.slice(0, slots.length);
    let done = 0;
    for (let k = 0; k < take.length; k++) {
      try {
        const img = await loadImageFromFile(take[k]!);
        setPhoto(img, slots[k]!);
        done++;
      } catch {
        /* file lỗi thì bỏ qua, giữ các tấm đã thêm được */
      }
    }
    if (done > 0) setInfo(`Đã thêm ${done} ảnh vào khung`);
    if (list.length > slots.length) {
      setError(`Khung này chỉ chứa ${n} tấm, mình lấy ${slots.length} tấm đầu nhé`);
    }
  };

  const clearAll = () => {
    if (!pb.photos.some(Boolean)) {
      setError('Chưa có ảnh nào để xóa');
      return;
    }
    setPb((prev) => ({ ...prev, photos: [null, null, null, null] }));
    setError(null);
    setInfo('Đã xóa hết ảnh, chụp lại từ đầu nhé');
  };

  const changeLayout = (id: string) => {
    setPb((prev) => {
      const count = PHOTOBOOTH_LAYOUTS.find((l) => l.id === id)?.count ?? 4;
      return { ...prev, layout: id, selected: prev.selected >= count ? 0 : prev.selected };
    });
  };

  const updateSelectedScale = (scale: number) => {
    setPb((prev) => {
      const photos = prev.photos.slice();
      const cur = photos[prev.selected];
      if (!cur) return prev;
      photos[prev.selected] = { ...cur, scale };
      return { ...prev, photos };
    });
  };

  /* ---------- Kéo căn ảnh trên canvas xem trước ---------- */
  const dragRef = useRef<{
    idx: number;
    startX: number;
    startY: number;
    ox: number;
    oy: number;
    slot: PhotoboothSlot;
  } | null>(null);

  const canvasPos = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = previewRef.current!;
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * canvas.width) / r.width,
      y: ((e.clientY - r.top) * canvas.height) / r.height,
    };
  };

  const onPreviewPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const pos = canvasPos(e);
    const g = photoboothGeometry(pbRef.current.layout);
    for (let i = 0; i < g.slots.length; i++) {
      const s = g.slots[i]!;
      if (pos.x >= s.x && pos.x <= s.x + s.w && pos.y >= s.y && pos.y <= s.y + s.h) {
        setPb((prev) => ({ ...prev, selected: i }));
        const p = pbRef.current.photos[i];
        if (p) {
          dragRef.current = { idx: i, startX: pos.x, startY: pos.y, ox: p.ox, oy: p.oy, slot: s };
          setError(null);
        } else {
          setError(`Tấm ${i + 1} chưa có ảnh — chụp hoặc tải ảnh lên nhé`);
        }
        break;
      }
    }
    /* setPointerCapture có thể throw với pointer tổng hợp (test) hoặc
     * pointer đã hết hiệu lực — không để panel crash vì đó. */
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* bỏ qua: kéo vẫn hoạt động qua pointermove trên canvas */
    }
  };

  const onPreviewPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const pos = canvasPos(e);
    const p = pbRef.current.photos[drag.idx];
    if (!p) return;
    const ox = Math.max(-0.6, Math.min(0.6, drag.ox + (pos.x - drag.startX) / drag.slot.w));
    const oy = Math.max(-0.6, Math.min(0.6, drag.oy + (pos.y - drag.startY) / drag.slot.h));
    setPb((prev) => {
      const photos = prev.photos.slice();
      const cur = photos[drag.idx];
      if (!cur) return prev;
      photos[drag.idx] = { ...cur, ox, oy };
      return { ...prev, photos };
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  /* ---------- Máy ảnh ---------- */
  const [camOpen, setCamOpen] = useState(false);
  const [camError, setCamError] = useState(false);
  const [camStatus, setCamStatus] = useState('');
  const [camCount, setCamCount] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [timerSec, setTimerSec] = useState(3);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [shutterBusy, setShutterBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busyRef = useRef(false);
  const cancelledRef = useRef(false);
  const camModeRef = useRef<'single' | 'burst'>('single');

  /* Mở stream khi overlay hiện / đổi camera trước-sau; dọn stream khi đóng. */
  useEffect(() => {
    if (!camOpen) return;
    let alive = true;
    let stream: MediaStream | null = null;
    const video = videoRef.current;
    const start = async () => {
      if (!video) {
        setCamError(true);
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError(true);
        setCamStatus('Không mở được máy ảnh');
        return;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1440 }, height: { ideal: 1440 } },
          audio: false,
        });
        if (!alive) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        streamRef.current = s;
        video.srcObject = s;
        setCamError(false);
        const count = photoboothGeometry(pbRef.current.layout).slots.length;
        setCamStatus(
          camModeRef.current === 'burst'
            ? `Bấm nút chụp, máy tự chụp ${count} tấm liên tục`
            : `Sẵn sàng chụp tấm ${pbRef.current.selected + 1}`,
        );
      } catch {
        if (!alive) return;
        setCamError(true);
        setCamStatus('Không mở được máy ảnh');
      }
    };
    void start();
    return () => {
      alive = false;
      stream?.getTracks().forEach((t) => t.stop());
      if (streamRef.current === stream) streamRef.current = null;
    };
  }, [camOpen, facing]);

  /* Dọn stream khi panel bị gỡ (đang mở camera mà đóng Editor). */
  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    },
    [],
  );

  const openCamera = (mode: 'single' | 'burst') => {
    camModeRef.current = mode;
    cancelledRef.current = false;
    busyRef.current = false;
    setShutterBusy(false);
    setCamError(false);
    setCamCount(null);
    setCamStatus('Đang mở máy ảnh…');
    setCamOpen(true);
  };

  const closeCamera = () => {
    cancelledRef.current = true;
    busyRef.current = false;
    setShutterBusy(false);
    setCamCount(null);
    setCamOpen(false);
  };

  const openCameraSingle = () => {
    /* Ưu tiên ô trống đầu tiên để chụp vào đó. */
    const empty = pbRef.current.photos.findIndex((p) => !p);
    if (empty >= 0) setPb((prev) => ({ ...prev, selected: empty }));
    openCamera('single');
  };

  const doFlash = () => {
    setFlash(true);
    window.setTimeout(() => setFlash(false), 380);
    if (navigator.vibrate) navigator.vibrate(30);
  };

  const countdown = async (sec: number, label: string) => {
    if (sec <= 0) return;
    setCamStatus(label);
    for (let left = sec; left > 0; left--) {
      setCamCount(left);
      await wait(1000);
      if (cancelledRef.current) {
        setCamCount(null);
        return;
      }
    }
    setCamCount(null);
  };

  const captureFrame = (): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;
    const c = document.createElement('canvas');
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    if (facing === 'user') {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.92);
  };

  const onShutter = () => {
    if (busyRef.current || !streamRef.current) return;
    busyRef.current = true;
    setShutterBusy(true);
    const n = photoboothGeometry(pbRef.current.layout).slots.length;
    const mode = camModeRef.current;
    const run = async () => {
      if (mode === 'burst') {
        for (let i = 0; i < n; i++) {
          if (cancelledRef.current) break;
          await countdown(timerSec, `Tấm ${i + 1}/${n} — tạo dáng nào!`);
          if (cancelledRef.current) break;
          doFlash();
          const src = captureFrame();
          if (src) void setPhotoFromSrc(src, i);
          await wait(BURST_GAP_MS);
        }
        if (!cancelledRef.current) {
          closeCamera();
          setInfo(`Xong ${n} tấm! Chọn khung với filter rồi tải về nhé`);
        }
      } else {
        const idx = pbRef.current.selected;
        await countdown(timerSec, `Tấm ${idx + 1} — cười lên nào!`);
        if (cancelledRef.current) return;
        doFlash();
        const src = captureFrame();
        if (!src) return;
        await setPhotoFromSrc(src, idx);
        /* Chụp xong 1 tấm: sang ô trống tiếp theo, đủ tấm thì đóng camera. */
        const photosNow = pbRef.current.photos;
        const next = photosNow.findIndex((p, i) => !p && i !== idx);
        if (next >= 0) {
          setPb((prev) => ({ ...prev, selected: next }));
          setCamStatus(`Đẹp! Chụp tiếp tấm ${next + 1} nhé`);
        } else {
          closeCamera();
          setInfo(`Đủ ${n} tấm rồi! Chọn khung với filter nhé`);
        }
      }
    };
    void run().finally(() => {
      busyRef.current = false;
      setShutterBusy(false);
    });
  };

  /* ---------- Xuất PNG / Chia sẻ ---------- */
  const exportPng = async () => {
    if (!hasPhoto) {
      setError('Thêm ít nhất 1 tấm ảnh trước đã nhé');
      return;
    }
    setExporting(true);
    setError(null);
    try {
      const c = document.createElement('canvas');
      renderPhotobooth(c, pbRef.current);
      const blob = await canvasToBlob(c, 'image/png');
      downloadBlob(blob, `photobooth-${Date.now()}.png`);
      setInfo(`Đã tải ảnh photobooth về máy (${(blob.size / 1024).toFixed(0)} KB)`);
    } catch {
      setError('Chưa xuất được ảnh, thử lại nhé');
    } finally {
      setExporting(false);
    }
  };

  const sharePng = async () => {
    if (!hasPhoto) {
      setError('Thêm ít nhất 1 tấm ảnh trước đã nhé');
      return;
    }
    try {
      const c = document.createElement('canvas');
      renderPhotobooth(c, pbRef.current);
      const blob = await canvasToBlob(c, 'image/png');
      const file = new File([blob], 'photobooth.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Photobooth' });
      } else {
        await navigator.share({ title: 'Photobooth', text: pbRef.current.caption || 'Ảnh photobooth của mình' });
      }
    } catch {
      /* Người dùng huỷ chia sẻ: bỏ qua, không báo lỗi. */
    }
  };

  return (
    <div>
      <GroupTitle>Photobooth</GroupTitle>
      <p className="mb-2 text-[11px] leading-snug text-text-dark/70">
        Chụp 4 tấm, ghép khung xinh — chụp liên tục hoặc tải ảnh lên, chọn
        khung với filter rồi tải về đăng story, gửi bạn bè. Miễn phí.
      </p>

      {/* Xem trước */}
      <div className="mb-2 flex justify-center rounded-xl bg-white/5 p-2">
        <canvas
          ref={previewRef}
          aria-label="Ảnh photobooth xem trước"
          className="max-h-[240px] w-auto max-w-full touch-none rounded-md shadow-lg"
          style={{ cursor: 'grab' }}
          onPointerDown={onPreviewPointerDown}
          onPointerMove={onPreviewPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        />
      </div>
      <p className="mb-2 text-center text-[11px] text-text-dark/60">
        Chạm vào một tấm để chọn, kéo để căn vị trí. Ảnh chỉ xử lý trên máy
        của bạn.
      </p>

      <div className="mb-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white"
          onClick={openCameraSingle}
        >
          <Camera size={14} /> Chụp ảnh
        </button>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
          onClick={() => fileMultiRef.current?.click()}
        >
          <Upload size={14} /> Tải ảnh lên
        </button>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
          onClick={() => openCamera('burst')}
        >
          <Zap size={14} /> Chụp liên tục {layoutCount} tấm
        </button>
      </div>
      <input
        ref={fileMultiRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        aria-label="Tải nhiều ảnh photobooth lên"
        onChange={(e) => {
          void addFiles(e.target.files, null);
          e.target.value = '';
        }}
      />
      <input
        ref={fileSingleRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Đổi tấm photobooth đang chọn"
        onChange={(e) => {
          void addFiles(e.target.files, pbRef.current.selected);
          e.target.value = '';
        }}
      />

      {/* Tabs */}
      <div className="mb-2 grid grid-cols-4 gap-1 rounded-xl bg-white/5 p-1">
        {TABS.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-semibold ${
              tab === key ? 'bg-pink-500 text-white' : 'text-text-dark/70'
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {/* Tab Bố cục */}
      {tab === 'photos' && (
        <div>
          <GroupTitle>Bố cục</GroupTitle>
          <p className="mb-2 text-[11px] text-text-dark/60">
            Dải dọc 4 tấm là kiểu photobooth kinh điển. Kiểu vuông 1 tấm hợp
            đăng story, gửi bạn bè.
          </p>
          <div className="mb-2 grid grid-cols-4 gap-2">
            {PHOTOBOOTH_LAYOUTS.map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={pb.layout === l.id}
                onClick={() => changeLayout(l.id)}
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2 text-[11px] font-semibold ${
                  pb.layout === l.id ? 'border-pink-400 bg-pink-50 text-pink-600' : 'border-pink-100 bg-white text-text-dark'
                }`}
              >
                <span className="grid gap-[3px] rounded-[5px] bg-white p-[5px] shadow" data-mini-layout={l.id}>
                  {Array.from({ length: l.count }, (_, i) => (
                    <i
                      key={i}
                      className="block rounded-[2px] bg-gradient-to-br from-pink-300 to-violet-400"
                      style={{
                        width: l.id === 'grid4' ? 24 : l.id === 'single' ? 40 : 30,
                        height: l.id === 'grid4' ? 18 : l.id === 'single' ? 40 : 12,
                        gridColumn: l.id === 'grid4' ? (i % 2) + 1 : undefined,
                        gridRow: l.id === 'grid4' ? Math.floor(i / 2) + 1 : undefined,
                      }}
                    />
                  ))}
                </span>
                {l.name}
              </button>
            ))}
          </div>

          <GroupTitle>Các tấm ảnh</GroupTitle>
          <div
            className="mb-2 grid gap-2"
            style={{ gridTemplateColumns: `repeat(${Math.max(layoutCount, 2)}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: layoutCount }, (_, i) => {
              const p = pb.photos[i];
              return (
                <button
                  key={i}
                  type="button"
                  aria-pressed={pb.selected === i}
                  aria-label={`Chọn tấm ${i + 1}`}
                  onClick={() => setPb((prev) => ({ ...prev, selected: i }))}
                  className={`relative aspect-[4/3] overflow-hidden rounded-xl border-2 ${
                    pb.selected === i ? 'border-pink-400' : 'border-pink-100'
                  } bg-white/5`}
                >
                  {p ? (
                    <img src={p.img.src} alt={`Ảnh tấm ${i + 1}`} className="h-full w-full object-cover" />
                  ) : (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-text-dark/60">
                      <Images size={20} />
                      Tấm {i + 1}
                    </span>
                  )}
                  <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mb-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="flex items-center gap-1 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
              onClick={openCameraSingle}
            >
              <Camera size={13} /> Chụp lại tấm đang chọn
            </button>
            <button
              type="button"
              className="flex items-center gap-1 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
              onClick={() => fileSingleRef.current?.click()}
            >
              <Upload size={13} /> Đổi bằng ảnh có sẵn
            </button>
            <button
              type="button"
              className="flex items-center gap-1 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-red-600"
              onClick={clearAll}
            >
              <Trash2 size={13} /> Xóa hết
            </button>
          </div>

          <GroupTitle>Phóng to tấm đang chọn</GroupTitle>
          <Slider
            label="Phóng to"
            value={selectedPhoto ? selectedPhoto.scale : 1}
            min={1}
            max={3}
            step={0.01}
            onChange={(v) => updateSelectedScale(v)}
            format={(v) => `${v.toFixed(2)}×`}
          />
          <p className="mb-2 text-[11px] text-text-dark/60">
            Kéo trực tiếp trên ảnh xem trước để căn mặt vào giữa khung.
          </p>
        </div>
      )}

      {/* Tab Khung */}
      {tab === 'frames' && (
        <div>
          <GroupTitle>Khung photobooth (15)</GroupTitle>
          <p className="mb-2 text-[11px] text-text-dark/60">
            Khung vẽ sẵn đủ kiểu: cổ điển, film đen, pastel, Noel, Tết, sinh
            nhật… Chạm là đổi ngay.
          </p>
          <div className="mb-2 grid grid-cols-3 gap-2">
            {PHOTOBOOTH_FRAMES.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={pb.frame === f.id}
                onClick={() => setPb((prev) => ({ ...prev, frame: f.id }))}
                className={`flex flex-col gap-1.5 rounded-xl border p-2 text-left text-[11px] font-semibold ${
                  pb.frame === f.id ? 'border-pink-400 bg-pink-50 text-pink-600' : 'border-pink-100 bg-white text-text-dark'
                }`}
              >
                <span
                  className="relative h-[64px] overflow-hidden rounded-lg"
                  style={{ background: f.sw, color: f.ink }}
                >
                  <span className="absolute left-[16%] right-[16%] top-[12%] h-[52%] rounded bg-gradient-to-br from-pink-200 to-violet-300" />
                  <span className="absolute bottom-[9%] left-[30%] right-[30%] h-[7px] rounded-full bg-current opacity-55" />
                </span>
                {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Tab Filter */}
      {tab === 'filters' && (
        <div>
          <GroupTitle>Filter màu (12)</GroupTitle>
          <p className="mb-2 text-[11px] text-text-dark/60">
            Từ LOFI mờ ảo tới film retro hạt nhiễu. Filter áp cho cả dải ảnh.
          </p>
          <div className="mb-2 grid grid-cols-3 gap-2">
            {PHOTOBOOTH_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={pb.filter === f.id}
                onClick={() => setPb((prev) => ({ ...prev, filter: f.id }))}
                className={`flex flex-col gap-1.5 rounded-xl border p-2 text-left text-[11px] font-semibold ${
                  pb.filter === f.id ? 'border-pink-400 bg-pink-50 text-pink-600' : 'border-pink-100 bg-white text-text-dark'
                }`}
              >
                <span className="relative h-[64px] overflow-hidden rounded-lg bg-gradient-to-br from-amber-300 via-rose-400 to-indigo-500">
                  {firstPhoto ? (
                    <img
                      src={firstPhoto.img.src}
                      alt=""
                      className="h-full w-full object-cover"
                      style={{ filter: f.css === 'none' ? 'none' : f.css }}
                    />
                  ) : (
                    <>
                      <span className="absolute left-[14px] top-[10px] h-[26px] w-[26px] rounded-full bg-yellow-100" />
                      <span className="absolute -bottom-[32px] -left-[10%] -right-[10%] h-[62px] rounded-[50%] bg-emerald-600/80" />
                    </>
                  )}
                </span>
                {f.name}
              </button>
            ))}
          </div>
          <div className="mb-1 flex items-center justify-between gap-3 border-t border-pink-100 py-2">
            <div>
              <div className="text-[12px] font-semibold text-text-dark">Hạt film</div>
              <div className="text-[11px] text-text-dark/60">Thêm nhiễu hạt kiểu ảnh film cũ.</div>
            </div>
            <Toggle
              checked={pb.grain}
              label="Hạt film"
              onClick={() => setPb((prev) => ({ ...prev, grain: !prev.grain }))}
            />
          </div>
          <div className="mb-2 flex items-center justify-between gap-3 border-t border-pink-100 py-2">
            <div>
              <div className="text-[12px] font-semibold text-text-dark">Tối góc</div>
              <div className="text-[11px] text-text-dark/60">Làm tối nhẹ 4 góc, tập trung vào giữa.</div>
            </div>
            <Toggle
              checked={pb.vignette}
              label="Tối góc"
              onClick={() => setPb((prev) => ({ ...prev, vignette: !prev.vignette }))}
            />
          </div>
        </div>
      )}

      {/* Tab Chữ */}
      {tab === 'text' && (
        <div>
          <GroupTitle>Chữ trên khung</GroupTitle>
          <p className="mb-2 text-[11px] text-text-dark/60">
            Viết một câu ngắn ở chân dải ảnh, hoặc bấm gợi ý cho nhanh.
          </p>
          <input
            type="text"
            value={pb.caption}
            maxLength={42}
            placeholder="Ví dụ: hôm nay xinh quá trời"
            aria-label="Caption photobooth"
            onChange={(e) => setPb((prev) => ({ ...prev, caption: e.target.value }))}
            className="mb-2 w-full rounded-xl border border-pink-100 bg-white px-3 py-2 text-[13px] text-text-dark"
          />
          <GroupTitle>Gợi ý caption</GroupTitle>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {PHOTOBOOTH_CAPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setPb((prev) => ({ ...prev, caption: c }))}
                className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-medium text-pink-600"
              >
                {c}
              </button>
            ))}
          </div>
          <div className="mb-2 flex items-center justify-between gap-3 border-t border-pink-100 py-2">
            <div>
              <div className="text-[12px] font-semibold text-text-dark">In ngày tháng</div>
              <div className="text-[11px] text-text-dark/60">Hiện ngày hôm nay dưới caption, kiểu máy film.</div>
            </div>
            <Toggle
              checked={pb.showDate}
              label="In ngày tháng"
              onClick={() => setPb((prev) => ({ ...prev, showDate: !prev.showDate }))}
            />
          </div>
        </div>
      )}

      {error && <p className="mb-2 text-[11px] text-red-600">{error}</p>}
      {info && !error && <p className="mb-2 text-[11px] text-text-dark/60">{info}</p>}

      {/* Xuất */}
      <div className="mt-1 flex gap-2">
        <button
          type="button"
          disabled={exporting}
          onClick={() => void exportPng()}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-pink-500 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
        >
          <Upload size={15} /> {exporting ? 'Đang xuất…' : 'Tải ảnh về'}
        </button>
        {shareSupported && (
          <button
            type="button"
            onClick={() => void sharePng()}
            className="flex items-center justify-center gap-1.5 rounded-full bg-pink-50 px-4 py-2 text-[12px] font-semibold text-pink-600"
          >
            <Share2 size={15} /> Chia sẻ
          </button>
        )}
      </div>

      <p className="mb-3 mt-3 text-[11px] text-text-dark/60">
        Khung và filter là thiết kế gốc Mê Ảnh (không phải Meitu). Ảnh chỉ
        xử lý trên máy của bạn, không tải lên máy chủ.
      </p>

      {/* Overlay máy ảnh */}
      {camOpen && (
        <div
          className="fixed inset-0 z-[70] flex flex-col bg-[#0b0714]"
          role="dialog"
          aria-modal="true"
          aria-label="Máy ảnh"
        >
          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              playsInline
              autoPlay
              muted
              className={`h-full w-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`}
            />
            <div className="absolute left-1/2 top-4 max-w-[92vw] -translate-x-1/2 overflow-hidden text-ellipsis whitespace-nowrap rounded-full bg-black/70 px-4 py-2 text-[14px] font-semibold text-white">
              {camStatus}
            </div>
            {camCount !== null && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[130px] font-extrabold text-white [text-shadow:0_10px_40px_rgba(0,0,0,0.6)]">
                {camCount}
              </div>
            )}
            {flash && <div className="pointer-events-none absolute inset-0 bg-white opacity-90" />}
            {camError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0b0714] p-7 text-center">
                <h3 className="text-[24px] font-bold text-white">Chưa mở được máy ảnh</h3>
                <p className="max-w-[420px] text-[14px] leading-relaxed text-white/70">
                  Trình duyệt chưa cấp quyền máy ảnh, hoặc thiết bị không có
                  camera. Bạn vẫn tải ảnh có sẵn lên để ghép khung được nhé.
                </p>
                <button
                  type="button"
                  className="rounded-full bg-pink-500 px-4 py-2 text-[13px] font-semibold text-white"
                  onClick={() => {
                    closeCamera();
                    fileMultiRef.current?.click();
                  }}
                >
                  Tải ảnh lên thay thế
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 px-5 py-4 pb-6">
            <button
              type="button"
              aria-label="Đóng máy ảnh"
              onClick={closeCamera}
              className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-white/10 text-white"
            >
              <X size={24} />
            </button>
            <div className="flex gap-1.5" role="group" aria-label="Hẹn giờ chụp">
              {TIMER_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={timerSec === t}
                  onClick={() => setTimerSec(t)}
                  className={`rounded-full px-3 py-2 text-[13px] font-bold text-white ${
                    timerSec === t ? 'bg-pink-500' : 'bg-white/10'
                  }`}
                >
                  {t}s
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Chụp"
              disabled={shutterBusy || !streamRef.current}
              onClick={onShutter}
              className="h-[78px] w-[78px] shrink-0 rounded-full border-[6px] border-white/35 bg-white disabled:opacity-50"
            />
            <button
              type="button"
              aria-label="Đổi camera trước sau"
              disabled={shutterBusy}
              onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
              className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-white/10 text-white disabled:opacity-50"
            >
              <RefreshCw size={24} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
