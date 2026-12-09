// V38: icon SVG vẽ tay theo icon Meitu thật (ảnh 06/07/08) — thay lucide xấp xỉ.
// Phong cách lucide: stroke currentColor, fill none, strokeWidth 1.5, round caps.
// Bản nháp do Kado (crew FreeLLMAPI) viết 08/12 ~15:30, worker hiệu chỉnh từng path
// rồi kiểm bằng ảnh render 24/28px trên nền đen trước khi gắn vào Home/Editor.
// Props tương thích lucide ({size, strokeWidth, className}) để dùng chung chỗ <Icon size={} />.
export interface MeituIconProps {
  size?: number | string;
  strokeWidth?: number | string;
  className?: string;
}

function base({ size = 24, strokeWidth = 1.5, className }: MeituIconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
  };
}

const star = (cx: number, cy: number, r: number) =>
  `M ${cx} ${cy - r} L ${cx + r * 0.28} ${cy - r * 0.28} L ${cx + r} ${cy} L ${cx + r * 0.28} ${cy + r * 0.28} L ${cx} ${cy + r} L ${cx - r * 0.28} ${cy + r * 0.28} L ${cx - r} ${cy} L ${cx - r * 0.28} ${cy - r * 0.28} Z`;

/** Làm đẹp — mặt người nhìn thẳng + tia sáng góc dưới-trái (Meitu 06: đầu + sao). */
export function BeautyFaceIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="12.8" cy="11" rx="6.4" ry="7.4" />
      <path d="M6.9 9.2 Q8.2 4.6 12.8 4.6 Q17.4 4.6 18.7 9.2" />
      <circle cx="10.3" cy="11" r="1.05" fill="currentColor" stroke="none" />
      <circle cx="15.3" cy="11" r="1.05" fill="currentColor" stroke="none" />
      <path d="M10.2 14.6 Q12.8 16.6 15.4 14.6" />
      <path fill="currentColor" stroke="none" d={star(3.8, 19.3, 2.9)} />
    </svg>
  );
}

/** Đèn Flash — tia sét + 2 vạch tia sáng (Meitu 07 hàng 2 cột 4). */
export function FlashBoltIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M13 2.5 L7.5 13 H12 L10.5 21.5 L17.5 10.5 H12.5 Z" />
      <line x1="18" y1="4.5" x2="20.5" y2="2.5" />
      <line x1="3.5" y1="9" x2="6" y2="10.5" />
    </svg>
  );
}

/** Chỉnh Live — 3 vòng tròn đồng tâm + chấm giữa (Meitu 07 hàng 2 cột 3). */
export function LiveTargetIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5.5" />
      <circle cx="12" cy="12" r="2.2" />
      <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Ảnh Ghép Liên Lạc — vuông bo góc nét đứt + 1 đường chéo (Meitu 07 hàng 1 cột 3). */
export function ContactGridIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" strokeDasharray="4 3" />
      <line x1="5" y1="5" x2="19" y2="19" />
    </svg>
  );
}

/** Ảnh Màn hình — 4 góc khung + núi + mặt trời (Meitu 07 hàng 1 cột 4). */
export function ScreenFrameIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M3 8 V5.5 Q3 3 5.5 3 H8" />
      <path d="M16 3 H18.5 Q21 3 21 5.5 V8" />
      <path d="M21 16 V18.5 Q21 21 18.5 21 H16" />
      <path d="M8 21 H5.5 Q3 21 3 18.5 V16" />
      <path d="M5.5 18.5 L9.5 13 L12.5 16.5 L15 12.5 L18.5 18.5 Z" />
      <circle cx="16" cy="7.5" r="1.2" />
    </svg>
  );
}

/** Concert — micro + sao nhỏ (Meitu 07 hàng 3 cột 4). */
export function MicSparkleIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="9.5" y="2.5" width="5" height="11" rx="2.5" />
      <path d="M6 11.5 Q6 17.5 12 17.5 Q18 17.5 18 11.5" />
      <line x1="12" y1="17.5" x2="12" y2="21" />
      <line x1="8.5" y1="21" x2="15.5" y2="21" />
      <path fill="currentColor" stroke="none" d={star(19.5, 4.5, 2.5)} />
    </svg>
  );
}

