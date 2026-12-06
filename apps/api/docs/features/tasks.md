# 后端功能规格：Tasks

对应实现：`apps/api/src/features/tasks/`；对应测试：`apps/api/src/features/tasks/__tests__/routes.test.ts`。

## 数据模型与领域约束

任务数据独占 PostgreSQL `tasks.items` 表：

- `title`：去首尾空白后 `1..120` 字符。
- `status`：`todo`（默认）| `in_progress` | `done`。
- `created_by_user_id`：创建者 UUID，仅存引用值不建跨 Schema 外键；响应体经 `authFacade` 补全 `createdByName`（作者缺失时兜底为 `Unknown user`）。
- `idempotency_key`：可选唯一键（`1..128` 字符），约束重放创建请求不产生重复行。

## 接口行为（`/api/v1/tasks`）

- **`GET /`**（公开可读）：按 `created_at DESC` 返回任务列表与 `total`。支持 `status` 精确筛选与 `q` 大小写不敏感模糊匹配（`ILIKE`）；单次列表查询仅触发一次 `authFacade.getUsersByIds` 批量补全作者。
- **`POST /`**（需 `app.requireAuth`）：
  - 在单个 PostgreSQL 事务中插入任务，并以 `onConflictDoNothing({ target: idempotencyKey })` 实现并发安全的原子幂等；
  - 首次创建返回 `201`，并在同一事务中向 `shared.outbox_events` 写入 `tasks.created` 事件；
  - 命中重复 `idempotencyKey` 时返回已有记录（`200`），**不重复写入 Outbox 事件**；
  - 非法入参（如纯空白标题）返回 `400 VALIDATION_ERROR`，未登录返回 `401 UNAUTHORIZED`。
- **`PATCH /:id`**（需 `app.requireAuth`）：按需更新 `title` / `status` 并刷新 `updated_at`；当 `status` 变为 `done` 时在同一事务内写入 `tasks.completed` Outbox 事件；ID 不存在返回 `404 NOT_FOUND`。
- **`DELETE /:id`**（需 `app.requireAuth`）：删除指定任务并返回 `204`；目标不存在或重复删除返回 `404 NOT_FOUND`。

## 契约与回归验证

测试套件基于 PGlite 真实 PostgreSQL 引擎验证：未登录写接口 401 拦截、创建与幂等重试（同时断言 `shared.outbox_events` 仅 1 条记录）、筛选与批量作者补全、`done` 状态触发 `tasks.completed` 事件、400/404 错误信封与 `app.swagger()` 合法输出。
