import { createPgliteHandle, type DatabaseHandle } from '@repo/db/client';
import { buildApp, type BuildAppOptions } from '../app';
import { seedDemoUsers } from '../features/auth/public';

export interface TestAppContext {
  dbHandle: DatabaseHandle;
  app: Awaited<ReturnType<typeof buildApp>>;
  cleanup: () => Promise<void>;
}

/**
 * 后端共享集成测试夹具：启动内存 PGlite、执行权威 Drizzle 迁移并挂载完整 Fastify 应用。
 */
export async function createTestApp(
  opts: Partial<Omit<BuildAppOptions, 'dbHandle'>> & { seedUsers?: boolean } = {},
): Promise<TestAppContext> {
  const { seedUsers = true, ...appOpts } = opts;
  const dbHandle = await createPgliteHandle();
  await dbHandle.migrate();
  if (seedUsers) {
    await seedDemoUsers(dbHandle.db);
  }

  const app = await buildApp({
    dbHandle,
    logger: false,
    ...appOpts,
  });
  await app.ready();

  return {
    dbHandle,
    app,
    async cleanup() {
      await app.close();
      await dbHandle.close();
    },
  };
}
