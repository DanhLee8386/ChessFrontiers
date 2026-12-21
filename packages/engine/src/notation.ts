import { applyMoveUnsafe } from './apply.js';
import { isInCheck } from './attacks.js';
import { sqToAlgebraic, sqToRC } from './board.js';
import { legalMoves } from './moveGen.js';
import { GameState, Move } from './types.js';

export function toNotation(state: GameState, move: Move): string {
  const piece = state.board[move.from];
  if (!piece) return `${sqToAlgebraic(move.from)}-${sqToAlgebraic(move.to)}`;

  let base = '';

  if (move.kind === 'castle') {
    base = move.side === 'k' ? 'O-O' : 'O-O-O';
  } else if (move.kind === 'crown') {
    const [, fromFile] = sqToRC(move.from);
    base = `${String.fromCharCode(97 + fromFile)}x${sqToAlgebraic(move.to)}=K!`;
  } else if (move.kind === 'swap') {
    base = `${piece.type}${sqToAlgebraic(move.from)}<->${sqToAlgebraic(move.to)}`;
  } else {
    const toAlg = sqToAlgebraic(move.to);
    const isCap =
      move.kind === 'capture' ||
      move.kind === 'enPassant' ||
      (move.kind === 'promotion' && state.board[move.to] !== null);

    if (piece.type === 'P') {
      const [, fromFile] = sqToRC(move.from);
      base = isCap ? `${String.fromCharCode(97 + fromFile)}x${toAlg}` : toAlg;
    } else {
      // Disambiguation among same-type pieces that can move to the same square
      const allLegal = legalMoves(state).filter(
        (m) =>
          m.to === move.to &&
          m.from !== move.from &&
          m.kind !== 'castle' &&
          m.kind !== 'swap' &&
          state.board[m.from]?.type === piece.type,
      );
      let disambig = '';
      if (allLegal.length > 0) {
        const [fromRank, fromFile] = sqToRC(move.from);
        const sameFile = allLegal.some((m) => sqToRC(m.from)[1] === fromFile);
        const sameRank = allLegal.some((m) => sqToRC(m.from)[0] === fromRank);
        if (!sameFile) {
          disambig = String.fromCharCode(97 + fromFile);
        } else if (!sameRank) {
          disambig = String(fromRank + 1);
        } else {
          disambig = sqToAlgebraic(move.from);
        }
      }
      base = `${piece.type}${disambig}${isCap ? 'x' : ''}${toAlg}`;
    }

    if (move.kind === 'promotion') {
      base += `=${move.promo}`;
    }
  }

  // Check / Checkmate suffix
  const next = applyMoveUnsafe(state, move, false);
  if (isInCheck(next, next.turn)) {
    const nextMoves = legalMoves(next);
    base += nextMoves.length === 0 ? '#' : '+';
  }

  return base;
}
