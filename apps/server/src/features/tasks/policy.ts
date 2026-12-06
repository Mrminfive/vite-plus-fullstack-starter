import type { UserSummary } from '@repo/contracts/auth';
import { DomainError } from '../../shared/errors';
import type { TaskEntity } from './domain';

/**
 * 领域授权策略（纯函数，零 DB/HTTP 依赖）：
 * 管理员可变更任意任务；普通成员仅可变更自己创建的任务。
 */
export function canMutateTask(
  actor: UserSummary,
  task: Pick<TaskEntity, 'createdByUserId'>,
): boolean {
  return actor.role === 'admin' || task.createdByUserId === actor.id;
}

export function assertCanMutateTask(
  actor: UserSummary,
  task: Pick<TaskEntity, 'id' | 'createdByUserId'>,
): void {
  if (!canMutateTask(actor, task)) {
    throw new DomainError({
      code: 'FORBIDDEN',
      message: `User ${actor.id} is not allowed to modify task ${task.id}`,
    });
  }
}
