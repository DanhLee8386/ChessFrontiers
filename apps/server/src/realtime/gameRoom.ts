import {
  applyMove,
  Color,
  createGame,
  GameState,
  getStatus,
  Loadout,
  Move,
  opposite,
  sanitizeStateForPlayer,
  toNotation,
} from '@skillchess/engine';
import {
  GameOverPayload,
  GameOverReason,
  GameSyncStatePayload,
  MoveDto,
  TimeControlDto,
} from '@skillchess/protocol';
import { Server } from 'socket.io';
import { PersistenceService } from '../services/persistence.js';
import { calculateElo } from '../services/rating.js';
import { GameClock } from './clock.js';

export interface RoomPlayer {
  playerId: string;
  socketId: string | null;
  displayName: string;
  rating: number;
  color: Color;
  loadout: Loadout;
  ready: boolean;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
}

export interface MoveLogEntry {
  ply: number;
  color: Color;
  notation: string;
  move: MoveDto;
}

export interface GameFinishedSummary {
  gameId: string;
  newRatingW: number;
  newRatingB: number;
}

const DISCONNECT_GRACE_MS = 60_000;
const VERSUS_AUTO_START_MS = 8_000;

export class GameRoom {
  readonly gameId: string;
  readonly timeControl: TimeControlDto;
  readonly players: Record<Color, RoomPlayer>;
  private state: GameState;
  private phase: 'versus' | 'playing' | 'finished' = 'versus';
  private ply = 0;
  private history: MoveLogEntry[] = [];
  private pendingDrawOfferBy: Color | null = null;
  private result: { winner: Color | 'draw'; reason: GameOverReason } | null = null;
  private readonly clock: GameClock;
  private versusTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly io: Server;
  private readonly persistence: PersistenceService;
  private readonly onFinished: (summary: GameFinishedSummary) => void;

  constructor(
    io: Server,
    persistence: PersistenceService,
    gameId: string,
    white: Omit<RoomPlayer, 'color' | 'ready' | 'disconnectTimer'>,
    black: Omit<RoomPlayer, 'color' | 'ready' | 'disconnectTimer'>,
    timeControl: TimeControlDto,
    onFinished: (summary: GameFinishedSummary) => void,
  ) {
    this.io = io;
    this.persistence = persistence;
    this.gameId = gameId;
    this.timeControl = timeControl;
    this.onFinished = onFinished;
    this.players = {
      w: { ...white, color: 'w', ready: false, disconnectTimer: null },
      b: { ...black, color: 'b', ready: false, disconnectTimer: null },
    };
    this.state = createGame(white.loadout, black.loadout);
    this.clock = new GameClock(timeControl, (loser, reason) => {
      this.finishGame(opposite(loser), reason);
    });
  }

  notifyMatchFound(): void {
    const loadouts = { w: this.players.w.loadout, b: this.players.b.loadout };
    for (const color of ['w', 'b'] as Color[]) {
      const p = this.players[color];
      const opp = this.players[opposite(color)];
      if (p.socketId) {
        this.io.to(p.socketId).emit('match.found', {
          gameId: this.gameId,
          color,
          opponent: { displayName: opp.displayName, rating: opp.rating },
          loadouts,
          timeControl: this.timeControl,
        });
      }
    }

    this.versusTimer = setTimeout(() => {
      if (this.phase === 'versus') {
        this.startPlaying();
      }
    }, VERSUS_AUTO_START_MS);
  }

  getPlayerByPlayerId(playerId: string): RoomPlayer | null {
    if (this.players.w.playerId === playerId) return this.players.w;
    if (this.players.b.playerId === playerId) return this.players.b;
    return null;
  }

  markReady(playerId: string): void {
    if (this.phase !== 'versus') return;
    const player = this.getPlayerByPlayerId(playerId);
    if (!player) return;
    player.ready = true;
    if (this.players.w.ready && this.players.b.ready) {
      this.startPlaying();
    }
  }

