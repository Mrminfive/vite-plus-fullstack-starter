import type { DbExecutor } from '@repo/db/client';
import { appendOutboxEvent } from '@repo/db/outbox';
import { getRequestContext } from '../context';

export interface TaskCreatedEvent {
  readonly eventType: 'tasks.created';
  readonly eventVersion: 1;
  readonly aggregateId: string;
  readonly payload: {
    readonly taskId: string;
    readonly title: string;
    readonly createdByUserId: string;
  };
}

export interface TaskCompletedEvent {
  readonly eventType: 'tasks.completed';
  readonly eventVersion: 1;
  readonly aggregateId: string;
  readonly payload: {
    readonly taskId: string;
    readonly title: string;
  };
}

export interface TaskDeletedEvent {
  readonly eventType: 'tasks.deleted';
  readonly eventVersion: 1;
  readonly aggregateId: string;
  readonly payload: {
    readonly taskId: string;
    readonly title: string;
  };
}

/**
 * 全仓强类型领域事件联合契约：
 * 所有写入 shared.outbox_events 的事件必须在此注册，变更字段时编译期联动校验生产与消费两端。
 */
export type DomainEvent = TaskCreatedEvent | TaskCompletedEvent | TaskDeletedEvent;

export type DomainEventType = DomainEvent['eventType'];

export type DomainEventByType<T extends DomainEventType> = Extract<DomainEvent, { eventType: T }>;

/**
 * 在当前事务内追加强类型领域事件，并自动附带 AsyncLocalStorage 中的 requestId 与 actorId。
 */
export async function recordDomainEvent(tx: DbExecutor, event: DomainEvent): Promise<void> {
  const ctx = getRequestContext();
  await appendOutboxEvent(tx, {
    eventType: event.eventType,
    eventVersion: event.eventVersion,
    aggregateId: event.aggregateId,
    payload: event.payload,
    requestId: ctx?.requestId ?? null,
    actorId: ctx?.actor?.id ?? null,
  });
}
