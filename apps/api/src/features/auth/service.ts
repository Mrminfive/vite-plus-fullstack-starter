import type { AuthSessionResponse, UserSummary } from '@repo/contracts/auth';
import { AppError } from '../../shared/errors';
import type { AuthRepo } from './repo';

export interface AuthService {
  getSession(actor: UserSummary | null): Promise<AuthSessionResponse>;
  switchUser(userId: string): Promise<UserSummary>;
  getUserById(id: string): Promise<UserSummary | null>;
  getUsersByIds(ids: readonly string[]): Promise<Map<string, UserSummary>>;
}

export function createAuthService(repo: AuthRepo): AuthService {
  return {
    async getSession(actor) {
      const availableDemoUsers = await repo.listAll();
      return {
        user: actor,
        availableDemoUsers,
      };
    },

    async switchUser(userId) {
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
