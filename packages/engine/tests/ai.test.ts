import { describe, expect, it } from 'vitest';
import { algebraicToSq, applyMove, chooseBestMove, getStatus, parseFen } from '../src/index.js';

describe('Engine AI (Minimax + Alpha-Beta)', () => {
  it('finds an immediate checkmate in 1', () => {
    const state = parseFen('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');
    const best = chooseBestMove(state, { difficulty: 'medium' });
    expect(best).not.toBeNull();
    const after = applyMove(state, best!);
    expect(getStatus(after)).toEqual({ state: 'checkmate', winner: 'w' });
  });

  it('captures a free hanging enemy Queen', () => {
    const state = parseFen('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1');
    const best = chooseBestMove(state, { difficulty: 'medium' });
    expect(best).not.toBeNull();
    expect(best!.from).toBe(algebraicToSq('d1'));
    expect(best!.to).toBe(algebraicToSq('d5'));
  });
});
