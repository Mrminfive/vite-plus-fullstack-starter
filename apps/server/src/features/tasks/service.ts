import type { UserSummary } from '@repo/contracts/auth';
import type {
  CreateTaskBody,
  Task,
  TaskListResponse,
  TaskListSearch,
  UpdateTaskBody,
} from '@repo/contracts/tasks';
import type { UnitOfWork } from '@repo/db/client';
import { DomainError } from '../../shared/errors';
import { recordDomainEvent } from '../../shared/events/registry';
import type { AuthFacade } from '../auth/public';
import {
  computeCreatePayloadHash,
  createTaskCreatedEvent,
  createTaskDeletedEvent,
  decideUpdateEvents,
  normalizeTaskListQuery,
  type TaskEntity,
} from './domain';
import { assertCanMutateTask } from './policy';
import type { TasksRepo } from './repo';

export interface TasksService {
  // 读路径（Query）：无事务开销，有界分页 + 批量作者补全
  list(filters: TaskListSearch): Promise<TaskListResponse>;
  getById(id: string): Promise<Task>;

  // 写路径（Command）：由 UnitOfWork 统一编排事务、授权策略、纯领域规则与强类型 Outbox 事件
  create(input: CreateTaskBody, actor: UserSummary): Promise<{ task: Task; created: boolean }>;
  update(id: string, input: UpdateTaskBody, actor: UserSummary): Promise<Task>;
  remove(id: string, actor: UserSummary): Promise<void>;
}

export interface TasksServiceDeps {
  uow: UnitOfWork;
  repo: TasksRepo;
  authFacade: AuthFacade;
}

function attachAuthor(task: TaskEntity, usersById: Map<string, UserSummary>): Task {
  return {
    ...task,
    createdByName: usersById.get(task.createdByUserId)?.name ?? 'Unknown user',
  };
}

export function createTasksService({ uow, repo, authFacade }: TasksServiceDeps): TasksService {
  return {
    async list(filters) {
      const normalized = normalizeTaskListQuery(filters);
      const { items: stored, total } = await repo.listPage(normalized);
      // 通过 authFacade 批量补全作者信息（无跨 Schema JOIN、无 N+1 查询）
      const usersById = await authFacade.getUsersByIds(stored.map((t) => t.createdByUserId));
      const items = stored.map((task) => attachAuthor(task, usersById));

      return {
        items,
        total,
        limit: normalized.limit,
        offset: normalized.offset,
        hasMore: normalized.offset + items.length < total,
      };
    },

    async getById(id) {
      const task = await repo.findById(id);
      if (!task) {
        throw new DomainError({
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
      const idempotencyKey = input.idempotencyKey ?? null;
      const payloadHash = idempotencyKey
        ? computeCreatePayloadHash(input.title, input.status)
        : null;

      const result = await uow.run(async (tx) => {
        const inserted = await repo.insertIfNotConflicted(
          {
            title: input.title,
            status: input.status,
            createdByUserId: actor.id,
            idempotencyKey,
            idempotencyPayloadHash: payloadHash,
          },
          tx,
        );

        if (inserted) {
          await recordDomainEvent(tx, createTaskCreatedEvent(inserted));
          return { task: inserted, created: true };
        }

        if (idempotencyKey) {
          const existing = await repo.findByUserIdempotencyKey(actor.id, idempotencyKey, tx);
          if (existing) {
            if (existing.idempotencyPayloadHash !== payloadHash) {
              throw new DomainError({
                code: 'CONFLICT',
                message: 'Idempotency key was already used with a different request payload',
              });
            }
            return { task: existing, created: false };
          }
        }

        throw new Error('Failed to create task');
      });

      return {
        task: {
          ...result.task,
          createdByName: actor.name,
        },
        created: result.created,
      };
    },

    async update(id, input, actor) {
      const updated = await uow.run(async (tx) => {
        const previous = await repo.findByIdForUpdate(id, tx);
        if (!previous) {
          throw new DomainError({
            code: 'NOT_FOUND',
            message: `Task ${id} not found`,
          });
        }

        assertCanMutateTask(actor, previous);

        const next = await repo.updateById(id, input, tx);
        if (!next) {
          throw new DomainError({
            code: 'NOT_FOUND',
            message: `Task ${id} not found`,
          });
        }

        for (const event of decideUpdateEvents(previous.status, next)) {
          await recordDomainEvent(tx, event);
        }
        return next;
      });

      const author = await authFacade.getUserById(updated.createdByUserId);
      return {
        ...updated,
        createdByName: author?.name ?? 'Unknown user',
      };
    },

    async remove(id, actor) {
      await uow.run(async (tx) => {
        const existing = await repo.findByIdForUpdate(id, tx);
        if (!existing) {
          throw new DomainError({
            code: 'NOT_FOUND',
            message: `Task ${id} not found`,
          });
        }

        assertCanMutateTask(actor, existing);

        const deleted = await repo.deleteById(id, tx);
        if (!deleted) {
          throw new DomainError({
            code: 'NOT_FOUND',
            message: `Task ${id} not found`,
          });
        }

        await recordDomainEvent(tx, createTaskDeletedEvent(deleted));
      });
    },
  };
}
