# 系统架构设计（ARCHITECTURE）

本仓库采用基于 Vite+ 统一工具链的全栈 Feature 垂直分治（模块化单体）架构。本文档仅描述仓库级的依赖拓扑、跨端边界与全局技术取舍；各子包内部架构设计分别维护在对应子包的架构文档中。

## 包拓扑与单向依赖

```mermaid
flowchart TB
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

- **唯一依赖方向**：上层应用只能依赖共享基础包，应用之间严禁互相导入。
- **静态围栏强制执行**：跨包、跨层与跨 Feature 的依赖禁令通过根目录统一 Lint 围栏在静态阶段自动拦截，不依赖人工评审兜底。
- **单一工具链收口**：格式化、静态与类型检查、单元测试、构建打包、脚本热运行、任务缓存与提交钩子统一由 Vite+ 承载，避免多工具配置漂移。

## 全局关键架构决策

- **全栈垂直分治 + 模块化单体**：相比按技术层横向平铺，垂直切片将单个需求的阅读与修改半径收敛在同名业务域内；相比过早拆微服务，单仓模块化单体保留了跨端原子重构速度，同时借助独立数据库命名空间与显式公开边界为未来拆服务留出清晰接缝。
- **契约先行（Schema-First）**：所有跨网络请求、响应、错误信封与 URL 查询参数统一收口于跨端契约层，单点变更即可在编译期联动校验前后端，同时保持标准 REST 与 OpenAPI 开放边界。
- **同源通信优先**：开发期通过前端代理转发接口请求，生产期推荐由网关同源转发，避免跨域配置复杂度并原生支持 HttpOnly 会话 Cookie。

## 子包架构设计

- 跨端契约层：[packages/contracts/docs/ARCHITECTURE.md](../packages/contracts/docs/ARCHITECTURE.md)
- 后端架构：[apps/api/docs/ARCHITECTURE.md](../apps/api/docs/ARCHITECTURE.md)
- 前端架构：[apps/web/docs/ARCHITECTURE.md](../apps/web/docs/ARCHITECTURE.md)
- 前端体验与视觉设计：[apps/web/docs/DESIGN.md](../apps/web/docs/DESIGN.md)
