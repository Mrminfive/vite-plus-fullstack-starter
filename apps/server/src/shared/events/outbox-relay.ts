import type { UnitOfWork } from '@repo/db/client';
import { outboxEventsTable, type OutboxEventRow } from '@repo/db/outbox';
import { and, asc, eq, inArray, isNull, lte } from 'drizzle-orm';
import type { BaseDomainEvent, DomainEventMap, EventFromMap, EventMapKeys } from './registry';

export interface OutboxDispatchEnvelope<TType extends EventMapKeys<TMap>, TMap = DomainEventMap> {
  readonly id: string;
  readonly event: EventFromMap<TMap, TType>;
  readonly requestId: string | null;
  readonly actorId: string | null;
  readonly retryCount: number;
  readonly createdAt: Date;
}

export type OutboxEventHandler<TType extends EventMapKeys<TMap>, TMap = DomainEventMap> = (
  envelope: OutboxDispatchEnvelope<TType, TMap>,
) => Promise<void> | void;

export interface OutboxRelayLogger {
  info(obj: Record<string, unknown>, msg: string): void;
  warn(obj: Record<string, unknown>, msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
}

export interface OutboxDrainResult {
  processed: number;
  failed: number;
}

export interface OutboxRelay<TMap = DomainEventMap> {
  subscribe<TType extends EventMapKeys<TMap>>(
    eventType: TType,
    handler: OutboxEventHandler<TType, TMap>,
  ): void;
  drainOnce(batchSize?: number): Promise<OutboxDrainResult>;
  start(intervalMs: number): void;
  stop(): Promise<void>;
}

const MAX_BACKOFF_MS = 60_000;
const BASE_BACKOFF_MS = 1_000;

function computeBackoffMs(nextRetryCount: number): number {
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** Math.min(nextRetryCount, 10));
}

function toEnvelope<TMap>(row: OutboxEventRow): OutboxDispatchEnvelope<EventMapKeys<TMap>, TMap> {
  return {
    id: row.id,
    event: {
      eventType: row.eventType,
      eventVersion: row.eventVersion,
      aggregateId: row.aggregateId,
      payload: row.payload,
    } as BaseDomainEvent as EventFromMap<TMap, EventMapKeys<TMap>>,
    requestId: row.requestId,
    actorId: row.actorId,
    retryCount: row.retryCount,
    createdAt: row.createdAt,
  };
}

/**
 * 进程内事务型 Outbox Relay 骨架：
 * 使用 PostgreSQL `FOR UPDATE SKIP LOCKED` 并发安全认领到期事件并派发至订阅者，
 * 失败时按指数退避延后重试；生产规模扩大后可零业务代码改动替换为 Debezium 或独立 Worker。
 */
type AnyOutboxHandler<TMap> = (
  envelope: OutboxDispatchEnvelope<EventMapKeys<TMap>, TMap>,
) => Promise<void> | void;

export function createOutboxRelay<TMap = DomainEventMap>(
  uow: UnitOfWork,
  logger?: OutboxRelayLogger,
): OutboxRelay<TMap> {
  const handlers = new Map<EventMapKeys<TMap>, Set<AnyOutboxHandler<TMap>>>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let inFlight: Promise<void> | null = null;

  const drainOnce = async (batchSize = 20): Promise<OutboxDrainResult> => {
    const subscribedTypes = [...handlers.keys()].filter((t) => (handlers.get(t)?.size ?? 0) > 0);
    if (subscribedTypes.length === 0) {
      return { processed: 0, failed: 0 };
    }

    const now = new Date();
    let processed = 0;
    let failed = 0;

    await uow.run(async (tx) => {
      const dueRows = await tx
        .select()
        .from(outboxEventsTable)
        .where(
          and(
            isNull(outboxEventsTable.processedAt),
            lte(outboxEventsTable.nextAttemptAt, now),
            inArray(outboxEventsTable.eventType, subscribedTypes),
          ),
        )
        .orderBy(asc(outboxEventsTable.nextAttemptAt), asc(outboxEventsTable.createdAt))
        .limit(batchSize)
        .for('update', { skipLocked: true });

      for (const row of dueRows) {
        const eventType = row.eventType as EventMapKeys<TMap>;
        const subscribers = handlers.get(eventType);

        try {
          if (subscribers && subscribers.size > 0) {
            const envelope = toEnvelope<TMap>(row);
            for (const handler of subscribers) {
              await handler(envelope);
            }
          }

          await tx
            .update(outboxEventsTable)
            .set({ processedAt: new Date(), lastError: null })
            .where(eq(outboxEventsTable.id, row.id));
          processed += 1;
        } catch (err) {
          const nextRetryCount = row.retryCount + 1;
          const nextAttemptAt = new Date(Date.now() + computeBackoffMs(nextRetryCount));
          const message = err instanceof Error ? err.message : String(err);

          await tx
            .update(outboxEventsTable)
            .set({
              retryCount: nextRetryCount,
              nextAttemptAt,
              lastError: message,
            })
            .where(eq(outboxEventsTable.id, row.id));

          logger?.warn(
            {
              eventId: row.id,
              eventType: row.eventType,
              retryCount: nextRetryCount,
              nextAttemptAt: nextAttemptAt.toISOString(),
              err: message,
            },
            'Outbox event dispatch failed; scheduled retry',
          );
          failed += 1;
        }
      }
    });

    return { processed, failed };
  };

  const scheduleNext = (intervalMs: number) => {
    if (!running) {
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      inFlight = drainOnce()
        .then(() => undefined)
        .catch((err: unknown) => {
          logger?.error({ err }, 'Outbox relay poll cycle failed');
        })
        .finally(() => {
          inFlight = null;
          scheduleNext(intervalMs);
        });
    }, intervalMs);
    timer.unref();
  };

  return {
    subscribe<TType extends EventMapKeys<TMap>>(
      eventType: TType,
      handler: OutboxEventHandler<TType, TMap>,
    ) {
      let bucket = handlers.get(eventType);
      if (!bucket) {
        bucket = new Set();
        handlers.set(eventType, bucket);
      }
      bucket.add((envelope) => handler(envelope as unknown as OutboxDispatchEnvelope<TType, TMap>));
    },

    drainOnce,

    start(intervalMs: number) {
      if (running || intervalMs <= 0) {
        return;
      }
      running = true;
      scheduleNext(intervalMs);
    },

    async stop() {
      running = false;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (inFlight) {
        await inFlight;
      }
    },
  };
}
