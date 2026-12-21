import { create } from 'zustand';
import {
  applyMove,
  Color,
  createGame,
  GameState,
  getStatus,
  isInCheck,
  legalMovesFrom,
  Loadout,
  Move,
  opposite,
  PromoPieceType,
  Sq,
  toNotation,
} from '@skillchess/engine';
import { playSound } from '../utils/sound.js';
import { useSessionStore } from './sessionStore.js';

export const MAIN_CLOCK_MS = 10 * 60 * 1000; // 10 minutes
export const MOVE_CLOCK_MS = 60 * 1000; // 60 seconds per move

export type TerminationReason =
  | 'checkmate'
  | 'resign'
  | 'timeout'
  | 'move_timeout'
  | 'stalemate'
  | 'repetition'
  | 'fifty'
  | 'insufficient'
  | 'agreement';

export interface GameResult {
  winner: Color | 'draw';
  reason: TerminationReason;
}

export interface MoveRecord {
  ply: number;
  color: Color;
  notation: string;
  move: Move;
}

interface PendingCrown {
  crownMove: Move;
  normalCapture?: Move;
}

interface GameStoreState {
  state: GameState | null;
  selectedSq: Sq | null;
  legalFromSelected: Move[];
  lastMove: { from: Sq; to: Sq } | null;
  history: MoveRecord[];
  clocksMs: Record<Color, number>;
  moveClockMs: number;
  result: GameResult | null;
  pendingPromotion: { from: Sq; to: Sq; moves: Move[] } | null;
  pendingCrown: PendingCrown | null;
  awaitingPassScreen: boolean;
  flipped: boolean;

  startLocalGame: (loadoutW: Loadout, loadoutB: Loadout) => void;
  selectSquare: (sq: Sq) => void;
  confirmPromotion: (promo: PromoPieceType) => void;
  cancelPromotion: () => void;
  confirmCrown: (useCrown: boolean) => void;
  cancelCrown: () => void;
  dismissPassScreen: () => void;
  resign: (color: Color) => void;
  agreeDraw: () => void;
  toggleFlip: () => void;
  tickClock: (deltaMs: number) => void;
}

