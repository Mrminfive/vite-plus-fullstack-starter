import { ApiErrorSchema } from '@repo/contracts/errors';
import { HealthResponseSchema } from '@repo/contracts/health';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { AppError } from '../../shared/errors';

export interface HealthRoutesOptions {
  databaseKind: 'postgres' | 'pglite';
  ping: () => Promise<void>;
}

export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = async (app, opts) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.get(
    '/',
    {
      schema: {
        response: {
          200: HealthResponseSchema,
          503: ApiErrorSchema,
        },
      },
    },
    async () => {
      try {
        await opts.ping();
      } catch {
        throw new AppError({
          statusCode: 503,
          code: 'SERVICE_UNAVAILABLE',
          message: 'Database connectivity check failed',
        });
      }

      return {
        status: 'ok' as const,
        database: opts.databaseKind,
        timestamp: new Date().toISOString(),
      };
    },
  );
};
