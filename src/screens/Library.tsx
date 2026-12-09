import { useEffect, useMemo, useState } from 'react';
import { Download, ImageOff, Layers, Loader2, Trash2 } from 'lucide-react';
import { edits as editsApi, previewUrl, fileUrl, type EditRecord } from '../lib/api';
import { useApp } from '../lib/store';

export default function Library({
  onOpenRecord,
  onRequireLogin,
  onUpgrade,
}: {
  onOpenRecord: (rec: EditRecord) => void;
  onRequireLogin: () => void;
  onUpgrade: () => void;
}) {
  const { user, isPremium, freeSaveLimit } = useApp();
  const [records, setRecords] = useState<EditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await editsApi.list(user.id, 60);
      setRecords(res.items);
    } catch {
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  /** nhóm theo group_id, giữ bản mới nhất */
  const groups = useMemo(() => {
    const map = new Map<string, EditRecord[]>();
    for (const r of records) {
      const key = r.group_id || r.id;
      const arr = map.get(key) || [];
      arr.push(r);
      map.set(key, arr);
    }
    return [...map.entries()].map(([id, items]) => ({
      id,
      latest: items[0],
      count: items.length,
    }));
  }, [records]);

  const remove = async (rec: EditRecord) => {
    setDeleting(rec.id);
    try {
      await editsApi.remove(rec.id);
      await load();
    } finally {
      setDeleting(null);
    }
  };

  if (!user) {
    return (
      <div className="safe-top px-4 pb-24 pt-6">
        <h1 className="fs-display mb-2">Thư viện ảnh</h1>
        <p className="fs-small mb-5 text-text-dark">Đăng nhập để lưu ảnh đã chỉnh, xem lại và tải về bất cứ lúc nào.</p>
        <button onClick={onRequireLogin} className="btn btn-primary w-full">
          Đăng nhập / Đăng ký
        </button>
      </div>
    );
  }

  return (
    <div className="safe-top px-4 pb-24 pt-5">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h1 className="fs-display">Thư viện</h1>
          <p className="fs-small text-text-dark">
            {groups.length} ảnh đã lưu{!isPremium && ` · giới hạn ${freeSaveLimit} ảnh`}
          </p>
        </div>
        {!isPremium && (
          <button onClick={onUpgrade} className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600">
            Nâng cấp
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-10 text-pink-500">
          <Loader2 className="animate-spin" />
        </div>
      ) : groups.length === 0 ? (
        <div className="card-soft flex flex-col items-center gap-2 px-6 py-12 text-center">
          <ImageOff size={28} className="text-pink-300" />
          <p className="text-sm font-semibold">Chưa có ảnh nào</p>
          <p className="text-[11px] text-text-dark">Chỉnh một ảnh rồi bấm "Lưu vào thư viện" để thấy ở đây.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {groups.map((g) => (
            <div key={g.id} className="card-soft overflow-hidden">
              <button onClick={() => onOpenRecord(g.latest)} className="relative block aspect-[3/4] w-full bg-pink-50">
                {g.latest ? (
                  <img src={previewUrl(g.latest)} alt={g.latest.title} className="h-full w-full object-cover" loading="lazy" />
                ) : null}
                {g.count > 1 && (
                  <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold text-white">
                    <Layers size={10} /> {g.count} bản
                  </span>
                )}
              </button>
              <div className="flex items-center justify-between gap-1 px-2 py-2">
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold">{g.latest?.title}</p>
                  <p className="text-[10px] text-text-dark">
                    {g.latest?.created ? new Date(g.latest.created).toLocaleDateString('vi-VN') : ''}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <a
                    href={fileUrl(g.latest, 'image')}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-pink-50 text-pink-600"
                    aria-label="Tải ảnh"
                  >
                    <Download size={13} />
                  </a>
                  <button
                    onClick={() => g.latest && remove(g.latest)}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-pink-50 text-pink-600"
                    aria-label="Xoá"
                  >
                    {deleting === g.latest?.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
