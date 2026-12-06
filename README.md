# Vite+ 全栈垂直分治 Starter 模板

基于 **Vite+（`vp`）** 构建的最小可运行、Agent 友好的 TypeScript 全栈 Monorepo 启动模板，内置常见复杂工程场景的最小可跑示例：

- **统一工具链**：Vite+（`vp fmt`、`vp lint`、`vp check`、`vp test`、`vp pack`、`vp run`、`vp staged`、`vp hooks`）+ pnpm Workspaces
- **前端（`apps/web`）**：React 19 + React Router（Data Router）+ TanStack Query + Zustand
- **后端（`apps/api`）**：Fastify v5 + `fastify-type-provider-zod` + `@fastify/swagger` + Drizzle ORM + PostgreSQL
- **内置复杂场景示例**：
  1. 前端全局公共层分级（`shared/components`、`shared/utils`、`shared/stores`）及单向依赖围栏；
  2. 前端跨 Feature 能力暴露（`features/auth/public.ts` 供 `tasks` 消费）与只读状态拆分（`features/tasks/state.ts` 防循环依赖）；
  3. 切换账号 / 登出时的原子会话清理（`resetSessionState` 同步取消在途 Query + 清缓存 + 重置全部 Zustand Store）；
  4. 后端跨 Feature 同步协作（`tasks/service.ts` 调 `authFacade.getUsersByIds` 批量补全作者，零跨 Schema JOIN、零 N+1）；
  5. 后端认证门禁（`plugins/auth.ts` `fp()` 插件 + `app.requireAuth` 路由前置钩子 + 统一 401 错误信封）；
  6. 后端跨 Feature 异步解耦（`packages/db/src/outbox.ts` + 同 PostgreSQL 事务写入 `shared.outbox_events`）与写接口幂等去重（`idempotencyKey`）。

---

## 目录结构与分层规则

```text
vite-plus-fullstack-starter/
├── AGENTS.md                        # 精简仓库规则与硬边界（供人与 AI 共同遵循）
├── vite.config.ts                   # Vite+ 唯一根配置（fmt / lint / staged / run）
├── commitlint.config.mjs            # commitlint 配置（继承 @commitlint/config-angular）
├── drizzle.config.ts                # 自动扫描 outbox 与 apps/api/src/features/*/db/schema.ts
├── docker-compose.yml               # 本地 PostgreSQL 17 容器配置
├── .vite-hooks/                     # Vite+ 原生 Git Commit Hooks（pre-commit + commit-msg）
├── tooling/lint/                    # 分层 Oxlint 规则与自动跨 Feature 边界围栏
├── packages/
│   ├── contracts/                   # 共享 Zod 契约与统一错误信封（auth / health / tasks / errors）
│   ├── db/                          # 纯 PostgreSQL / PGlite 连接与 Outbox 底座（不含业务表）
│   └── env/                         # 前后端分离的环境变量强校验
└── apps/
    ├── api/
    │   ├── AGENTS.md                # 后端目录分层、PG 隔离与 Fastify 规范（防架构偏移）
    │   └── src/
    │       ├── plugins/             # fp() 全局基础设施（auth、error-handler）
    │       └── features/
    │           ├── auth/            # 独占 pgSchema('auth')，经 public.ts 暴露 AuthFacade
    │           ├── health/
    │           └── tasks/           # 独占 pgSchema('tasks')，消费 AuthFacade + 写 Outbox
    └── web/
        ├── AGENTS.md                # 前端目录分层、shared/ 边界与状态归属规范（防架构偏移）
        └── src/
            ├── app/                 # 极薄装配壳（layout、router、providers，仅引 public.ts/state.ts）
            ├── shared/              # 应用级全局公共层（严格领域无关，禁止反向依赖 features/）
            │   ├── api/http-client.ts   # 统一 HTTP 传输层与错误解析
            │   ├── components/          # 全局无业务组件（empty-state.tsx、toast-viewport.tsx）
            │   ├── utils/               # 全局纯工具函数（cn、format-date）
            │   ├── stores/              # 全局基础设施 Zustand Store（toast）
            │   └── session/reset.ts     # 全站会话原子清理注册表
            └── features/
                ├── auth/            # 经 public.ts 暴露 useCurrentUser、UserSwitcher、authQueries
                ├── health/          # 经 public.ts 暴露 HealthBadge、healthQueries
                └── tasks/           # 经 public.ts 暴露路由/页面，经 state.ts 暴露只读选中计数
```

---

## 核心架构约定速查

