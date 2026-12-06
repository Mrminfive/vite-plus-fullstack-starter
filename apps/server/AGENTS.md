# apps/server/AGENTS.md

## 目录结构与职责边界

禁止新建 `controllers/`、`models/`、`utils/` 等横向目录；业务代码按 Feature 垂直归属：

```text
apps/server/
├── docs/                                # 后端设计文档（ARCHITECTURE.md、features/*.md）
├── scripts/
│   └── export-openapi.ts                # 零端口导出 OpenAPI 3 JSON 至 packages/contracts/generated/
├── vite.config.ts                       # vp pack 与 vp test (node) 配置；自动外部化非 @repo/* 依赖与 pino
├── src/
│   ├── main.ts                          # 进程入口：env、DB 迁移/种子、Outbox Relay 启停、监听 0.0.0.0 与防重入优雅停机
│   ├── app.ts                           # buildApp(deps) 装配工厂：bodyLimit/超时/日志脱敏/请求 ID 与全部插件挂载（不调用 listen）
│   ├── plugins/                         # 全局基础设施插件（request-context、security、error-handler、auth）；必须用 fastify-plugin (fp) 包裹
│   ├── shared/                          # 跨模块底座（context.ts ALS 请求上下文、errors.ts 协议无关 DomainError、events/ 强类型事件与 Outbox Relay）；禁导 features/*
│   ├── test/
│   │   └── create-test-app.ts           # 共享测试夹具（PGlite + migrate + buildApp）
│   └── features/
│       └── <feature>/                   # 独立垂直业务切片（参照 auth/、health/、tasks/）
│           ├── db/
│           │   └── schema.ts            # 独占 PostgreSQL Schema（pgSchema('<feature>')）；禁跨 Schema 外键，表变更走 drizzle-kit generate
│           ├── domain.ts                # 纯领域规则与事件构造（复杂后可拆 domain/**）；零 DB/HTTP 依赖
│           ├── policy.ts                # 纯领域授权策略（复杂后可拆 policies/**）；零 DB/HTTP 依赖
│           ├── repo.ts                  # 纯数据持久化与行锁（复杂后可拆 repos/**）；接收 DbExecutor，禁导 fastify 与 shared/errors
│           ├── service.ts               # 应用用例编排（CQRS-Lite 读写分离，写路径由 UnitOfWork 统一开事务）；禁导 fastify 与 ./db/*
│           ├── routes.ts                # Fastify 路由与 Schema 绑定（复杂后可拆 routes/**）；严禁用 fp，禁直连 @repo/db / repo / db/*
│           ├── public.ts                # 唯一对外出口：Feature 插件、幂等种子（按需）与进程内 Facade
│           └── __tests__/
│               └── *.test.ts            # 纯领域/策略单测与单切片 PGlite 集成测试
└── tests/
    └── integration/                     # 跨 Feature 应用级集成测试（真实 Cookie 会话流与跨模块协作）
```

## 后端硬边界

- **变更数据库表结构或索引时**，统一修改对应 Feature 的 `db/schema.ts` 或 `packages/db/src/outbox.ts` 后执行 `pnpm db:generate` 生成 Drizzle 迁移，禁止手写 `CREATE TABLE IF NOT EXISTS` 形成双真相源。
- **分离纯领域规则、持久化与用例编排时**，纯状态机/事件决策与权限策略放 `domain.ts` / `policy.ts`（零 DB/HTTP 依赖）；`repo.ts` 仅做 SQL 读写与行锁、不抛 `DomainError` 且不自行开事务；写操作事务由 `service.ts` 通过 `UnitOfWork` 统一编排。
- **抛出业务异常时**，统一抛出不含 `statusCode` 的 `DomainError`，由 `plugins/error-handler.ts` 维护 `ApiErrorCode → HTTP Status` 唯一映射表。
- **跨 Feature 读取数据时**，通过目标模块 `features/<other>/public.ts` 暴露的进程内 Facade 批量查询（参照 `authFacade.getUsersByIds` 防 N+1），禁止跨 Feature 导入 `db/schema.ts` 或编写跨 Schema `JOIN`。
- **跨 Feature 触发异步副作用时**，在 `service.ts` 的 `uow.run(async (tx) => ...)` 同一事务内调用 `recordDomainEvent(tx, ...)` 写入强类型事件（自动携带 ALS `requestId` 与 `actorId`），并由 `shared/events/outbox-relay.ts` 按 `FOR UPDATE SKIP LOCKED` 认领派发与退避重试。
- **实现可重试写接口时**，优先通过按用户/租户隔离的复合唯一 `(actorId, idempotency_key)` + `onConflictDoNothing` + 请求载荷摘要比对实现原子幂等（同键异参返回 `409 CONFLICT`），重复提交不得重复产生 Outbox 事件。
- **执行后端开发、测试或打包时**，开发用 `vp -C apps/server run dev`（`vpx --watch`），测试用 `vp -C apps/server test run`，构建用 `vp -C apps/server pack` 或 `vp run -r build`；禁止运行 `vp -C apps/server build`（Vite+ 内置 `vp build` 会按 HTML 应用构建并报错）。

**完成条件：**后端改动完成后通过 `vp check`、`vp -C apps/server test run` 与 `vp -C apps/server pack`。
