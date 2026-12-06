import { createPgliteHandle, createPostgresHandle } from '@repo/db/client';
import { parseServerEnv } from '@repo/env/server';
import { buildApp } from './app';
import { seedDemoUsers } from './features/auth/public';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function main() {
  const env = parseServerEnv();
  const dbHandle = env.DATABASE_URL
    ? createPostgresHandle(env.DATABASE_URL)
    : await createPgliteHandle(env.PGLITE_DATA_DIR);

  await dbHandle.migrate(env.DB_MIGRATIONS_DIR);
  if (env.ENABLE_DEMO_AUTH) {
    await seedDemoUsers(dbHandle.db);
  }

  const app = await buildApp({
    dbHandle,
    demoAuthEnabled: env.ENABLE_DEMO_AUTH,
    secureCookies: env.NODE_ENV === 'production',
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    app.log.info({ signal }, 'Shutting down gracefully');

    const forceTimer = setTimeout(() => {
      app.log.error('Graceful shutdown timed out; forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    try {
      await app.close();
      await dbHandle.close();
      clearTimeout(forceTimer);
      process.exit(0);
    } catch (err) {
      app.log.error({ err }, 'Error during graceful shutdown');
      process.exit(1);
    }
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
