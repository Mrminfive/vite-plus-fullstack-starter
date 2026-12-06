import { createPgliteHandle } from '@repo/db/client';
import { OUTBOX_BOOTSTRAP_SQL, outboxEventsTable } from '@repo/db/outbox';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { buildApp } from '../../../app';
import { AUTH_BOOTSTRAP_SQL, DEMO_USERS } from '../../auth/public';
import { TASKS_BOOTSTRAP_SQL } from '../public';

describe('Tasks vertical slice (/api/v1/tasks)', () => {
  let dbHandle: Awaited<ReturnType<typeof createPgliteHandle>>;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    dbHandle = await createPgliteHandle();
    await dbHandle.executeRaw(OUTBOX_BOOTSTRAP_SQL);
    await dbHandle.executeRaw(AUTH_BOOTSTRAP_SQL);
    await dbHandle.executeRaw(TASKS_BOOTSTRAP_SQL);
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

  it('creates with idempotency, enriches author via authFacade, and writes transactional outbox events', async () => {
    const authHeaders = { 'x-demo-user-id': DEMO_USERS.alice.id };

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: authHeaders,
      payload: {
        title: 'Ship Vite+ vertical slice',
        status: 'todo',
        idempotencyKey: 'idem-task-1',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json();
    expect(created.title).toBe('Ship Vite+ vertical slice');
    expect(created.createdByUserId).toBe(DEMO_USERS.alice.id);
    expect(created.createdByName).toBe(DEMO_USERS.alice.name);

    // Duplicate idempotencyKey returns existing row (200) and does NOT emit a second outbox event
    const retryRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: authHeaders,
      payload: {
        title: 'Ship Vite+ vertical slice',
        status: 'todo',
        idempotencyKey: 'idem-task-1',
      },
    });
    expect(retryRes.statusCode).toBe(200);
    expect(retryRes.json().id).toBe(created.id);

    const eventsAfterCreate = await dbHandle.db.select().from(outboxEventsTable);
    expect(eventsAfterCreate).toHaveLength(1);
    expect(eventsAfterCreate[0]?.eventType).toBe('tasks.created');

    // Filter by query text & verify cross-feature batch enrichment
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/v1/tasks?status=todo&q=Vite%2B',
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().total).toBe(1);
    expect(listRes.json().items[0].createdByName).toBe(DEMO_USERS.alice.name);

    // Updating status to done appends tasks.completed outbox event
    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/tasks/${created.id}`,
      headers: authHeaders,
      payload: { status: 'done' },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().status).toBe('done');

    const eventsAfterDone = await dbHandle.db.select().from(outboxEventsTable);
    expect(eventsAfterDone.map((e) => e.eventType)).toEqual(['tasks.created', 'tasks.completed']);

    // Delete & repeat delete yields 404
    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/v1/tasks/${created.id}`,
      headers: authHeaders,
    });
    expect(delRes.statusCode).toBe(204);

    const missingRes = await app.inject({
      method: 'DELETE',
      url: `/api/v1/tasks/${created.id}`,
      headers: authHeaders,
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
