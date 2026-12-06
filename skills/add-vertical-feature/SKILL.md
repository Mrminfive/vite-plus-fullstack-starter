---
name: add-vertical-feature
description: 在本仓库中按全栈垂直分治架构新增一个完整业务 Feature（涵盖契约、后端 PostgreSQL Schema/Fastify 路由、前端 React/shadcn/Query/Zustand、测试与分层文档）。当需要新增业务域或扩展垂直切片时使用。
---

# 新增全栈垂直 Feature 切片

按以下顺序逐层落地单个垂直业务域 `<name>`（全部源码文件名使用 `kebab-case`，注释与文档跟随用户语言）：

## 1. 跨端契约（`packages/contracts`）

1. 新增 `packages/contracts/src/<name>.ts`，使用 Zod v4 顶层格式 API（如 `z.uuid()`、`z.url()`）定义实体、请求体、响应体与前端 URL 查询 Schema（查询 Schema 附 `.catch(undefined)` 容错）。
2. 在 `packages/contracts/package.json` 的 `exports` 中显式暴露 `./<name>`。

## 2. 后端垂直切片（`apps/api/src/features/<name>/`）

1. `db/schema.ts`：声明独立 PostgreSQL Schema（`pgSchema('<name>')`）与表定义；跨模块引用只存对方 UUID，严禁建跨 Schema 外键；补充幂等 `BOOTSTRAP_SQL`。
2. `repo.ts`：仅操作本模块表；跨模块异步副作用在同一 `db.transaction` 内调用 `appendOutboxEvent` 写入 `shared.outbox_events`；可重试写接口通过 `idempotency_key` + `onConflictDoNothing` 实现原子幂等。
3. `service.ts`：纯业务编排（严禁导入 `fastify`）；跨模块同步读取调用目标模块 `public.ts` 暴露的批量 Facade（防 N+1）。
4. `routes.ts`：普通 Fastify 路由插件（严禁使用 `fp`）；写接口挂载 `preHandler: [app.requireAuth]`；严禁直连 `@repo/db`、`./repo` 或 `./db/*`。
5. `public.ts`：暴露 `<name>FeaturePlugin`、`BOOTSTRAP_SQL` 及对外 `Facade`。
6. 在 `apps/api/src/app.ts` 挂载插件，在 `apps/api/src/main.ts` 接入 Bootstrap SQL。
7. `__tests__/routes.test.ts`：基于 PGlite + `buildApp` + `app.inject()` 覆盖鉴权、核心链路、幂等/Outbox、400/404 错误信封与 `app.swagger()`。

## 3. 前端垂直切片（`apps/web/src/features/<name>/`）

1. `api/queries.ts` 与 `api/mutations.ts`：封装 `queryKey` 工厂、`queryOptions()` 与变更失效逻辑（禁止导入 `../store` 或组件）。
2. `store.ts`（按需）：仅放本模块客户端 UI 状态，仅导出原子 selector 与稳定 `actions`，并向 `registerStoreReset` 注册清理。
3. `state.ts`（按需）：若其他模块或顶栏需读本模块响应式状态，由此文件暴露只读 selector，与 `public.ts` 物理分离。
4. `components/*.tsx`：复用 `@/shared/components/ui/*`（shadcn/ui）与 `@/shared/components/empty-state`；跨 Feature 消费只走对方 `public.ts` 或 `state.ts`。
5. `routes.tsx`：导出 React Router `RouteObject[]`，路由 `loader` 使用 `queryClient.query({ ...opts, staleTime: 'static' })` 预取并配置 `HydrateFallback`。
6. `public.ts`：导出对外组件、Hook、`queries` 与路由工厂；在 `apps/web/src/app/router.tsx` 挂载。
7. `__tests__/`：补充 Store 单测与 `createMemoryRouter` + MSW 集成测试（不直接 Mock `useQuery`）。

## 4. 文档与全仓验收

1. 按需补充 `apps/api/docs/features/<name>.md`、`apps/web/docs/features/<name>.md` 与根 `docs/FEATURES.md` 索引（`docs/` 中禁止引用具体代码或源码路径）。
2. 执行 `vp run verify` 确认格式、静态边界、构建与前后端测试全部通过。
