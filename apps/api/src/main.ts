import { createPgliteHandle, createPostgresHandle } from '@repo/db/client';
import { OUTBOX_BOOTSTRAP_SQL } from '@repo/db/outbox';
import { parseServerEnv } from '@repo/env/server';
import { buildApp } from './app';
import { AUTH_BOOTSTRAP_SQL } from './features/auth/public';
import { TASKS_BOOTSTRAP_SQL } from './features/tasks/public';

async function main() {
  const env = parseServerEnv();
  const dbHandle = env.DATABASE_URL
    ? createPostgresHandle(env.DATABASE_URL)
    : await createPgliteHandle(env.PGLITE_DATA_DIR);

  await dbHandle.executeRaw(OUTBOX_BOOTSTRAP_SQL);
  await dbHandle.executeRaw(AUTH_BOOTSTRAP_SQL);
  await dbHandle.executeRaw(TASKS_BOOTSTRAP_SQL);

  const app = await buildApp({ dbHandle });

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Shutting down gracefully');
    await app.close();
    await dbHandle.close();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  await app.listen({ port: env.PORT, host: env.HOST });
}

void main().catch((err: unknown) => {
  console.error('Failed to start API server:', err);
  process.exit(1);
});
