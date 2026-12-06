# 前端架构设计文档（apps/web）

> 本文档聚焦 `apps/web` 内部架构决策、状态归属边界与故障防御；UI/UX 视觉规范见 [ui-ux-design.md](./ui-ux-design.md)，具体产品交互设计见 `apps/web/docs/product/`。

## 1. 设计目标与核心不变量

1. **目录归属服务于业务内聚，而非被工具绑架**：每个 Feature 独立闭环持有自己的路由、请求、状态、UI 与测试。
2. **每类状态有且仅有一个权威拥有者**：杜绝服务端数据在缓存与客户端 Store 之间双重拷贝。
3. **单向依赖且无循环引用**：`app/ → features/ → shared/ → packages/*`，`shared/` 严格领域无关。

## 2. 关键架构决策与取舍

### 决策 1：React Router（Feature 自持 `routes.tsx`）vs. 全局文件路由

- **选择**：采用 React Router Data Router 模式，由各 Feature 在 `src/features/<name>/routes.tsx` 导出 `RouteObject[]`，`src/app/router.tsx` 仅做薄组合。
- **依据**：全局文件路由会强制把所有页面路由抽离到横向的 `src/routes/` 目录并引入代码生成产物，割裂 Feature 垂直闭环；自持路由让删除或迁移单个 Feature 成为真正的原子操作。
- **代价**：失去自动基于文件名生成路由路径类型提示的便利，需由 `routes.tsx` 显式维护路径常量与 `TaskListSearchSchema` 解析。

### 决策 2：状态归属四象限（反模式隔离）

- **服务端状态 → TanStack Query**（`features/*/api/queries.ts`）：统一管理缓存、去重、失效重拉与路由预取（`queryClient.query({ ...opts, staleTime: 'static' })`）。
- **URL 筛选/分页状态 → React Router `useSearchParams`**：保证刷新保持与链接可分享。
- **跨组件客户端 UI 状态 → Zustand**（Feature 私有 `store.ts` 或全站基础设施 `shared/stores/*`）：仅导出原子 selector Hook 与稳定 `actions`，禁止导出裸 `use*Store` 以防整树重渲染。
- **组件局部态 → `useState`**：不上提。
- **硬禁令**：通过 `vp lint` 物理阻断 Zustand Store 导入 `@tanstack/react-query` 或 `http-client`，从编译期消灭“在 `useEffect` 里把 `useQuery` 同步进 Zustand”的双副本根因。

### 决策 3：全局 `shared/` 准入标准与跨 Feature 双公开入口（`public.ts` + `state.ts`）

- **什么进 `shared/`**：仅允许零业务实体感知的基础组件、纯工具函数与全站基础设施 Store（如 Toast）；一旦涉及具体业务实体（如 `User`、`Task`），必须归属对应 Feature。当出现第二个前端应用时，再将 `shared/components/` 中稳定原语提升至 `packages/ui`。
- **为什么拆分 `public.ts` 与 `state.ts`**：如果一个 Feature 的单一入口同时导出 UI 组件和 Zustand 状态，当顶部导航壳或另一模块只需读状态时极易触发 `UI ↔ Store` 循环依赖。将只读状态 selector 独立在 `state.ts`、UI/Hook/路由放在 `public.ts`，彻底切断环路。

### 决策 4：切号 / 登出的竞态防御模型

- **故障场景**：用户登出或切换账号时，若只清 token 而未取消在途查询，晚返回 200ms 的旧请求会把上一账号的数据回填进缓存；若未清 Zustand，旧草稿和勾选项会残留到新会话。
- **设计方案**：所有客户端 Store 在初始化时通过 `registerStoreReset` 注册至 `shared/session/reset.ts`；切号/登出统一调用 `await resetSessionState(queryClient)`，严格按 **`cancelQueries()` → `queryClient.clear()` → `resetAllClientStores()`** 顺序原子执行。

## 3. 前端测试接缝设计

- **网络边界高保真拦截**：集成测试用 `createMemoryRouter` 挂载真实 Feature 路由 + 真实 `QueryClientProvider`，通过 MSW 拦截 HTTP，**禁止直接 Mock `useQuery`**（避免掩盖路由 `loader`、Schema 解析与失效重拉 Bug）。
- **测试隔离防串味**：`src/test/setup.ts` 在 `afterEach` 自动执行 `resetAllClientStores()`；每个测试用例使用独立 `new QueryClient({ defaultOptions: { queries: { retry: false } } })`（不设 `gcTime: 0`，避免路由 `loader` 到组件挂载的交接瞬间缓存被立即回收）。
