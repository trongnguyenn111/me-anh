import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronLeft,
  CreditCard,
  Loader2,
  Settings,
  Shield,
  ToggleLeft,
  Users,
  X,
} from 'lucide-react';
import {
  orders as ordersApi,
  plans as plansApi,
  profiles as profilesApi,
  type Order,
  type Plan,
  type Profile,
} from '../lib/api';
import { useApp } from '../lib/store';

type Tab = 'stats' | 'orders' | 'users' | 'plans' | 'features' | 'settings';

const FEATURE_KEYS: { key: string; label: string; desc: string }[] = [
  { key: 'feature_makeup', label: 'Trang điểm ảo', desc: 'Son, má, kẻ mắt, mi, phấn mắt' },
  { key: 'feature_reshape', label: 'Nắn mặt', desc: 'Mặt, mắt, mũi, môi, cằm, chân' },
  { key: 'feature_background', label: 'Tách nền & xoá phông', desc: 'Dùng AI trên máy người dùng' },
  { key: 'feature_collage', label: 'Ghép ảnh', desc: 'Collage nhiều khung' },
  { key: 'feature_filters', label: 'Bộ filter nâng cao', desc: '24+ filter phong cách' },
  { key: 'feature_object_remove', label: 'Xoá vật thể', desc: 'Tô và lấp nền' },
];

