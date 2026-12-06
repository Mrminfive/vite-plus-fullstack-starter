# apps/web/AGENTS.md

## 目录结构与职责边界

> 禁止新建全局横向 `src/routes/`、`src/components/`、`src/stores/`；业务页面、路由与状态均按 Feature 垂直内聚。

```text
apps/web/
├── components.json                      # shadcn/ui 配置（Tailwind CSS v4，指向 @/shared/components/ui）
├── docs/                                # 前端设计文档（ARCHITECTURE.md、DESIGN.md、features/*.md）
├── vite.config.ts                       # React + Tailwind v4 插件、@ 别名、/api 同源代理与 Vitest(jsdom) 配置
└── src/
    ├── main.tsx                         # React 根挂载入口
    ├── styles.css                       # 全局基础样式
    ├── app/                             # 极薄应用装配壳；仅允许导入 features/*/public.ts、state.ts 与 shared/*
    │   ├── layout.tsx                   # 全局布局壳（导航、UserSwitcher、HealthBadge、ToastViewport）
    │   ├── router.tsx                   # createBrowserRouter 组合各 Feature 导出的路由表
    │   ├── providers.tsx                # QueryClientProvider + RouterProvider 装配
    │   └── query-client.ts              # QueryClient 工厂
    ├── shared/                          # 应用级全局公共层；严格领域无关，禁止反向导入 features/* 或 app/*
    │   ├── api/
    │   │   └── http-client.ts           # 统一 HTTP 传输层与 ApiErrorSchema 解析
    │   ├── components/                  # 全局无业务 UI（ui/ 存放 shadcn/ui 原语，其余放 empty-state.tsx 等）
    │   ├── utils/                       # 按主题命名的纯工具函数（如 cn.ts、format-date.ts；禁止建 misc.ts）
    │   ├── stores/                      # 全站基础设施客户端 Store（如 toast.ts；禁碰 Query/HTTP，须注册 reset）
    │   └── session/
    │       └── reset.ts                 # 登出/切账号原子清理注册表（取消请求 + 清缓存 + 重置全部 Store）
    ├── test/
    │   └── setup.ts                     # Testing Library 清理 + afterEach 自动 resetAllClientStores()
    └── features/
        └── <feature>/                   # 独立垂直业务切片（参照 auth/、health/、tasks/）
            ├── api/
            │   ├── queries.ts           # queryKey 工厂 + queryOptions()；禁止反向导入 ../store 或 ../components/*
            │   └── mutations.ts         # useMutation + 精准 invalidateQueries / resetSessionState
            ├── store.ts                 # 本 Feature 私有客户端 UI 状态；仅导原子 selector + actions，禁导裸 use*Store
            ├── state.ts                 # 可选：跨模块只读 selector 出口（与 public.ts 拆开，防止 Store <-> UI 循环依赖）
            ├── hooks/                   # 本 Feature 自定义 Hook（跨模块复用须经 public.ts 再导出）
            ├── components/              # 本 Feature 业务页面与子组件（kebab-case）；禁止直连 http-client
            ├── routes.tsx               # 本 Feature 自持的 React Router RouteObject 工厂（含 loader 预取与 HydrateFallback）
            ├── public.ts                # 唯一对外组件/Hook/queries/路由公开入口（禁止全量 re-export store.ts）
            └── __tests__/
                └── *.test.ts(x)         # Store 单测与 createMemoryRouter + MSW 集成测试
```

## 新增前端 Feature 标准步骤

1. 确认 `packages/contracts/src/<name>.ts` 契约已就绪。
2. 新建 `src/features/<name>/`，按需补齐 `api/queries.ts`、`api/mutations.ts`、`store.ts`、`components/*.tsx`、`routes.tsx`、`public.ts`（需跨模块读只读 UI 态时另建 `state.ts`）。
3. 在 `src/app/router.tsx` 通过 `...create<Name>Routes(queryClient)` 挂载，并在 `src/app/layout.tsx` 补齐导航入口（如需）。

## 前端状态与 API 硬边界

- **划分状态归属时**，严格遵守四象限：服务端数据归 TanStack Query；URL 筛选/分页归 React Router `useSearchParams`；跨组件客户端 UI 态归 Zustand；单组件局部态归 `useState`。禁止在 `useEffect` 中将 `useQuery` 数据同步进 Zustand。
- **使用 TanStack Query v5.108+ 时**，路由 `loader` 预取使用 `queryClient.query({ ...opts, staleTime: 'static' })`，主动重拉使用 `queryClient.query(opts)`；禁止使用已弃用的 `ensureQueryData` / `fetchQuery`。
- **使用 React 19 事件类型时**，表单提交回调使用 `SubmitEvent<HTMLFormElement>`，禁止使用已弃用的 `FormEvent`。
- **跨 Feature 消费能力时**，仅允许导入对方 `features/<other>/public.ts` 或 `state.ts`。
- **编写前端集成测试时**，用 `createMemoryRouter` + MSW 在网络边界拦截，禁止直接 Mock `useQuery`；测试 `QueryClient` 不要设 `gcTime: 0`（会破坏路由 `loader` 到组件挂载的缓存交接）。
- **新增通用基础 UI 组件时**，优先在 `apps/web` 目录通过 `npx shadcn@latest add <component>` 引入至 `src/shared/components/ui/`，复用语义化 Tailwind CSS 变量，不重复手写基础样式。
- **处理登出或切换账号时**，必须调用 `await resetSessionState(queryClient)` 原子清理双缓存。

**完成条件：**前端改动完成后须通过 `vp check`、`vp -C apps/web test run` 与 `vp -C apps/web build`。
