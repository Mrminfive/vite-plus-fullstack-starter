import { createPgliteHandle } from '@repo/db/client';
import { outboxEventsTable } from '@repo/db/outbox';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { runWithRequestContext } from '@/shared/context';
import { createOutboxRelay, type OutboxDispatchEnvelope } from '../outbox-relay';
import { type BaseDomainEvent, recordDomainEvent } from '../registry';

const ACTOR_ID = '00000000-0000-4000-8000-000000000001';

/**
 * 使用与具体业务 Feature 无关的测试事件契约，确保即使删除业务示例域，Outbox 底座测试依然独立可运行。
 */
interface TestEventMap {
  'test.created': BaseDomainEvent<
    'test.created',
    { readonly entityId: string; readonly label: string }
  >;
  'test.failed': BaseDomainEvent<'test.failed', { readonly entityId: string }>;
  'test.ignored': BaseDomainEvent<'test.ignored', { readonly entityId: string }>;
}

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
          await recordDomainEvent<TestEventMap['test.created']>(tx, {
            eventType: 'test.created',
            eventVersion: 1,
            aggregateId: 'entity-1',
            payload: {
              entityId: 'entity-1',
              label: 'Verify Outbox Relay',
            },
          });
        });
      },
    );

    const received: OutboxDispatchEnvelope<'test.created', TestEventMap>[] = [];
    const relay = createOutboxRelay<TestEventMap>(dbHandle.uow);
    relay.subscribe('test.created', (envelope) => {
      received.push(envelope);
    });

    const firstDrain = await relay.drainOnce();
    expect(firstDrain).toEqual({ processed: 1, failed: 0 });
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      requestId: 'req-als-trace-1',
      actorId: ACTOR_ID,
      event: {
        eventType: 'test.created',
        eventVersion: 1,
        aggregateId: 'entity-1',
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
      await recordDomainEvent<TestEventMap['test.failed']>(tx, {
        eventType: 'test.failed',
        eventVersion: 1,
        aggregateId: 'entity-2',
        payload: { entityId: 'entity-2' },
      });
    });

    const relay = createOutboxRelay<TestEventMap>(dbHandle.uow);
    relay.subscribe('test.failed', () => {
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
      await recordDomainEvent<TestEventMap['test.ignored']>(tx, {
        eventType: 'test.ignored',
        eventVersion: 1,
        aggregateId: 'entity-3',
        payload: { entityId: 'entity-3' },
      });
    });

    const relay = createOutboxRelay<TestEventMap>(dbHandle.uow);
    relay.subscribe('test.created', () => undefined);

    const result = await relay.drainOnce();
    expect(result).toEqual({ processed: 0, failed: 0 });

    const [row] = await dbHandle.db.select().from(outboxEventsTable);
    expect(row?.processedAt).toBeNull();
  });
});
