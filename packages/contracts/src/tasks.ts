import { z } from 'zod';

export const TaskStatusSchema = z.enum(['todo', 'in_progress', 'done']);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const TaskSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1).max(120),
  status: TaskStatusSchema,
  createdByUserId: z.uuid(),
  createdByName: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Task = z.infer<typeof TaskSchema>;

export const DEFAULT_TASKS_PAGE_LIMIT = 20;
export const MAX_TASKS_PAGE_LIMIT = 100;

export const TaskListSearchSchema = z.object({
  status: TaskStatusSchema.optional().catch(undefined),
  q: z.string().trim().max(80).optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(MAX_TASKS_PAGE_LIMIT).optional().catch(undefined),
  offset: z.coerce.number().int().min(0).optional().catch(undefined),
});
export type TaskListSearch = z.infer<typeof TaskListSearchSchema>;

export const TaskIdParamsSchema = z.object({
  id: z.uuid(),
});
export type TaskIdParams = z.infer<typeof TaskIdParamsSchema>;

export const CreateTaskBodySchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  status: TaskStatusSchema.default('todo'),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});
export type CreateTaskBody = z.infer<typeof CreateTaskBodySchema>;

export const UpdateTaskBodySchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  status: TaskStatusSchema.optional(),
});
export type UpdateTaskBody = z.infer<typeof UpdateTaskBodySchema>;

export const TaskListResponseSchema = z.object({
  items: z.array(TaskSchema),
  total: z.number().int().nonnegative(),
  limit: z.number().int().min(1).max(MAX_TASKS_PAGE_LIMIT),
  offset: z.number().int().nonnegative(),
  hasMore: z.boolean(),
});
export type TaskListResponse = z.infer<typeof TaskListResponseSchema>;
