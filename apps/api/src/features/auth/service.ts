import type { AuthSessionResponse, UserSummary } from '@repo/contracts/auth';
import { AppError } from '../../shared/errors';
import type { AuthRepo } from './repo';

export interface AuthService {
  getSession(actor: UserSummary | null): Promise<AuthSessionResponse>;
  switchUser(userId: string): Promise<UserSummary>;
  getUserById(id: string): Promise<UserSummary | null>;
  getUsersByIds(ids: readonly string[]): Promise<Map<string, UserSummary>>;
}

export interface AuthServiceOptions {
  demoAuthEnabled?: boolean;
}

export function createAuthService(repo: AuthRepo, opts: AuthServiceOptions = {}): AuthService {
  const demoAuthEnabled = opts.demoAuthEnabled ?? true;

  return {
    async getSession(actor) {
      const availableDemoUsers = demoAuthEnabled ? await repo.listAll() : [];
      return {
        user: actor,
        availableDemoUsers,
      };
    },

    async switchUser(userId) {
      if (!demoAuthEnabled) {
        throw new AppError({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: 'Demo authentication is disabled in this environment',
        });
      }
      const user = await repo.findById(userId);
      if (!user) {
        throw new AppError({
          statusCode: 404,
          code: 'NOT_FOUND',
          message: `User ${userId} not found`,
        });
      }
      return user;
    },

    getUserById: (id) => repo.findById(id),
    getUsersByIds: (ids) => repo.findByIds(ids),
  };
}
