# 后端功能设计：Tasks

## 1. 数据归属

- **PostgreSQL Schema**：`tasks`（表定义见 `apps/api/src/features/tasks/db/schema.ts`）。
- **表结构要点**（`tasks.items`）：
  - `id`（UUID 主键）、`title`、`status`（`todo` | `in_progress` | `done`）
  - `created_by_user_id`（UUID，仅引用值，无跨 Schema 外键）
  - `idempotency_key`（唯一索引，用于创建接口原子幂等）
  - `created_at`、`updated_at`（带时区时间戳）

## 2. 接口契约（前缀 `/api/v1/tasks`）

| 方法与路径    | 鉴权              | 入参 / 响应契约（`@repo/contracts/tasks`）                                    | 行为要点                                                                                                  |
| :------------ | :---------------- | :---------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- |
| `GET /`       | 公开可读          | Query: `TaskListSearchSchema`；200: `TaskListResponseSchema`                  | 按 `status` 与 `q` 过滤，经 `authFacade.getUsersByIds` 批量补全 `createdByName`                           |
| `POST /`      | `app.requireAuth` | Body: `CreateTaskBodySchema`；201/200: `TaskSchema`                           | 单事务写入任务并追加 `tasks.created` Outbox 事件；重复 `idempotencyKey` 返回已有记录（200）且不重复发事件 |
| `PATCH /:id`  | `app.requireAuth` | Params: `TaskIdParamsSchema`；Body: `UpdateTaskBodySchema`；200: `TaskSchema` | 更新字段；状态切为 `done` 时同事务追加 `tasks.completed` Outbox 事件；不存在返回 404                      |
| `DELETE /:id` | `app.requireAuth` | Params: `TaskIdParamsSchema`；204                                             | 删除记录；不存在返回标准 404 `ApiErrorSchema`                                                             |

## 3. 验证覆盖

`apps/api/src/features/tasks/__tests__/routes.test.ts` 使用 PGlite 真实 PostgreSQL 引擎覆盖：未登录写接口 401 拦截、创建与幂等重试、批量作者补全、Outbox 事务事件落库、无效入参 400、重复删除 404 与 OpenAPI 合法性。
