import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  auth,
  cachedUser,
  plans as plansApi,
  profiles as profilesApi,
  settings as settingsApi,
  token,
  type PBUser,
  type Plan,
  type Profile,
} from './api';

export interface FeatureFlags {
  makeup: boolean;
  reshape: boolean;
  background: boolean;
  collage: boolean;
  filters: boolean;
  objectRemove: boolean;
}

interface AppState {
  user: PBUser | null;
  profile: Profile | null;
  plans: Plan[];
  settings: Record<string, string>;
  flag: (key: keyof FeatureFlags) => boolean;
  isPremium: boolean;
  isAdmin: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  /* V36 mục 25 (D4): làm tươi profile từ server rồi trả quyền premium
   * MỚI NHẤT — gọi ngay trước hành động premium (mở tool premium,
   * xuất/lưu ảnh) để user hết hạn giữa phiên thì mất quyền ngay trong
   * phiên đó, không chờ mở app lại. Không polling nền. */
  revalidatePremium: () => Promise<boolean>;
  saveSetting: (key: string, value: string) => Promise<void>;
  freeSaveLimit: number;
}

/* V36 mục 25 (D4): monthly/yearly mà plan_expires TRỐNG thì KHÔNG premium.
 * Trước đây nhánh này trả true ("plan không hạn = premium vĩnh viễn") —
 * user tự PATCH plan=monthly không kèm plan_expires là có premium.
 * Admin.tsx approve()/setUserPlan() luôn set plan_expires khi cấp gói nên
 * không có profile hợp lệ nào bị ảnh hưởng. */
function computePremium(profile: Profile | null): boolean {
  if (!profile) return false;
  if (profile.role === 'admin') return true;
  if (profile.plan === 'free') return false;
  if (!profile.plan_expires) return false;
  return new Date(profile.plan_expires).getTime() > Date.now();
}

const Ctx = createContext<AppState | null>(null);

const DEFAULT_SETTINGS: Record<string, string> = {
  feature_makeup: '1',
  feature_reshape: '1',
  feature_background: '1',
  feature_collage: '1',
  feature_filters: '1',
  feature_object_remove: '1',
  free_save_limit: '5',
  bank_info:
    'Chuyển khoản: VIETCOMBANK — 0123456789 — NGUYEN VAN A. Nội dung: email đăng nhập + tên gói.',
  contact: 'Zalo: 0900 000 000',
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PBUser | null>(cachedUser());
  const [profile, setProfile] = useState<Profile | null>(null);
  const [planList, setPlanList] = useState<Plan[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (u: PBUser) => {
    let p = await profilesApi.mine(u.id);
    if (!p) {
      // Tài khoản mới luôn là 'user'; quyền admin CHỈ được cấp trong PocketBase Admin UI
      // (người quản trị tự tạo/cấp admin đầu tiên sau khi backend sống), không bao giờ tự cấp phía client.
      p = await profilesApi.create(u.id, u.name || u.email.split('@')[0], 'user', u.email);
    }
    setProfile(p);
  }, []);

  const refresh = useCallback(async () => {
    if (!token.get()) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const res = await fetch('/api/collections/users/auth-refresh', {
        method: 'POST',
        headers: { Authorization: token.get() },
      });
      if (!res.ok) throw new Error('expired');
      const data = (await res.json()) as { record: PBUser };
      setUser(data.record);
      await loadProfile(data.record);
    } catch {
      token.clear();
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [loadProfile]);

  const loadSettings = useCallback(async () => {
    try {
      const res = await settingsApi.all();
      const map: Record<string, string> = { ...DEFAULT_SETTINGS };
      for (const s of res.items) map[s.key] = s.value;
      setSettings(map);
    } catch {
      /* giữ mặc định */
    }
  }, []);

  const loadPlans = useCallback(async () => {
    try {
      const res = await plansApi.list();
      setPlanList(res.items);
    } catch {
      setPlanList([]);
    }
  }, []);

  useEffect(() => {
    void refresh();
    void loadSettings();
    void loadPlans();
  }, [refresh, loadSettings, loadPlans]);

  const login = useCallback(
    async (email: string, password: string) => {
      const u = await auth.login(email, password);
      setUser(u);
      await loadProfile(u);
    },
    [loadProfile],
  );

  const register = useCallback(
    async (email: string, password: string, name: string) => {
      const u = await auth.register(email, password, name);
      setUser(u);
      await loadProfile(u);
    },
    [loadProfile],
  );

  const logout = useCallback(async () => {
    await auth.logout();
    setUser(null);
    setProfile(null);
  }, []);

  const saveSetting = useCallback(async (key: string, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    try {
      await settingsApi.upsert(key, value);
    } catch {
      /* offline: giữ local */
    }
  }, []);

  const isPremium = useMemo(() => computePremium(profile), [profile]);

  /* V36 mục 25 (D4): đọc lại profile từ server (profilesApi.mine) rồi
   * tính lại quyền premium từ bản mới nhất. Lỗi mạng → giữ profile cũ
   * (trả quyền theo bản cũ, không tự cấp premium). Không tạo profile
   * mới ở đây (loadProfile mới tạo khi đăng nhập/lần đầu). */
  const revalidatePremium = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    try {
      const p = await profilesApi.mine(user.id);
      if (p) {
        setProfile(p);
        return computePremium(p);
      }
    } catch {
      /* giữ profile cũ */
    }
    return computePremium(profile);
  }, [user, profile]);

  const flag = useCallback(
    (key: keyof FeatureFlags) => settings[`feature_${key}`] !== '0',
    [settings],
  );

  const value: AppState = {
    user,
    profile,
    plans: planList,
    settings,
    flag,
    isPremium,
    isAdmin: profile?.role === 'admin',
    loading,
    login,
    register,
    logout,
    refresh,
    revalidatePremium,
    saveSetting,
    freeSaveLimit: Number(settings.free_save_limit || 5),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp phải nằm trong AppProvider');
  return ctx;
}
