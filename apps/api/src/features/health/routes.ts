import { HealthResponseSchema } from '@repo/contracts/health';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

export interface HealthRoutesOptions {
  databaseKind: 'postgres' | 'pglite';
}

export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = async (app, opts) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.get(
    '/',
    {
      schema: {
        response: {
          200: HealthResponseSchema,
        },
      },
    },
    async () => ({
      status: 'ok' as const,
      database: opts.databaseKind,
      timestamp: new Date().toISOString(),
    }),
  );
};