function commitMove(
  get: () => GameStoreState,
  set: (partial: Partial<GameStoreState>) => void,
  move: Move,
) {
  const { state, history } = get();
  if (!state) return;

  const notation = toNotation(state, move);
  const next = applyMove(state, move);
  const status = getStatus(next);
  const soundEnabled = useSessionStore.getState().soundEnabled;
  const autoFlip = useSessionStore.getState().autoFlip;

  // Play appropriate SFX
  if (status.state !== 'playing') {
    playSound('gameover', soundEnabled);
  } else if (move.kind === 'crown' || move.kind === 'swap') {
    playSound('skill', soundEnabled);
  } else if (isInCheck(next, next.turn)) {
    playSound('check', soundEnabled);
  } else if (move.kind === 'capture' || move.kind === 'enPassant') {
    playSound('capture', soundEnabled);
  } else {
    playSound('move', soundEnabled);
  }

  let result: GameResult | null = null;
  if (status.state === 'checkmate') {
    result = { winner: status.winner, reason: 'checkmate' };
  } else if (status.state === 'draw') {
    result = { winner: 'draw', reason: status.reason };
  }

  // If either side has an invisible knight, show quick pass screen on local 2-player
  const hasInvisible = next.board.some((p) => p?.invisible);

  set({
    state: next,
    selectedSq: null,
    legalFromSelected: [],
    lastMove: { from: move.from, to: move.to },
    history: [
      ...history,
      { ply: history.length + 1, color: state.turn, notation, move },
    ],
    moveClockMs: MOVE_CLOCK_MS,
    result,
    pendingPromotion: null,
    pendingCrown: null,
    awaitingPassScreen: result === null && hasInvisible,
    flipped: autoFlip ? next.turn === 'b' : get().flipped,
  });
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  state: null,
  selectedSq: null,
  legalFromSelected: [],
  lastMove: null,
  history: [],
  clocksMs: { w: MAIN_CLOCK_MS, b: MAIN_CLOCK_MS },
  moveClockMs: MOVE_CLOCK_MS,
  result: null,
  pendingPromotion: null,
  pendingCrown: null,
  awaitingPassScreen: false,
  flipped: false,

  startLocalGame: (loadoutW, loadoutB) => {
    const initial = createGame(loadoutW, loadoutB);
    set({
      state: initial,
      selectedSq: null,
      legalFromSelected: [],
      lastMove: null,
      history: [],
      clocksMs: { w: MAIN_CLOCK_MS, b: MAIN_CLOCK_MS },
      moveClockMs: MOVE_CLOCK_MS,
      result: null,
      pendingPromotion: null,
      pendingCrown: null,
      awaitingPassScreen: false,
      flipped: false,
    });
  },

  selectSquare: (sq) => {
    const { state, selectedSq, legalFromSelected, result, awaitingPassScreen } = get();
    if (!state || result || awaitingPassScreen) return;

    // Check if clicking a valid destination square
    if (selectedSq !== null) {
      const matching = legalFromSelected.filter((m) => m.to === sq);
      if (matching.length > 0) {
        // Check for Crown confirmation
        const crownMove = matching.find((m) => m.kind === 'crown');
        if (crownMove) {
          const normalCapture = matching.find((m) => m.kind !== 'crown');
          set({ pendingCrown: { crownMove, normalCapture } });
          return;
        }
        // Check for Promotion modal
        const promoMoves = matching.filter((m) => m.kind === 'promotion');
        if (promoMoves.length > 0) {
          set({ pendingPromotion: { from: selectedSq, to: sq, moves: promoMoves } });
          return;
        }
        commitMove(get, set, matching[0]);
        return;
      }
    }

    // Otherwise select own piece
    const piece = state.board[sq];
    if (piece && piece.color === state.turn) {
      if (selectedSq === sq) {
        set({ selectedSq: null, legalFromSelected: [] });
      } else {
        set({
          selectedSq: sq,
          legalFromSelected: legalMovesFrom(state, sq),
        });
      }
    } else {
      set({ selectedSq: null, legalFromSelected: [] });
    }
  },

  confirmPromotion: (promo) => {
    const { pendingPromotion } = get();
    if (!pendingPromotion) return;
    const chosen = pendingPromotion.moves.find(
      (m) => m.kind === 'promotion' && m.promo === promo,
    );
    if (chosen) commitMove(get, set, chosen);
  },

  cancelPromotion: () => set({ pendingPromotion: null }),

  confirmCrown: (useCrown) => {
    const { pendingCrown } = get();
    if (!pendingCrown) return;
    if (useCrown) {
      commitMove(get, set, pendingCrown.crownMove);
    } else if (pendingCrown.normalCapture) {
      commitMove(get, set, pendingCrown.normalCapture);
    } else {
      set({ pendingCrown: null });
    }
  },

  cancelCrown: () => set({ pendingCrown: null }),

  dismissPassScreen: () => set({ awaitingPassScreen: false }),

  resign: (color) => {
    if (get().result) return;
    playSound('gameover', useSessionStore.getState().soundEnabled);
    set({
      result: { winner: opposite(color), reason: 'resign' },
      selectedSq: null,
      legalFromSelected: [],
    });
  },

  agreeDraw: () => {
    if (get().result) return;
    playSound('gameover', useSessionStore.getState().soundEnabled);
    set({
      result: { winner: 'draw', reason: 'agreement' },
      selectedSq: null,
      legalFromSelected: [],
    });
  },

  toggleFlip: () => set((s) => ({ flipped: !s.flipped })),

  tickClock: (deltaMs) => {
    const { state, result, awaitingPassScreen, clocksMs, moveClockMs } = get();
    if (!state || result || awaitingPassScreen) return;

    const turn = state.turn;
    const nextMain = Math.max(0, clocksMs[turn] - deltaMs);
    const nextMove = Math.max(0, moveClockMs - deltaMs);

    if (nextMain === 0) {
      playSound('gameover', useSessionStore.getState().soundEnabled);
      set({
        clocksMs: { ...clocksMs, [turn]: 0 },
        moveClockMs: nextMove,
        result: { winner: opposite(turn), reason: 'timeout' },
      });
      return;
    }

    if (nextMove === 0) {
      playSound('gameover', useSessionStore.getState().soundEnabled);
      set({
        clocksMs: { ...clocksMs, [turn]: nextMain },
        moveClockMs: 0,
        result: { winner: opposite(turn), reason: 'move_timeout' },
      });
      return;
    }

    set({
      clocksMs: { ...clocksMs, [turn]: nextMain },
      moveClockMs: nextMove,
    });
  },
}));
