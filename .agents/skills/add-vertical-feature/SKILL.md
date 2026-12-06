---
name: add-vertical-feature
description: 在本仓库中按全栈垂直分治架构新增一个完整业务 Feature（涵盖契约、后端 PostgreSQL Schema 与 Fastify 路由、前端 React/shadcn/Query/Zustand、测试与分层文档）。当需要新增业务域或从零搭建垂直切片时使用；仅做单模块局部修复时不触发。
---

# 新增全栈垂直 Feature 切片

**核心输入未明确时**（如业务域英文名 `<name>`、核心字段、鉴权级别或是否需要独立前端路由），先向用户确认，不凭空猜测业务规则。

按以下顺序逐层落地垂直业务域 `<name>`（遵守根 `AGENTS.md` 与对应子应用 `AGENTS.md` 边界）：

## 1. 跨端契约（`packages/contracts`）

1. 新增 `packages/contracts/src/<name>.ts`，以 Zod v4 顶层格式 API（如 `z.uuid()`、`z.url()`）定义实体、请求体、响应体与 URL 查询参数（查询 Schema 附 `.catch(undefined)` 容错）。
2. 在 `packages/contracts/package.json` 的 `exports` 中暴露 `./<name>`。

## 2. 后端垂直切片（`apps/server/src/features/<name>/`）

1. `db/schema.ts`：声明独立 `pgSchema('<name>')` 表定义（跨模块只存对方 UUID），变更后执行 `pnpm db:generate` 生成统一 Drizzle 迁移（禁止手写 Bootstrap SQL）。
2. `domain.ts` 与 `policy.ts`：编写纯领域规则、事件构造与资源授权策略（零 DB/Fastify 依赖，抛不含状态码的 `DomainError`）。
3. `repo.ts`：实现纯持久化与行锁查询，接收 `DbExecutor`（不承载业务规则、不抛 `DomainError`、不自行开事务）。
4. `service.ts`：按 CQRS-Lite 分离读写路径（读路径无事务开销并实施有界分页；写路径在 `uow.run(async (tx) => ...)` 中原子执行策略校验、仓储写入与强类型 `recordDomainEvent(tx, ...)`）；禁止导入 `fastify` 与 `./db/*`。
5. `routes.ts`：声明非 `fp` Fastify 路由插件，写接口挂载 `preHandler: [app.requireAuth]` 并将 `req.actor` 传入用例层。
6. `public.ts`：导出 `<name>FeaturePlugin` 与进程内 Facade，并在 `apps/server/src/app.ts` 完成挂载。
7. `__tests__/`：补充纯 `domain.ts`/`policy.ts` 单测与基于 PGlite + `dbHandle.migrate()` + `buildApp` + `app.inject()` 的切片集成测试（覆盖 401/403/400/404/409、分页、幂等与 Outbox）。

## 3. 前端垂直切片（`apps/web/src/features/<name>/`）

1. `api/queries.ts` 与 `api/mutations.ts`：定义应用数据层的 `queryKey` 工厂、`queryOptions()` 与变更失效逻辑。
2. `store.ts`（按需）：仅放本模块跨组件客户端 UI 状态，仅导出原子 selector + `actions`，并向 `registerStoreReset` 注册清理。
3. `state.ts`（按需）：若其他模块或应用壳需读本模块响应式状态，单独暴露只读 selector。
4. `hooks/use-<name>-*.ts`：编写应用数据流编排 Hook（ViewModel），组合 `api/`、`store` 与 Toast，向下仅暴露扁平数据与语义化动作（禁止导入 `components/`）。
5. `components/*.tsx`：编写纯视图组件（`kebab-case`），复用 `@/shared/components/ui/*`（shadcn/ui）与全局空态/Toast，严禁直接导入 `@tanstack/react-query`、`../api/*` 或 `shared/api/*`。
6. `routes.tsx`：导出 React Router `RouteObject[]`，预取使用 `queryClient.query({ ...opts, staleTime: 'static' })`，通过 `lazy()` 懒加载编排 Hook 与视图并配置 `ErrorBoundary` 与 `HydrateFallback`。
7. `public.ts`：导出对外入口与路由工厂（禁止静态重导被 `lazy()` 拆分的视图组件），并在 `apps/web/src/app/router.tsx`（及按需 `layout.tsx`）挂载。
8. 测试覆盖：在模块 `__tests__/` 补充 Store 单测、纯视图单测与单切片 MSW 集成测试；涉及跨 Feature 联动时在 `apps/web/tests/integration/` 补充应用级集成测试；涉及核心用户旅程时在 `e2e/tests/` 补充 Playwright 全栈场景。

## 4. 分层文档与验收

1. 按需补充 `apps/server/docs/features/<name>.md`、`apps/web/docs/features/<name>.md` 与根 `docs/FEATURES.md` 索引（`docs/` 不引用具体代码或源码路径）。
2. 执行 `vp run verify`（以及涉及跨端主旅程时执行 `vp run e2e`）确认全部通过。

**完成条件：**契约、后端、前端、测试与分层文档均已收口，且 `vp run verify` 在最终代码上 0 错误通过。
