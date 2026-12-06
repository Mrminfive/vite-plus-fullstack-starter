import type { PgDb } from '@repo/db/client';
import { pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const authSchema = pgSchema('auth');

export const usersTable = authSchema.table('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  role: text('role', { enum: ['member', 'admin'] })
    .notNull()
    .default('member'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export type UserRow = typeof usersTable.$inferSelect;

export const DEMO_USERS = {
  alice: {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Alice (Admin)',
    role: 'admin' as const,
  },
  bob: {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Bob (Member)',
    role: 'member' as const,
  },
} as const;

/**
 * 幂等写入内置示例账号，仅在启用 Demo 认证的环境下执行。
 */
export async function seedDemoUsers(db: PgDb): Promise<void> {
  await db
    .insert(usersTable)
    .values([DEMO_USERS.alice, DEMO_USERS.bob])
    .onConflictDoNothing({ target: usersTable.id });
}
