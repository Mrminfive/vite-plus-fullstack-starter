# 仓库总体架构

本仓库采用 **Vite+ 统一工具链 + 全栈 Feature 垂直分治（Modular Monolith）** 结构。本文档仅描述仓库级包依赖关系与协作原则；各子包内部架构与实现细节由对应子包的 `docs/` 维护。

## 1. 包依赖拓扑（单向 DAG）

```mermaid
flowchart TB
  WEB["apps/web<br/>前端应用"]
  API["apps/api<br/>后端服务"]
  CONTRACTS["packages/contracts<br/>跨端契约与错误码"]
  DB["packages/db<br/>数据库连接与 Outbox 底座"]
  ENV["packages/env<br/>环境变量校验"]

  WEB --> CONTRACTS
  WEB --> ENV
  API --> CONTRACTS
  API --> DB
  API --> ENV
  WEB -- "同源 HTTP /api/v1" --> API
```

- **单向依赖**：`apps/*` 仅依赖 `packages/*`，应用间严禁互相导入；前后端通过 `packages/contracts` 共享通信契约。
- **边界强制执行**：跨包、跨层与跨 Feature 的导入限制由根目录 `tooling/lint/boundaries.ts` 通过 Oxlint 静态强制校验，不依赖人工 Code Review。
- **工具链收口**：格式化、Lint、类型检查、任务缓存、打包与 Git Hooks 统一收口于根目录 `vite.config.ts`。

## 2. 文档分层导航

| 主题                                             | 权威文档位置                                                                        |
| :----------------------------------------------- | :---------------------------------------------------------------------------------- |
| 全仓业务能力总览                                 | [docs/features.md](./features.md)                                                   |
| 跨端契约编写与演进规范                           | [packages/contracts/docs/conventions.md](../packages/contracts/docs/conventions.md) |
| 后端架构（Fastify、PG 隔离、Outbox）             | [apps/api/docs/architecture.md](../apps/api/docs/architecture.md)                   |
| 前端架构（状态分治、shared 层、跨 Feature 出口） | [apps/web/docs/architecture.md](../apps/web/docs/architecture.md)                   |
| 前端 UI/UX 设计规范                              | [apps/web/docs/ui-ux.md](../apps/web/docs/ui-ux.md)                                 |
