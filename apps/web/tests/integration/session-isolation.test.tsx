import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vite-plus/test';
import { HomePage, RootLayout } from '../../src/app/layout';
import { createTasksRoutes } from '../../src/features/tasks/public';
import { RouteErrorFallback } from '../../src/shared/components/route-error-fallback';
import {
  createMockApiHandlers,
  createMockApiState,
  MOCK_USERS,
  type MockApiState,
} from '../../src/test/mock-api';

const apiState: MockApiState = createMockApiState(null);
const server = setupServer(...createMockApiHandlers(apiState));

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  apiState.currentUser = null;
  apiState.tasks = [];
  apiState.lastCreateIdempotencyHeader = null;
});
afterAll(() => server.close());

describe('Frontend app-level integration: RootLayout + UserSwitcher + HealthBadge + Tasks session isolation', () => {
  it('atomically clears query cache, draft title, and header selection badge when switching users or signing out', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const router = createMemoryRouter(
      [
        {
          path: '/',
          Component: RootLayout,
          ErrorBoundary: RouteErrorFallback,
          children: [{ index: true, Component: HomePage }, ...createTasksRoutes(queryClient)],
        },
      ],
      { initialEntries: ['/tasks'] },
    );

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    // 1. 顶栏健康徽章上线，访客态无法新建任务
    expect(await screen.findByText('API: ok (pglite)')).toBeInTheDocument();
    expect(await screen.findByText(/Select a demo user in header/i)).toBeInTheDocument();
    expect(screen.getByLabelText('New task title')).toBeDisabled();

    // 2. 通过顶栏 UserSwitcher 切换为 Alice，创建任务并勾选，顶栏导航徽标实时显示 (1)
    const switcher = screen.getByLabelText('Current user');
    await user.selectOptions(switcher, MOCK_USERS.alice.id);
    expect(await screen.findByText(/Signed in as Alice \(Admin\)/i)).toBeInTheDocument();

    const titleInput = screen.getByLabelText('New task title');
    await user.type(titleInput, 'Alice integration task');
    await user.click(screen.getByRole('button', { name: 'Add Task' }));
    expect(await screen.findByText('Alice integration task')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('link', { name: 'Tasks (1)' })).toBeInTheDocument();

    // 填写未提交草稿以验证切号时草稿同样会被原子清空
    await user.type(titleInput, 'Unsaved draft');
    expect(titleInput).toHaveValue('Unsaved draft');

    // 3. 切换为 Bob：验证会话原子重置（顶栏计数归零、草稿清空、登录身份更新）
    await user.selectOptions(switcher, MOCK_USERS.bob.id);
    expect(await screen.findByText(/Signed in as Bob \(Member\)/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Tasks' })).toBeInTheDocument();
      expect(screen.getByLabelText('New task title')).toHaveValue('');
    });

    // 4. 退出登录：恢复访客只读态
    await user.selectOptions(switcher, '');
    expect(await screen.findByText(/Select a demo user in header/i)).toBeInTheDocument();
    expect(screen.getByLabelText('New task title')).toBeDisabled();
  });
});
