# Kế hoạch hệ thống: Web game "Cờ vua kỹ năng" (Skill Chess)

> Phiên bản tài liệu: 1.0 | Trạng thái: Sẵn sàng bắt đầu dự án
> Tài liệu này gồm: (1) luật game đã chốt, (2) kiến trúc hệ thống, (3) thiết kế engine, (4) giao thức mạng, (5) cơ sở dữ liệu, (6) giao diện, (7) kiểm thử, (8) deploy, (9) lộ trình theo milestone.

---

## Mục lục

1. [Tổng quan và mục tiêu](#1-tổng-quan-và-mục-tiêu)
2. [Luật game đã chốt](#2-luật-game-đã-chốt)
3. [Danh mục kỹ năng (bản demo)](#3-danh-mục-kỹ-năng-bản-demo)
4. [Công nghệ sử dụng](#4-công-nghệ-sử-dụng)
5. [Kiến trúc tổng thể](#5-kiến-trúc-tổng-thể)
6. [Cấu trúc repo](#6-cấu-trúc-repo)
7. [Thiết kế Engine](#7-thiết-kế-engine)
8. [Hệ thống kỹ năng dạng plugin](#8-hệ-thống-kỹ-năng-dạng-plugin)
9. [Luồng người dùng và Matchmaking](#9-luồng-người-dùng-và-matchmaking)
10. [Giao thức mạng (WebSocket)](#10-giao-thức-mạng-websocket)
11. [Thiết kế Backend](#11-thiết-kế-backend)
12. [Cơ sở dữ liệu](#12-cơ-sở-dữ-liệu)
13. [Thiết kế Frontend](#13-thiết-kế-frontend)
14. [Chiến lược kiểm thử](#14-chiến-lược-kiểm-thử)
15. [Cân bằng game](#15-cân-bằng-game)
16. [Bảo mật và chống gian lận](#16-bảo-mật-và-chống-gian-lận)
17. [Deploy và vận hành](#17-deploy-và-vận-hành)
18. [Lộ trình theo milestone](#18-lộ-trình-theo-milestone)
19. [Rủi ro](#19-rủi-ro)
20. [Câu hỏi còn mở](#20-câu-hỏi-còn-mở)
21. [Backlog tương lai](#21-backlog-tương-lai)

---

## 1. Tổng quan và mục tiêu

**Ý tưởng:** Cờ vua chuẩn, nhưng mỗi loại quân có một **kỹ năng bị động** do người chơi chọn trước khi ghép trận. Kỹ năng thay đổi cách quân đó đi hoặc ăn trong cả trận.

**Mục tiêu sản phẩm**
- Chơi được trên trình duyệt (desktop và mobile), không cần cài đặt.
- Chơi online 1v1 qua ghép trận hoặc phòng riêng; có chế độ local 2 người trên 1 máy và chế độ chơi với máy (giai đoạn sau).
- Dễ thêm, sửa, cân bằng kỹ năng mà không phải viết lại engine.

**Mục tiêu kỹ thuật**
- Engine luật là **thư viện TypeScript thuần**, dùng chung cho client, server, AI và công cụ mô phỏng.
- Server là **nguồn sự thật** (authoritative): mọi nước đi đều được kiểm tra lại bằng engine.
- Với loadout mặc định, engine phải khớp 100% cờ vua chuẩn (kiểm chứng bằng perft).

**Ngoài phạm vi MVP:** bảng xếp hạng toàn cầu, giải đấu, xem lại ván bằng AI phân tích, mua bán vật phẩm, kỹ năng chủ động.

---

## 2. Luật game đã chốt

### 2.1 Luật nền
Toàn bộ luật cờ vua chuẩn: bàn 8x8, thế cờ ban đầu, mỗi lượt đúng 1 nước, chiếu, chiếu hết, hết nước đi (stalemate), phong cấp, bắt tốt qua đường, nhập thành, hòa do lặp 3 lần và luật 50 nước. Thắng bằng chiếu hết hoặc đối thủ đầu hàng.

### 2.2 Luật kỹ năng

| Mục | Quy định |
|---|---|
| Loại kỹ năng | 100% **bị động**, luôn bật, có giới hạn số lần sử dụng hoặc cooldown, không nút kích hoạt |
| Ô kỹ năng | Mỗi người chơi có **6 ô**, mỗi **loại quân** (Vua, Hậu, Xe, Tượng, Mã, Tốt) 1 ô |
| Phạm vi | Kỹ năng áp dụng cho **mọi quân cùng loại** của người chơi đó |
| Lựa chọn | Mỗi ô chọn 1 trong N thẻ: 1 mặc định + các thẻ tùy chọn. Chọn thẻ tùy chọn thì **thay thế** thẻ mặc định |
| Thời điểm chọn | **Trước khi ghép trận**. Loadout bị khóa khi vào hàng chờ |
| Hiển thị | Khi vào trận, **hai bên thấy loadout của nhau** (màn hình "VS" trước khi đi nước đầu) |
| Vua | Mỗi bên luôn có **đúng 1 Vua** (bất biến của engine) |

### 2.3 Nguyên tắc thiết kế kỹ năng
1. Kỹ năng mặc định = hành vi cờ vua chuẩn. Hai bên đều chọn mặc định thì đó là cờ vua thường.
2. Mỗi kỹ năng tùy chọn phải có **đánh đổi** rõ ràng.
3. Kỹ năng không có trạng thái riêng ngoài trạng thái bàn cờ, để engine luôn là hàm thuần.

### 2.4 Các quy tắc phụ đã chốt

| Vấn đề | Quy tắc |
|---|---|
| Nhập thành | Chỉ khi **Vua và Xe của bên đó đều dùng kỹ năng mặc định** |
| Thời Gian | Mặc định là 10 Phút + 0.
| Hòa do thiếu quân | Chỉ tính **Vua vs Vua** (vì kỹ năng có thể cho phép 1 quân nhẹ vẫn chiếu hết) |
| Kỹ năng cấm ăn | "Không thể ăn X" nghĩa là không thể **bắt** X. Quân đó vẫn tính là tấn công Vua khi chiếu |
| Phát hiện chiếu | Dùng chung bộ sinh tấn công **có tính kỹ năng** của đối phương |
| Lọc nước đi hợp lệ | "Thử đi rồi kiểm tra Vua có bị chiếu không" cho mọi nước đi, không viết logic ghim riêng |
| Màu quân | Ghép trận ngẫu nhiên màu; phòng riêng cho chủ phòng chọn |
| Đầu Hàng | Có nút ấn đầu hàng |
| AFK hoặc Câu Giờ | Mỗi nước đi chỉ được suy nghĩ tối đa 60 giây, nếu quá giờ tự động xử thua |

---

## 3. Danh mục kỹ năng (bản demo)

> Danh mục sẽ thay đổi và mở rộng. Các định nghĩa dưới đây đã được **chuẩn hóa chi tiết** để lập trình trực tiếp. Mục "Đề xuất chốt" là chỗ bản mô tả cũ còn mơ hồ và tôi đã chọn một cách hiểu; bạn có thể đổi.

Ký hiệu: `(dx, dy)` là độ lệch cột/hàng. "Ray" là đường đi thẳng theo một hướng.

### ♟ Tốt

| ID | Tên | Mô tả chuẩn hóa | Đánh đổi |
|---|---|---|---|
| `pawn_default` | Mặc định | Luật Tốt chuẩn | — |
| `pawn_crown` | Đăng quang | Khi Vua mình **đang bị chiếu**, một Tốt bất kì thực hiện nước đi ăn được 1 quân của đối thủ, sau đó **Tốt đó trở thành Vua mới**, **Vua cũ trở thành Tốt** tại ô cũ. Nước đi chỉ hợp lệ nếu Vua mới **không bị chiếu** | Mất bắt tốt qua đường và mỗi trận chỉ được sử dụng 1 lần |
| `pawn_retreat` | Tiến thoái | Tốt được **lùi 1 ô thẳng** vào ô trống (không ăn khi lùi) | Mất bước đi 2 ô lượt đầu |

### ♜ Xe

| ID | Tên | Mô tả chuẩn hóa | Đánh đổi |
|---|---|---|---|
| `rook_default` | Mặc định | Luật Xe chuẩn, được nhập thành | — |
| `rook_pierce` | Xuyên giáp | Dọc theo 1 ray, nếu giữa Xe và quân địch đầu tiên có **đúng 1 quân phe mình** (và không có quân nào khác), Xe được **ăn** quân địch đó. Chỉ để ăn, không dùng để đi vào ô trống phía sau. Quân nhà bị xuyên **không bị ảnh hưởng** | Mất nhập thành |
| `rook_guard` | Thủ thành | Được đi thêm **1 ô chéo** (không ăn, chỉ vào ô trống) | Tầm đi thẳng tối đa **4 ô**, mất nhập thành |

### ♝ Tượng

| ID | Tên | Mô tả chuẩn hóa | Đánh đổi |
|---|---|---|---|
| `bishop_default` | Mặc định | Luật Tượng chuẩn | — |
| `bishop_switch` | Hoán Vị | Có thể đổi vị trí với 1 quân phe ta trên **đường chéo** | Tổng đường đi tối đa **5 ô** và cần bản thân di chuyển 2 lần để hồi chiêu |
| `bishop_slip` | Thoát ảnh | Được đi thêm **1 ô ngang hoặc dọc** (không ăn) | Tầm đi chéo tối đa **4 ô** và chỉ sử dụng được 1 lần mỗi trận |


### ♞ Mã

| ID | Tên | Mô tả chuẩn hóa | Đánh đổi |
|---|---|---|---|
| `knight_default` | Mặc định | Luật Mã chuẩn | — |
| `knight_assassin` | Sát Thủ | Khi di chuyển và ô trống, sẽ trở nên tàng hình trong mắt đối thủ(sẽ hiện thông báo để đối thủ biết Mã đã tàng hình) | Không thể **bắt Hậu** |
| `knight_leap` | Phi ngựa | Ngoài chữ L (2,1), được đi thêm kiểu **(3,1)** (cả 8 hướng đối xứng, nhảy qua mọi quân) | Không thể **Chiếu** |

### ♛ Hậu

| ID | Tên | Mô tả chuẩn hóa | Đánh đổi |
|---|---|---|---|
| `queen_default` | Mặc định | Luật Hậu chuẩn | — |
| `queen_guard` | Hộ Giá | Khi Vua đang bị **chiếu**, có thể hoán đổi vị trí với Vua | Tầm đi tối đa **4 ô** |
| `queen_aura` | Uy Áp | Hậu **không thể bị Tốt địch bắt** | Tầm đi tối đa **5 ô** và không thể di chuyển trong 5 lượt đầu |

### ♚ Vua

| ID | Tên | Mô tả chuẩn hóa | Đánh đổi |
|---|---|---|---|
| `king_default` | Mặc định | Luật Vua chuẩn, được nhập thành | — |
| `king_awakening` | Thức Tỉnh | Khi phe ta bị mất đi các quân **Tốt, Xe, Ngựa, Tượng, Hậu**(Chỉ cần 1 quân mỗi loại), thì Vua có thể di chuyển **Ngang, Dọc, Chéo, Chữ L** | Không thể **Chiếu** và chỉ có thể di chuyển trong phạm vi **2 ô** |
| `king_domain` | Lĩnh Vực Quân Vương | Quân địch không thể lại gần Vua trong phạm vi **2 ô**, mọi nước đi vào Lĩnh Vực Quân Vương sẽ bị chặn(nhưng vẫn có thể chiếu) | Mất nhập thành |

---

## 4. Công nghệ sử dụng

| Lớp | Công nghệ | Ghi chú |
|---|---|---|
| Ngôn ngữ | **TypeScript** (strict) | Toàn bộ repo |
| Monorepo | **pnpm workspaces** + **Turborepo** | Cache build/test |
| Frontend | **React 18 + Vite** | SPA |
| Styling | **Tailwind CSS** | + CSS Grid cho bàn cờ |
| State client | **Zustand** | Store trò chơi, store loadout |
| Routing | **React Router** | |
| Animation | **Framer Motion** | Di chuyển quân, hiệu ứng kỹ năng |
| i18n | **react-i18next** | Tiếng Việt (mặc định) + Tiếng Anh |
| Backend | **Node.js 20+ + Fastify** | REST (auth, profile) + realtime |
| Realtime | **Socket.IO** | Rooms, tự kết nối lại, dễ dùng cho MVP |
| Validate | **Zod** | Dùng chung schema message giữa client và server |
| Database | **PostgreSQL** (Neon/Supabase) | |
| ORM | **Drizzle ORM** | Migration nhẹ, kiểu dữ liệu tốt |
| Cache/Queue | **Redis** (giai đoạn sau) | MVP dùng bộ nhớ trong 1 instance |
| Auth | Khách (guest token) trước, sau đó Google OAuth/Email | |
| Test | **Vitest** + **fast-check** (property test) | |
| E2E | **Playwright** | |
| Lint/format | **ESLint + Prettier** | |
| CI/CD | **GitHub Actions** | |
| Giám sát | **Sentry**, log JSON bằng **pino** | |
| Deploy FE | **Cloudflare Pages** hoặc Vercel | |
| Deploy BE | **Fly.io** (hoặc Railway/Render) bằng Docker | Cần WebSocket, chạy liên tục |

> **Không dùng `chess.js`** làm lõi vì luật kỹ năng khác biệt. Có thể dùng làm **đối chứng** trong test perft (chỉ ở devDependencies).

---

## 5. Kiến trúc tổng thể

```
┌──────────────────────── Browser ────────────────────────┐
│  React UI  ──►  Zustand store  ──►  @skillchess/engine  │  (chỉ để hiển thị
│      ▲                │                                 │   nước hợp lệ, dự đoán)
└──────┼────────────────┼─────────────────────────────────┘
       │ state          │ action (ý định)
       │                ▼
┌──────┴────────── Server (Fastify + Socket.IO) ──────────┐
│  Auth │ Lobby/Matchmaking │ GameRoom (chạy engine)      │
│  Clock (server) │ Persistence                           │
└──────────────┬──────────────────────┬───────────────────┘
               ▼                      ▼
          PostgreSQL               Redis (sau này)
```

**Nguyên tắc**
1. **Engine thuần, không I/O**: `applyMove(state, move) → newState`. Không phụ thuộc DOM, mạng, thời gian hay ngẫu nhiên (hạt giống ngẫu nhiên truyền vào nếu cần).
2. **Client không tin được**: client gửi `{from, to, ...}`, server tự sinh danh sách nước hợp lệ và kiểm tra.
3. **Server tính đồng hồ**: client chỉ hiển thị.
4. **Mọi ván đều replay được**: lưu `ruleset version` + loadout + danh sách nước đi.
5. **Dữ liệu kỹ năng tách khỏi logic**: metadata (tên, mô tả, icon, i18n) là JSON; logic sinh nước đi là code.

---

## 6. Cấu trúc repo

```
skill-chess/
├── apps/
│   ├── web/                      # React client
│   │   ├── src/
│   │   │   ├── pages/            # Home, Loadout, Queue, Versus, Game, Result, Codex
│   │   │   ├── components/       # Board, Square, Piece, SkillCard, MoveList, Clock
│   │   │   ├── stores/           # gameStore, loadoutStore, sessionStore
│   │   │   ├── net/              # socket client, typed messages
│   │   │   ├── i18n/             # vi.json, en.json
│   │   │   └── workers/          # AI worker (sau này)
│   │   └── index.html
│   └── server/                   # Fastify + Socket.IO
│       ├── src/
│       │   ├── http/             # routes: auth, profile, loadouts, games
│       │   ├── realtime/         # gateway, lobby, matchmaking, gameRoom
│       │   ├── db/               # drizzle schema, migrations
│       │   ├── services/         # clock, rating, persistence
│       │   └── index.ts
│       └── Dockerfile
├── packages/
│   ├── engine/                   # LÕI LUẬT (không phụ thuộc gì ngoài TS)
│   │   ├── src/
│   │   │   ├── types.ts
│   │   │   ├── board.ts          # biểu diễn bàn cờ, FEN mở rộng
│   │   │   ├── moveGen.ts        # sinh nước đi giả hợp lệ + hợp lệ
│   │   │   ├── attacks.ts        # isSquareAttacked, isInCheck
│   │   │   ├── apply.ts          # applyMove, undo (nếu cần)
│   │   │   ├── status.ts         # chiếu hết, hòa, lặp 3 lần, 50 nước
│   │   │   ├── hash.ts           # Zobrist hash cho lặp thế
│   │   │   ├── notation.ts       # ghi nước đi (SAN mở rộng)
│   │   │   ├── skills/
│   │   │   │   ├── registry.ts
│   │   │   │   ├── pawn/ {default,crown,retreat}.ts
│   │   │   │   ├── rook/ …  bishop/ …  knight/ …  queen/ …  king/ …
│   │   │   │   └── index.ts
│   │   │   └── index.ts
│   │   └── tests/                # perft, từng kỹ năng, property tests
│   ├── protocol/                 # Zod schema + type message client↔server
│   ├── skill-data/               # JSON metadata kỹ năng + bản dịch
│   └── sim/                      # công cụ mô phỏng AI vs AI để cân bằng
├── .github/workflows/ci.yml
├── turbo.json
├── pnpm-workspace.yaml
└── README.md
```

**Khởi tạo nhanh**
```bash
mkdir skill-chess && cd skill-chess
pnpm init && echo "packages:\n  - apps/*\n  - packages/*" > pnpm-workspace.yaml
pnpm add -Dw typescript turbo vitest eslint prettier
pnpm create vite apps/web --template react-ts
```

---

## 7. Thiết kế Engine

### 7.1 Kiểu dữ liệu cốt lõi

```ts
export type Color = 'w' | 'b';
export type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
export type SkillId = string;                       // ví dụ 'rook_pierce'
export type Loadout = Record<PieceType, SkillId>;
export type Sq = number;                            // 0..63 (a1=0, h8=63)

export interface Piece {
  id: string;                                       // định danh duy nhất cho từng quân (hỗ trợ cooldown/tàng hình)
  type: PieceType;
  color: Color;
  moved: boolean;
  invisible?: boolean;                              // dùng cho knight_assassin
  cooldown?: number;                                // dùng cho bishop_switch (đếm số lần di chuyển hồi chiêu)
}

export interface GameState {
  board: (Piece | null)[];                          // length 64
  turn: Color;
  loadouts: Record<Color, Loadout>;                 // cố định cả trận
  epSquare: Sq | null;                              // ô bắt tốt qua đường
  halfmoveClock: number;                            // luật 50 nước
  fullmove: number;
  usedOnceSkills: Record<Color, SkillId[]>;         // theo dõi kỹ năng dùng 1 lần/trận (pawn_crown, bishop_slip)
  positionHistory: string[];                        // hash để đếm lặp
  rulesetVersion: string;                           // ví dụ '1.0.0'
}

export type Move =
  | { kind: 'normal';    from: Sq; to: Sq }
  | { kind: 'capture';   from: Sq; to: Sq }          // đích có quân địch
  | { kind: 'enPassant'; from: Sq; to: Sq; captured: Sq }
  | { kind: 'promotion'; from: Sq; to: Sq; promo: 'Q'|'R'|'B'|'N' }
  | { kind: 'castle';    from: Sq; to: Sq; side: 'k' | 'q' }
  | { kind: 'crown';     from: Sq; to: Sq }          // Tốt Đăng quang (pawn_crown)
  | { kind: 'swap';      from: Sq; to: Sq };         // Hoán đổi vị trí (bishop_switch, queen_guard)

export type GameStatus =
  | { state: 'playing' }
  | { state: 'checkmate'; winner: Color }
  | { state: 'draw'; reason: 'stalemate'|'repetition'|'fifty'|'insufficient' };
```

> `kind: 'capture'` có thể gộp vào cờ `isCapture` tùy bạn. Quan trọng là **mỗi nước đi tự mô tả đầy đủ** để `applyMove` không phải đoán.

### 7.2 API công khai của engine

```ts
createGame(loadoutW: Loadout, loadoutB: Loadout): GameState
legalMoves(state: GameState): Move[]
legalMovesFrom(state: GameState, from: Sq): Move[]       // cho UI highlight
applyMove(state: GameState, move: Move): GameState        // hàm thuần, ném lỗi nếu bất hợp lệ
getStatus(state: GameState): GameStatus
isInCheck(state: GameState, color: Color): boolean
validateLoadout(loadout: Loadout): Result                 // kiểm tra id kỹ năng hợp lệ
toNotation(state: GameState, move: Move): string
serialize / deserialize (state)                           // lưu DB, gửi mạng
```

### 7.3 Quy trình sinh nước đi (bất biến quan trọng nhất)

```
legalMoves(state):
  for mỗi quân của bên đang đi:
      skill = registry.get(state.loadouts[turn][piece.type])
      pseudo += skill.generateMoves(ctx)
  pseudo += các nước đặc biệt chung (nhập thành nếu đủ điều kiện)
  legal = pseudo.filter(m => !isInCheck(applyMove(state, m), turn))
```

**Lý do lọc bằng "thử đi":** mọi hiện tượng ghim, chiếu qua quân chắn (Xuyên giáp), chiếu tầm xa (Cận vệ), đổi vai Vua (Đăng quang) đều tự đúng mà không cần logic riêng. Đây là quyết định kiến trúc quan trọng nhất của engine.

### 7.4 Phát hiện ô bị tấn công

```ts
isSquareAttacked(state, sq, byColor): boolean {
  for mỗi quân của byColor:
     skill = loadout[byColor][type]
     if skill.attacks(ctx).includes(sq) return true
  return false
}
```

Quy tắc cần nhớ:
- **Tấn công ≠ nước đi**: Tốt tấn công chéo nhưng đi thẳng; Xe Xuyên giáp tấn công qua 1 quân nhà nhưng không đi qua được.
- Kỹ năng "không thể bắt X" **không** loại X khỏi tập tấn công khi X là Vua (xem 2.4), chỉ chặn việc bắt thực tế.

### 7.5 Nhập thành

Điều kiện: `loadout[K]` và `loadout[R]` đều là mặc định, Vua và Xe chưa di chuyển, các ô giữa trống, Vua không đang bị chiếu, ô Vua đi qua và ô đến không bị tấn công. Kiểm tra bị tấn công dùng **kỹ năng của đối thủ**.

### 7.6 Lặp thế và hòa

- Hash vị trí gồm: bố trí quân, bên đi, quyền nhập thành, ô bắt tốt qua đường. Loadout cố định cả trận nên không cần đưa vào hash.
- Hòa khi: hết nước đi không bị chiếu, lặp 3 lần, 50 nước không bắt/không đi Tốt, hoặc Vua vs Vua.

### 7.7 Bất biến phải kiểm tra sau mỗi nước (assert trong test/dev)

1. Mỗi bên đúng 1 Vua.
2. Không có 2 quân cùng một ô, bàn cờ luôn 64 ô.
3. Bên vừa đi không bị chiếu.
4. `applyMove` không làm thay đổi `state` đầu vào (bất biến dữ liệu).
5. `legalMoves(state)` luôn là tập con của `pseudoLegal(state)`.

### 7.8 Hiệu năng

- Biểu diễn mảng phẳng 64 ô là đủ cho MVP. Chỉ tối ưu (bitboard, make/unmake) khi làm AI.
- Chỉ sinh nước đi khi cần; cache `legalMoves` theo hash vị trí ở client.

---

## 8. Hệ thống kỹ năng dạng plugin

### 8.1 Giao diện kỹ năng

```ts
export interface SkillContext {
  state: GameState;
  from: Sq;
  piece: Piece;
  helpers: BoardHelpers;      // ray(), isEmpty(), isEnemy(), inBounds(), …
}

export interface SkillDef {
  id: SkillId;
  piece: PieceType;
  isDefault: boolean;

  // Tập nước đi giả hợp lệ (chưa lọc chiếu)
  generateMoves(ctx: SkillContext): Move[];

  // Tập ô mà quân này đang tấn công (dùng cho phát hiện chiếu)
  attacks(ctx: SkillContext): Sq[];

  // Quân này có được phép BẮT quân kia không (Mã Sát Thủ không bắt Hậu, Hậu Uy Áp không bị Tốt bắt…)
  canCapture?(attacker: Piece, target: Piece, state: GameState): boolean;

  // Quân này có thể bị bắt bởi quân kia không (Hậu Uy Áp)
  canBeCapturedBy?(self: Piece, attacker: Piece, state: GameState): boolean;

  // Quân này có thể thực hiện CHIẾU Vua địch không (knight_leap, king_awakening không thể chiếu)
  canCheck?: boolean;

  // Chặn nước đi của đối phương (ví dụ king_domain chặn đi vào phạm vi 2 ô quanh Vua)
  blocksEnemyMove?(state: GameState, move: Move): boolean;

  // Hiệu ứng phụ sau khi nước đi được áp dụng (Đăng quang, Hoán vị, Tàng hình, Cooldown)
  onApply?(state: GameState, move: Move): GameState;

  // Có chặn nhập thành không
  blocksCastling?: boolean;
}
```

### 8.2 Đăng ký và tra cứu

```ts
// skills/registry.ts
const registry = new Map<SkillId, SkillDef>();
export const register = (s: SkillDef) => registry.set(s.id, s);
export const getSkill = (id: SkillId) => registry.get(id)!;
export const skillsFor = (piece: PieceType) => [...registry.values()].filter(s => s.piece === piece);
```

Mỗi file kỹ năng chỉ cần `register({...})`. Thêm kỹ năng mới = thêm 1 file + 1 bản ghi JSON metadata.

### 8.3 Metadata cho UI (`packages/skill-data`)

```json
{
  "id": "rook_pierce",
  "piece": "R",
  "isDefault": false,
  "icon": "rook-pierce",
  "name":    { "vi": "Xuyên giáp", "en": "Piercing Rook" },
  "summary": { "vi": "Xe ăn xuyên qua đúng 1 quân nhà.", "en": "…" },
  "tradeoff":{ "vi": "Mất nhập thành.", "en": "…" },
  "tags": ["capture", "line"],
  "since": "1.0.0"
}
```

Test tự động đảm bảo mọi `SkillDef` trong code đều có metadata và ngược lại.

### 8.4 Quản lý phiên bản luật

- `rulesetVersion` theo SemVer. Mỗi lần đổi hành vi hoặc số liệu cân bằng của kỹ năng thì tăng phiên bản.
- Ván đã lưu ghi `rulesetVersion`. Có thể giữ lại các bản engine cũ (`engine@1.0`) để replay chính xác, hoặc chấp nhận "ván cũ chỉ xem danh sách nước đi".
- Thông số cân bằng (số ô tối đa, v.v.) đặt trong file cấu hình, không nằm rải rác trong code.

---

## 9. Luồng người dùng và Matchmaking

```
Trang chủ ─► Loadout ─► [Lưu & Tìm trận] ─► Hàng chờ ─► Màn hình VS ─► Ván đấu ─► Kết quả
                │                                         ▲
                └──────── Xem Codex (từ điển kỹ năng) ────┘
```

### 9.1 Màn Loadout
- 6 hàng (Vua, Hậu, Xe, Tượng, Mã, Tốt). Mỗi hàng là 3 thẻ để chọn 1.
- Chạm thẻ để xem mô tả và đánh đổi; có minh họa bàn cờ nhỏ hiển thị vùng đi/ăn.
- Cho **lưu nhiều bộ loadout** (preset), đặt tên, đặt làm mặc định.
- Nút "Ngẫu nhiên" và "Đặt lại về mặc định".

### 9.2 Ghép trận
1. Client gửi `queue.join` kèm `loadout` và `timeControl`.
2. Server `validateLoadout`, rồi **snapshot** loadout (không đổi được khi đang chờ).
3. Hàng chờ ghép theo: cùng time control, chênh lệch rating nhỏ, mở rộng dần theo thời gian chờ.
4. Khi ghép được: server tạo `GameRoom`, random màu, gửi `match.found` kèm **loadout đối thủ**.
5. Hai bên vào màn hình **VS** (khoảng 5–8 giây, có nút "Sẵn sàng"); đồng hồ chỉ bắt đầu khi cả hai sẵn sàng hoặc hết giờ chờ.

### 9.3 Phòng riêng
- Tạo phòng → nhận mã/link. Người vào sau chọn loadout (hoặc dùng preset) rồi xác nhận. Cả hai thấy loadout của nhau trước khi bắt đầu.

### 9.4 Chế độ khác
- **Local 2 người 1 máy**: mỗi người chọn loadout lần lượt (có thể ẩn màn hình khi chọn).
- **Chơi với máy**: giai đoạn sau, cho người chơi chọn loadout, máy chọn ngẫu nhiên hoặc theo độ khó.

---

## 10. Giao thức mạng (WebSocket)

Mọi message có dạng `{ type, payload, seq? }` và được validate bằng Zod trong `packages/protocol`.

### 10.1 Client → Server

| type | payload | Mục đích |
|---|---|---|
| `auth.hello` | `{ token? }` | Xác thực / cấp tài khoản khách |
| `queue.join` | `{ loadout, timeControl }` | Vào hàng chờ |
| `queue.leave` | `{}` | Rời hàng chờ |
| `room.create` | `{ loadout, timeControl, color? }` | Tạo phòng riêng |
| `room.join` | `{ code, loadout }` | Vào phòng riêng |
| `game.ready` | `{ gameId }` | Xác nhận sẵn sàng sau màn VS |
| `game.move` | `{ gameId, move, clientSeq }` | Gửi nước đi |
| `game.resign` | `{ gameId }` | Đầu hàng |
| `game.offerDraw` / `game.respondDraw` | `{ gameId, accept? }` | Xin/nhận hòa |
| `game.sync` | `{ gameId }` | Xin đồng bộ lại sau rớt mạng |

### 10.2 Server → Client

| type | payload | Mục đích |
|---|---|---|
| `match.found` | `{ gameId, color, opponent: {name, rating}, loadouts, timeControl }` | Báo ghép trận (có loadout hai bên) |
| `game.start` | `{ gameId, state, clocks, startedAt }` | Bắt đầu |
| `game.moved` | `{ gameId, move, notation, clocks, status, ply }` | Phát nước đi đã được xác nhận |
| `game.rejected` | `{ gameId, clientSeq, reason }` | Nước đi bất hợp lệ |
| `game.over` | `{ gameId, result, reason, ratingDelta? }` | Kết thúc |
| `game.state` | `{ gameId, state, clocks }` | Trả lời `game.sync` |
| `error` | `{ code, message }` | Lỗi chung |

### 10.3 Quy tắc
- Client có thể **dự đoán lạc quan** (di chuyển quân ngay) rồi chỉnh theo `game.moved`/`game.rejected`.
- Đánh số `ply` để phát hiện mất đồng bộ; lệch thì gọi `game.sync`.
- Rớt kết nối: server giữ ván và chạy đồng hồ; cho phép kết nối lại trong khoảng cho phép (ví dụ 60 giây) rồi xử thua.

---

## 11. Thiết kế Backend

### 11.1 Thành phần

| Thành phần | Trách nhiệm |
|---|---|
| `Gateway` | Nhận kết nối Socket.IO, xác thực, định tuyến message |
| `Lobby/Matchmaker` | Hàng chờ, ghép cặp, phòng riêng |
| `GameRoom` | Giữ `GameState`, chạy engine, kiểm tra lượt, phát sự kiện |
| `ClockService` | Đồng hồ theo mốc thời gian server (không dùng `setInterval` cộng dồn) |
| `Persistence` | Ghi ván và từng nước đi |
| `RatingService` | Cập nhật Elo/Glicko sau ván |
| `Presence` | Theo dõi online, kết nối lại |

### 11.2 Xử lý `game.move`
```
1. Tìm GameRoom, kiểm tra người gửi đúng lượt và ván đang diễn ra
2. Trừ thời gian đã dùng khỏi đồng hồ (theo giờ server)
3. legal = engine.legalMoves(state); kiểm tra move ∈ legal (so khớp cấu trúc)
4. Sai → gửi game.rejected
5. Đúng → state = engine.applyMove(state, move); status = engine.getStatus(state)
6. Ghi DB (move, thời gian, ply), phát game.moved cho cả 2 bên
7. Nếu status kết thúc → xử lý rating, gửi game.over
```

### 11.3 Đồng hồ
- Lưu `lastMoveAt` và `remainingMs` mỗi bên. Khi có nước đi: `remaining -= now - lastMoveAt`.
- Một timer cho mỗi ván, đặt đúng vào thời điểm hết giờ của bên đang đi (reset sau mỗi nước).
- Hỗ trợ cộng thêm giờ mỗi nước (increment), ví dụ 3+2, 10+0.

### 11.4 Khôi phục khi server khởi động lại
- MVP: lưu `state` + clocks vào DB sau mỗi nước; khi khởi động, nạp lại các ván `status = playing`.
- Mở rộng: khi chạy nhiều instance, dùng Redis adapter của Socket.IO và khóa ván theo `gameId`.

### 11.5 REST API (Fastify)

| Method | Đường dẫn | Mục đích |
|---|---|---|
| POST | `/auth/guest` | Tạo tài khoản khách, trả token |
| POST | `/auth/google` | Đăng nhập Google (sau) |
| GET | `/me` | Thông tin cá nhân |
| GET/POST/PUT/DELETE | `/me/loadouts` | Quản lý preset |
| GET | `/games/:id` | Lấy ván để xem lại |
| GET | `/me/games` | Lịch sử ván |
| GET | `/skills` | Danh mục kỹ năng + `rulesetVersion` |
| GET | `/health` | Kiểm tra sống (cho deploy) |

---

## 12. Cơ sở dữ liệu

### 12.1 Sơ đồ bảng (PostgreSQL)

```sql
users (
  id uuid PK, display_name text, is_guest bool, email text UNIQUE NULL,
  google_id text UNIQUE NULL, rating int DEFAULT 1200, created_at timestamptz
);

loadout_presets (
  id uuid PK, user_id uuid FK, name text, loadout jsonb NOT NULL,
  is_default bool DEFAULT false, ruleset_version text, created_at timestamptz
);

games (
  id uuid PK, white_id uuid FK, black_id uuid FK,
  loadout_white jsonb NOT NULL, loadout_black jsonb NOT NULL,
  ruleset_version text NOT NULL, time_control text,
  status text,               -- playing | finished | aborted
  result text,               -- 1-0 | 0-1 | 1/2-1/2
  termination text,          -- checkmate | resign | timeout | draw_agreed | stalemate | ...
  started_at timestamptz, ended_at timestamptz
);

game_moves (
  game_id uuid FK, ply int, move jsonb NOT NULL, notation text,
  clock_ms_after int, created_at timestamptz,
  PRIMARY KEY (game_id, ply)
);

skill_stats (                -- phục vụ cân bằng, có thể là materialized view
  ruleset_version text, skill_id text, games int, wins int, draws int, losses int,
  PRIMARY KEY (ruleset_version, skill_id)
);
```

### 12.2 Ghi chú
- `loadout` lưu dạng JSON `{ "K": "king_default", "Q": "queen_guard", ... }`.
- Index: `game_moves(game_id)`, `games(white_id)`, `games(black_id)`, `users(rating)`.
- Không lưu mật khẩu ở MVP (khách + OAuth). Nếu thêm email/mật khẩu, băm bằng argon2.

---

## 13. Thiết kế Frontend

### 13.1 Màn hình

| Màn hình | Nội dung chính |
|---|---|
| Home | Chơi online, chơi local, phòng riêng, Codex |
| Loadout | 6 hàng thẻ kỹ năng, preset, xem trước vùng đi/ăn |
| Queue | Đang tìm trận, hủy, thời gian chờ |
| Versus | Hai loadout cạnh nhau, tên, rating, nút Sẵn sàng |
| Game | Bàn cờ, đồng hồ, danh sách nước đi, panel kỹ năng hai bên, đầu hàng/hòa |
| Result | Kết quả, thay đổi rating, nút xem lại, tìm trận mới |
| Codex | Từ điển mọi kỹ năng, lọc theo quân |

### 13.2 Bàn cờ
- Render bằng **CSS Grid 8x8**, quân cờ là **SVG**. Có thể nâng cấp Canvas/PixiJS nếu cần hiệu ứng nặng.
- Thao tác: click-click và kéo thả (pointer events để chạy tốt trên mobile).
- **Highlight nước đi hợp lệ** lấy từ `legalMovesFrom`. Dùng màu/ký hiệu khác cho nước đặc biệt:
  - chấm tròn: nước đi thường
  - vòng tròn: ăn quân
  - viền màu riêng: nước do kỹ năng cho phép (Xuyên giáp, Hoán vị, Đăng quang…)
- Hiển thị **huy hiệu kỹ năng** nhỏ trên quân/thanh bên, rê/chạm để xem mô tả.
- Với Lĩnh Vực Quân Vương (Vua): hiển thị vùng ảnh hưởng 2 ô xung quanh Vua khi rê chuột hoặc bật gợi ý.
- Với Đăng quang: khi bị chiếu mà có nước Đăng quang, hiển thị gợi ý nổi bật và hỏi xác nhận (tránh bấm nhầm).
- Hộp chọn phong cấp khi Tốt tới hàng cuối (trừ nước `crown`).

### 13.3 Trạng thái client (Zustand)
- `sessionStore`: user, token, trạng thái kết nối.
- `loadoutStore`: loadout đang chỉnh, preset đã lưu.
- `gameStore`: `GameState` hiện tại, `myColor`, `selectedSq`, `legalMoves` cache, đồng hồ, trạng thái lạc quan.

### 13.4 Trải nghiệm và khả năng truy cập
- Mobile-first, bàn cờ vuông co giãn theo chiều rộng.
- Âm thanh (đi quân, ăn, chiếu, kỹ năng), có nút tắt.
- Hỗ trợ bàn phím, nhãn aria cho ô cờ, đủ tương phản màu.
- Giao diện song ngữ Việt/Anh.

---

## 14. Chiến lược kiểm thử

### 14.1 Tầng engine (quan trọng nhất)

| Loại | Mô tả |
|---|---|
| **Perft** | Loadout mặc định cả hai bên phải khớp số liệu chuẩn. Thế ban đầu: 20 / 400 / 8.902 / 197.281 / 4.865.609 (độ sâu 1–5). Thêm các thế "Kiwipete" và thế kiểm tra phong cấp/bắt tốt qua đường |
| **Đối chiếu** | So `legalMoves` với `chess.js` trên hàng chục nghìn thế ngẫu nhiên khi dùng loadout mặc định |
| **Test từng kỹ năng** | Mỗi kỹ năng có tối thiểu: trường hợp cơ bản, trường hợp biên (mép bàn, góc, ô bị chắn), tương tác chiếu/ghim/chiếu hết, tương tác với kỹ năng đối thủ |
| **Property-based** (fast-check) | Với loadout ngẫu nhiên và chuỗi nước đi ngẫu nhiên: kiểm tra mọi bất biến ở mục 7.7, `applyMove` bất biến dữ liệu, không ném lỗi bất ngờ |
| **Fuzz toàn bộ tổ hợp** | Lặp qua các tổ hợp loadout, chạy hàng nghìn ván ngẫu nhiên để bắt lỗi sập |
| **Snapshot** | Các thế cờ "kinh điển" của từng kỹ năng, lưu FEN mở rộng + danh sách nước đi mong đợi |

### 14.2 Tầng server
- Test tích hợp: 2 socket giả chơi trọn 1 ván, hết giờ, rớt mạng và kết nối lại, nước đi sai, gửi nước khi không phải lượt.

### 14.3 Tầng client
- Component test cho bàn cờ và thẻ kỹ năng; Playwright E2E cho luồng: chọn loadout → ghép trận (2 trình duyệt) → chơi → kết thúc.

### 14.4 Định dạng thế cờ để test
Mở rộng FEN: thêm trường loadout, ví dụ `<FEN chuẩn> | W:K=king_default,Q=queen_guard,... | B:...`.

---

## 15. Cân bằng game

1. **Telemetry**: ghi kỹ năng được chọn, tỷ lệ thắng/hòa/thua theo kỹ năng và theo cặp kỹ năng (bảng `skill_stats`).
2. **Mô phỏng**: package `sim` cho AI chơi với AI qua hàng nghìn ván trên nhiều tổ hợp loadout, báo cáo kỹ năng "quá mạnh" (thắng >55% ở mọi bối cảnh) hoặc "bị bỏ rơi".
3. **Điều chỉnh** bằng thông số cấu hình (số ô tối đa, điều kiện) rồi tăng `rulesetVersion`.
4. **Hệ thống ngân sách điểm** (tùy chọn sau): kỹ năng mạnh tốn nhiều điểm, loadout có ngân sách tối đa.
5. **Công bố changelog** cân bằng cho người chơi.

---

## 16. Bảo mật và chống gian lận

- Server **luôn** kiểm tra nước đi bằng engine; client không tự quyết kết quả.
- Đồng hồ và lượt do server quản lý.
- Validate mọi payload bằng Zod; giới hạn kích thước message.
- **Rate limit** theo IP và theo tài khoản (kết nối, `queue.join`, `game.move`).
- Chống tạo phòng/hàng chờ spam, giới hạn số kết nối đồng thời mỗi tài khoản.
- CORS chặt, chỉ cho domain của bạn; bắt buộc HTTPS/WSS.
- Token phiên ngắn hạn (JWT hoặc cookie `httpOnly`), xoay vòng khi gia hạn.
- Không lộ thông tin ngoài loadout (vốn đã công khai khi vào trận).
- Phát hiện dùng engine hỗ trợ (cheat): giai đoạn sau, dựa vào thống kê thời gian suy nghĩ và độ trùng nước đi của AI.
- Quyền riêng tư: chỉ lưu dữ liệu cần thiết, cho phép xóa tài khoản.

---

## 17. Deploy và vận hành

### 17.1 Môi trường
| Môi trường | Mục đích |
|---|---|
| `local` | Docker Compose: Postgres (+ Redis) |
| `staging` | Tự deploy từ nhánh `develop` |
| `production` | Deploy từ nhánh `main` có duyệt |

### 17.2 Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `DATABASE_URL` | Chuỗi kết nối Postgres |
| `REDIS_URL` | (sau) Redis |
| `JWT_SECRET` | Khóa ký token |
| `CORS_ORIGIN` | Domain frontend |
| `GOOGLE_CLIENT_ID/SECRET` | (sau) OAuth |
| `SENTRY_DSN` | Giám sát lỗi |
| `VITE_API_URL`, `VITE_WS_URL` | Địa chỉ backend cho frontend |

Không commit `.env`; cung cấp `.env.example`.

### 17.3 Docker (server)
```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm --filter server... build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app .
EXPOSE 8080
CMD ["node", "apps/server/dist/index.js"]
```

### 17.4 CI/CD (GitHub Actions)
```yaml
name: ci
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm test            # gồm perft rút gọn
      - run: pnpm build
```
- Deploy FE: Cloudflare Pages/Vercel tự build từ GitHub.
- Deploy BE: `fly deploy` (hoặc tích hợp GitHub Action của Fly) khi merge vào `main`; chạy migration trước khi chuyển lưu lượng.
- Perft sâu (độ sâu 5–6) chạy theo lịch hàng đêm, không chạy mọi commit.

### 17.5 Hosting

| Phần | Nơi chạy | Ghi chú |
|---|---|---|
| Frontend | Cloudflare Pages / Vercel | CDN toàn cầu |
| Backend | Fly.io (khu vực gần người dùng, ví dụ Singapore) | Giữ 1 instance lúc đầu |
| Database | Neon / Supabase | Bật backup |
| Domain + TLS | Cloudflare | `wss://` bắt buộc |

> Vì người dùng chủ yếu ở Việt Nam, chọn khu vực **Singapore** cho backend để giảm độ trễ.

### 17.6 Vận hành
- Giám sát lỗi: Sentry (cả FE và BE). Log JSON (pino) kèm `gameId`.
- Số liệu: số ván đang chơi, thời gian chờ ghép trận, lỗi nước đi bị từ chối, độ trễ.
- Analytics: Plausible hoặc PostHog (kỹ năng được chọn, tỉ lệ rời bỏ ở màn loadout).
- Sao lưu DB định kỳ; thử khôi phục ít nhất một lần trước khi ra mắt.
- Kế hoạch mở rộng: khi >1 instance, thêm Redis adapter và sticky session.

---

## 18. Lộ trình theo milestone

> Ước tính cho 1 lập trình viên làm bán thời gian/toàn thời gian linh hoạt. Mỗi milestone có tiêu chí hoàn thành rõ ràng.

### M0: Khởi tạo (2–3 ngày)
- Repo monorepo, TypeScript, lint, Vitest, CI cơ bản, `README`.
- **Hoàn thành khi:** `pnpm test` và `pnpm build` chạy xanh trên CI.

### M1: Engine cờ vua chuẩn (1–1.5 tuần)
- Kiểu dữ liệu, bàn cờ, sinh nước đi, chiếu/chiếu hết/hòa, nhập thành, bắt tốt qua đường, phong cấp, lặp thế, 50 nước. Tất cả đi qua giao diện kỹ năng với 6 kỹ năng mặc định.
- **Hoàn thành khi:** perft khớp số liệu chuẩn, đối chiếu `chess.js` không lệch.

### M2: Kỹ năng tùy chọn (1–1.5 tuần)
- Hiện thực 12 kỹ năng tùy chọn ở mục 3, metadata JSON, validateLoadout, test từng kỹ năng, property test và fuzz.
- **Hoàn thành khi:** mọi bất biến 7.7 giữ vững qua ≥100.000 ván ngẫu nhiên, mỗi kỹ năng có ≥5 test.

### M3: Giao diện chơi local (1.5–2 tuần)
- Bàn cờ, highlight, Loadout, Versus, Game, Result, Codex. Chế độ 2 người 1 máy. Hoạt động trên mobile.
- **Hoàn thành khi:** chơi trọn 1 ván local với loadout bất kỳ, không lỗi, UI dễ hiểu với người mới. **Đây là bản MVP để cho bạn bè thử và phản hồi luật.**

### M4: Server và chơi online (2 tuần)
- Gateway, GameRoom, đồng hồ, phòng riêng, kết nối lại, lưu ván.
- **Hoàn thành khi:** 2 người ở 2 máy chơi hết ván qua phòng riêng; rớt mạng rồi vào lại không mất ván.

### M5: Tài khoản, ghép trận và rating (1–1.5 tuần)
- Tài khoản khách + Google, preset loadout lưu DB, hàng chờ ghép trận, Elo/Glicko, lịch sử ván.
- **Hoàn thành khi:** ghép trận tự động giữa 2 người lạ hoạt động ổn định.

### M6: Deploy và ra mắt thử (3–5 ngày)
- Docker, CI/CD, Fly.io + Pages + Neon, Sentry, domain, HTTPS.
- **Hoàn thành khi:** staging và production chạy; có checklist rollback.

### M7: AI đối thủ (1–2 tuần, tùy chọn)
- Minimax + alpha-beta trong Web Worker, hàm đánh giá dựa trên vật chất + giá trị kỹ năng, 3 mức độ khó.
- Cần tối ưu engine (make/unmake, sắp xếp nước đi) trước khi chạy sâu.

### M8: Cân bằng và nội dung (liên tục)
- Công cụ mô phỏng, dashboard thống kê, đợt kỹ năng mới, thông báo cập nhật cân bằng.

**Tổng ước tính:** MVP local ≈ 5–6 tuần (M0–M3); online hoàn chỉnh ≈ 9–11 tuần (đến M6).

---

## 19. Rủi ro

| Rủi ro | Ảnh hưởng | Cách giảm thiểu |
|---|---|---|
| Kỹ năng tương tác gây lỗi luật (đặc biệt chiếu/chiếu hết) | Cao | Lọc hợp lệ bằng "thử đi", property test, fuzz |
| Game mất cân bằng, có kỹ năng "bắt buộc phải chọn" | Cao | Telemetry, mô phỏng, cấu hình số liệu, cập nhật phiên bản |
| Phình phạm vi | Cao | Giữ MVP: local trước, 12 kỹ năng, chưa AI |
| Luật khó hiểu với người mới | Trung bình | Codex, minh họa vùng đi/ăn, tooltip, màn hình VS rõ ràng |
| Đồng bộ sai/gian lận | Trung bình | Server là nguồn sự thật, `ply` + `game.sync` |
| Đổi luật làm hỏng ván cũ | Trung bình | `rulesetVersion`, lưu nước đi, replay theo phiên bản |
| Hiệu năng AI do không gian nước đi lớn | Thấp (giai đoạn sau) | Web Worker, giới hạn độ sâu, tối ưu engine |
| Chi phí hosting tăng | Thấp | Bắt đầu gói miễn phí, 1 instance |

---

## 20. Câu hỏi còn mở

Các điểm tôi đã đề xuất mặc định, bạn nên xác nhận khi bắt đầu M2:

1. **Thời gian chơi:** chọn các mức nào cho MVP?
-> 10 phút + 0.
2. **Hệ thống rating:** Elo đơn giản hay Glicko-2?
-> Elo Đơn Giản
3. **Có giới hạn ngân sách điểm** cho loadout ngay từ đầu không?
-> Không, sau này khi có nhiều kĩ năng có thể sẽ có.
4. **Tên game, nhận diện hình ảnh, bộ quân cờ:** cần quyết định trước M3.
-> Tên Game: Chess Frontiers, Icon đại diện là: Quân Vua có luồng Aura vàng xung quanh, Bộ cờ trắng đen mặc định(sau này sẽ phát triển thêm skin cho từng Loại quân)

---

## 21. Backlog tương lai

- Kỹ năng mới và rotation theo mùa; kỹ năng theo cấp độ hiếm.
- Chọn **2 kỹ năng/loại quân** hoặc hệ ngân sách điểm.
- Bộ loadout "meta" gợi ý, hệ thống ban/pick kỹ năng trước trận.
- Chế độ xếp hạng, bảng xếp hạng, giải đấu.
- Xem lại ván có phân tích AI, chia sẻ ván qua link.
- Chế độ "Chaos": loadout ngẫu nhiên cho cả hai bên.
- Câu đố thế cờ (puzzle) dùng kỹ năng.
- Ứng dụng di động (PWA trước, sau đó đóng gói).
- Bạn bè, chat có kiểm duyệt, quan sát ván (spectator).

---

## Phụ lục A: Danh sách việc cần làm tuần đầu tiên

- [ ] Tạo repo, cấu hình pnpm workspace, TypeScript strict, ESLint/Prettier
- [ ] Tạo package `engine` với `types.ts`, `board.ts`, `registry.ts`
- [ ] Viết 6 kỹ năng mặc định và `legalMoves`
- [ ] Viết test perft độ sâu 1–4 cho thế ban đầu
- [ ] Cấu hình CI chạy test và build
- [ ] Chốt các câu hỏi ở mục 20 (hoặc xác nhận đề xuất mặc định)
- [ ] Chọn tên game và bộ quân cờ SVG (có thể dùng bộ quân mã nguồn mở để bắt đầu)

## Phụ lục B: Thuật ngữ

| Thuật ngữ | Nghĩa |
|---|---|
| Loadout | Bộ 6 kỹ năng (mỗi loại quân 1 kỹ năng) |
| Pseudo-legal | Nước đi đúng luật di chuyển nhưng chưa kiểm tra Vua có bị chiếu |
| Perft | Phép đếm số nước đi theo độ sâu, dùng để kiểm chứng bộ sinh nước đi |
| Authoritative server | Server là nơi quyết định cuối cùng, client chỉ gửi ý định |
| Ruleset version | Phiên bản bộ luật/kỹ năng, gắn vào mỗi ván để replay |
