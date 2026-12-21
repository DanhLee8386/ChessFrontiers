import { DIAGONAL_DIRS } from '../../board.js';
import { Move, SkillDef } from '../../types.js';
import { SKILL_BALANCE } from '../balance.js';
import { registerSkill } from '../registry.js';

export const bishopSwitchSkill: SkillDef = {
  id: 'bishop_switch',
  piece: 'B',
  isDefault: false,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = [];
    const maxDist = SKILL_BALANCE.BISHOP_SWITCH_MAX_RANGE;
    const canSwap = (piece.cooldown ?? 0) === 0;

    for (const [dr, df] of DIAGONAL_DIRS) {
      const { empty, firstPiece } = helpers.ray(state, from, dr, df, maxDist);
      for (const to of empty) {
        moves.push({ kind: 'normal', from, to });
      }
      if (!firstPiece) continue;
      if (firstPiece.piece.color !== piece.color) {
        if (helpers.canPieceCapture(state, piece, firstPiece.piece)) {
          moves.push({ kind: 'capture', from, to: firstPiece.sq });
        }
      } else if (canSwap) {
        moves.push({ kind: 'swap', from, to: firstPiece.sq });
      }
    }

    return moves;
  },

  attacks({ state, from, helpers }) {
    return helpers.slidingAttacks(
      state,
      from,
      DIAGONAL_DIRS,
      SKILL_BALANCE.BISHOP_SWITCH_MAX_RANGE,
    );
  },

  onApply(state, move, movedPiece) {
    const board = state.board.slice();
    const current = board[move.to];
    if (!current || current.id !== movedPiece.id) return state;

    if (move.kind === 'swap') {
      board[move.to] = { ...current, cooldown: SKILL_BALANCE.BISHOP_SWITCH_COOLDOWN };
      return { ...state, board };
    }

    const prevCd = current.cooldown ?? 0;
    if (prevCd > 0) {
      board[move.to] = { ...current, cooldown: prevCd - 1 };
      return { ...state, board };
    }

    return state;
  },
};

registerSkill(bishopSwitchSkill);
