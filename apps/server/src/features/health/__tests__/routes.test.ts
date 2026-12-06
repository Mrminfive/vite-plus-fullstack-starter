import type { DatabaseHandle } from '@repo/db/client';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { buildApp } from '@/app';
import { createTestApp, type TestAppContext } from '@/test/create-test-app';

describe('Health probes (/api/v1/health, /live, /ready)', () => {
  let ctx: TestAppContext;

  beforeAll(async () => {
    ctx = await createTestApp({ seedUsers: false, rateLimitMax: 0 });
  });

  afterAll(async () => {
    await ctx.cleanup();
  });

  it('returns 200 for liveness, readiness, and root health endpoints when DB is healthy', async () => {
    const liveRes = await ctx.app.inject({ method: 'GET', url: '/api/v1/health/live' });
    expect(liveRes.statusCode).toBe(200);
    expect(liveRes.json()).toMatchObject({
      status: 'ok',
      timestamp: expect.any(String),
    });

    for (const url of ['/api/v1/health/ready', '/api/v1/health']) {
      const res = await ctx.app.inject({ method: 'GET', url });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({
        status: 'ok',
        database: 'pglite',
        timestamp: expect.any(String),
      });
    }
  });

  it('keeps /live healthy while failing /ready and / with 503 when DB probe fails', async () => {
    const brokenHandle: DatabaseHandle = {
      ...ctx.dbHandle,
      ping: async () => {
        throw new Error('connection refused');
      },
    };
    const unhealthyApp = await buildApp({ dbHandle: brokenHandle, logger: false, rateLimitMax: 0 });
    await unhealthyApp.ready();

    try {
      const liveRes = await unhealthyApp.inject({ method: 'GET', url: '/api/v1/health/live' });
      expect(liveRes.statusCode).toBe(200);

      for (const url of ['/api/v1/health/ready', '/api/v1/health']) {
        const res = await unhealthyApp.inject({ method: 'GET', url });
        expect(res.statusCode).toBe(503);
        expect(res.json()).toMatchObject({
          code: 'SERVICE_UNAVAILABLE',
          requestId: expect.any(String),
        });
      }
    } finally {
      await unhealthyApp.close();
    }
  });
});
