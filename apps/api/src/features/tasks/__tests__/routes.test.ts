import { createPgliteHandle } from '@repo/db/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { buildApp } from '../../../app';
import { TASKS_BOOTSTRAP_SQL } from '../public';

describe('Tasks vertical slice (/api/v1/tasks)', () => {
  let dbHandle: Awaited<ReturnType<typeof createPgliteHandle>>;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    dbHandle = await createPgliteHandle();
    await dbHandle.executeRaw(TASKS_BOOTSTRAP_SQL);
    app = await buildApp({ dbHandle, logger: false });
    await app.ready();
  });

  beforeEach(async () => {
    await dbHandle.executeRaw('TRUNCATE TABLE tasks.items;');
  });

  afterAll(async () => {
    await app.close();
    await dbHandle.close();
  });

  it('creates, filters, updates, and deletes tasks with idempotency', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: {
        title: 'Ship Vite+ vertical slice',
        status: 'todo',
        idempotencyKey: 'idem-task-1',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json();
    expect(created.title).toBe('Ship Vite+ vertical slice');
    expect(created.status).toBe('todo');

    // Duplicate idempotencyKey returns existing row with 200 without duplicating
    const retryRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: {
        title: 'Ship Vite+ vertical slice',
        status: 'todo',
        idempotencyKey: 'idem-task-1',
      },
    });
    expect(retryRes.statusCode).toBe(200);
    expect(retryRes.json().id).toBe(created.id);

    // Filter by query text
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/v1/tasks?status=todo&q=Vite%2B',
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().total).toBe(1);

    // Update status
    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/tasks/${created.id}`,
      payload: { status: 'done' },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().status).toBe('done');

    // Delete
    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/v1/tasks/${created.id}`,
    });
    expect(delRes.statusCode).toBe(204);

    // Deleting again yields canonical 404 ApiError
    const missingRes = await app.inject({
      method: 'DELETE',
      url: `/api/v1/tasks/${created.id}`,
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
    expect(spec.paths?.['/api/v1/tasks/']).toBeDefined();
  });
});
