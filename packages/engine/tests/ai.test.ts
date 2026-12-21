import { describe, expect, it } from 'vitest';
import { algebraicToSq, chooseBestMove, parseFen } from '../src/index.js';

describe('Engine AI (Minimax + Alpha-Beta)', () => {
  it('finds an immediate checkmate in 1', () => {
    // White Queen on f7 / Rook on a1, Black King on h8 -> Qh7# or Ra8#
    const state = parseFen('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');
    const best = chooseBestMove(state, { difficulty: 'medium' });
    expect(best).not.toBeNull();
    // Qg7# or Qf8# or Qe8# are all mate-in-1
    const mateTargets = [algebraicToSq('g7'), algebraicToSq('f8'), algebraicToSq('e8')];
    expect(mateTargets).toContain(best!.to);
  });

  it('captures a free hanging enemy Queen', () => {
    const state = parseFen('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1');
    const best = chooseBestMove(state, { difficulty: 'medium' });
    expect(best).not.toBeNull();
    expect(best!.from).toBe(algebraicToSq('d1'));
    expect(best!.to).toBe(algebraicToSq('d5'));
  });
});
