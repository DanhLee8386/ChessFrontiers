import { ORTHOGONAL_DIRS } from '../../board.js';
import { SkillDef } from '../../types.js';
import { registerSkill } from '../registry.js';

export const rookDefaultSkill: SkillDef = {
  id: 'rook_default',
  piece: 'R',
  isDefault: true,

  generateMoves({ state, from, piece, helpers }) {
    return helpers.slidingMoves(state, from, piece, ORTHOGONAL_DIRS);
  },

  attacks({ state, from, helpers }) {
    return helpers.slidingAttacks(state, from, ORTHOGONAL_DIRS);
  },
};

registerSkill(rookDefaultSkill);
