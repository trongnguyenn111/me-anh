import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

/* VÒNG 15 — PWA: đăng ký service worker (chỉ bản production; dev không cần).
 * SW viết tay ở public/sw.js: cache app shell + model local, mở được offline
 * sau lần đầu. Đăng ký lỗi (vd chạy http không phải localhost) thì bỏ qua. */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
