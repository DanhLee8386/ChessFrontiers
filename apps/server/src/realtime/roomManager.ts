import crypto from 'node:crypto';
import { Loadout, validateLoadout } from '@skillchess/engine';
import { TimeControlDto } from '@skillchess/protocol';
import { Server } from 'socket.io';
import { PersistenceService } from '../services/persistence.js';
import { GameRoom } from './gameRoom.js';
import { Matchmaker } from './matchmaker.js';

export interface PlayerSession {
  playerId: string;
  token: string;
  displayName: string;
  rating: number;
  socketId: string | null;
}

interface PendingPrivateRoom {
  code: string;
  hostPlayerId: string;
  hostLoadout: Loadout;
  preferredColor: 'w' | 'b' | 'random';
  timeControl: TimeControlDto;
  createdAt: number;
}

const DEFAULT_TIME_CONTROL: TimeControlDto = {
  initialMs: 600_000,
  incrementMs: 0,
  moveLimitMs: 60_000,
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

export class RoomManager {
  private readonly io: Server;
  private readonly persistence: PersistenceService;
  private readonly matchmaker: Matchmaker;
  private readonly sessionsById = new Map<string, PlayerSession>();
  private readonly playerIdBySocket = new Map<string, string>();
  private readonly pendingRooms = new Map<string, PendingPrivateRoom>();
  private readonly games = new Map<string, GameRoom>();
  private readonly activeGameByPlayer = new Map<string, string>();

  constructor(io: Server, persistence: PersistenceService) {
    this.io = io;
    this.persistence = persistence;
    this.matchmaker = new Matchmaker((a, b) => {
      const aIsWhite = crypto.randomInt(2) === 0;
      const white = aIsWhite ? a : b;
      const black = aIsWhite ? b : a;
      this.spawnGame(
        {
          playerId: white.playerId,
          socketId: white.socketId,
          displayName: white.displayName,
          rating: white.rating,
          loadout: white.loadout,
        },
        {
          playerId: black.playerId,
          socketId: black.socketId,
          displayName: black.displayName,
          rating: black.rating,
          loadout: black.loadout,
        },
        a.timeControl,
      );
    });
  }

  async authenticate(
    socketId: string,
    token?: string,
    displayName?: string,
  ): Promise<{ session: PlayerSession; activeGameId: string | null }> {
    let user = token ? await this.persistence.getUserByToken(token) : null;
    let resolvedToken = token ?? '';

    if (!user) {
      const created = await this.persistence.createGuestUser(displayName);
      user = created.user;
      resolvedToken = created.token;
    }

    const session: PlayerSession = {
      playerId: user.id,
      token: resolvedToken,
      displayName: displayName?.trim() || user.displayName,
      rating: user.rating,
      socketId,
    };

    this.sessionsById.set(session.playerId, session);
    this.playerIdBySocket.set(socketId, session.playerId);

    const activeGameId = this.activeGameByPlayer.get(session.playerId) ?? null;
    if (activeGameId) {
      const room = this.games.get(activeGameId);
      room?.handleReconnect(session.playerId, socketId);
    }

    return { session, activeGameId };
  }

  getSessionBySocket(socketId: string): PlayerSession | null {
    const pid = this.playerIdBySocket.get(socketId);
    if (!pid) return null;
    return this.sessionsById.get(pid) ?? null;
  }

  joinQueue(
    socketId: string,
    loadout: Loadout,
    timeControl?: TimeControlDto,
  ): { ok: true; queuedAt: number; queueSize: number } | { ok: false; code: string; message: string } {
    const session = this.getSessionBySocket(socketId);
    if (!session || !session.socketId) {
      return { ok: false, code: 'UNAUTHENTICATED', message: 'Not authenticated' };
    }
    const validation = validateLoadout(loadout);
    if (!validation.ok) {
      return { ok: false, code: 'INVALID_LOADOUT', message: validation.errors.join('; ') };
    }
    const res = this.matchmaker.enqueue({
      playerId: session.playerId,
      socketId: session.socketId,
      displayName: session.displayName,
      rating: session.rating,
      loadout: { ...loadout },
      timeControl: timeControl ?? DEFAULT_TIME_CONTROL,
      queuedAt: Date.now(),
    });
    return { ok: true, ...res };
  }

  leaveQueue(socketId: string): void {
    const session = this.getSessionBySocket(socketId);
    if (session) {
      this.matchmaker.remove(session.playerId);
    }
  }

  createPrivateRoom(
    socketId: string,
    loadout: Loadout,
    preferredColor: 'w' | 'b' | 'random',
    timeControl?: TimeControlDto,
  ): { ok: true; code: string } | { ok: false; code: string; message: string } {
    const session = this.getSessionBySocket(socketId);
    if (!session) return { ok: false, code: 'UNAUTHENTICATED', message: 'Not authenticated' };

    const validation = validateLoadout(loadout);
    if (!validation.ok) {
      return { ok: false, code: 'INVALID_LOADOUT', message: validation.errors.join('; ') };
    }

    for (const [c, r] of this.pendingRooms.entries()) {
      if (r.hostPlayerId === session.playerId) {
        this.pendingRooms.delete(c);
      }
    }

    let code = generateRoomCode();
    while (this.pendingRooms.has(code)) {
      code = generateRoomCode();
    }

    this.pendingRooms.set(code, {
      code,
      hostPlayerId: session.playerId,
      hostLoadout: loadout,
      preferredColor,
      timeControl: timeControl ?? DEFAULT_TIME_CONTROL,
      createdAt: Date.now(),
    });

    return { ok: true, code };
  }

  cancelPrivateRoom(socketId: string, code: string): void {
    const session = this.getSessionBySocket(socketId);
    if (!session) return;
    const room = this.pendingRooms.get(code.toUpperCase());
    if (room && room.hostPlayerId === session.playerId) {
      this.pendingRooms.delete(code.toUpperCase());
    }
  }

  joinPrivateRoom(
    socketId: string,
    rawCode: string,
    guestLoadout: Loadout,
  ): { ok: true; gameId: string } | { ok: false; code: string; message: string } {
    const guest = this.getSessionBySocket(socketId);
    if (!guest) return { ok: false, code: 'UNAUTHENTICATED', message: 'Not authenticated' };

    const validation = validateLoadout(guestLoadout);
    if (!validation.ok) {
      return { ok: false, code: 'INVALID_LOADOUT', message: validation.errors.join('; ') };
    }

    const code = rawCode.trim().toUpperCase();
    const pending = this.pendingRooms.get(code);
    if (!pending) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room code not found or expired' };
    }
    if (pending.hostPlayerId === guest.playerId) {
      return { ok: false, code: 'CANNOT_JOIN_OWN_ROOM', message: 'Cannot join your own room' };
    }

    const host = this.sessionsById.get(pending.hostPlayerId);
    if (!host || !host.socketId) {
      this.pendingRooms.delete(code);
      return { ok: false, code: 'HOST_OFFLINE', message: 'Room host is offline' };
    }

    this.pendingRooms.delete(code);

    const hostIsWhite =
      pending.preferredColor === 'w'
        ? true
        : pending.preferredColor === 'b'
          ? false
          : crypto.randomInt(2) === 0;

    const whitePlayer = hostIsWhite
      ? {
          playerId: host.playerId,
          socketId: host.socketId,
          displayName: host.displayName,
          rating: host.rating,
          loadout: pending.hostLoadout,
        }
      : {
          playerId: guest.playerId,
          socketId: guest.socketId,
          displayName: guest.displayName,
          rating: guest.rating,
          loadout: guestLoadout,
        };

    const blackPlayer = hostIsWhite
      ? {
          playerId: guest.playerId,
          socketId: guest.socketId,
          displayName: guest.displayName,
          rating: guest.rating,
          loadout: guestLoadout,
        }
      : {
          playerId: host.playerId,
          socketId: host.socketId,
          displayName: host.displayName,
          rating: host.rating,
          loadout: pending.hostLoadout,
        };

    const gameId = this.spawnGame(whitePlayer, blackPlayer, pending.timeControl);
    return { ok: true, gameId };
  }

  private spawnGame(
    whitePlayer: {
      playerId: string;
      socketId: string | null;
      displayName: string;
      rating: number;
      loadout: Loadout;
    },
    blackPlayer: {
      playerId: string;
      socketId: string | null;
      displayName: string;
      rating: number;
      loadout: Loadout;
    },
    timeControl: TimeControlDto,
  ): string {
    const gameId = crypto.randomUUID();
    const gameRoom = new GameRoom(
      this.io,
      this.persistence,
      gameId,
      whitePlayer,
      blackPlayer,
      timeControl,
      ({ gameId: finishedId, newRatingW, newRatingB }) => {
        const finished = this.games.get(finishedId);
        if (finished) {
          this.activeGameByPlayer.delete(finished.players.w.playerId);
          this.activeGameByPlayer.delete(finished.players.b.playerId);
          const sW = this.sessionsById.get(finished.players.w.playerId);
          if (sW) sW.rating = newRatingW;
          const sB = this.sessionsById.get(finished.players.b.playerId);
          if (sB) sB.rating = newRatingB;
        }
      },
    );

    this.games.set(gameId, gameRoom);
    this.activeGameByPlayer.set(whitePlayer.playerId, gameId);
    this.activeGameByPlayer.set(blackPlayer.playerId, gameId);

    gameRoom.notifyMatchFound();
    return gameId;
  }

  getGame(gameId: string): GameRoom | null {
    return this.games.get(gameId) ?? null;
  }

  handleDisconnect(socketId: string): void {
    const pid = this.playerIdBySocket.get(socketId);
    this.playerIdBySocket.delete(socketId);
    if (!pid) return;

    this.matchmaker.remove(pid);

    const session = this.sessionsById.get(pid);
    if (session && session.socketId === socketId) {
      session.socketId = null;
    }

    for (const [code, room] of this.pendingRooms.entries()) {
      if (room.hostPlayerId === pid) {
        this.pendingRooms.delete(code);
      }
    }

    const gameId = this.activeGameByPlayer.get(pid);
    if (gameId) {
      this.games.get(gameId)?.handleDisconnect(pid);
    }
  }

  cleanupAll(): void {
    this.matchmaker.stop();
    for (const game of this.games.values()) {
      game.cleanup();
    }
    this.games.clear();
    this.pendingRooms.clear();
  }
}
