import type { QueryClient } from '@tanstack/react-query';
import { createBrowserRouter } from 'react-router';
import { healthQueries } from '../features/health/public';
import { createTasksRoutes } from '../features/tasks/public';
import { HomePage, RootLayout } from './layout';

/**
 * Thin application router composition: each feature owns its routes under features/<name>/routes.tsx.
 */
export function createAppRouter(queryClient: QueryClient) {
  return createBrowserRouter([
    {
      path: '/',
      Component: RootLayout,
      HydrateFallback: () => <p>Loading application...</p>,
      children: [
        {
          index: true,
          loader: async () => {
            await queryClient.ensureQueryData(healthQueries.status());
            return null;
          },
          Component: HomePage,
        },
        ...createTasksRoutes(queryClient),
      ],
    },
  ]);
}
