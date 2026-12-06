# 后端架构设计文档（apps/api）

> 本文档聚焦 `apps/api` 内部的架构决策、隔离机制与运行保障；具体业务领域规则见 `apps/api/docs/product/`。

## 1. 设计目标与核心不变量

1. **HTTP 框架与业务逻辑解耦**：`service.ts` 禁止依赖 `fastify`，确保核心业务规则可脱离 HTTP 传输层独立演进与测试。
2. **数据库归属权唯一**：每张业务表只归属一个 Feature，禁止跨模块直读/直写对方表或建立跨 Schema 外键。
3. **边界一次校验 + 响应最小暴露**：所有外部输入在路由层一次完成 Zod 解析与鉴权；响应通过序列化器自动剥离未在契约中声明的字段，防止内部列意外泄露。

## 2. 关键架构决策与取舍

### 决策 1：PostgreSQL 多 Schema 垂直隔离 + Drizzle ORM

- **选择**：单一 PostgreSQL 数据库内按 Feature 划分独立 Schema（如 `auth.users`、`tasks.items`），表定义归属 `src/features/<name>/db/schema.ts`，选用 Drizzle ORM。
- **为什么不选全局单 Schema / Prisma 全局 Client**：全局 Schema 极易诱发跨模块随意 `JOIN` 与迁移锁死；Prisma 生成单一全局 Client 后，静态检查难以在导入期物理阻断跨模块查表。Drizzle 表是普通 TS 模块，可被 `vp lint` 直接在编译期锁死跨 Feature 导入。
- **代价**：跨模块关联展示不能直接写 SQL `JOIN`，需改由进程内批量 Facade 聚合。

### 决策 2：Fastify `fp()` 基础设施透传 vs. Feature 插件沙箱封装

- **选择**：`src/plugins/*`（认证、错误处理）使用 `fastify-plugin`（`fp`）打破封装以向上共享 `request.actor`、`app.requireAuth` 与统一错误处理器；`src/features/*/routes.ts` 严禁使用 `fp`。
- **依据**：防止某一个 Feature 注册的局部鉴权、限流或请求钩子意外泄漏到其他业务模块。

### 决策 3：跨 Feature 协作分层（批量 Facade vs. 事务型 Outbox）

- **同步只读依赖**：通过目标 Feature `public.ts` 暴露的进程内 Facade 调用（如 `authFacade.getUsersByIds` 批量查询），**禁止循环逐条查询（防 N+1）**。
- **异步跨模块副作用**：业务表写入与事件记录必须在同一 `db.transaction` 内完成（写入 `shared.outbox_events`），宁可下游消费延迟也不允许下游故障回滚核心事务。

### 决策 4：测试接缝选择（`buildApp(deps)` + `app.inject()` + PGlite）

- **选择**：将应用构造（`app.ts`）与端口监听（`main.ts`）解耦，集成测试使用 `app.inject()` 搭配嵌入式 PostgreSQL（PGlite WASM）。
- **取舍**：相比纯内存 Mock，PGlite 能真实捕获 PostgreSQL 唯一约束、事务回滚与 SQL 语法错误；相比起外部容器，测试零端口冲突且秒级完成。唯一剩余缺口是生产级外部 PG 连接池参数与高并发锁争用，需在预发/容器环境补充验证。

## 3. 故障模式与运行保障

- **统一错误信封**：`plugins/error-handler.ts` 将 Zod 校验错（400）、业务 `AppError` 与未知异常（500）收口为 `ApiErrorSchema`（附 `requestId` 便于链路排障），不对外暴露堆栈。
- **容器网络与优雅停机**：`main.ts` 显式监听 `0.0.0.0`（适配 Fastify v5 容器要求），捕获 `SIGINT`/`SIGTERM` 后按序关闭 Fastify 实例与数据库连接池。
- **Pino 运行时外部化**：`apps/api/vite.config.ts` 打包时内联 `@repo/*` 源码包、外部化 `fastify`/`pino`/`pg`/`@electric-sql/pglite`，避免 Pino 的 Worker Thread 传输模块打包后路径失效。
