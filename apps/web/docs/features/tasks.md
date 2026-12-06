# 前端功能规格：Tasks

对应实现：`apps/web/src/features/tasks/`；对应测试：`apps/web/src/features/tasks/__tests__/store.test.ts`、`tasks-page.test.tsx`。

## 路由与 URL 筛选（`routes.tsx`）

- 挂载路径为 `/tasks`，由 `createTasksRoutes(queryClient)` 暴露给 `app/router.tsx`。
- 状态（`status`）与标题搜索（`q`）直接读写 React Router `useSearchParams`，并经 `@repo/contracts/tasks` 的 `TaskListSearchSchema` 容错解析；筛选变化时以 `replace: true` 同步至 URL，不污染历史回退栈且支持刷新保持与分享。
- 路由 `loader` 在进入页面前通过 `queryClient.query({ ...tasksQueries.list(filters), staleTime: 'static' })` 预取当前筛选条件对应的列表。

## 页面交互与状态联动（`tasks-page.tsx`）

- **登录态感知**：通过 `../../auth/public` 的 `useCurrentUser()` 读取当前用户。未登录时，新增输入框、添加按钮、状态切换按钮与删除按钮全部置灰禁用，头部与空状态文案同步提示先在右上角切换示例账号。
- **新建任务**：输入框草稿存于 `store.ts`（`draftTitle`）；纯空白内容提交在前端直接忽略；提交成功清空草稿、失效 `tasksKeys.lists()` 触发列表重拉，并向全局 `shared/stores/toast.ts` 推送成功通知；失败则推送错误通知。
- **状态流转与删除**：点击任务行状态按钮按 `todo → in_progress → done → todo` 循环更新；点击 `Delete` 删除并在成功后推送通知。每条任务下方降噪展示 `by <createdByName> · <格式化时间>`。
- **跨模块选中计数**：勾选列表项更新 `store.ts` 的 `selectedIds`；存在勾选项时头部显示 `Clear selection (N)`，同时经 `state.ts` 暴露的 `useSelectedTaskCount()` 驱动顶栏导航显示 `Tasks (N)`。切号或登出时自动清零。
