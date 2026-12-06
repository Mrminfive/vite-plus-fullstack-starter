# apps/api/AGENTS.md（后端架构与目录规范）

## 目录结构与文件归属（禁止新建 `controllers/`、`models/`、`utils/` 等横向目录）

| 路径                                      | 唯一职责                                                                      | 严禁放置 / 严禁依赖                           |
| :---------------------------------------- | :---------------------------------------------------------------------------- | :-------------------------------------------- |
| `src/main.ts`                             | 解析 `@repo/env/server`、初始化 DB/Bootstrap、监听 `0.0.0.0` 与优雅停机       | 禁止写路由或业务逻辑                          |
| `src/app.ts`                              | `buildApp(deps)` 应用工厂：注册 `plugins/*` 并按前缀挂载各 Feature 插件       | 禁止直接 `listen()`，保证可被测试注入         |
| `src/plugins/*.ts`                        | 全局基础设施插件（认证、错误处理等），**必须**用 `fastify-plugin`（`fp`）包裹 | 禁止包含具体业务用例                          |
| `src/shared/*.ts`                         | 跨模块纯基础错误类等极薄底座（如 `errors.ts`）                                | 禁止反向导入 `features/*`                     |
| `src/features/<name>/db/schema.ts`        | 本 Feature 独占的 PostgreSQL Schema（`pgSchema('<name>')`）与表定义           | 禁止建跨 Schema 外键；禁止被其他 Feature 导入 |
| `src/features/<name>/repo.ts`             | 本 Feature 数据持久化查询与事务封装（可同事务写入 `@repo/db/outbox`）         | 禁止查询其他 Feature 的表                     |
| `src/features/<name>/service.ts`          | 纯业务用例编排、幂等/权限校验、跨模块 Facade 聚合                             | 禁止导入 `fastify`（保持 HTTP 无关）          |
| `src/features/<name>/routes.ts`           | Fastify 路由声明、Schema 绑定与鉴权 `preHandler`（**严禁**使用 `fp`）         | 禁止直接导入 `@repo/db`、`./repo` 或 `./db/*` |
| `src/features/<name>/public.ts`           | 本 Feature 唯一对外出口：导出 Feature 插件、Bootstrap SQL 与进程内 `Facade`   | 禁止对外泄露内部 `db/schema.ts` 与 `repo.ts`  |
| `src/features/<name>/__tests__/*.test.ts` | 使用 PGlite + `buildApp` + `app.inject()` 跑全链路契约与 OpenAPI 测试         | 禁止只 Mock SQL 跳过真实约束验证              |

## 新增后端 Feature 标准步骤

1. 在 `packages/contracts/src/<name>.ts` 定义 Zod 契约并在 `packages/contracts/package.json` 的 `exports` 暴露 `./<name>`。
2. 新建 `src/features/<name>/`，按上表依次落地 `db/schema.ts` → `repo.ts` → `service.ts` → `routes.ts` → `public.ts` → `__tests__/routes.test.ts`（参照 `src/features/tasks/`）。
3. 在 `src/app.ts` 注册 `<name>FeaturePlugin`，在 `src/main.ts` 接入 Bootstrap SQL（生产迁移通过根 `pnpm db:generate` / `pnpm db:migrate` 管理）。

## 后端协作与运行硬边界

- **跨 Feature 读取数据时**，通过目标模块 `features/<other>/public.ts` 暴露的进程内 Facade 批量查询（参照 `authFacade.getUsersByIds` 防 N+1）；禁止跨 Feature 导入 `db/schema.ts` 或编写跨 Schema SQL `JOIN`。
- **跨 Feature 触发异步副作用时**，在 `repo.ts` 的同一 `db.transaction` 内调用 `appendOutboxEvent(tx, ...)` 写入 `shared.outbox_events`，保证业务写与事件落库原子一致。
- **实现可重试写接口时**，优先通过唯一 `idempotency_key` + `onConflictDoNothing` 实现原子幂等，重复提交不得重复产生 Outbox 事件。
- **开发与打包时**，本地开发使用 `vp -C apps/api run dev`（底层 `vpx --watch`），生产打包使用 `vp -C apps/api pack`（`apps/api/vite.config.ts` 中保持 `fastify`、`pino`、`pg`、`@electric-sql/pglite` 外部化）。

**完成条件：**后端改动完成后须通过 `vp check`、`vp -C apps/api test run` 与 `vp -C apps/api pack`。
