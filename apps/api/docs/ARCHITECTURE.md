# 后端架构设计（ARCHITECTURE）

`apps/api` 是基于 **Fastify v5 + `fastify-type-provider-zod` + Drizzle ORM + PostgreSQL** 的模块化单体服务。下面按职责区域说明各模块的归属、协作方式与设计取舍。

## 进程启动与装配

**`src/main.ts`、`src/app.ts`。** 启动监听与实例构造物理分离：`main.ts` 只负责校验 `@repo/env/server`、创建数据库句柄（配置 `DATABASE_URL` 时连接外部 PostgreSQL，否则回退嵌入式 PGlite）、执行幂等 Bootstrap DDL、监听 `0.0.0.0`（适配容器环境）并在 `SIGINT`/`SIGTERM` 时依次关闭 Fastify 与数据库连接池。`app.ts` 导出 `buildApp(deps)` 工厂，不调用 `listen()`，供生产进程与测试套件共用同一条装配链路。

## 插件封装边界

**`src/plugins/auth.ts`、`src/plugins/error-handler.ts`。** 基础设施插件必须用 `fastify-plugin`（`fp`）包裹，使 `request.actor`、`app.requireAuth` 与全局 `setErrorHandler` 向上透传至全部业务路由。全局错误处理器将 Zod 校验错误（400）、业务 `AppError` 与未捕获异常（500）统一映射为 `@repo/contracts/errors` 定义的 `ApiErrorSchema`（附 `requestId`），绝不泄露原始堆栈。

**`src/features/*/routes.ts`。** 业务路由插件**严禁**使用 `fp`，保持 Fastify 原生封装沙箱，防止单个 Feature 的局部钩子污染其他模块。路由层同时挂载 `validatorCompiler` 与 `serializerCompiler`，入参一次校验、响应自动剥离契约未声明的内部列，并通过 `@fastify/swagger` + `jsonSchemaTransform` 自动生成 OpenAPI。

## 垂直切片与 PostgreSQL 隔离

**`src/features/<name>/db/schema.ts`、`repo.ts`、`service.ts`、`public.ts`。** 每个业务 Feature 独占一个 PostgreSQL Schema（如 `auth.users`、`tasks.items`），表定义留在 Feature 内部而非堆在全局 `packages/db`。选择 Drizzle ORM 是因为表定义本身是标准 TS 模块，可直接由 `vp lint` 在编译期锁死跨 Feature 导入，避免单全局 Client 掩盖跨模块查表。

- **禁止跨 Schema 外键与 `JOIN`**：跨模块关联只保存对方 UUID（如 `tasks.items.created_by_user_id`）。
- **同步只读走进程内 Facade**：目标模块通过 `public.ts` 暴露批量查询方法（如 `authFacade.getUsersByIds`），禁止循环单查造成 N+1。
- **异步副作用走事务型 Outbox**：`repo.ts` 在同一 `db.transaction` 内写入业务表并调用 `appendOutboxEvent(tx, ...)` 写入 `shared.outbox_events`，避免下游通知/积分故障回滚主业务。
- **业务逻辑与 HTTP 解耦**：`service.ts` 禁止导入 `fastify`，`routes.ts` 禁止直连 `@repo/db`、`./repo` 或 `./db/*`。

## 测试接缝与生产打包

- **高保真零端口测试**：所有路由集成测试使用 `buildApp({ dbHandle })` + PGlite（真实 PostgreSQL WASM 引擎）+ `app.inject()`，毫秒级跑通完整鉴权、Zod 校验、唯一索引约束、事务 Outbox 与 `app.swagger()` 校验。
- **生产打包（`apps/api/vite.config.ts`）**：`vp -C apps/api pack` 将内部 `@repo/*` 源码包内联打入 `dist/main.mjs`，同时显式外部化 `fastify`、`pino`、`/^pino-/`、`pg` 与 `@electric-sql/pglite`，防止 Pino 的 Worker Thread 传输模块打包后运行时找不到路径。
