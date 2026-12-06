import { createPgliteHandle } from '@repo/db/client';
import { outboxEventsTable } from '@repo/db/outbox';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { buildApp } from '../../../app';
import { DEMO_USERS, seedDemoUsers } from '../../auth/public';

describe('Tasks vertical slice (/api/v1/tasks)', () => {
  let dbHandle: Awaited<ReturnType<typeof createPgliteHandle>>;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    dbHandle = await createPgliteHandle();
    await dbHandle.migrate();
    await seedDemoUsers(dbHandle.db);
    app = await buildApp({ dbHandle, logger: false });
    await app.ready();
  });

  beforeEach(async () => {
    await dbHandle.executeRaw('TRUNCATE TABLE tasks.items, shared.outbox_events;');
  });

  afterAll(async () => {
    await app.close();
    await dbHandle.close();
  });

  it('rejects unauthenticated write requests with canonical 401 ApiError', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Unauthorized task' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({
      code: 'UNAUTHORIZED',
      requestId: expect.any(String),
    });
  });

  it('creates with user-scoped idempotency, detects payload conflict, and writes precise outbox events', async () => {
    const aliceHeaders = { 'x-demo-user-id': DEMO_USERS.alice.id };
    const bobHeaders = { 'x-demo-user-id': DEMO_USERS.bob.id };

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: { ...aliceHeaders, 'idempotency-key': 'idem-task-1' },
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

    // 同一用户使用相同 idempotencyKey 与相同载荷重试：返回已有记录（200），且不重复写 Outbox
    const retryRes = await app.inject({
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

    // 同一用户使用相同 idempotencyKey 但载荷不同：返回 409 CONFLICT
    const conflictRes = await app.inject({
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

    // 不同用户（Bob）使用相同 idempotencyKey：互不干扰，独立创建属于 Bob 的任务
    const bobCreateRes = await app.inject({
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
    expect(bobCreated.createdByUserId).toBe(DEMO_USERS.bob.id);
    expect(bobCreated.createdByName).toBe(DEMO_USERS.bob.name);

    const eventsAfterCreate = await dbHandle.db.select().from(outboxEventsTable);
    expect(eventsAfterCreate).toHaveLength(2);
    expect(eventsAfterCreate.map((e) => e.eventType)).toEqual(['tasks.created', 'tasks.created']);

    // 按关键字筛选并校验跨 Feature 批量补全作者信息
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/v1/tasks?status=todo&q=Vite%2B',
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().total).toBe(1);
    expect(listRes.json().items[0].createdByName).toBe(DEMO_USERS.alice.name);

    // 状态首次跃迁为 done 时追加 tasks.completed Outbox 事件
    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/tasks/${created.id}`,
      headers: aliceHeaders,
      payload: { status: 'done' },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().status).toBe('done');

    // 对已是 done 的任务重复提交 status: 'done' 或改标题：不应重复写 tasks.completed
    const repeatDoneRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/tasks/${created.id}`,
      headers: aliceHeaders,
      payload: { title: 'Ship Vite+ vertical slice (edited)', status: 'done' },
    });
    expect(repeatDoneRes.statusCode).toBe(200);

    const eventsAfterDone = await dbHandle.db.select().from(outboxEventsTable);
    expect(eventsAfterDone.map((e) => e.eventType)).toEqual([
      'tasks.created',
      'tasks.created',
      'tasks.completed',
    ]);

    // 删除任务应写入 tasks.deleted Outbox 事件，重复删除返回标准 404 错误信封
    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/v1/tasks/${created.id}`,
      headers: aliceHeaders,
    });
    expect(delRes.statusCode).toBe(204);

    const eventsAfterDelete = await dbHandle.db.select().from(outboxEventsTable);
    expect(eventsAfterDelete.map((e) => e.eventType)).toEqual([
      'tasks.created',
      'tasks.created',
      'tasks.completed',
      'tasks.deleted',
    ]);

    const missingRes = await app.inject({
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

  it('returns canonical 400 ApiError on invalid body', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: { 'x-demo-user-id': DEMO_USERS.alice.id },
      payload: { title: '   ' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      requestId: expect.any(String),
    });
  });

  it('generates valid OpenAPI spec for all mounted features', () => {
    const spec = app.swagger();
    expect(spec.paths?.['/api/v1/health/']).toBeDefined();
    expect(spec.paths?.['/api/v1/auth/session']).toBeDefined();
    expect(spec.paths?.['/api/v1/tasks/']).toBeDefined();
  });
});
