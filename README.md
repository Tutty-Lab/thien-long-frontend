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
| `/konto/` | Đơn đã đặt trên máy này | `src/Konto.tsx` |
| `/tisch-reservieren/`, `/kontakt/` | Đặt bàn (soạn sẵn email), liên hệ | `src/site-pages.tsx` |
| `/impressum/`, `/datenschutz/` | Pháp lý | `src/legal-pages.tsx` |
| `/admin` | Trang chủ tiệm, làm cho điện thoại trước | `src/AdminPortal.tsx` |
| `/bep` | Màn hình bếp, mở bằng link riêng của tiệm | `src/Kitchen.tsx` |
| `/superadmin` | Tạo và quản lý các tiệm | `src/Superadmin.tsx` |

- Chữ, ảnh, giờ mở cửa, ngày nghỉ: `src/landing-content.ts`. Tiêu đề và mô tả cho Google: `src/site-routes.ts`.
- `/`, `/speisekarte/`, `/kontakt/`, `/impressum/` giữ nguyên địa chỉ của website cũ vì Google đã xếp hạng. Đừng đổi.
- Tiêu đề Google tối đa 60 ký tự, mô tả tối đa 120, nêu luôn có món gì.
- Giá trong `speisekarte.json` tách khỏi giá trong hệ thống đặt món. Khi đổi giá phải sửa cả hai nơi.
- `npm run build` ghi sẵn HTML tiếng Đức cho từng trang (`scripts/prerender.mjs`), kèm `sitemap.xml`, `robots.txt`, `404.html` và `app.html`.

### Tiệm khác Thiên Long

Mỗi tiệm mở bằng tên miền riêng hoặc `?tenant=<slug>`. Trang đầu là trang đặt món, kèm bốn trang nhỏ: liên hệ, đặt bàn, Impressum, Datenschutz (`src/ShopPage.tsx`). Tên, màu, ngôn ngữ, biểu tượng và phần cho Google được điền ngay ở Cloudflare (`functions/_middleware.ts`), nên khách không thấy tên Thiên Long lúc trang đang tải. Tiệm đi bằng `?tenant=` không lên Google; tiệm có tên miền riêng thì có.

### Viết bài blog

1. Chép `src/blog/_vorlage.md` thành file mới. Tên file là địa chỉ: `mittagstisch-heidenheim.md` thành `/blog/mittagstisch-heidenheim/`. Chỉ dùng chữ thường không dấu, số và gạch nối. Đã đăng rồi thì đừng đổi tên file.
2. Điền phần đầu giữa hai dòng `---`, viết bài bên dưới. Bài viết bằng tiếng Đức.
3. Ảnh để trong `public/restaurant/blog/`, khổ ngang, rộng khoảng 1600 px, dạng `.webp`, `.jpg` hoặc `.png`. Không cần tự nén: bản build tạo sẵn các cỡ nhỏ cho điện thoại.
4. Khi sửa bài cũ, thêm dòng `updated: 2026-12-31`.
5. Chạy `npm test` (báo nếu tiêu đề quá dài hoặc link hỏng), rồi build và deploy lại.

Build tự thêm bài vào `/blog/`, sitemap, và dữ liệu bài viết cho Google. Bài mới nhất đứng đầu và hiện to.

Biến đặt lúc build (xem `.env.example`): `VITE_SITE_URL`, `VITE_GOOGLE_ADS_ID`, `VITE_GOOGLE_ANALYTICS_ID`, `VITE_GOOGLE_ADS_CONVERSIONS`. Web báo cho Google bốn việc: gọi điện, chỉ đường, gửi yêu cầu đặt bàn, đặt món xong (kèm tổng tiền). Không có mã Google thì không tải gì từ Google. Có mã thì chỉ tải sau khi khách đồng ý trong bảng cookie (`src/consent.ts`).

## Kiểm tra trên trình duyệt

Hai bài này mở trang trong Chrome với API giả, cần `npm run dev` đang chạy ở cổng 5174. Đặt `CHROMIUM_PATH` nếu muốn dùng Chrome có sẵn trên máy.

```bash
npm run test:admin     # trang chủ tiệm và bếp, bảy cỡ màn hình
npm run test:checkout  # khách chọn món, đặt đơn, gọi món tại bàn
```

`npm run test:prerender` kiểm tra các file HTML ghi sẵn, không cần trình duyệt.

## Production

Trang chạy trên Cloudflare Pages, project `thien-long`. Push lên `main` thì GitHub Actions tự build và phát hành; phát hành tay bằng `npm run deploy`. **Phát hành API trước, trang sau**: trang mới cần API mới.

- `functions/api/` chuyển `/api/` sang Worker `thien-long-api` qua service binding `API`, nên trang và API chung một địa chỉ.
- `functions/_middleware.ts` chọn trang cho từng tiệm. `public/_routes.json` cho file tĩnh đi thẳng, không qua Function.
- Tên miền riêng cho một tiệm: thêm tên miền vào project Pages, bật "Always Use HTTPS", rồi nhập tên miền đó trong superadmin.

`src/domain/` chứa validation và phép tính preview phía client. Backend validate/tính giá lại; hai bên không import file của nhau. Thay contract cần phối hợp và nâng tài liệu API; không lấy preview frontend làm nguồn giá chuẩn.
