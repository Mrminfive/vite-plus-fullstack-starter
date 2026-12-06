import type { PgDb } from '@repo/db/client';
import type { FastifyPluginAsync } from 'fastify';
import { createTasksRepo } from './repo';
import { tasksRoutes } from './routes';
import { createTasksService } from './service';

export { TASKS_BOOTSTRAP_SQL } from './db/schema';

export interface TasksFeatureOptions {
  db: PgDb;
}

/**
 * Encapsulated Fastify feature plugin (intentionally NOT wrapped with fastify-plugin).
 */
export const tasksFeaturePlugin: FastifyPluginAsync<TasksFeatureOptions> = async (app, opts) => {
  const service = createTasksService(createTasksRepo(opts.db));
  await app.register(tasksRoutes, { service });
};

/**
 * Intra-process facade for other backend features (never import db/schema.ts across features).
 */
export function createTasksFacade(db: PgDb) {
  const service = createTasksService(createTasksRepo(db));
  return {
    getTaskById: (id: string) => service.getById(id),
  };
}
