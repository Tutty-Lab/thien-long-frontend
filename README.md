# thienlong_frontend

Website nhà hàng, đặt món pickup và admin. React/TypeScript/Vite, Tailwind, shadcn/Radix. Đây là repo frontend độc lập; không chứa MySQL client hoặc server.

## Local

```powershell
npm ci
npm run dev
```

Website: http://127.0.0.1:5174/ ; đặt món: `/menu`; admin: `/admin`.

API phải chạy riêng trên http://127.0.0.1:3001. Dev Vite chỉ proxy `/api` qua HTTP; không import hoặc chạy backend. Có thể đặt `API_PROXY_TARGET` trong môi trường hoặc `.env.development.local`. Không đưa DATABASE_URL, admin password hoặc session secret vào frontend.

```powershell
npm run build
npm test
npm run preview
```

Build ra `dist/`, deploy độc lập lên static web server. Vite preview chỉ phục vụ kiểm tra static, không phải production server và không tự proxy API.

## Production

Khuyến nghị frontend và API chung public origin qua reverse proxy: `/` phục vụ frontend `dist`, `/api/` chuyển đến process backend riêng. Frontend gọi relative URL `/api/index?action=...`; không cần CORS wildcard, không expose MySQL.

Repo tự có package.json, package-lock.json và `.git`. Không phụ thuộc workspace cha hoặc source repo backend. Chưa cấu hình Git remote mới.

`src/domain/` chứa validation và phép tính preview phía client. Backend validate/tính giá lại; hai bên không import file của nhau. Thay contract cần phối hợp và nâng tài liệu API; không lấy preview frontend làm nguồn giá chuẩn.
