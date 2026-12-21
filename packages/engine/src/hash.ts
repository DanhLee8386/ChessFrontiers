import { GameState, PieceType } from './types.js';

// Deterministic xorshift64* PRNG for Zobrist keys
function makePrng(seed: bigint): () => bigint {
  let x = seed;
  return () => {
    x ^= x >> 12n;
    x ^= x << 25n;
    x ^= x >> 27n;
    return (x * 0x2545f4914f6cdd1dn) & 0xffffffffffffffffn;
  };
}

const nextRand = makePrng(0x9e3779b97f4a7c15n);

const PIECE_INDEX: Record<PieceType, number> = {
  P: 0,
  N: 1,
  B: 2,
  R: 3,
  Q: 4,
  K: 5,
};

// 12 piece types (6 white + 6 black) x 64 squares
const PIECE_KEYS: bigint[][] = Array.from({ length: 12 }, () =>
  Array.from({ length: 64 }, () => nextRand()),
);
const TURN_BLACK_KEY: bigint = nextRand();
const CASTLE_KEYS: bigint[] = Array.from({ length: 16 }, () => nextRand());
const EP_FILE_KEYS: bigint[] = Array.from({ length: 8 }, () => nextRand());

export function computePositionHash(state: GameState): string {
  let h = 0n;

  for (let sq = 0; sq < 64; sq++) {
    const p = state.board[sq];
    if (p) {
      const idx = PIECE_INDEX[p.type] + (p.color === 'b' ? 6 : 0);
      h ^= PIECE_KEYS[idx][sq];
    }
  }

  if (state.turn === 'b') {
    h ^= TURN_BLACK_KEY;
  }

  const castleMask =
    (state.castling.wK ? 1 : 0) |
    (state.castling.wQ ? 2 : 0) |
    (state.castling.bK ? 4 : 0) |
    (state.castling.bQ ? 8 : 0);
  h ^= CASTLE_KEYS[castleMask];

  if (state.epSquare !== null) {
    h ^= EP_FILE_KEYS[state.epSquare & 7];
  }

  return h.toString(16).padStart(16, '0');
}
