# 跨端契约层架构设计文档（packages/contracts）

> 本文档说明 `@repo/contracts` 的边界定位、设计取舍与契约演进原则。

## 1. 架构定位与硬边界

- **唯一跨端真相源**：所有跨网络接口请求体、响应体、错误信封与 URL 查询参数均在此处定义；前后端严禁各自另行手写重复类型定义。
- **零反向依赖**：`packages/contracts` 位于全仓依赖图最底层，仅允许依赖轻量校验库（`zod`），严禁依赖其他 `@repo/*` 内部包、Node API 或前端框架。

## 2. 关键设计取舍

### 决策 1：单一 Zod Schema 四用（运行时校验 + TS 类型 + 响应剥离 + OpenAPI）

- **选择**：以 Zod v4 Schema 作为唯一定义，经 `z.infer` 导出 TypeScript 类型，后端通过 `fastify-type-provider-zod` 复用为入参校验器、响应序列化器与 Swagger 转换源，前端用于请求前校验与响应边界 `parse`。
- **依据**：彻底消除“文档、类型、运行时校验三处漂移”；统一采用 Zod v4 顶层格式 API（`z.uuid()`、`z.url()`）避免弃用警告。

### 决策 2：按 Feature 分子路径导出（无根 Barrel `index.ts`）

- **选择**：在 `package.json` 的 `exports` 中按域暴露 `./auth`、`./errors`、`./health`、`./tasks`。
- **依据**：防止前端打包引入无关域 Schema，且与前后端垂直切片保持一对一映射。

### 决策 3：URL 查询参数内建容错（`.catch(undefined)`）

- **选择**：供前端 URL 解析的 `SearchSchema` 对非法参数使用 `.catch(undefined)` 降级为默认值，而非直接抛出异常白屏。

## 3. 统一错误信封与向后兼容演进

- **错误信封（`src/errors.ts`）**：所有非 2xx 错误统一收口为 `ApiErrorSchema`（`code`、`message`、`requestId`、`details?`），确保前端 `http-client` 与错误提示逻辑与具体业务解耦。
- **兼容演进（Expand-and-Contract）**：前后端独立部署期间存在短暂的新旧版本共存窗口；修改或删除已有字段时必须分两阶段发布（先新增可选新字段并双写兼容 → 双端上线后再下线旧字段）。
