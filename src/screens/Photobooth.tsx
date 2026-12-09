/* Vòng 56 (P3) — Màn hình Photobooth: tab riêng trên thanh điều hướng dưới.
 * Tái dùng nguyên vẹn PhotoboothPanel của P2 (panel giữ PhotoboothState
 * cục bộ, bỏ qua props PanelProps) — màn này chỉ thêm header + nút quay
 * lại theo mẫu src/screens/Collage.tsx. Không viết lại logic panel/engine,
 * không sửa engine hay registry. Camera thật chưa test trên iPhone.
 */
import { ArrowLeft } from 'lucide-react';
import PhotoboothPanel from '../components/tools/panels/PhotoboothPanel';
import type { PanelProps } from '../components/tools/registry';

/* Panel bỏ qua props PanelProps (chỉ dùng state cục bộ) nên màn này
 * truyền props giả tối thiểu để thỏa kiểu — không cần Editor context
 * hay renderer. */
const STANDALONE_PANEL_PROPS = { tool: 'photobooth' } as unknown as PanelProps;

export default function Photobooth({ onBack }: { onBack: () => void }) {
  return (
    <div className="min-h-screen bg-black px-4 pb-8 text-white">
      <header className="mx-auto flex max-w-3xl items-center justify-between py-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full p-2 text-white hover:bg-white/10"
          aria-label="Quay lại"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-base font-semibold">Photobooth</h1>
        <span className="w-9" aria-hidden="true" />
      </header>
      <main className="mx-auto max-w-3xl">
        <PhotoboothPanel {...STANDALONE_PANEL_PROPS} />
      </main>
    </div>
  );
}
