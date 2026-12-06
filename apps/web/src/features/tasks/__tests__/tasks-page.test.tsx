import type { Task } from '@repo/contracts/tasks';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vite-plus/test';
import { createTasksRoutes } from '../routes';

let storeItems: Task[] = [];

const server = setupServer(
  http.get('/api/v1/tasks', ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const filtered = status ? storeItems.filter((item) => item.status === status) : storeItems;
    return HttpResponse.json({
      items: filtered,
      total: filtered.length,
    });
  }),
  http.post('/api/v1/tasks', async ({ request }) => {
    const body = (await request.json()) as { title: string; status?: Task['status'] };
    const created: Task = {
      id: '11111111-1111-4111-8111-111111111111',
      title: body.title,
      status: body.status ?? 'todo',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    storeItems = [created, ...storeItems];
    return HttpResponse.json(created, { status: 201 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  storeItems = [];
});
afterAll(() => server.close());

describe('Tasks vertical slice (React Router + TanStack Query + Zustand + MSW)', () => {
  it('loads via feature route loader, creates a task, syncs URL filter, and selects via Zustand', async () => {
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
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/No tasks yet/i)).toBeInTheDocument();

    const input = screen.getByLabelText('New task title');
    await user.type(input, 'Verify React Router vertical slice');
    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    await waitFor(() => {
      expect(screen.getByText('Verify React Router vertical slice')).toBeInTheDocument();
    });
    expect(input).toHaveValue('');

    // URL search params filter driven by React Router (not Zustand)
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'done');
    await waitFor(() => {
      expect(router.state.location.search).toBe('?status=done');
      expect(screen.getByText(/No tasks yet/i)).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'todo');
    expect(await screen.findByText('Verify React Router vertical slice')).toBeInTheDocument();

    // Cross-component client UI selection handled by Zustand
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('button', { name: /Clear selection \(1\)/i })).toBeInTheDocument();
  });
});
