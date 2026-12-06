import { z } from 'zod';

const ServerEnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().url().optional(),
  PGLITE_DATA_DIR: z.string().optional(),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

export function parseServerEnv(raw: Record<string, string | undefined> = process.env): ServerEnv {
  return ServerEnvSchema.parse({
    PORT: raw.PORT || undefined,
    HOST: raw.HOST || undefined,
    DATABASE_URL: raw.DATABASE_URL || undefined,
    PGLITE_DATA_DIR: raw.PGLITE_DATA_DIR || undefined,
  });
}
