import { findKing, opposite } from './board.js';
import { computePositionHash } from './hash.js';
import { getSkill } from './skills/registry.js';
import { GameState, Move, Piece } from './types.js';

export function movesEqual(a: Move, b: Move): boolean {
  if (a.kind !== b.kind || a.from !== b.from || a.to !== b.to) return false;
  if (a.kind === 'promotion' && b.kind === 'promotion') {
    return a.promo === b.promo;
  }
  if (a.kind === 'castle' && b.kind === 'castle') {
    return a.side === b.side;
  }
  if (a.kind === 'enPassant' && b.kind === 'enPassant') {
    return a.captured === b.captured;
  }
  return true;
}

export function applyMoveUnsafe(state: GameState, move: Move, computeHash = true): GameState {
  const board = state.board.slice();
  const castling = { ...state.castling };
  const lostPieces = {
    w: state.lostPieces.w.slice(),
    b: state.lostPieces.b.slice(),
  };
  const usedOnceSkills = {
    w: state.usedOnceSkills.w.slice(),
    b: state.usedOnceSkills.b.slice(),
  };

  const moving = board[move.from];
  if (!moving) {
    throw new Error(`No piece at square ${move.from}`);
  }

  let isCapture = false;
  let epSquare: number | null = null;
  let movedPiece: Piece = { ...moving, moved: true };

  switch (move.kind) {
    case 'normal': {
      board[move.from] = null;
      board[move.to] = movedPiece;
      if (moving.type === 'P' && Math.abs(move.to - move.from) === 16) {
        epSquare = (move.from + move.to) >> 1;
      }
      break;
    }

    case 'capture': {
      const target = board[move.to];
      if (target) {
        isCapture = true;
        lostPieces[target.color].push(target.type);
      }
      board[move.from] = null;
      board[move.to] = movedPiece;
      break;
    }

    case 'enPassant': {
      const captured = board[move.captured];
      if (captured) {
        isCapture = true;
        lostPieces[captured.color].push(captured.type);
      }
      board[move.captured] = null;
      board[move.from] = null;
      board[move.to] = movedPiece;
      break;
    }

    case 'promotion': {
      const target = board[move.to];
      if (target) {
        isCapture = true;
        lostPieces[target.color].push(target.type);
      }
      movedPiece = {
        ...moving,
        type: move.promo,
        moved: true,
      };
      board[move.from] = null;
      board[move.to] = movedPiece;
      break;
    }

    case 'castle': {
      const rankOffset = moving.color === 'w' ? 0 : 56;
      const rookFrom = move.side === 'k' ? rankOffset + 7 : rankOffset + 0;
      const rookTo = move.side === 'k' ? rankOffset + 5 : rankOffset + 3;
      const rook = board[rookFrom];
      board[move.from] = null;
      board[move.to] = movedPiece;
      if (rook) {
        board[rookFrom] = null;
        board[rookTo] = { ...rook, moved: true };
      }
      break;
    }

    case 'crown': {
      const target = board[move.to];
      if (target) {
        isCapture = true;
        lostPieces[target.color].push(target.type);
      }
      const oldKingSq = findKing(state, moving.color);
      board[move.from] = null;
      movedPiece = { ...moving, type: 'K', moved: true };
      board[move.to] = movedPiece;
      if (oldKingSq !== null) {
        const oldKing = board[oldKingSq];
        if (oldKing) {
          board[oldKingSq] = { ...oldKing, type: 'P', moved: true };
        }
      }
      if (!usedOnceSkills[moving.color].includes('pawn_crown')) {
        usedOnceSkills[moving.color].push('pawn_crown');
      }
      break;
    }

    case 'swap': {
      const ally = board[move.to];
      if (!ally) {
        throw new Error(`Swap target at ${move.to} is empty`);
      }
      board[move.to] = movedPiece;
      board[move.from] = { ...ally, moved: true };
      break;
    }
  }

  // Update castling rights
  const swappedTarget = move.kind === 'swap' ? state.board[move.to] : null;
  if (moving.type === 'K' || move.kind === 'crown' || swappedTarget?.type === 'K') {
    if (moving.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (move.from === 0 || move.to === 0) castling.wQ = false;
  if (move.from === 7 || move.to === 7) castling.wK = false;
  if (move.from === 56 || move.to === 56) castling.bQ = false;
  if (move.from === 63 || move.to === 63) castling.bK = false;

  const halfmoveClock = moving.type === 'P' || isCapture ? 0 : state.halfmoveClock + 1;
  const fullmove = state.turn === 'b' ? state.fullmove + 1 : state.fullmove;

  let nextState: GameState = {
    board,
    turn: opposite(state.turn),
    loadouts: state.loadouts,
    castling,
    epSquare,
    halfmoveClock,
    fullmove,
    usedOnceSkills,
    lostPieces,
    positionHistory: state.positionHistory,
    rulesetVersion: state.rulesetVersion,
  };

  // Run skill-specific post-apply hook (e.g. invisibility, cooldown, once-per-game tracking)
  const movingSkill = getSkill(state.loadouts[moving.color][moving.type]);
  if (movingSkill.onApply) {
    nextState = movingSkill.onApply(nextState, move, movedPiece);
  }

  if (computeHash) {
    const hash = computePositionHash(nextState);
    nextState = {
      ...nextState,
      positionHistory: [...state.positionHistory, hash],
    };
  }

  return nextState;
}
