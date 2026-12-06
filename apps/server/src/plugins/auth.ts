import type { UserSummary } from '@repo/contracts/auth';
import type { FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { z } from 'zod';
import { DEMO_SESSION_COOKIE, type AuthFacade } from '@/features/auth/public';
import { setRequestActor } from '@/shared/context';
import { DomainError } from '@/shared/errors';

declare module 'fastify' {
  interface FastifyRequest {
    actor: UserSummary | null;
  }
  interface FastifyInstance {
    requireAuth: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

const UuidSchema = z.uuid();

function readCookie(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rawVal] = part.trim().split('=');
    if (rawKey === name) {
      try {
        return decodeURIComponent(rawVal.join('='));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export interface AuthPluginOptions {
  authFacade: AuthFacade;
  demoAuthEnabled?: boolean;
}

/**
 * 全局认证基础设施插件（必须使用 fastify-plugin 包裹，确保 request.actor 与 app.requireAuth 向上透传给业务路由）。
 */
export const authPlugin = fp<AuthPluginOptions>(async (app, opts) => {
  const demoAuthEnabled = opts.demoAuthEnabled ?? true;
  app.decorateRequest('actor', null);

  app.addHook('onRequest', async (req) => {
    if (!demoAuthEnabled) {
      req.actor = null;
      setRequestActor(null);
      return;
    }

    const headerId =
      typeof req.headers['x-demo-user-id'] === 'string' ? req.headers['x-demo-user-id'] : undefined;
    const cookieId = readCookie(req.headers.cookie, DEMO_SESSION_COOKIE);
    const candidate = headerId ?? cookieId;
    if (!candidate) {
      req.actor = null;
      setRequestActor(null);
      return;
    }

    const parsed = UuidSchema.safeParse(candidate);
    if (!parsed.success) {
      req.actor = null;
      setRequestActor(null);
      return;
    }

    const actor = await opts.authFacade.getUserById(parsed.data);
    req.actor = actor;
    setRequestActor(actor);
  });

  app.decorate('requireAuth', async (req: FastifyRequest) => {
    if (!req.actor) {
      throw new DomainError({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }
  });
});
