import { describe, it, expect } from 'vitest';
import {
  algebraicToSq,
  allSkills,
  applyMove,
  DEFAULT_LOADOUT,
  isInCheck,
  isKingAwakened,
  legalMoves,
  legalMovesFrom,
  parseFen,
  toNotation,
} from '../src/index.js';

describe('12 Custom Skills', () => {
  it('registers all 18 skills (6 default + 12 custom)', () => {
    expect(allSkills()).toHaveLength(18);
  });

  describe('Pawn skills', () => {
    it('pawn_crown: swaps Pawn and King when in check, once per game, no en passant', () => {
      // White King on e1 is in check from Black Rook on e8; White Pawn on a4 can capture Black Knight on b5
      const state = parseFen('4r2k/8/8/1n6/P7/8/8/4K3 w - - 0 1', {
        ...DEFAULT_LOADOUT,
        P: 'pawn_crown',
      });
      expect(isInCheck(state, 'w')).toBe(true);

      const movesFromA4 = legalMovesFrom(state, algebraicToSq('a4'));
      const crownMove = movesFromA4.find((m) => m.kind === 'crown' && m.to === algebraicToSq('b5'));
      expect(crownMove).toBeDefined();
      expect(toNotation(state, crownMove!)).toBe('axb5=K!');

      const next = applyMove(state, crownMove!);
      expect(next.board[algebraicToSq('b5')]?.type).toBe('K');
      expect(next.board[algebraicToSq('e1')]?.type).toBe('P');
      expect(next.usedOnceSkills.w).toContain('pawn_crown');

      // Tradeoff: no en passant
      const epState = parseFen('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', {
        ...DEFAULT_LOADOUT,
        P: 'pawn_crown',
      });
      const epMoves = legalMovesFrom(epState, algebraicToSq('e5')).filter(
        (m) => m.kind === 'enPassant',
      );
      expect(epMoves).toHaveLength(0);
    });

    it('pawn_retreat: can step 1 square back to empty square, loses 2-square first move', () => {
      const state = parseFen('4k3/8/8/8/4P3/8/4P3/4K3 w - - 0 1', {
        ...DEFAULT_LOADOUT,
        P: 'pawn_retreat',
      });
      // Pawn on e4 can retreat to e3 or advance to e5
      const e4Moves = legalMovesFrom(state, algebraicToSq('e4')).map((m) => m.to);
      expect(e4Moves).toContain(algebraicToSq('e3'));
      expect(e4Moves).toContain(algebraicToSq('e5'));

      // Pawn on e2 cannot jump 2 squares to e4, nor retreat onto e1 (occupied by King)
      const e2Moves = legalMovesFrom(state, algebraicToSq('e2')).map((m) => m.to);
      expect(e2Moves).toContain(algebraicToSq('e3'));
      expect(e2Moves).not.toContain(algebraicToSq('e4'));
      expect(e2Moves).not.toContain(algebraicToSq('e1'));
    });
  });

  describe('Rook skills', () => {
    it('rook_pierce: captures through 1 ally, delivers check through 1 ally, loses castling', () => {
      // White Rook a1, White Pawn a3, Black King a7, Black Knight d1 (with White Pawn c1 in between)
      const state = parseFen('4k3/p7/8/8/8/P7/8/R1PnK2R w KQ - 0 1', {
        ...DEFAULT_LOADOUT,
        R: 'rook_pierce',
      });
      const a1Moves = legalMovesFrom(state, algebraicToSq('a1'));
      // Can capture a7 through ally a3, and d1 through ally c1
      expect(a1Moves.some((m) => m.kind === 'capture' && m.to === algebraicToSq('a7'))).toBe(true);
      expect(a1Moves.some((m) => m.kind === 'capture' && m.to === algebraicToSq('d1'))).toBe(true);
      // Cannot move to empty square a4 behind ally a3
      expect(a1Moves.some((m) => m.to === algebraicToSq('a4'))).toBe(false);
      // Loses castling
      const kingMoves = legalMovesFrom(state, algebraicToSq('e1'));
      expect(kingMoves.some((m) => m.kind === 'castle')).toBe(false);

      // Piercing check test: White Rook e1, White Pawn e3, Black King e8
      const checkState = parseFen('4k3/8/8/8/8/4P3/8/4R1K1 b - - 0 1', {
        ...DEFAULT_LOADOUT,
        R: 'rook_pierce',
      });
      expect(isInCheck(checkState, 'b')).toBe(true);
    });

    it('rook_guard: orthogonal max range 4, can step 1 diagonally to empty, loses castling', () => {
      const state = parseFen('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', {
        ...DEFAULT_LOADOUT,
        R: 'rook_guard',
      });
      const a1Moves = legalMovesFrom(state, algebraicToSq('a1')).map((m) => m.to);
      expect(a1Moves).toContain(algebraicToSq('a5')); // distance 4
      expect(a1Moves).not.toContain(algebraicToSq('a6')); // distance 5 blocked
      expect(a1Moves).toContain(algebraicToSq('b2')); // 1-square diagonal empty
      // Loses castling
      expect(legalMovesFrom(state, algebraicToSq('e1')).some((m) => m.kind === 'castle')).toBe(
        false,
      );
    });
  });

  describe('Bishop skills', () => {
    it('bishop_switch: swaps with ally on diagonal (<=5), enters 2-move cooldown', () => {
      const state = parseFen('4k3/8/8/8/4N3/8/8/1B2K3 w - - 0 1', {
        ...DEFAULT_LOADOUT,
        B: 'bishop_switch',
      });
      const swapMove = legalMovesFrom(state, algebraicToSq('b1')).find(
        (m) => m.kind === 'swap' && m.to === algebraicToSq('e4'),
      );
      expect(swapMove).toBeDefined();

      let next = applyMove(state, swapMove!);
      expect(next.board[algebraicToSq('e4')]?.type).toBe('B');
      expect(next.board[algebraicToSq('e4')]?.cooldown).toBe(2);
      expect(next.board[algebraicToSq('b1')]?.type).toBe('N');

      // Black moves
      next = applyMove(next, legalMovesFrom(next, algebraicToSq('e8'))[0]);
      // White Bishop on e4 cannot swap while on cooldown
      expect(legalMovesFrom(next, algebraicToSq('e4')).some((m) => m.kind === 'swap')).toBe(false);

      // Move Bishop 1st time -> cooldown becomes 1
      const bMove1 = legalMovesFrom(next, algebraicToSq('e4')).find(
        (m) => m.to === algebraicToSq('d3'),
      )!;
      next = applyMove(next, bMove1);
      expect(next.board[algebraicToSq('d3')]?.cooldown).toBe(1);

      // Black moves
      next = applyMove(next, legalMoves(next)[0]);
      // Move Bishop 2nd time -> cooldown becomes 0
      const bMove2 = legalMovesFrom(next, algebraicToSq('d3')).find(
        (m) => m.to === algebraicToSq('c2'),
      )!;
      next = applyMove(next, bMove2);
      expect(next.board[algebraicToSq('c2')]?.cooldown).toBe(0);
    });

    it('bishop_slip: steps 1 orthogonally once per game, diagonal max range 4', () => {
      const state = parseFen('4k3/8/8/8/8/8/8/B3K3 w - - 0 1', {
        ...DEFAULT_LOADOUT,
        B: 'bishop_slip',
      });
      const a1Moves = legalMovesFrom(state, algebraicToSq('a1')).map((m) => m.to);
      expect(a1Moves).toContain(algebraicToSq('e5')); // diag 4
      expect(a1Moves).not.toContain(algebraicToSq('f6')); // diag 5 blocked
      expect(a1Moves).toContain(algebraicToSq('a2')); // orthogonal slip

      const slipMove = legalMovesFrom(state, algebraicToSq('a1')).find(
        (m) => m.to === algebraicToSq('a2'),
      )!;
      let next = applyMove(state, slipMove);
      expect(next.usedOnceSkills.w).toContain('bishop_slip');

      next = applyMove(next, legalMoves(next)[0]);
      // Cannot slip orthogonally a second time
      const a2Moves = legalMovesFrom(next, algebraicToSq('a2')).map((m) => m.to);
      expect(a2Moves).not.toContain(algebraicToSq('a3'));
      expect(a2Moves).not.toContain(algebraicToSq('b2'));
    });
  });

  describe('Knight skills', () => {
    it('knight_lancer: leaps (2,0) orthogonally over pieces and (2,1), can check, cannot capture Queen', () => {
      // White Knight on e4, blocking White Pawn on e5, Black Rook on e6, Black Queen on d6
      const state = parseFen('4k3/8/3qr3/4P3/4N3/8/8/4K3 w - - 0 1', {
        ...DEFAULT_LOADOUT,
        N: 'knight_lancer',
      });
      const nMoves = legalMovesFrom(state, algebraicToSq('e4'));
      // Can leap over own Pawn on e5 to capture Black Rook on e6!
      expect(nMoves.some((m) => m.kind === 'capture' && m.to === algebraicToSq('e6'))).toBe(true);
      // Can leap orthogonally 2 squares to empty squares c4, g4, e2
      expect(nMoves.some((m) => m.kind === 'normal' && m.to === algebraicToSq('c4'))).toBe(true);
      expect(nMoves.some((m) => m.kind === 'normal' && m.to === algebraicToSq('g4'))).toBe(true);
      expect(nMoves.some((m) => m.kind === 'normal' && m.to === algebraicToSq('e2'))).toBe(true);
      // Tradeoff: cannot capture Black Queen on d6
      expect(nMoves.some((m) => m.to === algebraicToSq('d6'))).toBe(false);

      // Can deliver check via (2,0) orthogonal leap!
      const checkState = parseFen('4k3/8/4N3/8/8/8/8/4K3 b - - 0 1', {
        ...DEFAULT_LOADOUT,
        N: 'knight_lancer',
      });
      expect(isInCheck(checkState, 'b')).toBe(true);
    });

    it('knight_leap: leaps (3,1) and (2,1), cannot deliver check or capture King', () => {
      const state = parseFen('4k3/8/5N2/8/8/8/8/4K3 b - - 0 1', {
        ...DEFAULT_LOADOUT,
        N: 'knight_leap',
      });
      // Knight on f6 is (2,1) from e8, but knight_leap cannot check
      expect(isInCheck(state, 'b')).toBe(false);

      // Check (3,1) leap from d4 -> g5, a3, e7, c1, etc.
      const leapState = parseFen('7k/8/8/8/3N4/8/8/4K3 w - - 0 1', {
        ...DEFAULT_LOADOUT,
        N: 'knight_leap',
      });
      const targets = legalMovesFrom(leapState, algebraicToSq('d4')).map((m) => m.to);
      expect(targets).toContain(algebraicToSq('g5')); // (+1, +3)
      expect(targets).toContain(algebraicToSq('e7')); // (+3, +1)
      expect(targets).toContain(algebraicToSq('f5')); // standard (+1, +2)
    });
  });

  describe('Queen skills', () => {
    it('queen_guard: swaps with King when in check, max range 4', () => {
      const state = parseFen('4r2k/8/8/8/8/8/8/Q3K3 w - - 0 1', {
        ...DEFAULT_LOADOUT,
        Q: 'queen_guard',
      });
      expect(isInCheck(state, 'w')).toBe(true);
      const qMoves = legalMovesFrom(state, algebraicToSq('a1'));
      const swap = qMoves.find((m) => m.kind === 'swap' && m.to === algebraicToSq('e1'));
      expect(swap).toBeDefined();

      const next = applyMove(state, swap!);
      expect(next.board[algebraicToSq('a1')]?.type).toBe('K');
      expect(next.board[algebraicToSq('e1')]?.type).toBe('Q');
      expect(isInCheck(next, 'w')).toBe(false);
    });

    it('queen_aura: locked for first 5 turns, immune to enemy Pawns, max range 5', () => {
      // Turn 3: Queen cannot move
      const earlyState = parseFen('4k3/8/8/3p4/4Q3/8/8/4K3 w - - 0 3', {
        ...DEFAULT_LOADOUT,
        Q: 'queen_aura',
      });
      expect(legalMovesFrom(earlyState, algebraicToSq('e4'))).toHaveLength(0);

      // Turn 6: Queen can move up to 5 squares; Black Pawn on d5 cannot capture White Queen on e4
      const turn6Black = parseFen('4k3/8/8/3p4/4Q3/8/8/4K3 b - - 0 6', {
        ...DEFAULT_LOADOUT,
        Q: 'queen_aura',
      });
      const pawnMoves = legalMovesFrom(turn6Black, algebraicToSq('d5'));
      expect(pawnMoves.some((m) => m.to === algebraicToSq('e4'))).toBe(false);

      const turn6White = parseFen('4k3/8/8/8/8/8/8/Q3K3 w - - 0 6', {
        ...DEFAULT_LOADOUT,
        Q: 'queen_aura',
      });
      const qTargets = legalMovesFrom(turn6White, algebraicToSq('a1')).map((m) => m.to);
      expect(qTargets).toContain(algebraicToSq('a6')); // dist 5
      expect(qTargets).not.toContain(algebraicToSq('a7')); // dist 6 blocked
    });
  });

  describe('King skills', () => {
    it('king_awakening: awakens after losing P, R, N, B, Q, but is temporarily disabled while in check', () => {
      const base = parseFen('7k/8/8/8/3K4/8/8/8 w - - 0 20', {
        ...DEFAULT_LOADOUT,
        K: 'king_awakening',
      });
      expect(isKingAwakened(base, 'w')).toBe(false);
      // Not awakened -> only 1-square king moves (8 squares)
      expect(legalMovesFrom(base, algebraicToSq('d4'))).toHaveLength(8);

      const awakened = {
        ...base,
        lostPieces: { w: ['P', 'R', 'N', 'B', 'Q'] as ('P' | 'R' | 'N' | 'B' | 'Q')[], b: [] },
      };
      expect(isKingAwakened(awakened, 'w')).toBe(true);
      const targets = legalMovesFrom(awakened, algebraicToSq('d4')).map((m) => m.to);
      expect(targets).toContain(algebraicToSq('d6')); // ortho dist 2
      expect(targets).toContain(algebraicToSq('f6')); // diag dist 2
      expect(targets).toContain(algebraicToSq('e6')); // L-shape (2,1)
      expect(targets).not.toContain(algebraicToSq('d7')); // dist 3 blocked

      // While in check (Black Rook on d8 checking White King on d4), awakening is temporarily disabled
      const inCheckAwakened = {
        ...parseFen('3r3k/8/8/8/3K4/8/8/8 w - - 0 20', {
          ...DEFAULT_LOADOUT,
          K: 'king_awakening',
        }),
        lostPieces: { w: ['P', 'R', 'N', 'B', 'Q'] as ('P' | 'R' | 'N' | 'B' | 'Q')[], b: [] },
      };
      expect(isInCheck(inCheckAwakened, 'w')).toBe(true);
      const escapeTargets = legalMovesFrom(inCheckAwakened, algebraicToSq('d4')).map((m) => m.to);
      expect(escapeTargets).toContain(algebraicToSq('e4')); // 1-square escape allowed
      expect(escapeTargets).not.toContain(algebraicToSq('f4')); // 2-square slide disabled in check
      expect(escapeTargets).not.toContain(algebraicToSq('e6')); // L-jump disabled in check
    });

    it('king_domain: blocks enemy moves into 1-square Chebyshev radius, allows distance >= 2 and remote check', () => {
      // White King on e1 with king_domain (radius 1: blocks d1, d2, e2, f2, f1)
      const state = parseFen('r6k/8/8/8/8/8/r7/4K3 b - - 0 1', {
        ...DEFAULT_LOADOUT,
        K: 'king_domain',
      });
      // Rook on a2: c2 (dist 2) is ALLOWED, d2/e2/f2 (dist 1) are BLOCKED
      const a2Targets = legalMovesFrom(state, algebraicToSq('a2')).map((m) => m.to);
      expect(a2Targets).toContain(algebraicToSq('c2')); // dist 2 -> allowed
      expect(a2Targets).not.toContain(algebraicToSq('d2')); // dist 1 -> blocked
      expect(a2Targets).not.toContain(algebraicToSq('e2')); // dist 1 -> blocked

      // Rook on a8 CAN move to e8 to deliver remote check
      const a8Targets = legalMovesFrom(state, algebraicToSq('a8')).map((m) => m.to);
      expect(a8Targets).toContain(algebraicToSq('e8'));
    });
  });
});
