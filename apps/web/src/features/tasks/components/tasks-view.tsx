import type { Task, TaskListSearch, TaskStatus } from '@repo/contracts/tasks';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';
import { EmptyState } from '@/shared/components/empty-state';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';
import { formatShortDateTime } from '@/shared/utils/format-date';

export interface TasksViewProps {
  currentUserName: string | null;
  tasks: readonly Task[];
  total: number;
  isLoading: boolean;
  errorMessage: string | null;
  isCreating: boolean;
  draftTitle: string;
  selectedIds: readonly string[];
  filters: TaskListSearch;
  onFiltersChange: (next: TaskListSearch) => void;
  onDraftTitleChange: (value: string) => void;
  onSubmitDraft: () => void;
  onAdvanceStatus: (task: Pick<Task, 'id' | 'status'>) => void;
  onDeleteTask: (task: Pick<Task, 'id' | 'title'>) => void;
  onToggleSelected: (id: string) => void;
  onClearSelected: () => void;
}

const SEARCH_DEBOUNCE_MS = 250;

/**
 * 纯视图组件（Presentation）：
 * 仅消费扁平 Props 与处理局部输入防抖等视图交互态，不感知 Query、HTTP、Store 或认证细节。
 */
export function TasksView({
  currentUserName,
  tasks,
  total,
  isLoading,
  errorMessage,
  isCreating,
  draftTitle,
  selectedIds,
  filters,
  onFiltersChange,
  onDraftTitleChange,
  onSubmitDraft,
  onAdvanceStatus,
  onDeleteTask,
  onToggleSelected,
  onClearSelected,
}: TasksViewProps) {
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [localSearch, setLocalSearch] = useState<string | null>(null);
  const searchValue = localSearch ?? filters.q ?? '';
  const isAuthenticated = currentUserName !== null;

  useEffect(
    () => () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    },
    [],
  );

  const handleSearchChange = (nextValue: string) => {
    setLocalSearch(nextValue);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      searchTimerRef.current = null;
      setLocalSearch(null);
      onFiltersChange({
        status: filters.status,
        q: nextValue.trim() || undefined,
      });
    }, SEARCH_DEBOUNCE_MS);
  };

  const handleStatusChange = (val: string) => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    const q = searchValue.trim() || undefined;
    setLocalSearch(null);
    onFiltersChange({
      status: val === '' ? undefined : (val as TaskStatus),
      q,
    });
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmitDraft();
  };

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle>Tasks ({total})</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {currentUserName
              ? `Signed in as ${currentUserName}`
              : 'Select a demo user in header to create/edit'}
          </span>
          {selectedIds.length > 0 && (
            <Button variant="outline" size="sm" onClick={onClearSelected}>
              Clear selection ({selectedIds.length})
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <form className="flex flex-wrap items-center gap-2" onSubmit={handleSubmit}>
          <Input
            aria-label="New task title"
            className="flex-1"
            placeholder={isAuthenticated ? 'Add a task…' : 'Sign in first to add tasks…'}
            value={draftTitle}
            disabled={!isAuthenticated}
            onChange={(e) => onDraftTitleChange(e.target.value)}
          />
          <Button type="submit" disabled={!isAuthenticated || isCreating}>
            {isCreating ? 'Adding…' : 'Add Task'}
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by status"
            className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={filters.status ?? ''}
            onChange={(e) => handleStatusChange(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="todo">Todo</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Done</option>
          </select>

          <Input
            aria-label="Search tasks"
            className="w-56"
            placeholder="Filter by title…"
            value={searchValue}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>

        {isLoading && <p className="text-sm text-muted-foreground">Loading tasks…</p>}
        {errorMessage && (
          <p role="alert" className="text-sm text-destructive">
            Failed to load tasks: {errorMessage}
          </p>
        )}

        {!isLoading && !errorMessage && tasks.length === 0 && (
          <EmptyState
            title="No tasks yet"
            description={
              isAuthenticated
                ? 'Create your first task above to verify the full vertical slice.'
                : 'Pick a demo user in the top-right switcher, then add a task.'
            }
          />
        )}

        {tasks.length > 0 && (
          <ul className="space-y-2">
            {tasks.map((task) => {
              const selected = selectedIds.includes(task.id);
              return (
                <li
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-3"
                >
                  <div>
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={selected}
                        onChange={() => onToggleSelected(task.id)}
                      />
                      <span>{task.title}</span>
                    </label>
                    <div className="mt-1 text-xs text-muted-foreground">
                      by {task.createdByName} · {formatShortDateTime(task.createdAt)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!isAuthenticated}
                      onClick={() => onAdvanceStatus(task)}
                    >
                      {task.status}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!isAuthenticated}
                      onClick={() => onDeleteTask(task)}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
