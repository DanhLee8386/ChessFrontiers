import { Color, GameState } from './types.js';

export interface SanitizedView {
  state: GameState;
  opponentInvisibleCount: number;
}

/**
 * Masks opponent pieces that are currently invisible (e.g. knight_assassin)
 * so network payloads or local turn views do not leak hidden positions.
 */
export function sanitizeStateForPlayer(state: GameState, viewer: Color): SanitizedView {
  let opponentInvisibleCount = 0;
  const board = state.board.map((piece) => {
    if (piece && piece.color !== viewer && piece.invisible) {
      opponentInvisibleCount++;
      return null;
    }
    return piece;
  });

  return {
    state: {
      ...state,
      board,
    },
    opponentInvisibleCount,
  };
}
