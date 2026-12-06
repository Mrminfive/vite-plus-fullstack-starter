import { randomUUID } from 'node:crypto';
import fastifySwagger from '@fastify/swagger';
import type { DatabaseHandle } from '@repo/db/client';
import Fastify from 'fastify';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';
import { authFeaturePlugin, createAuthFacade } from '@/features/auth/public';
import { healthRoutes } from '@/features/health/public';
import { tasksFeaturePlugin } from '@/features/tasks/public';
import { authPlugin } from '@/plugins/auth';
import { errorHandlerPlugin } from '@/plugins/error-handler';
import { requestContextPlugin } from '@/plugins/request-context';
import { securityPlugin } from '@/plugins/security';

const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{1,128}$/;

export interface BuildAppOptions {
  dbHandle: DatabaseHandle;
  logger?: boolean | { level: string };
  demoAuthEnabled?: boolean;
  secureCookies?: boolean;
  rateLimitMax?: number;
  exposeOpenApi?: boolean;
}

export async function buildApp(opts: BuildAppOptions) {
  const demoAuthEnabled = opts.demoAuthEnabled ?? true;
  const secureCookies = opts.secureCookies ?? false;
  const exposeOpenApi = opts.exposeOpenApi ?? true;

  const loggerOption =
    opts.logger === false
      ? false
      : {
          level: typeof opts.logger === 'object' ? opts.logger.level : 'info',
          redact: {
            paths: [
              'req.headers.cookie',
              'req.headers.authorization',
              'req.headers["x-demo-user-id"]',
            ],
            censor: '[REDACTED]',
          },
        };

  const app = Fastify({
    logger: loggerOption,
    bodyLimit: 1_048_576,
    requestTimeout: 30_000,
    genReqId(req) {
      const incoming = req.headers['x-request-id'];
      if (typeof incoming === 'string' && SAFE_REQUEST_ID_PATTERN.test(incoming)) {
        return incoming;
      }
      return randomUUID();
    },
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  if (exposeOpenApi) {
    await app.register(fastifySwagger, {
      openapi: {
        info: {
          title: 'Vite+ Full-Stack Starter API',
          version: '0.1.0',
        },
      },
      transform: jsonSchemaTransform,
    });
  }

  const authFacade = createAuthFacade(opts.dbHandle.db);

  await app.register(requestContextPlugin);
  await app.register(securityPlugin, { rateLimitMax: opts.rateLimitMax });
  await app.register(errorHandlerPlugin);
  await app.register(authPlugin, { authFacade, demoAuthEnabled });

  if (exposeOpenApi) {
    app.get(
      '/api/v1/openapi.json',
      {
        config: { rateLimit: false },
        schema: { hide: true },
      },
      async () => app.swagger(),
    );
  }

  await app.register(healthRoutes, {
    prefix: '/api/v1/health',
    databaseKind: opts.dbHandle.kind,
    ping: () => opts.dbHandle.ping(),
  });

  await app.register(authFeaturePlugin, {
    prefix: '/api/v1/auth',
    db: opts.dbHandle.db,
    demoAuthEnabled,
    secureCookies,
  });

  await app.register(tasksFeaturePlugin, {
    prefix: '/api/v1/tasks',
    db: opts.dbHandle.db,
    uow: opts.dbHandle.uow,
    authFacade,
  });

  return app;
}
