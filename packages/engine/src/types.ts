export type Color = 'w' | 'b';
export type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
export type SkillId = string;
export type Loadout = Record<PieceType, SkillId>;
export type Sq = number; // 0..63 (a1=0, h8=63)

export interface Piece {
  id: string;
  type: PieceType;
  color: Color;
  moved: boolean;
  invisible?: boolean;
  cooldown?: number;
}

export interface GameState {
  board: (Piece | null)[];
  turn: Color;
  loadouts: Record<Color, Loadout>;
  epSquare: Sq | null;
  halfmoveClock: number;
  fullmove: number;
  usedOnceSkills: Record<Color, SkillId[]>;
  positionHistory: string[];
  rulesetVersion: string;
}

export type Move =
  | { kind: 'normal'; from: Sq; to: Sq }
  | { kind: 'capture'; from: Sq; to: Sq }
  | { kind: 'enPassant'; from: Sq; to: Sq; captured: Sq }
  | { kind: 'promotion'; from: Sq; to: Sq; promo: 'Q' | 'R' | 'B' | 'N' }
  | { kind: 'castle'; from: Sq; to: Sq; side: 'k' | 'q' }
  | { kind: 'crown'; from: Sq; to: Sq }
  | { kind: 'swap'; from: Sq; to: Sq };

export type GameStatus =
  | { state: 'playing' }
  | { state: 'checkmate'; winner: Color }
  | { state: 'draw'; reason: 'stalemate' | 'repetition' | 'fifty' | 'insufficient' };
