# apps/api/AGENTS.md

## 目录结构与职责边界

禁止新建 `controllers/`、`models/`、`utils/` 等横向目录；业务代码按 Feature 垂直归属：

```text
apps/api/
├── docs/                                # 后端设计文档（ARCHITECTURE.md、features/*.md）
├── vite.config.ts                       # vp pack 与 vp test (node) 配置；自动外部化非 @repo/* 依赖与 pino
├── src/
│   ├── main.ts                          # 进程入口：env、DB 迁移/种子、监听 0.0.0.0 与防重入优雅停机（不写业务）
│   ├── app.ts                           # buildApp(deps) 装配工厂：挂载 plugins 与 Feature 插件（不调用 listen）
│   ├── plugins/                         # 全局基础设施插件（auth、error-handler）；必须用 fastify-plugin (fp) 包裹
│   ├── shared/                          # 跨模块基础错误底座（errors.ts）；禁止导入 features/*
│   ├── test/
│   │   └── create-test-app.ts           # 共享测试夹具（PGlite + migrate + buildApp）
│   └── features/
│       └── <feature>/                   # 独立垂直业务切片（参照 auth/、health/、tasks/）
│           ├── db/
│           │   └── schema.ts            # 独占 PostgreSQL Schema（pgSchema('<feature>')）；禁跨 Schema 外键，表变更走 drizzle-kit generate
│           ├── repo.ts                  # 本 Feature 持久化与事务（可同事务写 @repo/db/outbox）；禁查他表
│           ├── service.ts               # 纯业务用例编排与幂等/聚合（复杂后可拆 services/**）；禁止导入 fastify
│           ├── routes.ts                # Fastify 路由与 Schema 绑定（复杂后可拆 routes/**）；严禁用 fp，禁直连 @repo/db / repo / db/*
│           ├── public.ts                # 唯一对外出口：Feature 插件、幂等种子（按需）与进程内 Facade
│           └── __tests__/
│               └── *.test.ts            # 单切片集成测试（PGlite + dbHandle.migrate() + app.inject()）
└── tests/
    └── integration/                     # 跨 Feature 应用级集成测试（真实 Cookie 会话流与跨模块协作）
```

## 后端硬边界

- **变更数据库表结构或索引时**，统一修改对应 Feature 的 `db/schema.ts` 或 `packages/db/src/outbox.ts` 后执行 `pnpm db:generate` 生成 Drizzle 迁移，禁止手写 `CREATE TABLE IF NOT EXISTS` 形成双真相源。
- **跨 Feature 读取数据时**，通过目标模块 `features/<other>/public.ts` 暴露的进程内 Facade 批量查询（参照 `authFacade.getUsersByIds` 防 N+1），禁止跨 Feature 导入 `db/schema.ts` 或编写跨 Schema `JOIN`。
- **跨 Feature 触发异步副作用时**，在 `repo.ts` 的同一 `db.transaction` 内调用 `appendOutboxEvent(tx, ...)` 写入 `shared.outbox_events`，且仅在真实状态跃迁或变更发生时追加，避免重复事件。
- **实现可重试写接口时**，优先通过按用户/租户隔离的复合唯一 `(actorId, idempotency_key)` + `onConflictDoNothing` + 请求载荷摘要比对实现原子幂等（同键异参返回 `409 CONFLICT`），重复提交不得重复产生 Outbox 事件。
- **执行后端开发、测试或打包时**，开发用 `vp -C apps/api run dev`（`vpx --watch`），测试用 `vp -C apps/api test run`，构建用 `vp -C apps/api pack` 或 `vp run -r build`；禁止运行 `vp -C apps/api build`（Vite+ 内置 `vp build` 会按 HTML 应用构建并报错）。

**完成条件：**后端改动完成后通过 `vp check`、`vp -C apps/api test run` 与 `vp -C apps/api pack`。
