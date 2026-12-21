import { ALL_DIRS, findKing, sqToRC } from '../../board.js';
import { Move, SkillDef, Sq } from '../../types.js';
import { SKILL_BALANCE } from '../balance.js';
import { registerSkill } from '../registry.js';

export const kingDomainSkill: SkillDef = {
  id: 'king_domain',
  piece: 'K',
  isDefault: false,
  blocksCastling: true,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = [];
    const [r0, f0] = helpers.sqToRC(from);
    for (const [dr, df] of ALL_DIRS) {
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
    for (const [dr, df] of ALL_DIRS) {
      const r = r0 + dr;
      const f = f0 + df;
      if (helpers.inBounds(r, f)) {
        attacked.push(helpers.rcToSq(r, f));
      }
    }
    return attacked;
  },

  blocksEnemyMove(state, move, ownerColor) {
    const kingSq = findKing(state, ownerColor);
    if (kingSq === null) return false;
    const [rK, fK] = sqToRC(kingSq);
    const [rTo, fTo] = sqToRC(move.to);
    const chebyshev = Math.max(Math.abs(rTo - rK), Math.abs(fTo - fK));
    return chebyshev <= SKILL_BALANCE.KING_DOMAIN_RADIUS;
  },
};

registerSkill(kingDomainSkill);
