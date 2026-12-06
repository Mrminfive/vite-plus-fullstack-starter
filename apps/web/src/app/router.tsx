import type { QueryClient } from '@tanstack/react-query';
import { createBrowserRouter } from 'react-router';
import { RouteErrorFallback } from '@/shared/components/route-error-fallback';
import { healthQueries } from '../features/health/public';
import { createTasksRoutes } from '../features/tasks/public';
import { HomePage, RootLayout } from './layout';

/**
 * 极薄应用路由装配壳：各 Feature 在 features/<name>/routes.tsx 中自行维护路由定义。
 */
export function createAppRouter(queryClient: QueryClient) {
  return createBrowserRouter([
    {
      path: '/',
      Component: RootLayout,
      ErrorBoundary: RouteErrorFallback,
      HydrateFallback: () => <p>Loading application...</p>,
      children: [
        {
          index: true,
          loader: async () => {
            await queryClient.query({ ...healthQueries.status(), staleTime: 'static' });
            return null;
          },
          Component: HomePage,
        },
        ...createTasksRoutes(queryClient),
      ],
    },
  ]);
}
