/* Lớp gọi API (cùng domain, không CORS) */

const TOKEN_KEY = 'meoanh_token';
const USER_KEY = 'meoanh_user';

export interface PBUser {
  id: string;
  email: string;
  name?: string;
  created?: string;
}

export interface Profile {
  id: string;
  user: string;
  displayName: string;
  email?: string;
  role: 'user' | 'admin';
  plan: 'free' | 'monthly' | 'yearly';
  plan_expires?: string;
  phone?: string;
  created?: string;
}

export interface Plan {
  id: string;
  code: string;
  name: string;
  price: number;
  days: number;
  active: boolean;
  note?: string;
  sort?: number;
}

export interface Order {
  id: string;
  user: string;
  plan_code: string;
  amount: number;
  status: 'pending' | 'active' | 'rejected';
  note?: string;
  started?: string;
  expires?: string;
  created?: string;
  expand?: { user?: PBUser };
}

export interface EditRecord {
  id: string;
  user: string;
  title: string;
  group_id: string;
  version: number;
  thumb?: string;
  image?: string;
  source?: string;
  state?: unknown;
  created?: string;
  collectionId?: string;
  collectionName?: string;
}

export interface Setting {
  id: string;
  key: string;
  value: string;
}

export const token = {
  get: () => localStorage.getItem(TOKEN_KEY) || '',
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

export function cachedUser(): PBUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as PBUser) : null;
  } catch {
    return null;
  }
}

export function setCachedUser(u: PBUser | null) {
  if (!u) localStorage.removeItem(USER_KEY);
  else localStorage.setItem(USER_KEY, JSON.stringify(u));
}

