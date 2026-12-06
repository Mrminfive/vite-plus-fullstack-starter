# 后端功能规格：Auth

对应实现：`apps/api/src/features/auth/`、`apps/api/src/plugins/auth.ts`；对应测试：`apps/api/src/features/auth/__tests__/routes.test.ts`。

## 身份解析与鉴权门禁

每个请求进入 `onRequest` 钩子时，优先读取请求头 `x-demo-user-id`，其次读取 Cookie `demo_uid`。值必须通过 `z.uuid()` 校验并在 `auth.users` 中查得对应记录，才会挂载至 `request.actor`；缺失、格式非法或用户不存在均视为未登录（`request.actor = null`），不抛出异常。

挂载了 `preHandler: [app.requireAuth]` 的接口在 `request.actor === null` 时立即拒绝，返回 `401` 与 `code: 'UNAUTHORIZED'`。

## 会话管理接口（`/api/v1/auth`）

- **`GET /session`**：返回当前 `user`（未登录为 `null`）与 `availableDemoUsers`（内置两个示例账号：Alice [admin]、Bob [member]，由 `AUTH_BOOTSTRAP_SQL` 幂等初始化）。
- **`POST /switch-user`**：校验 `userId` 存在后签发 `demo_uid=<id>; Path=/; HttpOnly; SameSite=Lax` Cookie 并返回用户摘要；`userId` 不存在时返回 `404 NOT_FOUND`。
- **`POST /logout`**：写入 `Max-Age=0` 清除 `demo_uid` Cookie 并返回 `204`。

## 跨模块公开能力（`public.ts`）

`createAuthFacade(db)` 向其他后端 Feature 暴露：

- `getUserById(id)`：按 ID 查询单个用户摘要，不存在返回 `null`。
- `getUsersByIds(ids)`：自动去重后使用单条 `IN (...)` 查询返回 `Map<string, UserSummary>`，空数组直接返回空 Map 不触发查询。
