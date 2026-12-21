import { FastifyInstance, FastifyRequest } from 'fastify';
import { RULESET_VERSION, validateLoadout } from '@skillchess/engine';
import { CreatePresetBodySchema, GuestAuthBodySchema } from '@skillchess/protocol';
import { SKILLS_METADATA } from '@skillchess/skill-data';
import { PersistenceService } from '../services/persistence.js';

function extractBearerToken(req: FastifyRequest): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}

export function registerHttpRoutes(fastify: FastifyInstance, persistence: PersistenceService): void {
  fastify.get('/skills', async () => {
    return {
      rulesetVersion: RULESET_VERSION,
      skills: SKILLS_METADATA,
    };
  });

  fastify.post('/auth/guest', async (req, reply) => {
    const parsed = GuestAuthBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ error: 'BAD_REQUEST', details: parsed.error.issues });
    }
    const { user, token } = await persistence.createGuestUser(parsed.data.displayName);
    return {
      token,
      user: {
        id: user.id,
        displayName: user.displayName,
        isGuest: user.isGuest,
        rating: user.rating,
      },
    };
  });

  fastify.get('/me', async (req, reply) => {
    const token = extractBearerToken(req);
    if (!token) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    const user = await persistence.getUserByToken(token);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    return {
      id: user.id,
      displayName: user.displayName,
      isGuest: user.isGuest,
      rating: user.rating,
      createdAt: user.createdAt,
    };
  });

  fastify.get('/me/loadouts', async (req, reply) => {
    const token = extractBearerToken(req);
    if (!token) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    const user = await persistence.getUserByToken(token);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    const presets = await persistence.listPresets(user.id);
    return { presets };
  });

  fastify.post('/me/loadouts', async (req, reply) => {
    const token = extractBearerToken(req);
    if (!token) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    const user = await persistence.getUserByToken(token);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });

    const parsed = CreatePresetBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'BAD_REQUEST', details: parsed.error.issues });
    }
    const validation = validateLoadout(parsed.data.loadout);
    if (!validation.ok) {
      return reply.code(400).send({ error: 'INVALID_LOADOUT', details: validation.errors });
    }

    const preset = await persistence.createPreset(user.id, parsed.data.name, parsed.data.loadout);
    return reply.code(201).send({ preset });
  });

  fastify.delete<{ Params: { id: string } }>('/me/loadouts/:id', async (req, reply) => {
    const token = extractBearerToken(req);
    if (!token) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    const user = await persistence.getUserByToken(token);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });

    const deleted = await persistence.deletePreset(user.id, req.params.id);
    if (!deleted) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  fastify.get('/me/games', async (req, reply) => {
    const token = extractBearerToken(req);
    if (!token) return reply.code(401).send({ error: 'UNAUTHORIZED' });
    const user = await persistence.getUserByToken(token);
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED' });

    const list = await persistence.listUserGames(user.id, 30);
    return { games: list };
  });

  fastify.get<{ Params: { id: string } }>('/games/:id', async (req, reply) => {
    const game = await persistence.getGameById(req.params.id);
    if (!game) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { game };
  });
}
