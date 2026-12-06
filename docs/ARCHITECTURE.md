# 系统架构设计（ARCHITECTURE）

全仓基于 Vite+ 统一工具链与模块化单体形态，按业务域垂直分治；面向 AI Agent 与人类共治的架构设计思路及核心取舍见 [架构设计思路与核心取舍](./ARCHITECTURE_RATIONALE.md)，各子包内部机制维护在对应子包的架构设计文档中。

## 包拓扑与单向依赖

```mermaid
flowchart TB
  WEBSITE["官网与文档站（独立静态站点）"]
  WEB["前端应用"]
  API["后端服务"]
  CONTRACTS["跨端契约层"]
  DB["数据库与 Outbox 底座"]
  ENV["环境变量校验层"]

  WEB --> CONTRACTS
  WEB --> ENV
  API --> CONTRACTS
  API --> DB
  API --> ENV
  WEB -- "同源 HTTP 接口" --> API
```

- **单向依赖**：上层应用仅允许依赖共享基础包，应用之间严禁互相导入。
- **静态围栏执行**：跨包、跨层与跨业务域的导入禁令由编译器包根约束与根目录 Lint 围栏共同拦截，并配有正反例回归测试守住门禁有效性，不依赖人工评审兜底。
- **单一工具链收口**：格式化、静态与类型检查、测试、构建打包、脚本热运行、任务缓存与提交钩子全部统一在 Vite+，消除多工具配置漂移。

## 仓库级架构决策

- **全栈垂直分治 + 模块化单体**：相比按技术层横向平铺，垂直切片将单个需求的阅读与修改半径收敛在同名业务域内；相比早期拆微服务，单仓模块化单体保留了跨端原子重构效率，同时通过独立数据库命名空间与显式公开边界为后续拆服务预留接缝。
- **契约先行（Schema-First）**：所有跨网络请求、响应、错误信封与浏览器查询参数唯一收口于跨端契约层，单点变更即可在编译期联动校验双端，同时保留标准 REST 与 OpenAPI 开放边界。
- **同源通信优先**：开发态经前端代理转发接口，生产态由网关同源转发，避免跨域配置复杂度并原生支持 HttpOnly 会话 Cookie。
- **三层测试金字塔**：单包/单模块单元测试与切片集成测试就近随业务域共置；跨业务域的应用级集成测试归属各应用独立集成目录；跨前后端的真实浏览器端到端集成测试（基于 Playwright 动态分配独立端口拉起嵌入式 PostgreSQL 后端与前端代理，支持多工作区并发验收）收口于仓库根独立端到端套件，与秒级日常验收解耦。

## 子包架构文档

- 跨端契约层：[packages/contracts/docs/ARCHITECTURE.md](../packages/contracts/docs/ARCHITECTURE.md)
- 后端架构：[apps/server/docs/ARCHITECTURE.md](../apps/server/docs/ARCHITECTURE.md)
- 前端架构：[apps/web/docs/ARCHITECTURE.md](../apps/web/docs/ARCHITECTURE.md)
- 前端体验与视觉设计：[apps/web/docs/DESIGN.md](../apps/web/docs/DESIGN.md)
- 官网与文档站架构与体验：[apps/website/docs/ARCHITECTURE.md](../apps/website/docs/ARCHITECTURE.md)、[apps/website/docs/DESIGN.md](../apps/website/docs/DESIGN.md)
