import { KNIGHT_OFFSETS } from '../../board.js';
import { Move, SkillDef, Sq } from '../../types.js';
import { registerSkill } from '../registry.js';

// Dabbaba-style 2-square orthogonal leaps (jumps over any piece)
const LANCER_OFFSETS: readonly [number, number][] = [
  [2, 0],
  [-2, 0],
  [0, 2],
  [0, -2],
];

const ALL_LANCER_OFFSETS: readonly [number, number][] = [...KNIGHT_OFFSETS, ...LANCER_OFFSETS];

export const knightLancerSkill: SkillDef = {
  id: 'knight_lancer',
  piece: 'N',
  isDefault: false,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = [];
    const [r0, f0] = helpers.sqToRC(from);
    for (const [dr, df] of ALL_LANCER_OFFSETS) {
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
    for (const [dr, df] of ALL_LANCER_OFFSETS) {
      const r = r0 + dr;
      const f = f0 + df;
      if (helpers.inBounds(r, f)) {
        attacked.push(helpers.rcToSq(r, f));
      }
    }
    return attacked;
  },

  canCapture(_attacker, target) {
    // Tradeoff: cannot capture the enemy Queen
    return target.type !== 'Q';
  },
};

registerSkill(knightLancerSkill);
