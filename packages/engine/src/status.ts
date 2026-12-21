import { isInCheck } from './attacks.js';
import { opposite } from './board.js';
import { legalMoves } from './moveGen.js';
import { GameState, GameStatus } from './types.js';

function isInsufficientMaterial(state: GameState): boolean {
  // Rule 2.4: Insufficient material is strictly King vs King
  for (let sq = 0; sq < 64; sq++) {
    const p = state.board[sq];
    if (p && p.type !== 'K') {
      return false;
    }
  }
  return true;
}

function isThreefoldRepetition(state: GameState): boolean {
  const len = state.positionHistory.length;
  if (len < 3) return false;
  const current = state.positionHistory[len - 1];
  let count = 0;
  for (let i = 0; i < len; i++) {
    if (state.positionHistory[i] === current) {
      count++;
      if (count >= 3) return true;
    }
  }
  return false;
}

export function getStatus(state: GameState): GameStatus {
  const moves = legalMoves(state);
  if (moves.length === 0) {
    if (isInCheck(state, state.turn)) {
      return { state: 'checkmate', winner: opposite(state.turn) };
    }
    return { state: 'draw', reason: 'stalemate' };
  }

  if (state.halfmoveClock >= 100) {
    return { state: 'draw', reason: 'fifty' };
  }

  if (isThreefoldRepetition(state)) {
    return { state: 'draw', reason: 'repetition' };
  }

  if (isInsufficientMaterial(state)) {
    return { state: 'draw', reason: 'insufficient' };
  }

  return { state: 'playing' };
}
