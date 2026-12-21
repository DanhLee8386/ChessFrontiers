import { ALL_DIRS } from '../../board.js';
import { SkillDef } from '../../types.js';
import { registerSkill } from '../registry.js';

export const queenDefaultSkill: SkillDef = {
  id: 'queen_default',
  piece: 'Q',
  isDefault: true,

  generateMoves({ state, from, piece, helpers }) {
    return helpers.slidingMoves(state, from, piece, ALL_DIRS);
  },

  attacks({ state, from, helpers }) {
    return helpers.slidingAttacks(state, from, ALL_DIRS);
  },
};

registerSkill(queenDefaultSkill);
