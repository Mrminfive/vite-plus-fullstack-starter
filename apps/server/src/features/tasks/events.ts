import type { BaseDomainEvent } from '@/shared/events/registry';

export interface TaskCreatedEvent extends BaseDomainEvent<
  'tasks.created',
  {
    readonly taskId: string;
    readonly title: string;
    readonly createdByUserId: string;
  }
> {
  readonly eventVersion: 1;
}

export interface TaskCompletedEvent extends BaseDomainEvent<
  'tasks.completed',
  {
    readonly taskId: string;
    readonly title: string;
  }
> {
  readonly eventVersion: 1;
}

export interface TaskDeletedEvent extends BaseDomainEvent<
  'tasks.deleted',
  {
    readonly taskId: string;
    readonly title: string;
  }
> {
  readonly eventVersion: 1;
}

export type TaskDomainEvent = TaskCreatedEvent | TaskCompletedEvent | TaskDeletedEvent;

export const TASK_EVENT_TYPES = [
  'tasks.created',
  'tasks.completed',
  'tasks.deleted',
] as const satisfies readonly TaskDomainEvent['eventType'][];

declare module '@/shared/events/registry' {
  interface DomainEventMap {
    'tasks.created': TaskCreatedEvent;
    'tasks.completed': TaskCompletedEvent;
    'tasks.deleted': TaskDeletedEvent;
  }
}
