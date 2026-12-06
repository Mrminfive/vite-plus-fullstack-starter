import fastifySwagger from '@fastify/swagger';
import type { DatabaseHandle } from '@repo/db/client';
import Fastify from 'fastify';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';
import { authFeaturePlugin, createAuthFacade } from './features/auth/public';
import { healthRoutes } from './features/health/public';
import { tasksFeaturePlugin } from './features/tasks/public';
import { authPlugin } from './plugins/auth';
import { errorHandlerPlugin } from './plugins/error-handler';

export interface BuildAppOptions {
  dbHandle: DatabaseHandle;
  logger?: boolean | { level: string };
  demoAuthEnabled?: boolean;
  secureCookies?: boolean;
}

export async function buildApp(opts: BuildAppOptions) {
  const demoAuthEnabled = opts.demoAuthEnabled ?? true;
  const secureCookies = opts.secureCookies ?? false;

  const app = Fastify({
    logger: opts.logger ?? { level: 'info' },
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(fastifySwagger, {
    openapi: {
      info: {
        title: 'Vite+ Full-Stack Starter API',
        version: '0.1.0',
      },
    },
    transform: jsonSchemaTransform,
  });

  const authFacade = createAuthFacade(opts.dbHandle.db);

  await app.register(errorHandlerPlugin);
  await app.register(authPlugin, { authFacade, demoAuthEnabled });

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
    authFacade,
  });

  return app;
}
