import { boardHelpers, findKing, opposite } from './board.js';
import { getSkill } from './skills/registry.js';
import { Color, GameState, Sq } from './types.js';

export function isSquareAttacked(
  state: GameState,
  sq: Sq,
  byColor: Color,
  forCheck = false,
): boolean {
  const loadout = state.loadouts[byColor];
  for (let from = 0; from < 64; from++) {
    const piece = state.board[from];
    if (!piece || piece.color !== byColor) continue;
    const skill = getSkill(loadout[piece.type]);
    if (forCheck && skill.canCheck === false) continue;
    const attacked = skill.attacks({ state, from, piece, helpers: boardHelpers });
    if (attacked.includes(sq)) {
      return true;
    }
  }
  return false;
}

export function isInCheck(state: GameState, color: Color): boolean {
  const kingSq = findKing(state, color);
  if (kingSq === null) return true;
  return isSquareAttacked(state, kingSq, opposite(color), true);
}
