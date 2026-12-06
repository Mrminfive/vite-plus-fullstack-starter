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
 * Atomic cleanup entry point for logout / workspace switching.
 */
export async function resetSessionState(queryClient: QueryClient): Promise<void> {
  await queryClient.cancelQueries();
  queryClient.clear();
  resetAllClientStores();
}
