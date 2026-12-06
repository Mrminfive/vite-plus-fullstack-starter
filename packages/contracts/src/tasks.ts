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

/**
 * 浏览器地址栏宽容查询契约：非法 URL 参数自动降级为 undefined，保证链接直达与刷新不崩页。
 */
export const TaskListSearchSchema = z.object({
  status: TaskStatusSchema.optional().catch(undefined),
  q: z.string().trim().max(80).optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(MAX_TASKS_PAGE_LIMIT).optional().catch(undefined),
  offset: z.coerce.number().int().min(0).optional().catch(undefined),
});
export type TaskListSearch = z.infer<typeof TaskListSearchSchema>;

/**
 * 后端 HTTP API 严格查询契约：非法筛选或分页参数直接触发 400 VALIDATION_ERROR，避免静默吞错。
 */
export const TaskListQuerySchema = z.object({
  status: TaskStatusSchema.optional(),
  q: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_TASKS_PAGE_LIMIT).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});
export type TaskListQuery = z.infer<typeof TaskListQuerySchema>;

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
