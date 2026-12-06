import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { Pool } from 'pg';

export type PgDb = PgDatabase<PgQueryResultHKT>;

export interface DatabaseHandle {
  readonly kind: 'postgres' | 'pglite';
  readonly db: PgDb;
  executeRaw(sql: string): Promise<void>;
  close(): Promise<void>;
}

/**
 * Connects to an external PostgreSQL server (Docker / managed cloud PG).
 */
export function createPostgresHandle(connectionString: string): DatabaseHandle {
  const pool = new Pool({ connectionString });
  const db = drizzleNodePg(pool) as unknown as PgDb;

  return {
    kind: 'postgres',
    db,
    async executeRaw(sql: string) {
      await pool.query(sql);
    },
    async close() {
      await pool.end();
    },
  };
}

/**
 * Starts an embedded PostgreSQL (PGlite WASM) instance for zero-Docker tests and local dev.
 */
export async function createPgliteHandle(dataDir?: string): Promise<DatabaseHandle> {
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  await client.waitReady;
  const db = drizzlePglite(client) as unknown as PgDb;

  return {
    kind: 'pglite',
    db,
    async executeRaw(sql: string) {
      await client.exec(sql);
    },
    async close() {
      await client.close();
    },
  };
}
