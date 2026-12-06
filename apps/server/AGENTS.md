# apps/server/AGENTS.md

后端基于 Fastify v5 + Zod v4 + PostgreSQL（无 `DATABASE_URL` 时回退 PGlite），按业务域垂直切片组织在 `src/features/<name>/`（禁止新建横向 `controllers/`、`models/`、`utils/`）。详细设计见 `apps/server/docs/ARCHITECTURE.md`。

## 反直觉命令与打包陷阱

- 开发：`vp -C apps/server run dev`；测试：`vp -C apps/server test run`；构建打包：`vp -C apps/server pack`（或根 `vp run -r build`）。
- **禁止运行 `vp -C apps/server build`**：Vite+ 内置 `vp build` 按前端 HTML 应用打包会直接报错。
- 在仓库根通过 `vpx` 执行服务端脚本或入口时，必须传 `--tsconfig apps/server/tsconfig.json` 以解析 `@/*` 路径别名。

## 后端硬边界（Lint 之外的架构不变量）

- **插件封装**：全局基础设施插件（`src/plugins/*`）必须使用 `fastify-plugin (fp)` 向上透传；业务 Feature 路由插件（`features/*/routes.ts`、`public.ts`）严禁使用 `fp`，保持局部封装隔离。
- **按复杂度分层，不造空壳**：简单只读切片参照 `features/health/`（仅 `routes.ts` + `public.ts`）；含持久化与业务规则的切片参照 `features/tasks/`，按职责拆分为 `db/schema.ts`、`domain.ts`/`policy.ts`（纯函数）、`repo.ts`（纯 SQL 接收 `DbExecutor`、不自行开事务）、`service.ts`（读无事务、写用 `uow.run`）、`routes.ts`、`public.ts`。
- **数据库与跨模块协作**：表定义归属各自 `features/<name>/db/schema.ts`（独占 `pgSchema('<name>')`），严禁跨 Schema 外键/JOIN 或手写建表 SQL；跨 Feature 读取走对方 `@/features/<other>/public` 暴露的批量查询 Facade（防 N+1）。
- **领域事件扩展点**：不要在 `@/shared/events/registry` 硬编码具体业务事件；事件生产域在自身 `events.ts` 中通过 `declare module '@/shared/events/registry'` 扩展 `DomainEventMap`，并在 `uow.run` 同一事务内调用 `recordDomainEvent(tx, ...)` 写入 Outbox。
- **错误与测试夹具**：业务层统一抛不含状态码的 `DomainError`（由 `plugins/error-handler.ts` 集中映射 HTTP 状态码与 404 信封）；所有切片与应用集成测试统一复用 `@/test/create-test-app` 的 `createTestApp()`，不重复手写 PGlite/migrate/buildApp 样板。

**完成条件：**后端改动完成后通过 `vp check`、`pnpm openapi:check`、`vp -C apps/server test run` 与 `vp -C apps/server pack`。
