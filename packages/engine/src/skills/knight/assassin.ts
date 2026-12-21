import { findKing, KNIGHT_OFFSETS, opposite, rcToSq, sqToRC, inBounds } from '../../board.js';
import { Move, SkillDef, Sq } from '../../types.js';
import { registerSkill } from '../registry.js';

export const knightAssassinSkill: SkillDef = {
  id: 'knight_assassin',
  piece: 'N',
  isDefault: false,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = [];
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

  attacks({ from, helpers }) {
    const attacked: Sq[] = [];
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
    // Tradeoff: cannot capture enemy Queen
    return target.type !== 'Q';
  },

  onApply(state, move, movedPiece) {
    const board = state.board.slice();
    const current = board[move.to];
    if (!current || current.id !== movedPiece.id) return state;

    if (move.kind === 'normal') {
      // Check if this move delivers check to the enemy king — if so, reveal!
      const enemyKingSq = findKing(state, opposite(movedPiece.color));
      let givesCheck = false;
      if (enemyKingSq !== null) {
        const [r0, f0] = sqToRC(move.to);
        for (const [dr, df] of KNIGHT_OFFSETS) {
          const r = r0 + dr;
          const f = f0 + df;
          if (inBounds(r, f) && rcToSq(r, f) === enemyKingSq) {
            givesCheck = true;
            break;
          }
        }
      }
      board[move.to] = { ...current, invisible: !givesCheck };
      return { ...state, board };
    }

    // Capturing reveals the knight
    if (current.invisible) {
      board[move.to] = { ...current, invisible: false };
      return { ...state, board };
    }

    return state;
  },
};

registerSkill(knightAssassinSkill);
