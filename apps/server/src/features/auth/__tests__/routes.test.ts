import { createPgliteHandle } from '@repo/db/client';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { buildApp } from '../../../app';
import { DEMO_USERS, seedDemoUsers } from '../public';

describe('Auth vertical slice (/api/v1/auth)', () => {
  let dbHandle: Awaited<ReturnType<typeof createPgliteHandle>>;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    dbHandle = await createPgliteHandle();
    await dbHandle.migrate();
    await seedDemoUsers(dbHandle.db);
    app = await buildApp({ dbHandle, logger: false });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await dbHandle.close();
  });

  it('switches demo user via HttpOnly cookie and clears session on logout', async () => {
    const initial = await app.inject({ method: 'GET', url: '/api/v1/auth/session' });
    expect(initial.statusCode).toBe(200);
    expect(initial.json().user).toBeNull();
    expect(initial.json().availableDemoUsers).toHaveLength(2);

    const switched = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/switch-user',
      payload: { userId: DEMO_USERS.bob.id },
    });
    expect(switched.statusCode).toBe(200);
    expect(switched.json()).toEqual(DEMO_USERS.bob);
    const cookie = switched.headers['set-cookie'];
    expect(typeof cookie === 'string' && cookie.includes('demo_uid=')).toBe(true);

    const authed = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/session',
      headers: { cookie: String(cookie).split(';')[0] },
    });
    expect(authed.statusCode).toBe(200);
    expect(authed.json().user).toEqual(DEMO_USERS.bob);

    const loggedOut = await app.inject({ method: 'POST', url: '/api/v1/auth/logout' });
    expect(loggedOut.statusCode).toBe(204);
    expect(String(loggedOut.headers['set-cookie'])).toContain('Max-Age=0');
  });

  it('blocks demo auth header and switch-user when demoAuthEnabled is false', async () => {
    const lockedApp = await buildApp({
      dbHandle,
      logger: false,
      demoAuthEnabled: false,
      secureCookies: true,
    });
    await lockedApp.ready();

    try {
      const sessionRes = await lockedApp.inject({
        method: 'GET',
        url: '/api/v1/auth/session',
        headers: { 'x-demo-user-id': DEMO_USERS.alice.id },
      });
      expect(sessionRes.statusCode).toBe(200);
      expect(sessionRes.json()).toEqual({ user: null, availableDemoUsers: [] });

      const switchRes = await lockedApp.inject({
        method: 'POST',
        url: '/api/v1/auth/switch-user',
        payload: { userId: DEMO_USERS.alice.id },
      });
      expect(switchRes.statusCode).toBe(403);
      expect(switchRes.json()).toMatchObject({
        code: 'FORBIDDEN',
        requestId: expect.any(String),
      });

      const writeRes = await lockedApp.inject({
        method: 'POST',
        url: '/api/v1/tasks',
        headers: { 'x-demo-user-id': DEMO_USERS.alice.id },
        payload: { title: 'Should be blocked' },
      });
      expect(writeRes.statusCode).toBe(401);

      const logoutRes = await lockedApp.inject({ method: 'POST', url: '/api/v1/auth/logout' });
      expect(String(logoutRes.headers['set-cookie'])).toContain('; Secure');
    } finally {
      await lockedApp.close();
    }
  });
});
