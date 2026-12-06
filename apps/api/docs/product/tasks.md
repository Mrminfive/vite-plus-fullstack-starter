# 后端产品与领域设计：Tasks

> 本文档定义 `tasks` 领域在服务端的业务对象、状态规则、权限约束、异常语义与验收标准。

## 1. 核心业务对象与状态规则

- **核心实体：`Task`**（归属 PostgreSQL `tasks.items`）
  - `title`：必填，去除首尾空白后长度 `1..120` 字符。
  - `status`：枚举 `todo`（待办）| `in_progress`（进行中）| `done`（已完成），新建默认 `todo`。
  - `createdByUserId`：创建者用户 ID（不可变）；对外返回时同步附带 `createdByName`。
  - `idempotencyKey`：可选幂等键（长度 `1..128`，全局唯一），用于防止客户端重试造成重复创建。
- **状态流转**：支持在 `todo`、`in_progress`、`done` 之间合法更新；当状态更新为 `done` 时视为触发一次任务完成领域事实。

## 2. 权限与业务规则

| 操作                                   | 权限要求                        | 业务规则                                                                                                                       |
| :------------------------------------- | :------------------------------ | :----------------------------------------------------------------------------------------------------------------------------- |
| 查询列表（`GET /api/v1/tasks`）        | 公开可读                        | 按创建时间倒序返回；支持按 `status` 精确筛选与 `q` 标题模糊匹配；批量补全作者展示名，若作者记录不存在则兜底显示 `Unknown user` |
| 创建任务（`POST /api/v1/tasks`）       | 必须已登录（`app.requireAuth`） | 创建者取自当前认证会话 `request.actor.id`（忽略任何客户端伪造字段）；同事务记录 `tasks.created` 领域事件                       |
| 更新任务（`PATCH /api/v1/tasks/:id`）  | 必须已登录                      | 局部更新 `title` / `status` 并刷新 `updatedAt`；状态切为 `done` 时同事务记录 `tasks.completed` 领域事件                        |
| 删除任务（`DELETE /api/v1/tasks/:id`） | 必须已登录                      | 物理删除对应记录并返回 `204`                                                                                                   |

## 3. 异常语义与幂等边界

- **未登录写操作**：返回 `401` + `code: 'UNAUTHORIZED'`。
- **参数不合法**（如空标题、非法 UUID、超长文本）：返回 `400` + `code: 'VALIDATION_ERROR'`，附带字段级 `issues`。
- **目标不存在**（更新或删除不存在的 `id`）：返回 `404` + `code: 'NOT_FOUND'`。
- **幂等重试**：携带已存在的 `idempotencyKey` 再次调用创建接口时，不报错、不新建记录、**不重复写入 `tasks.created` Outbox 事件**，直接返回原任务（状态码 `200`；首次创建返回 `201`）。

## 4. 验收标准

- 未登录调用 `POST/PATCH/DELETE` 必返 `401` 标准错误信封；
- 携带同一 `idempotencyKey` 连续创建两次，数据库与 Outbox 表均仅存在 1 条记录；
- 任务列表在多作者场景下能准确返回 `createdByName` 且不出现 N+1 查询；
- 状态更新为 `done` 后，同一事务内可在 `shared.outbox_events` 观测到 `tasks.completed` 事件；
- `app.swagger()` 能无报错导出完整 OpenAPI 定义。
