import type { RouteObject } from 'react-router';
import { DocsPage } from './components/docs-page';

export function createDocsRoutes(): RouteObject[] {
  return [
    {
      path: 'docs',
      Component: DocsPage,
    },
    {
      path: 'docs/:slug',
      Component: DocsPage,
    },
  ];
}
