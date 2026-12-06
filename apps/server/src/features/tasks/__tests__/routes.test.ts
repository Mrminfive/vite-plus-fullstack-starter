import { outboxEventsTable } from '@repo/db/outbox';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { buildApp } from '@/app';
import { DEMO_USERS } from '@/features/auth/public';
import { createTestApp, type TestAppContext } from '@/test/create-test-app';

describe('Tasks vertical slice (/api/v1/tasks)', () => {
  let ctx: TestAppContext;

  beforeAll(async () => {
    ctx = await createTestApp({ rateLimitMax: 0 });
  });

  beforeEach(async () => {
    await ctx.dbHandle.executeRaw('TRUNCATE TABLE tasks.items, shared.outbox_events;');
  });

  afterAll(async () => {
    await ctx.cleanup();
  });

  it('rejects unauthenticated write requests with canonical 401 ApiError and echoes x-request-id', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: { 'x-request-id': 'trace-unauth-1' },
      payload: { title: 'Unauthorized task' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.headers['x-request-id']).toBe('trace-unauth-1');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.json()).toMatchObject({
      code: 'UNAUTHORIZED',
      requestId: 'trace-unauth-1',
    });
  });

  it('enforces idempotency, pagination, AuthZ policy, ALS outbox trace, and precise events', async () => {
    const aliceHeaders = { 'x-demo-user-id': DEMO_USERS.alice.id };
    const bobHeaders = { 'x-demo-user-id': DEMO_USERS.bob.id };

    const createRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: {
        ...aliceHeaders,
        'idempotency-key': 'idem-task-1',
        'x-request-id': 'req-create-alice-1',
      },
      payload: {
        title: 'Ship Vite+ vertical slice',
        status: 'todo',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json();
    expect(created.title).toBe('Ship Vite+ vertical slice');
    expect(created.createdByUserId).toBe(DEMO_USERS.alice.id);
    expect(created.createdByName).toBe(DEMO_USERS.alice.name);

    // 同一用户相同 key + 相同载荷重试：返回 200，不重复写 Outbox
    const retryRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: aliceHeaders,
      payload: {
        title: 'Ship Vite+ vertical slice',
        status: 'todo',
        idempotencyKey: 'idem-task-1',
      },
    });
    expect(retryRes.statusCode).toBe(200);
    expect(retryRes.json().id).toBe(created.id);

    // 同键异参返回 409 CONFLICT
    const conflictRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: { ...aliceHeaders, 'idempotency-key': 'idem-task-1' },
      payload: {
        title: 'Different payload with same key',
        status: 'todo',
      },
    });
    expect(conflictRes.statusCode).toBe(409);
    expect(conflictRes.json()).toMatchObject({
      code: 'CONFLICT',
      requestId: expect.any(String),
    });

    // 不同用户（Bob）使用相同 idempotencyKey：互不干扰
    const bobCreateRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: { ...bobHeaders, 'idempotency-key': 'idem-task-1' },
      payload: {
        title: 'Bob task with same key',
        status: 'todo',
      },
    });
    expect(bobCreateRes.statusCode).toBe(201);
    const bobCreated = bobCreateRes.json();
    expect(bobCreated.id).not.toBe(created.id);

    // 验证 AsyncLocalStorage 自动将 requestId 与 actorId 注入 Outbox 事件
    const eventsAfterCreate = await ctx.dbHandle.db.select().from(outboxEventsTable);
    expect(eventsAfterCreate).toHaveLength(2);
    expect(eventsAfterCreate[0]).toMatchObject({
      eventType: 'tasks.created',
      eventVersion: 1,
      requestId: 'req-create-alice-1',
      actorId: DEMO_USERS.alice.id,
    });

    // 验证有界分页契约（total 返回真实匹配总数，hasMore 正确计算）
    const page1 = await ctx.app.inject({ method: 'GET', url: '/api/v1/tasks?limit=1&offset=0' });
    expect(page1.statusCode).toBe(200);
    expect(page1.json()).toMatchObject({
      total: 2,
      limit: 1,
      offset: 0,
      hasMore: true,
    });
    expect(page1.json().items).toHaveLength(1);

    const page2 = await ctx.app.inject({ method: 'GET', url: '/api/v1/tasks?limit=1&offset=1' });
    expect(page2.statusCode).toBe(200);
    expect(page2.json()).toMatchObject({
      total: 2,
      limit: 1,
      offset: 1,
      hasMore: false,
    });

    // 验证领域授权策略：Bob（Member）禁止修改或删除 Alice 的任务（403 FORBIDDEN）
    const bobForbiddenPatch = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/tasks/${created.id}`,
      headers: bobHeaders,
      payload: { status: 'done' },
    });
    expect(bobForbiddenPatch.statusCode).toBe(403);
    expect(bobForbiddenPatch.json()).toMatchObject({ code: 'FORBIDDEN' });

    const bobForbiddenDelete = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/tasks/${created.id}`,
      headers: bobHeaders,
    });
    expect(bobForbiddenDelete.statusCode).toBe(403);

    // Alice（Admin）可变更自身任务并也可管理 Bob 的任务
    const patchRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/tasks/${created.id}`,
      headers: aliceHeaders,
      payload: { status: 'done' },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().status).toBe('done');

    // 对已 done 任务重复提交不产生重复 tasks.completed
    const repeatDoneRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/tasks/${created.id}`,
      headers: aliceHeaders,
      payload: { title: 'Ship Vite+ vertical slice (edited)', status: 'done' },
    });
    expect(repeatDoneRes.statusCode).toBe(200);

    // Admin 删除 Bob 的任务（验证管理员权限）
    const adminDeleteBobTask = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/tasks/${bobCreated.id}`,
      headers: aliceHeaders,
    });
    expect(adminDeleteBobTask.statusCode).toBe(204);

    // 删除自身任务，重复删除返回 404
    const delRes = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/tasks/${created.id}`,
      headers: aliceHeaders,
    });
    expect(delRes.statusCode).toBe(204);

    const eventsAfterDelete = await ctx.dbHandle.db.select().from(outboxEventsTable);
    expect(eventsAfterDelete.map((e) => e.eventType)).toEqual([
      'tasks.created',
      'tasks.created',
      'tasks.completed',
      'tasks.deleted',
      'tasks.deleted',
    ]);

    const missingRes = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/tasks/${created.id}`,
      headers: aliceHeaders,
    });
    expect(missingRes.statusCode).toBe(404);
    expect(missingRes.json()).toMatchObject({
      code: 'NOT_FOUND',
      requestId: expect.any(String),
    });
  });

  it('returns canonical 400 ApiError on invalid body or invalid query params, and 404 envelope on unknown route', async () => {
    const bodyRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: { 'x-demo-user-id': DEMO_USERS.alice.id },
      payload: { title: '   ' },
    });
    expect(bodyRes.statusCode).toBe(400);
    expect(bodyRes.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      requestId: expect.any(String),
    });

    const queryRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/tasks?limit=999&status=invalid',
    });
    expect(queryRes.statusCode).toBe(400);
    expect(queryRes.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      requestId: expect.any(String),
    });

    const unknownRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/does-not-exist',
    });
    expect(unknownRes.statusCode).toBe(404);
    expect(unknownRes.json()).toMatchObject({
      code: 'NOT_FOUND',
      requestId: expect.any(String),
    });
  });

  it('enforces rate limit with canonical 429 ApiError envelope', async () => {
    const limitedApp = await buildApp({ dbHandle: ctx.dbHandle, logger: false, rateLimitMax: 2 });
    await limitedApp.ready();

    try {
      expect((await limitedApp.inject({ method: 'GET', url: '/api/v1/tasks' })).statusCode).toBe(
        200,
      );
      expect((await limitedApp.inject({ method: 'GET', url: '/api/v1/tasks' })).statusCode).toBe(
        200,
      );
      const blocked = await limitedApp.inject({ method: 'GET', url: '/api/v1/tasks' });
      expect(blocked.statusCode).toBe(429);
      expect(blocked.json()).toMatchObject({
        code: 'TOO_MANY_REQUESTS',
        requestId: expect.any(String),
      });
    } finally {
      await limitedApp.close();
    }
  });

  it('exposes valid OpenAPI JSON endpoint for all mounted features without listing itself', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/v1/openapi.json' });
    expect(res.statusCode).toBe(200);
    const spec = res.json();
    expect(spec.paths?.['/api/v1/health/live']).toBeDefined();
    expect(spec.paths?.['/api/v1/health/ready']).toBeDefined();
    expect(spec.paths?.['/api/v1/auth/session']).toBeDefined();
    expect(spec.paths?.['/api/v1/tasks/']).toBeDefined();
    expect(spec.paths?.['/api/v1/openapi.json']).toBeUndefined();
  });
});
