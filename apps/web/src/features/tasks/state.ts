import { useSelectedTaskIds } from './store';

/**
 * 供其他 Feature 或应用壳读取的只读状态入口。
 * 与 public.ts（UI 组件）物理分离，防止 Store 与组件形成循环依赖。
 */
export function useSelectedTaskCount(): number {
  return useSelectedTaskIds().length;
}
