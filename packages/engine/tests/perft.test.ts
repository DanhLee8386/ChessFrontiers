import { describe, it, expect } from 'vitest';
import { applyMoveUnsafe, createGame, GameState, legalMoves, parseFen } from '../src/index.js';

function perft(state: GameState, depth: number): number {
  if (depth === 0) return 1;
  const moves = legalMoves(state);
  if (depth === 1) return moves.length;
  let nodes = 0;
  for (const move of moves) {
    const next = applyMoveUnsafe(state, move, false);
    nodes += perft(next, depth - 1);
  }
  return nodes;
}

describe('Perft (Standard Chess Verification)', () => {
  it('matches standard starting position depths 1-4', () => {
    const start = createGame();
    expect(perft(start, 1)).toBe(20);
    expect(perft(start, 2)).toBe(400);
    expect(perft(start, 3)).toBe(8902);
    expect(perft(start, 4)).toBe(197281);
  });

  it('matches Kiwipete position depths 1-3', () => {
    const state = parseFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
    expect(perft(state, 1)).toBe(48);
    expect(perft(state, 2)).toBe(2039);
    expect(perft(state, 3)).toBe(97862);
  });

  it('matches Position 3 (En Passant & Pins) depths 1-4', () => {
    const state = parseFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
    expect(perft(state, 1)).toBe(14);
    expect(perft(state, 2)).toBe(191);
    expect(perft(state, 3)).toBe(2812);
    expect(perft(state, 4)).toBe(43238);
  });

  it('matches Position 4 (Promotions & Castling) depths 1-3', () => {
    const state = parseFen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1');
    expect(perft(state, 1)).toBe(6);
    expect(perft(state, 2)).toBe(264);
    expect(perft(state, 3)).toBe(9467);
  });

  it('matches Position 5 depths 1-3', () => {
    const state = parseFen('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8');
    expect(perft(state, 1)).toBe(44);
    expect(perft(state, 2)).toBe(1486);
    expect(perft(state, 3)).toBe(62379);
  });
});
