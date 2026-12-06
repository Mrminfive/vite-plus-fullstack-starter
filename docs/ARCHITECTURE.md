# 系统架构设计（ARCHITECTURE）

本仓库是一个基于 **Vite+（`vp`）** 的 TypeScript 7 全栈 Monorepo，按业务 Feature 做全链路垂直分治（Modular Monolith）。本文档只写仓库级的包拓扑、跨端边界与全局取舍；各子包内部机制分别维护在对应子包的 `docs/ARCHITECTURE.md`。

## 包拓扑与单向依赖

```mermaid
flowchart TB
  WEB["apps/web（前端应用）"]
  API["apps/api（后端服务）"]
  CONTRACTS["packages/contracts（跨端契约真相源）"]
  DB["packages/db（数据库与 Outbox 底座）"]
  ENV["packages/env（环境变量校验）"]

  WEB --> CONTRACTS
  WEB --> ENV
  API --> CONTRACTS
  API --> DB
  API --> ENV
  WEB -- "同源 HTTP /api/v1" --> API
```

- **唯一依赖方向**：`apps/* → packages/*`，应用间严禁互相导入。
- **静态围栏（`tooling/lint/boundaries.ts`）**：跨包、跨层与跨 Feature 的导入限制由根 `vite.config.ts` 驱动 `vp lint` 自动扫描执行，而非依赖人工 Review。
- **工具链统一（`vite.config.ts`）**：格式化（`vp fmt`）、静态与类型检查（`vp check`）、单测（`vp test`）、库/服务端打包（`vp pack`）、脚本热运行（`vpx`）、任务缓存（`vp run`）与 Git Hooks（`.vite-hooks/`）全部收口于 `vite-plus`。

## 全局关键架构决策

- **全栈垂直分治 + 模块化单体**：相比横向分层（全局 `controllers/`、`components/`、`utils/`），垂直切片将单个需求的改动半径收敛在同名 Feature 目录内；相比早期拆微服务，单仓模块化单体保留了原子跨包重构能力，同时通过独立 PG Schema 与公开 Facade 预留未来拆服务接缝。
- **Schema-First 跨端契约**：所有跨网络接口、错误信封与 URL 查询参数唯一定义于 `packages/contracts`，改字段时 `vp check` 立即在编译期标红双端调用方，同时保留标准 REST / OpenAPI 边界。
- **同源通信优先**：开发态由 `apps/web` 代理 `/api` 至后端，生产态推荐网关同源转发，避免 CORS 复杂度并直接支持 `HttpOnly` + `SameSite=Lax` 会话 Cookie。

## 子包架构设计

- 跨端契约层：[packages/contracts/docs/ARCHITECTURE.md](../packages/contracts/docs/ARCHITECTURE.md)
- 后端架构：[apps/api/docs/ARCHITECTURE.md](../apps/api/docs/ARCHITECTURE.md)
- 前端架构：[apps/web/docs/ARCHITECTURE.md](../apps/web/docs/ARCHITECTURE.md)
- 前端交互与体验设计：[apps/web/docs/DESIGN.md](../apps/web/docs/DESIGN.md)
