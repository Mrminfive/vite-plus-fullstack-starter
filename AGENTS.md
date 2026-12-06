# AGENTS.md

## 验证命令与工具链陷阱

- 静态门禁（format + Oxlint 边界围栏 + TS 类型检查）：`vp check`（自动修复：`vp check --fix`）
- 后端全链路测试（Fastify `app.inject()` + PGlite）：`vp -C apps/api test run`
- 前端单测与集成测试（Zustand + React Router + TanStack Query + MSW）：`vp -C apps/web test run`
- 完整验收（`check` → 全仓构建 → 全仓测试）：`vp run verify`
- **构建后端产物时**，使用 `vp -C apps/api pack` 或 `vp run -r build`；禁止运行 `vp -C apps/api build`（Vite+ 内置 `vp build` 会将其当 HTML 应用构建并报错）。
- **改动涉及暂存与提交时**，由 `.vite-hooks/` 自动触发 `pre-commit`（`vp staged`）与 `commit-msg`（`tooling/hooks/validate-commit-msg.mjs`）；提交信息遵循 **Angular 规范**（`<type>(<scope>): <short summary>`，type 仅限 `build`/`ci`/`docs`/`feat`/`fix`/`perf`/`refactor`/`revert`/`test`，英文首字母小写、末尾不加句号、首行 ≤ 100 字符），不得使用 `--no-verify` 绕过门禁。

## 架构与状态硬边界

- **修改任何接口载荷、错误码或 URL 查询参数时**，先更新 `packages/contracts/src/<feature>.ts`，再同步修改 `apps/api` 与 `apps/web`，保持单向契约真相源。
- **在 `apps/web` 管理状态时**，按归属分治：服务端数据仅放 TanStack Query（`features/*/api/queries.ts`），URL 筛选条件归属 React Router `useSearchParams`，跨组件客户端 UI 状态才放 Zustand（`features/*/store.ts`）。禁止在 `useEffect` 中将 `useQuery` 数据同步进 Zustand（会制造双份过期状态副本），应直接在渲染期派生。
- **新增或修改 Zustand Store 时**，仅导出原子 selector Hook 与稳定的 `use*Actions`，禁止导出裸 `use*Store`（防止整树重渲染），并通过 `registerStoreReset` 注册会话与测试清理。
- **新增或修改前端路由时**，将路由定义放在对应 `apps/web/src/features/<name>/routes.tsx` 并通过 `public.ts` 导出，由 `apps/web/src/app/router.tsx` 装配；禁止新建全局横向 `src/routes/` 目录。
- **新增或修改后端数据库表时**，每个 Feature 在 `apps/api/src/features/<name>/db/schema.ts` 使用独立 PostgreSQL Schema（`pgSchema('<feature>')`），`packages/db` 仅保留连接与基础设施。禁止跨 Feature 直接导入对方表定义或跨 Schema `JOIN`，跨模块协作统一调用对方 `public.ts` 暴露的 Facade。
- **注册 Fastify 插件时**，`apps/api/src/plugins/` 下的基础设施插件必须用 `fastify-plugin`（`fp`）包裹以向上共享能力；`apps/api/src/features/*/routes.ts` 下的业务路由禁止使用 `fp`，保持封装隔离。

**完成条件：**改动收口前须实际运行 `vp run verify` 并全部通过；跨模块边界或状态归属存在冲突时，以 `tooling/lint/boundaries.ts` 与本文件为准。
