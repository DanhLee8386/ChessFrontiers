import { isInCheck } from '../../attacks.js';
import { Move, PromoPieceType, SkillDef, Sq } from '../../types.js';
import { registerSkill } from '../registry.js';

const PROMOS: readonly PromoPieceType[] = ['Q', 'R', 'B', 'N'];

export const pawnCrownSkill: SkillDef = {
  id: 'pawn_crown',
  piece: 'P',
  isDefault: false,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = [];
    const [rank, file] = helpers.sqToRC(from);
    const dir = piece.color === 'w' ? 1 : -1;
    const startRank = piece.color === 'w' ? 1 : 6;
    const promoRank = piece.color === 'w' ? 7 : 0;

    // Forward 1 & 2
    const r1 = rank + dir;
    if (helpers.inBounds(r1, file)) {
      const sq1 = helpers.rcToSq(r1, file);
      if (helpers.isEmpty(state, sq1)) {
        if (r1 === promoRank) {
          for (const promo of PROMOS) {
            moves.push({ kind: 'promotion', from, to: sq1, promo, isCapture: false });
          }
        } else {
          moves.push({ kind: 'normal', from, to: sq1 });
          if (rank === startRank) {
            const r2 = rank + dir * 2;
            const sq2 = helpers.rcToSq(r2, file);
            if (helpers.isEmpty(state, sq2)) {
              moves.push({ kind: 'normal', from, to: sq2 });
            }
          }
        }
      }
    }

    const canCrown =
      !helpers.hasUsedOnceSkill(state, piece.color, 'pawn_crown') && isInCheck(state, piece.color);

    // Diagonal captures (NO en passant tradeoff)
    for (const df of [-1, 1]) {
      const f1 = file + df;
      if (!helpers.inBounds(r1, f1)) continue;
      const sqCap = helpers.rcToSq(r1, f1);
      const target = helpers.at(state, sqCap);
      if (target && target.color !== piece.color && helpers.canPieceCapture(state, piece, target)) {
        if (r1 === promoRank) {
          for (const promo of PROMOS) {
            moves.push({ kind: 'promotion', from, to: sqCap, promo, isCapture: true });
          }
        } else {
          moves.push({ kind: 'capture', from, to: sqCap });
        }
        if (canCrown) {
          moves.push({ kind: 'crown', from, to: sqCap });
        }
      }
    }

    return moves;
  },

  attacks({ from, piece, helpers }) {
    const attacked: Sq[] = [];
    const [rank, file] = helpers.sqToRC(from);
    const r1 = rank + (piece.color === 'w' ? 1 : -1);
    for (const df of [-1, 1]) {
      const f1 = file + df;
      if (helpers.inBounds(r1, f1)) {
        attacked.push(helpers.rcToSq(r1, f1));
      }
    }
    return attacked;
  },
};

registerSkill(pawnCrownSkill);
