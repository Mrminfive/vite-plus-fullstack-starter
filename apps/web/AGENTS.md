# apps/web/AGENTS.md（前端架构与目录规范）

## 目录结构与文件归属（禁止新建全局 `src/routes/`、`src/components/`、`src/stores/`）

| 路径                              | 唯一职责                                                                                   | 严禁放置 / 严禁依赖                                                                             |
| :-------------------------------- | :----------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- |
| `src/app/`                        | 应用装配壳（`layout.tsx`、`router.tsx`、`providers.tsx`、`query-client.ts`）               | 仅允许导入 `features/*/public.ts`、`features/*/state.ts` 与 `shared/*`，禁止穿透 Feature 内部   |
| `src/shared/api/`                 | 统一 HTTP 传输层（`http-client.ts`）与 `ApiErrorSchema` 错误解析                           | 禁止包含具体业务接口路径                                                                        |
| `src/shared/components/`          | 零业务语义的全局通用 UI（如 `empty-state.tsx`、`toast-viewport.tsx`）                      | 禁止感知具体业务实体；禁止导入 `features/*` 或 `app/*`                                          |
| `src/shared/utils/`               | 按主题命名的领域无关纯函数工具（如 `cn.ts`、`format-date.ts`）                             | 禁止建万能 `misc.ts`；禁止含网络或全局副作用                                                    |
| `src/shared/stores/`              | 全站基础设施客户端 UI 状态（如 `toast.ts`），须注册 `registerStoreReset`                   | 禁止导入 `@tanstack/react-query`、`shared/api/*` 或 `features/*`                                |
| `src/shared/session/`             | 全站登出 / 切账号原子清理注册表（`reset.ts`）                                              | 禁止直接依赖具体业务 Store 实现                                                                 |
| `src/features/<name>/api/`        | `queries.ts`（`queryKey` 工厂 + `queryOptions()`）与 `mutations.ts`                        | 禁止反向导入 `../store` 或 `../components/*`                                                    |
| `src/features/<name>/store.ts`    | 本 Feature 私有客户端 UI 状态，仅导出原子 selector 与 `actions`，注册 `registerStoreReset` | 禁止导出裸 `use*Store`；禁止导入 TanStack Query 或发起网络请求                                  |
| `src/features/<name>/state.ts`    | 可选：供其他 Feature 或 `app/` 读取的只读 selector 出口（与 `public.ts` 拆开防循环依赖）   | 禁止导入 UI 组件或暴露写操作                                                                    |
| `src/features/<name>/components/` | 本 Feature 业务页面与子组件（文件名统一 `kebab-case`）                                     | 禁止直接导入 `shared/api/http-client`（必须走 `../api/*`）                                      |
| `src/features/<name>/hooks/`      | 本 Feature 内部或拟公开的 React Hook（如 `use-current-user.ts`）                           | 跨模块使用时必须经 `public.ts` 再导出                                                           |
| `src/features/<name>/routes.tsx`  | 本 Feature 自持的 React Router `RouteObject` 工厂（含 `loader` 预取与 `HydrateFallback`）  | 禁止在 `src/` 下另建全局 `routes/` 目录                                                         |
| `src/features/<name>/public.ts`   | 本 Feature 对外 UI、Hook、`queries` 与路由工厂的唯一公开入口                               | 禁止直接把 `store.ts` 全量 re-export 到此文件                                                   |
| `src/features/<name>/__tests__/`  | Store 纯单测与 `createMemoryRouter` + MSW 集成测试                                         | 禁止直接 Mock `useQuery`；不得在测试 `QueryClient` 中设 `gcTime: 0`（会破坏路由 `loader` 交接） |

## 新增前端 Feature 标准步骤

1. 确认 `packages/contracts/src/<name>.ts` 契约已就绪。
2. 新建 `src/features/<name>/`，按需落地 `api/queries.ts`、`api/mutations.ts`、`store.ts`、`components/*.tsx`、`routes.tsx`、`public.ts`（需跨模块读只读 UI 态时另建 `state.ts`，参照 `src/features/tasks/` 与 `src/features/auth/`）。
3. 在 `src/app/router.tsx` 通过 `...create<Name>Routes(queryClient)` 挂载，并在 `src/app/layout.tsx` 补齐导航入口（如需）。

## 前端状态与 API 硬边界

- **划分状态归属时**，严格遵守四象限：服务端数据归 TanStack Query；URL 筛选/分页归 React Router `useSearchParams`；跨组件客户端 UI 态归 Zustand；单组件局部态归 `useState`。禁止在 `useEffect` 中将 `useQuery` 数据同步进 Zustand。
- **使用 TanStack Query v5.108+ 时**，路由 `loader` 预取使用 `queryClient.query({ ...opts, staleTime: 'static' })`，主动重拉使用 `queryClient.query(opts)`；禁止使用已弃用的 `ensureQueryData` / `fetchQuery`。
- **使用 React 19 事件类型时**，表单提交回调使用 `SubmitEvent<HTMLFormElement>`，禁止使用已弃用的 `FormEvent`。
- **跨 Feature 消费能力时**，仅允许导入对方 `features/<other>/public.ts` 或 `state.ts`（参照 `tasks-page.tsx` 从 `../../auth/public` 导入 `useCurrentUser`）。
- **处理登出或切换账号时**，必须调用 `await resetSessionState(queryClient)` 原子取消在途查询、清空 QueryCache 并重置全部 Zustand Store。

**完成条件：**前端改动完成后须通过 `vp check`、`vp -C apps/web test run` 与 `vp -C apps/web build`。
