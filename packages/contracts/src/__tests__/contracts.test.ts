import { describe, expect, it } from 'vite-plus/test';
import { ApiErrorSchema } from '../errors';
import { CreateTaskBodySchema, TaskListQuerySchema, TaskListSearchSchema } from '../tasks';

describe('shared contracts parsing and fallback guarantees', () => {
  it('degrades invalid URL search parameters safely to undefined', () => {
    expect(
      TaskListSearchSchema.parse({
        status: 'invalid_status',
        q: 'x'.repeat(81),
        limit: '999',
        offset: '-3',
      }),
    ).toEqual({
      status: undefined,
      q: undefined,
      limit: undefined,
      offset: undefined,
    });

    expect(
      TaskListSearchSchema.parse({
        status: 'in_progress',
        q: '  release  ',
        limit: '25',
        offset: '10',
      }),
    ).toEqual({
      status: 'in_progress',
      q: 'release',
      limit: 25,
      offset: 10,
    });
  });

  it('strictly rejects invalid API query parameters instead of silently falling back', () => {
    expect(TaskListQuerySchema.safeParse({ status: 'invalid_status' }).success).toBe(false);
    expect(TaskListQuerySchema.safeParse({ limit: '999' }).success).toBe(false);
    expect(TaskListQuerySchema.safeParse({ offset: '-1' }).success).toBe(false);
    expect(
      TaskListQuerySchema.parse({
        status: 'todo',
        q: '  strict  ',
        limit: '10',
        offset: '0',
      }),
    ).toEqual({
      status: 'todo',
      q: 'strict',
      limit: 10,
      offset: 0,
    });
  });

  it('trims task creation title, applies default status, and rejects whitespace-only titles', () => {
    expect(CreateTaskBodySchema.parse({ title: '  Ship tests  ' })).toEqual({
      title: 'Ship tests',
      status: 'todo',
    });
    expect(CreateTaskBodySchema.safeParse({ title: '   ' }).success).toBe(false);
  });

  it('accepts canonical error envelope codes including CONFLICT and SERVICE_UNAVAILABLE', () => {
    expect(
      ApiErrorSchema.safeParse({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database unreachable',
        requestId: 'req-123',
      }).success,
    ).toBe(true);
    expect(
      ApiErrorSchema.safeParse({
        code: 'UNKNOWN_CODE',
        message: 'Bad code',
        requestId: 'req-123',
      }).success,
    ).toBe(false);
  });
});
