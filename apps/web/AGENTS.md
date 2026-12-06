# apps/web/AGENTS.md

前端基于 React 19 + shadcn/ui（Tailwind v4）+ React Router v8 + TanStack Query v5 + Zustand v5，采用 `src/app/` → `src/features/<name>/` → `src/shared/` 单向三层拓扑（禁止新建横向 `src/routes/`、`src/components/`、`src/stores/`）。详细设计见 `apps/web/docs/ARCHITECTURE.md` 与 `DESIGN.md`。

## 反直觉 API 与测试陷阱

- **TanStack Query v5 / React 19 新 API**：路由 `loader` 预取用 `queryClient.query({ ...opts, staleTime: 'static' })`（勿用已弃用的 `ensureQueryData`），主动重拉用 `queryClient.query(opts)`；表单提交事件类型用 `SubmitEvent<HTMLFormElement>`（避免触发 `typescript/no-deprecated`）。
- **测试 `QueryClient` 禁设 `gcTime: 0`**：设为 `0` 会破坏 React Router `loader` 预取到组件挂载之间的缓存交接。
- **路由与测试夹具复用**：应用级集成测试统一复用 `@/app/router` 导出的 `createAppRoutes(queryClient)` 与 `@/test/mock-api`（在网络边界用 MSW 拦截，禁止直接 Mock `useQuery`）。

## 前端硬边界（Lint 之外的架构不变量）

- **状态归属四象限**：远端数据归 TanStack Query（`api/queries.ts` + `api/mutations.ts`）；可分享筛选/分页归 React Router URL（用宽容查询 Schema 容错）；跨组件客户端 UI 态归 Feature 私有 Zustand `store.ts`（仅导出原子 selector 与 `actions`，并向 `@/shared/session/reset` 注册 `registerStoreReset`）；局部交互态留在组件 `useState`。严禁在 `useEffect` 中将 `useQuery` 数据同步进 Zustand。
- **双公开出口与懒加载**：Feature 对外入口收口在 `public.ts`（禁止全量重导 `store.ts` 或静态重导已被 `lazy()` 拆分的视图组件）；跨模块或应用壳仅需只读响应状态时，单独暴露 `state.ts` 避免循环依赖。
- **会话原子重置**：登出或切换账号统一调用 `await resetSessionState(queryClient)`。
- **UI 原语引入**：通用基础 UI 组件优先在 `apps/web` 通过 `npx shadcn@latest add <component>` 引入至 `@/shared/components/ui/`。

**完成条件：**前端改动完成后通过 `vp check`、`vp -C apps/web test run` 与 `vp -C apps/web build`。
