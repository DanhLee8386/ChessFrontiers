import { applyMoveUnsafe, movesEqual } from './apply.js';
import { isInCheck, isSquareAttacked } from './attacks.js';
import { boardHelpers, opposite } from './board.js';
import { getSkill } from './skills/registry.js';
import { GameState, Move, PieceType, Sq } from './types.js';

const ALL_PIECE_TYPES: readonly PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];

function generateCastlingMoves(state: GameState, kingSq: Sq): Move[] {
  const color = state.turn;
  const king = state.board[kingSq];
  if (!king || king.color !== color || king.type !== 'K') return [];

  // Castling is only allowed when both King and Rook use default skills
  const kingSkill = getSkill(state.loadouts[color].K);
  const rookSkill = getSkill(state.loadouts[color].R);
  if (!kingSkill.isDefault || !rookSkill.isDefault) return [];
  if (kingSkill.blocksCastling || rookSkill.blocksCastling) return [];

  const rankOffset = color === 'w' ? 0 : 56;
  if (kingSq !== rankOffset + 4) return [];

  const enemy = opposite(color);
  if (isSquareAttacked(state, kingSq, enemy, true)) return [];

  const moves: Move[] = [];

  // Kingside
  const canK = color === 'w' ? state.castling.wK : state.castling.bK;
  if (canK) {
    const rook = state.board[rankOffset + 7];
    if (
      rook &&
      rook.color === color &&
      rook.type === 'R' &&
      state.board[rankOffset + 5] === null &&
      state.board[rankOffset + 6] === null &&
      !isSquareAttacked(state, rankOffset + 5, enemy, true) &&
      !isSquareAttacked(state, rankOffset + 6, enemy, true)
    ) {
      moves.push({ kind: 'castle', from: kingSq, to: rankOffset + 6, side: 'k' });
    }
  }

  // Queenside
  const canQ = color === 'w' ? state.castling.wQ : state.castling.bQ;
  if (canQ) {
    const rook = state.board[rankOffset + 0];
    if (
      rook &&
      rook.color === color &&
      rook.type === 'R' &&
      state.board[rankOffset + 1] === null &&
      state.board[rankOffset + 2] === null &&
      state.board[rankOffset + 3] === null &&
      !isSquareAttacked(state, rankOffset + 3, enemy, true) &&
      !isSquareAttacked(state, rankOffset + 2, enemy, true)
    ) {
      moves.push({ kind: 'castle', from: kingSq, to: rankOffset + 2, side: 'q' });
    }
  }

  return moves;
}

function isBlockedByEnemySkill(state: GameState, move: Move): boolean {
  const enemy = opposite(state.turn);
  const enemyLoadout = state.loadouts[enemy];
  for (const pt of ALL_PIECE_TYPES) {
    const skill = getSkill(enemyLoadout[pt]);
    if (skill.blocksEnemyMove && skill.blocksEnemyMove(state, move, enemy)) {
      return true;
    }
  }
  return false;
}

export function pseudoLegalMoves(state: GameState): Move[] {
  const moves: Move[] = [];
  const color = state.turn;
  const loadout = state.loadouts[color];

  for (let from = 0; from < 64; from++) {
    const piece = state.board[from];
    if (!piece || piece.color !== color) continue;
    const skill = getSkill(loadout[piece.type]);
    const pieceMoves = skill.generateMoves({ state, from, piece, helpers: boardHelpers });
    for (const m of pieceMoves) moves.push(m);
    if (piece.type === 'K') {
      const castles = generateCastlingMoves(state, from);
      for (const c of castles) moves.push(c);
    }
  }

  return moves;
}

export function legalMoves(state: GameState): Move[] {
  const pseudo = pseudoLegalMoves(state);
  const legal: Move[] = [];
  const color = state.turn;

  for (const move of pseudo) {
    if (isBlockedByEnemySkill(state, move)) continue;
    const next = applyMoveUnsafe(state, move, false);
    if (!isInCheck(next, color)) {
      legal.push(move);
    }
  }

  return legal;
}

export function legalMovesFrom(state: GameState, from: Sq): Move[] {
  const piece = state.board[from];
  if (!piece || piece.color !== state.turn) return [];

  const color = state.turn;
  const skill = getSkill(state.loadouts[color][piece.type]);
  const pseudo = skill.generateMoves({ state, from, piece, helpers: boardHelpers });
  if (piece.type === 'K') {
    pseudo.push(...generateCastlingMoves(state, from));
  }

  const legal: Move[] = [];
  for (const move of pseudo) {
    if (isBlockedByEnemySkill(state, move)) continue;
    const next = applyMoveUnsafe(state, move, false);
    if (!isInCheck(next, color)) {
      legal.push(move);
    }
  }

  return legal;
}

export function applyMove(state: GameState, move: Move): GameState {
  const candidates = legalMovesFrom(state, move.from);
  const matched = candidates.find((m) => movesEqual(m, move));
  if (!matched) {
    throw new Error(`Illegal move: ${JSON.stringify(move)}`);
  }
  return applyMoveUnsafe(state, matched, true);
}
