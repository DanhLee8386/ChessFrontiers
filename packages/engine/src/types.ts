export type Color = 'w' | 'b';
export type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
export type PromoPieceType = 'Q' | 'R' | 'B' | 'N';
export type SkillId = string;
export type Loadout = Record<PieceType, SkillId>;
export type Sq = number; // 0..63 (a1=0, b1=1, ..., h8=63)

export const RULESET_VERSION = '1.0.0';

export const DEFAULT_LOADOUT: Loadout = {
  K: 'king_default',
  Q: 'queen_default',
  R: 'rook_default',
  B: 'bishop_default',
  N: 'knight_default',
  P: 'pawn_default',
};

export interface Piece {
  id: string;
  type: PieceType;
  color: Color;
  moved: boolean;
  invisible?: boolean;
  cooldown?: number;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface GameState {
  board: (Piece | null)[];
  turn: Color;
  loadouts: Record<Color, Loadout>;
  castling: CastlingRights;
  epSquare: Sq | null;
  halfmoveClock: number;
  fullmove: number;
  usedOnceSkills: Record<Color, SkillId[]>;
  lostPieces: Record<Color, PieceType[]>;
  positionHistory: string[];
  rulesetVersion: string;
}

export type Move =
  | { kind: 'normal'; from: Sq; to: Sq }
  | { kind: 'capture'; from: Sq; to: Sq }
  | { kind: 'enPassant'; from: Sq; to: Sq; captured: Sq }
  | { kind: 'promotion'; from: Sq; to: Sq; promo: PromoPieceType; isCapture?: boolean }
  | { kind: 'castle'; from: Sq; to: Sq; side: 'k' | 'q' }
  | { kind: 'crown'; from: Sq; to: Sq }
  | { kind: 'swap'; from: Sq; to: Sq };

export type GameStatus =
  | { state: 'playing' }
  | { state: 'checkmate'; winner: Color }
  | { state: 'draw'; reason: 'stalemate' | 'repetition' | 'fifty' | 'insufficient' };

export type ValidationResult = { ok: true } | { ok: false; errors: string[] };

export interface BoardHelpers {
  sqToRC(sq: Sq): [number, number];
  rcToSq(rank: number, file: number): Sq;
  inBounds(rank: number, file: number): boolean;
  opposite(color: Color): Color;
  at(state: GameState, sq: Sq): Piece | null;
  isEmpty(state: GameState, sq: Sq): boolean;
  isEnemy(state: GameState, sq: Sq, color: Color): boolean;
  isAlly(state: GameState, sq: Sq, color: Color): boolean;
  canPieceCapture(state: GameState, attacker: Piece, target: Piece): boolean;
  ray(
    state: GameState,
    from: Sq,
    dr: number,
    df: number,
    maxDist?: number,
  ): { empty: Sq[]; firstPiece: { sq: Sq; piece: Piece } | null };
  slidingMoves(
    state: GameState,
    from: Sq,
    piece: Piece,
    dirs: readonly [number, number][],
    maxDist?: number,
  ): Move[];
  slidingAttacks(
    state: GameState,
    from: Sq,
    dirs: readonly [number, number][],
    maxDist?: number,
  ): Sq[];
  hasUsedOnceSkill(state: GameState, color: Color, skillId: SkillId): boolean;
  findKing(state: GameState, color: Color): Sq | null;
}

export interface SkillContext {
  state: GameState;
  from: Sq;
  piece: Piece;
  helpers: BoardHelpers;
}

export interface SkillDef {
  id: SkillId;
  piece: PieceType;
  isDefault: boolean;

  generateMoves(ctx: SkillContext): Move[];
  attacks(ctx: SkillContext): Sq[];

  canCapture?(attacker: Piece, target: Piece, state: GameState): boolean;
  canBeCapturedBy?(self: Piece, attacker: Piece, state: GameState): boolean;
  canCheck?: boolean;
  blocksEnemyMove?(state: GameState, move: Move, ownerColor: Color): boolean;
  onApply?(state: GameState, move: Move, movedPiece: Piece): GameState;
  blocksCastling?: boolean;
}
