import { TaskListSearchSchema, type TaskListSearch } from '@repo/contracts/tasks';
import type { QueryClient } from '@tanstack/react-query';
import { type RouteObject, useSearchParams } from 'react-router';
import { RouteErrorFallback } from '@/shared/components/route-error-fallback';
import { tasksQueries } from './api/queries';

function parseTaskSearch(searchParams: URLSearchParams): TaskListSearch {
  return TaskListSearchSchema.parse({
    status: searchParams.get('status') ?? undefined,
    q: searchParams.get('q') ?? undefined,
    limit: searchParams.get('limit') ?? undefined,
    offset: searchParams.get('offset') ?? undefined,
  });
}

/**
 * 由 Feature 自身维护的 React Router 路由定义（不设全局横向 routes/ 目录）。
 * 编排 Hook 与纯视图组件均通过 lazy() 按需拆分代码块，首屏仅加载路由外壳与预取逻辑。
 */
export function createTasksRoutes(queryClient: QueryClient): RouteObject[] {
  return [
    {
      path: 'tasks',
      loader: async ({ request }) => {
        const url = new URL(request.url);
        const filters = parseTaskSearch(url.searchParams);
        await queryClient.query({ ...tasksQueries.list(filters), staleTime: 'static' });
        return null;
      },
      lazy: async () => {
        const [{ TasksView }, { useTasksWorkspace }] = await Promise.all([
          import('./components/tasks-view'),
          import('./hooks/use-tasks-workspace'),
        ]);

        function TasksRouteView() {
          const [searchParams, setSearchParams] = useSearchParams();
          const filters = parseTaskSearch(searchParams);
          const workspace = useTasksWorkspace(filters);

          return (
            <TasksView
              currentUserName={workspace.currentUserName}
              tasks={workspace.tasks}
              total={workspace.total}
              isLoading={workspace.isLoading}
              errorMessage={workspace.errorMessage}
              isCreating={workspace.isCreating}
              draftTitle={workspace.draftTitle}
              selectedIds={workspace.selectedIds}
              filters={filters}
              onFiltersChange={(next) => {
                const params = new URLSearchParams();
                if (next.status) {
                  params.set('status', next.status);
                }
                if (next.q) {
                  params.set('q', next.q);
                }
                setSearchParams(params, { replace: true });
              }}
              onDraftTitleChange={workspace.actions.setDraftTitle}
              onSubmitDraft={workspace.actions.submitDraft}
              onAdvanceStatus={workspace.actions.advanceStatus}
              onDeleteTask={workspace.actions.deleteTask}
              onToggleSelected={workspace.actions.toggleSelected}
              onClearSelected={workspace.actions.clearSelected}
            />
          );
        }

        return { Component: TasksRouteView };
      },
      ErrorBoundary: RouteErrorFallback,
      HydrateFallback: () => <p>Loading tasks...</p>,
    },
  ];
}
