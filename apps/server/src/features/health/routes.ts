import { ApiErrorSchema } from '@repo/contracts/errors';
import { HealthResponseSchema, LivenessResponseSchema } from '@repo/contracts/health';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { DomainError } from '../../shared/errors';

export interface HealthRoutesOptions {
  databaseKind: 'postgres' | 'pglite';
  ping: () => Promise<void>;
}

export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = async (app, opts) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  const checkReadiness = async () => {
    try {
      await opts.ping();
    } catch {
      throw new DomainError({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database connectivity check failed',
      });
    }

    return {
      status: 'ok' as const,
      database: opts.databaseKind,
      timestamp: new Date().toISOString(),
    };
  };

  // 存活探针（Liveness）：仅检查进程存活，不探测数据库，免限流以防容器探针误触发 429
  typedApp.get(
    '/live',
    {
      config: { rateLimit: false },
      schema: {
        response: {
          200: LivenessResponseSchema,
        },
      },
    },
    async () => ({
      status: 'ok' as const,
      timestamp: new Date().toISOString(),
    }),
  );

  // 就绪探针（Readiness）：实测数据库 SELECT 1 连通性，免限流
  typedApp.get(
    '/ready',
    {
      config: { rateLimit: false },
      schema: {
        response: {
          200: HealthResponseSchema,
          503: ApiErrorSchema,
        },
      },
    },
    checkReadiness,
  );

  // 兼容根路径 /api/v1/health（语义等同就绪探针，免限流）
  typedApp.get(
    '/',
    {
      config: { rateLimit: false },
      schema: {
        response: {
          200: HealthResponseSchema,
          503: ApiErrorSchema,
        },
      },
    },
    checkReadiness,
  );
};
