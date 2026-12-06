import type { UserSummary } from '@repo/contracts/auth';
import type {
  CreateTaskBody,
  Task,
  TaskListResponse,
  TaskListSearch,
  UpdateTaskBody,
} from '@repo/contracts/tasks';
import { AppError } from '../../shared/errors';
import type { AuthFacade } from '../auth/public';
import type { StoredTask, TasksRepo } from './repo';

export interface TasksService {
  list(filters: TaskListSearch): Promise<TaskListResponse>;
  getById(id: string): Promise<Task>;
  create(input: CreateTaskBody, actor: UserSummary): Promise<{ task: Task; created: boolean }>;
  update(id: string, input: UpdateTaskBody): Promise<Task>;
  remove(id: string): Promise<void>;
}

export interface TasksServiceDeps {
  repo: TasksRepo;
  authFacade: AuthFacade;
}

function attachAuthor(task: StoredTask, usersById: Map<string, UserSummary>): Task {
  return {
    ...task,
    createdByName: usersById.get(task.createdByUserId)?.name ?? 'Unknown user',
  };
}

export function createTasksService({ repo, authFacade }: TasksServiceDeps): TasksService {
  return {
    async list(filters) {
      const stored = await repo.list(filters);
      // 通过 authFacade 批量补全作者信息（无跨 Schema JOIN、无 N+1 查询）
      const usersById = await authFacade.getUsersByIds(stored.map((t) => t.createdByUserId));
      const items = stored.map((task) => attachAuthor(task, usersById));
      return { items, total: items.length };
    },

    async getById(id) {
      const task = await repo.findById(id);
      if (!task) {
        throw new AppError({
          statusCode: 404,
          code: 'NOT_FOUND',
          message: `Task ${id} not found`,
        });
      }
      const author = await authFacade.getUserById(task.createdByUserId);
      return {
        ...task,
        createdByName: author?.name ?? 'Unknown user',
      };
    },

    async create(input, actor) {
      const result = await repo.create({
        ...input,
        createdByUserId: actor.id,
      });
      if (result.kind === 'conflict') {
        throw new AppError({
          statusCode: 409,
          code: 'CONFLICT',
          message: 'Idempotency key was already used with a different request payload',
        });
      }
      return {
        task: {
          ...result.task,
          createdByName: actor.name,
        },
        created: result.kind === 'created',
      };
    },

    async update(id, input) {
      const updated = await repo.update(id, input);
      if (!updated) {
        throw new AppError({
          statusCode: 404,
          code: 'NOT_FOUND',
          message: `Task ${id} not found`,
        });
      }
      const author = await authFacade.getUserById(updated.createdByUserId);
      return {
        ...updated,
        createdByName: author?.name ?? 'Unknown user',
      };
    },

    async remove(id) {
      const removed = await repo.remove(id);
      if (!removed) {
        throw new AppError({
          statusCode: 404,
          code: 'NOT_FOUND',
          message: `Task ${id} not found`,
        });
      }
    },
  };
}
