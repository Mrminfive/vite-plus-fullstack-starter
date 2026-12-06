import type { UserSummary } from '@repo/contracts/auth';
import type { PgDb } from '@repo/db/client';
import type { FastifyPluginAsync } from 'fastify';
import { createAuthRepo } from './repo';
import { authRoutes, DEMO_SESSION_COOKIE } from './routes';
import { createAuthService } from './service';

export { DEMO_USERS, seedDemoUsers } from './db/schema';
export { DEMO_SESSION_COOKIE };

export interface AuthFacade {
  getUserById(id: string): Promise<UserSummary | null>;
  getUsersByIds(ids: readonly string[]): Promise<Map<string, UserSummary>>;
}

/**
 * 面向其他后端 Feature 与认证中间件暴露的进程内 Facade。
 * 其他模块必须通过此接口访问用户数据，禁止直接导入 auth/db/schema.ts。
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
  demoAuthEnabled?: boolean;
  secureCookies?: boolean;
}

export const authFeaturePlugin: FastifyPluginAsync<AuthFeatureOptions> = async (app, opts) => {
  const service = createAuthService(createAuthRepo(opts.db), {
    demoAuthEnabled: opts.demoAuthEnabled,
  });
  await app.register(authRoutes, {
    service,
    secureCookies: opts.secureCookies,
  });
};
