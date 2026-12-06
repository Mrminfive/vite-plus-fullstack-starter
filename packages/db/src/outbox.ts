import { sql } from 'drizzle-orm';
import { index, jsonb, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { PgDb } from './client';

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
    aggregateId: text('aggregate_id').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (table) => [
    index('outbox_events_unprocessed_idx')
      .on(table.createdAt)
      .where(sql`${table.processedAt} IS NULL`),
  ],
);

export interface NewOutboxEvent {
  eventType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
}

export async function appendOutboxEvent(db: PgDb, event: NewOutboxEvent): Promise<void> {
  await db.insert(outboxEventsTable).values({
    eventType: event.eventType,
    aggregateId: event.aggregateId,
    payload: event.payload,
  });
}
