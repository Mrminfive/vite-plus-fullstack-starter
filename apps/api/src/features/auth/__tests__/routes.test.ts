import { createPgliteHandle } from '@repo/db/client';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { buildApp } from '../../../app';
import { AUTH_BOOTSTRAP_SQL, DEMO_USERS } from '../public';

describe('Auth vertical slice (/api/v1/auth)', () => {
  let dbHandle: Awaited<ReturnType<typeof createPgliteHandle>>;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    dbHandle = await createPgliteHandle();
    await dbHandle.executeRaw(AUTH_BOOTSTRAP_SQL);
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
});
