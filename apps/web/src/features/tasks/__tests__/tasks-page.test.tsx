import type { Task } from '@repo/contracts/tasks';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vite-plus/test';
import { ToastViewport } from '../../../shared/components/ToastViewport';
import { createTasksRoutes } from '../routes';

const DEMO_ALICE = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Alice (Admin)',
  role: 'admin' as const,
};

let storeItems: Task[] = [];

const server = setupServer(
  http.get('/api/v1/auth/session', () =>
    HttpResponse.json({
      user: DEMO_ALICE,
      availableDemoUsers: [DEMO_ALICE],
    }),
  ),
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
      createdByUserId: DEMO_ALICE.id,
      createdByName: DEMO_ALICE.name,
      createdAt: '2026-12-06T12:00:00.000Z',
      updatedAt: '2026-12-06T12:00:00.000Z',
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

describe('Tasks vertical slice (cross-feature auth + shared toast/utils + React Router + Query + Zustand)', () => {
  it('loads via route loader, consumes auth/public, shows global toast, syncs URL filter, and selects via Zustand', async () => {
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
    expect(screen.getByText(/by Alice \(Admin\)/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Created "Verify cross-feature slice"');
    expect(input).toHaveValue('');

    // URL search params filter driven by React Router (not Zustand)
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'done');
    await waitFor(() => {
      expect(router.state.location.search).toBe('?status=done');
      expect(screen.getByText(/No tasks yet/i)).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'todo');
    expect(await screen.findByText('Verify cross-feature slice')).toBeInTheDocument();

    // Cross-component client UI selection handled by Zustand
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('button', { name: /Clear selection \(1\)/i })).toBeInTheDocument();
  });
});