export default function Admin({ onBack }: { onBack: () => void }) {
  const { isAdmin, settings, saveSetting, refresh } = useApp();
  const [tab, setTab] = useState<Tab>('stats');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  // V74 feat (1+2): lỗi tải từng danh sách + phản hồi cấp premium.
  const [loadErrors, setLoadErrors] = useState<{ profiles?: string; orders?: string; plans?: string }>({});
  const [grantingId, setGrantingId] = useState<string | null>(null);
  const [grantMsg, setGrantMsg] = useState<{ id: string; text: string } | null>(null);
  const [grantError, setGrantError] = useState<string | null>(null);

  const errText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Không tải được dữ liệu.');

  // V74 feat (2): 3 danh sách tải ĐỘC LẬP — lỗi cái nào chỉ trắng cái đó,
  // hiện thông báo ở đúng tab đó. Khi tải thành công hành vi không đổi.
  const load = async () => {
    setBusy(true);
    setLoadErrors({});
    const [pRes, oRes, plRes] = await Promise.allSettled([
      profilesApi.listAll(100),
      ordersApi.all(100),
      plansApi.list(),
    ]);
    if (pRes.status === 'fulfilled') {
      setProfiles(pRes.value.items);
      setUsersTotal(pRes.value.totalItems);
    } else {
      setProfiles([]);
      setUsersTotal(0);
      setLoadErrors((e) => ({ ...e, profiles: errText(pRes.reason) }));
    }
    if (oRes.status === 'fulfilled') {
      setOrders(oRes.value.items);
    } else {
      setOrders([]);
      setLoadErrors((e) => ({ ...e, orders: errText(oRes.reason) }));
    }
    if (plRes.status === 'fulfilled') {
      setPlans(plRes.value.items);
    } else {
      setPlans([]);
      setLoadErrors((e) => ({ ...e, plans: errText(plRes.reason) }));
    }
    setBusy(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const revenue = useMemo(
    () => orders.filter((o) => o.status === 'active').reduce((s, o) => s + (o.amount || 0), 0),
    [orders],
  );
  const pending = orders.filter((o) => o.status === 'pending');
  const premiumCount = profiles.filter((p) => p.plan !== 'free').length;
  // Cùng logic computePremium trong store.tsx: monthly/yearly chỉ premium
  // khi plan_expires còn hạn (trống = không premium).
  const isProfilePremium = (p: Profile) =>
    p.plan !== 'free' && !!p.plan_expires && new Date(p.plan_expires).getTime() > Date.now();

  // V76 feat2 (NV1): approve phải BÁO LỖI — trước đây không có catch nên
  // ordersApi/profilesApi lỗi thì im lặng (promise rejection không ai bắt),
  // đơn vẫn "Chờ duyệt" mà admin không biết vì sao. Bắt riêng từng bước
  // (cập nhật đơn → cấp gói) theo đúng mẫu setGrantError của setUserPlan.
  const approve = async (order: Order) => {
    if (!isAdmin) return;
    setBusy(true);
    setGrantError(null);
    try {
      const plan = plans.find((p) => p.code === order.plan_code);
      const days = plan?.days || (order.plan_code === 'yearly' ? 365 : 30);
      const start = new Date();
      const end = new Date(start.getTime() + days * 86400000);
      try {
        await ordersApi.update(order.id, {
          status: 'active',
          started: start.toISOString(),
          expires: end.toISOString(),
        });
      } catch (err) {
        setGrantError(`Không cập nhật được đơn hàng: ${errText(err)}`);
        return;
      }
      const prof = profiles.find((p) => p.user === order.user);
      if (prof) {
        try {
          await profilesApi.update(prof.id, {
            plan: order.plan_code === 'yearly' ? 'yearly' : 'monthly',
            plan_expires: end.toISOString(),
          });
        } catch (err) {
          setGrantError(`Không cấp được gói cho tài khoản: ${errText(err)}`);
          return;
        }
      }
      await load();
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const reject = async (order: Order) => {
    setBusy(true);
    try {
      await ordersApi.update(order.id, { status: 'rejected' });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const setUserPlan = async (prof: Profile, plan: 'free' | 'monthly' | 'yearly') => {
    setBusy(true);
    setGrantError(null);
    try {
      const expires =
        plan === 'free'
          ? undefined
          : new Date(Date.now() + (plan === 'yearly' ? 365 : 30) * 86400000).toISOString();
      await profilesApi.update(prof.id, { plan, plan_expires: expires });
      await load();
    } catch (err) {
      setGrantError(err instanceof Error && err.message ? err.message : 'Không đổi được gói. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  // V74 feat (1): cấp premium trực tiếp, không cần chờ đơn hàng.
  // Chọn tài khoản → chọn gói tháng (30 ngày) / năm (365 ngày) → cập nhật
  // profile qua profilesApi.update (plan + plan_expires tính từ hôm nay).
  // Chỉ admin thấy nút (toàn trang đã chặn !isAdmin ở trên).
  const grantPremium = async (prof: Profile, plan: 'monthly' | 'yearly') => {
    if (!isAdmin) return;
    const days = plan === 'yearly' ? 365 : 30;
    const end = new Date(Date.now() + days * 86400000);
    setGrantingId(prof.id);
    setGrantMsg(null);
    setGrantError(null);
    try {
      await profilesApi.update(prof.id, { plan, plan_expires: end.toISOString() });
      await load();
      setGrantMsg({
        id: prof.id,
        text: `Đã cấp ${plan === 'yearly' ? 'Gói năm' : 'Gói tháng'} — hết hạn ${end.toLocaleDateString('vi-VN')}.`,
      });
    } catch (err) {
      setGrantError(err instanceof Error && err.message ? err.message : 'Không cấp được premium. Vui lòng thử lại.');
    } finally {
      setGrantingId(null);
    }
  };

  // Cổng isAdmin ở client-side chỉ là cổng hiển thị; chặn quyền thật phải nằm ở PocketBase API rules phía server.
  if (!isAdmin) {
    return (
      <div className="safe-top px-4 pb-24 pt-6">
        <button onClick={onBack} className="mb-4 text-xs font-semibold text-text-dark">
          ← Quay lại
        </button>
        <div className="card-soft p-6 text-center">
          <Shield size={26} className="mx-auto mb-2 text-pink-400" />
          <p className="text-sm font-semibold">Bạn không có quyền truy cập</p>
          <p className="mt-1 text-[11px] text-text-dark">
            Trang quản trị chỉ dành cho tài khoản quản trị viên (quyền admin chỉ được cấp trong PocketBase Admin UI, không tự có khi đăng ký).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="safe-top px-4 pb-24 pt-4">
      <button onClick={onBack} className="mb-3 flex items-center gap-1 text-xs font-semibold text-text-dark">
        <ChevronLeft size={14} /> Quay lại
      </button>
      <h1 className="fs-display mb-3">Quản trị</h1>

      <div className="mb-4 flex gap-1.5 overflow-x-auto no-scrollbar">
        {[
          ['stats', 'Tổng quan'],
          ['orders', `Đơn hàng${pending.length ? ` (${pending.length})` : ''}`],
          ['users', 'Người dùng'],
          ['plans', 'Gói'],
          ['features', 'Tính năng'],
          ['settings', 'Cài đặt'],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as Tab)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              tab === k ? 'bg-pink-500 text-white' : 'bg-white text-text-dark shadow-soft'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {busy && (
        <div className="mb-3 flex items-center gap-2 text-[11px] text-pink-500">
          <Loader2 size={13} className="animate-spin" /> Đang xử lý...
        </div>
      )}

      {tab === 'stats' && (
        <div className="grid grid-cols-2 gap-3">
          {(loadErrors.profiles || loadErrors.orders || loadErrors.plans) && (
            <div className="card-soft col-span-2 border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-700">
              {loadErrors.profiles && <p>Không tải được người dùng: {loadErrors.profiles}</p>}
              {loadErrors.orders && <p>Không tải được đơn hàng: {loadErrors.orders}</p>}
              {loadErrors.plans && <p>Không tải được gói: {loadErrors.plans}</p>}
            </div>
          )}
          <StatCard icon={<Users size={16} />} label="Người dùng" value={String(usersTotal)} />
          <StatCard icon={<Shield size={16} />} label="Khách Premium" value={String(premiumCount)} />
          <StatCard icon={<CreditCard size={16} />} label="Doanh thu" value={`${revenue.toLocaleString('vi-VN')}đ`} />
          <StatCard icon={<BarChart3 size={16} />} label="Đơn chờ duyệt" value={String(pending.length)} />
          <div className="card-soft col-span-2 p-4">
            <p className="mb-2 text-sm font-semibold">Gói đang bán</p>
            {(plans.length ? plans : []).map((p) => (
              <div key={p.id} className="flex items-center justify-between py-1 text-[11px]">
                <span>{p.name}</span>
                <span className="font-semibold text-pink-600">{p.price.toLocaleString('vi-VN')}đ / {p.days} ngày</span>
              </div>
            ))}
            {!plans.length && <p className="text-[11px] text-text-dark">Chưa có gói nào. Sang tab "Gói" để tạo.</p>}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-2">
          {loadErrors.orders && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] text-rose-700">
              Không tải được đơn hàng: {loadErrors.orders}
            </div>
          )}
          {grantError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] text-rose-700">
              {grantError}
            </div>
          )}
          {orders.length === 0 && <p className="text-xs text-text-dark">Chưa có đơn nào.</p>}
          {orders.map((o) => {
            const prof = profiles.find((p) => p.user === o.user);
            return (
              <div key={o.id} className="card-soft p-3">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      {prof?.displayName || prof?.email || o.user.slice(0, 8)}
                    </p>
                    <p className="text-[10px] text-text-dark">
                      {o.plan_code === 'yearly' ? 'Gói năm' : 'Gói tháng'} · {o.amount.toLocaleString('vi-VN')}đ ·{' '}
                      {o.created ? new Date(o.created).toLocaleString('vi-VN') : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      o.status === 'active'
                        ? 'bg-emerald-50 text-emerald-600'
                        : o.status === 'pending'
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-rose-50 text-rose-500'
                    }`}
                  >
                    {o.status === 'active' ? 'Đã kích hoạt' : o.status === 'pending' ? 'Chờ duyệt' : 'Đã huỷ'}
                  </span>
                </div>
                {o.status === 'pending' && (
                  <div className="mt-2 flex gap-2">
                    <button onClick={() => void approve(o)} className="btn btn-primary flex-1 !min-h-[38px] !text-[11px]">
                      <Check size={14} /> Duyệt & kích hoạt
                    </button>
                    <button onClick={() => void reject(o)} className="btn btn-ghost flex-1 !min-h-[38px] !text-[11px]">
                      <X size={14} /> Huỷ
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-2">
          {loadErrors.profiles && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] text-rose-700">
              Không tải được người dùng: {loadErrors.profiles}
            </div>
          )}
          {grantError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] text-rose-700">
              {grantError}
            </div>
          )}
          {profiles.map((p) => {
            const premium = isProfilePremium(p);
            return (
              <div key={p.id} className="card-soft space-y-2 p-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">
                    {p.displayName} {p.role === 'admin' && <span className="text-pink-500">· admin</span>}
                  </p>
                  <p className="truncate text-[10px] text-text-dark">
                    {p.email || p.user.slice(0, 10)} · {p.plan === 'free' ? 'Free' : p.plan === 'yearly' ? 'Gói năm' : 'Gói tháng'}
                  </p>
                  {premium && p.plan_expires && (
                    <p className="mt-0.5 text-[10px] font-semibold text-emerald-600">
                      Đã cấp Premium · Hết hạn: {new Date(p.plan_expires).toLocaleDateString('vi-VN')}
                    </p>
                  )}
                  {p.plan !== 'free' && !premium && (
                    <p className="mt-0.5 text-[10px] font-semibold text-amber-600">
                      Gói đã hết hạn{ p.plan_expires ? ` (${new Date(p.plan_expires).toLocaleDateString('vi-VN')})` : ''} — chưa phải Premium
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => void grantPremium(p, 'monthly')}
                    disabled={grantingId === p.id}
                    className="btn btn-primary flex-1 !min-h-[38px] !text-[11px]"
                  >
                    {grantingId === p.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Cấp tháng
                  </button>
                  <button
                    onClick={() => void grantPremium(p, 'yearly')}
                    disabled={grantingId === p.id}
                    className="btn btn-primary flex-1 !min-h-[38px] !text-[11px]"
                  >
                    {grantingId === p.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Cấp năm
                  </button>
                  {p.plan !== 'free' && (
                    <button
                      onClick={() => void setUserPlan(p, 'free')}
                      disabled={grantingId === p.id}
                      className="btn btn-ghost !min-h-[38px] !px-3 !text-[11px]"
                    >
                      Huỷ
                    </button>
                  )}
                </div>
                {grantMsg?.id === p.id && (
                  <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-700">{grantMsg.text}</p>
                )}
              </div>
            );
          })}
          {!profiles.length && !loadErrors.profiles && <p className="text-xs text-text-dark">Chưa có người dùng.</p>}
        </div>
      )}

      {tab === 'plans' && (
        <>
          {loadErrors.plans && (
            <div className="mb-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] text-rose-700">
              Không tải được gói: {loadErrors.plans}
            </div>
          )}
          <PlansTab plans={plans} reload={load} />
        </>
      )}

      {tab === 'features' && (
        <div className="space-y-2">
          {FEATURE_KEYS.map((f) => {
            const on = settings[f.key] !== '0';
            return (
              <label key={f.key} className="card-soft flex items-center justify-between gap-3 p-3">
                <div>
                  <p className="text-xs font-semibold">{f.label}</p>
                  <p className="text-[10px] text-text-dark">{f.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(e) => void saveSetting(f.key, e.target.checked ? '1' : '0')}
                  className="h-5 w-9 shrink-0 appearance-none rounded-full bg-pink-200 transition checked:bg-pink-500"
                />
              </label>
            );
          })}
          <p className="flex items-center gap-1 px-1 text-[10px] text-text-dark">
            <ToggleLeft size={12} /> Tắt tính năng sẽ ẩn khoá với toàn bộ người dùng.
          </p>
        </div>
      )}

      {tab === 'settings' && (
        <div className="space-y-3">
          <div className="card-soft p-4">
            <p className="mb-1 flex items-center gap-2 text-xs font-semibold">
              <CreditCard size={14} /> Thông tin chuyển khoản
            </p>
            <textarea
              className="field !min-h-[110px] text-xs"
              value={settings.bank_info}
              onChange={(e) => void saveSetting('bank_info', e.target.value)}
            />
          </div>
          <div className="card-soft p-4">
            <p className="mb-1 flex items-center gap-2 text-xs font-semibold">
              <Settings size={14} /> Giới hạn lưu ảnh gói Free
            </p>
            <input
              className="field"
              type="number"
              min={1}
              value={settings.free_save_limit}
              onChange={(e) => void saveSetting('free_save_limit', e.target.value)}
            />
          </div>
          <div className="card-soft p-4">
            <p className="mb-1 text-xs font-semibold">Liên hệ hỗ trợ (hiện trong app)</p>
            <input
              className="field"
              value={settings.contact}
              onChange={(e) => void saveSetting('contact', e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="card-soft p-3">
      <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-pink-50 text-pink-500">{icon}</span>
      <p className="fs-stat text-pink-600">{value}</p>
      <p className="text-[10px] text-text-dark">{label}</p>
    </div>
  );
}

function PlansTab({ plans, reload }: { plans: Plan[]; reload: () => Promise<void> }) {
  const [local, setLocal] = useState<Plan[]>(plans);
  const [busy, setBusy] = useState(false);

  useEffect(() => setLocal(plans), [plans]);

  const save = async (p: Plan) => {
    setBusy(true);
    try {
      await plansApi.update(p.id, { name: p.name, price: Number(p.price), days: Number(p.days), active: p.active });
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const createDefaults = async () => {
    setBusy(true);
    try {
      await plansApi.create({ code: 'monthly', name: 'Gói tháng', price: 99000, days: 30, active: true, sort: 1 } as Partial<Plan>);
      await plansApi.create({ code: 'yearly', name: 'Gói năm', price: 799000, days: 365, active: true, sort: 2 } as Partial<Plan>);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {!local.length && (
        <button onClick={() => void createDefaults()} className="btn btn-primary w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Tạo 2 gói mặc định
        </button>
      )}
      {local.map((p) => (
        <div key={p.id} className="card-soft space-y-2 p-4">
          <input
            className="field !min-h-[42px] text-xs font-semibold"
            value={p.name}
            onChange={(e) => setLocal((l) => l.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)))}
          />
          <div className="flex gap-2">
            <label className="flex-1">
              <span className="text-[10px] text-text-dark">Giá (đ)</span>
              <input
                className="field !min-h-[42px] text-xs"
                type="number"
                value={p.price}
                onChange={(e) => setLocal((l) => l.map((x) => (x.id === p.id ? { ...x, price: Number(e.target.value) } : x)))}
              />
            </label>
            <label className="w-24">
              <span className="text-[10px] text-text-dark">Số ngày</span>
              <input
                className="field !min-h-[42px] text-xs"
                type="number"
                value={p.days}
                onChange={(e) => setLocal((l) => l.map((x) => (x.id === p.id ? { ...x, days: Number(e.target.value) } : x)))}
              />
            </label>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-[11px]">
              <input
                type="checkbox"
                checked={p.active !== false}
                onChange={(e) => setLocal((l) => l.map((x) => (x.id === p.id ? { ...x, active: e.target.checked } : x)))}
              />
              Đang bán
            </label>
            <button onClick={() => void save(p)} className="btn btn-soft !min-h-[36px] !px-3 !text-[11px]">
              Lưu
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
