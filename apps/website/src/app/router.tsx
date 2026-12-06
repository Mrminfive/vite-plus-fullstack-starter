import { createBrowserRouter } from 'react-router';
import { createDocsRoutes } from '../features/docs/public';
import { createLandingRoutes } from '../features/landing/public';
import { WebsiteLayout } from './layout';

/**
 * 官网与文档站根路由装配：仅组合各业务域公开导出的路由表。
 */
export function createWebsiteRouter() {
  return createBrowserRouter([
    {
      path: '/',
      Component: WebsiteLayout,
      children: [...createLandingRoutes(), ...createDocsRoutes()],
    },
  ]);
}
