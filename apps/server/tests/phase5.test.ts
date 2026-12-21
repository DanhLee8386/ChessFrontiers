import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as ioClient, Socket } from 'socket.io-client';
import { algebraicToSq, DEFAULT_LOADOUT } from '@skillchess/engine';
import {
  AuthOkPayload,
  GameMovedPayload,
  GameOverPayload,
  GameStartPayload,
  MatchFoundPayload,
} from '@skillchess/protocol';
import { buildServer, ServerBundle } from '../src/app.js';
import { calculateElo } from '../src/services/rating.js';

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${event}`)), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('Phase 5: Elo Rating, Matchmaking Queue, Persistence & REST API', () => {
  it('calculates symmetric Elo deltas accurately', () => {
    const eq = calculateElo(1200, 1200, 1);
    expect(eq.deltaW).toBe(16);
    expect(eq.deltaB).toBe(-16);
    expect(eq.newRatingW).toBe(1216);
    expect(eq.newRatingB).toBe(1184);

    const draw = calculateElo(1200, 1200, 0.5);
    expect(draw.deltaW).toBe(0);
    expect(draw.deltaB).toBe(0);
  });

  describe('Server Matchmaking + Persistence + REST API', () => {
    let bundle: ServerBundle;
    let baseUrl: string;

    beforeAll(async () => {
      bundle = await buildServer({ logger: false });
      baseUrl = await bundle.fastify.listen({ port: 0, host: '127.0.0.1' });
    });

    afterAll(async () => {
      await bundle.fastify.close();
    });

    const connectClient = async (displayName: string) => {
      const socket = ioClient(baseUrl, { transports: ['websocket'] });
      await waitForEvent(socket, 'connect');
      const authP = waitForEvent<AuthOkPayload>(socket, 'auth.ok');
      socket.emit('auth.hello', { displayName });
      const auth = await authP;
      return { socket, auth };
    };

    it('serves GET /skills and manages guest presets via REST API', async () => {
      const skillsRes = await bundle.fastify.inject({ method: 'GET', url: '/skills' });
      expect(skillsRes.statusCode).toBe(200);
      const skillsBody = skillsRes.json();
      expect(skillsBody.skills).toHaveLength(18);

      const authRes = await bundle.fastify.inject({
        method: 'POST',
        url: '/auth/guest',
        payload: { displayName: 'RestPlayer' },
      });
      expect(authRes.statusCode).toBe(200);
      const { token, user } = authRes.json();
      expect(user.rating).toBe(1200);

      // Save preset
      const createRes = await bundle.fastify.inject({
        method: 'POST',
        url: '/me/loadouts',
        headers: { authorization: `Bearer ${token}` },
        payload: { name: 'Aggro', loadout: { ...DEFAULT_LOADOUT, R: 'rook_pierce' } },
      });
      expect(createRes.statusCode).toBe(201);
      const presetId = createRes.json().preset.id;

      // List presets
      const listRes = await bundle.fastify.inject({
        method: 'GET',
        url: '/me/loadouts',
        headers: { authorization: `Bearer ${token}` },
      });
      expect(listRes.json().presets).toHaveLength(1);

      // Delete preset
      const delRes = await bundle.fastify.inject({
        method: 'DELETE',
        url: `/me/loadouts/${presetId}`,
        headers: { authorization: `Bearer ${token}` },
      });
      expect(delRes.statusCode).toBe(200);
    });

    it('matches 2 queued players, plays & finishes game, updates Elo, and persists replay', async () => {
      const p1 = await connectClient('QueueAlice');
      const p2 = await connectClient('QueueBob');

      try {
        const match1P = waitForEvent<MatchFoundPayload>(p1.socket, 'match.found');
        const match2P = waitForEvent<MatchFoundPayload>(p2.socket, 'match.found');

        p1.socket.emit('queue.join', { loadout: DEFAULT_LOADOUT });
        p2.socket.emit('queue.join', { loadout: { ...DEFAULT_LOADOUT, P: 'pawn_retreat' } });

        const [m1, m2] = await Promise.all([match1P, match2P]);
        expect(m1.gameId).toBe(m2.gameId);
        expect(m1.color).not.toBe(m2.color);

        const white = m1.color === 'w' ? p1 : p2;
        const black = m1.color === 'b' ? p1 : p2;

        const start1P = waitForEvent<GameStartPayload>(white.socket, 'game.start');
        const start2P = waitForEvent<GameStartPayload>(black.socket, 'game.start');
        white.socket.emit('game.ready', { gameId: m1.gameId });
        black.socket.emit('game.ready', { gameId: m1.gameId });
        await Promise.all([start1P, start2P]);

        // White plays e2-e3 (legal for both pawn_default and pawn_retreat regardless of random color)
        const mvP = waitForEvent<GameMovedPayload>(white.socket, 'game.moved');
        white.socket.emit('game.move', {
          gameId: m1.gameId,
          move: { kind: 'normal', from: algebraicToSq('e2'), to: algebraicToSq('e3') },
          clientSeq: 1,
        });
        await mvP;

        // Black resigns -> White +16 Elo, Black -16 Elo
        const overW = waitForEvent<GameOverPayload>(white.socket, 'game.over');
        const overB = waitForEvent<GameOverPayload>(black.socket, 'game.over');
        black.socket.emit('game.resign', { gameId: m1.gameId });
        const [ow, ob] = await Promise.all([overW, overB]);

        expect(ow.winner).toBe('w');
        expect(ow.ratingDelta).toBe(16);
        expect(ob.ratingDelta).toBe(-16);

        // Verify persisted game & moves via REST API
        const gameRes = await bundle.fastify.inject({ method: 'GET', url: `/games/${m1.gameId}` });
        expect(gameRes.statusCode).toBe(200);
        const { game } = gameRes.json();
        expect(game.status).toBe('finished');
        expect(game.result).toBe('1-0');
        expect(game.moves).toHaveLength(1);
        expect(game.moves[0].notation).toBe('e3');

        // Verify /me returns updated Elo rating
        const meRes = await bundle.fastify.inject({
          method: 'GET',
          url: '/me',
          headers: { authorization: `Bearer ${white.auth.token}` },
        });
        expect(meRes.json().rating).toBe(1216);

        // Verify /me/games lists the game
        const histRes = await bundle.fastify.inject({
          method: 'GET',
          url: '/me/games',
          headers: { authorization: `Bearer ${white.auth.token}` },
        });
        expect(histRes.json().games).toHaveLength(1);
      } finally {
        p1.socket.disconnect();
        p2.socket.disconnect();
      }
    });
  });
});