  private startPlaying(): void {
    if (this.phase !== 'versus') return;
    if (this.versusTimer) {
      clearTimeout(this.versusTimer);
      this.versusTimer = null;
    }
    this.phase = 'playing';
    const startedAt = Date.now();
    this.clock.start('w');
    const clocks = this.clock.snapshot();

    void this.persistence.recordGameStart({
      gameId: this.gameId,
      whiteId: this.players.w.playerId,
      blackId: this.players.b.playerId,
      whiteName: this.players.w.displayName,
      blackName: this.players.b.displayName,
      loadoutWhite: this.players.w.loadout,
      loadoutBlack: this.players.b.loadout,
      timeControl: this.timeControl,
    });

    for (const color of ['w', 'b'] as Color[]) {
      const p = this.players[color];
      if (!p.socketId) continue;
      const view = sanitizeStateForPlayer(this.state, color);
      this.io.to(p.socketId).emit('game.start', {
        gameId: this.gameId,
        state: view.state,
        opponentInvisibleCount: view.opponentInvisibleCount,
        clocks,
        startedAt,
      });
    }
  }

  handleMove(playerId: string, move: MoveDto, clientSeq: number): void {
    const player = this.getPlayerByPlayerId(playerId);
    if (!player || !player.socketId) return;

    if (this.phase !== 'playing') {
      this.io.to(player.socketId).emit('game.rejected', {
        gameId: this.gameId,
        clientSeq,
        reason: 'GAME_NOT_ACTIVE',
      });
      return;
    }

    if (this.state.turn !== player.color) {
      this.io.to(player.socketId).emit('game.rejected', {
        gameId: this.gameId,
        clientSeq,
        reason: 'NOT_YOUR_TURN',
      });
      return;
    }

    let nextState: GameState;
    let notation: string;
    try {
      notation = toNotation(this.state, move as Move);
      nextState = applyMove(this.state, move as Move);
    } catch {
      this.io.to(player.socketId).emit('game.rejected', {
        gameId: this.gameId,
        clientSeq,
        reason: 'ILLEGAL_MOVE',
      });
      return;
    }

    const clockResult = this.clock.commitMove(player.color, nextState.turn);
    if (!clockResult.ok) {
      this.finishGame(opposite(player.color), clockResult.reason);
      return;
    }

    this.state = nextState;
    this.ply += 1;
    this.pendingDrawOfferBy = null;
    this.history.push({ ply: this.ply, color: player.color, notation, move });

    const clocks = this.clock.snapshot();
    void this.persistence.recordMove({
      gameId: this.gameId,
      ply: this.ply,
      move,
      notation,
      clockMsAfter: clocks[player.color],
    });

    for (const color of ['w', 'b'] as Color[]) {
      const target = this.players[color];
      if (!target.socketId) continue;
      const view = sanitizeStateForPlayer(this.state, color);
      this.io.to(target.socketId).emit('game.moved', {
        gameId: this.gameId,
        move,
        notation,
        state: view.state,
        opponentInvisibleCount: view.opponentInvisibleCount,
        clocks,
        ply: this.ply,
      });
    }

    const status = getStatus(this.state);
    if (status.state === 'checkmate') {
      this.finishGame(status.winner, 'checkmate');
    } else if (status.state === 'draw') {
      this.finishGame('draw', status.reason);
    }
  }

  handleResign(playerId: string): void {
    if (this.phase === 'finished') return;
    const player = this.getPlayerByPlayerId(playerId);
    if (!player) return;
    this.finishGame(opposite(player.color), 'resign');
  }

  handleOfferDraw(playerId: string): void {
    if (this.phase !== 'playing') return;
    const player = this.getPlayerByPlayerId(playerId);
    if (!player) return;
    this.pendingDrawOfferBy = player.color;
    const opp = this.players[opposite(player.color)];
    if (opp.socketId) {
      this.io.to(opp.socketId).emit('game.drawOffered', {
        gameId: this.gameId,
        by: player.color,
      });
    }
  }

