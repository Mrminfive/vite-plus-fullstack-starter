# 前端架构设计（ARCHITECTURE）

`apps/web` 是基于 **React 19 + React Router（Data Router）+ TanStack Query + Zustand** 的单页应用，严格执行“单向分层 + Feature 垂直闭环”。

## 应用装配与路由组合

**`src/app/router.tsx`、`layout.tsx`、`providers.tsx`、`query-client.ts`。** `app/` 是唯一装配壳，只允许从 `features/*/public.ts`、`features/*/state.ts` 与 `shared/*` 导入。采用 React Router Data Router 模式而非全局文件路由，使每个 Feature 自己在 `src/features/<name>/routes.tsx` 维护路由与 `loader` 预取，避免在 `src/` 下出现割裂业务内聚的横向 `routes/` 目录或路由生成文件。

## 全局共享层（`src/shared/`）

`shared/` 严格只放**零业务实体感知**的基础设施，并由 `vp lint` 禁止反向导入 `features/` 或 `app/`：

- **`shared/api/http-client.ts`**：统一 `fetch` 传输层，自动附加 JSON 头（仅非 GET 且存在 body 时），将非 2xx 响应解析为 `HttpClientError`（含 `ApiErrorSchema`）。
- **`shared/components/`**：通用无业务 UI（`empty-state.tsx`、`toast-viewport.tsx`）。当未来出现第二个前端应用时，再将稳定组件原语提升至 `packages/ui`。
- **`shared/utils/`**：按主题拆分的纯工具函数（`cn.ts`、`format-date.ts`），禁止设立万能 `misc.ts`。
- **`shared/stores/`**：全站基础设施客户端状态（如 `toast.ts`），必须遵循原子 selector 约定并注册会话清理。
- **`shared/session/reset.ts`**：全站登出与切号原子清理中心。

## 状态归属与跨 Feature 双公开入口

- **状态四象限**：服务端数据唯一归属 TanStack Query（`features/*/api/queries.ts`，预取统一使用 `queryClient.query({ ...opts, staleTime: 'static' })`）；URL 筛选条件归属 React Router `useSearchParams`；跨组件客户端 UI 状态归属 Zustand（`store.ts`）；单组件局部态用 `useState`。`vp lint` 物理禁止 Store 导入 TanStack Query 或 HTTP Client，从根源阻断 `useEffect` 同步双副本。
- **双公开入口防循环依赖**：`features/<name>/public.ts` 暴露 UI 组件、公开 Hook、Query Options 与路由工厂；跨模块仅需读取响应式状态时经 `features/<name>/state.ts` 暴露只读 selector（如 `tasks/state.ts` 暴露 `useSelectedTaskCount()` 给顶栏导航），切断 `Store ↔ UI` 循环引用。
- **切号竞态清理顺序**：切换账号或登出时调用 `resetSessionState(queryClient)`，严格按 `await queryClient.cancelQueries()` → `queryClient.clear()` → `resetAllClientStores()` 执行，防止晚到达的旧请求回写新会话缓存。

## 测试接缝

`src/test/setup.ts` 在每个用例结束后执行 `cleanup()` 与 `resetAllClientStores()`，防止 Zustand 全局状态跨用例泄漏。集成测试通过 `createMemoryRouter` 挂载真实 Feature 路由与 `QueryClientProvider`，用 MSW 在网络边界拦截 HTTP（不 Mock `useQuery`，测试 `QueryClient` 不设 `gcTime: 0` 以免破坏路由 `loader` 缓存交接）。
