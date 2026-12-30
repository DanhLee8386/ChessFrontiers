import { applyMoveUnsafe } from './apply.js';
import { isInCheck } from './attacks.js';
import { sqToRC } from './board.js';
import { legalMoves } from './moveGen.js';
import { isKingAwakened } from './skills/king/awakening.js';
import { SKILL_BALANCE } from './skills/balance.js';
import { Color, GameState, Move, PieceType } from './types.js';

export type AiDifficulty = 'easy' | 'medium' | 'hard';

const PIECE_VALUES: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20_000,
};

const CENTER_BONUS = [
  0, 2, 4, 5, 5, 4, 2, 0,
  2, 6, 8, 10, 10, 8, 6, 2,
  4, 8, 14, 18, 18, 14, 8, 4,
  5, 10, 18, 24, 24, 18, 10, 5,
  5, 10, 18, 24, 24, 18, 10, 5,
  4, 8, 14, 18, 18, 14, 8, 4,
  2, 6, 8, 10, 10, 8, 6, 2,
  0, 2, 4, 5, 5, 4, 2, 0,
];

/**
 * Positive score favors White; negative score favors Black.
 */
export function evaluateState(state: GameState): number {
  let score = 0;

  for (let sq = 0; sq < 64; sq++) {
    const p = state.board[sq];
    if (!p) continue;
    const sign = p.color === 'w' ? 1 : -1;
    let val = PIECE_VALUES[p.type];

    // Positional center & pawn advancement bonus
    if (p.type === 'P') {
      const [rank] = sqToRC(sq);
      const advance = p.color === 'w' ? rank : 7 - rank;
      val += advance * 8 + (CENTER_BONUS[sq] >> 1);
    } else if (p.type !== 'K') {
      val += CENTER_BONUS[sq];
    }

    // Skill-aware modifiers
    if (p.type === 'N' && state.loadouts[p.color].N === 'knight_lancer') val += 20;
    if (p.type === 'Q' && state.loadouts[p.color].Q === 'queen_aura') {
      if (state.fullmove <= SKILL_BALANCE.QUEEN_AURA_LOCK_TURNS) {
        val -= 120;
      } else {
        val += 30;
      }
    }

    score += sign * val;
  }

  // King awakening bonus
  if (state.loadouts.w.K === 'king_awakening' && isKingAwakened(state, 'w')) score += 220;
  if (state.loadouts.b.K === 'king_awakening' && isKingAwakened(state, 'b')) score -= 220;

  return score;
}

function movePriority(state: GameState, move: Move): number {
  let score = 0;
  if (move.kind === 'promotion') score += 800 + PIECE_VALUES[move.promo];
  if (move.kind === 'crown') score += 700;
  if (move.kind === 'swap') score += 120;
  if (move.kind === 'capture' || move.kind === 'enPassant') {
    const attacker = state.board[move.from];
    const target = state.board[move.to];
    const victimVal = target ? PIECE_VALUES[target.type] : 100;
    const attackerVal = attacker ? PIECE_VALUES[attacker.type] : 100;
    score += 500 + victimVal * 10 - attackerVal;
  }
  return score;
}

function negamax(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  colorSign: number,
): number {
  const moves = legalMoves(state);
  if (moves.length === 0) {
    if (isInCheck(state, state.turn)) {
      // Prefer faster checkmates
      return -100_000 - depth * 100;
    }
    return 0; // Stalemate
  }

  if (depth === 0) {
    return colorSign * evaluateState(state);
  }

  moves.sort((a, b) => movePriority(state, b) - movePriority(state, a));

  let best = -Infinity;
  for (const move of moves) {
    const next = applyMoveUnsafe(state, move, false);
    const val = -negamax(next, depth - 1, -beta, -alpha, -colorSign);
    if (val > best) best = val;
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }
  return best;
}

export interface ChooseMoveOptions {
  difficulty?: AiDifficulty;
  depth?: number;
  seed?: number;
}

export function chooseBestMove(state: GameState, options: ChooseMoveOptions = {}): Move | null {
  const moves = legalMoves(state);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const difficulty = options.difficulty ?? 'medium';
  const depth =
    options.depth ?? (difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3);
  const colorSign = state.turn === 'w' ? 1 : -1;

  moves.sort((a, b) => movePriority(state, b) - movePriority(state, a));

  const scored: { move: Move; score: number }[] = [];
  let alpha = -Infinity;
  const beta = Infinity;

  for (const move of moves) {
    const next = applyMoveUnsafe(state, move, false);
    const score = -negamax(next, depth - 1, -beta, -alpha, -colorSign);
    scored.push({ move, score });
    if (score > alpha) alpha = score;
  }

  scored.sort((a, b) => b.score - a.score);

  // Easy mode adds controlled noise among top 3 moves so beginners can beat it
  if (difficulty === 'easy' && scored.length > 1) {
    const topK = Math.min(3, scored.length);
    const idx =
      options.seed !== undefined
        ? Math.abs(options.seed) % topK
        : Math.floor(Math.random() * topK);
    return scored[idx].move;
  }

  // Tie-break randomly among equally top-scoring moves for variety
  const topScore = scored[0].score;
  const tied = scored.filter((s) => s.score >= topScore - 5);
  const pick =
    options.seed !== undefined
      ? Math.abs(options.seed) % tied.length
      : Math.floor(Math.random() * tied.length);
  return tied[pick].move;
}

export function getAiColorLabel(color: Color): string {
  return color === 'w' ? 'White AI' : 'Black AI';
}
