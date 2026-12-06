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

/**
 * 统一的数据库执行器类型，兼容顶层连接与事务句柄，避免业务代码强转 tx。
 */
export type DbExecutor = Pick<PgDb, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;

/**
 * 工作单元（Unit of Work）：由应用用例层按需开启事务，共享同一事务执行器。
 */
export interface UnitOfWork {
  run<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T>;
}

export function createUnitOfWork(db: PgDb): UnitOfWork {
  return {
    run(work) {
      return db.transaction(async (tx) => work(tx as unknown as DbExecutor));
    },
  };
}

export interface DatabaseHandle {
  readonly kind: 'postgres' | 'pglite';
  readonly db: PgDb;
  readonly uow: UnitOfWork;
  migrate(migrationsFolder?: string): Promise<void>;
  ping(): Promise<void>;
  executeRaw(sql: string): Promise<void>;
  close(): Promise<void>;
}

/**
 * 兼容源码运行（packages/db/src）与服务端产物运行（apps/server/dist）的迁移目录解析。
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
  pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL idle pool client error:', err);
  });
  const nodeDb = drizzleNodePg(pool);
  const db = nodeDb as unknown as PgDb;

  return {
    kind: 'postgres',
    db,
    uow: createUnitOfWork(db),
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
    uow: createUnitOfWork(db),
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
