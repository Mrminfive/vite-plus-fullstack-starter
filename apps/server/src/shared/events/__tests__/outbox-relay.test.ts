import { createPgliteHandle } from '@repo/db/client';
import { outboxEventsTable } from '@repo/db/outbox';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { runWithRequestContext } from '../../context';
import { createOutboxRelay, type OutboxDispatchEnvelope } from '../outbox-relay';
import { recordDomainEvent } from '../registry';

const ACTOR_ID = '00000000-0000-4000-8000-000000000001';

describe('OutboxRelay (FOR UPDATE SKIP LOCKED + ALS context propagation + retry backoff)', () => {
  let dbHandle: Awaited<ReturnType<typeof createPgliteHandle>>;

  beforeAll(async () => {
    dbHandle = await createPgliteHandle();
    await dbHandle.migrate();
  });

  beforeEach(async () => {
    await dbHandle.executeRaw('TRUNCATE TABLE shared.outbox_events;');
  });

  afterAll(async () => {
    await dbHandle.close();
  });

  it('captures ALS requestId/actorId on write, dispatches to subscribers, and marks processedAt', async () => {
    await runWithRequestContext(
      {
        requestId: 'req-als-trace-1',
        actor: { id: ACTOR_ID, name: 'Alice (Admin)', role: 'admin' },
      },
      async () => {
        await dbHandle.uow.run(async (tx) => {
          await recordDomainEvent(tx, {
            eventType: 'tasks.created',
            eventVersion: 1,
            aggregateId: 'task-1',
            payload: {
              taskId: 'task-1',
              title: 'Verify Outbox Relay',
              createdByUserId: ACTOR_ID,
            },
          });
        });
      },
    );

    const received: OutboxDispatchEnvelope<'tasks.created'>[] = [];
    const relay = createOutboxRelay(dbHandle.uow);
    relay.subscribe('tasks.created', (envelope) => {
      received.push(envelope);
    });

    const firstDrain = await relay.drainOnce();
    expect(firstDrain).toEqual({ processed: 1, failed: 0 });
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      requestId: 'req-als-trace-1',
      actorId: ACTOR_ID,
      event: {
        eventType: 'tasks.created',
        eventVersion: 1,
        aggregateId: 'task-1',
      },
    });

    const rows = await dbHandle.db.select().from(outboxEventsTable);
    expect(rows[0]?.processedAt).toBeInstanceOf(Date);
    expect(rows[0]?.lastError).toBeNull();

    // 已处理事件不会被重复派发
    const secondDrain = await relay.drainOnce();
    expect(secondDrain).toEqual({ processed: 0, failed: 0 });
    expect(received).toHaveLength(1);
  });

  it('records lastError and schedules exponential backoff when subscriber throws', async () => {
    await dbHandle.uow.run(async (tx) => {
      await recordDomainEvent(tx, {
        eventType: 'tasks.completed',
        eventVersion: 1,
        aggregateId: 'task-2',
        payload: { taskId: 'task-2', title: 'Failing handler test' },
      });
    });

    const relay = createOutboxRelay(dbHandle.uow);
    relay.subscribe('tasks.completed', () => {
      throw new Error('Downstream webhook timeout');
    });

    const before = Date.now();
    const result = await relay.drainOnce();
    expect(result).toEqual({ processed: 0, failed: 1 });

    const [row] = await dbHandle.db.select().from(outboxEventsTable);
    expect(row?.processedAt).toBeNull();
    expect(row?.retryCount).toBe(1);
    expect(row?.lastError).toBe('Downstream webhook timeout');
    expect(row?.nextAttemptAt.getTime()).toBeGreaterThan(before);
  });

  it('leaves unsubscribed event types untouched instead of silently marking them processed', async () => {
    await dbHandle.uow.run(async (tx) => {
      await recordDomainEvent(tx, {
        eventType: 'tasks.deleted',
        eventVersion: 1,
        aggregateId: 'task-3',
        payload: { taskId: 'task-3', title: 'Unsubscribed event' },
      });
    });

    const relay = createOutboxRelay(dbHandle.uow);
    relay.subscribe('tasks.created', () => undefined);

    const result = await relay.drainOnce();
    expect(result).toEqual({ processed: 0, failed: 0 });

    const [row] = await dbHandle.db.select().from(outboxEventsTable);
    expect(row?.processedAt).toBeNull();
  });
});
