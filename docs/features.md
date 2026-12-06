# 全仓功能总览

本文档汇总跨端业务能力地图与核心端到端流程；单个功能的接口细节、数据表结构与界面交互分别维护在 `apps/api/docs/features/` 与 `apps/web/docs/features/`。

## 功能域矩阵

| 功能域   | 目标与职责概述                                                         | 契约定义                           | 后端文档                                                              | 前端文档                                                              |
| :------- | :--------------------------------------------------------------------- | :--------------------------------- | :-------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| `health` | 提供服务存活状态与当前数据库引擎标识                                   | `packages/contracts/src/health.ts` | 见 `apps/api/src/features/health/`                                    | 见 `apps/web/src/features/health/`                                    |
| `auth`   | 提供多账号切换、会话状态查询、HttpOnly Cookie 鉴权与跨模块用户摘要能力 | `packages/contracts/src/auth.ts`   | [apps/api/docs/architecture.md](../apps/api/docs/architecture.md)     | [apps/web/docs/architecture.md](../apps/web/docs/architecture.md)     |
| `tasks`  | 提供任务增删改查、状态流转、URL 条件筛选、写幂等去重与领域事件落库     | `packages/contracts/src/tasks.ts`  | [apps/api/docs/features/tasks.md](../apps/api/docs/features/tasks.md) | [apps/web/docs/features/tasks.md](../apps/web/docs/features/tasks.md) |

## 核心端到端主链路

1. **身份切换与会话隔离**：用户在顶部切换示例账号 → 后端签发 `HttpOnly` Cookie → 前端原子清空全部服务端缓存与客户端 UI 状态并拉取新会话。
2. **任务协作闭环**：用户进入 `/tasks`（路由预取列表并同步 URL 筛选参数）→ 鉴权后创建或更新任务 → 后端在单事务内写业务表并落库 Outbox 事件，同时通过 `authFacade` 批量补全作者信息 → 前端失效重拉并触发全局 Toast 反馈。
