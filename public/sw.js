/* Mê Ảnh — Service Worker (VÒNG 15, viết tay thay vì vite-plugin-pwa).
 *
 * Lựa chọn: SW viết tay — không thêm dependency, kiểm soát được cache cho file
 * model lớn (49 MB) và tách cache model riêng khỏi cache app shell. vite-plugin-pwa
 * (Workbox) cũng làm được nhưng kéo thêm dependency + cấu hình precache cho file
 * >10 MB cần chỉnh tay; viết tay ngắn gọn và dễ kiểm chứng hơn ở quy mô này.
 *
 * Chiến lược cache:
 * - App shell (/, /index.html, manifest, icon): precache lúc install; điều hướng
 *   (navigation) network-first, rớt mạng thì trả bản cache → mở được app offline
 *   sau lần đầu.
 * - /assets/* (JS/CSS build): cache-first (hash tên file nên không sợ cũ).
 * - /models/* + /models/wasm/*: cache-first, cache riêng ME_ANH_MODELS — lần đầu
 *   tải về rồi cất, lần sau đọc từ cache, không cần mạng. File lớn nên chỉ cache
 *   khi response OK (status 200).
 * - Mọi request khác (cross-origin: CDN fallback, Google Fonts): không cache,
 *   để trình duyệt xử lý bình thường (tránh response opaque phình cache).
 */
const SHELL_CACHE = 'me-anh-shell-v15-1';
const ASSET_CACHE = 'me-anh-assets-v15-1';
const MODEL_CACHE = 'me-anh-models-v15-1';

const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const shell = await caches.open(SHELL_CACHE);
        await shell.addAll(PRECACHE);
        // Tên file JS/CSS build có hash nên không ghi cứng được trong PRECACHE:
        // đọc /index.html lúc cài, trích các /assets/* rồi cache trước luôn —
        // nhờ vậy lần mở app đầu tiên (online) đã đủ để lần sau mở offline,
        // không phải đợi tới lần load thứ 2 như cache-first lúc chạy.
        try {
          const html = await (await fetch('/index.html')).text();
          const assets = [...new Set(html.match(/\/assets\/[^"'\)\s]+\.(?:js|css)/g) || [])];
          if (assets.length) {
            const assetCache = await caches.open(ASSET_CACHE);
            await assetCache.addAll(assets);
          }
        } catch {
          /* lần load sau SW sẽ cache asset qua fetch handler */
        }
      } catch {
        /* precache lỗi 1 file cũng không chặn cài SW */
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('me-anh-') && ![SHELL_CACHE, ASSET_CACHE, MODEL_CACHE].includes(k))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') void self.skipWaiting();
});

function isModelRequest(url) {
  return url.pathname.startsWith('/models/');
}

function isAssetRequest(url) {
  return url.pathname.startsWith('/assets/');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Chỉ xử lý request cùng origin (app shell / assets / model local).
  if (url.origin !== self.location.origin) return;

  // Model local: cache-first, cache riêng.
  if (isModelRequest(url)) {
    event.respondWith(
      caches.open(MODEL_CACHE).then((cache) =>
        cache.match(request).then(
          (hit) =>
            hit ||
            fetch(request).then((res) => {
              if (res.ok) void cache.put(request, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // JS/CSS build (tên file có hash): cache-first.
  if (isAssetRequest(url)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(request).then(
          (hit) =>
            hit ||
            fetch(request).then((res) => {
              if (res.ok) void cache.put(request, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // Điều hướng / HTML: network-first, rớt mạng trả cache (mở app offline).
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() =>
          caches.match('/index.html').then((hit) => hit || Response.error()),
        ),
    );
    return;
  }

  // Asset cùng origin còn lại (vd icon): stale-while-revalidate.
  event.respondWith(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.match(request).then((hit) => {
        const net = fetch(request)
          .then((res) => {
            if (res.ok) void cache.put(request, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || net;
      }),
    ),
  );
});
