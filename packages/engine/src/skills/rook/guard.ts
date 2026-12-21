import { DIAGONAL_DIRS, ORTHOGONAL_DIRS } from '../../board.js';
import { Move, SkillDef } from '../../types.js';
import { SKILL_BALANCE } from '../balance.js';
import { registerSkill } from '../registry.js';

export const rookGuardSkill: SkillDef = {
  id: 'rook_guard',
  piece: 'R',
  isDefault: false,
  blocksCastling: true,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = helpers.slidingMoves(
      state,
      from,
      piece,
      ORTHOGONAL_DIRS,
      SKILL_BALANCE.ROOK_GUARD_MAX_RANGE,
    );

    // Extra: 1-square diagonal step into empty square (non-capturing)
    const [r0, f0] = helpers.sqToRC(from);
    for (const [dr, df] of DIAGONAL_DIRS) {
      const r = r0 + dr;
      const f = f0 + df;
      if (!helpers.inBounds(r, f)) continue;
      const to = helpers.rcToSq(r, f);
      if (helpers.isEmpty(state, to)) {
        moves.push({ kind: 'normal', from, to });
      }
    }

    return moves;
  },

  attacks({ state, from, helpers }) {
    return helpers.slidingAttacks(
      state,
      from,
      ORTHOGONAL_DIRS,
      SKILL_BALANCE.ROOK_GUARD_MAX_RANGE,
    );
  },
};

registerSkill(rookGuardSkill);
