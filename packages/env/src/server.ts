import { z } from 'zod';

const ServerEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    HOST: z.string().default('0.0.0.0'),
    DATABASE_URL: z.url().optional(),
    PGLITE_DATA_DIR: z.string().optional(),
    DB_MIGRATIONS_DIR: z.string().optional(),
    ENABLE_DEMO_AUTH: z.enum(['true', 'false']).optional(),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(10_000).default(120),
    OUTBOX_POLL_INTERVAL_MS: z.coerce.number().int().min(0).max(60_000).default(5_000),
  })
  .transform((env) => ({
    ...env,
    // 生产环境默认关闭 Demo 认证，防止明文身份头/未签名 Cookie 被误带上线
    ENABLE_DEMO_AUTH:
      env.ENABLE_DEMO_AUTH !== undefined
        ? env.ENABLE_DEMO_AUTH === 'true'
        : env.NODE_ENV !== 'production',
  }));

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

export function parseServerEnv(raw: Record<string, string | undefined> = process.env): ServerEnv {
  return ServerEnvSchema.parse({
    NODE_ENV: raw.NODE_ENV || undefined,
    PORT: raw.PORT || undefined,
    HOST: raw.HOST || undefined,
    DATABASE_URL: raw.DATABASE_URL || undefined,
    PGLITE_DATA_DIR: raw.PGLITE_DATA_DIR || undefined,
    DB_MIGRATIONS_DIR: raw.DB_MIGRATIONS_DIR || undefined,
    ENABLE_DEMO_AUTH: raw.ENABLE_DEMO_AUTH || undefined,
    RATE_LIMIT_MAX: raw.RATE_LIMIT_MAX || undefined,
    OUTBOX_POLL_INTERVAL_MS: raw.OUTBOX_POLL_INTERVAL_MS || undefined,
  });
}
