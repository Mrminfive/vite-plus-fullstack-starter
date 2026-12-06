# AGENTS.md

## 验证命令与工具链陷阱

- 静态门禁（format + Oxlint 边界围栏 + TS 类型检查）：`vp check`（自动修复：`vp check --fix`）
- 后端全链路测试（Fastify `app.inject()` + PGlite）：`vp -C apps/api test run`
- 前端单测与集成测试（Zustand + React Router + TanStack Query + MSW）：`vp -C apps/web test run`
- 完整验收（`check` → 全仓构建 → 全仓测试）：`vp run verify`
- **构建后端产物时**，使用 `vp -C apps/api pack` 或 `vp run -r build`；禁止运行 `vp -C apps/api build`（Vite+ 内置 `vp build` 会将其当 HTML 应用构建并报错）。
- **改动涉及暂存与提交时**，由 `.vite-hooks/` 自动触发 `pre-commit`（`vp staged`）与 `commit-msg`（`@commitlint/cli` + `@commitlint/config-angular`，配置在 `commitlint.config.mjs`）；提交信息遵循 **Angular 规范**（`<type>(<scope>): <short summary>`），不得使用 `--no-verify` 绕过门禁。

## 架构与状态硬边界

- **修改任何接口载荷、错误码或 URL 查询参数时**，先更新 `packages/contracts/src/<feature>.ts`，再同步修改 `apps/api` 与 `apps/web`，保持单向契约真相源。
- **放置前端公共代码时**，严格区分归属：
  - 领域无关的全局组件、纯工具函数、全站基础设施 Store（如 Toast）放 `apps/web/src/shared/{components,utils,stores}/`；`shared/**` 严禁反向导入 `features/**` 或 `app/**`（当多应用复用时再提升到 `packages/ui`）。
  - 任何感知业务实体（如 User、Task）的能力都属于对应 `features/<name>/`，严禁塞进 `shared/`。
- **跨 Feature 复用能力时**，只允许通过对方显式公开的契约入口，严禁穿透内部文件：
  - 前端：通过 `features/<name>/public.ts` 暴露对外组件/Hook/路由；跨模块只读 Zustand 状态单独通过 `features/<name>/state.ts` 暴露，防止 UI 与 Store 循环依赖。
  - 后端：同步查询通过 `features/<name>/public.ts` 暴露的进程内 Facade（批量查询防 N+1）；异步跨模块副作用统一在同 PostgreSQL 事务内写入 `@repo/db/outbox`（`shared.outbox_events`）。
- **在 `apps/web` 管理状态时**，服务端数据仅放 TanStack Query（`features/*/api/queries.ts`），URL 筛选条件归属 React Router `useSearchParams`，跨组件客户端 UI 状态才放 Zustand（`features/*/store.ts` 或 `shared/stores/*`）。禁止在 `useEffect` 中将 `useQuery` 数据同步进 Zustand；所有 Store 必须仅导出原子 selector Hook 与稳定的 `use*Actions`，并通过 `registerStoreReset` 注册会话清理。
- **新增或修改前端路由时**，路由定义放在 `apps/web/src/features/<name>/routes.tsx` 并通过 `public.ts` 导出，由 `apps/web/src/app/router.tsx` 装配；禁止新建全局横向 `src/routes/` 目录。
- **新增或修改后端数据库表时**，每个 Feature 在 `apps/api/src/features/<name>/db/schema.ts` 使用独立 PostgreSQL Schema（`pgSchema('<feature>')`），`packages/db` 仅保留连接与 Outbox 基础设施。禁止跨 Feature 直接导入对方表定义或建跨 Schema 外键/JOIN。
- **注册 Fastify 插件时**，`apps/api/src/plugins/` 下的基础设施插件必须用 `fastify-plugin`（`fp`）包裹；`apps/api/src/features/*/routes.ts` 下的业务路由禁止使用 `fp`，保持封装隔离。
- **命名与注释规范**：所有源码文件名统一使用 `kebab-case`（由 `unicorn/filename-case` 强制校验）；代码注释统一使用中文；禁用已弃用 API（由 `typescript/no-deprecated` 强制校验）。

**完成条件：**改动收口前须实际运行 `vp run verify` 并全部通过；跨模块边界或状态归属存在冲突时，以 `tooling/lint/boundaries.ts` 与本文件为准。
