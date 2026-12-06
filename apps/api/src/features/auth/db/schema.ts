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

export const AUTH_BOOTSTRAP_SQL = `
  CREATE SCHEMA IF NOT EXISTS auth;
  CREATE TABLE IF NOT EXISTS auth.users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    role text NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
    created_at timestamptz NOT NULL DEFAULT now()
  );
  INSERT INTO auth.users (id, name, role) VALUES
    ('${DEMO_USERS.alice.id}', '${DEMO_USERS.alice.name}', '${DEMO_USERS.alice.role}'),
    ('${DEMO_USERS.bob.id}', '${DEMO_USERS.bob.name}', '${DEMO_USERS.bob.role}')
  ON CONFLICT (id) DO NOTHING;
`;
