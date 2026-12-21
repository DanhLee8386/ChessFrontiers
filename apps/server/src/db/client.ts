import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.js';

export type DrizzleDb = NodePgDatabase<typeof schema>;

export interface DbConnection {
  db: DrizzleDb;
  pool: pg.Pool;
}

export function createDbConnection(connectionString?: string): DbConnection | null {
  const url = connectionString ?? process.env.DATABASE_URL;
  if (!url) return null;
  const pool = new pg.Pool({ connectionString: url });
  const db = drizzle(pool, { schema });
  return { db, pool };
}
