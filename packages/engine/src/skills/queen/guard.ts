import { isInCheck } from '../../attacks.js';
import { ALL_DIRS } from '../../board.js';
import { Move, SkillDef } from '../../types.js';
import { SKILL_BALANCE } from '../balance.js';
import { registerSkill } from '../registry.js';

export const queenGuardSkill: SkillDef = {
  id: 'queen_guard',
  piece: 'Q',
  isDefault: false,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = helpers.slidingMoves(
      state,
      from,
      piece,
      ALL_DIRS,
      SKILL_BALANCE.QUEEN_GUARD_MAX_RANGE,
    );

    // When own King is in check, Queen can swap positions with own King
    if (isInCheck(state, piece.color)) {
      const kingSq = helpers.findKing(state, piece.color);
      if (kingSq !== null) {
        moves.push({ kind: 'swap', from, to: kingSq });
      }
    }

    return moves;
  },

  attacks({ state, from, helpers }) {
    return helpers.slidingAttacks(state, from, ALL_DIRS, SKILL_BALANCE.QUEEN_GUARD_MAX_RANGE);
  },
};

registerSkill(queenGuardSkill);
