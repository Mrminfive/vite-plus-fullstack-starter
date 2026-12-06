import { useSelectedTaskIds } from './store';

/**
 * Read-only state entry point for other features or app chrome.
 * Separated from public.ts (UI components) to prevent store <-> UI circular dependencies.
 */
export function useSelectedTaskCount(): number {
  return useSelectedTaskIds().length;
}
