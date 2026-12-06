import { AsyncLocalStorage } from 'node:async_hooks';
import type { UserSummary } from '@repo/contracts/auth';

export interface RequestContext {
  readonly requestId: string;
  actor: UserSummary | null;
}

const requestContextStorage = new AsyncLocalStorage<RequestContext>();

/**
 * 在当前异步调用链上绑定请求上下文（由 Fastify onRequest 回调式钩子建立），
 * 使深层 service / outbox / 审计日志无需依赖 fastify 对象即可读取 requestId 与 actor。
 */
export function runWithRequestContext<T>(context: RequestContext, fn: () => T): T {
  return requestContextStorage.run(context, fn);
}

export function getRequestContext(): RequestContext | undefined {
  return requestContextStorage.getStore();
}

export function setRequestActor(actor: UserSummary | null): void {
  const store = requestContextStorage.getStore();
  if (store) {
    store.actor = actor;
  }
}
