import type { UserSummary } from '@repo/contracts/auth';
import type { FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { z } from 'zod';
import { DEMO_SESSION_COOKIE, type AuthFacade } from '../features/auth/public';
import { AppError } from '../shared/errors';

declare module 'fastify' {
  interface FastifyRequest {
    actor: UserSummary | null;
  }
  interface FastifyInstance {
    requireAuth: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

const UuidSchema = z.string().uuid();

function readCookie(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rawVal] = part.trim().split('=');
    if (rawKey === name) {
      return decodeURIComponent(rawVal.join('='));
    }
  }
  return undefined;
}

export interface AuthPluginOptions {
  authFacade: AuthFacade;
}

/**
 * Infrastructure auth plugin (MUST use fp so request.actor & app.requireAuth propagate to feature routes).
 */
export const authPlugin = fp<AuthPluginOptions>(async (app, opts) => {
  app.decorateRequest('actor', null);

  app.addHook('onRequest', async (req) => {
    const headerId =
      typeof req.headers['x-demo-user-id'] === 'string' ? req.headers['x-demo-user-id'] : undefined;
    const cookieId = readCookie(req.headers.cookie, DEMO_SESSION_COOKIE);
    const candidate = headerId ?? cookieId;
    if (!candidate) {
      req.actor = null;
      return;
    }

    const parsed = UuidSchema.safeParse(candidate);
    if (!parsed.success) {
      req.actor = null;
      return;
    }

    req.actor = await opts.authFacade.getUserById(parsed.data);
  });

  app.decorate('requireAuth', async (req: FastifyRequest) => {
    if (!req.actor) {
      throw new AppError({
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }
  });
});