/** Chỉnh AI — bong bóng chat + sao góc trên-phải (Meitu 07 hàng 1 cột 1). */
export function AiBubbleIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M7.9 20 A9 9 0 1 0 4 16.1 L2 22 Z" />
      <path fill="currentColor" stroke="none" d={star(19.3, 3.8, 2.9)} />
    </svg>
  );
}

/** Hiệu ứng mới — mặt cười + tia sáng (Meitu 08 hàng 1 cột 3). */
export function EffectFaceIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="11.5" cy="13.5" r="7" />
      <circle cx="9" cy="12.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="14" cy="12.5" r="1" fill="currentColor" stroke="none" />
      <path d="M9 15.8 Q11.5 17.8 14 15.8" />
      <path fill="currentColor" stroke="none" d={star(19, 4.5, 2.2)} />
      <path fill="currentColor" stroke="none" d={star(4.5, 5, 1.4)} />
    </svg>
  );
}

/** Dấu chìm — thân người + dấu cộng (Meitu 07 hàng 2 cột 2). */
export function WatermarkBustIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="9.5" cy="7.5" r="4" />
      <path d="M3.5 20 Q4 14.5 9.5 14.5 Q15 14.5 15.5 20" />
      <line x1="18.8" y1="15" x2="18.8" y2="21" />
      <line x1="15.8" y1="18" x2="21.8" y2="18" />
    </svg>
  );
}

/** Bút xoá video — tẩy nghiêng + nút play (Meitu 08 hàng 2 cột 3). */
export function VideoEraserIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M7 19.5 L3.2 15.7 Q2.3 14.8 3.1 13.9 L11.5 5.5 Q12.4 4.6 13.3 5.5 L17.5 9.7 Q18.4 10.6 17.5 11.5 L11 18" />
      <path d="M4.5 12.5 L12 20" />
      <path d="M16.5 15.8 L21 18.3 L16.5 20.8 Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

// V39 (F4): 12 icon lưới còn lại vẽ tay theo icon Meitu thật (ảnh 06/07/08).
// Bản nháp do Kado (crew FreeLLMAPI, run agent-crew/runs/20261208-183321/, 9.1s) viết;
// worker render thử 28px trên nền đen (crops/icons-test.png) rồi hiệu chỉnh
// (sao đũa BatchEdit 2 -> 2.4 cho đọc rõ). Thay 12 lucide còn lại ở Home.tsx.

/** Album Ảnh Chung — 2 khung ảnh chồng nhau + núi/mặt trời + ký hiệu chia sẻ. */
export function AlbumSharedIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="3" y="3" width="13" height="13" rx="2.5" />
      <rect x="8" y="8" width="13" height="13" rx="2.5" />
      <path d="M9.5 18.5 L12.5 14.5 L14.5 17 L16 15 L18.5 18.5 Z" />
      <circle cx="17.5" cy="11.5" r="1.1" />
      <circle cx="19.5" cy="19.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="16" cy="21.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="21.5" cy="21.5" r="1" fill="currentColor" stroke="none" />
      <line x1="19.5" y1="19.5" x2="16" y2="21.5" />
      <line x1="19.5" y1="19.5" x2="21.5" y2="21.5" />
    </svg>
  );
}

/** Cắt Vòng Tròn — vòng nét đứt + núi + mặt trời bên trong. */
export function CutoutCircleIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="12" cy="12" r="9" strokeDasharray="3.5 3" />
      <path d="M6.5 16 L10 11 L12.5 14 L14.5 11.5 L17.5 16 Z" />
      <circle cx="15.5" cy="8.5" r="1.3" />
    </svg>
  );
}

/** Nhóm AI — 2 người cạnh nhau + sao góc trên-phải. */
export function AiGroupIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="8" cy="8" r="3" />
      <path d="M3 19 Q3.5 13.5 8 13.5 Q12.5 13.5 13 19" />
      <circle cx="16" cy="9" r="2.6" />
      <path d="M12.5 19 Q13 14.5 16 14.5 Q19 14.5 19.5 19" />
      <path fill="currentColor" stroke="none" d={star(20.5, 4, 2.4)} />
    </svg>
  );
}

