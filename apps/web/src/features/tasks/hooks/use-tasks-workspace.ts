import type { Task, TaskListSearch, TaskStatus } from '@repo/contracts/tasks';
import { useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import { useCurrentUser } from '@/features/auth/public';
import { useToastActions } from '@/shared/stores/toast';
import {
  useCreateTaskMutation,
  useDeleteTaskMutation,
  useUpdateTaskMutation,
} from '../api/mutations';
import { tasksQueries } from '../api/queries';
import { useSelectedTaskIds, useTaskDraftTitle, useTasksUiActions } from '../store';

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  todo: 'in_progress',
  in_progress: 'done',
  done: 'todo',
};

export interface TasksWorkspaceViewModel {
  currentUserName: string | null;
  tasks: readonly Task[];
  total: number;
  isLoading: boolean;
  errorMessage: string | null;
  isCreating: boolean;
  draftTitle: string;
  selectedIds: readonly string[];
  actions: {
    setDraftTitle: (value: string) => void;
    submitDraft: () => void;
    advanceStatus: (task: Pick<Task, 'id' | 'status'>) => void;
    deleteTask: (task: Pick<Task, 'id' | 'title'>) => void;
    toggleSelected: (id: string) => void;
    clearSelected: () => void;
  };
}

/**
 * Tasks 业务域应用数据流编排 Hook（ViewModel）：
 * 收口服务端查询/变更、幂等键生命周期、状态流转规则与全局 Toast 副作用，
 * 向下仅向纯视图组件暴露扁平只读数据与语义化动作。
 */
export function useTasksWorkspace(filters: TaskListSearch): TasksWorkspaceViewModel {
  const { user } = useCurrentUser();
  const { data, isLoading, isError, error } = useQuery(tasksQueries.list(filters));
  const createTask = useCreateTaskMutation();
  const updateTask = useUpdateTaskMutation();
  const deleteTaskMutation = useDeleteTaskMutation();

  const draftTitle = useTaskDraftTitle();
  const selectedIds = useSelectedTaskIds();
  const {
    setDraftTitle: setStoreDraftTitle,
    toggleSelected,
    removeSelected,
    clearSelected,
  } = useTasksUiActions();
  const { push: pushToast } = useToastActions();

  // 同一草稿失败后重试复用相同幂等键；草稿内容变更或提交成功后重置
  const pendingIdempotencyKeyRef = useRef<string | null>(null);

  const setDraftTitle = (value: string) => {
    pendingIdempotencyKeyRef.current = null;
    setStoreDraftTitle(value);
  };

  const submitDraft = () => {
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      return;
    }
    pendingIdempotencyKeyRef.current ??= crypto.randomUUID();
    createTask.mutate(
      {
        title: trimmed,
        status: 'todo',
        idempotencyKey: pendingIdempotencyKeyRef.current,
      },
      {
        onSuccess: (created) => {
          pendingIdempotencyKeyRef.current = null;
          setStoreDraftTitle('');
          pushToast({ tone: 'success', message: `Created "${created.title}"` });
        },
        onError: (err) => {
          pushToast({ tone: 'error', message: err.message });
        },
      },
    );
  };

  const advanceStatus = (task: Pick<Task, 'id' | 'status'>) => {
    updateTask.mutate(
      {
        id: task.id,
        body: { status: NEXT_STATUS[task.status] },
      },
      {
        onError: (err) => {
          pushToast({ tone: 'error', message: err.message });
        },
      },
    );
  };

  const deleteTask = (task: Pick<Task, 'id' | 'title'>) => {
    deleteTaskMutation.mutate(task.id, {
      onSuccess: () => {
        removeSelected(task.id);
        pushToast({ tone: 'info', message: `Deleted "${task.title}"` });
      },
      onError: (err) => {
        pushToast({ tone: 'error', message: err.message });
      },
    });
  };

  return {
    currentUserName: user?.name ?? null,
    tasks: data?.items ?? [],
    total: data?.total ?? 0,
    isLoading,
    errorMessage: isError ? error.message : null,
    isCreating: createTask.isPending,
    draftTitle,
    selectedIds,
    actions: {
      setDraftTitle,
      submitDraft,
      advanceStatus,
      deleteTask,
      toggleSelected,
      clearSelected,
    },
  };
}
