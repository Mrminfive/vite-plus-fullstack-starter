import type { ApiError, ApiErrorCode } from '@repo/contracts/errors';
import fp from 'fastify-plugin';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { DomainError } from '@/shared/errors';

/**
 * 领域错误码到 HTTP 状态码的唯一权威映射表：
 * 业务层只抛传输无关的 DomainError，协议状态映射集中收口于此。
 */
const ERROR_CODE_STATUS: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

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

    if (error instanceof DomainError) {
      const statusCode = ERROR_CODE_STATUS[error.code];
      const payload: ApiError = {
        code: error.code,
        message: error.message,
        requestId: request.id,
        details: error.details,
      };
      return reply.code(statusCode).send(payload);
    }

    if (
      typeof error === 'object' &&
      error !== null &&
      'statusCode' in error &&
      typeof error.statusCode === 'number' &&
      error.statusCode >= 400 &&
      error.statusCode < 500
    ) {
      const statusCode = error.statusCode;
      const code: ApiErrorCode =
        statusCode === 429
          ? 'TOO_MANY_REQUESTS'
          : statusCode === 401
            ? 'UNAUTHORIZED'
            : statusCode === 403
              ? 'FORBIDDEN'
              : statusCode === 404
                ? 'NOT_FOUND'
                : 'VALIDATION_ERROR';
      const payload: ApiError = {
        code,
        message: error instanceof Error ? error.message : 'Invalid request',
        requestId: request.id,
      };
      return reply.code(statusCode).send(payload);
    }

    request.log.error({ err: error }, 'Unhandled API error');
    const payload: ApiError = {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      requestId: request.id,
    };
    return reply.code(500).send(payload);
  });

  app.setNotFoundHandler((request, reply) => {
    const payload: ApiError = {
      code: 'NOT_FOUND',
      message: `Route ${request.method}:${request.url} not found`,
      requestId: request.id,
    };
    return reply.code(404).send(payload);
  });
});
