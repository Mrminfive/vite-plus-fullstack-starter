# 前端功能说明：Tasks

## 1. 路由与预取（`src/features/tasks/routes.tsx`）

- 挂载路径：`/tasks`（由 `createTasksRoutes(queryClient)` 暴露给 `src/app/router.tsx`）。
- **URL 驱动筛选**：`status` 与 `q` 直接读写 React Router `useSearchParams`，经 `@repo/contracts/tasks` 的 `TaskListSearchSchema` 兜底解析，支持刷新保持与链接分享。
- **无瀑布预取**：路由 `loader` 调用 `queryClient.query({ ...tasksQueries.list(filters), staleTime: 'static' })` 预加载数据，并配置 `HydrateFallback`。

## 2. 状态与跨模块协作

- **服务端数据**：列表查询与增删改均收口于 `api/queries.ts` 与 `api/mutations.ts`，变更成功后精准失效 `tasksKeys.lists()`。
- **私有客户端态（`store.ts`）**：仅维护输入框草稿 `draftTitle` 与批量勾选列表 `selectedIds`；跨模块只读选中数经 `state.ts` 的 `useSelectedTaskCount()` 暴露给顶栏导航。
- **跨 Feature 与全局能力消费**：
  - 通过 `../../auth/public` 的 `useCurrentUser()` 判断登录状态，未登录时禁用新增/改状态/删除操作；
  - 通过 `shared/stores/toast.ts` 触发创建/删除/失败提示，通过 `shared/components/empty-state.tsx` 渲染空态，通过 `shared/utils/format-date.ts` 格式化创建时间。
