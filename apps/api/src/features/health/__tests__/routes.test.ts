import { createPgliteHandle, type DatabaseHandle } from '@repo/db/client';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { buildApp } from '../../../app';

describe('GET /api/v1/health', () => {
  let dbHandle: Awaited<ReturnType<typeof createPgliteHandle>>;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    dbHandle = await createPgliteHandle();
    app = await buildApp({ dbHandle, logger: false });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await dbHandle.close();
  });

  it('returns ok status and active database engine after probing database connectivity', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/health',
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      status: 'ok',
      database: 'pglite',
      timestamp: expect.any(String),
    });
  });

  it('returns canonical 503 ApiError when database connectivity probe fails', async () => {
    const brokenHandle: DatabaseHandle = {
      ...dbHandle,
      ping: async () => {
        throw new Error('connection refused');
      },
    };
    const unhealthyApp = await buildApp({ dbHandle: brokenHandle, logger: false });
    await unhealthyApp.ready();

    try {
      const res = await unhealthyApp.inject({
        method: 'GET',
        url: '/api/v1/health',
      });
      expect(res.statusCode).toBe(503);
      expect(res.json()).toMatchObject({
        code: 'SERVICE_UNAVAILABLE',
        requestId: expect.any(String),
      });
    } finally {
      await unhealthyApp.close();
    }
  });
});
