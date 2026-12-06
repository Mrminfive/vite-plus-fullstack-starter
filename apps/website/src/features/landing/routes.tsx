import type { RouteObject } from 'react-router';
import { LandingPage } from './components/landing-page';

export function createLandingRoutes(): RouteObject[] {
  return [
    {
      index: true,
      Component: LandingPage,
    },
  ];
}
