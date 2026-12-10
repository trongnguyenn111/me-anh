/* UI dùng chung cho panel tool (vòng 8): Slider + GroupTitle.
 * Tách từ Editor.tsx để các panel riêng trong src/components/tools/panels/ dùng chung.
 *
 * VÒNG 76 (feat) — undo cho slider:
 * Trước đây Slider chỉ gọi onStart ở onPointerDown và onEnd ở onPointerUp.
 * Trên iPhone tín hiệu thả tay hay mất (pointercancel / cuộn trang làm mất
 * pointerup) nên end() không bao giờ chạy và không có mục undo nào được lưu
 * — nút ↩ trơ ra sau khi kéo. useSliderUndo khắc phục bằng cách:
 *  - commit ngay ở thay đổi ĐẦU TIÊN của lần kéo (onChange đầu tiên gọi
 *    onEnd ngay sau khi áp giá trị — snapshot đã chụp ở pointerdown nên
 *    mục undo lưu trạng thái TRƯỚC khi kéo, dù pointerup có mất cũng vậy);
 *  - gọi onEnd ở mọi tín hiệu kết thúc: pointerup, pointercancel,
 *    lostpointercapture, blur (onEnd là idempotent — gọi nhiều lần cũng
 *    chỉ đẩy tối đa 1 mục vì snapshot đã bị lấy đi sau lần commit đầu);
 *  - thay đổi không qua pointerdown (bàn phím / mũi tên) thì mỗi onChange
 *    là 1 transaction riêng (begin + áp + end) nên vẫn undo được.
 * 1 lần kéo (có pointerdown) = tối đa 1 mục undo: sau commit đầu, các
 * onChange tiếp theo chỉ áp giá trị, không gọi onEnd nữa.
 */
import { useRef } from 'react';
import type { ReactNode } from 'react';

export function useSliderUndo(onStart?: () => void, onEnd?: () => void) {
  // true từ pointerdown tới khi có 1 tín hiệu kết thúc (up/cancel/
  // lostpointercapture/blur). Dùng ref để không re-render theo từng move.
  const draggingRef = useRef(false);
  // true sau khi lần kéo hiện tại đã commit mục undo (ở onChange đầu tiên).
  const committedRef = useRef(false);

  const beginDrag = () => {
    draggingRef.current = true;
    committedRef.current = false;
    onStart?.();
  };

  // Áp 1 thay đổi giá trị. Trong lúc kéo: chỉ áp, commit đã xong ở lần
  // đổi đầu tiên. Ngoài lúc kéo (bàn phím): 1 transaction riêng/lần đổi.
  const change = (apply: () => void) => {
    if (draggingRef.current) {
      apply();
      if (!committedRef.current) {
        committedRef.current = true;
        onEnd?.();
      }
      return;
    }
    onStart?.();
    apply();
    onEnd?.();
  };

  // Tín hiệu kết thúc kéo: commit nếu chưa commit, rồi đóng phiên kéo.
  // onEnd idempotent nên up + cancel cùng bắn cũng chỉ ra tối đa 1 mục.
  const endDrag = () => {
    onEnd?.();
    draggingRef.current = false;
    committedRef.current = false;
  };

  return {
    onPointerDown: beginDrag,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onLostPointerCapture: endDrag,
    onBlur: endDrag,
    change,
  };
}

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
  const undo = useSliderUndo(onStart, onEnd);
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
        onPointerDown={undo.onPointerDown}
        onPointerUp={undo.onPointerUp}
        onPointerCancel={undo.onPointerCancel}
        onLostPointerCapture={undo.onLostPointerCapture}
        onBlur={undo.onBlur}
        onChange={(e) => undo.change(() => onChange(Number(e.target.value)))}
      />
    </div>
  );
}

export function GroupTitle({ children }: { children: ReactNode }) {
  return <div className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">{children}</div>;
}
