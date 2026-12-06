import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vite-plus/test';
import { ToastViewport } from '../../../shared/components/toast-viewport';
import {
  createMockApiHandlers,
  createMockApiState,
  MOCK_USERS,
  type MockApiState,
} from '../../../test/mock-api';
import { createTasksRoutes } from '../routes';

const apiState: MockApiState = createMockApiState(MOCK_USERS.alice);
const server = setupServer(...createMockApiHandlers(apiState));

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  apiState.currentUser = MOCK_USERS.alice;
  apiState.tasks = [];
  apiState.lastCreateIdempotencyHeader = null;
});
afterAll(() => server.close());

describe('Tasks vertical slice (cross-feature auth + shared toast/utils + React Router + Query + Zustand)', () => {
  it('loads via lazy route + loader, sends idempotency key, debounces search to URL, and selects via Zustand', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const router = createMemoryRouter(createTasksRoutes(queryClient), {
      initialEntries: ['/tasks'],
    });

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <ToastViewport />
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/No tasks yet/i)).toBeInTheDocument();
    expect(await screen.findByText(/Signed in as Alice \(Admin\)/i)).toBeInTheDocument();

    const input = screen.getByLabelText('New task title');
    await user.type(input, 'Verify cross-feature slice');
    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    await waitFor(() => {
      expect(screen.getByText('Verify cross-feature slice')).toBeInTheDocument();
    });
    expect(apiState.lastCreateIdempotencyHeader).toMatch(/^[0-9a-f-]{36}$/i);
    expect(screen.getByText(/by Alice \(Admin\)/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Created "Verify cross-feature slice"');
    expect(input).toHaveValue('');

    // 搜索关键词经防抖后同步至 URL 查询参数
    const searchInput = screen.getByLabelText('Search tasks');
    await user.type(searchInput, 'cross-feature');
    await waitFor(() => {
      expect(router.state.location.search).toBe('?q=cross-feature');
    });
    expect(screen.getByText('Verify cross-feature slice')).toBeInTheDocument();
    await user.clear(searchInput);
    await waitFor(() => {
      expect(router.state.location.search).toBe('');
    });

    // URL 筛选参数由 React Router 管理（不存入 Zustand）
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'done');
    await waitFor(() => {
      expect(router.state.location.search).toBe('?status=done');
      expect(screen.getByText(/No tasks yet/i)).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'todo');
    expect(await screen.findByText('Verify cross-feature slice')).toBeInTheDocument();

    // 跨组件客户端勾选状态由 Zustand 管理
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('button', { name: /Clear selection \(1\)/i })).toBeInTheDocument();
  });

  it('renders RouteErrorFallback when route loader fails', async () => {
    server.use(
      http.get('/api/v1/tasks', () =>
        HttpResponse.json(
          { code: 'INTERNAL_ERROR', message: 'Database unreachable', requestId: 'req-1' },
          { status: 500 },
        ),
      ),
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const router = createMemoryRouter(createTasksRoutes(queryClient), {
      initialEntries: ['/tasks'],
    });

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('Database unreachable')).toBeInTheDocument();
  });
});
