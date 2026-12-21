import { create } from 'zustand';
import {
  Color,
  GameState,
  isInCheck,
  legalMovesFrom,
  Loadout,
  Move,
  PromoPieceType,
  Sq,
} from '@skillchess/engine';
import {
  AuthOkPayload,
  GameDrawOfferedPayload,
  GameMovedPayload,
  GameOverPayload,
  GameOverReason,
  GameRejectedPayload,
  GameStartPayload,
  GameSyncStatePayload,
  MatchFoundPayload,
  ProtocolErrorPayload,
  RoomCreatedPayload,
} from '@skillchess/protocol';
import { getSavedToken, getSocket, saveToken } from '../net/socket.js';
import { playSound } from '../utils/sound.js';
import { useSessionStore } from './sessionStore.js';

export type OnlinePhase = 'idle' | 'queuing' | 'waiting_room' | 'versus' | 'playing' | 'finished';

export interface OnlineMoveRecord {
  ply: number;
  color: Color;
  notation: string;
  move: Move;
}

interface OnlineStoreState {
  connected: boolean;
  playerId: string | null;
  displayName: string;
  rating: number;
  phase: OnlinePhase;
  queuedAt: number | null;
  roomCode: string | null;
  gameId: string | null;
  myColor: Color | null;
  opponent: { displayName: string; rating: number } | null;
  loadouts: Record<Color, Loadout> | null;
  state: GameState | null;
  opponentInvisibleCount: number;
  clocksMs: Record<Color, number>;
  moveClockMs: number;
  ply: number;
  history: OnlineMoveRecord[];
  selectedSq: Sq | null;
  legalFromSelected: Move[];
  lastMove: { from: Sq; to: Sq } | null;
  pendingPromotion: { from: Sq; to: Sq; moves: Move[] } | null;
  pendingCrown: { crownMove: Move; normalCapture?: Move } | null;
  drawOfferedBy: Color | null;
  opponentDisconnected: boolean;
  result: { winner: Color | 'draw'; reason: GameOverReason; ratingDelta?: number } | null;
  errorMessage: string | null;
  readySent: boolean;
  clientSeq: number;

  connect: (displayName?: string) => void;
  setDisplayName: (name: string) => void;
  joinQueue: (loadout: Loadout) => void;
  leaveQueue: () => void;
  createRoom: (loadout: Loadout, preferredColor: 'w' | 'b' | 'random') => void;
  cancelRoom: () => void;
  joinRoom: (code: string, loadout: Loadout) => void;
  sendReady: () => void;
  selectSquare: (sq: Sq) => void;
  confirmPromotion: (promo: PromoPieceType) => void;
  cancelPromotion: () => void;
  confirmCrown: (useCrown: boolean) => void;
  cancelCrown: () => void;
  resign: () => void;
  offerDraw: () => void;
  respondDraw: (accept: boolean) => void;
  tickClock: (deltaMs: number) => void;
  clearError: () => void;
  leaveFinishedGame: () => void;
}

let listenersAttached = false;

