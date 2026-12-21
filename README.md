# Chess Frontiers

Web game cờ vua kỹ năng bị động (Skill Chess), xây dựng bằng TypeScript monorepo (`pnpm` + `Turborepo`).

## Cấu trúc dự án

- `packages/engine`: Lõi luật cờ vua & hệ thống kỹ năng dạng plugin (TypeScript thuần).
- `packages/skill-data`: Metadata song ngữ (VI/EN) cho toàn bộ kỹ năng.
- `packages/protocol`: Zod schema & kiểu dữ liệu giao tiếp Client ↔ Server.
- `apps/web`: Giao diện web game (React 18 + Vite + Tailwind CSS + Zustand).
- `apps/server`: Backend authoritative (Fastify + Socket.IO + Drizzle ORM + PostgreSQL).

## Phát triển (Local)

```bash
# Cài đặt dependencies
pnpm install

# Khởi chạy PostgreSQL local (khi cần)
docker compose up -d

# Chạy dev mode toàn bộ monorepo
pnpm dev

# Kiểm tra chất lượng code
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Xem đặc tả chi tiết tại [AGENT.md](./AGENT.md).