### 1. 前端全局 `component`、`util`、`store` 怎么放？

| 归属位置                          | 放什么                                                                                                   | 严禁放什么                                                     |
| :-------------------------------- | :------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------- |
| `apps/web/src/shared/components/` | 零业务语义的通用 UI（如 `EmptyState`、`ToastViewport`、`Modal`）；多前端应用复用时再升级到 `packages/ui` | 依赖具体业务模型（如 `TaskCard`、`UserAvatar`）的组件          |
| `apps/web/src/shared/utils/`      | 按主题拆分的纯函数工具（如 `format-date.ts`、`cn.ts`）                                                   | 万能垃圾桶 `misc.ts`、含网络/全局副作用的逻辑                  |
| `apps/web/src/shared/stores/`     | 真正的全站基础设施 UI 状态（如全局 `toast`、主题/侧边栏偏好），必须注册 `registerStoreReset`             | 服务端业务数据（归 TanStack Query）、某单个 Feature 私有 UI 态 |

> Oxlint 已强制锁死 **`shared/**` 不得导入 `features/**` 或 `app/**`**，保证单向依赖 `app → features → shared → packages/*`。

### 2. Feature 隔离后如何安全对外暴露能力？

- **前端（双入口防循环依赖）**：
  - `features/<name>/public.ts`：对外暴露稳定的组件、查询选项、公开 Hook 与路由工厂（如 `tasks/components/tasks-page.tsx` 导入 `../../auth/public` 的 `useCurrentUser`）；
  - `features/<name>/state.ts`：仅暴露只读原子 selector Hook（如 `app/layout.tsx` 导入 `../features/tasks/state` 的 `useSelectedTaskCount`），将状态读取与 UI 组件拆开，避免 Barrel 循环依赖。
- **后端（Facade + 事务型 Outbox）**：
  - **同步只读**：通过 `features/<name>/public.ts` 暴露进程内 Facade（如 `authFacade.getUsersByIds` 批量查询，不跨 Schema `JOIN`、不产生 N+1）；
  - **异步副作用**：在业务写入的同一 PostgreSQL 事务中调用 `appendOutboxEvent(tx, ...)` 写入 `shared.outbox_events`，彻底解耦跨模块失败传导。

---

## 快速开始

```bash
# 1. 安装依赖（prepare 钩子会自动激活 Vite+ Git Hooks）
vp install

# 2. （可选）启动本地 Docker PostgreSQL
#    若未配置 DATABASE_URL，apps/api 默认使用嵌入式 PGlite（PostgreSQL WASM）零依赖运行
pnpm db:up

# 3. 并行启动后端 API (http://localhost:3001) 与前端 Web (http://localhost:5173)
vp run dev
```

---

## 格式化、检查与测试命令

```bash
vp fmt                    # 使用 Vite+ (Oxfmt) 格式化全仓代码
vp fmt --check            # 仅检查代码格式（CI 适用）
vp lint                   # 使用 Vite+ (Oxlint) 执行静态检查与 Feature 边界围栏
vp check                  # 一站式门禁：format + lint + 边界围栏 + TypeScript 类型检查
vp check --fix            # 自动修复格式与可自动修复的 Lint 问题
vp -C apps/api test run   # 后端测试：Fastify app.inject() + PGlite 真实 PG + Outbox + OpenAPI
vp -C apps/web test run   # 前端测试：Zustand / 全局 Toast / React Router / TanStack Query / MSW
vp run -r build           # 构建生产产物：apps/web (Vite) + apps/api (vp pack / tsdown)
vp run verify             # 完整验收流水线：check → build → 全部 test
```

---

## Git Commit Hook 说明

本项目使用 Vite+ 原生 Git Hook 配合 `@commitlint/cli` + `@commitlint/config-angular`：

- **启用 / 查看状态**：`vp hooks enable` / `vp hooks status`
- **`pre-commit`（`.vite-hooks/pre-commit`）**：运行 `vp staged`，对暂存改动自动执行 `vp check --fix`（format + lint + 边界围栏 + TypeScript type-check）。
- **`commit-msg`（`.vite-hooks/commit-msg`）**：调用 `commitlint`（配置见 `commitlint.config.mjs`）按 **Angular Commit Message 规范**校验提交信息（允许 type：`build`、`ci`、`docs`、`feat`、`fix`、`perf`、`refactor`、`revert`、`style`、`test`）。
- **临时跳过（仅限特殊自动化场景）**：设置环境变量 `VP_GIT_HOOKS=0`。
