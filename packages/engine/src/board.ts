import {
  BoardHelpers,
  CastlingRights,
  Color,
  DEFAULT_LOADOUT,
  GameState,
  Loadout,
  Move,
  Piece,
  PieceType,
  RULESET_VERSION,
  SkillId,
  Sq,
} from './types.js';
import { getSkill } from './skills/registry.js';

export const ORTHOGONAL_DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export const DIAGONAL_DIRS: readonly [number, number][] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

export const ALL_DIRS: readonly [number, number][] = [...ORTHOGONAL_DIRS, ...DIAGONAL_DIRS];

export const KNIGHT_OFFSETS: readonly [number, number][] = [
  [2, 1],
  [2, -1],
  [-2, 1],
  [-2, -1],
  [1, 2],
  [1, -2],
  [-1, 2],
  [-1, -2],
];

export function sqToRC(sq: Sq): [number, number] {
  return [sq >> 3, sq & 7];
}

export function rcToSq(rank: number, file: number): Sq {
  return (rank << 3) | file;
}

export function inBounds(rank: number, file: number): boolean {
  return rank >= 0 && rank < 8 && file >= 0 && file < 8;
}

export function opposite(color: Color): Color {
  return color === 'w' ? 'b' : 'w';
}

export function sqToAlgebraic(sq: Sq): string {
  const [rank, file] = sqToRC(sq);
  return String.fromCharCode(97 + file) + String(rank + 1);
}

export function algebraicToSq(alg: string): Sq {
  if (alg.length !== 2) {
    throw new Error(`Invalid algebraic square: ${alg}`);
  }
  const file = alg.charCodeAt(0) - 97;
  const rank = alg.charCodeAt(1) - 49;
  if (!inBounds(rank, file)) {
    throw new Error(`Out of bounds algebraic square: ${alg}`);
  }
  return rcToSq(rank, file);
}

export function findKing(state: GameState, color: Color): Sq | null {
  for (let sq = 0; sq < 64; sq++) {
    const p = state.board[sq];
    if (p && p.color === color && p.type === 'K') {
      return sq;
    }
  }
  return null;
}

export function canPieceCapture(state: GameState, attacker: Piece, target: Piece): boolean {
  if (attacker.color === target.color) return false;
  const attackerSkill = getSkill(state.loadouts[attacker.color][attacker.type]);
  if (attackerSkill?.canCapture && !attackerSkill.canCapture(attacker, target, state)) {
    return false;
  }
  const targetSkill = getSkill(state.loadouts[target.color][target.type]);
  if (targetSkill?.canBeCapturedBy && !targetSkill.canBeCapturedBy(target, attacker, state)) {
    return false;
  }
  return true;
}

export const boardHelpers: BoardHelpers = {
  sqToRC,
  rcToSq,
  inBounds,
  opposite,
  at(state, sq) {
    return state.board[sq] ?? null;
  },
  isEmpty(state, sq) {
    return state.board[sq] === null;
  },
  isEnemy(state, sq, color) {
    const p = state.board[sq];
    return p !== null && p.color !== color;
  },
  isAlly(state, sq, color) {
    const p = state.board[sq];
    return p !== null && p.color === color;
  },
  canPieceCapture,
  ray(state, from, dr, df, maxDist = 7) {
    const [r0, f0] = sqToRC(from);
    const empty: Sq[] = [];
    for (let step = 1; step <= maxDist; step++) {
      const r = r0 + dr * step;
      const f = f0 + df * step;
      if (!inBounds(r, f)) break;
      const sq = rcToSq(r, f);
      const p = state.board[sq];
      if (p === null) {
        empty.push(sq);
      } else {
        return { empty, firstPiece: { sq, piece: p } };
      }
    }
    return { empty, firstPiece: null };
  },
  slidingMoves(state, from, piece, dirs, maxDist = 7) {
    const moves: Move[] = [];
    for (const [dr, df] of dirs) {
      const { empty, firstPiece } = this.ray(state, from, dr, df, maxDist);
      for (const to of empty) {
        moves.push({ kind: 'normal', from, to });
      }
      if (firstPiece && firstPiece.piece.color !== piece.color) {
        if (canPieceCapture(state, piece, firstPiece.piece)) {
          moves.push({ kind: 'capture', from, to: firstPiece.sq });
        }
      }
    }
    return moves;
  },
  slidingAttacks(state, from, dirs, maxDist = 7) {
    const attacked: Sq[] = [];
    for (const [dr, df] of dirs) {
      const { empty, firstPiece } = this.ray(state, from, dr, df, maxDist);
      for (const sq of empty) attacked.push(sq);
      if (firstPiece) attacked.push(firstPiece.sq);
    }
    return attacked;
  },
  hasUsedOnceSkill(state, color, skillId: SkillId) {
    return state.usedOnceSkills[color].includes(skillId);
  },
  findKing,
};

