# 后端架构说明（apps/api）

后端基于 **Fastify v5 + `fastify-type-provider-zod` + Drizzle ORM + PostgreSQL**，按 Feature 垂直切片组织业务。

## 1. 模块内部请求链路

```text
HTTP Request
  → plugins/auth.ts (fp: 解析 Cookie/Header 挂载 request.actor)
  → features/<name>/routes.ts (Zod 校验入参、鉴权 preHandler、响应序列化剥离未声明字段)
  → features/<name>/service.ts (纯业务编排、调用跨模块 Facade，不依赖 Fastify)
  → features/<name>/repo.ts (仅操作本 Feature PG Schema，必要时同事务写 Outbox)
  → plugins/error-handler.ts (fp: 异常统一映射为 ApiErrorSchema + requestId)
```

## 2. Fastify 插件封装边界

- **基础设施插件（`src/plugins/*`）**：使用 `fastify-plugin`（`fp`）包裹，使 `request.actor`、`app.requireAuth`、全局 `setErrorHandler` 向上传播至全部业务模块。
- **业务路由插件（`src/features/*/routes.ts`）**：严禁使用 `fp`，确保各模块的路由前缀与局部钩子天然隔离。

## 3. PostgreSQL 数据隔离与跨 Feature 协作

- **命名空间隔离**：每个业务 Feature 独占一个 PostgreSQL Schema（如 `auth.users`、`tasks.items`），表定义归属在 `src/features/<name>/db/schema.ts`；跨 Feature 只存外部 UUID，不建跨 Schema 外键，不写跨 Schema `JOIN`。
- **同步只读协作**：通过目标 Feature 的 `public.ts` 暴露进程内 Facade（如 `authFacade.getUsersByIds`），统一采用批量查询避免 N+1。
- **异步副作用解耦**：业务写入与领域事件落库放在同一个 `db.transaction` 内，写入 `packages/db/src/outbox.ts` 管理的 `shared.outbox_events`，避免发通知等下游异常回滚主业务。

## 4. 本地运行与测试策略

- **零 Docker 开发与测试**：未配置 `DATABASE_URL` 时自动回退到 PGlite（PostgreSQL WASM），测试通过 `buildApp({ dbHandle })` + `app.inject()` 零端口跑完完整 HTTP 管道与 SQL 约束，并校验 `app.swagger()` 可合法生成 OpenAPI。
- **生产构建**：通过 `vp -C apps/api pack` 将内部 `@repo/*` 源码包打入 ESM 产物，同时将 `fastify`、`pino`、`pg`、`@electric-sql/pglite` 保持外部化（避免 Pino Worker 路径打包失效）。