export const useOnlineStore = create<OnlineStoreState>((set, get) => {
  const sendMove = (move: Move) => {
    const { gameId, clientSeq } = get();
    if (!gameId) return;
    const nextSeq = clientSeq + 1;
    set({
      clientSeq: nextSeq,
      selectedSq: null,
      legalFromSelected: [],
      pendingPromotion: null,
      pendingCrown: null,
    });
    getSocket().emit('game.move', { gameId, move, clientSeq: nextSeq });
  };

  const attachListeners = () => {
    if (listenersAttached) return;
    listenersAttached = true;
    const socket = getSocket();

    socket.on('connect', () => {
      set({ connected: true, errorMessage: null });
      socket.emit('auth.hello', {
        token: getSavedToken(),
        displayName: get().displayName || undefined,
      });
    });

    socket.on('disconnect', () => {
      set({ connected: false });
    });

    socket.on('auth.ok', (payload: AuthOkPayload) => {
      saveToken(payload.token);
      set({
        playerId: payload.playerId,
        displayName: payload.displayName,
        rating: payload.rating,
      });
      if (payload.activeGameId) {
        socket.emit('game.sync', { gameId: payload.activeGameId });
      }
    });

    socket.on('queue.joined', (payload: { queuedAt: number }) => {
      set({ phase: 'queuing', queuedAt: payload.queuedAt, errorMessage: null });
    });

    socket.on('queue.left', () => {
      set({ phase: 'idle', queuedAt: null });
    });

    socket.on('room.created', (payload: RoomCreatedPayload) => {
      set({ phase: 'waiting_room', roomCode: payload.code, errorMessage: null });
    });

    socket.on('match.found', (payload: MatchFoundPayload) => {
      set({
        phase: 'versus',
        roomCode: null,
        gameId: payload.gameId,
        myColor: payload.color,
        opponent: payload.opponent,
        loadouts: payload.loadouts,
        readySent: false,
        result: null,
        history: [],
        lastMove: null,
        drawOfferedBy: null,
        opponentDisconnected: false,
        errorMessage: null,
      });
    });

    socket.on('game.start', (payload: GameStartPayload) => {
      set({
        phase: 'playing',
        gameId: payload.gameId,
        state: payload.state as GameState,
        opponentInvisibleCount: payload.opponentInvisibleCount,
        clocksMs: { w: payload.clocks.w, b: payload.clocks.b },
        moveClockMs: payload.clocks.moveRemainingMs,
        ply: 0,
        selectedSq: null,
        legalFromSelected: [],
        errorMessage: null,
      });
    });

    socket.on('game.moved', (payload: GameMovedPayload) => {
      const nextState = payload.state as GameState;
      const move = payload.move as Move;
      const soundEnabled = useSessionStore.getState().soundEnabled;
      const moverColor: Color = nextState.turn === 'w' ? 'b' : 'w';

      if (move.kind === 'crown' || move.kind === 'swap') {
        playSound('skill', soundEnabled);
      } else if (isInCheck(nextState, nextState.turn)) {
        playSound('check', soundEnabled);
      } else if (move.kind === 'capture' || move.kind === 'enPassant') {
        playSound('capture', soundEnabled);
      } else {
        playSound('move', soundEnabled);
      }

      set((s) => ({
        state: nextState,
        opponentInvisibleCount: payload.opponentInvisibleCount,
        clocksMs: { w: payload.clocks.w, b: payload.clocks.b },
        moveClockMs: payload.clocks.moveRemainingMs,
        ply: payload.ply,
        lastMove: { from: move.from, to: move.to },
        history: [
          ...s.history,
          { ply: payload.ply, color: moverColor, notation: payload.notation, move },
        ],
        drawOfferedBy: null,
        selectedSq: null,
        legalFromSelected: [],
      }));
    });

    socket.on('game.rejected', (payload: GameRejectedPayload) => {
      set({ errorMessage: `Move rejected: ${payload.reason}`, selectedSq: null, legalFromSelected: [] });
    });

    socket.on('game.drawOffered', (payload: GameDrawOfferedPayload) => {
      set({ drawOfferedBy: payload.by });
    });

    socket.on('opponent.disconnected', () => {
      set({ opponentDisconnected: true });
    });

    socket.on('opponent.reconnected', () => {
      set({ opponentDisconnected: false });
    });

    socket.on('game.over', (payload: GameOverPayload) => {
      playSound('gameover', useSessionStore.getState().soundEnabled);
      set((s) => ({
        phase: 'finished',
        rating: payload.ratingDelta ? Math.max(100, s.rating + payload.ratingDelta) : s.rating,
        result: {
          winner: payload.winner,
          reason: payload.reason,
          ratingDelta: payload.ratingDelta,
        },
        drawOfferedBy: null,
        selectedSq: null,
        legalFromSelected: [],
      }));
    });

    socket.on('game.state', (payload: GameSyncStatePayload) => {
      const syncedState = payload.state as GameState;
      const last = payload.history[payload.history.length - 1];
      set({
        gameId: payload.gameId,
        myColor: payload.color,
        opponent: payload.opponent,
        loadouts: syncedState.loadouts,
        state: syncedState,
        opponentInvisibleCount: payload.opponentInvisibleCount,
        clocksMs: { w: payload.clocks.w, b: payload.clocks.b },
        moveClockMs: payload.clocks.moveRemainingMs,
        ply: payload.ply,
        history: payload.history as OnlineMoveRecord[],
        lastMove: last ? { from: last.move.from, to: last.move.to } : null,
        phase: payload.phase,
        result: payload.result,
        selectedSq: null,
        legalFromSelected: [],
      });
    });

    socket.on('error', (payload: ProtocolErrorPayload) => {
      set({ errorMessage: `${payload.code}: ${payload.message}` });
    });
  };

  return {
    connected: false,
    playerId: null,
    displayName: '',
    rating: 1200,
    phase: 'idle',
    queuedAt: null,
    roomCode: null,
    gameId: null,
    myColor: null,
    opponent: null,
    loadouts: null,
    state: null,
    opponentInvisibleCount: 0,
    clocksMs: { w: 600_000, b: 600_000 },
    moveClockMs: 60_000,
    ply: 0,
    history: [],
    selectedSq: null,
    legalFromSelected: [],
    lastMove: null,
    pendingPromotion: null,
    pendingCrown: null,
    drawOfferedBy: null,
    opponentDisconnected: false,
    result: null,
    errorMessage: null,
    readySent: false,
    clientSeq: 0,

    connect: (displayName) => {
      if (displayName) set({ displayName });
      attachListeners();
      const socket = getSocket();
      if (!socket.connected) {
        socket.connect();
      }
    },

    setDisplayName: (displayName) => set({ displayName }),

    joinQueue: (loadout) => {
      set({ errorMessage: null });
      getSocket().emit('queue.join', { loadout });
    },

    leaveQueue: () => {
      getSocket().emit('queue.leave', {});
      set({ phase: 'idle', queuedAt: null });
    },

    createRoom: (loadout, preferredColor) => {
      set({ errorMessage: null });
      getSocket().emit('room.create', { loadout, preferredColor });
    },

    cancelRoom: () => {
      const code = get().roomCode;
      if (code) {
        getSocket().emit('room.cancel', { code });
      }
      set({ phase: 'idle', roomCode: null });
    },

    joinRoom: (code, loadout) => {
      set({ errorMessage: null });
      getSocket().emit('room.join', { code: code.trim().toUpperCase(), loadout });
    },

    sendReady: () => {
      const { gameId } = get();
      if (!gameId) return;
      set({ readySent: true });
      getSocket().emit('game.ready', { gameId });
    },

    selectSquare: (sq) => {
      const { state, myColor, selectedSq, legalFromSelected, phase } = get();
      if (!state || !myColor || phase !== 'playing') return;
      if (state.turn !== myColor) return;

      if (selectedSq !== null) {
        const matching = legalFromSelected.filter((m) => m.to === sq);
        if (matching.length > 0) {
          const crownMove = matching.find((m) => m.kind === 'crown');
          if (crownMove) {
            const normalCapture = matching.find((m) => m.kind !== 'crown');
            set({ pendingCrown: { crownMove, normalCapture } });
            return;
          }
          const promoMoves = matching.filter((m) => m.kind === 'promotion');
          if (promoMoves.length > 0) {
            set({ pendingPromotion: { from: selectedSq, to: sq, moves: promoMoves } });
            return;
          }
          sendMove(matching[0]);
          return;
        }
      }

      const piece = state.board[sq];
      if (piece && piece.color === myColor) {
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
      if (chosen) sendMove(chosen);
    },

    cancelPromotion: () => set({ pendingPromotion: null }),

    confirmCrown: (useCrown) => {
      const { pendingCrown } = get();
      if (!pendingCrown) return;
      if (useCrown) {
        sendMove(pendingCrown.crownMove);
      } else if (pendingCrown.normalCapture) {
        sendMove(pendingCrown.normalCapture);
      } else {
        set({ pendingCrown: null });
      }
    },

    cancelCrown: () => set({ pendingCrown: null }),

    resign: () => {
      const { gameId } = get();
      if (gameId) getSocket().emit('game.resign', { gameId });
    },

    offerDraw: () => {
      const { gameId } = get();
      if (gameId) getSocket().emit('game.offerDraw', { gameId });
    },

    respondDraw: (accept) => {
      const { gameId } = get();
      if (gameId) getSocket().emit('game.respondDraw', { gameId, accept });
      set({ drawOfferedBy: null });
    },

    tickClock: (deltaMs) => {
      const { state, phase, clocksMs, moveClockMs } = get();
      if (!state || phase !== 'playing') return;
      const turn = state.turn;
      set({
        clocksMs: {
          ...clocksMs,
          [turn]: Math.max(0, clocksMs[turn] - deltaMs),
        },
        moveClockMs: Math.max(0, moveClockMs - deltaMs),
      });
    },

    clearError: () => set({ errorMessage: null }),

    leaveFinishedGame: () =>
      set({
        phase: 'idle',
        roomCode: null,
        gameId: null,
        myColor: null,
        opponent: null,
        state: null,
        result: null,
        history: [],
        lastMove: null,
      }),
  };
});
