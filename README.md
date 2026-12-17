# thienlong_frontend

Website nhà hàng, đặt món pickup và admin. React/TypeScript/Vite, Tailwind, shadcn/Radix. Đây là repo frontend độc lập; không chứa MySQL client hoặc server.

## Local

```powershell
npm ci
npm run dev
```

Website: http://127.0.0.1:5174/ ; đặt món: `/online-bestellen/` (địa chỉ cũ `/menu` vẫn chạy); admin: `/admin`.

API phải chạy riêng trên http://127.0.0.1:3001. Dev Vite chỉ proxy `/api` qua HTTP; không import hoặc chạy backend. Có thể đặt `API_PROXY_TARGET` trong môi trường hoặc `.env.development.local`. Không đưa DATABASE_URL, admin password hoặc session secret vào frontend.

```powershell
npm run build
npm test
npm run preview
```

Build ra `dist/`, deploy độc lập lên static web server. Vite preview chỉ phục vụ kiểm tra static, không phải production server và không tự proxy API.

## Các trang

| Địa chỉ | Nội dung | File |
| --- | --- | --- |
| `/` | Trang chủ | `src/site-pages.tsx` |
| `/speisekarte/` | Toàn bộ thực đơn, cả sushi, giá lấy từ `src/data/speisekarte.json` | `src/site-pages.tsx` |
| `/sushi/` | Trang ảnh sushi cho SEO, không có giá | `src/site-pages.tsx` |
| `/blog/`, `/blog/<tên-bài>/` | Bài viết local SEO, mỗi bài một file trong `src/blog/` | `src/blog-pages.tsx` |
| `/online-bestellen/` | Đặt món, món và giá lấy từ API | `src/Storefront.tsx` |
| `/tisch-reservieren/`, `/kontakt/` | Đặt bàn (soạn sẵn email), liên hệ | `src/site-pages.tsx` |
| `/impressum/`, `/datenschutz/` | Pháp lý | `src/legal-pages.tsx` |

- Chữ, ảnh, giờ mở cửa, ngày nghỉ: `src/landing-content.ts`. Tiêu đề và mô tả cho Google: `src/site-routes.ts`.
- `/`, `/speisekarte/`, `/kontakt/`, `/impressum/` giữ nguyên địa chỉ của website cũ vì Google đã xếp hạng. Đừng đổi.
- Tiêu đề Google tối đa 60 ký tự, mô tả tối đa 120, nêu luôn có món gì.
- Giá trong `speisekarte.json` tách khỏi giá trong hệ thống đặt món. Khi đổi giá phải sửa cả hai nơi.
- `npm run build` ghi sẵn HTML tiếng Đức cho từng trang (`scripts/prerender.mjs`), kèm `sitemap.xml`, `robots.txt`, `404.html` và `app.html`.

### Viết bài blog

1. Chép `src/blog/_vorlage.md` thành file mới. Tên file là địa chỉ: `mittagstisch-heidenheim.md` thành `/blog/mittagstisch-heidenheim/`. Chỉ dùng chữ thường không dấu, số và gạch nối. Đã đăng rồi thì đừng đổi tên file.
2. Điền phần đầu giữa hai dòng `---`, viết bài bên dưới. Bài viết bằng tiếng Đức.
3. Ảnh để trong `public/restaurant/blog/`, khổ ngang, rộng khoảng 1600 px, dạng `.webp`, `.jpg` hoặc `.png`. Không cần tự nén: bản build tạo sẵn các cỡ nhỏ cho điện thoại.
4. Khi sửa bài cũ, thêm dòng `updated: 2026-12-31`.
5. Chạy `npm test` (báo nếu tiêu đề quá dài hoặc link hỏng), rồi build và deploy lại.

Build tự thêm bài vào `/blog/`, sitemap, và dữ liệu bài viết cho Google. Bài mới nhất đứng đầu và hiện to.

Biến đặt lúc build (xem `.env.example`): `VITE_SITE_URL`, `VITE_GOOGLE_ADS_ID`, `VITE_GOOGLE_ANALYTICS_ID`, `VITE_GOOGLE_ADS_CONVERSIONS`. Web báo cho Google bốn việc: gọi điện, chỉ đường, gửi yêu cầu đặt bàn, đặt món xong (kèm tổng tiền). Không có mã Google thì không tải gì từ Google. Có mã thì chỉ tải sau khi khách đồng ý trong bảng cookie (`src/consent.ts`).

## Production

Khuyến nghị frontend và API chung public origin qua reverse proxy: `/` phục vụ frontend `dist`, `/api/` chuyển đến process backend riêng. Frontend gọi relative URL `/api/index?action=...`; không cần CORS wildcard, không expose MySQL.

Server phải trả đúng file HTML của từng trang. Ví dụ nginx:

```nginx
gzip on;
gzip_types text/css application/javascript application/json application/ld+json image/svg+xml application/xml;
# Tên file trong /assets/ đổi sau mỗi lần build, nên trình duyệt được giữ lâu. Ảnh giữ 30 ngày.
location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
location /restaurant/ { add_header Cache-Control "public, max-age=2592000"; }
location /api/ { proxy_pass http://127.0.0.1:3001; }
location = /checkout { try_files /app.html =404; }
location /admin { try_files /app.html =404; }
location / { try_files $uri $uri/index.html =404; }
error_page 404 /404.html;
# Địa chỉ không có gạch chéo cuối chuyển về địa chỉ chính thức
location ~ ^/(speisekarte|sushi|blog|blog/[a-z0-9-]+|online-bestellen|tisch-reservieren|kontakt|impressum|datenschutz)$ { return 301 $uri/; }
```

Repo tự có package.json, package-lock.json và `.git`. Không phụ thuộc workspace cha hoặc source repo backend. Chưa cấu hình Git remote mới.

`src/domain/` chứa validation và phép tính preview phía client. Backend validate/tính giá lại; hai bên không import file của nhau. Thay contract cần phối hợp và nâng tài liệu API; không lấy preview frontend làm nguồn giá chuẩn.
