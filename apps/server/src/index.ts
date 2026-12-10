import Fastify from 'fastify';
import { RULESET_VERSION } from '@skillchess/engine';

const server = Fastify({ logger: true });

server.get('/health', async () => {
  return { status: 'ok', rulesetVersion: RULESET_VERSION };
});

const start = async () => {
  try {
    await server.listen({ port: 8080, host: '0.0.0.0' });
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();
