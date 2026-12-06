# apps/web/AGENTS.md

## 目录结构与职责边界

禁止新建全局横向 `src/routes/`、`src/components/`、`src/stores/`；业务页面、路由与状态按 Feature 垂直内聚：

```text
apps/web/
├── components.json                      # shadcn/ui 配置（Tailwind CSS v4，指向 @/shared/components/ui）
├── docs/                                # 前端设计文档（ARCHITECTURE.md、DESIGN.md、features/*.md）
├── vite.config.ts                       # React + Tailwind v4 插件、@ 别名、/api 代理（支持 API_PROXY_TARGET）与 vp test (jsdom) 配置
├── src/
│   ├── main.tsx                         # React 根挂载入口
│   ├── styles.css                       # Tailwind v4 与 shadcn 语义色令牌
│   ├── app/                             # 极薄应用装配壳；仅允许导入 features/*/public.ts、state.ts 与 shared/*
│   │   ├── layout.tsx                   # 全局顶栏与主容器布局壳
│   │   ├── router.tsx                   # createBrowserRouter 组合各 Feature 导出的路由表与全局 ErrorBoundary
│   │   ├── providers.tsx                # QueryClientProvider + RouterProvider 装配
│   │   └── query-client.ts              # QueryClient 工厂
│   ├── shared/                          # 应用级全局公共层；严格领域无关，禁止导入 features/* 或 app/*
│   │   ├── api/
│   │   │   └── http-client.ts           # 统一 HTTP 传输层、credentials 策略与 ApiErrorSchema 解析
│   │   ├── components/                  # 全局无业务 UI（ui/ 为 shadcn/ui 原语，其余放 empty-state.tsx、route-error-fallback.tsx、toast-viewport.tsx）
│   │   ├── utils/                       # 按主题命名的纯工具函数（cn.ts、format-date.ts；禁止建 misc.ts）
│   │   ├── stores/                      # 全站基础设施客户端 Store（toast.ts；禁碰 Query/HTTP，须注册 reset）
│   │   ├── session/
│   │   │   └── reset.ts                 # 登出/切号原子清理注册表（取消请求 + 清非活跃缓存 + 重置 Store + 重拉活跃查询）
│   │   └── __tests__/                   # shared 模块单元测试（如 toast.test.ts）
│   ├── test/
│   │   ├── setup.ts                     # Testing Library 清理 + afterEach 自动 resetAllClientStores()
│   │   └── mock-api.ts                  # 跨 Feature 共享的有状态 MSW 替身工厂
│   └── features/
│       └── <feature>/                   # 独立垂直业务切片（参照 auth/、health/、tasks/）
│           ├── api/
│           │   ├── queries.ts           # 应用数据层：queryKey 工厂 + queryOptions()；禁导 store/stores/components
│           │   └── mutations.ts         # 应用数据层：useMutation + 精准 invalidateQueries / resetSessionState
│           ├── store.ts                 # 视图交互态（复杂后可拆 stores/**）：私有客户端 UI 状态；仅导原子 selector + actions
│           ├── state.ts                 # 可选：跨模块只读视图状态出口（与 public.ts 拆开防循环依赖）
│           ├── hooks/                   # 编排/视图模型层（ViewModel）：组合 api/、store、Toast；禁导 components/
│           ├── components/              # 纯视图层（Presentation）：仅收 Props 或调 feature hooks/；禁导 TanStack Query / api/ / http-client
│           ├── routes.tsx               # 本 Feature 自持的 React Router RouteObject 工厂（loader 预取 + lazy 懒加载）
│           ├── public.ts                # 唯一对外出口（禁止全量 re-export store.ts 或静态重导懒加载视图）
│           └── __tests__/
│               └── *.test.ts(x)         # Store 单测、纯视图单测与 Feature 切片集成测试
└── tests/
    └── integration/                     # 跨 Feature 应用级集成测试（挂载 RootLayout + 路由 + MSW）
```

## 前端硬边界

- **分离应用数据流与视图数据流时**，服务端读写归 `api/`，跨组件 UI 态归 `store.ts`，二者仅在 `hooks/`（编排/ViewModel）中汇聚；`components/**` 严禁直接导入 `@tanstack/react-query`、`../api/*` 或 `shared/api/*`，`hooks/**` 严禁反向导入 `../components/*`。
- **划分状态归属时**，服务端数据归 TanStack Query，URL 筛选/分页归 React Router `useSearchParams`，跨组件客户端 UI 态归 Zustand，单组件局部交互态（如输入防抖）归 `useState`；禁止在 `useEffect` 中将 `useQuery` 数据同步进 Zustand。
- **使用 TanStack Query 或 React 19 事件类型时**，路由预取用 `queryClient.query({ ...opts, staleTime: 'static' })`，主动重拉用 `queryClient.query(opts)`，表单提交用 `SubmitEvent<HTMLFormElement>`（避免触发 `typescript/no-deprecated`）。
- **跨 Feature 消费能力时**，仅允许导入对方 `features/<other>/public.ts` 或 `state.ts`。
- **新增通用基础 UI 组件时**，优先在 `apps/web` 通过 `npx shadcn@latest add <component>` 引入至 `src/shared/components/ui/`，复用语义化 Tailwind 变量。
- **编写前端测试时**，纯视图组件直接传 Props 做无网络单测；单切片与应用级集成测试通过 `createMemoryRouter` + MSW（复用 `src/test/mock-api.ts`）在网络边界拦截，禁止直接 Mock `useQuery`；测试 `QueryClient` 不设 `gcTime: 0`（会破坏路由 `loader` 到组件挂载的缓存交接）。
- **处理登出或切换账号时**，调用 `await resetSessionState(queryClient)` 原子清理双缓存。

**完成条件：**前端改动完成后通过 `vp check`、`vp -C apps/web test run` 与 `vp -C apps/web build`。
