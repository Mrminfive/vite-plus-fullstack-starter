import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';
import { DEMO_USERS } from '../../src/features/auth/public';
import { createTestApp, type TestAppContext } from '../../src/test/create-test-app';

function extractCookiePair(setCookieHeader: string | string[] | undefined): string {
  const raw = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
  if (!raw) {
    throw new Error('Expected Set-Cookie header to be present');
  }
  return raw.split(';')[0] ?? '';
}

describe('Backend cross-feature integration: cookie session across auth & tasks', () => {
  let ctx: TestAppContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  beforeEach(async () => {
    await ctx.dbHandle.executeRaw('TRUNCATE TABLE tasks.items, shared.outbox_events;');
  });

  afterAll(async () => {
    await ctx.cleanup();
  });

  it('propagates HttpOnly session cookies across auth and tasks and enforces logout revocation', async () => {
    const healthRes = await ctx.app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(healthRes.statusCode).toBe(200);

    // 1. 访客可读列表，但写操作被鉴权门禁拦截
    const guestList = await ctx.app.inject({ method: 'GET', url: '/api/v1/tasks' });
    expect(guestList.statusCode).toBe(200);
    expect(guestList.json()).toEqual({
      items: [],
      total: 0,
      limit: 20,
      offset: 0,
      hasMore: false,
    });

    const guestWrite = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Guest should fail' },
    });
    expect(guestWrite.statusCode).toBe(401);

    // 2. 切换为 Alice 获取 HttpOnly 会话 Cookie 并创建任务
    const aliceSwitch = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/switch-user',
      payload: { userId: DEMO_USERS.alice.id },
    });
    expect(aliceSwitch.statusCode).toBe(200);
    const aliceCookie = extractCookiePair(aliceSwitch.headers['set-cookie']);

    const aliceTask = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: { cookie: aliceCookie },
      payload: { title: 'Alice cookie task' },
    });
    expect(aliceTask.statusCode).toBe(201);
    expect(aliceTask.json().createdByName).toBe(DEMO_USERS.alice.name);

    // 3. 切换为 Bob 创建另一条任务，列表接口一次性批量补全两位作者
    const bobSwitch = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/switch-user',
      payload: { userId: DEMO_USERS.bob.id },
    });
    expect(bobSwitch.statusCode).toBe(200);
    const bobCookie = extractCookiePair(bobSwitch.headers['set-cookie']);

    const bobTask = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      headers: { cookie: bobCookie },
      payload: { title: 'Bob cookie task' },
    });
    expect(bobTask.statusCode).toBe(201);

    const combinedList = await ctx.app.inject({ method: 'GET', url: '/api/v1/tasks' });
    expect(combinedList.statusCode).toBe(200);
    expect(combinedList.json().total).toBe(2);
    expect(
      combinedList.json().items.map((item: { createdByName: string }) => item.createdByName),
    ).toEqual(expect.arrayContaining([DEMO_USERS.alice.name, DEMO_USERS.bob.name]));

    // 4. 登出清除 Cookie 后携带空 Cookie 写操作应被拒绝
    const logoutRes = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/logout' });
    expect(logoutRes.statusCode).toBe(204);
    const clearedCookie = extractCookiePair(logoutRes.headers['set-cookie']);

    const afterLogoutWrite = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/tasks/${aliceTask.json().id}`,
      headers: { cookie: clearedCookie },
    });
    expect(afterLogoutWrite.statusCode).toBe(401);
  });
});
