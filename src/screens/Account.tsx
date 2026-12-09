import { useEffect, useState } from 'react';
import { Crown, Images, LogOut, Shield, Sparkles, User } from 'lucide-react';
import { orders as ordersApi, type Order } from '../lib/api';
import { useApp } from '../lib/store';

export default function Account({
  onOpenLibrary,
  onOpenPricing,
  onOpenAdmin,
  onRequireLogin,
}: {
  onOpenLibrary: () => void;
  onOpenPricing: () => void;
  onOpenAdmin: () => void;
  onRequireLogin: () => void;
}) {
  const { user, profile, isPremium, isAdmin, logout } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!user) return;
    void ordersApi.mine(user.id).then((r) => setOrders(r.items)).catch(() => undefined);
  }, [user?.id]);

  if (!user) {
    return (
      <div className="safe-top px-4 pb-24 pt-6">
        <h1 className="fs-display mb-2">Tài khoản</h1>
        <p className="fs-small mb-5 text-text-dark">Đăng nhập để lưu ảnh, quản lý gói và lịch sử chỉnh sửa.</p>
        <button onClick={onRequireLogin} className="btn btn-primary w-full">
          Đăng nhập / Đăng ký
        </button>
      </div>
    );
  }

  return (
    <div className="safe-top px-4 pb-24 pt-5">
      <h1 className="fs-display mb-4">Tài khoản</h1>

      <div className="card-soft mb-3 flex items-center gap-3 p-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-pink-300 to-fuchsia-400 text-white">
          <User size={22} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{profile?.displayName || user.email.split('@')[0]}</p>
          <p className="truncate text-[11px] text-text-dark">{user.email}</p>
        </div>
      </div>

      <div className={`mb-3 rounded-2xl p-4 ${isPremium ? 'bg-gradient-to-r from-pink-400 to-fuchsia-500 text-white' : 'card-soft'}`}>
        <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
          <Crown size={16} /> {isPremium ? 'Thành viên Premium' : 'Gói miễn phí'}
        </p>
        <p className={`text-[11px] ${isPremium ? 'text-white/85' : 'text-text-dark'}`}>
          {isPremium
            ? profile?.plan_expires
              ? `Hết hạn ${new Date(profile.plan_expires).toLocaleDateString('vi-VN')}`
              : 'Không giới hạn'
            : 'Nâng cấp để mở khoá nắn mặt, makeup, tách nền và bỏ watermark.'}
        </p>
        {!isPremium && (
          <button onClick={onOpenPricing} className="btn btn-primary mt-3 w-full !min-h-[42px] !text-xs">
            <Sparkles size={15} /> Nâng cấp Premium
          </button>
        )}
      </div>

      <div className="mb-3 space-y-2">
        <button onClick={onOpenLibrary} className="card-soft flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium">
          <span className="flex items-center gap-2">
            <Images size={16} className="text-pink-500" /> Thư viện ảnh của tôi
          </span>
          <span className="text-text-dark">→</span>
        </button>
        {isAdmin && (
          <button onClick={onOpenAdmin} className="card-soft flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium">
            <span className="flex items-center gap-2">
              <Shield size={16} className="text-pink-500" /> Trang quản trị
            </span>
            <span className="text-text-dark">→</span>
          </button>
        )}
      </div>

      {orders.length > 0 && (
        <div className="card-soft mb-3 p-4">
          <p className="mb-2 text-sm font-semibold">Lịch sử giao dịch</p>
          <div className="space-y-2">
            {orders.map((o) => (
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
                  {o.status === 'active' ? 'Đã kích hoạt' : o.status === 'pending' ? 'Chờ xử lý' : 'Đã huỷ'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={() => void logout()}
        className="btn btn-ghost w-full !text-rose-500"
      >
        <LogOut size={16} /> Đăng xuất
      </button>
    </div>
  );
}
