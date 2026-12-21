import { Move, PromoPieceType, SkillDef, Sq } from '../../types.js';
import { registerSkill } from '../registry.js';

const PROMOS: readonly PromoPieceType[] = ['Q', 'R', 'B', 'N'];

export const pawnDefaultSkill: SkillDef = {
  id: 'pawn_default',
  piece: 'P',
  isDefault: true,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = [];
    const [rank, file] = helpers.sqToRC(from);
    const dir = piece.color === 'w' ? 1 : -1;
    const startRank = piece.color === 'w' ? 1 : 6;
    const promoRank = piece.color === 'w' ? 7 : 0;

    // Forward 1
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
          // Forward 2 from starting rank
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

    // Diagonal captures & en passant
    for (const df of [-1, 1]) {
      const f1 = file + df;
      if (!helpers.inBounds(r1, f1)) continue;
      const sqCap = helpers.rcToSq(r1, f1);
      const target = helpers.at(state, sqCap);
      if (target && target.color !== piece.color) {
        if (helpers.canPieceCapture(state, piece, target)) {
          if (r1 === promoRank) {
            for (const promo of PROMOS) {
              moves.push({ kind: 'promotion', from, to: sqCap, promo, isCapture: true });
            }
          } else {
            moves.push({ kind: 'capture', from, to: sqCap });
          }
        }
      } else if (state.epSquare !== null && sqCap === state.epSquare) {
        const capturedSq = helpers.rcToSq(rank, f1);
        const epTarget = helpers.at(state, capturedSq);
        if (epTarget && epTarget.color !== piece.color && epTarget.type === 'P') {
          if (helpers.canPieceCapture(state, piece, epTarget)) {
            moves.push({ kind: 'enPassant', from, to: sqCap, captured: capturedSq });
          }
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

registerSkill(pawnDefaultSkill);
