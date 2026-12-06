import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vite-plus/test';
import { resetAllClientStores } from '@/shared/session/reset';
import { useSelectedTaskIds, useTaskDraftTitle, useTasksUiActions } from '../store';

describe('tasks Zustand UI store', () => {
  it('updates draft, toggles selection, and resets cleanly via session reset', () => {
    const { result } = renderHook(() => ({
      draft: useTaskDraftTitle(),
      selected: useSelectedTaskIds(),
      actions: useTasksUiActions(),
    }));

    act(() => {
      result.current.actions.setDraftTitle('Refactor feature boundaries');
      result.current.actions.toggleSelected('id-1');
      result.current.actions.toggleSelected('id-2');
    });

    expect(result.current.draft).toBe('Refactor feature boundaries');
    expect(result.current.selected).toEqual(['id-1', 'id-2']);

    act(() => {
      result.current.actions.toggleSelected('id-1');
    });
    expect(result.current.selected).toEqual(['id-2']);

    act(() => {
      result.current.actions.removeSelected('id-2');
      result.current.actions.toggleSelected('id-3');
    });
    expect(result.current.selected).toEqual(['id-3']);

    act(() => {
      resetAllClientStores();
    });
    expect(result.current.draft).toBe('');
    expect(result.current.selected).toEqual([]);
  });
});
