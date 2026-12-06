import { pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const tasksSchema = pgSchema('tasks');

export const tasksTable = tasksSchema.table('items', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  status: text('status', { enum: ['todo', 'in_progress', 'done'] })
    .notNull()
    .default('todo'),
  // Cross-feature owner reference: store UUID only, NEVER add a cross-schema FK to auth.users
  createdByUserId: uuid('created_by_user_id').notNull(),
  idempotencyKey: text('idempotency_key').unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export type TaskRow = typeof tasksTable.$inferSelect;

export const TASKS_BOOTSTRAP_SQL = `
  CREATE SCHEMA IF NOT EXISTS tasks;
  CREATE TABLE IF NOT EXISTS tasks.items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
    created_by_user_id uuid NOT NULL,
    idempotency_key text UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );
`;
