import { expect, test } from '@playwright/test';

const ALICE_ID = '00000000-0000-4000-8000-000000000001';
const BOB_ID = '00000000-0000-4000-8000-000000000002';

test.describe('Full-stack browser integration (Web + /api proxy + Fastify + PGlite)', () => {
  test('persists HttpOnly session across reload, runs full tasks CRUD with URL sync, and isolates sessions on user switch', async ({
    page,
  }) => {
    // 1. 首页健康探活与懒加载路由跳转
    await page.goto('/');
    await expect(page.getByText('API: ok (pglite)')).toBeVisible();
    await page.getByRole('link', { name: '进入 Tasks 示例模块' }).click();
    await expect(page).toHaveURL(/\/tasks$/);

    const titleInput = page.getByLabel('New task title');
    await expect(titleInput).toBeDisabled();

    // 2. 切换 Alice：验证真实 HttpOnly + SameSite=Lax Cookie 落盘且刷新后保持会话
    const switcher = page.getByLabel('Current user');
    await switcher.selectOption(ALICE_ID);
    await expect(page.getByText('Signed in as Alice (Admin)')).toBeVisible();

    const cookies = await page.context().cookies();
    const sessionCookie = cookies.find((c) => c.name === 'demo_uid');
    expect(sessionCookie).toMatchObject({
      name: 'demo_uid',
      value: ALICE_ID,
      httpOnly: true,
      sameSite: 'Lax',
    });

    await page.reload();
    await expect(page.getByText('Signed in as Alice (Admin)')).toBeVisible();
    await expect(titleInput).toBeEnabled();

    // 3. 创建任务 -> 防抖搜索同步 URL -> 刷新后由地址栏恢复筛选 -> 状态流转
    await titleInput.fill('Ship Playwright E2E');
    await page.getByRole('button', { name: 'Add Task' }).click();
    await expect(page.getByText('Ship Playwright E2E', { exact: true })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Created "Ship Playwright E2E"');
    await expect(page.getByText(/by Alice \(Admin\)/)).toBeVisible();

    await page.getByLabel('Search tasks').fill('Playwright');
    await expect(page).toHaveURL(/\/tasks\?q=Playwright$/);

    await page.reload();
    await expect(page.getByText('Ship Playwright E2E', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Search tasks')).toHaveValue('Playwright');

    await page.getByRole('button', { name: 'todo' }).click();
    await expect(page.getByRole('button', { name: 'in_progress' })).toBeVisible();

    // 4. 勾选任务后切换为 Bob：验证会话原子隔离（勾选徽标清空 + 新会话归属 Bob）
    await page.getByRole('checkbox').click();
    await expect(page.getByRole('link', { name: 'Tasks (1)' })).toBeVisible();

    await switcher.selectOption(BOB_ID);
    await expect(page.getByText('Signed in as Bob (Member)')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Tasks', exact: true })).toBeVisible();

    await page.getByLabel('Search tasks').clear();
    await expect(page).toHaveURL(/\/tasks$/);

    await titleInput.fill('Bob follow-up task');
    await page.getByRole('button', { name: 'Add Task' }).click();
    await expect(page.getByText('Bob follow-up task', { exact: true })).toBeVisible();
    await expect(page.getByText(/by Bob \(Member\)/)).toBeVisible();

    // 5. 逐条删除并等待列表行数收敛，再退出登录刷新确认恢复访客只读态
    const deleteButtons = page.getByRole('button', { name: 'Delete' });
    for (let remaining = await deleteButtons.count(); remaining > 0; remaining -= 1) {
      await deleteButtons.first().click();
      await expect(deleteButtons).toHaveCount(remaining - 1);
    }
    await expect(page.getByText('No tasks yet')).toBeVisible();

    await switcher.selectOption('');
    await expect(page.getByText(/Select a demo user in header/)).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('New task title')).toBeDisabled();
  });
});
