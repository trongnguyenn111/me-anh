<div align="center">

# 📸 Mê Ảnh

### Studio chỉnh ảnh & làm đẹp bằng AI — chạy ngay trên trình duyệt, không cần cài app

**Chụp đẹp — Sửa xinh — Đăng luôn, khỏi qua app khác.**

[![Live Demo](https://img.shields.io/badge/demo-me--anh.vercel.app-cb6f84?style=for-the-badge&logo=vercel)](https://me-anh.vercel.app)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)](https://react.dev)
[![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite)](https://vite.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org)
[![PWA](https://img.shields.io/badge/PWA-iOS%20%26%20Android-5A0FC8?style=flat-square)](https://me-anh.vercel.app)

[🌐 Dùng thử ngay](https://me-anh.vercel.app) · [📖 Hướng dẫn sử dụng](#-hướng-dẫn-sử-dụng) · [🛠️ Dành cho dev](#️-dành-cho-dev)

</div>

---

## ✨ Mê Ảnh là gì?

Mê Ảnh là app chỉnh ảnh làm đẹp kiểu Meitu, chạy hoàn toàn trên trình duyệt điện thoại và máy tính. Mở link là dùng, không cần tải app, không cần máy mạnh.

Điểm khác biệt lớn nhất: **ảnh của bạn được xử lý ngay trên máy của bạn** (Canvas + AI chạy local) — không upload ảnh gốc lên server. Server chỉ lưu tài khoản, thư viện ảnh và gói premium.

| | |
|---|---|
| 📱 **Mobile-first** | Giao diện cho điện thoại, cài được lên màn hình chính iPhone như app thật (PWA) |
| 🤖 **AI chạy local** | Nhận diện khuôn mặt, nắn mặt, trang điểm, tách nền bằng model MediaPipe tải về máy |
| 🎞️ **Photobooth** | Chụp 4 tấm kiểu photobooth, ghép khung xinh, gắn caption, xuất PNG đăng story |
| 💎 **Premium** | 99.000đ / 30 ngày · 799.000đ / 365 ngày — chuyển khoản, admin duyệt |

<p align="center">
  <img src="docs/screenshots/home.png" alt="Trang chủ Mê Ảnh" width="280" />
  <img src="docs/screenshots/photobooth.png" alt="Photobooth" width="280" />
</p>
<p align="center"><em>Trang chủ và Photobooth — ảnh chụp thật từ app đang chạy.</em></p>

---

## 🎨 Tính năng chính

### Làm đẹp & chỉnh sửa

| Tính năng | Có gì |
|---|---|
| 💄 **Làm đẹp tự động** | 9 look làm đẹp sẵn, đo trên pixel thật; chỉnh da, trắng răng, làm đều màu da |
| 👤 **Nắn mặt** | Mắt to, mũi thon, cằm V-line, mặt nhỏ, kéo chân dài — kéo trực tiếp trên ảnh |
| 💋 **Trang điểm** | Son, má hồng, kẻ mắt, lông mi, phấn mắt, highlight — bảng màu chỉnh được |
| 🎭 **Filter** | 54 filter đã kiểm chứng, từ film retro tới trong veo kiểu Hàn |
| ✂️ **Tách nền** | Tách người khỏi nền, thay nền, xoá phông, khoá nền khi nắn mặt |
| 🧹 **Xoá vật thể** | Khoanh vùng cần xoá, AI lấp nền từ vùng xung quanh (inpaint) |
| 🔤 **Thay chữ** | Sửa chữ trong ảnh, giữ nguyên font/màu/vị trí |
| 🖼️ **Thiết kế** | 18 mẫu poster/thiệp: quote, chân dung, promo, cafe, du lịch, Tết… |
| 🌄 **Hình nền** | 30 cỡ hình nền chuẩn, gồm cỡ màn hình iPhone |
| 🧩 **Ghép ảnh** | Ghép nhiều ảnh, khung liên lạc, khảm (mosaic) |
| 🎬 **Video Editor** | Cắt video, hiệu ứng chuyển cảnh, chữ động |

### 🤖 Chỉnh AI (cần mạng)

- **Chân dung AI** — biến ảnh thường thành ảnh studio: đổi ánh sáng, nền, phong cách, giữ nguyên người và dáng.
- **Bộ mở rộng AI** — mở rộng ảnh ra ngoài khung gốc.
- **Ảnh nhóm bởi AI** — ghép nhiều người vào một khung hình chung.

### 📷 Photobooth — mới nhất

Chụp kiểu booth xinh như ngoài tiệm, không cần Gold, không cần tài khoản trả phí:

1. Bấm tab **Photobooth** ở thanh dưới (giữa Khám phá và Chỉnh AI).
2. **Chụp ảnh** (camera trước/sau, đếm ngược 0/3/5 giây) hoặc **Tải ảnh lên** từ máy.
3. Chọn **Bố cục** (dọc 4 tấm, dọc 3 tấm, lưới 4 tấm, vuông 1 tấm), **Khung** (15 khung), **Filter** (12 filter film/retro), **Chữ** (caption Gen Z + ngày tháng).
4. Kéo để căn vị trí từng tấm, zoom từng tấm, rồi **xuất PNG** đăng story, gửi bạn bè.

> Toàn bộ xử lý photobooth chạy trên máy bạn — ảnh không đi đâu cả.

### 👤 Tài khoản & thư viện

- Đăng ký / đăng nhập bằng email, đồng bộ thư viện ảnh lên cloud.
- Bản **miễn phí**: lưu tối đa 5 ảnh, ảnh xuất có watermark.
- Bản **Premium**: lưu không giới hạn, xuất ảnh sạch, mở khoá tính năng premium.

---

## 📖 Hướng dẫn sử dụng

### 1. Mở app

Mở [me-anh.vercel.app](https://me-anh.vercel.app) bằng Safari (iPhone) hoặc Chrome (Android/máy tính).

### 2. Cài lên màn hình chính iPhone (dùng như app thật)

1. Mở app bằng **Safari**.
2. Bấm nút **Chia sẻ** (hình vuông có mũi tên lên) ở thanh dưới Safari.
3. Chọn **Thêm vào Màn hình chính** → **Thêm**.
4. Từ giờ bấm icon Mê Ảnh trên màn hình chính là mở app toàn màn hình, không còn thanh địa chỉ.

### 3. Chỉnh một tấm ảnh

1. Ở trang chủ, bấm **Chỉnh Sửa** (hoặc **Camera** để chụp ảnh mới).
2. Chọn ảnh từ thư viện, hoặc chụp ngay bằng camera.
3. Dùng thanh công cụ ở dưới để chuyển giữa các nhóm: **Làm đẹp → Trang điểm → Nắn mặt → Filter → Tách nền → …**
4. Kéo thanh trượt để chỉnh độ mạnh, xem trước trực tiếp trên ảnh.
5. Bấm **Xuất ảnh** để lưu về máy (bản free có watermark nhỏ ở góc).

### 4. Chụp Photobooth

Tab **Photobooth** ở thanh dưới → **Chụp liên tục 4 tấm** → chọn khung, filter, caption → xuất PNG.

### 5. Mua Premium

1. Bấm tab **Tôi** → **Nâng cấp Premium**.
2. Chọn gói **Tháng (99.000đ / 30 ngày)** hoặc **Năm (799.000đ / 365 ngày)**.
3. Chuyển khoản theo thông tin hiện trên màn hình, ghi đúng nội dung chuyển khoản.
4. Admin duyệt đơn xong, tài khoản của bạn tự lên Premium.

---

## 🛠️ Dành cho dev

### Yêu cầu

- Node.js **18+** (khuyến nghị 20/22) + npm
- Một instance **PocketBase** (>= 0.22) làm backend (auth + database + file storage)
- Tài khoản Vercel (nếu deploy lên Vercel như bản live)

### Chạy dev

```bash
npm install
npm run dev
```

Mở `http://localhost:5173`. Khi dev, frontend gọi API qua đường dẫn tương đối `/api/...`, nên cần proxy `/api` sang PocketBase. Thêm vào `vite.config.ts`:

```ts
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: 'http://127.0.0.1:8090', changeOrigin: true },
    },
  },
})
```

### Build & deploy

```bash
npm run build      # tsc + vite build, xuất ra dist/
npm run preview    # xem thử bản build
```

**Deploy lên Vercel** (bản live đang chạy cách này):

```bash
npx vercel deploy --prod
```

`vercel.json` trong repo đã cấu hình proxy `/api/:path*` sang PocketBase host, nên không cần sửa code khi đổi domain backend.

**Tự host bằng nginx** thì đưa nội dung `dist/` lên web root:

```nginx
location / {
    try_files $uri $uri/ /index.html;      # SPA fallback
}

location /api/ {
    proxy_pass http://127.0.0.1:8090/api/;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 20m;
}
```

### Biến môi trường (Vercel → Project Settings → Environment Variables)

| Biến | Dùng cho | Bắt buộc? |
|---|---|---|
| `POLLINATIONS_API_KEY` | Chỉnh AI / Chân dung AI (`/api/diffusion`, model Flux) | Có, nếu muốn dùng tính năng AI |
| `HF_API_TOKEN` | Dự phòng cho diffusion (đang không dùng cho SDXL free) | Không |

Không có key thì các tính năng chỉnh ảnh local vẫn chạy bình thường; chỉ tính năng AI online báo lỗi. **Không bao giờ commit file `.env*` — đã có trong `.gitignore`.**

### Backend PocketBase

1. Tải PocketBase, chạy `./pocketbase serve --http=127.0.0.1:8090`.
2. Vào `/_/` (admin UI) → **Settings → Import collections** → chọn file `pb_collections.json` trong repo → Import.
   File này tạo sẵn 5 collection: `profiles`, `edits`, `plans`, `orders`, `settings` (collection `users` là có sẵn của PocketBase).
3. Chạy PocketBase như service (systemd) để tự khởi động lại.

> **Lưu ý quyền admin:** tài khoản mới đăng ký luôn có role `user`. Muốn cấp admin thì sửa `role` trong collection `profiles` ở admin UI của PocketBase. Không có cơ chế "người đăng ký đầu tiên tự thành admin".

### Cấu trúc source

```
index.html                  # entry, meta PWA + font
package.json                # deps + scripts
vite.config.ts              # cấu hình Vite
tailwind.config.js          # design tokens (hồng #cb6f84, font, animation)
vercel.json                 # proxy /api sang PocketBase
pb_collections.json         # schema PocketBase (import vào backend)
docs/screenshots/           # ảnh chụp thật của app (dùng trong README)
public/
  manifest.webmanifest      # PWA manifest
  icon-192.png / icon-512.png / apple-touch-icon.png / favicon.svg
  models/
    face_landmarker.task        # model MediaPipe FaceLandmarker
    selfie_segmenter.tflite     # model tách nền / xoá phông
api/
  diffusion.ts              # serverless: gọi Pollinations Flux
src/
  main.tsx                  # bootstrap React
  App.tsx                   # router + layout + bottom tab bar (5 tab)
  index.css                 # biến CSS, base style, safe-area iOS
  lib/
    api.ts                  # toàn bộ lớp gọi API (/api/collections/...)
    store.tsx               # context: user, profile, plan, quyền premium
    image.ts                # load ảnh, resize, canvas helpers, export
    engine/
      landmarks.ts          # detect khuôn mặt (MediaPipe) + cache
      pixels.ts             # thao tác pixel-level (skin mask, tone, blemish...)
      blur.ts               # blur tối ưu (downscale → blur → upscale)
      warp.ts               # nắn mặt: mesh warp, mắt to, mũi, cằm, chân dài
      makeup.ts             # son, má hồng, kẻ mắt, lông mi, phấn mắt
      presets.ts            # filter + combo makeup
      photobooth.ts         # engine photobooth: bố cục, khung, filter, grain
      render.ts             # pipeline render chính
  screens/
    Home.tsx                # trang chủ
    Photobooth.tsx          # màn photobooth toàn màn hình
    AuthScreen.tsx          # đăng ký / đăng nhập
    Account.tsx             # thông tin tài khoản, gói, đăng xuất
    Library.tsx             # thư viện ảnh đã lưu
    Pricing.tsx             # bảng gói tháng/năm + tạo đơn
    Admin.tsx               # quản trị: user, doanh thu, duyệt đơn, giá, settings
  components/
    Editor.tsx              # editor chính: toàn bộ công cụ + panel
    tools/panels/
      PhotoboothPanel.tsx   # panel photobooth trong editor
```

### Những chỗ hay sửa khi phát triển tiếp

| Muốn đổi gì | Sửa ở đâu |
|---|---|
| Màu sắc, font, bo góc, animation | `tailwind.config.js`, `src/index.css` |
| Danh sách filter / combo makeup | `src/lib/engine/presets.ts` |
| Bảng màu son, cường độ makeup | `src/lib/engine/makeup.ts` |
| Thuật toán làm da / xoá mụn | `src/lib/engine/pixels.ts`, `blur.ts` |
| Nắn mặt, kéo chân | `src/lib/engine/warp.ts` |
| Thứ tự & cách render | `src/lib/engine/render.ts` |
| Gọi API, endpoint, field | `src/lib/api.ts` |
| Khoá tính năng theo gói premium | `src/lib/store.tsx` (`canUse`, `isPremium`) |
| Giá gói, thông tin chuyển khoản | Trang quản trị trong app, hoặc collection `plans` / `settings` |
| Giới hạn số ảnh bản free | setting `free_limit` (sửa trong Trang quản trị) |
| Photobooth: bố cục / khung / filter | `src/lib/engine/photobooth.ts`, `src/components/tools/panels/PhotoboothPanel.tsx` |

### Lệnh có sẵn

```bash
npm run dev      # dev server
npm run build    # build production (tsc + vite build)
npm run preview  # xem thử bản build
npm run lint     # eslint
```

### Ghi chú kỹ thuật

- **Model AI** nằm trong `public/models/` và được nạp lazy ở lần dùng đầu tiên, nên lần đầu bấm Nắn mặt / Trang điểm / Tách nền sẽ chậm vài giây.
- **Không có GPU (WebGL)** vẫn chạy được: pipeline có nhánh dự phòng CPU.
- **Ảnh gốc được lưu lại** cùng mỗi bản chỉnh, nên mở lại sửa tiếp không bị giảm chất lượng / cắt nhiều lần.
- **Safari iOS**: blur bằng `ctx.filter` không phải bản iOS nào cũng hỗ trợ, đã có đường dự phòng trong `blur.ts`.
- **Xuất ảnh**: bản free có watermark, bản premium xuất sạch. Ảnh 12MP xuất HD mất khoảng 1–2 giây trên iPhone thật.

---

<div align="center">

**Mê Ảnh** — làm bởi Trọng Nguyễn Web Studio · [Dùng thử ngay](https://me-anh.vercel.app)

</div>
