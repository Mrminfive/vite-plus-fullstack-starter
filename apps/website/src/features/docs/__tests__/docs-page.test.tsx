import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vite-plus/test';
import { WebsiteLayout } from '../../../app/layout';
import { createLandingRoutes } from '../../landing/public';
import { createDocsRoutes } from '../routes';

function renderWebsite(initialEntry: string) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        Component: WebsiteLayout,
        children: [...createLandingRoutes(), ...createDocsRoutes()],
      },
    ],
    { initialEntries: [initialEntry] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('Website landing & docs vertical slices', () => {
  it('renders landing page and navigates into documentation chapters', async () => {
    const user = userEvent.setup();
    renderWebsite('/');

    expect(
      screen.getByRole('heading', { name: /面向人类与 AI Agent 的全栈垂直分治 Monorepo 模板/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /阅读快速开始/ }));
    expect(await screen.findByRole('heading', { level: 1, name: '快速开始' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: '垂直分治架构' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: '垂直分治架构' }),
    ).toBeInTheDocument();
  });

  it('shows a clear fallback state when doc slug does not exist', () => {
    renderWebsite('/docs/not-a-real-page');

    expect(screen.getByRole('heading', { name: '未找到对应文档' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回快速开始' })).toBeInTheDocument();
  });
});
