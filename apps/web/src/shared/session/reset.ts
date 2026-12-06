import type { QueryClient } from '@tanstack/react-query';

const storeResetters = new Set<() => void>();

export function registerStoreReset(reset: () => void): void {
  storeResetters.add(reset);
}

export function resetAllClientStores(): void {
  for (const reset of storeResetters) {
    reset();
  }
}

/**
 * 登出或切换账号时的原子清理入口（同步取消在途请求、清空缓存并重置所有客户端 Store）。
 */
export async function resetSessionState(queryClient: QueryClient): Promise<void> {
  await queryClient.cancelQueries();
  queryClient.clear();
  resetAllClientStores();
}
