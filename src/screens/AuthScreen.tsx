import { useState } from 'react';
import { ArrowLeft, Loader2, LogIn, Mail, UserPlus } from 'lucide-react';
import { useApp } from '../lib/store';

export default function AuthScreen({ onBack }: { onBack: () => void }) {
  const { login, register } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    if (!email.includes('@')) return setError('Email chưa đúng');
    if (password.length < 8) return setError('Mật khẩu cần ít nhất 8 ký tự');
    setBusy(true);
    try {
      if (mode === 'login') await login(email.trim(), password);
      else await register(email.trim(), password, name.trim() || email.split('@')[0]);
      onBack();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Có lỗi xảy ra';
      setError(
        /Failed to authenticate|invalid/i.test(msg)
          ? 'Email hoặc mật khẩu không đúng'
          : /already/i.test(msg)
            ? 'Email này đã được đăng ký'
            : msg,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="safe-top min-h-screen px-4 pb-10">
      <button onClick={onBack} className="mb-6 mt-2 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-soft">
        <ArrowLeft size={18} />
      </button>

      <h1 className="fs-display mb-1">{mode === 'login' ? 'Chào bạn quay lại' : 'Tạo tài khoản'}</h1>
      <p className="fs-small mb-6 text-text-dark">
        {mode === 'login'
          ? 'Đăng nhập để lưu ảnh vào thư viện và mở khoá gói Premium.'
          : 'Đăng ký miễn phí — tài khoản đầu tiên sẽ là quản trị viên.'}
      </p>

      <div className="mb-4 flex rounded-full bg-pink-50 p-1">
        {(['login', 'register'] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex-1 rounded-full py-2 text-sm font-semibold transition ${
              mode === m ? 'bg-white text-pink-600 shadow-soft' : 'text-text-dark'
            }`}
          >
            {m === 'login' ? 'Đăng nhập' : 'Đăng ký'}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {mode === 'register' && (
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-text-dark">Tên hiển thị</span>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Linh" />
          </label>
        )}
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-text-dark">Email</span>
          <input
            className="field"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@email.com"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-text-dark">Mật khẩu</span>
          <input
            className="field"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Ít nhất 8 ký tự"
          />
        </label>
      </div>

      {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>}

      <button onClick={submit} disabled={busy} className="btn btn-primary mt-5 w-full">
        {busy ? <Loader2 size={18} className="animate-spin" /> : mode === 'login' ? <LogIn size={18} /> : <UserPlus size={18} />}
        {busy ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
      </button>

      <p className="mt-4 flex items-center justify-center gap-1 text-center text-[11px] text-text-dark">
        <Mail size={12} /> Dùng email + mật khẩu, không cần xác thực phiền phức.
      </p>
    </div>
  );
}
