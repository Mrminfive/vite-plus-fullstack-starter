import { z } from 'zod';

const ClientEnvSchema = z.object({
  VITE_API_BASE_URL: z.string().default(''),
});

export type ClientEnv = z.infer<typeof ClientEnvSchema>;

export function parseClientEnv(raw: Record<string, unknown>): ClientEnv {
  return ClientEnvSchema.parse({
    VITE_API_BASE_URL: typeof raw.VITE_API_BASE_URL === 'string' ? raw.VITE_API_BASE_URL : '',
  });
}
