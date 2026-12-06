import type {
  CreateTaskBody,
  Task,
  TaskListResponse,
  TaskListSearch,
  UpdateTaskBody,
} from '@repo/contracts/tasks';
import { AppError } from '../../shared/errors';
import type { TasksRepo } from './repo';

export interface TasksService {
  list(filters: TaskListSearch): Promise<TaskListResponse>;
  getById(id: string): Promise<Task>;
  create(input: CreateTaskBody): Promise<{ task: Task; created: boolean }>;
  update(id: string, input: UpdateTaskBody): Promise<Task>;
  remove(id: string): Promise<void>;
}

export function createTasksService(repo: TasksRepo): TasksService {
  return {
    async list(filters) {
      const items = await repo.list(filters);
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
      return task;
    },

    async create(input) {
      return repo.create(input);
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
      return updated;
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
