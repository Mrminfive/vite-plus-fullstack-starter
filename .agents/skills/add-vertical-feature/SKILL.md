---
name: add-vertical-feature
description: 在本仓库中按全栈垂直分治架构新增一个业务 Feature 切片（按需求复杂度选择轻量、标准或完整分层，涵盖契约、后端、前端、测试与分层文档）。当需要新增业务域或从零搭建垂直切片时使用；仅做单模块局部修复时不触发。
---

# 新增全栈垂直 Feature 切片

**核心输入未明确时**（如业务域英文名 `<name>`、核心字段、鉴权级别或是否需要独立前端路由），先向用户确认，不凭空猜测业务规则。

## 0. 先选复杂度档位（禁止给简单需求造空壳）

按真实需求选择最小充分结构，后续演进再平滑升档：

| 需求类型 | 参考样本 | 后端应建文件 | 前端应建文件 |
| :--- | :--- | :--- | :--- |
| **Tier 1：轻量只读 / 状态探测**（无独立表、无复杂状态） | `features/health/` | `routes.ts`、`public.ts`、`__tests__/` | `api/queries.ts`、`hooks/`、`components/`、`public.ts` |
| **Tier 2：标准持久化 CRUD**（有独立表与基本读写） | `features/auth/` | `db/schema.ts`、`repo.ts`、`service.ts`、`routes.ts`、`public.ts`、`__tests__/` | `api/`、`hooks/`、`components/`、`routes.tsx`、`public.ts`、`__tests__/` |
| **Tier 3：复杂业务域**（含授权策略 / 幂等写 / 异步事件 / 跨组件 UI 态） | `features/tasks/` | Tier 2 + 按需加 `domain.ts`、`policy.ts`、`events.ts`（Outbox 事务事件） | Tier 2 + 按需加 `store.ts`（注册 reset）、`state.ts`（跨模块只读出口） |

各层具体按需触发条件：
- **仅当存在独立状态机、载荷摘要或资源级授权判断时**，提取 `domain.ts` / `policy.ts`；
- **仅当有其他模块需要调用本域数据时**，在 `public.ts` 暴露批量 Facade；
- **仅当需要跨模块可靠异步副作用时**，新增 `events.ts` 扩展 `DomainEventMap` 并在 `uow.run` 内调用 `recordDomainEvent`；
- **仅当写接口需防重试重复落库时**，增加幂等键唯一索引与载荷指纹校验；
- **仅当存在跨组件共享的纯客户端 UI 状态时**，新增 `store.ts`；需被其他模块或顶栏读取时再单独拆出 `state.ts`。

---

## 1. 跨端契约（`packages/contracts`）

1. 新增 `packages/contracts/src/<name>.ts`（通配导出 `./*` 自动暴露为 `@repo/contracts/<name>`，无需改 `package.json`）。
2. 使用 Zod v4 顶层格式 API（`z.uuid()`、`z.url()` 等）定义实体、请求体与响应体。
3. **若有列表筛选/分页查询**：同时提供宽容的 `<Name>ListSearchSchema`（字段加 `.catch(undefined)` 供前端 URL 容错）与严格的 `<Name>ListQuerySchema`（供后端路由 `querystring` 校验，非法参数返回 `400`）。

## 2. 后端垂直切片（`apps/server/src/features/<name>/`）

按第 0 节选定的档位创建所需文件（跨目录统一用 `@/*`，同切片内用相对路径）：

1. **持久化（Tier 2+）**：在 `db/schema.ts` 声明独立 `pgSchema('<name>')` 表定义（跨模块只存对方 UUID）。单分支直接执行 `pnpm db:generate` 生成迁移；若多个 Agent 并行开发不同 Feature，先各自完成 `db/schema.ts`，合入主干前按序生成迁移以免冲突 `_journal.json`。
2. **领域与策略（按需）**：在 `domain.ts` / `policy.ts` 编写零 DB/HTTP 依赖的纯函数，抛不含状态码的 `DomainError`。
3. **领域事件（按需）**：在 `events.ts` 定义强类型事件并通过 `declare module '@/shared/events/registry'` 扩展 `DomainEventMap`（严禁修改 `shared/events/registry.ts`），经 `public.ts` 导出事件类型常量并在 `src/main.ts` 订阅。
4. **仓储与用例（Tier 2+）**：`repo.ts` 接收 `DbExecutor` 仅做 SQL 读写与行锁；`service.ts` 读路径无事务开销并有界分页，写路径通过 `uow.run` 统一事务编排。
5. **路由与公开出口**：`routes.ts` 声明非 `fp` Fastify 路由插件，写接口挂 `preHandler: [app.requireAuth]`；`public.ts` 导出 `<name>FeaturePlugin`（及按需 Facade），并在 `src/app.ts` 挂载。
6. **测试**：在 `__tests__/` 复用 `@/test/create-test-app` 的 `createTestApp()` 编写切片集成测试（有 `domain.ts`/`policy.ts` 时补纯函数单测）。

## 3. 前端垂直切片（`apps/web/src/features/<name>/`）

按第 0 节选定的档位创建所需文件（跨目录统一用 `@/*`，同切片内用相对路径）：

1. **应用数据层**：`api/queries.ts`（`queryKey` 工厂 + `queryOptions()`）与按需 `api/mutations.ts`（精准 `invalidateQueries`）。
2. **视图交互态（按需）**：`store.ts` 仅导出原子 selector + `actions`，注册 `registerStoreReset`；跨模块只读消费单独暴露 `state.ts`。
3. **编排 Hook 与纯视图**：`hooks/use-<name>-*.ts` 组合 `api/`、`store` 与 Toast，向下输出扁平只读数据与动作；`components/*.tsx` 复用 `@/shared/components/ui/*`。
4. **路由与出口（有独立页面时）**：`routes.tsx` 导出 `RouteObject[]`（`loader` 用 `queryClient.query({ ...opts, staleTime: 'static' })`，`lazy()` 懒加载 Hook 与视图）；`public.ts` 导出对外入口（不静态重导懒加载视图），并在 `src/app/router.tsx`（及按需 `layout.tsx`）挂载。
5. **测试**：在 `__tests__/` 补纯视图/Store 单测与 MSW 切片集成测试（跨 Feature 联动在 `apps/web/tests/integration/` 复用 `createAppRoutes`；核心端到端旅程按需补 `e2e/tests/*.spec.ts`）。

## 4. 契约快照、文档与验收

1. 运行 `pnpm openapi:export` 刷新本地 OpenAPI 快照（并由 `pnpm openapi:check` 校验导出有效性与一致性）。
2. 按需补充 `apps/server/docs/features/<name>.md`、`apps/web/docs/features/<name>.md` 与 `docs/FEATURES.md`（`docs/` 不引用源码路径或代码符号）。
3. 运行 `vp run verify`（涉及端到端主旅程时追加 `vp run e2e`）。

**完成条件：**所选档位的契约、后端、前端、OpenAPI 快照、测试与文档均已收口，且 `vp run verify` 在最终代码上 0 错误通过。
