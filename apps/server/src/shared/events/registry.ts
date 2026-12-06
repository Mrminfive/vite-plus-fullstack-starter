import type { DbExecutor } from '@repo/db/client';
import { appendOutboxEvent } from '@repo/db/outbox';
import { getRequestContext } from '@/shared/context';

export interface BaseDomainEvent<
  TType extends string = string,
  TPayload extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly eventType: TType;
  readonly eventVersion: number;
  readonly aggregateId: string;
  readonly payload: TPayload;
}

/**
 * 领域事件类型扩展点（TypeScript Module Augmentation）：
 * 各业务 Feature 在自身 `events.ts` 中通过 `declare module '@/shared/events/registry'` 注册事件，
 * 保持 `shared/` 严格领域无关，并消除多 Agent 并行新增 Feature 时的全局注册表冲突。
 */
export interface DomainEventMap {}

export type EventMapKeys<TMap> = keyof TMap extends never ? string : Extract<keyof TMap, string>;

export type EventFromMap<
  TMap,
  TType extends EventMapKeys<TMap> = EventMapKeys<TMap>,
> = keyof TMap extends never
  ? BaseDomainEvent<TType>
  : TType extends keyof TMap
    ? TMap[TType] extends BaseDomainEvent
      ? TMap[TType]
      : never
    : never;

export type DomainEventType = EventMapKeys<DomainEventMap>;
export type DomainEvent = EventFromMap<DomainEventMap>;
export type DomainEventByType<T extends DomainEventType> = EventFromMap<DomainEventMap, T>;

/**
 * 在当前事务内追加强类型领域事件，并自动附带 AsyncLocalStorage 中的 requestId 与 actorId。
 * 使用 NoInfer 锁定默认 DomainEvent 校验，避免未显式传参时任意对象绕过 DomainEventMap 约束。
 */
export async function recordDomainEvent<TEvent extends BaseDomainEvent = DomainEvent>(
  tx: DbExecutor,
  event: NoInfer<TEvent>,
): Promise<void> {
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
