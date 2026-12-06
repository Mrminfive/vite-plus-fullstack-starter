import type { UserSummary } from '@repo/contracts/auth';
import type { Task } from '@repo/contracts/tasks';
import { http, HttpResponse } from 'msw';

export const MOCK_USERS = {
  alice: {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Alice (Admin)',
    role: 'admin' as const,
  },
  bob: {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Bob (Member)',
    role: 'member' as const,
  },
} as const;

export interface MockApiState {
  currentUser: UserSummary | null;
  tasks: Task[];
  lastCreateIdempotencyHeader: string | null;
}

export function createMockApiState(initialUser: UserSummary | null = null): MockApiState {
  return {
    currentUser: initialUser,
    tasks: [],
    lastCreateIdempotencyHeader: null,
  };
}

/**
 * 跨 Feature 前端集成测试共享的有状态 MSW 替身：
 * 在网络传输边界仿真 /api/v1/health、/api/v1/auth 与 /api/v1/tasks 的真实 HTTP 契约。
 */
export function createMockApiHandlers(state: MockApiState) {
  let seq = 1;
  const availableDemoUsers: UserSummary[] = [MOCK_USERS.alice, MOCK_USERS.bob];

  return [
    http.get('/api/v1/health', () =>
      HttpResponse.json({
        status: 'ok',
        database: 'pglite',
        timestamp: '2026-12-06T12:00:00.000Z',
      }),
    ),

    http.get('/api/v1/auth/session', () =>
      HttpResponse.json({
        user: state.currentUser,
        availableDemoUsers,
      }),
    ),

    http.post('/api/v1/auth/switch-user', async ({ request }) => {
      const body = (await request.json()) as { userId: string };
      const target = availableDemoUsers.find((u) => u.id === body.userId);
      if (!target) {
        return HttpResponse.json(
          { code: 'NOT_FOUND', message: 'User not found', requestId: 'req-mock' },
          { status: 404 },
        );
      }
      state.currentUser = target;
      return HttpResponse.json(target);
    }),

    http.post('/api/v1/auth/logout', () => {
      state.currentUser = null;
      return new HttpResponse(null, { status: 204 });
    }),

    http.get('/api/v1/tasks', ({ request }) => {
      const url = new URL(request.url);
      const status = url.searchParams.get('status');
      const q = url.searchParams.get('q')?.toLowerCase();
      const rawLimit = Number(url.searchParams.get('limit') ?? 20);
      const rawOffset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(100, rawLimit) : 20;
      const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : 0;
      const filtered = state.tasks.filter((item) => {
        if (status && item.status !== status) {
          return false;
        }
        if (q && !item.title.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
      const pageItems = filtered.slice(offset, offset + limit);
      return HttpResponse.json({
        items: pageItems,
        total: filtered.length,
        limit,
        offset,
        hasMore: offset + pageItems.length < filtered.length,
      });
    }),

    http.post('/api/v1/tasks', async ({ request }) => {
      if (!state.currentUser) {
        return HttpResponse.json(
          { code: 'UNAUTHORIZED', message: 'Authentication required', requestId: 'req-mock' },
          { status: 401 },
        );
      }
      state.lastCreateIdempotencyHeader = request.headers.get('idempotency-key');
      const body = (await request.json()) as { title: string; status?: Task['status'] };
      const suffix = String(seq++).padStart(12, '0');
      const created: Task = {
        id: `11111111-1111-4111-8111-${suffix}`,
        title: body.title,
        status: body.status ?? 'todo',
        createdByUserId: state.currentUser.id,
        createdByName: state.currentUser.name,
        createdAt: '2026-12-06T12:00:00.000Z',
        updatedAt: '2026-12-06T12:00:00.000Z',
      };
      state.tasks = [created, ...state.tasks];
      return HttpResponse.json(created, { status: 201 });
    }),

    http.patch('/api/v1/tasks/:id', async ({ params, request }) => {
      if (!state.currentUser) {
        return HttpResponse.json(
          { code: 'UNAUTHORIZED', message: 'Authentication required', requestId: 'req-mock' },
          { status: 401 },
        );
      }
      const body = (await request.json()) as { title?: string; status?: Task['status'] };
      const idx = state.tasks.findIndex((t) => t.id === params.id);
      if (idx === -1) {
        return HttpResponse.json(
          { code: 'NOT_FOUND', message: 'Task not found', requestId: 'req-mock' },
          { status: 404 },
        );
      }
      const updated: Task = {
        ...state.tasks[idx]!,
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        updatedAt: '2026-12-06T12:01:00.000Z',
      };
      state.tasks[idx] = updated;
      return HttpResponse.json(updated);
    }),

    http.delete('/api/v1/tasks/:id', ({ params }) => {
      if (!state.currentUser) {
        return HttpResponse.json(
          { code: 'UNAUTHORIZED', message: 'Authentication required', requestId: 'req-mock' },
          { status: 401 },
        );
      }
      const prevLen = state.tasks.length;
      state.tasks = state.tasks.filter((t) => t.id !== params.id);
      if (state.tasks.length === prevLen) {
        return HttpResponse.json(
          { code: 'NOT_FOUND', message: 'Task not found', requestId: 'req-mock' },
          { status: 404 },
        );
      }
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}
