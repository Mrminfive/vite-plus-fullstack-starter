# 前端架构说明（apps/web）

前端基于 **React 19 + React Router（Data Router）+ TanStack Query + Zustand**，采用“单向分层 + Feature 垂直闭环”架构。

## 1. 三层单向依赖

```text
app/ (路由装配与全局壳)
  ↓ 仅允许导入 public.ts / state.ts
features/<name>/ (自包含路由、Query、Store、UI)
  ↓ 仅允许同层互调对方 public.ts / state.ts
shared/ (严格领域无关的全局组件、工具、基础设施 Store 与 HTTP 底座)
```

## 2. 状态归属四象限

| 状态类型             | 唯一归属                                      | 反模式禁令                                                     |
| :------------------- | :-------------------------------------------- | :------------------------------------------------------------- |
| 服务端数据           | TanStack Query（`features/*/api/queries.ts`） | 禁止在 `useEffect` 中把 `useQuery` 数据写入 Zustand            |
| URL 筛选/分页状态    | React Router `useSearchParams`                | 禁止放进 Zustand（避免刷新丢状态、链接不可分享）               |
| 跨组件客户端 UI 状态 | Feature `store.ts` 或全局 `shared/stores/*`   | 禁止导出裸 `use*Store`；必须导出原子 selector 与稳定 `actions` |
| 单组件局部状态       | `useState` / 表单局部态                       | 禁止无必要上提至全局 Store                                     |

## 3. 跨 Feature 双公开入口与会话清理

- **`public.ts` vs `state.ts`**：`public.ts` 暴露 UI 组件、公开 Hook、Query Options 与路由工厂；跨模块仅需读取响应式状态时通过 `state.ts` 暴露只读 selector，避免 UI 与 Store 形成循环依赖。
- **原子会话清理**：所有 Zustand Store 均需向 `shared/session/reset.ts` 注册重置函数；切账号或登出时调用 `resetSessionState(queryClient)`，先 `cancelQueries()` 再 `clear()` 并同步重置全部客户端 Store。

## 4. 测试策略

- Store 逻辑用 `renderHook` 跑纯单测，`src/test/setup.ts` 在 `afterEach` 自动执行 `resetAllClientStores()` 防止串味；
- 页面与路由集成测试用 `createMemoryRouter` + MSW 在网络边界拦截真实请求，不直接 Mock `useQuery`。