export const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const FEN_CHAR_TO_TYPE: Record<string, PieceType> = {
  k: 'K',
  q: 'Q',
  r: 'R',
  b: 'B',
  n: 'N',
  p: 'P',
};

export function parseFen(
  fen: string,
  loadoutW: Loadout = { ...DEFAULT_LOADOUT },
  loadoutB: Loadout = { ...DEFAULT_LOADOUT },
): GameState {
  // Support extended FEN: "<standard FEN> | W:K=...,Q=... | B:..."
  const sections = fen.split('|').map((s) => s.trim());
  const stdFen = sections[0];
  const resolvedW: Loadout = { ...loadoutW };
  const resolvedB: Loadout = { ...loadoutB };

  for (let i = 1; i < sections.length; i++) {
    const sec = sections[i];
    if (sec.startsWith('W:') || sec.startsWith('B:')) {
      const target = sec.startsWith('W:') ? resolvedW : resolvedB;
      const pairs = sec.slice(2).split(',');
      for (const pair of pairs) {
        const [pt, id] = pair.split('=').map((x) => x.trim());
        if (pt && id && ['K', 'Q', 'R', 'B', 'N', 'P'].includes(pt)) {
          target[pt as PieceType] = id;
        }
      }
    }
  }

  const parts = stdFen.split(/\s+/);
  if (parts.length < 4) {
    throw new Error(`Invalid FEN: ${fen}`);
  }

  const [placement, activeColor, castlingStr, epStr, halfStr = '0', fullStr = '1'] = parts;
  const ranks = placement.split('/');
  if (ranks.length !== 8) {
    throw new Error(`Invalid FEN placement: ${placement}`);
  }

  const board: (Piece | null)[] = new Array(64).fill(null);
  let pieceCounter = 0;

  for (let fenRank = 0; fenRank < 8; fenRank++) {
    const rank = 7 - fenRank; // FEN rank 0 is board rank 7 (8th rank)
    let file = 0;
    for (const ch of ranks[fenRank]) {
      if (ch >= '1' && ch <= '8') {
        file += Number(ch);
      } else {
        const lower = ch.toLowerCase();
        const type = FEN_CHAR_TO_TYPE[lower];
        if (!type) {
          throw new Error(`Invalid FEN piece char: ${ch}`);
        }
        const color: Color = ch === lower ? 'b' : 'w';
        const sq = rcToSq(rank, file);
        board[sq] = {
          id: `${color}${type}${pieceCounter++}`,
          type,
          color,
          moved: false,
        };
        file++;
      }
    }
    if (file !== 8) {
      throw new Error(`Invalid FEN rank width at rank ${8 - fenRank}`);
    }
  }

  const turn: Color = activeColor === 'b' ? 'b' : 'w';
  const castling: CastlingRights = {
    wK: castlingStr.includes('K'),
    wQ: castlingStr.includes('Q'),
    bK: castlingStr.includes('k'),
    bQ: castlingStr.includes('q'),
  };

  const epSquare: Sq | null = epStr === '-' ? null : algebraicToSq(epStr);
  const halfmoveClock = Number.parseInt(halfStr, 10) || 0;
  const fullmove = Number.parseInt(fullStr, 10) || 1;

  return {
    board,
    turn,
    loadouts: { w: resolvedW, b: resolvedB },
    castling,
    epSquare,
    halfmoveClock,
    fullmove,
    usedOnceSkills: { w: [], b: [] },
    lostPieces: { w: [], b: [] },
    positionHistory: [],
    rulesetVersion: RULESET_VERSION,
  };
}

export function toFen(state: GameState, includeLoadouts = false): string {
  const rankStrs: string[] = [];
  for (let rank = 7; rank >= 0; rank--) {
    let empty = 0;
    let str = '';
    for (let file = 0; file < 8; file++) {
      const p = state.board[rcToSq(rank, file)];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          str += String(empty);
          empty = 0;
        }
        const ch = p.color === 'w' ? p.type : p.type.toLowerCase();
        str += ch;
      }
    }
    if (empty > 0) str += String(empty);
    rankStrs.push(str);
  }

  let castleStr = '';
  if (state.castling.wK) castleStr += 'K';
  if (state.castling.wQ) castleStr += 'Q';
  if (state.castling.bK) castleStr += 'k';
  if (state.castling.bQ) castleStr += 'q';
  if (!castleStr) castleStr = '-';

  const epStr = state.epSquare !== null ? sqToAlgebraic(state.epSquare) : '-';
  const base = `${rankStrs.join('/')} ${state.turn} ${castleStr} ${epStr} ${state.halfmoveClock} ${state.fullmove}`;

  if (!includeLoadouts) return base;

  const fmt = (l: Loadout) =>
    (['K', 'Q', 'R', 'B', 'N', 'P'] as PieceType[]).map((k) => `${k}=${l[k]}`).join(',');
  return `${base} | W:${fmt(state.loadouts.w)} | B:${fmt(state.loadouts.b)}`;
}
