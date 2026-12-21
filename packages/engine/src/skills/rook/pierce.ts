import { ORTHOGONAL_DIRS } from '../../board.js';
import { Move, SkillDef, Sq } from '../../types.js';
import { registerSkill } from '../registry.js';

export const rookPierceSkill: SkillDef = {
  id: 'rook_pierce',
  piece: 'R',
  isDefault: false,
  blocksCastling: true,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = [];
    for (const [dr, df] of ORTHOGONAL_DIRS) {
      const { empty, firstPiece } = helpers.ray(state, from, dr, df);
      for (const to of empty) {
        moves.push({ kind: 'normal', from, to });
      }
      if (!firstPiece) continue;
      if (firstPiece.piece.color !== piece.color) {
        if (helpers.canPieceCapture(state, piece, firstPiece.piece)) {
          moves.push({ kind: 'capture', from, to: firstPiece.sq });
        }
      } else {
        // Pierce through exactly 1 ally piece to capture the first enemy piece behind it
        const behind = helpers.ray(state, firstPiece.sq, dr, df);
        if (behind.firstPiece && behind.firstPiece.piece.color !== piece.color) {
          if (helpers.canPieceCapture(state, piece, behind.firstPiece.piece)) {
            moves.push({ kind: 'capture', from, to: behind.firstPiece.sq });
          }
        }
      }
    }
    return moves;
  },

  attacks({ state, from, piece, helpers }) {
    const attacked: Sq[] = [];
    for (const [dr, df] of ORTHOGONAL_DIRS) {
      const { empty, firstPiece } = helpers.ray(state, from, dr, df);
      for (const sq of empty) attacked.push(sq);
      if (!firstPiece) continue;
      attacked.push(firstPiece.sq);
      if (firstPiece.piece.color === piece.color) {
        // Attacks squares behind the single ally piece up to and including the next piece
        const behind = helpers.ray(state, firstPiece.sq, dr, df);
        for (const sq of behind.empty) attacked.push(sq);
        if (behind.firstPiece) attacked.push(behind.firstPiece.sq);
      }
    }
    return attacked;
  },
};

registerSkill(rookPierceSkill);
