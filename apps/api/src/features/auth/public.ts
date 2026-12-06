import type { UserSummary } from '@repo/contracts/auth';
import type { PgDb } from '@repo/db/client';
import type { FastifyPluginAsync } from 'fastify';
import { createAuthRepo } from './repo';
import { authRoutes, DEMO_SESSION_COOKIE } from './routes';
import { createAuthService } from './service';

export { AUTH_BOOTSTRAP_SQL, DEMO_USERS } from './db/schema';
export { DEMO_SESSION_COOKIE };

export interface AuthFacade {
  getUserById(id: string): Promise<UserSummary | null>;
  getUsersByIds(ids: readonly string[]): Promise<Map<string, UserSummary>>;
}

/**
 * Intra-process facade exposed to other backend features and auth middleware.
 * Other features MUST call this facade instead of importing auth/db/schema.ts.
 */
export function createAuthFacade(db: PgDb): AuthFacade {
  const service = createAuthService(createAuthRepo(db));
  return {
    getUserById: (id) => service.getUserById(id),
    getUsersByIds: (ids) => service.getUsersByIds(ids),
  };
}

export interface AuthFeatureOptions {
  db: PgDb;
}

export const authFeaturePlugin: FastifyPluginAsync<AuthFeatureOptions> = async (app, opts) => {
  const service = createAuthService(createAuthRepo(opts.db));
  await app.register(authRoutes, { service });
};
