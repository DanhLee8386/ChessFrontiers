import { describe, it, expect } from 'vitest';
import {
  algebraicToSq,
  applyMove,
  createGame,
  DEFAULT_LOADOUT,
  deserializeState,
  getStatus,
  isInCheck,
  legalMoves,
  legalMovesFrom,
  parseFen,
  serializeState,
  STARTING_FEN,
  toFen,
  toNotation,
  validateLoadout,
} from '../src/index.js';

describe('Standard Chess Rules & Engine API', () => {
  it('validates default loadout and rejects invalid loadouts', () => {
    expect(validateLoadout(DEFAULT_LOADOUT)).toEqual({ ok: true });
    const bad = validateLoadout({ ...DEFAULT_LOADOUT, Q: 'rook_default' });
    expect(bad.ok).toBe(false);
    const unknown = validateLoadout({ ...DEFAULT_LOADOUT, K: 'non_existent' });
    expect(unknown.ok).toBe(false);
  });

  it('round-trips FEN accurately', () => {
    const game = createGame();
    expect(toFen(game)).toBe(STARTING_FEN);
    const fen = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
    expect(toFen(parseFen(fen))).toBe(fen);
  });

  it('detects Fool’s Mate as checkmate and formats notation', () => {
    let state = createGame();
    const play = (fromAlg: string, toAlg: string) => {
      const from = algebraicToSq(fromAlg);
      const to = algebraicToSq(toAlg);
      const move = legalMovesFrom(state, from).find((m) => m.to === to);
      expect(move).toBeDefined();
      const san = toNotation(state, move!);
      state = applyMove(state, move!);
      return san;
    };

    expect(play('f2', 'f3')).toBe('f3');
    expect(play('e7', 'e5')).toBe('e5');
    expect(play('g2', 'g4')).toBe('g4');
    expect(play('d8', 'h4')).toBe('Qh4#');

    expect(isInCheck(state, 'w')).toBe(true);
    expect(getStatus(state)).toEqual({ state: 'checkmate', winner: 'b' });
  });

  it('detects stalemate', () => {
    const state = parseFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(isInCheck(state, 'b')).toBe(false);
    expect(legalMoves(state)).toHaveLength(0);
    expect(getStatus(state)).toEqual({ state: 'draw', reason: 'stalemate' });
  });

  it('detects 3-fold repetition', () => {
    let state = createGame();
    const moveSeq: [string, string][] = [
      ['g1', 'f3'],
      ['g8', 'f6'],
      ['f3', 'g1'],
      ['f6', 'g8'], // 2nd occurrence of start
      ['g1', 'f3'],
      ['g8', 'f6'],
      ['f3', 'g1'],
      ['f6', 'g8'], // 3rd occurrence of start
    ];
    for (const [f, t] of moveSeq) {
      const move = legalMovesFrom(state, algebraicToSq(f)).find(
        (m) => m.to === algebraicToSq(t),
      )!;
      state = applyMove(state, move);
    }
    expect(getStatus(state)).toEqual({ state: 'draw', reason: 'repetition' });
  });

  it('detects 50-move draw rule', () => {
    const state = parseFen('4k3/8/8/8/8/8/4R3/4K3 w - - 100 60');
    expect(getStatus(state)).toEqual({ state: 'draw', reason: 'fifty' });
  });

  it('uses strict King vs King rule for insufficient material', () => {
    const kvsk = parseFen('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
    expect(getStatus(kvsk)).toEqual({ state: 'draw', reason: 'insufficient' });

    // K+N vs K is NOT insufficient in Skill Chess (Rule 2.4)
    const knvsk = parseFen('4k3/8/8/8/8/8/4N3/4K3 w - - 0 1');
    expect(getStatus(knvsk)).toEqual({ state: 'playing' });
  });

  it('does not mutate input GameState in applyMove', () => {
    const initial = createGame();
    const snapshot = serializeState(initial);
    const move = legalMovesFrom(initial, algebraicToSq('e2')).find(
      (m) => m.to === algebraicToSq('e4'),
    )!;
    const next = applyMove(initial, move);
    expect(serializeState(initial)).toBe(snapshot);
    expect(next.turn).toBe('b');
    expect(deserializeState(serializeState(next))).toEqual(next);
  });

  it('rejects illegal moves in applyMove', () => {
    const initial = createGame();
    expect(() =>
      applyMove(initial, { kind: 'normal', from: algebraicToSq('e2'), to: algebraicToSq('e5') }),
    ).toThrow(/Illegal move/);
  });
});
