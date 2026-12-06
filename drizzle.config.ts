import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: ['./packages/db/src/outbox.ts', './apps/server/src/features/*/db/schema.ts'],
  out: './packages/db/migrations',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/app_dev',
  },
});
