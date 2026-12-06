import type { PgDb, UnitOfWork } from '@repo/db/client';
import type { FastifyPluginAsync } from 'fastify';
import type { AuthFacade } from '@/features/auth/public';
import { createTasksRepo } from './repo';
import { tasksRoutes } from './routes';
import { createTasksService } from './service';

export interface TasksFeatureOptions {
  db: PgDb;
  uow: UnitOfWork;
  authFacade: AuthFacade;
}

/**
 * 保持封装隔离的 Fastify Feature 插件（故意不使用 fastify-plugin 包裹）。
 */
export const tasksFeaturePlugin: FastifyPluginAsync<TasksFeatureOptions> = async (app, opts) => {
  const service = createTasksService({
    uow: opts.uow,
    repo: createTasksRepo(opts.db),
    authFacade: opts.authFacade,
  });
  await app.register(tasksRoutes, { service });
};

export {
  TASK_EVENT_TYPES,
  type TaskCompletedEvent,
  type TaskCreatedEvent,
  type TaskDeletedEvent,
  type TaskDomainEvent,
} from './events';

/**
 * 供其他后端 Feature 进程内调用的 Facade（禁止跨 Feature 导入 db/schema.ts）。
 */
export function createTasksFacade(db: PgDb, uow: UnitOfWork, authFacade: AuthFacade) {
  const service = createTasksService({
    uow,
    repo: createTasksRepo(db),
    authFacade,
  });
  return {
    getTaskById: (id: string) => service.getById(id),
  };
}
