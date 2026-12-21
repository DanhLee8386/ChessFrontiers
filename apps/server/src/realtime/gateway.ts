import {
  AuthHelloSchema,
  GameIdOnlySchema,
  GameMoveSchema,
  GameReadySchema,
  GameRespondDrawSchema,
  QueueJoinSchema,
  RoomCancelSchema,
  RoomCreateSchema,
  RoomJoinSchema,
} from '@skillchess/protocol';
import { Server, Socket } from 'socket.io';
import { PersistenceService } from '../services/persistence.js';
import { RoomManager } from './roomManager.js';

export function attachRealtimeGateway(io: Server, persistence: PersistenceService): RoomManager {
  const manager = new RoomManager(io, persistence);

  io.on('connection', (socket: Socket) => {
    let eventCount = 0;
    let windowStart = Date.now();

    const checkRateLimit = (): boolean => {
      const now = Date.now();
      if (now - windowStart > 10_000) {
        windowStart = now;
        eventCount = 0;
      }
      eventCount++;
      if (eventCount > 80) {
        socket.emit('error', { code: 'RATE_LIMITED', message: 'Too many requests' });
        return false;
      }
      return true;
    };

    socket.on('auth.hello', async (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = AuthHelloSchema.safeParse(raw ?? {});
      if (!parsed.success) {
        socket.emit('error', { code: 'BAD_PAYLOAD', message: parsed.error.message });
        return;
      }
      const { session, activeGameId } = await manager.authenticate(
        socket.id,
        parsed.data.token,
        parsed.data.displayName,
      );
      socket.emit('auth.ok', {
        playerId: session.playerId,
        token: session.token,
        displayName: session.displayName,
        rating: session.rating,
        activeGameId,
      });
    });

    socket.on('queue.join', (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = QueueJoinSchema.safeParse(raw);
      if (!parsed.success) {
        socket.emit('error', { code: 'BAD_PAYLOAD', message: parsed.error.message });
        return;
      }
      const res = manager.joinQueue(socket.id, parsed.data.loadout, parsed.data.timeControl);
      if (!res.ok) {
        socket.emit('error', { code: res.code, message: res.message });
        return;
      }
      socket.emit('queue.joined', { queuedAt: res.queuedAt, queueSize: res.queueSize });
    });

    socket.on('queue.leave', () => {
      if (!checkRateLimit()) return;
      manager.leaveQueue(socket.id);
      socket.emit('queue.left', {});
    });

    socket.on('room.create', (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = RoomCreateSchema.safeParse(raw);
      if (!parsed.success) {
        socket.emit('error', { code: 'BAD_PAYLOAD', message: parsed.error.message });
        return;
      }
      const res = manager.createPrivateRoom(
        socket.id,
        parsed.data.loadout,
        parsed.data.preferredColor,
        parsed.data.timeControl,
      );
      if (!res.ok) {
        socket.emit('error', { code: res.code, message: res.message });
        return;
      }
      socket.emit('room.created', { code: res.code });
    });

    socket.on('room.cancel', (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = RoomCancelSchema.safeParse(raw);
      if (parsed.success) {
        manager.cancelPrivateRoom(socket.id, parsed.data.code);
      }
    });

    socket.on('room.join', (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = RoomJoinSchema.safeParse(raw);
      if (!parsed.success) {
        socket.emit('error', { code: 'BAD_PAYLOAD', message: parsed.error.message });
        return;
      }
      const res = manager.joinPrivateRoom(socket.id, parsed.data.code, parsed.data.loadout);
      if (!res.ok) {
        socket.emit('error', { code: res.code, message: res.message });
      }
    });

    socket.on('game.ready', (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = GameReadySchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) return;
      manager.getGame(parsed.data.gameId)?.markReady(session.playerId);
    });

    socket.on('game.move', (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = GameMoveSchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) {
        socket.emit('error', { code: 'BAD_PAYLOAD', message: 'Invalid move payload' });
        return;
      }
      manager
        .getGame(parsed.data.gameId)
        ?.handleMove(session.playerId, parsed.data.move, parsed.data.clientSeq);
    });

    socket.on('game.resign', (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = GameIdOnlySchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) return;
      manager.getGame(parsed.data.gameId)?.handleResign(session.playerId);
    });

    socket.on('game.offerDraw', (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = GameIdOnlySchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) return;
      manager.getGame(parsed.data.gameId)?.handleOfferDraw(session.playerId);
    });

    socket.on('game.respondDraw', (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = GameRespondDrawSchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) return;
      manager.getGame(parsed.data.gameId)?.handleRespondDraw(session.playerId, parsed.data.accept);
    });

    socket.on('game.sync', (raw: unknown) => {
      if (!checkRateLimit()) return;
      const parsed = GameIdOnlySchema.safeParse(raw);
      const session = manager.getSessionBySocket(socket.id);
      if (!parsed.success || !session) return;
      const payload = manager.getGame(parsed.data.gameId)?.buildSyncPayload(session.playerId);
      if (payload) {
        socket.emit('game.state', payload);
      } else {
        socket.emit('error', { code: 'GAME_NOT_FOUND', message: 'Game not found' });
      }
    });

    socket.on('disconnect', () => {
      manager.handleDisconnect(socket.id);
    });
  });

  return manager;
}
