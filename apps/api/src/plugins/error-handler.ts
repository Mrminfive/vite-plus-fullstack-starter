import type { ApiError } from '@repo/contracts/errors';
import fp from 'fastify-plugin';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { AppError } from '../shared/errors';

export const errorHandlerPlugin = fp(async (app) => {
  app.setErrorHandler((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      const payload: ApiError = {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        requestId: request.id,
        details: {
          issues: error.validation.map((issue) => ({
            path: issue.instancePath,
            message: issue.message,
          })),
        },
      };
      return reply.code(400).send(payload);
    }

    if (error instanceof AppError) {
      const payload: ApiError = {
        code: error.code,
        message: error.message,
        requestId: request.id,
        details: error.details,
      };
      return reply.code(error.statusCode).send(payload);
    }

    request.log.error({ err: error }, 'Unhandled API error');
    const payload: ApiError = {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      requestId: request.id,
    };
    return reply.code(500).send(payload);
  });
});
