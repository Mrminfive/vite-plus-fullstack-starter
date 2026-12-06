import {
  AuthSessionResponseSchema,
  SwitchUserBodySchema,
  UserSummarySchema,
} from '@repo/contracts/auth';
import { ApiErrorSchema } from '@repo/contracts/errors';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { AuthService } from './service';

export const DEMO_SESSION_COOKIE = 'demo_uid';

export interface AuthRoutesOptions {
  service: AuthService;
  secureCookies?: boolean;
}

export const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (app, opts) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const { service } = opts;
  const cookieAttrs = `Path=/; HttpOnly; SameSite=Lax${opts.secureCookies ? '; Secure' : ''}`;

  typedApp.get(
    '/session',
    {
      schema: {
        response: {
          200: AuthSessionResponseSchema,
        },
      },
    },
    async (req) => service.getSession(req.actor),
  );

  typedApp.post(
    '/switch-user',
    {
      schema: {
        body: SwitchUserBodySchema,
        response: {
          200: UserSummarySchema,
          403: ApiErrorSchema,
          404: ApiErrorSchema,
        },
      },
    },
    async (req, reply) => {
      const user = await service.switchUser(req.body.userId);
      reply.header(
        'set-cookie',
        `${DEMO_SESSION_COOKIE}=${encodeURIComponent(user.id)}; ${cookieAttrs}`,
      );
      return user;
    },
  );

  typedApp.post(
    '/logout',
    {
      schema: {
        response: {
          204: z.null(),
        },
      },
    },
    async (_req, reply) => {
      reply.header('set-cookie', `${DEMO_SESSION_COOKIE}=; ${cookieAttrs}; Max-Age=0`);
      return reply.code(204).send(null);
    },
  );
};
