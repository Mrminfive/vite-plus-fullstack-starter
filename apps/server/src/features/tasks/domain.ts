import { createHash } from 'node:crypto';
import {
  DEFAULT_TASKS_PAGE_LIMIT,
  MAX_TASKS_PAGE_LIMIT,
  type TaskListSearch,
  type TaskStatus,
} from '@repo/contracts/tasks';
import type { DomainEvent, TaskCreatedEvent, TaskDeletedEvent } from '../../shared/events/registry';

export interface TaskEntity {
  readonly id: string;
  readonly title: string;
  readonly status: TaskStatus;
  readonly createdByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NormalizedTaskListQuery {
  readonly status?: TaskStatus;
  readonly q?: string;
  readonly limit: number;
  readonly offset: number;
}

export function normalizeTaskListQuery(filters: TaskListSearch): NormalizedTaskListQuery {
  const rawLimit = filters.limit ?? DEFAULT_TASKS_PAGE_LIMIT;
  const limit = Math.min(MAX_TASKS_PAGE_LIMIT, Math.max(1, rawLimit));
  const offset = Math.max(0, filters.offset ?? 0);
  return {
    status: filters.status,
    q: filters.q,
    limit,
    offset,
  };
}

/**
 * 计算创建请求载荷指纹，用于检测同一幂等键被复用在不同载荷上的冲突。
 */
export function computeCreatePayloadHash(title: string, status: TaskStatus): string {
  return createHash('sha256').update(JSON.stringify({ title, status })).digest('hex');
}

export function createTaskCreatedEvent(task: TaskEntity): TaskCreatedEvent {
  return {
    eventType: 'tasks.created',
    eventVersion: 1,
    aggregateId: task.id,
    payload: {
      taskId: task.id,
      title: task.title,
      createdByUserId: task.createdByUserId,
    },
  };
}

/**
 * 纯领域状态跃迁决策：仅当任务从非 done 真实跃迁至 done 时产生完成事件。
 */
export function decideUpdateEvents(
  previousStatus: TaskStatus,
  updatedTask: TaskEntity,
): DomainEvent[] {
  if (previousStatus !== 'done' && updatedTask.status === 'done') {
    return [
      {
        eventType: 'tasks.completed',
        eventVersion: 1,
        aggregateId: updatedTask.id,
        payload: {
          taskId: updatedTask.id,
          title: updatedTask.title,
        },
      },
    ];
  }
  return [];
}

export function createTaskDeletedEvent(task: Pick<TaskEntity, 'id' | 'title'>): TaskDeletedEvent {
  return {
    eventType: 'tasks.deleted',
    eventVersion: 1,
    aggregateId: task.id,
    payload: {
      taskId: task.id,
      title: task.title,
    },
  };
}
