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
 * 登出或切换账号时的原子清理入口：
 * 1. 取消全部在途请求，防止旧会话迟到响应回写；
 * 2. 移除全部非活跃缓存条目，不留旧用户私有数据残影；
 * 3. 同步重置全部客户端 Zustand Store；
 * 4. 原地重置并重拉所有活跃查询（保留已挂载组件订阅关系，确保界面立即同步到新会话）。
 */
export async function resetSessionState(queryClient: QueryClient): Promise<void> {
  await queryClient.cancelQueries();
  queryClient.removeQueries({ type: 'inactive' });
  resetAllClientStores();
  await queryClient.resetQueries();
}
