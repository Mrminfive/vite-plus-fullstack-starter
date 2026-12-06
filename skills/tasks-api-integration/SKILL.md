---
name: tasks-api-integration
description: 指导外部调用方或 Agent 集成当前系统的 Tasks 与 Auth HTTP 接口（含会话鉴权、幂等键重试与标准错误信封解析）。当需要对接本服务 API 时使用；仅修改本仓库内部实现时不触发。
---

# 对接 Tasks 与 Auth HTTP API

本 Skill 面向外部集成方，说明如何安全调用当前服务暴露的 REST API（基路径 `/api/v1`）。

## 1. 认证、授权与探活

- 公开只读接口：`GET /api/v1/health/live`（进程存活）、`GET /api/v1/health/ready`（数据库就绪，兼容 `GET /api/v1/health`）、`GET /api/v1/auth/session`、`GET /api/v1/tasks`。
- 受保护写接口（`POST/PATCH/DELETE /api/v1/tasks`）必须携带有效身份：
  - 浏览器同源环境：先调用 `POST /api/v1/auth/switch-user` 获取 `HttpOnly` 会话 Cookie；
  - 脚本或测试调用：在请求头附加合法用户 UUID 的 `x-demo-user-id`（生产环境默认关闭 Demo 认证）。
- 未认证写请求固定返回 `401 UNAUTHORIZED`；更新或删除任务实行资源级授权（创建者本人或 `admin` 角色可操作，否则返回 `403 FORBIDDEN`）。
- 服务端透传并回写 `x-request-id` 请求追踪头，超频调用返回 `429 TOO_MANY_REQUESTS`。

## 2. 幂等创建与有界分页筛选

- **幂等创建任务**：调用 `POST /api/v1/tasks` 时建议通过标准请求头 `Idempotency-Key`（或请求体 `idempotencyKey`，请求头优先，1..128 字符）传入客户端生成的唯一键；幂等键按当前认证用户隔离。首次创建返回 `201`，同一用户携带相同键与相同载荷重试时返回已有记录（`200`）且不会产生重复数据或重复领域事件；若携带相同键但请求载荷不同则返回 `409 CONFLICT`。
- **条件查询与分页**：`GET /api/v1/tasks` 支持 `status`（`todo` | `in_progress` | `done`）、`q`（标题关键词）、`limit`（1..100，默认 20）与 `offset`（>=0，默认 0）组合查询，返回 `{ items, total, limit, offset, hasMore }`。

## 3. 错误处理契约

所有非 2xx 响应均遵循统一 JSON 错误结构：`{ code, message, requestId, details? }`。调用方应按 `code`（`VALIDATION_ERROR`、`UNAUTHORIZED`、`FORBIDDEN`、`NOT_FOUND`、`CONFLICT`、`TOO_MANY_REQUESTS`、`SERVICE_UNAVAILABLE`、`INTERNAL_ERROR`）分流处理，并在排障日志中保留 `requestId`。

**完成条件：**调用方已验证正常路径、401 未认证处理、幂等重试与标准错误信封解析。
