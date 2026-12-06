import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: ['src/main.ts'],
    format: 'esm',
    platform: 'node',
    target: 'node22',
    clean: true,
    dts: false,
    deps: {
      // Bundle workspace source packages into dist while keeping native/worker runtime deps external
      alwaysBundle: [/^@repo\//],
      neverBundle: [
        'fastify',
        'fastify-plugin',
        'fastify-type-provider-zod',
        '@fastify/swagger',
        'pino',
        /^pino-/,
        'pg',
        '@electric-sql/pglite',
        'drizzle-orm',
        'zod',
      ],
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
