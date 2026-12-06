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
 * 连接外部 PostgreSQL 实例（Docker 或云托管数据库）。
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
 * 启动嵌入式 PostgreSQL（PGlite WASM），用于零 Docker 依赖的本地开发与测试。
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
