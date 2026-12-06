# apps/api/AGENTS.md

## 目录结构与职责边界

> 禁止新建 `controllers/`、`models/`、`utils/` 等横向技术目录；所有业务代码必须按 Feature 垂直归属。

```text
apps/api/
├── docs/                                # 后端设计文档（ARCHITECTURE.md、features/*.md）
├── vite.config.ts                       # vp pack (tsdown) 与 Vitest(node) 配置；外部化 fastify/pino/pg/pglite
└── src/
    ├── main.ts                          # 进程入口：解析 env、初始化 DB/Bootstrap、监听 0.0.0.0 与优雅停机（不写路由/业务）
    ├── app.ts                           # buildApp(deps) 应用工厂：挂载 plugins 与各 Feature 插件（不调用 listen）
    ├── plugins/                         # 全局基础设施插件（如 auth.ts、error-handler.ts）；必须用 fastify-plugin (fp) 包裹
    ├── shared/                          # 极薄跨模块错误/基础底座（如 errors.ts）；禁止反向导入 features/*
    └── features/
        └── <feature>/                   # 独立垂直业务切片（参照 auth/、tasks/）
            ├── db/
            │   └── schema.ts            # 独占 PostgreSQL Schema（pgSchema('<feature>')）；禁止跨 Schema 外键，禁止被外部导入
            ├── repo.ts                  # 本 Feature 持久化与事务封装（可同事务写 @repo/db/outbox）；禁止查其他 Feature 表
            ├── service.ts               # 纯业务用例编排与幂等/聚合逻辑；禁止导入 fastify（保持 HTTP 无关）
            ├── routes.ts                # Fastify 路由与 Schema 绑定；严禁用 fp 包裹，禁止直连 @repo/db / ./repo / ./db/*
            ├── public.ts                # 唯一对外入口：导出 Feature 插件、Bootstrap SQL 与进程内 Facade
            └── __tests__/
                └── *.test.ts            # PGlite + buildApp + app.inject() 全链路契约与 OpenAPI 测试
```

## 新增后端 Feature 标准步骤

1. 在 `packages/contracts/src/<name>.ts` 定义 Zod 契约，并在 `packages/contracts/package.json` 的 `exports` 暴露 `./<name>`。
2. 新建 `src/features/<name>/`，按上述目录树补齐 `db/schema.ts` → `repo.ts` → `service.ts` → `routes.ts` → `public.ts` → `__tests__/routes.test.ts`。
3. 在 `src/app.ts` 挂载 `<name>FeaturePlugin`，在 `src/main.ts` 接入 Bootstrap SQL（生产迁移通过根 `pnpm db:generate` / `pnpm db:migrate` 管理）。

## 后端协作与运行硬边界

- **跨 Feature 读取数据时**，通过目标模块 `features/<other>/public.ts` 暴露的进程内 Facade 批量查询（参照 `authFacade.getUsersByIds` 防 N+1）；禁止跨 Feature 导入 `db/schema.ts` 或编写跨 Schema SQL `JOIN`。
- **跨 Feature 触发异步副作用时**，在 `repo.ts` 的同一 `db.transaction` 内调用 `appendOutboxEvent(tx, ...)` 写入 `shared.outbox_events`，保证业务写与事件落库原子一致。
- **实现可重试写接口时**，优先通过唯一 `idempotency_key` + `onConflictDoNothing` 实现原子幂等，重复提交不得重复产生 Outbox 事件。
- **本地开发、测试与打包时**，开发用 `vp -C apps/api run dev`（底层 `vpx --watch`），测试用 `vp -C apps/api test run`，构建用 `vp -C apps/api pack` 或 `vp run -r build`；禁止运行 `vp -C apps/api build`（Vite+ 内置 `vp build` 会将其当 HTML 应用构建并报错）。

**完成条件：**后端改动完成后须通过 `vp check`、`vp -C apps/api test run` 与 `vp -C apps/api pack`。
