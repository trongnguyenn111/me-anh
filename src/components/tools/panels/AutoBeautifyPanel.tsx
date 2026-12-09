/* Panel Làm đẹp 1 chạm — VÒNG 42 (F2) + VÒNG 43 (F2).
 * Preset look của Meitu "Auto Beautify / One-Tap Beauty" (MEITU-COMPARISON-39
 * dòng 79, nguồn W O6 IG). Bản Mê Ảnh: mỗi look là bộ giá trị đặt sẵn cho
 * các slider làm đẹp ĐÃ CÓ (xem src/lib/engine/autoBeautify.ts) — preset =
 * bộ giá trị slider đặt sẵn, KHÔNG phải AI phân tích da.
 * Chỉ tên "Natural Dewy" và "Tông xám" (Skin Toning — Grey) là tên
 * look đã xác minh từ Meitu; các look còn lại là preset của app,
 * tên mô tả chung, KHÔNG claim là tên look Meitu.
 * Áp look qua patch() bình thường (begin/patch/end) nên undo/redo +
 * export + lưu bản ghi hoạt động như mọi slider khác.
 * V43: thêm 3 look preset của app (Tông ấm / Tông lạnh / Mịn lì) + lưu
 * look riêng của user vào localStorage (chỉ trên máy này, không đồng bộ).
 * Look riêng áp bằng cùng cường độ như look có sẵn: 100% = đúng giá trị
 * đã lưu; look mặc định không bao giờ bị ghi đè.
 * V44 (F4, trả nợ V43): xuất/nhập look riêng ra/vào file JSON
 * (format me-anh.customLook v1). File JSON chỉ dùng trong app Mê Ảnh,
 * không đồng bộ đám mây; look nhập vào cũng chỉ lưu trên máy này.
 * Import trùng tên: panel hỏi trước — Ghi đè / Đổi tên tự động / Bỏ qua.
 * V45 (F3): trùng tên KHÔNG phân biệt hoa/thường ("Mịn Da" = "mịn da")
 * khi lưu mới, import, đổi tên; sắp xếp look (lên/xuống, tên A–Z, ngày
 * tạo — thứ tự lưu lại khi mở lại app); nhân bản look ("Tên (bản sao)").
 * V47 (F6): sort tên A–Z theo từ điển tiếng Việt truyền thống
 * (a, ă, â, b, c, d, đ, e, ê, g, h, i, k, l, m, n, o, ô, ơ, p, q,
 * r, s, t, u, ư, v, x, y; dấu ngang < huyền < hỏi < ngã < sắc <
 * nặng — V48 sửa thứ tự dấu từ V47, xem engine). Khi đang lọc tìm
 * kiếm, nút ↑/↓ đổi vị trí look trong DANH SÁCH ĐẦY ĐỦ (không chỉ
 * trong danh sách đang thấy) và chỉ tắt khi look đã ở đầu/cuối danh
 * sách đầy đủ.
 * V48 (F6): thêm look "Tông xám" (Skin Toning — Grey đã xác minh từ
 * Meitu, xem engine); tên "Natural Dewy" + "Tông xám" là 2 tên look
 * đã xác minh từ Meitu, 7 look còn lại là preset của app.
 */
import { useEffect, useRef, useState } from 'react';
import type { PanelProps } from '../registry';
import { GroupTitle, Slider } from './shared';
import {
  LOOK_META,
  applyCustomLook,
  applyLook,
  deleteCustomLook,
  duplicateCustomLook,
  exportAllCustomLooks,
  exportCustomLook,
  findCustomLookByName,
  importCustomLooks,
  loadCustomLooks,
  moveCustomLook,
  normalizeLookNameKey,
  overwriteCustomLookByName,
  parseLookExport,
  renameCustomLook,
  saveCustomLook,
  searchCustomLooks,
  saveCustomLookUnique,
  sortCustomLooks,
  type CustomLook,
  type LookId,
  type LookImportConflict,
  type LookSortMode,
} from '../../../lib/engine/autoBeautify';
import { defaultState } from '../../../lib/engine/types';

