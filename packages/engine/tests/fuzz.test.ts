import { describe, it, expect } from 'vitest';
import {
  applyMoveUnsafe,
  createGame,
  findKing,
  GameState,
  isInCheck,
  legalMoves,
  Loadout,
  PieceType,
  skillsFor,
} from '../src/index.js';

// Deterministic LCG PRNG for reproducible fuzzing
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const PIECE_TYPES: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];

function randomLoadout(rng: () => number): Loadout {
  const out = {} as Loadout;
  for (const pt of PIECE_TYPES) {
    const options = skillsFor(pt);
    out[pt] = options[Math.floor(rng() * options.length)].id;
  }
  return out;
}

function assertInvariants(state: GameState, prevTurn: 'w' | 'b') {
  expect(state.board).toHaveLength(64);

  let whiteKings = 0;
  let blackKings = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = state.board[sq];
    if (!p) continue;
    if (p.type === 'K') {
      if (p.color === 'w') whiteKings++;
      else blackKings++;
    }
  }
  expect(whiteKings).toBe(1);
  expect(blackKings).toBe(1);
  expect(findKing(state, 'w')).not.toBeNull();
  expect(findKing(state, 'b')).not.toBeNull();

  // The side that just moved must NOT be in check
  expect(isInCheck(state, prevTurn)).toBe(false);
}

describe('Engine Fuzz & Invariant Tests', () => {
  it('preserves all core invariants across 150 random games with random skill loadouts', () => {
    const rng = makeRng(20261221);
    let totalPlies = 0;

    for (let g = 0; g < 150; g++) {
      const loadoutW = randomLoadout(rng);
      const loadoutB = randomLoadout(rng);
      let state = createGame(loadoutW, loadoutB);

      for (let ply = 0; ply < 80; ply++) {
        const moves = legalMoves(state);
        if (moves.length === 0) break;

        const chosen = moves[Math.floor(rng() * moves.length)];
        const prevTurn = state.turn;
        state = applyMoveUnsafe(state, chosen, false);
        assertInvariants(state, prevTurn);
        totalPlies++;
      }
    }

    expect(totalPlies).toBeGreaterThan(5000);
  });
});
