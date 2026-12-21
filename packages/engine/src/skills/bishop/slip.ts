import { DIAGONAL_DIRS, ORTHOGONAL_DIRS, sqToRC } from '../../board.js';
import { Move, SkillDef } from '../../types.js';
import { SKILL_BALANCE } from '../balance.js';
import { registerSkill } from '../registry.js';

export const bishopSlipSkill: SkillDef = {
  id: 'bishop_slip',
  piece: 'B',
  isDefault: false,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = helpers.slidingMoves(
      state,
      from,
      piece,
      DIAGONAL_DIRS,
      SKILL_BALANCE.BISHOP_SLIP_MAX_RANGE,
    );

    if (!helpers.hasUsedOnceSkill(state, piece.color, 'bishop_slip')) {
      const [r0, f0] = helpers.sqToRC(from);
      for (const [dr, df] of ORTHOGONAL_DIRS) {
        const r = r0 + dr;
        const f = f0 + df;
        if (!helpers.inBounds(r, f)) continue;
        const to = helpers.rcToSq(r, f);
        if (helpers.isEmpty(state, to)) {
          moves.push({ kind: 'normal', from, to });
        }
      }
    }

    return moves;
  },

  attacks({ state, from, helpers }) {
    return helpers.slidingAttacks(
      state,
      from,
      DIAGONAL_DIRS,
      SKILL_BALANCE.BISHOP_SLIP_MAX_RANGE,
    );
  },

  onApply(state, move, movedPiece) {
    if (move.kind !== 'normal') return state;
    const [r0, f0] = sqToRC(move.from);
    const [r1, f1] = sqToRC(move.to);
    const isOrthogonal = r0 === r1 || f0 === f1;
    if (!isOrthogonal) return state;

    const color = movedPiece.color;
    if (state.usedOnceSkills[color].includes('bishop_slip')) return state;
    return {
      ...state,
      usedOnceSkills: {
        ...state.usedOnceSkills,
        [color]: [...state.usedOnceSkills[color], 'bishop_slip'],
      },
    };
  },
};

registerSkill(bishopSlipSkill);
