# apps/api/AGENTS.md

## 目录结构与职责边界

禁止新建 `controllers/`、`models/`、`utils/` 等横向目录；业务代码按 Feature 垂直归属：

```text
apps/api/
├── docs/                                # 后端设计文档（ARCHITECTURE.md、features/*.md）
├── vite.config.ts                       # vp pack 与 vp test (node) 配置；外部化 fastify/pino/pg/pglite
└── src/
    ├── main.ts                          # 进程入口：env、DB/Bootstrap、监听 0.0.0.0 与优雅停机（不写业务）
    ├── app.ts                           # buildApp(deps) 装配工厂：挂载 plugins 与 Feature 插件（不调用 listen）
    ├── plugins/                         # 全局基础设施插件（auth、error-handler）；必须用 fastify-plugin (fp) 包裹
    ├── shared/                          # 跨模块基础错误底座（errors.ts）；禁止导入 features/*
    └── features/
        └── <feature>/                   # 独立垂直业务切片（参照 auth/、tasks/）
            ├── db/
            │   └── schema.ts            # 独占 PostgreSQL Schema（pgSchema('<feature>')）；禁跨 Schema 外键
            ├── repo.ts                  # 本 Feature 持久化与事务（可同事务写 @repo/db/outbox）；禁查他表
            ├── service.ts               # 纯业务用例编排与幂等/聚合；禁止导入 fastify
            ├── routes.ts                # Fastify 路由与 Schema 绑定；严禁用 fp，禁直连 @repo/db / ./repo / ./db/*
            ├── public.ts                # 唯一对外出口：Feature 插件、Bootstrap SQL 与进程内 Facade
            └── __tests__/
                └── *.test.ts            # PGlite + buildApp + app.inject() 全链路与 OpenAPI 测试
```

## 后端硬边界

- **跨 Feature 读取数据时**，通过目标模块 `features/<other>/public.ts` 暴露的进程内 Facade 批量查询（参照 `authFacade.getUsersByIds` 防 N+1），禁止跨 Feature 导入 `db/schema.ts` 或编写跨 Schema `JOIN`。
- **跨 Feature 触发异步副作用时**，在 `repo.ts` 的同一 `db.transaction` 内调用 `appendOutboxEvent(tx, ...)` 写入 `shared.outbox_events`，保证业务写与事件落库原子一致。
- **实现可重试写接口时**，优先通过唯一 `idempotency_key` + `onConflictDoNothing` 实现原子幂等，重复提交不得重复产生 Outbox 事件。
- **执行后端开发、测试或打包时**，开发用 `vp -C apps/api run dev`（`vpx --watch`），测试用 `vp -C apps/api test run`，构建用 `vp -C apps/api pack` 或 `vp run -r build`；禁止运行 `vp -C apps/api build`（Vite+ 内置 `vp build` 会按 HTML 应用构建并报错）。

**完成条件：**后端改动完成后通过 `vp check`、`vp -C apps/api test run` 与 `vp -C apps/api pack`。
