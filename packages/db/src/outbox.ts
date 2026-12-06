import { sql } from 'drizzle-orm';
import { index, integer, jsonb, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { DbExecutor } from './client';

export const sharedInfraSchema = pgSchema('shared');

/**
 * 事务型 Outbox 表，用于跨 Feature 异步事件解耦。
 * 各 Feature 在写入业务表的同一 PostgreSQL 事务中向此表追加领域事件。
 */
export const outboxEventsTable = sharedInfraSchema.table(
  'outbox_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventType: text('event_type').notNull(),
    eventVersion: integer('event_version').default(1).notNull(),
    aggregateId: text('aggregate_id').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    requestId: text('request_id'),
    actorId: uuid('actor_id'),
    retryCount: integer('retry_count').default(0).notNull(),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).defaultNow().notNull(),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (table) => [
    index('outbox_events_unprocessed_idx')
      .on(table.nextAttemptAt, table.createdAt)
      .where(sql`${table.processedAt} IS NULL`),
  ],
);

export type OutboxEventRow = typeof outboxEventsTable.$inferSelect;

export interface NewOutboxEvent {
  eventType: string;
  eventVersion?: number;
  aggregateId: string;
  payload: Record<string, unknown>;
  requestId?: string | null;
  actorId?: string | null;
}

export async function appendOutboxEvent(db: DbExecutor, event: NewOutboxEvent): Promise<void> {
  await db.insert(outboxEventsTable).values({
    eventType: event.eventType,
    eventVersion: event.eventVersion ?? 1,
    aggregateId: event.aggregateId,
    payload: event.payload,
    requestId: event.requestId ?? null,
    actorId: event.actorId ?? null,
  });
}
