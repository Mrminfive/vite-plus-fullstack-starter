# 前端功能规格：Auth

对应实现：`apps/web/src/features/auth/`；跨模块出口：`apps/web/src/features/auth/public.ts`。

## 账号切换器（`user-switcher.tsx`）

挂载于顶部导航栏右侧，通过 `authQueries.session()` 读取当前登录态与可用示例账号列表：

- 下拉选择任意示例账号（Alice / Bob）时，调用 `POST /api/v1/auth/switch-user`；成功后执行 `resetSessionState(queryClient)` 清空全部查询缓存与客户端 Store，再以 `queryClient.query(authQueries.session())` 拉取新会话，并弹出成功 Toast。
- 选择 `Signed out` 时，调用 `POST /api/v1/auth/logout`，同样触发原子会话清理并弹出 `Signed out` 提示。
- 切换或登出请求进行中禁用下拉框，防止并发切号。

## 跨 Feature 公开能力（`public.ts`）

- `useCurrentUser()`：向其他 Feature（如 `tasks`）提供只读 `{ user, isLoading }`，调用方无需感知 `auth` 内部接口与变更逻辑。
- `UserSwitcher`：供 `app/layout.tsx` 挂载的顶栏身份切换组件。
- `authQueries`：供路由预取或外部按需复用的查询工厂。