function headers(json = true): Record<string, string> {
  const h: Record<string, string> = {};
  if (json) h['Content-Type'] = 'application/json';
  const t = token.get();
  if (t) h['Authorization'] = t;
  return h;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init);
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg =
      (data as { message?: string })?.message || `Lỗi kết nối (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export const auth = {
  async login(identity: string, password: string) {
    const data = await request<{ token: string; record: PBUser }>(
      '/collections/users/auth-with-password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identity, password }),
      },
    );
    token.set(data.token);
    setCachedUser(data.record);
    return data.record;
  },

  async register(email: string, password: string, name: string) {
    const rec = await request<PBUser>('/collections/users/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, passwordConfirm: password, name }),
    });
    await auth.login(email, password);
    return rec;
  },

  async logout() {
    token.clear();
  },
};

export const profiles = {
  async mine(userId: string) {
    const data = await request<{ items: Profile[] }>(
      `/collections/profiles/records?perPage=1&filter=${encodeURIComponent(`user="${userId}"`)}`,
      { headers: headers() },
    );
    return data.items[0] || null;
  },
  async create(userId: string, displayName: string, role: 'user' | 'admin', email: string) {
    return request<Profile>('/collections/profiles/records', {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({
        user: userId,
        displayName,
        role,
        email,
        plan: 'free',
      }),
    });
  },
  async update(id: string, patch: Partial<Profile>) {
    return request<Profile>(`/collections/profiles/records/${id}`, {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify(patch),
    });
  },
  async countAll() {
    const data = await request<{ totalItems: number }>(
      '/collections/profiles/records?perPage=1',
      { headers: headers() },
    );
    return data.totalItems;
  },
  async listAll(perPage = 50) {
    return request<{ items: Profile[]; totalItems: number }>(
      `/collections/profiles/records?perPage=${perPage}&sort=-created`,
      { headers: headers() },
    );
  },
};

export const plans = {
  async list() {
    return request<{ items: Plan[] }>(
      '/collections/plans/records?perPage=20&sort=sort',
      { headers: headers() },
    );
  },
  async update(id: string, patch: Partial<Plan>) {
    return request<Plan>(`/collections/plans/records/${id}`, {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify(patch),
    });
  },
  async create(data: Partial<Plan>) {
    return request<Plan>('/collections/plans/records', {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(data),
    });
  },
};

export const orders = {
  async create(data: Partial<Order>) {
    return request<Order>('/collections/orders/records', {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(data),
    });
  },
  async mine(userId: string) {
    return request<{ items: Order[] }>(
      `/collections/orders/records?perPage=20&sort=-created&filter=${encodeURIComponent(`user="${userId}"`)}`,
      { headers: headers() },
    );
  },
  async all(perPage = 60) {
    return request<{ items: Order[]; totalItems: number }>(
      `/collections/orders/records?perPage=${perPage}&sort=-created`,
      { headers: headers() },
    );
  },
  async update(id: string, patch: Partial<Order>) {
    return request<Order>(`/collections/orders/records/${id}`, {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify(patch),
    });
  },
};

export const settings = {
  async all() {
    return request<{ items: Setting[] }>(
      '/collections/settings/records?perPage=100',
      { headers: headers() },
    );
  },
  async upsert(key: string, value: string) {
    const existing = await request<{ items: Setting[] }>(
      `/collections/settings/records?perPage=1&filter=${encodeURIComponent(`key="${key}"`)}`,
      { headers: headers() },
    );
    const rec = existing.items[0];
    if (rec) {
      return request<Setting>(`/collections/settings/records/${rec.id}`, {
        method: 'PATCH',
        headers: headers(),
        body: JSON.stringify({ value }),
      });
    }
    return request<Setting>('/collections/settings/records', {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ key, value }),
    });
  },
};

export const edits = {
  async list(userId: string, perPage = 40) {
    return request<{ items: EditRecord[]; totalItems: number }>(
      `/collections/edits/records?perPage=${perPage}&sort=-created&filter=${encodeURIComponent(`user="${userId}"`)}`,
      { headers: headers() },
    );
  },
  async count(userId: string) {
    return request<{ totalItems: number }>(
      `/collections/edits/records?perPage=1&filter=${encodeURIComponent(`user="${userId}"`)}`,
      { headers: headers() },
    );
  },
  async create(form: FormData) {
    return request<EditRecord>('/collections/edits/records', {
      method: 'POST',
      headers: headers(false),
      body: form,
    });
  },
  async remove(id: string) {
    return request<unknown>(`/collections/edits/records/${id}`, {
      method: 'DELETE',
      headers: headers(),
    });
  },
  async get(id: string) {
    return request<EditRecord>(`/collections/edits/records/${id}`, { headers: headers() });
  },
};

export function fileUrl(rec: EditRecord, field: 'thumb' | 'image' | 'source') {
  const name = rec[field];
  if (!name) return '';
  const cid = rec.collectionId || 'pbc_edits';
  return `/api/files/${cid}/${rec.id}/${name}`;
}

export function previewUrl(rec: EditRecord) {
  if (!rec.thumb) return fileUrl(rec, 'image');
  const cid = rec.collectionId || 'pbc_edits';
  return `/api/files/${cid}/${rec.id}/${rec.thumb}`;
}

/* VÒNG 36 — mục 22: diffusion server (Pollinations Kontext).
 * Ảnh gửi đi đã được client downscale cap 512px + JPEG q~0.82 để tiết
 * kiệm Pollen (số dư chỉ $0.25 ~ 8 ảnh kontext). */
export interface DiffusionResult {
  image: string;
  model: string;
  width: number;
  height: number;
  ms: number;
}

export const DIFFUSION_PROMPTS = {
  ngoc: 'Transform this portrait into a luminous pearl-like beauty portrait: bright translucent pearl skin, soft rosy glow, gentle pearl lighting. Keep the same person, face, pose, framing and background; only change lighting, color grade and skin finish. Photorealistic, high detail.',
  codien:
    'Transform this portrait into a classic vintage film muse portrait: warm classic film tones, soft faded light, gentle haze. Keep the same person, face, pose, framing and background; only change lighting, color grade and skin finish. Photorealistic, high detail.',
  studio:
    'Transform this portrait into a clean studio lighting beauty shot: bright white studio light, clear contrast, clean flawless skin. Keep the same person, face, pose, framing and background; only change lighting, color grade and skin finish. Photorealistic, high detail.',
  hd: 'Enhance this photo: increase sharpness and fine detail, reduce noise. Keep the exact same composition, people, faces and colors. Photorealistic, do not change anything else.',
} as const;

export async function requestDiffusion(
  imageDataUrl: string,
  prompt: string,
  size = '512x512',
): Promise<DiffusionResult> {
  return request<DiffusionResult>('/diffusion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: imageDataUrl, prompt, size }),
  });
}
