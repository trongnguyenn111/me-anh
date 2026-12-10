/* Panel Dáng — vòng 8: eo/vai/cao toàn thân/chỉnh méo + kéo thả neo trên canvas + khoá nền.
 * Engine: src/lib/engine/body.ts (port ref viral/body.ts + warp2d.ts).
 */
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';

const DEFAULT_BODY = {
  waist: 0,
  shoulder: 0,
  height: 0,
  lockBackground: true,
  waistY: 0.55,
  ankleY: 0.95,
  shoulderY: 0.42,
  brushRadius: 0.12,
  distort: 0,
  forearm: 0,
  forearmY: 0.62,
  curvy: 0,
  muscular: 0,
};

export default function BodyPanel({ state, patch, begin, end, hairStatus }: PanelProps) {
  const body = state.body;
  // VÒNG 39 (F3): khoá nền chỉ có tác dụng khi nhận diện được người (mask sẵn sàng).
  const hasPersonMask = hairStatus === 'ready';
  return (
    <>
      <GroupTitle>Dáng</GroupTitle>
      <p className="mb-1 text-[11px] leading-snug text-text-dark">
        Kéo trực tiếp trên ảnh: đường Vai / Eo / Cổ chân — hoặc dùng thanh trượt bên dưới.
      </p>
      <p className="mb-1 text-[11px] leading-snug text-text-dark">
        Eo thon / Vai / Thon cẳng tay / Cong / Cơ bắp cần nhận diện được người trong ảnh
        (mask) mới có tác dụng — khi chưa nhận diện được, chỉ Cao toàn thân và Chỉnh méo vẫn chạy.
      </p>
      <p className="mb-1 text-[11px] leading-snug text-text-dark">
        Cong / Cơ bắp: bản gần đúng 2D, không phải 3D như Meitu.
      </p>
      <Slider label="Eo thon" value={body.waist} onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, waist: v } })} />
      <Slider label="Vai (âm = thu hẹp, dương = mở rộng)" value={body.shoulder} min={-1} max={1}
        format={(v) => (v > 0 ? `+${Math.round(v * 100)}` : `${Math.round(v * 100)}`)}
        onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, shoulder: v } })} />
      <Slider label="Cao toàn thân" value={body.height} onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, height: v } })} />
      <Slider label="Thon cẳng tay" value={body.forearm} onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, forearm: v } })} />
      <Slider label="Cong (âm = hông thon, dương = hông nở)" value={body.curvy} min={-100} max={100} step={1}
        format={(v) => (v > 0 ? `+${Math.round(v)}` : `${Math.round(v)}`)}
        onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, curvy: v } })} />
      <Slider label="Cơ bắp" value={body.muscular} min={0} max={100} step={1}
        format={(v) => `${Math.round(v)}`}
        onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, muscular: v } })} />
      <Slider label="Chỉnh méo" value={body.distort} min={-1} max={1}
        format={(v) => (v > 0 ? `+${Math.round(v * 100)}` : `${Math.round(v * 100)}`)}
        onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, distort: v } })} />
      <Slider label="Cỡ cọ" value={body.brushRadius} min={0.02} max={0.4} onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, brushRadius: v } })} />
      <GroupTitle>Vị trí điểm neo</GroupTitle>
      <Slider label="Vị trí vai" value={body.shoulderY} min={0.05} max={0.95} onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, shoulderY: v } })} />
      <Slider label="Vị trí eo" value={body.waistY} min={0.05} max={0.95} onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, waistY: v } })} />
      <Slider label="Vị trí cổ chân" value={body.ankleY} min={0.05} max={1} onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, ankleY: v } })} />
      <Slider label="Vị trí cẳng tay" value={body.forearmY} min={0.05} max={0.95} onStart={begin} onEnd={end}
        onChange={(v) => patch({ body: { ...body, forearmY: v } })} />
      <label className="mb-2 flex items-center justify-between rounded-2xl bg-pink-50 px-3 py-2 text-sm font-medium">
        <span>Khóa nền (nắn dáng chỉ đổi vùng người, nền giữ nguyên)</span>
        <input
          type="checkbox"
          checked={body.lockBackground}
          disabled={!hasPersonMask}
          onChange={(e) => {
            // VÒNG 76 (feat): khoá nền là 1 thay đổi rời — 1 mục undo.
            begin();
            patch({ body: { ...body, lockBackground: e.target.checked } });
            end();
          }}
          className="h-5 w-9 appearance-none rounded-full bg-pink-200 transition checked:bg-pink-500 disabled:opacity-40"
        />
      </label>
      {!hasPersonMask && (
        <p className="mb-2 text-[11px] leading-snug text-text-dark">
          Cần nhận diện được người trong ảnh thì khoá nền mới có tác dụng.
        </p>
      )}
      <button
        onClick={() => {
          begin();
          patch({ body: { ...DEFAULT_BODY } });
          end();
        }}
        className="text-xs text-text-dark underline"
      >
        Đặt lại dáng
      </button>
    </>
  );
}
