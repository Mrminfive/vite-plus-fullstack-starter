import type { PgDb } from '@repo/db/client';
import type { FastifyPluginAsync } from 'fastify';
import type { AuthFacade } from '../auth/public';
import { createTasksRepo } from './repo';
import { tasksRoutes } from './routes';
import { createTasksService } from './service';

export { TASKS_BOOTSTRAP_SQL } from './db/schema';

export interface TasksFeatureOptions {
  db: PgDb;
  authFacade: AuthFacade;
}

/**
 * Encapsulated Fastify feature plugin (intentionally NOT wrapped with fastify-plugin).
 */
export const tasksFeaturePlugin: FastifyPluginAsync<TasksFeatureOptions> = async (app, opts) => {
  const service = createTasksService({
    repo: createTasksRepo(opts.db),
    authFacade: opts.authFacade,
  });
  await app.register(tasksRoutes, { service });
};

/**
 * Intra-process facade for other backend features (never import db/schema.ts across features).
 */
export function createTasksFacade(db: PgDb, authFacade: AuthFacade) {
  const service = createTasksService({
    repo: createTasksRepo(db),
    authFacade,
  });
  return {
    getTaskById: (id: string) => service.getById(id),
  };
}
