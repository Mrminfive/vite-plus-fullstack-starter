import { TaskListSearchSchema, type TaskListSearch } from '@repo/contracts/tasks';
import type { QueryClient } from '@tanstack/react-query';
import { type RouteObject, useSearchParams } from 'react-router';
import { tasksQueries } from './api/queries';
import { TasksPage } from './components/tasks-page';

function parseTaskSearch(searchParams: URLSearchParams): TaskListSearch {
  return TaskListSearchSchema.parse({
    status: searchParams.get('status') ?? undefined,
    q: searchParams.get('q') ?? undefined,
  });
}

function TasksRouteView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseTaskSearch(searchParams);

  return (
    <TasksPage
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
    />
  );
}

/**
 * 由 Feature 自身维护的 React Router 路由定义（不设全局横向 routes/ 目录）。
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
      Component: TasksRouteView,
      HydrateFallback: () => <p>Loading tasks...</p>,
    },
  ];
}
