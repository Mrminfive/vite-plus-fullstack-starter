import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres';
import { migrate as migrateNodePg } from 'drizzle-orm/node-postgres/migrator';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { Pool } from 'pg';

export type PgDb = PgDatabase<PgQueryResultHKT>;

export interface DatabaseHandle {
  readonly kind: 'postgres' | 'pglite';
  readonly db: PgDb;
  migrate(migrationsFolder?: string): Promise<void>;
  ping(): Promise<void>;
  executeRaw(sql: string): Promise<void>;
  close(): Promise<void>;
}

/**
 * 兼容源码运行（packages/db/src）与服务端产物运行（apps/api/dist）的迁移目录解析。
 */
export function resolveMigrationsFolder(explicitDir?: string): string {
  const candidates = [
    explicitDir,
    process.env.DB_MIGRATIONS_DIR,
    path.resolve(import.meta.dirname, '../migrations'),
    path.resolve(import.meta.dirname, '../../../packages/db/migrations'),
    path.resolve(process.cwd(), 'packages/db/migrations'),
  ].filter((item): item is string => Boolean(item));

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'meta/_journal.json'))) {
      return dir;
    }
  }

  throw new Error(
    `Drizzle migrations folder not found. Checked: ${candidates.join(', ')}. Run "pnpm db:generate" first.`,
  );
}

/**
 * 连接外部 PostgreSQL 实例（Docker 或云托管数据库）。
 */
export function createPostgresHandle(connectionString: string): DatabaseHandle {
  const pool = new Pool({ connectionString });
  const nodeDb = drizzleNodePg(pool);
  const db = nodeDb as unknown as PgDb;

  return {
    kind: 'postgres',
    db,
    async migrate(migrationsFolder?: string) {
      await migrateNodePg(nodeDb, { migrationsFolder: resolveMigrationsFolder(migrationsFolder) });
    },
    async ping() {
      await pool.query('SELECT 1');
    },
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
  const pgliteDb = drizzlePglite(client);
  const db = pgliteDb as unknown as PgDb;

  return {
    kind: 'pglite',
    db,
    async migrate(migrationsFolder?: string) {
      await migratePglite(pgliteDb, {
        migrationsFolder: resolveMigrationsFolder(migrationsFolder),
      });
    },
    async ping() {
      await client.query('SELECT 1');
    },
    async executeRaw(sql: string) {
      await client.exec(sql);
    },
    async close() {
      await client.close();
    },
  };
}
