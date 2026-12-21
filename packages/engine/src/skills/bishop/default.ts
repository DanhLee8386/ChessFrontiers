import { DIAGONAL_DIRS } from '../../board.js';
import { SkillDef } from '../../types.js';
import { registerSkill } from '../registry.js';

export const bishopDefaultSkill: SkillDef = {
  id: 'bishop_default',
  piece: 'B',
  isDefault: true,

  generateMoves({ state, from, piece, helpers }) {
    return helpers.slidingMoves(state, from, piece, DIAGONAL_DIRS);
  },

  attacks({ state, from, helpers }) {
    return helpers.slidingAttacks(state, from, DIAGONAL_DIRS);
  },
};

registerSkill(bishopDefaultSkill);
