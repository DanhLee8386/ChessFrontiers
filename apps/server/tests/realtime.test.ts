import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as ioClient, Socket } from 'socket.io-client';
import { algebraicToSq, DEFAULT_LOADOUT, GameState } from '@skillchess/engine';
import {
  AuthOkPayload,
  GameMovedPayload,
  GameOverPayload,
  GameRejectedPayload,
  GameStartPayload,
  GameSyncStatePayload,
  MatchFoundPayload,
  RoomCreatedPayload,
} from '@skillchess/protocol';
import { buildServer, ServerBundle } from '../src/app.js';

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${event}`)), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('Realtime Private Room & Authoritative GameRoom', () => {
  let bundle: ServerBundle;
  let baseUrl: string;

  beforeAll(async () => {
    bundle = await buildServer({ logger: false });
    const address = await bundle.fastify.listen({ port: 0, host: '127.0.0.1' });
    baseUrl = address;
  });

  afterAll(async () => {
    await bundle.fastify.close();
  });

  const connectClient = async (displayName: string, token?: string) => {
    const socket = ioClient(baseUrl, { transports: ['websocket'] });
    await waitForEvent(socket, 'connect');
    const authPromise = waitForEvent<AuthOkPayload>(socket, 'auth.ok');
    socket.emit('auth.hello', { displayName, token });
    const auth = await authPromise;
    return { socket, auth };
  };

  it('plays a private room match, rejects illegal/out-of-turn moves, masks stealth knight, reconnects & resigns', async () => {
    const p1 = await connectClient('Alice');
    const p2 = await connectClient('Bob');

    try {
      // 1. Alice creates private room as White with knight_assassin
      const createdP = waitForEvent<RoomCreatedPayload>(p1.socket, 'room.created');
      p1.socket.emit('room.create', {
        loadout: { ...DEFAULT_LOADOUT, N: 'knight_assassin' },
        preferredColor: 'w',
      });
      const { code } = await createdP;
      expect(code).toHaveLength(6);

      // 2. Bob joins private room as Black
      const match1P = waitForEvent<MatchFoundPayload>(p1.socket, 'match.found');
      const match2P = waitForEvent<MatchFoundPayload>(p2.socket, 'match.found');
      p2.socket.emit('room.join', { code, loadout: DEFAULT_LOADOUT });
      const [m1, m2] = await Promise.all([match1P, match2P]);

      expect(m1.gameId).toBe(m2.gameId);
      expect(m1.color).toBe('w');
      expect(m2.color).toBe('b');
      expect(m2.loadouts.w.N).toBe('knight_assassin');

      // 3. Both click Ready -> game.start
      const start1P = waitForEvent<GameStartPayload>(p1.socket, 'game.start');
      const start2P = waitForEvent<GameStartPayload>(p2.socket, 'game.start');
      p1.socket.emit('game.ready', { gameId: m1.gameId });
      p2.socket.emit('game.ready', { gameId: m1.gameId });
      await Promise.all([start1P, start2P]);

      // 4. Bob tries to move out of turn -> rejected
      const rejectOutOfTurnP = waitForEvent<GameRejectedPayload>(p2.socket, 'game.rejected');
      p2.socket.emit('game.move', {
        gameId: m1.gameId,
        move: { kind: 'normal', from: algebraicToSq('e7'), to: algebraicToSq('e5') },
        clientSeq: 1,
      });
      const rej1 = await rejectOutOfTurnP;
      expect(rej1.reason).toBe('NOT_YOUR_TURN');

      // 5. Alice tries an illegal move -> rejected
      const rejectIllegalP = waitForEvent<GameRejectedPayload>(p1.socket, 'game.rejected');
      p1.socket.emit('game.move', {
        gameId: m1.gameId,
        move: { kind: 'normal', from: algebraicToSq('e2'), to: algebraicToSq('e5') },
        clientSeq: 1,
      });
      const rej2 = await rejectIllegalP;
      expect(rej2.reason).toBe('ILLEGAL_MOVE');

      // 6. Alice moves knight_assassin g1 -> f3 (empty square => becomes invisible!)
      const moved1P = waitForEvent<GameMovedPayload>(p1.socket, 'game.moved');
      const moved2P = waitForEvent<GameMovedPayload>(p2.socket, 'game.moved');
      p1.socket.emit('game.move', {
        gameId: m1.gameId,
        move: { kind: 'normal', from: algebraicToSq('g1'), to: algebraicToSq('f3') },
        clientSeq: 2,
      });
      const [mv1, mv2] = await Promise.all([moved1P, moved2P]);

      expect(mv1.notation).toBe('Nf3');
      expect(mv1.ply).toBe(1);
      // White sees own invisible knight
      expect((mv1.state as GameState).board[algebraicToSq('f3')]?.type).toBe('N');
      expect(mv1.opponentInvisibleCount).toBe(0);
      // Black does NOT see White's invisible knight on f3!
      expect((mv2.state as GameState).board[algebraicToSq('f3')]).toBeNull();
      expect(mv2.opponentInvisibleCount).toBe(1);

      // 7. Bob disconnects and reconnects with his saved token -> activeGameId restored + game.sync
      p2.socket.disconnect();
      const p2Reconnected = await connectClient('Bob', p2.auth.token);
      expect(p2Reconnected.auth.activeGameId).toBe(m1.gameId);

      const syncP = waitForEvent<GameSyncStatePayload>(p2Reconnected.socket, 'game.state');
      p2Reconnected.socket.emit('game.sync', { gameId: m1.gameId });
      const synced = await syncP;
      expect(synced.ply).toBe(1);
      expect(synced.opponentInvisibleCount).toBe(1);
      expect((synced.state as GameState).board[algebraicToSq('f3')]).toBeNull();

      // 8. Bob resigns -> both receive game.over (White wins)
      const over1P = waitForEvent<GameOverPayload>(p1.socket, 'game.over');
      const over2P = waitForEvent<GameOverPayload>(p2Reconnected.socket, 'game.over');
      p2Reconnected.socket.emit('game.resign', { gameId: m1.gameId });
      const [o1, o2] = await Promise.all([over1P, over2P]);
      expect(o1.winner).toBe('w');
      expect(o1.reason).toBe('resign');
      expect(o2.winner).toBe('w');

      p2Reconnected.socket.disconnect();
    } finally {
      p1.socket.disconnect();
      p2.socket.disconnect();
    }
  });
});
