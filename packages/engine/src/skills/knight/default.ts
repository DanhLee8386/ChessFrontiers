import { KNIGHT_OFFSETS } from '../../board.js';
import { Move, SkillDef, Sq } from '../../types.js';
import { registerSkill } from '../registry.js';

export const knightDefaultSkill: SkillDef = {
  id: 'knight_default',
  piece: 'N',
  isDefault: true,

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
};

registerSkill(knightDefaultSkill);
