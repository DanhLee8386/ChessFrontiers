# Hướng dẫn Deploy & Vận hành — Chess Frontiers

## 1. Kiến trúc Production đề xuất

| Thành phần | Nền tảng | Khu vực |
|---|---|---|
| Frontend (`apps/web`) | Cloudflare Pages hoặc Vercel | Global CDN |
| Backend (`apps/server`) | Fly.io (Docker + WSS) | `sin` (Singapore — tối ưu ping VN) |
| Database (PostgreSQL) | Neon hoặc Supabase | Singapore |

---

## 2. Triển khai từng bước

### Bước 1: Tạo PostgreSQL (Neon / Supabase) & đẩy schema
1. Tạo database PostgreSQL và lấy chuỗi `DATABASE_URL`.
2. Đẩy schema Drizzle:
```bash
DATABASE_URL="postgresql://..." pnpm --filter @skillchess/server db:push
```

### Bước 2: Deploy Backend lên Fly.io
1. Cài `flyctl` và đăng nhập: `flyctl auth login`.
2. Tạo app lần đầu (từ thư mục root của repo):
```bash
flyctl apps create chess-frontiers-api
```
3. Cấu hình biến môi trường (Secrets):
```bash
flyctl secrets set \
  DATABASE_URL="postgresql://..." \
  JWT_SECRET="$(openssl rand -hex 32)" \
  CORS_ORIGIN="https://chess-frontiers.pages.dev" \
  -a chess-frontiers-api
```
4. Deploy từ root repo:
```bash
flyctl deploy --config apps/server/fly.toml --dockerfile apps/server/Dockerfile
```
5. Kiểm tra sống:
```bash
curl https://chess-frontiers-api.fly.dev/health
# Kỳ vọng: {"status":"ok","rulesetVersion":"1.0.0","database":"postgres"}
```

### Bước 3: Deploy Frontend (Cloudflare Pages / Vercel)
- **Root directory**: `/` (monorepo root)
- **Build command**: `pnpm install --frozen-lockfile && pnpm --filter @skillchess/web... build`
- **Output directory**: `apps/web/dist`
- **Biến môi trường**:
  - `VITE_API_URL=https://chess-frontiers-api.fly.dev`
  - `VITE_WS_URL=https://chess-frontiers-api.fly.dev`
- SPA fallback đã được cấu hình sẵn tại [vercel.json](./apps/web/vercel.json) và [_redirects](./apps/web/public/_redirects).

---

## 3. Checklist Rollback khi có sự cố

1. **Rollback Backend trên Fly.io**:
   ```bash
   flyctl releases -a chess-frontiers-api
   flyctl deploy --image <previous-image-ref> -a chess-frontiers-api
   ```
2. **Rollback Frontend**: Chọn bản deployment ổn định trước đó trên dashboard Cloudflare Pages / Vercel và bấm **Rollback / Promote to Production**.
3. **Database**: Không chạy destructive migration (`DROP TABLE/COLUMN`) trước khi bản code mới đã ổn định ít nhất 24h; luôn bật point-in-time recovery trên Neon/Supabase.