/** Tải chuỗi text về máy dưới dạng file (tạo Blob + thẻ <a> tạm). */
function downloadTextFile(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Tên look → phần tên file an toàn (chỉ giữ chữ/số/gạch ngang). */
function slugifyLookName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.length > 0 ? slug.slice(0, 30) : 'look';
}

export default function AutoBeautifyPanel({ state, patch, begin, end }: PanelProps) {
  const [strength, setStrength] = useState(100);
  const [activeLook, setActiveLook] = useState<LookId | null>(null);
  const [customLooks, setCustomLooks] = useState<CustomLook[]>([]);
  const [activeCustomId, setActiveCustomId] = useState<string | null>(null);
  const [saveName, setSaveName] = useState('');
  const [saveMsg, setSaveMsg] = useState('');
  // V46: từ khoá tìm look đã lưu (lọc không phân biệt hoa/thường, dấu).
  const [searchQuery, setSearchQuery] = useState('');
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameName, setRenameName] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const [pendingImport, setPendingImport] = useState<{
    text: string;
    conflicts: string[];
  } | null>(null);
  const [pendingSave, setPendingSave] = useState<{
    name: string;
    existingName: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCustomLooks(loadCustomLooks());
  }, []);

  // V47: danh sách hiển thị sau khi lọc theo ô tìm kiếm. Khi đang lọc,
  // nút ↑/↓ đổi vị trí look trong DANH SÁCH ĐẦY ĐỦ (moveCustomLook đổi
  // chỗ trong mảng đã lưu, kể cả khi look kề trên/dưới không nằm trong
  // lọc); nút chỉ tắt khi look đã ở đầu/cuối danh sách đầy đủ — xem
  // fullIdx dưới đây. Xoá lọc để thấy đủ thứ tự đã lưu.
  const visibleLooks = searchCustomLooks(customLooks, searchQuery);

  const apply = (lookId: LookId) => {
    begin();
    patch({ beauty: applyLook(state.beauty, lookId, strength / 100) });
    end();
    setActiveLook(lookId);
    setActiveCustomId(null);
  };

  const applyCustom = (look: CustomLook) => {
    begin();
    patch({ beauty: applyCustomLook(state.beauty, look, strength / 100) });
    end();
    setActiveCustomId(look.id);
    setActiveLook(null);
  };

  const resetToDefault = () => {
    begin();
    patch({ beauty: { ...defaultState().beauty } });
    end();
    setActiveLook(null);
    setActiveCustomId(null);
  };

  const saveCurrent = () => {
    if (saveName.trim().length === 0) {
      setSaveMsg('Nhập tên look trước khi lưu.');
      return;
    }
    // V45: trùng tên KHÔNG phân biệt hoa/thường thì hỏi trước khi lưu.
    const existing = findCustomLookByName(customLooks, saveName);
    if (existing) {
      setPendingSave({ name: saveName.trim(), existingName: existing.name });
      return;
    }
    const saved = saveCustomLook(saveName, state.beauty);
    if (!saved) {
      setSaveMsg('Không lưu được (đã đủ 20 look hoặc bộ nhớ trình duyệt lỗi).');
      return;
    }
    setCustomLooks(loadCustomLooks());
    setSaveName('');
    setSaveMsg(`Đã lưu look “${saved.name}”.`);
  };

  /** Lưu đè lên look đã trùng tên (giữ tên hiển thị cũ, đổi giá trị). */
  const saveOverwrite = () => {
    if (!pendingSave) return;
    const updated = overwriteCustomLookByName(pendingSave.name, state.beauty);
    setPendingSave(null);
    if (!updated) {
      setSaveMsg('Không ghi đè được (bộ nhớ trình duyệt lỗi).');
      return;
    }
    setCustomLooks(loadCustomLooks());
    setSaveName('');
    setSaveMsg(`Đã ghi đè look “${updated.name}” bằng giá trị hiện tại.`);
  };

  /** Lưu tên mới tự động khi trùng tên ("Tên (1)", "Tên (2)"…). */
  const saveAutoRename = () => {
    if (!pendingSave) return;
    const saved = saveCustomLookUnique(pendingSave.name, state.beauty);
    setPendingSave(null);
    if (!saved) {
      setSaveMsg('Không lưu được (đã đủ 20 look hoặc bộ nhớ trình duyệt lỗi).');
      return;
    }
    setCustomLooks(loadCustomLooks());
    setSaveName('');
    setSaveMsg(`Đã lưu look “${saved.name}”.`);
  };

  const duplicateOne = (look: CustomLook) => {
    const copy = duplicateCustomLook(look.id);
    if (!copy) {
      setSaveMsg('Không nhân bản được (đã đủ 20 look hoặc bộ nhớ trình duyệt lỗi).');
      return;
    }
    setCustomLooks(loadCustomLooks());
    setSaveMsg(`Đã nhân bản look “${look.name}” thành “${copy.name}”.`);
  };

  const moveOne = (id: string, direction: 'up' | 'down') => {
    if (!moveCustomLook(id, direction)) return;
    setCustomLooks(loadCustomLooks());
  };

  const sortBy = (mode: LookSortMode, label: string) => {
    const sorted = sortCustomLooks(mode);
    if (!sorted) {
      setSaveMsg('Không sắp xếp được (bộ nhớ trình duyệt lỗi).');
      return;
    }
    setCustomLooks(sorted);
    setSaveMsg(`Đã sắp xếp look theo ${label}. Thứ tự được lưu lại khi mở lại app.`);
  };

  const removeCustom = (id: string) => {
    if (!deleteCustomLook(id)) return;
    setCustomLooks(loadCustomLooks());
    if (activeCustomId === id) setActiveCustomId(null);
    if (renameId === id) setRenameId(null);
  };

  const commitRename = (id: string) => {
    if (renameName.trim().length === 0) {
      setSaveMsg('Tên mới không được để trống.');
      return;
    }
    // V46: tên mới trùng look khác (không phân biệt hoa/thường, dấu,
    // khoảng trắng thừa) thì từ chối.
    const clash = customLooks.some(
      (l) => l.id !== id && normalizeLookNameKey(l.name) === normalizeLookNameKey(renameName),
    );
    if (clash) {
      setSaveMsg(`Đã có look khác tên “${renameName.trim()}” (trùng tên không phân biệt hoa/thường, dấu hay khoảng trắng thừa).`);
      return;
    }
    if (!renameCustomLook(id, renameName)) {
      setSaveMsg('Tên mới không được để trống.');
      return;
    }
    setCustomLooks(loadCustomLooks());
    setRenameId(null);
    setSaveMsg('Đã đổi tên look.');
  };

  const exportOne = (look: CustomLook) => {
    const json = exportCustomLook(look.id);
    if (!json) {
      setImportMsg(`Không xuất được look “${look.name}”.`);
      return;
    }
    downloadTextFile(`me-anh-look-${slugifyLookName(look.name)}.json`, json);
    setImportMsg(`Đã xuất look “${look.name}” ra file JSON.`);
  };

  const exportAll = () => {
    const json = exportAllCustomLooks();
    if (!json) {
      setImportMsg('Chưa có look riêng nào để xuất.');
      return;
    }
    downloadTextFile('me-anh-looks.json', json);
    setImportMsg(`Đã xuất ${customLooks.length} look ra file JSON.`);
  };

  /** Đọc file user chọn: kiểm tra hợp lệ trước, trùng tên thì hỏi rồi mới nhập. */
  const onFilePicked = async (file: File) => {
    setPendingImport(null);
    setImportMsg('');
    let text: string;
    try {
      text = await file.text();
    } catch {
      setImportMsg('Không đọc được file đã chọn.');
      return;
    }
    const parsed = parseLookExport(text);
    if (!parsed.ok) {
      setImportMsg(`Không nhập được: ${parsed.error}`);
      return;
    }
    const taken = new Set(loadCustomLooks().map((l) => normalizeLookNameKey(l.name)));
    const conflicts = parsed.data.looks
      .map((l) => l.name)
      .filter(
        (name, i, arr) =>
          taken.has(normalizeLookNameKey(name)) &&
          arr.findIndex((n) => normalizeLookNameKey(n) === normalizeLookNameKey(name)) === i,
      );
    if (conflicts.length > 0) {
      setPendingImport({ text, conflicts });
      return;
    }
    finishImport(text, 'rename');
  };

  const finishImport = (text: string, conflict: LookImportConflict) => {
    const result = importCustomLooks(text, conflict);
    setPendingImport(null);
    if (result.error) {
      setImportMsg(`Không nhập được: ${result.error}`);
      return;
    }
    setCustomLooks(loadCustomLooks());
    const parts: string[] = [];
    if (result.imported.length > 0) parts.push(`đã nhập ${result.imported.length} look`);
    if (result.overwritten.length > 0) parts.push(`ghi đè ${result.overwritten.length} look (${result.overwritten.join(', ')})`);
    if (result.renamed.length > 0) parts.push(`đổi tên ${result.renamed.length} look (${result.renamed.map((r) => `“${r.from}” → “${r.to}”`).join(', ')})`);
    if (result.skipped.length > 0) parts.push(`bỏ qua ${result.skipped.length} look (${result.skipped.map((s) => `“${s.name}”: ${s.reason}`).join('; ')})`);
    setImportMsg(parts.length > 0 ? `Nhập xong: ${parts.join('; ')}.` : 'Không nhập được look nào.');
  };

  return (
    <div>
      <GroupTitle>Look 1 chạm</GroupTitle>

      <div className="flex flex-col gap-2">
        {LOOK_META.map((look) => (
          <button
            key={look.id}
            type="button"
            onClick={() => apply(look.id)}
            className={`rounded-2xl px-3 py-2 text-left ${
              activeLook === look.id
                ? 'bg-pink-500 text-white'
                : 'bg-pink-50 text-text-dark'
            }`}
          >
            <span className="block text-sm font-semibold">
              {look.name}
              {look.fromMeitu ? ' · look Meitu' : ' · preset của app'}
            </span>
            <span
              className={`block text-xs ${
                activeLook === look.id ? 'text-white/85' : 'text-text-dark/60'
              }`}
            >
              {look.desc}
            </span>
          </button>
        ))}
      </div>

      <Slider
        label="Cường độ"
        value={strength / 100}
        onChange={(v) => setStrength(Math.round(v * 100))}
        format={(v) => `${Math.round(v * 100)}%`}
      />
      <p className="mb-3 text-[11px] text-text-dark/60">
        Cường độ pha trộn từ giá trị hiện tại về giá trị preset: 0% = không
        đổi, 100% = đúng preset.
      </p>

      <button
        type="button"
        className="w-full rounded-2xl bg-pink-50 py-2.5 text-sm font-semibold text-pink-600"
        onClick={resetToDefault}
      >
        Về mặc định
      </button>

      <GroupTitle>Look của bạn</GroupTitle>
      <p className="mb-2 text-[11px] text-text-dark/60">
        Chỉnh 10 slider trong panel Làm đẹp rồi lưu lại thành look riêng.
        Look lưu chỉ ở trên máy này (bộ nhớ trình duyệt), tối đa 20 look.
      </p>
      <div className="mb-2 flex gap-2">
        <input
          type="text"
          value={saveName}
          maxLength={30}
          placeholder="Tên look, vd. Da sáng đi làm"
          onChange={(e) => {
            setSaveName(e.target.value);
            setSaveMsg('');
          }}
          className="min-w-0 flex-1 rounded-2xl border border-pink-200 bg-white px-3 py-2 text-sm text-text-dark outline-none"
        />
        <button
          type="button"
          onClick={saveCurrent}
          className="shrink-0 rounded-2xl bg-pink-500 px-3 py-2 text-sm font-semibold text-white"
        >
          Lưu look
        </button>
      </div>
      {saveMsg ? (
        <p className="mb-2 text-[11px] text-text-dark/60">{saveMsg}</p>
      ) : null}
      {pendingSave ? (
        <div className="mb-2 rounded-2xl border border-pink-200 bg-pink-50 px-3 py-2">
          <p className="text-xs font-semibold text-text-dark">
            Đã có look “{pendingSave.existingName}” (trùng tên “{pendingSave.name}”, không phân biệt hoa/thường, dấu hay khoảng trắng thừa). Chọn cách lưu:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={saveOverwrite}
              className="rounded-xl bg-pink-500 px-2 py-1 text-xs font-semibold text-white"
            >
              Ghi đè look cũ
            </button>
            <button
              type="button"
              onClick={saveAutoRename}
              className="rounded-xl bg-white px-2 py-1 text-xs font-semibold text-pink-600"
            >
              Lưu tên mới tự động
            </button>
            <button
              type="button"
              onClick={() => setPendingSave(null)}
              className="rounded-xl bg-white px-2 py-1 text-xs font-semibold text-pink-600"
            >
              Huỷ
            </button>
          </div>
        </div>
      ) : null}

      {customLooks.length === 0 ? (
        <p className="mb-2 text-[11px] text-text-dark/60">
          Chưa có look riêng nào.
        </p>
      ) : (
        <>
          <div className="mb-2 flex gap-2">
            <input
              type="text"
              value={searchQuery}
              maxLength={30}
              placeholder="Tìm look đã lưu, vd. min da"
              aria-label="Tìm look đã lưu theo tên"
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-w-0 flex-1 rounded-2xl border border-pink-200 bg-white px-3 py-2 text-sm text-text-dark outline-none"
            />
            {searchQuery.length > 0 ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="shrink-0 rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-pink-600"
              >
                Xoá lọc
              </button>
            ) : null}
          </div>
          {searchQuery.trim().length > 0 ? (
            <p className="mb-2 text-[11px] text-text-dark/60">
              Tìm thấy {visibleLooks.length} / {customLooks.length} look
              {visibleLooks.length === 0
                ? ' — thử gõ không dấu, vd. “min da” tìm được “Mịn Da”.'
                : '.'}
            </p>
          ) : null}
          {visibleLooks.length === 0 ? (
            <p className="mb-2 text-[11px] text-text-dark/60">
              Không có look nào khớp “{searchQuery.trim()}”. Thử gõ không dấu
              hoặc chỉ gõ một phần tên.
            </p>
          ) : null}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-text-dark/60">Sắp xếp:</span>
            <button
              type="button"
              onClick={() => sortBy('name', 'tên (A–Z)')}
              className="rounded-xl bg-white px-2 py-1 text-xs font-semibold text-pink-600"
            >
              Tên A–Z
            </button>
            <button
              type="button"
              onClick={() => sortBy('newest', 'ngày tạo (mới nhất trước)')}
              className="rounded-xl bg-white px-2 py-1 text-xs font-semibold text-pink-600"
            >
              Mới nhất
            </button>
            <button
              type="button"
              onClick={() => sortBy('oldest', 'ngày tạo (cũ nhất trước)')}
              className="rounded-xl bg-white px-2 py-1 text-xs font-semibold text-pink-600"
            >
              Cũ nhất
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {visibleLooks.map((look) => {
              // V47: vị trí trong DANH SÁCH ĐẦY ĐỦ (không phải vị trí
              // trong danh sách lọc) — nút ↑/↓ tắt/mở theo vị trí này.
              const fullIdx = customLooks.findIndex((l) => l.id === look.id);
              return (
              <div
                key={look.id}
                className={`rounded-2xl px-3 py-2 ${
                  activeCustomId === look.id
                    ? 'bg-pink-500 text-white'
                    : 'bg-pink-50 text-text-dark'
                }`}
              >
              {renameId === look.id ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={renameName}
                    maxLength={30}
                    onChange={(e) => setRenameName(e.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-pink-200 bg-white px-2 py-1 text-sm text-text-dark outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => commitRename(look.id)}
                    className="shrink-0 rounded-xl bg-pink-500 px-2 py-1 text-xs font-semibold text-white"
                  >
                    Lưu tên
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenameId(null)}
                    className="shrink-0 rounded-xl bg-white px-2 py-1 text-xs font-semibold text-pink-600"
                  >
                    Huỷ
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => applyCustom(look)}
                    className="block w-full text-left"
                  >
                    <span className="block text-sm font-semibold">
                      {look.name}
                      {' · look của bạn'}
                    </span>
                    <span
                      className={`block text-xs ${
                        activeCustomId === look.id
                          ? 'text-white/85'
                          : 'text-text-dark/60'
                      }`}
                    >
                      Bấm để áp · cường độ {strength}%
                    </span>
                  </button>
                  <div className="mt-1 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRenameId(look.id);
                        setRenameName(look.name);
                        setSaveMsg('');
                      }}
                      className={`rounded-xl px-2 py-1 text-xs font-semibold ${
                        activeCustomId === look.id
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-pink-600'
                      }`}
                    >
                      Đổi tên
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateOne(look)}
                      className={`rounded-xl px-2 py-1 text-xs font-semibold ${
                        activeCustomId === look.id
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-pink-600'
                      }`}
                    >
                      Nhân bản
                    </button>
                    <button
                      type="button"
                      onClick={() => moveOne(look.id, 'up')}
                      disabled={fullIdx <= 0}
                      title="Chuyển lên trên (đổi vị trí trong danh sách đầy đủ)"
                      className={`rounded-xl px-2 py-1 text-xs font-semibold ${
                        activeCustomId === look.id
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-pink-600'
                      } disabled:opacity-40`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveOne(look.id, 'down')}
                      disabled={fullIdx < 0 || fullIdx === customLooks.length - 1}
                      title="Chuyển xuống dưới (đổi vị trí trong danh sách đầy đủ)"
                      className={`rounded-xl px-2 py-1 text-xs font-semibold ${
                        activeCustomId === look.id
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-pink-600'
                      } disabled:opacity-40`}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => exportOne(look)}
                      className={`rounded-xl px-2 py-1 text-xs font-semibold ${
                        activeCustomId === look.id
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-pink-600'
                      }`}
                    >
                      Xuất
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCustom(look.id)}
                      className={`rounded-xl px-2 py-1 text-xs font-semibold ${
                        activeCustomId === look.id
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-pink-600'
                      }`}
                    >
                      Xoá
                    </button>
                  </div>
                </>
              )}
            </div>
              );
            })}
          </div>
        </>
      )}

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={exportAll}
          disabled={customLooks.length === 0}
          className="flex-1 rounded-2xl bg-pink-50 py-2 text-sm font-semibold text-pink-600 disabled:opacity-50"
        >
          Xuất tất cả ({customLooks.length})
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex-1 rounded-2xl bg-pink-50 py-2 text-sm font-semibold text-pink-600"
        >
          Nhập file JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void onFilePicked(file);
          }}
        />
      </div>
      {importMsg ? (
        <p className="mt-2 text-[11px] text-text-dark/60">{importMsg}</p>
      ) : null}
      {pendingImport ? (
        <div className="mt-2 rounded-2xl border border-pink-200 bg-pink-50 px-3 py-2">
          <p className="text-xs font-semibold text-text-dark">
            File có {pendingImport.conflicts.length} look trùng tên đã có:{' '}
            {pendingImport.conflicts.map((n) => `“${n}”`).join(', ')}. Chọn cách xử lý:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => finishImport(pendingImport.text, 'overwrite')}
              className="rounded-xl bg-pink-500 px-2 py-1 text-xs font-semibold text-white"
            >
              Ghi đè look cũ
            </button>
            <button
              type="button"
              onClick={() => finishImport(pendingImport.text, 'rename')}
              className="rounded-xl bg-white px-2 py-1 text-xs font-semibold text-pink-600"
            >
              Đổi tên tự động
            </button>
            <button
              type="button"
              onClick={() => finishImport(pendingImport.text, 'skip')}
              className="rounded-xl bg-white px-2 py-1 text-xs font-semibold text-pink-600"
            >
              Bỏ qua trùng tên
            </button>
            <button
              type="button"
              onClick={() => setPendingImport(null)}
              className="rounded-xl bg-white px-2 py-1 text-xs font-semibold text-pink-600"
            >
              Huỷ nhập
            </button>
          </div>
        </div>
      ) : null}
      <p className="mt-2 text-[11px] text-text-dark/60">
        File JSON xuất ra chỉ dùng trong app Mê Ảnh, không đồng bộ đám mây;
        look nhập vào cũng chỉ lưu trên máy này (bộ nhớ trình duyệt), đổi
        máy hoặc xoá dữ liệu trình duyệt là mất. File hỏng hoặc sai định dạng sẽ bị từ chối, look đã có không bị mất.
      </p>
      <p className="mt-2 text-[11px] text-text-dark/60">
        Tên look trùng nhau không phân biệt hoa/thường, dấu hay khoảng trắng thừa: “Mịn Da”, “Min Da” và “mịn  da” được coi là một tên khi lưu, nhập file, đổi tên hay nhân bản — nhưng tên hiển thị vẫn giữ nguyên đúng như đã gõ. Tìm kiếm cũng không phân biệt hoa/thường và dấu (gõ “min da” tìm được “Mịn Da”). Sắp xếp tên A–Z theo từ điển tiếng Việt truyền thống (a, ă, â, b, c, d, đ, e, ê, g, h, i, k, l, m, n, o, ô, ơ, p, q, r, s, t, u, ư, v, x, y; dấu ngang rồi huyền, hỏi, ngã, sắc, nặng — vd. “An” trước “Ăn” trước “Ân”, “Ma” trước “Mà” trước “Mả” trước “Mã” trước “Má” trước “Mạ”; tên chỉ khác hoa/thường thì chữ thường đứng trước); thứ tự này cố định, giống nhau ở mọi trình duyệt. Khi đang lọc tìm kiếm, nút ↑/↓ đổi vị trí look trong danh sách đầy đủ (kể cả đổi chỗ với look không nằm trong lọc) và chỉ tắt khi look đã ở đầu/cuối danh sách đầy đủ; xoá lọc để thấy đủ thứ tự đã lưu. Thứ tự sắp xếp và bản sao look cũng chỉ lưu trên máy này.
      </p>

      <p className="mt-2 text-[11px] text-text-dark/60">
        Preset = bộ giá trị slider đặt sẵn, không phải AI phân tích da. Chỉ
        tên “Natural Dewy” và “Tông xám” (Skin Toning — Grey) là tên đã xác
        minh từ Meitu — giá trị slider của “Tông xám” do app tự định vì
        Meitu không công bố; các look còn lại — kể cả 3 look Tông ấm /
        Tông lạnh / Mịn lì — là preset do app đặt tên mô tả chung theo tông
        da và ánh sáng.
      </p>
    </div>
  );
}
