import './skills/index.js';

import { parseFen, STARTING_FEN } from './board.js';
import { computePositionHash } from './hash.js';
import { validateLoadout } from './skills/registry.js';
import { DEFAULT_LOADOUT, GameState, Loadout } from './types.js';

export * from './types.js';
export {
  STARTING_FEN,
  sqToRC,
  rcToSq,
  inBounds,
  opposite,
  sqToAlgebraic,
  algebraicToSq,
  findKing,
  parseFen,
  toFen,
  boardHelpers,
} from './board.js';
export { computePositionHash } from './hash.js';
export { isSquareAttacked, isInCheck } from './attacks.js';
export { applyMoveUnsafe, movesEqual } from './apply.js';
export { pseudoLegalMoves, legalMoves, legalMovesFrom, applyMove } from './moveGen.js';
export { getStatus } from './status.js';
export { toNotation } from './notation.js';
export { registerSkill, getSkill, hasSkill, skillsFor, allSkills, validateLoadout } from './skills/registry.js';
export { SKILL_BALANCE } from './skills/balance.js';
export { isKingAwakened } from './skills/king/awakening.js';
export { sanitizeStateForPlayer } from './fog.js';
export type { SanitizedView } from './fog.js';
export { evaluateState, chooseBestMove } from './ai.js';
export type { AiDifficulty, ChooseMoveOptions } from './ai.js';

export function createGame(
  loadoutW: Loadout = { ...DEFAULT_LOADOUT },
  loadoutB: Loadout = { ...DEFAULT_LOADOUT },
): GameState {
  const valW = validateLoadout(loadoutW);
  if (!valW.ok) {
    throw new Error(`Invalid white loadout: ${valW.errors.join(', ')}`);
  }
  const valB = validateLoadout(loadoutB);
  if (!valB.ok) {
    throw new Error(`Invalid black loadout: ${valB.errors.join(', ')}`);
  }
  const state = parseFen(STARTING_FEN, loadoutW, loadoutB);
  const initialHash = computePositionHash(state);
  return {
    ...state,
    positionHistory: [initialHash],
  };
}

export function serializeState(state: GameState): string {
  return JSON.stringify(state);
}

export function deserializeState(raw: string): GameState {
  return JSON.parse(raw) as GameState;
}
