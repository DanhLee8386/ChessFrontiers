import { ALL_DIRS } from '../../board.js';
import { SkillDef } from '../../types.js';
import { SKILL_BALANCE } from '../balance.js';
import { registerSkill } from '../registry.js';

export const queenAuraSkill: SkillDef = {
  id: 'queen_aura',
  piece: 'Q',
  isDefault: false,

  generateMoves({ state, from, piece, helpers }) {
    // Tradeoff: cannot move during the first 5 full turns
    if (state.fullmove <= SKILL_BALANCE.QUEEN_AURA_LOCK_TURNS) {
      return [];
    }
    return helpers.slidingMoves(state, from, piece, ALL_DIRS, SKILL_BALANCE.QUEEN_AURA_MAX_RANGE);
  },

  attacks({ state, from, helpers }) {
    if (state.fullmove <= SKILL_BALANCE.QUEEN_AURA_LOCK_TURNS) {
      return [];
    }
    return helpers.slidingAttacks(state, from, ALL_DIRS, SKILL_BALANCE.QUEEN_AURA_MAX_RANGE);
  },

  canBeCapturedBy(_self, attacker) {
    // Immune to capture by enemy Pawns
    return attacker.type !== 'P';
  },
};

registerSkill(queenAuraSkill);