  handleRespondDraw(playerId: string, accept: boolean): void {
    if (this.phase !== 'playing') return;
    const player = this.getPlayerByPlayerId(playerId);
    if (!player) return;
    if (this.pendingDrawOfferBy !== opposite(player.color)) return;
    this.pendingDrawOfferBy = null;
    if (accept) {
      this.finishGame('draw', 'agreement');
    }
  }

  handleDisconnect(playerId: string): void {
    const player = this.getPlayerByPlayerId(playerId);
    if (!player) return;
    player.socketId = null;

    if (this.phase === 'finished') return;

    const opp = this.players[opposite(player.color)];
    if (opp.socketId) {
      this.io.to(opp.socketId).emit('opponent.disconnected', {
        gameId: this.gameId,
        graceMs: DISCONNECT_GRACE_MS,
      });
    }

    if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
    player.disconnectTimer = setTimeout(() => {
      if (player.socketId === null && this.phase !== 'finished') {
        this.finishGame(opposite(player.color), 'disconnect');
      }
    }, DISCONNECT_GRACE_MS);
  }

  handleReconnect(playerId: string, newSocketId: string): void {
    const player = this.getPlayerByPlayerId(playerId);
    if (!player) return;
    player.socketId = newSocketId;
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }

    const opp = this.players[opposite(player.color)];
    if (opp.socketId) {
      this.io.to(opp.socketId).emit('opponent.reconnected', {
        gameId: this.gameId,
      });
    }
  }

  buildSyncPayload(playerId: string): GameSyncStatePayload | null {
    const player = this.getPlayerByPlayerId(playerId);
    if (!player) return null;
    const opp = this.players[opposite(player.color)];
    const view = sanitizeStateForPlayer(this.state, player.color);
    return {
      gameId: this.gameId,
      color: player.color,
      opponent: { displayName: opp.displayName, rating: opp.rating },
      state: view.state,
      opponentInvisibleCount: view.opponentInvisibleCount,
      clocks: this.clock.snapshot(),
      ply: this.ply,
      history: this.history,
      phase: this.phase,
      result: this.result,
    };
  }

  private finishGame(winner: Color | 'draw', reason: GameOverReason): void {
    if (this.phase === 'finished') return;
    this.phase = 'finished';
    this.result = { winner, reason };
    this.clock.stop();

    if (this.versusTimer) {
      clearTimeout(this.versusTimer);
      this.versusTimer = null;
    }
    for (const color of ['w', 'b'] as Color[]) {
      const p = this.players[color];
      if (p.disconnectTimer) {
        clearTimeout(p.disconnectTimer);
        p.disconnectTimer = null;
      }
    }

    const scoreW: 0 | 0.5 | 1 = winner === 'w' ? 1 : winner === 'b' ? 0 : 0.5;
    const elo = calculateElo(this.players.w.rating, this.players.b.rating, scoreW);

    void this.persistence.recordGameFinish(this.gameId, winner, reason);
    void this.persistence.updateUserRating(this.players.w.playerId, elo.newRatingW);
    void this.persistence.updateUserRating(this.players.b.playerId, elo.newRatingB);

    const deltas: Record<Color, number> = { w: elo.deltaW, b: elo.deltaB };

    for (const color of ['w', 'b'] as Color[]) {
      const p = this.players[color];
      if (p.socketId) {
        const payload: GameOverPayload = {
          gameId: this.gameId,
          winner,
          reason,
          ratingDelta: deltas[color],
        };
        this.io.to(p.socketId).emit('game.over', payload);
      }
    }

    this.onFinished({
      gameId: this.gameId,
      newRatingW: elo.newRatingW,
      newRatingB: elo.newRatingB,
    });
  }

  cleanup(): void {
    this.clock.stop();
    if (this.versusTimer) clearTimeout(this.versusTimer);
    for (const color of ['w', 'b'] as Color[]) {
      const t = this.players[color].disconnectTimer;
      if (t) clearTimeout(t);
    }
  }
}
