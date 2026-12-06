# 系统架构设计文档

> 本文档记录仓库级架构目标、核心边界与关键技术取舍（ADR 视角）；各子包内部架构设计分别归属对应子包的 `docs/architecture-design.md`，本文不重复展开。

## 1. 架构目标与核心约束

- **分治降维**：随着业务模块从 2 个增长到 20+ 个，单个需求的阅读与改动半径应保持在 $O(1)$（仅打开对应同名 Feature 目录），避免牵一发而动全身。
- **Agent 与人类共友好的确定性护栏**：架构边界不靠口头规范或长篇 Prompt 约束，而通过编译期类型与静态 Lint 规则在秒级自动拦截。
- **低运维复杂度起步，保留演进弹性**：默认单仓库、前后端双部署单元、单 PostgreSQL 实例，不脱离团队规模过早拆微服务，但保持逻辑与数据边界清晰。

## 2. 系统包拓扑与单向依赖约束

```mermaid
flowchart TB
  WEB["apps/web<br/>前端应用"]
  API["apps/api<br/>后端服务"]
  CONTRACTS["packages/contracts<br/>跨端契约真相源"]
  DB["packages/db<br/>数据库与 Outbox 底座"]
  ENV["packages/env<br/>环境变量校验"]

  WEB --> CONTRACTS
  WEB --> ENV
  API --> CONTRACTS
  API --> DB
  API --> ENV
  WEB -- "同源 HTTP /api/v1" --> API
```

- **唯一依赖方向**：`apps/* → packages/*`，应用间严禁互相依赖；跨包与跨 Feature 禁令由根目录 `tooling/lint/boundaries.ts` 经 `vp lint` 自动执行。

## 3. 仓库级关键架构取舍

### 决策 1：全栈垂直分治 + 模块化单体 vs. 横向技术分层 / 微服务

- **选择**：前后端与数据库均按业务 Feature 垂直切片，部署形态保持模块化单体（前后端分离）。
- **依据**：横向分层（全局 `controllers/`、`components/`、`utils/`）在模块增多后会演变为隐式网状耦合；微服务在早期则会引入分布式事务、多仓库发版与联调摩擦。垂直切片兼顾了单仓原子重构速度与清晰边界。
- **代价与演进条件**：跨 Feature 协作必须显式走公开入口（Facade / Outbox / `public.ts`），前期多一层边界约束；当某个 Feature 出现独立扩缩容或独立发布诉求时，可沿既有 Schema 与接口边界低成本拆分为独立服务。

### 决策 2：Schema-First 共享契约（`@repo/contracts`）vs. 各自维护类型 / 强绑定全栈框架

- **选择**：用 `packages/contracts` 的 Zod v4 Schema 作为唯一跨端契约，同时驱动后端校验/响应序列化/OpenAPI 与前端请求/URL 解析。
- **依据**：既获得接近 RPC 框架的端到端编译期联动（改字段时 `vp check` 立即标红双端），又保留标准 REST/OpenAPI 边界，方便后续接入移动端或第三方系统。
- **代价**：前后端共享同一套校验语义，破坏性字段变更须遵守向后兼容演进策略。

### 决策 3：Vite+ 单一工具链 vs. 多工具拼装（ESLint + Prettier + Turborepo + tsx）

- **选择**：以 `vite-plus`（`vp`）统一收口构建、打包、测试、格式化、Lint、任务缓存、脚本执行（`vpx`）与 Git Hooks。
- **依据**：消除多配置文件漂移与慢速反馈闭环；全仓 `vp check` 保持亚秒级，为人类与 AI Agent 提供高频确定性反馈。
- **已知边界**：`vp run` 远程缓存当前仍处实验阶段且仅面向 CI 间共享，若未来团队强依赖跨开发机远程构建缓存，再评估引入专用远端缓存层。

## 4. 跨端运行保障边界

- **同源通信优先**：开发期通过前端代理转发 `/api`，生产期推荐由网关/反代同源转发，规避复杂 CORS 配置并支持 `HttpOnly` + `SameSite=Lax` Cookie。
- **契约向后兼容**：全栈滚动发布存在短暂的新旧版本共存窗口，契约演进遵循 `packages/contracts/docs/architecture-design.md` 中的 Expand-and-Contract 原则。

## 5. 子包架构设计文档索引

- 跨端契约层设计：[packages/contracts/docs/architecture-design.md](../packages/contracts/docs/architecture-design.md)
- 后端架构设计：[apps/api/docs/architecture-design.md](../apps/api/docs/architecture-design.md)
- 前端架构设计：[apps/web/docs/architecture-design.md](../apps/web/docs/architecture-design.md)
