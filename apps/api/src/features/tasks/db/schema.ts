import { pgSchema, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

export const tasksSchema = pgSchema('tasks');

export const tasksTable = tasksSchema.table(
  'items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    status: text('status', { enum: ['todo', 'in_progress', 'done'] })
      .notNull()
      .default('todo'),
    // 跨 Feature 归属引用：仅保存用户 UUID，严禁建跨 Schema 外键指向 auth.users
    createdByUserId: uuid('created_by_user_id').notNull(),
    idempotencyKey: text('idempotency_key'),
    idempotencyPayloadHash: text('idempotency_payload_hash'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    // 按用户隔离幂等键，防止不同用户使用相同 key 时发生跨用户数据命中
    uniqueIndex('tasks_user_idempotency_key_uidx').on(table.createdByUserId, table.idempotencyKey),
  ],
);

export type TaskRow = typeof tasksTable.$inferSelect;
