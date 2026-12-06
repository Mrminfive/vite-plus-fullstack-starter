import { ApiErrorSchema } from '@repo/contracts/errors';
import {
  CreateTaskBodySchema,
  TaskIdParamsSchema,
  TaskListResponseSchema,
  TaskListSearchSchema,
  TaskSchema,
  UpdateTaskBodySchema,
} from '@repo/contracts/tasks';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { TasksService } from './service';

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
        querystring: TaskListSearchSchema,
        response: {
          200: TaskListResponseSchema,
        },
      },
    },
    async (req) => service.list(req.query),
  );

  typedApp.post(
    '/',
    {
      schema: {
        body: CreateTaskBodySchema,
        response: {
          200: TaskSchema,
          201: TaskSchema,
          400: ApiErrorSchema,
        },
      },
    },
    async (req, reply) => {
      const { task, created } = await service.create(req.body);
      return reply.code(created ? 201 : 200).send(task);
    },
  );

  typedApp.patch(
    '/:id',
    {
      schema: {
        params: TaskIdParamsSchema,
        body: UpdateTaskBodySchema,
        response: {
          200: TaskSchema,
          400: ApiErrorSchema,
          404: ApiErrorSchema,
        },
      },
    },
    async (req) => service.update(req.params.id, req.body),
  );

  typedApp.delete(
    '/:id',
    {
      schema: {
        params: TaskIdParamsSchema,
        response: {
          204: z.null(),
          404: ApiErrorSchema,
        },
      },
    },
    async (req, reply) => {
      await service.remove(req.params.id);
      return reply.code(204).send(null);
    },
  );
};
