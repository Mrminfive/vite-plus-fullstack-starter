# 全仓功能地图（FEATURES）

本仓库内置一套最小可用的团队任务协作示例，用于端到端验证认证隔离、跨模块协作、幂等写与 URL 驱动状态。为避免大型项目下单一 `FEATURES.md` 膨胀，本文只保留**全局角色、范围边界与端到端旅程总览**，各功能详细规格按包拆分为 `docs/features/<name>.md`。

## 角色与范围

- **访客（未登录）**：只读查看健康状态与任务列表，禁止任何写操作。
- **成员 / 管理员（已登录）**：通过示例账号（Alice / Bob）切换身份，拥有任务创建、状态流转与删除权限，操作记录归属当前会话用户。
- **明确非目标**：当前模板不内置生产级 OAuth/SSO、细粒度 RBAC 权限矩阵、实时 WebSocket 推送或外部队列消费 Worker。

## 端到端核心旅程

1. **查看状态与浏览任务**：进入首页或 `/tasks`，路由预取列表并显示后端健康徽章；访客可按状态与标题筛选，筛选条件实时写入 URL 供刷新或分享。
2. **切换身份与会话隔离**：在顶栏选择示例账号后，后端签发 `HttpOnly` Cookie；前端原子取消在途请求、清空服务端缓存与全部客户端 Store，再拉取新会话。
3. **写操作闭环**：已登录用户创建、流转或删除任务时，后端在单事务内写业务表并记录 Outbox 事件，批量补全作者展示名返回；前端精准失效列表缓存并在右下角弹出轻提示。

## 功能规格索引（按子包拆分）

| 功能域               | 契约来源                           | 后端规格                                                              | 前端规格                                                              |
| :------------------- | :--------------------------------- | :-------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| `auth`（身份与会话） | `packages/contracts/src/auth.ts`   | [apps/api/docs/features/auth.md](../apps/api/docs/features/auth.md)   | [apps/web/docs/features/auth.md](../apps/web/docs/features/auth.md)   |
| `tasks`（任务协作）  | `packages/contracts/src/tasks.ts`  | [apps/api/docs/features/tasks.md](../apps/api/docs/features/tasks.md) | [apps/web/docs/features/tasks.md](../apps/web/docs/features/tasks.md) |
| `health`（服务健康） | `packages/contracts/src/health.ts` | `apps/api/src/features/health/`                                       | `apps/web/src/features/health/`                                       |
