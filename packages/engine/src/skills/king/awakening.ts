import { isInCheck } from '../../attacks.js';
import { ALL_DIRS, KNIGHT_OFFSETS } from '../../board.js';
import { Color, GameState, Move, PieceType, SkillDef, Sq } from '../../types.js';
import { SKILL_BALANCE } from '../balance.js';
import { registerSkill } from '../registry.js';

const REQUIRED_LOST_TYPES: readonly PieceType[] = ['P', 'R', 'N', 'B', 'Q'];

export function isKingAwakened(state: GameState, color: Color): boolean {
  const lost = state.lostPieces[color];
  return REQUIRED_LOST_TYPES.every((pt) => lost.includes(pt));
}

export const kingAwakeningSkill: SkillDef = {
  id: 'king_awakening',
  piece: 'K',
  isDefault: false,
  blocksCastling: true,
  canCheck: false,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = [];
    // Temporarily disabled while the King is currently in check
    const awakened = isKingAwakened(state, piece.color) && !isInCheck(state, piece.color);

    if (!awakened) {
      const [r0, f0] = helpers.sqToRC(from);
      for (const [dr, df] of ALL_DIRS) {
        const r = r0 + dr;
        const f = f0 + df;
        if (!helpers.inBounds(r, f)) continue;
        const to = helpers.rcToSq(r, f);
        const target = helpers.at(state, to);
        if (target === null) {
          moves.push({ kind: 'normal', from, to });
        } else if (target.color !== piece.color && helpers.canPieceCapture(state, piece, target)) {
          moves.push({ kind: 'capture', from, to });
        }
      }
      return moves;
    }

    // Awakened: Orthogonal + Diagonal sliding up to range 2, plus Knight L-jumps (range 2)
    moves.push(
      ...helpers.slidingMoves(state, from, piece, ALL_DIRS, SKILL_BALANCE.KING_AWAKENING_RANGE),
    );

    const [r0, f0] = helpers.sqToRC(from);
    for (const [dr, df] of KNIGHT_OFFSETS) {
      const r = r0 + dr;
      const f = f0 + df;
      if (!helpers.inBounds(r, f)) continue;
      const to = helpers.rcToSq(r, f);
      const target = helpers.at(state, to);
      if (target === null) {
        moves.push({ kind: 'normal', from, to });
      } else if (target.color !== piece.color && helpers.canPieceCapture(state, piece, target)) {
        moves.push({ kind: 'capture', from, to });
      }
    }

    return moves;
  },

  attacks({ state, from, piece, helpers }) {
    const attacked: Sq[] = [];
    const awakened = isKingAwakened(state, piece.color);

    if (!awakened) {
      const [r0, f0] = helpers.sqToRC(from);
      for (const [dr, df] of ALL_DIRS) {
        const r = r0 + dr;
        const f = f0 + df;
        if (helpers.inBounds(r, f)) {
          attacked.push(helpers.rcToSq(r, f));
        }
      }
      return attacked;
    }

    attacked.push(
      ...helpers.slidingAttacks(state, from, ALL_DIRS, SKILL_BALANCE.KING_AWAKENING_RANGE),
    );
    const [r0, f0] = helpers.sqToRC(from);
    for (const [dr, df] of KNIGHT_OFFSETS) {
      const r = r0 + dr;
      const f = f0 + df;
      if (helpers.inBounds(r, f)) {
        attacked.push(helpers.rcToSq(r, f));
      }
    }
    return attacked;
  },

  canCapture(_attacker, target) {
    // Cannot check => must never capture enemy King directly
    return target.type !== 'K';
  },
};

registerSkill(kingAwakeningSkill);
