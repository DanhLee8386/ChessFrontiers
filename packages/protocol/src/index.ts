import { z } from 'zod';

export const ColorSchema = z.enum(['w', 'b']);
export type ColorDto = z.infer<typeof ColorSchema>;

export const PromoPieceSchema = z.enum(['Q', 'R', 'B', 'N']);
export const SquareSchema = z.number().int().min(0).max(63);

export const LoadoutSchema = z.object({
  K: z.string().min(1),
  Q: z.string().min(1),
  R: z.string().min(1),
  B: z.string().min(1),
  N: z.string().min(1),
  P: z.string().min(1),
});
export type LoadoutDto = z.infer<typeof LoadoutSchema>;

export const TimeControlSchema = z.object({
  initialMs: z.number().int().positive().default(600_000),
  incrementMs: z.number().int().min(0).default(0),
  moveLimitMs: z.number().int().positive().default(60_000),
});
export type TimeControlDto = z.infer<typeof TimeControlSchema>;

export const MoveSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('normal'), from: SquareSchema, to: SquareSchema }),
  z.object({ kind: z.literal('capture'), from: SquareSchema, to: SquareSchema }),
  z.object({
    kind: z.literal('enPassant'),
    from: SquareSchema,
    to: SquareSchema,
    captured: SquareSchema,
  }),
  z.object({
    kind: z.literal('promotion'),
    from: SquareSchema,
    to: SquareSchema,
    promo: PromoPieceSchema,
    isCapture: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal('castle'),
    from: SquareSchema,
    to: SquareSchema,
    side: z.enum(['k', 'q']),
  }),
  z.object({ kind: z.literal('crown'), from: SquareSchema, to: SquareSchema }),
  z.object({ kind: z.literal('swap'), from: SquareSchema, to: SquareSchema }),
]);
export type MoveDto = z.infer<typeof MoveSchema>;

export const ClocksSnapshotSchema = z.object({
  w: z.number().int().min(0),
  b: z.number().int().min(0),
  moveRemainingMs: z.number().int().min(0),
  serverNow: z.number().int(),
});
export type ClocksSnapshotDto = z.infer<typeof ClocksSnapshotSchema>;

// ===== Client -> Server =====

export const AuthHelloSchema = z.object({
  token: z.string().optional(),
  displayName: z.string().trim().min(1).max(24).optional(),
});
export type AuthHelloPayload = z.infer<typeof AuthHelloSchema>;

export const RoomCreateSchema = z.object({
  loadout: LoadoutSchema,
  timeControl: TimeControlSchema.optional(),
  preferredColor: z.enum(['w', 'b', 'random']).default('random'),
});
export type RoomCreatePayload = z.infer<typeof RoomCreateSchema>;

export const RoomJoinSchema = z.object({
  code: z.string().trim().min(4).max(12),
  loadout: LoadoutSchema,
});
export type RoomJoinPayload = z.infer<typeof RoomJoinSchema>;

export const RoomCancelSchema = z.object({
  code: z.string().trim().min(4).max(12),
});

export const QueueJoinSchema = z.object({
  loadout: LoadoutSchema,
  timeControl: TimeControlSchema.optional(),
});
export type QueueJoinPayload = z.infer<typeof QueueJoinSchema>;

export const GuestAuthBodySchema = z.object({
  displayName: z.string().trim().min(1).max(24).optional(),
});

export const CreatePresetBodySchema = z.object({
  name: z.string().trim().min(1).max(40),
  loadout: LoadoutSchema,
});

export interface QueueJoinedPayload {
  queuedAt: number;
  queueSize: number;
}

export const GameReadySchema = z.object({
  gameId: z.string().min(1),
});
export type GameReadyPayload = z.infer<typeof GameReadySchema>;

export const GameMoveSchema = z.object({
  gameId: z.string().min(1),
  move: MoveSchema,
  clientSeq: z.number().int().min(0),
});
export type GameMovePayload = z.infer<typeof GameMoveSchema>;

export const GameIdOnlySchema = z.object({
  gameId: z.string().min(1),
});

export const GameRespondDrawSchema = z.object({
  gameId: z.string().min(1),
  accept: z.boolean(),
});
export type GameRespondDrawPayload = z.infer<typeof GameRespondDrawSchema>;

// ===== Server -> Client Type Contracts =====

export interface AuthOkPayload {
  playerId: string;
  token: string;
  displayName: string;
  rating: number;
  activeGameId: string | null;
}

export interface RoomCreatedPayload {
  code: string;
}

export interface MatchFoundPayload {
  gameId: string;
  color: ColorDto;
  opponent: { displayName: string; rating: number };
  loadouts: Record<ColorDto, LoadoutDto>;
  timeControl: TimeControlDto;
}

export interface GameStartPayload {
  gameId: string;
  state: unknown;
  opponentInvisibleCount: number;
  clocks: ClocksSnapshotDto;
  startedAt: number;
}

export interface GameMovedPayload {
  gameId: string;
  move: MoveDto;
  notation: string;
  state: unknown;
  opponentInvisibleCount: number;
  clocks: ClocksSnapshotDto;
  ply: number;
}

export interface GameRejectedPayload {
  gameId: string;
  clientSeq: number;
  reason: string;
}

export interface GameDrawOfferedPayload {
  gameId: string;
  by: ColorDto;
}

export type GameOverReason =
  | 'checkmate'
  | 'resign'
  | 'timeout'
  | 'move_timeout'
  | 'stalemate'
  | 'repetition'
  | 'fifty'
  | 'insufficient'
  | 'agreement'
  | 'disconnect';

export interface GameOverPayload {
  gameId: string;
  winner: ColorDto | 'draw';
  reason: GameOverReason;
  ratingDelta?: number;
}

export interface GameSyncStatePayload {
  gameId: string;
  color: ColorDto;
  opponent: { displayName: string; rating: number };
  state: unknown;
  opponentInvisibleCount: number;
  clocks: ClocksSnapshotDto;
  ply: number;
  history: { ply: number; color: ColorDto; notation: string; move: MoveDto }[];
  phase: 'versus' | 'playing' | 'finished';
  result: { winner: ColorDto | 'draw'; reason: GameOverReason } | null;
}

export interface ProtocolErrorPayload {
  code: string;
  message: string;
}