/** Mở Rộng AI — khung bo góc + 2 mũi tên chéo ra ngoài + sao. */
export function ExpandAiIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M9 15 L15.5 8.5" />
      <path d="M11 8.5 H15.5 V13" />
      <path d="M15 9 L8.5 15.5" />
      <path d="M13 15.5 H8.5 V11" />
      <path fill="currentColor" stroke="none" d={star(19.5, 4.5, 2.2)} />
    </svg>
  );
}

/** Sửa Hàng Loạt — 2 khung ảnh lệch chéo + núi + đũa phép. */
export function BatchEditIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="3" y="3" width="12" height="12" rx="2.5" />
      <rect x="7" y="7" width="12" height="12" rx="2.5" />
      <path d="M8.5 16.5 L11 13 L13 15.5 L14.5 13.5 L17 16.5 Z" />
      <line x1="15" y1="21" x2="20" y2="16" />
      <path fill="currentColor" stroke="none" d={star(21, 15, 2.4)} />
    </svg>
  );
}

/** Tẩy AI — cục tẩy hình bình hành nghiêng + đường chia 2 đầu. */
export function AiEraserIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M8 4.5 L20 8 L16 19.5 L4 16 Z" />
      <line x1="6" y1="10.2" x2="18" y2="13.7" />
    </svg>
  );
}

/** Ảnh Cá Nhân — 1 người: đầu tròn + vai rộng, đơn giản. */
export function PersonalPhotoIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20 Q5 13.5 12 13.5 Q19 13.5 19.5 20" />
    </svg>
  );
}

/** Hành Tinh Sáng Tạo — hành tinh + vành elip nghiêng + sao nhỏ. */
export function CreativePlanetIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="12" cy="13" r="5.5" />
      <ellipse cx="12" cy="13" rx="10" ry="3.2" transform="rotate(-25 12 13)" />
      <path fill="currentColor" stroke="none" d={star(18.5, 4, 2.2)} />
    </svg>
  );
}

/** Thẻ ID + Sao — thẻ ngang bo góc + người nhỏ bên trái + sao ngoài góc trên-phải. */
export function IdCardStarIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="2.5" y="7" width="16" height="11" rx="2.5" />
      <circle cx="7.5" cy="11.5" r="1.8" />
      <path d="M4.8 15.8 Q5.1 13.6 7.5 13.6 Q9.9 13.6 10.2 15.8" />
      <line x1="12.5" y1="11" x2="16.5" y2="11" />
      <line x1="12.5" y1="14" x2="15.5" y2="14" />
      <path fill="currentColor" stroke="none" d={star(20, 4.5, 2.4)} />
    </svg>
  );
}

/** Lưới Thiết Kế — ô vuông chia 4 + ô nhỏ đặc + đường chéo. */
export function DesignGridIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
      <line x1="12" y1="3.5" x2="12" y2="20.5" />
      <line x1="3.5" y1="12" x2="20.5" y2="12" />
      <rect x="6" y="6" width="3.5" height="3.5" fill="currentColor" stroke="none" />
      <line x1="14.5" y1="17.5" x2="18" y2="14" />
    </svg>
  );
}

/** Camera iPhone — thân bo góc + ống kính giữa + gờ trên + chấm nhỏ. */
export function IphoneCameraIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="2.5" y="6" width="19" height="13" rx="3" />
      <circle cx="12" cy="12.5" r="4" />
      <path d="M8.5 6 L9.5 3.5 H14.5 L15.5 6" />
      <circle cx="18.5" cy="9" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Hình Nền — khung bo góc + đường sóng ngang + đỉnh núi phía trên. */
export function WallpaperIcon(props: MeituIconProps) {
  return (
    <svg {...base(props)} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M3.5 16 Q7 13.5 10 16 Q13 18.5 16 16 Q18.5 14 20.5 15.5" />
      <path d="M7 12 L10.5 7.5 L13.5 11 L15.5 9 L18 12" />
    </svg>
  );
}
