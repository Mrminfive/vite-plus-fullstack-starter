import { z } from 'zod';

export const LivenessResponseSchema = z.object({
  status: z.literal('ok'),
  timestamp: z.string(),
});

export type LivenessResponse = z.infer<typeof LivenessResponseSchema>;

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  database: z.enum(['postgres', 'pglite']),
  timestamp: z.string(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
