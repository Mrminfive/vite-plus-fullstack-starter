# 跨端契约层架构设计（ARCHITECTURE）

`@repo/contracts` 是前后端通信与 URL 查询参数的唯一真相源，处于全仓依赖图最底层，仅依赖 `zod`，严禁反向依赖任何 `@repo/*` 包。

## 单一 Schema 四用

每份领域契约（`src/auth.ts`、`src/tasks.ts`、`src/health.ts`）以 Zod v4 Schema 为唯一定义，同时驱动：

1. TypeScript 静态类型（`z.infer`）；
2. Fastify 路由入参运行时校验（`validatorCompiler`）与响应字段白名单序列化（`serializerCompiler`）；
3. `@fastify/swagger` 的 OpenAPI 3.1 自动生成（`jsonSchemaTransform`）；
4. 前端请求/响应边界校验与 URL `SearchParams` 解析（带 `.catch(undefined)` 容错）。

统一使用 Zod v4 顶层格式 API（`z.uuid()`、`z.url()`），避免已弃用的链式写法。

## 子路径导出与向后兼容演进

- **分子路径导出**：`package.json` 的 `exports` 按域暴露 `./auth`、`./errors`、`./health`、`./tasks`，不提供聚合根 `index.ts`，避免跨端打包引入无关域契约。
- **统一错误信封（`src/errors.ts`）**：所有非 2xx 接口错误收口为 `ApiErrorSchema`（`code`、`message`、`requestId`、`details?`）。
- **Expand-and-Contract 演进**：前后端独立部署存在短时版本窗口；破坏性字段调整必须先新增可选字段并双写兼容，待前后端均上线后再下线旧字段。
