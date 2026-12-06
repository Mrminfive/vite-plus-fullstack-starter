import type { TaskListSearch, TaskStatus } from '@repo/contracts/tasks';
import { useQuery } from '@tanstack/react-query';
import type { SubmitEvent } from 'react';
import { EmptyState } from '@/shared/components/empty-state';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';
import { useToastActions } from '@/shared/stores/toast';
import { formatShortDateTime } from '@/shared/utils/format-date';
import { useCurrentUser } from '../../auth/public';
import {
  useCreateTaskMutation,
  useDeleteTaskMutation,
  useUpdateTaskMutation,
} from '../api/mutations';
import { tasksQueries } from '../api/queries';
import { useSelectedTaskIds, useTaskDraftTitle, useTasksUiActions } from '../store';

export interface TasksPageProps {
  filters: TaskListSearch;
  onFiltersChange: (next: TaskListSearch) => void;
}

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  todo: 'in_progress',
  in_progress: 'done',
  done: 'todo',
};

export function TasksPage({ filters, onFiltersChange }: TasksPageProps) {
  const { user } = useCurrentUser();
  const { data, isLoading, isError, error } = useQuery(tasksQueries.list(filters));
  const createTask = useCreateTaskMutation();
  const updateTask = useUpdateTaskMutation();
  const deleteTask = useDeleteTaskMutation();

  const draftTitle = useTaskDraftTitle();
  const selectedIds = useSelectedTaskIds();
  const { setDraftTitle, toggleSelected, clearSelected } = useTasksUiActions();
  const { push: pushToast } = useToastActions();

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      return;
    }
    createTask.mutate(
      { title: trimmed, status: 'todo' },
      {
        onSuccess: (created) => {
          setDraftTitle('');
          pushToast({ tone: 'success', message: `Created "${created.title}"` });
        },
        onError: (err) => {
          pushToast({ tone: 'error', message: err.message });
        },
      },
    );
  };

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle>Tasks ({data?.total ?? 0})</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {user ? `Signed in as ${user.name}` : 'Select a demo user in header to create/edit'}
          </span>
          {selectedIds.length > 0 && (
            <Button variant="outline" size="sm" onClick={clearSelected}>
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
            placeholder={user ? 'Add a task…' : 'Sign in first to add tasks…'}
            value={draftTitle}
            disabled={!user}
            onChange={(e) => setDraftTitle(e.target.value)}
          />
          <Button type="submit" disabled={!user || createTask.isPending}>
            {createTask.isPending ? 'Adding…' : 'Add Task'}
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by status"
            className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={filters.status ?? ''}
            onChange={(e) => {
              const val = e.target.value;
              onFiltersChange({
                ...filters,
                status: val === '' ? undefined : (val as TaskStatus),
              });
            }}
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
            value={filters.q ?? ''}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                q: e.target.value || undefined,
              })
            }
          />
        </div>

        {isLoading && <p className="text-sm text-muted-foreground">Loading tasks…</p>}
        {isError && (
          <p role="alert" className="text-sm text-destructive">
            Failed to load tasks: {error.message}
          </p>
        )}

        {data && data.items.length === 0 && (
          <EmptyState
            title="No tasks yet"
            description={
              user
                ? 'Create your first task above to verify the full vertical slice.'
                : 'Pick a demo user in the top-right switcher, then add a task.'
            }
          />
        )}

        {data && data.items.length > 0 && (
          <ul className="space-y-2">
            {data.items.map((task) => {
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
                        onChange={() => toggleSelected(task.id)}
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
                      disabled={!user}
                      onClick={() =>
                        updateTask.mutate({
                          id: task.id,
                          body: { status: NEXT_STATUS[task.status] },
                        })
                      }
                    >
                      {task.status}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!user}
                      onClick={() =>
                        deleteTask.mutate(task.id, {
                          onSuccess: () =>
                            pushToast({ tone: 'info', message: `Deleted "${task.title}"` }),
                        })
                      }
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
