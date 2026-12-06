import type { QueryClient } from '@tanstack/react-query';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { healthQueries } from '@/features/health/public';
import { createTasksRoutes } from '@/features/tasks/public';
import { RouteErrorFallback } from '@/shared/components/route-error-fallback';
import { HomePage, RootLayout } from './layout';

/**
 * 极薄应用路由表工厂：各 Feature 在 features/<name>/routes.tsx 中自行维护路由定义，
 * 同时复用于生产 BrowserRouter 与应用级集成测试的 MemoryRouter。
 */
export function createAppRoutes(queryClient: QueryClient): RouteObject[] {
  return [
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
  ];
}

export function createAppRouter(queryClient: QueryClient) {
  return createBrowserRouter(createAppRoutes(queryClient));
}
