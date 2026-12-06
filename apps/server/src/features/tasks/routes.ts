import { ApiErrorSchema } from '@repo/contracts/errors';
import {
  CreateTaskBodySchema,
  TaskIdParamsSchema,
  TaskListQuerySchema,
  TaskListResponseSchema,
  TaskSchema,
  UpdateTaskBodySchema,
} from '@repo/contracts/tasks';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { DomainError } from '@/shared/errors';
import type { TasksService } from './service';

const IdempotencyHeaderSchema = z.object({
  'idempotency-key': z.string().trim().min(1).max(128).optional(),
});

export interface TasksRoutesOptions {
  service: TasksService;
}

export const tasksRoutes: FastifyPluginAsync<TasksRoutesOptions> = async (app, opts) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const { service } = opts;

  typedApp.get(
    '/',
    {
      schema: {
        querystring: TaskListQuerySchema,
        response: {
          200: TaskListResponseSchema,
          400: ApiErrorSchema,
        },
      },
    },
    async (req) => service.list(req.query),
  );

  typedApp.post(
    '/',
    {
      preHandler: [app.requireAuth],
      schema: {
        headers: IdempotencyHeaderSchema,
        body: CreateTaskBodySchema,
        response: {
          200: TaskSchema,
          201: TaskSchema,
          400: ApiErrorSchema,
          401: ApiErrorSchema,
          409: ApiErrorSchema,
        },
      },
    },
    async (req, reply) => {
      if (!req.actor) {
        throw new DomainError({
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        });
      }
      // 优先读取标准 Idempotency-Key 请求头，兼容请求体中的 idempotencyKey
      const idempotencyKey = req.headers['idempotency-key'] ?? req.body.idempotencyKey;
      const { task, created } = await service.create(
        {
          ...req.body,
          ...(idempotencyKey !== undefined ? { idempotencyKey } : {}),
        },
        req.actor,
      );
      return reply.code(created ? 201 : 200).send(task);
    },
  );

  typedApp.patch(
    '/:id',
    {
      preHandler: [app.requireAuth],
      schema: {
        params: TaskIdParamsSchema,
        body: UpdateTaskBodySchema,
        response: {
          200: TaskSchema,
          400: ApiErrorSchema,
          401: ApiErrorSchema,
          403: ApiErrorSchema,
          404: ApiErrorSchema,
        },
      },
    },
    async (req) => {
      if (!req.actor) {
        throw new DomainError({
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        });
      }
      return service.update(req.params.id, req.body, req.actor);
    },
  );

  typedApp.delete(
    '/:id',
    {
      preHandler: [app.requireAuth],
      schema: {
        params: TaskIdParamsSchema,
        response: {
          204: z.null(),
          401: ApiErrorSchema,
          403: ApiErrorSchema,
          404: ApiErrorSchema,
        },
      },
    },
    async (req, reply) => {
      if (!req.actor) {
        throw new DomainError({
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        });
      }
      await service.remove(req.params.id, req.actor);
      return reply.code(204).send(null);
    },
  );
};
