import { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  Camera,
  Clapperboard,
  Crown,
  Expand,
  Search,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import {
  AiBubbleIcon,
  AiEraserIcon,
  AiGroupIcon,
  AlbumSharedIcon,
  BatchEditIcon,
  BeautyFaceIcon,
  ContactGridIcon,
  CreativePlanetIcon,
  CutoutCircleIcon,
  DesignGridIcon,
  EffectFaceIcon,
  ExpandAiIcon,
  FlashBoltIcon,
  IdCardStarIcon,
  IphoneCameraIcon,
  LiveTargetIcon,
  MicSparkleIcon,
  PersonalPhotoIcon,
  ScreenFrameIcon,
  VideoEraserIcon,
  WallpaperIcon,
  WatermarkBustIcon,
} from '../components/meitu-icons';
import type { ToolKey } from '../components/tools/registry';

interface Props {
  onPickFile: (file: File, startTool?: ToolKey | null) => void;
  onOpenCamera: () => void;
  onOpenCollage: () => void;
  onOpenPricing: () => void;
  onOpenAccount: () => void;
  onOpenLibrary: () => void;
}

type GridAction =
  | { kind: 'file'; tool: ToolKey }
  | { kind: 'collage' }
  | { kind: 'library' }
  | { kind: 'soon' };

/** Icon lưới: lucide hoặc SVG vẽ tay kiểu Meitu (meitu-icons.tsx) — cùng props {size, strokeWidth, className}. */
type GridIcon = ComponentType<{
  size?: number | string;
  strokeWidth?: number | string;
  className?: string;
}>;

interface GridToolItem {
  label: string;
  icon: GridIcon | null;
  hdBadge?: boolean;
  action: GridAction;
}

const GRID_TOOLS: GridToolItem[] = [
  { label: 'Album Chung', icon: AlbumSharedIcon, action: { kind: 'collage' } },
  { label: 'Tách nền', icon: CutoutCircleIcon, action: { kind: 'file', tool: 'background' } },
  { label: 'Chỉnh AI', icon: AiBubbleIcon, action: { kind: 'file', tool: 'aiportrait' } },
  { label: 'Ảnh nhóm bởi AI', icon: AiGroupIcon, action: { kind: 'soon' } },
  { label: 'Ảnh Ghép Liên Lạc', icon: ContactGridIcon, action: { kind: 'collage' } },
  { label: 'Ảnh Màn hình', icon: ScreenFrameIcon, action: { kind: 'soon' } },
  { label: 'Bộ mở rộng AI', icon: ExpandAiIcon, action: { kind: 'file', tool: 'outpaint' } },
  { label: 'Dấu chìm', icon: WatermarkBustIcon, action: { kind: 'file', tool: 'watermark' } },
  { label: 'Chỉnh Live', icon: LiveTargetIcon, action: { kind: 'soon' } },
  { label: 'Đèn Flash', icon: FlashBoltIcon, action: { kind: 'file', tool: 'relight' } },
  { label: 'Hình Nền', icon: WallpaperIcon, action: { kind: 'file', tool: 'background' } },
  { label: 'Chỉnh sửa Hàng loạt', icon: BatchEditIcon, action: { kind: 'file', tool: 'batch' } },
  { label: 'Loại bỏ bằng AI', icon: AiEraserIcon, action: { kind: 'file', tool: 'eraser' } },
  { label: 'Concert', icon: MicSparkleIcon, action: { kind: 'soon' } },
  { label: 'Ảnh cá nhân', icon: PersonalPhotoIcon, action: { kind: 'library' } },
  { label: 'AI Sáng Tạo', icon: CreativePlanetIcon, action: { kind: 'file', tool: 'art' } },
  { label: 'Hiệu ứng mới', icon: EffectFaceIcon, action: { kind: 'file', tool: 'sparkle' } },
  { label: 'Chất lượng cao', icon: null, hdBadge: true, action: { kind: 'file', tool: 'hd' } },
  { label: 'Ảnh ID', icon: IdCardStarIcon, action: { kind: 'file', tool: 'idphoto' } },
  { label: 'Thiết kế', icon: DesignGridIcon, action: { kind: 'file', tool: 'recipes' } },
  { label: 'Bút xoá video', icon: VideoEraserIcon, action: { kind: 'soon' } },
  { label: 'Chế Độ iPhone', icon: IphoneCameraIcon, action: { kind: 'file', tool: 'iphone' } },
];

/** Nút 1 ô trong lưới công cụ (dùng chung cho cả 2 trang + kết quả tìm kiếm). */
function GridToolButton({ item, onClick }: { item: GridToolItem; onClick: (a: GridAction) => void }) {
  const Icon = item.icon;
  const isSoon = item.action.kind === 'soon';
  return (
    <button
      type="button"
      onClick={() => onClick(item.action)}
      className={`flex flex-col items-center gap-1 px-1 ${isSoon ? 'opacity-40' : 'active:scale-95'}`}
    >
      {item.hdBadge ? (
        <span className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-white text-[12px] font-bold text-white">
          HD
        </span>
      ) : (
        Icon && <Icon size={28} strokeWidth={1.5} className="h-7 w-7 text-white" />
      )}
      <span className="line-clamp-2 text-center text-[13px] leading-tight text-white">{item.label}</span>
      {isSoon && <span className="text-[9px] leading-none text-white/60">Sắp có</span>}
    </button>
  );
}

export default function Home({
  onPickFile,
  onOpenCamera,
  onOpenCollage,
  onOpenPricing,
  onOpenAccount: _onOpenAccount,
  onOpenLibrary,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingTool = useRef<ToolKey | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  // V39 (F4): tìm kiếm thật — lọc lưới công cụ theo tên (không dấu, không
  // phân biệt hoa thường). Trước đây nút này chỉ toast "Tìm kiếm sắp có".
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const gridScrollRef = useRef<HTMLDivElement>(null);
  // V39 (F4): lưới trượt ngang 2 trang như Meitu (ảnh 07-08 + thanh chỉ báo).
  const [gridPage, setGridPage] = useState(0);
  const PAGE_SIZE = 12;
  const gridPages: GridToolItem[][] = [];
  for (let i = 0; i < GRID_TOOLS.length; i += PAGE_SIZE) {
    gridPages.push(GRID_TOOLS.slice(i, i + PAGE_SIZE));
  }
  const norm = (t: string) =>
    t
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, (c) => (c === 'đ' ? 'd' : 'D'))
      .toLowerCase();
  const q = norm(query.trim());
  const searching = searchOpen && q.length > 0;
  const filteredTools = searching ? GRID_TOOLS.filter((t) => norm(t.label).includes(q)) : GRID_TOOLS;

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  const openWithFile = (tool: ToolKey | null) => {
    pendingTool.current = tool;
    fileRef.current?.click();
  };

  const handleGridClick = (action: GridAction) => {
    if (action.kind === 'soon') {
      showToast('Tính năng này sắp có');
      return;
    }
    if (action.kind === 'collage') {
      onOpenCollage();
      return;
    }
    if (action.kind === 'library') {
      onOpenLibrary();
      return;
    }
    openWithFile(action.tool);
  };

  return (
    <div className="relative min-h-screen bg-black pb-28 text-white">
      {/* 1. Header */}
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 bg-transparent px-4 pt-3">
        {searchOpen ? (
          <div className="flex h-[39px] min-w-0 flex-1 items-center gap-2 rounded-full border border-white/25 bg-black/60 px-3.5">
            <Search size={16} className="shrink-0 text-white" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              autoFocus
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setQuery('');
                  setSearchOpen(false);
                }
              }}
              placeholder="Tìm công cụ…"
              aria-label="Tìm kiếm công cụ"
              className="min-w-0 flex-1 bg-transparent text-[14px] text-white placeholder:text-white/50 focus:outline-none"
            />
            <button
              type="button"
              aria-label="Đóng tìm kiếm"
              onClick={() => {
                setQuery('');
                setSearchOpen(false);
              }}
              className="shrink-0 text-white/70"
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Tìm kiếm"
            className="flex h-[39px] w-[127px] flex-none items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3.5 text-left"
          >
            <Search size={16} className="shrink-0 text-white" />
            <span className="text-[14px] text-white/70">Tìm kiếm</span>
          </button>
        )}
        <div className="relative shrink-0">
          <span className="absolute -top-1.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-1 py-px text-[8px] font-bold text-[#D64A7A] shadow">
            VIP
          </span>
          <button
            type="button"
            onClick={onOpenPricing}
            aria-label="VIP"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[linear-gradient(135deg,#F7A8C4,#E85D8A)] text-white active:scale-95"
          >
            <Crown size={18} />
          </button>
        </div>
      </header>

      {/* 2. Banner (full-bleed, CSS art trừu tượng — KHÔNG ảnh người, KHÔNG ảnh thật) */}
      <section className="relative mt-0 h-[254px] overflow-hidden bg-gradient-to-br from-[#4a3040] via-[#7a4a5e] to-[#17131a]">
        <div className="pointer-events-none absolute -left-8 -top-8 h-44 w-44 rounded-full bg-[#f5c2d1]/20 blur-3xl" />
        <div className="pointer-events-none absolute right-6 top-6 h-36 w-36 rounded-full bg-white/15 blur-2xl" />
        {/* V38: quầng sáng ấm sau chữ (depth) + ánh sáng từ trên */}
        <div
          aria-hidden
          className="pointer-events-none absolute -left-10 bottom-0 h-56 w-[75%] bg-[radial-gradient(closest-side,rgba(255,214,224,0.34),rgba(255,214,224,0.08)_55%,transparent)]"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-white/12 to-transparent" />
        {/* V37: tia flash chéo gợi ánh đèn flash */}
        <div
          aria-hidden
          className="pointer-events-none absolute -left-1/4 top-[22%] h-14 w-[150%] -rotate-[25deg] bg-gradient-to-r from-white/0 via-white/25 to-white/0 blur-[2px]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-1/4 top-[30%] h-px w-[150%] -rotate-[25deg] bg-white/40"
        />
        {/* V38: tia thứ hai mảnh hơn, góc ngược, gợi phản xạ đèn */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-1/4 top-[8%] h-6 w-[120%] rotate-[18deg] bg-gradient-to-r from-white/0 via-white/14 to-white/0 blur-[3px]"
        />
        {/* V38: lens flare góc trên-phải: chấm sáng + quầng */}
        <div aria-hidden className="pointer-events-none absolute right-[16%] top-[12%] h-3 w-3 rounded-full bg-white/80 blur-[1px]" />
        <div aria-hidden className="pointer-events-none absolute right-[13%] top-[9%] h-9 w-9 rounded-full border border-white/25" />
        <div aria-hidden className="pointer-events-none absolute right-[16%] top-[12%] h-12 w-12 rounded-full bg-white/10 blur-md" />
        {/* V37: bokeh trừu tượng */}
        <div aria-hidden className="pointer-events-none absolute left-[8%] top-[16%] h-2.5 w-2.5 rounded-full bg-white/50" />
        <div aria-hidden className="pointer-events-none absolute left-[22%] top-[38%] h-1.5 w-1.5 rounded-full bg-white/40" />
        <div aria-hidden className="pointer-events-none absolute left-[38%] top-[12%] h-2 w-2 rounded-full bg-[#f5c2d1]/60 blur-[1px]" />
        <div aria-hidden className="pointer-events-none absolute left-[55%] top-[30%] h-3.5 w-3.5 rounded-full bg-white/25 blur-[1px]" />
        <div aria-hidden className="pointer-events-none absolute right-[28%] top-[10%] h-1.5 w-1.5 rounded-full bg-white/60" />
        <div aria-hidden className="pointer-events-none absolute right-[12%] top-[42%] h-2.5 w-2.5 rounded-full bg-[#f5c2d1]/50" />
        <div aria-hidden className="pointer-events-none absolute right-[38%] top-[52%] h-1.5 w-1.5 rounded-full bg-white/35" />
        <div aria-hidden className="pointer-events-none absolute bottom-[32%] left-[14%] h-2 w-2 rounded-full bg-white/30 blur-[1px]" />
        {/* V38: thêm bokeh mờ to (depth xa/gần) + vệt sáng ngang đáy */}
        <div aria-hidden className="pointer-events-none absolute left-[45%] top-[55%] h-6 w-6 rounded-full bg-white/10 blur-md" />
        <div aria-hidden className="pointer-events-none absolute right-[6%] top-[58%] h-4 w-4 rounded-full bg-[#f5c2d1]/25 blur-[2px]" />
        <div aria-hidden className="pointer-events-none absolute left-[30%] top-[48%] h-1 w-1 rounded-full bg-white/70" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[26%] h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
        {/* V37: vòng tròn viền góc dưới-phải */}
        <div aria-hidden className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full border border-white/25" />
        <div aria-hidden className="pointer-events-none absolute -bottom-4 -right-4 h-16 w-16 rounded-full border border-white/15" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/65 to-transparent" />
        {/* V38: vignette 2 bên để chữ nổi khỏi nền sáng */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-black/25 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black/25 to-transparent" />

        <div className="relative flex h-full items-end justify-between gap-2 px-4 pb-12">
          <div>
            <p className="font-script whitespace-nowrap text-[76px] leading-[1.0] !text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.6)]">
              Bật Flash
            </p>
            <p className="mt-1.5 text-[14px] text-white/80">Bắt trọn khoảnh khắc</p>
          </div>
          <button
            type="button"
            onClick={() => openWithFile('relight')}
            className="mb-1 h-[22px] shrink-0 rounded-[6px] border-2 border-black bg-[#EDEDED] px-2.5 text-[12px] font-bold text-black active:scale-95"
          >
            Thử ngay
          </button>
        </div>

        {/* 2 chấm phân trang trang trí ở góc dưới-trái */}
        <div className="pointer-events-none absolute bottom-7 left-5 flex items-center gap-1.5">
          <span className="h-1.5 w-5 rounded-full bg-white" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/40" />
        </div>
      </section>

      {/* 3. Hàng 2 nút lớn */}
      <section className="relative z-10 -mt-5 flex gap-[11px] px-4">
        <button
          type="button"
          onClick={() => openWithFile(null)}
          className="flex h-[77px] flex-1 flex-col items-center justify-center gap-1 rounded-[11px] bg-[#CB6F84] text-white active:scale-[0.98]"
        >
          <Wand2 size={28} />
          <span className="text-[17px] font-semibold">Chỉnh Sửa</span>
        </button>
        <button
          type="button"
          onClick={onOpenCamera}
          className="flex h-[77px] flex-1 flex-col items-center justify-center gap-1 rounded-[11px] bg-[#CB6F84] text-white active:scale-[0.98]"
        >
          <Camera size={28} />
          <span className="text-[17px] font-semibold">Camera</span>
        </button>
      </section>

      {/* 4. Hàng 4 nút nhỏ */}
      <section className="mt-[11px] grid grid-cols-4 gap-[11px] px-4">
        <button
          type="button"
          onClick={() => openWithFile('beauty')}
          className="flex h-[66px] flex-col items-center justify-center gap-0.5 rounded-[11px] bg-[#CB6F84] px-1 text-white active:scale-[0.98]"
        >
          <BeautyFaceIcon size={24} strokeWidth={1.5} className="text-white" />
          <span className="text-center text-[13px] font-medium leading-tight">Làm đẹp</span>
        </button>
        <button
          type="button"
          onClick={() => openWithFile('outpaint')}
          className="flex h-[66px] flex-col items-center justify-center gap-0.5 rounded-[11px] bg-[#CB6F84] px-1 text-white active:scale-[0.98]"
        >
          <Expand size={24} />
          <span className="text-center text-[13px] font-medium leading-tight">Dài ảnh</span>
        </button>
        <button
          type="button"
          onClick={() => showToast('Tính năng này sắp có')}
          className="relative flex h-[66px] flex-col items-center justify-center gap-0.5 rounded-[11px] bg-[#CB6F84] px-1 text-white opacity-40"
        >
          <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/90 px-1.5 py-px text-[9px] font-semibold text-black">
            Sắp có
          </span>
          <Clapperboard size={24} />
          <span className="text-center text-[13px] font-medium leading-tight">Chỉnh sửa video</span>
        </button>
        <button
          type="button"
          onClick={() => showToast('Tính năng này sắp có')}
          className="relative flex h-[66px] flex-col items-center justify-center gap-0.5 rounded-[11px] bg-[#CB6F84] px-1 text-white opacity-40"
        >
          <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/90 px-1.5 py-px text-[9px] font-semibold text-black">
            Sắp có
          </span>
          <Video size={24} />
          <span className="text-center text-[13px] font-medium leading-tight">Làm Đẹp Video</span>
        </button>
      </section>

      {/* 5. Lưới công cụ — V37: icon 28px theo số đo Meitu thật (~24pt, quy 390 ≈ 22,6pt);
          KHÔNG làm 40px: đo PIL 3 ảnh cho thấy Meitu ~24pt, 40px sẽ càng lệch.
          V39 (F4): trượt ngang 2 trang (12 mục/trang) + thanh chỉ báo như Meitu
          (ảnh 07-08); khi tìm kiếm thì hiện kết quả lọc phẳng, không phân trang. */}
      <section className="mt-6">
        {searching ? (
          filteredTools.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-[14px] text-white/80">
                Không tìm thấy công cụ nào cho “{query.trim()}”
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-3 rounded-full border border-white/25 px-4 py-2 text-[13px] text-white active:scale-95"
              >
                Xoá tìm kiếm
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-y-[10px] px-4">
              {filteredTools.map((item) => (
                <GridToolButton key={item.label} item={item} onClick={handleGridClick} />
              ))}
            </div>
          )
        ) : (
          <>
            <div
              ref={gridScrollRef}
              className="flex snap-x snap-mandatory overflow-x-auto no-scrollbar"
              onScroll={(e) => {
                const el = e.currentTarget;
                if (el.clientWidth > 0) {
                  setGridPage(Math.round(el.scrollLeft / el.clientWidth));
                }
              }}
            >
              {gridPages.map((page, pi) => (
                <div key={pi} className="grid w-full shrink-0 snap-start grid-cols-4 gap-y-[10px] px-4">
                  {page.map((item) => (
                    <GridToolButton key={item.label} item={item} onClick={handleGridClick} />
                  ))}
                </div>
              ))}
            </div>
            {/* Thanh chỉ báo trang kiểu Meitu (ảnh 07-08): vạch trắng = trang đang xem */}
            <div className="mt-3 flex items-center justify-center gap-1.5" role="tablist" aria-label="Trang lưới công cụ">
              {gridPages.map((_, pi) => (
                <button
                  key={pi}
                  type="button"
                  role="tab"
                  aria-selected={gridPage === pi}
                  aria-label={`Trang ${pi + 1}`}
                  onClick={() => {
                    setGridPage(pi);
                    gridScrollRef.current?.scrollTo({ left: pi * (gridScrollRef.current?.clientWidth ?? 0), behavior: 'smooth' });
                  }}
                  className={`h-1.5 rounded-full transition-all ${gridPage === pi ? 'w-5 bg-white' : 'w-1.5 bg-white/40'}`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* 6. Mục "Chân dung AI mới" */}
      <section className="mt-7 px-4">
        <h2 className="font-body text-[20px] font-bold !text-white">Chân dung AI mới</h2>
        <button
          type="button"
          onClick={() => openWithFile('aiportrait')}
          className="relative mt-3 block h-[150px] w-full overflow-hidden rounded-[20px] bg-gradient-to-br from-[#2a2118] via-[#4a3520] to-black text-left active:scale-[0.99]"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 rounded-full bg-[#f5e6c8]/15 blur-2xl" />
          <div className="pointer-events-none absolute bottom-0 left-1/3 h-24 w-32 rounded-full bg-[#d4a857]/10 blur-2xl" />
          <span aria-hidden className="pointer-events-none absolute left-[12%] top-[18%] h-2 w-2 rounded-full bg-[#f5e6c8]/60" />
          <span aria-hidden className="pointer-events-none absolute left-[30%] top-[55%] h-1.5 w-1.5 rounded-full bg-white/50" />
          <span aria-hidden className="pointer-events-none absolute right-[30%] top-[30%] h-2.5 w-2.5 rounded-full bg-[#f5e6c8]/40 blur-[1px]" />
          <span className="absolute right-3 top-3 rounded-full border border-white/40 px-2.5 py-1 text-[11px] text-white/90">
            ✦ Chân dung AI
          </span>
          <span className="font-script absolute bottom-4 left-4 max-w-[190px] text-[38px] leading-[1.15] !text-[#F5E6C8]">
            Thiếu nữ
            <br />
            ánh ngọc
          </span>
        </button>
      </section>

      {/* 7. Footer */}
      <footer className="px-4 pb-2 pt-6 text-center text-[10px] text-white/40">
        Mê Ảnh · Ảnh được xử lý ngay trên thiết bị của bạn
      </footer>

      {/* 8. Toast "Sắp có" */}
      {toast && (
        <div className="meitu-toast pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* 9. Input file ẩn */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          const tool = pendingTool.current;
          pendingTool.current = null;
          if (f) onPickFile(f, tool);
          e.target.value = '';
        }}
      />
    </div>
  );
}
