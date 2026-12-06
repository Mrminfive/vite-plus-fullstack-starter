import { createPgliteHandle, createPostgresHandle } from '@repo/db/client';
import { parseServerEnv } from '@repo/env/server';
import { buildApp } from '@/app';
import { seedDemoUsers } from '@/features/auth/public';
import { TASK_EVENT_TYPES } from '@/features/tasks/public';
import { createOutboxRelay } from '@/shared/events/outbox-relay';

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
    rateLimitMax: env.RATE_LIMIT_MAX,
    exposeOpenApi: env.NODE_ENV !== 'production',
  });

  const outboxRelay = createOutboxRelay(dbHandle.uow, app.log);
  for (const eventType of TASK_EVENT_TYPES) {
    outboxRelay.subscribe(eventType, (envelope) => {
      app.log.info(
        {
          eventId: envelope.id,
          eventType: envelope.event.eventType,
          aggregateId: envelope.event.aggregateId,
          requestId: envelope.requestId,
          actorId: envelope.actorId,
        },
        'Dispatched outbox domain event',
      );
    });
  }
  if (env.OUTBOX_POLL_INTERVAL_MS > 0) {
    outboxRelay.start(env.OUTBOX_POLL_INTERVAL_MS);
  }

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
      await outboxRelay.stop();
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
