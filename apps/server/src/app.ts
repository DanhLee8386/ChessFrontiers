import cors from '@fastify/cors';
import Fastify, { FastifyInstance } from 'fastify';
import { Server as SocketIOServer } from 'socket.io';
import { RULESET_VERSION } from '@skillchess/engine';
import { createDbConnection } from './db/client.js';
import { registerHttpRoutes } from './http/routes.js';
import { attachRealtimeGateway } from './realtime/gateway.js';
import { RoomManager } from './realtime/roomManager.js';
import { PersistenceService } from './services/persistence.js';

export interface ServerBundle {
  fastify: FastifyInstance;
  io: SocketIOServer;
  roomManager: RoomManager;
  persistence: PersistenceService;
}

export async function buildServer(options?: {
  logger?: boolean;
  corsOrigin?: string;
  databaseUrl?: string;
}): Promise<ServerBundle> {
  const corsOrigin = options?.corsOrigin ?? process.env.CORS_ORIGIN ?? '*';
  const fastify = Fastify({ logger: options?.logger ?? true });

  await fastify.register(cors, {
    origin: corsOrigin === '*' ? true : corsOrigin.split(','),
    credentials: true,
  });

  const dbConn = createDbConnection(options?.databaseUrl);
  const persistence = new PersistenceService(dbConn?.db ?? null);

  fastify.get('/health', async () => {
    return {
      status: 'ok',
      rulesetVersion: RULESET_VERSION,
      database: dbConn ? 'postgres' : 'memory',
    };
  });

  registerHttpRoutes(fastify, persistence);

  const io = new SocketIOServer(fastify.server, {
    cors: {
      origin: corsOrigin === '*' ? true : corsOrigin.split(','),
      credentials: true,
    },
    maxHttpBufferSize: 64 * 1024,
  });

  const roomManager = attachRealtimeGateway(io, persistence);

  fastify.addHook('onClose', async () => {
    roomManager.cleanupAll();
    io.close();
    if (dbConn) {
      await dbConn.pool.end();
    }
  });

  return { fastify, io, roomManager, persistence };
}
