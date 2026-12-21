import { buildServer } from './app.js';

const start = async () => {
  const port = Number(process.env.PORT ?? 8080);
  const { fastify } = await buildServer({ logger: true });

  const shutdown = async (signal: string) => {
    fastify.log.info({ signal }, 'Received shutdown signal, closing server...');
    try {
      await fastify.close();
      process.exit(0);
    } catch (err) {
      fastify.log.error(err, 'Error during graceful shutdown');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  try {
    await fastify.listen({ port, host: '0.0.0.0' });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

void start();
