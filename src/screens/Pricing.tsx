import { useEffect, useState } from 'react';
import { Check, Crown, Loader2, Sparkles, X } from 'lucide-react';
import { orders as ordersApi, type Order } from '../lib/api';
import { useApp } from '../lib/store';

const DEFAULT_PLANS = [
  { code: 'monthly', name: 'Gói tháng', price: 99000, days: 30 },
  { code: 'yearly', name: 'Gói năm', price: 799000, days: 365 },
];

export default function Pricing({
  onRequireLogin,
  onBack,
}: {
  onRequireLogin: () => void;
  onBack: () => void;
}) {
  const { user, plans, isPremium, profile, settings, refresh } = useApp();
  const [chosen, setChosen] = useState<{ code: string; name: string; price: number; days: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const list = plans.length
    ? plans.filter((p) => p.active !== false).map((p) => ({ code: p.code, name: p.name, price: p.price, days: p.days }))
    : DEFAULT_PLANS;

  useEffect(() => {
    if (!user) return;
    void ordersApi.mine(user.id).then((r) => setMyOrders(r.items)).catch(() => undefined);
  }, [user?.id, done]);

  const createOrder = async () => {
    if (!user) return onRequireLogin();
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      await ordersApi.create({
        user: user.id,
        plan_code: chosen.code,
        amount: chosen.price,
        status: 'pending',
        note: '',
      });
      setDone(true);
      setChosen(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Không tạo được đơn. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const pending = myOrders.find((o) => o.status === 'pending');

  return (
    <div className="safe-top px-4 pb-24 pt-5">
      <button onClick={onBack} className="mb-4 text-xs font-semibold text-text-dark">
        ← Quay lại
      </button>
      <h1 className="fs-display mb-1">Nâng cấp Premium</h1>
      <p className="fs-small mb-5 text-text-dark">
        Mở khoá toàn bộ tính năng, xuất ảnh HD không watermark và lưu ảnh không giới hạn.
      </p>

      {isPremium && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 to-fuchsia-500 px-4 py-3 text-white">
          <Crown size={18} />
          <div>
            <p className="text-sm font-semibold">Bạn đang là thành viên Premium</p>
            <p className="text-[11px] opacity-90">
              {profile?.plan_expires
                ? `Hết hạn: ${new Date(profile.plan_expires).toLocaleDateString('vi-VN')}`
                : 'Không giới hạn thời gian'}
            </p>
          </div>
        </div>
      )}

      <div className="mb-5 grid gap-3">
        {list.map((p) => {
          const isYear = p.code === 'yearly';
          const perMonth = isYear ? Math.round(p.price / 12) : p.price;
          return (
            <div
              key={p.code}
              className={`card-soft relative overflow-hidden p-4 ${isYear ? 'border-pink-300' : ''}`}
            >
              {isYear && (
                <span className="absolute right-3 top-3 rounded-full bg-pink-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  Tiết kiệm 33%
                </span>
              )}
              <div className="mb-1 flex items-center gap-2">
                <Sparkles size={16} className="text-pink-500" />
                <p className="text-sm font-semibold">{p.name}</p>
              </div>
              <p className="fs-stat mb-0.5 text-pink-600">
                {p.price.toLocaleString('vi-VN')}đ
                <span className="fs-small ml-1 font-normal text-text-dark">/ {isYear ? 'năm' : 'tháng'}</span>
              </p>
              <p className="mb-3 text-[11px] text-text-dark">≈ {perMonth.toLocaleString('vi-VN')}đ mỗi tháng · {p.days} ngày</p>
              <button onClick={() => { setChosen(p); setError(null); }} className={`btn w-full ${isYear ? 'btn-primary' : 'btn-ghost'}`}>
                Chọn gói này
              </button>
            </div>
          );
        })}
      </div>

      {pending && (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700">
          Đơn <b>{pending.plan_code === 'yearly' ? 'gói năm' : 'gói tháng'}</b> đang chờ xác nhận thanh toán. Sau khi chuyển khoản, quản trị viên sẽ kích hoạt trong thời gian sớm nhất.
        </div>
      )}
      {done && !pending && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          Đã gửi yêu cầu mua gói. Làm theo hướng dẫn chuyển khoản bên dưới.
        </div>
      )}

      <div className="card-soft mb-5 p-4">
        <p className="mb-2 text-sm font-semibold">Miễn phí vs Premium</p>
        <table className="w-full text-[11px]">
          <thead>
            <tr className="text-text-dark">
              <th className="pb-1 text-left font-medium">Tính năng</th>
              <th className="pb-1 font-medium">Free</th>
              <th className="pb-1 font-medium text-pink-600">Premium</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['Làm mịn da, trắng da', true, true],
              ['Cắt, xoay, chỉnh màu', true, true],
              ['6 filter cơ bản', true, true],
              ['Nắn mặt, trang điểm ảo', false, true],
              ['24+ filter, tách nền AI', false, true],
              ['Xoá vật thể, ghép nâng cao', false, true],
              ['Không watermark', false, true],
              ['Lưu ảnh không giới hạn', false, true],
            ].map(([name, free, prem]) => (
              <tr key={String(name)} className="border-t border-pink-50">
                <td className="py-1.5 text-left">{name as string}</td>
                <td className="py-1.5 text-center">
                  {free ? <Check size={13} className="mx-auto text-emerald-500" /> : <X size={13} className="mx-auto text-pink-300" />}
                </td>
                <td className="py-1.5 text-center">
                  {prem ? <Check size={13} className="mx-auto text-pink-500" /> : <X size={13} className="mx-auto text-pink-300" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {myOrders.length > 0 && (
        <div className="card-soft p-4">
          <p className="mb-2 text-sm font-semibold">Đơn đã tạo</p>
          <div className="space-y-2">
            {myOrders.slice(0, 5).map((o) => (
              <div key={o.id} className="flex items-center justify-between text-[11px]">
                <span>
                  {o.plan_code === 'yearly' ? 'Gói năm' : 'Gói tháng'} · {o.amount.toLocaleString('vi-VN')}đ
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold ${
                    o.status === 'active'
                      ? 'bg-emerald-50 text-emerald-600'
                      : o.status === 'pending'
                        ? 'bg-amber-50 text-amber-600'
                        : 'bg-rose-50 text-rose-500'
                  }`}
                >
                  {o.status === 'active' ? 'Đã kích hoạt' : o.status === 'pending' ? 'Chờ thanh toán' : 'Đã huỷ'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {chosen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35" onClick={() => setChosen(null)}>
          <div
            className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.2rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="fs-heading mb-1">Thanh toán {chosen.name}</h3>
            <p className="fs-small mb-3 text-text-dark">
              Số tiền: <b className="text-pink-600">{chosen.price.toLocaleString('vi-VN')}đ</b> · {chosen.days} ngày sử dụng
            </p>
            <div className="mb-3 rounded-2xl bg-pink-50 p-3 text-[11px] leading-relaxed text-text-main">
              <p className="mb-1 font-semibold text-pink-600">Chuyển khoản</p>
              <p className="whitespace-pre-line">{settings.bank_info}</p>
              <p className="mt-2 text-text-dark">Nội dung: {user?.email || 'email'} + {chosen.code}</p>
            </div>
            {error && (
              <div className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                Không tạo được đơn: {error}
              </div>
            )}
            <button onClick={createOrder} disabled={busy} className="btn btn-primary mb-2 w-full">
              {busy ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />}
              Tôi đã chuyển khoản
            </button>
            <button onClick={() => setChosen(null)} className="btn btn-ghost w-full">
              Để sau
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
