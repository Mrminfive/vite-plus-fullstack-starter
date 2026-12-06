import type { TaskListSearch, TaskStatus } from '@repo/contracts/tasks';
import { useQuery } from '@tanstack/react-query';
import type { SubmitEvent } from 'react';
import { EmptyState } from '../../../shared/components/empty-state';
import { useToastActions } from '../../../shared/stores/toast';
import { formatShortDateTime } from '../../../shared/utils/format-date';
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
    <section className="card">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Tasks ({data?.total ?? 0})</h2>
        <div className="row">
          <span className="meta">
            {user ? `Signed in as ${user.name}` : 'Select a demo user in header to create/edit'}
          </span>
          {selectedIds.length > 0 && (
            <button type="button" className="button secondary" onClick={clearSelected}>
              Clear selection ({selectedIds.length})
            </button>
          )}
        </div>
      </div>

      <form className="row" onSubmit={handleSubmit} style={{ marginBottom: 16 }}>
        <input
          aria-label="New task title"
          className="input"
          style={{ flex: 1 }}
          placeholder={user ? 'Add a task...' : 'Sign in first to add tasks...'}
          value={draftTitle}
          disabled={!user}
          onChange={(e) => setDraftTitle(e.target.value)}
        />
        <button type="submit" className="button" disabled={!user || createTask.isPending}>
          {createTask.isPending ? 'Adding...' : 'Add Task'}
        </button>
      </form>

      <div className="row" style={{ marginBottom: 12 }}>
        <select
          aria-label="Filter by status"
          className="select"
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

        <input
          aria-label="Search tasks"
          className="input"
          placeholder="Filter by title..."
          value={filters.q ?? ''}
          onChange={(e) =>
            onFiltersChange({
              ...filters,
              q: e.target.value || undefined,
            })
          }
        />
      </div>

      {isLoading && <p>Loading tasks...</p>}
      {isError && <p role="alert">Failed to load tasks: {error.message}</p>}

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
        <ul className="task-list">
          {data.items.map((task) => {
            const selected = selectedIds.includes(task.id);
            return (
              <li key={task.id} className="task-item">
                <div>
                  <label className="row" style={{ cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleSelected(task.id)}
                    />
                    <span>{task.title}</span>
                  </label>
                  <div className="meta" style={{ marginTop: 4 }}>
                    by {task.createdByName} · {formatShortDateTime(task.createdAt)}
                  </div>
                </div>

                <div className="row">
                  <button
                    type="button"
                    className="button secondary"
                    disabled={!user}
                    onClick={() =>
                      updateTask.mutate({
                        id: task.id,
                        body: { status: NEXT_STATUS[task.status] },
                      })
                    }
                  >
                    {task.status}
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    disabled={!user}
                    onClick={() =>
                      deleteTask.mutate(task.id, {
                        onSuccess: () =>
                          pushToast({ tone: 'info', message: `Deleted "${task.title}"` }),
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
