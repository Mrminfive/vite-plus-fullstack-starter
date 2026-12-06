import { z } from 'zod';

export const TaskStatusSchema = z.enum(['todo', 'in_progress', 'done']);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const TaskSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(120),
  status: TaskStatusSchema,
  createdByUserId: z.string().uuid(),
  createdByName: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Task = z.infer<typeof TaskSchema>;

export const TaskListSearchSchema = z.object({
  status: TaskStatusSchema.optional().catch(undefined),
  q: z.string().trim().max(80).optional().catch(undefined),
});
export type TaskListSearch = z.infer<typeof TaskListSearchSchema>;

export const TaskIdParamsSchema = z.object({
  id: z.string().uuid(),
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
});
export type TaskListResponse = z.infer<typeof TaskListResponseSchema>;
