import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vite-plus/test';
import { resetAllClientStores } from '@/shared/session/reset';
import { useToastActions, useToasts } from '@/shared/stores/toast';

describe('shared global toast Zustand store', () => {
  it('pushes notifications, dismisses by id, caps queue, and resets on session reset', () => {
    const { result } = renderHook(() => ({
      items: useToasts(),
      actions: useToastActions(),
    }));

    act(() => {
      result.current.actions.push({ tone: 'info', message: 'First' });
      result.current.actions.push({ tone: 'success', message: 'Second' });
      result.current.actions.push({ tone: 'error', message: 'Third' });
      result.current.actions.push({ tone: 'info', message: 'Fourth' });
    });

    // 通知队列最多保留最新的 3 条记录
    expect(result.current.items.map((t) => t.message)).toEqual(['Second', 'Third', 'Fourth']);

    const targetId = result.current.items[0]!.id;
    act(() => {
      result.current.actions.dismiss(targetId);
    });
    expect(result.current.items.map((t) => t.message)).toEqual(['Third', 'Fourth']);

    act(() => {
      resetAllClientStores();
    });
    expect(result.current.items).toEqual([]);
  });
});
