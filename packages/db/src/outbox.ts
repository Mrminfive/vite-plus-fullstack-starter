import { jsonb, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { PgDb } from './client';

export const sharedInfraSchema = pgSchema('shared');

/**
 * Transactional Outbox table for decoupled cross-feature async events.
 * Features write domain events here inside the same PG transaction as their own tables.
 */
export const outboxEventsTable = sharedInfraSchema.table('outbox_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  eventType: text('event_type').notNull(),
  aggregateId: text('aggregate_id').notNull(),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }),
});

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

export const OUTBOX_BOOTSTRAP_SQL = `
  CREATE SCHEMA IF NOT EXISTS shared;
  CREATE TABLE IF NOT EXISTS shared.outbox_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type text NOT NULL,
    aggregate_id text NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    processed_at timestamptz
  );
`;
