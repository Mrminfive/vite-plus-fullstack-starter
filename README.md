# Vite+ 全栈垂直分治 Starter 模板

基于 **Vite+（`vp`）** 构建的最小可运行、Agent 友好的 TypeScript 全栈 Monorepo 启动模板：

- **统一工具链**：Vite+（`vp fmt`、`vp lint`、`vp check`、`vp test`、`vp pack`、`vp run`、`vp staged`、`vp hooks`）+ pnpm Workspaces
- **前端（`apps/web`）**：React 19 + React Router（Data Router）+ TanStack Query + Zustand
- **后端（`apps/api`）**：Fastify v5 + `fastify-type-provider-zod` + `@fastify/swagger` + Drizzle ORM + PostgreSQL
- **架构范式**：前后端与数据库全链路 **按 Feature 垂直分层（`health`、`tasks`）**，每个 Feature 独立闭环，并通过 Oxlint 动态生成 Rust 原生跨模块隔离围栏

---

## 目录结构概览

```text
vite-plus-fullstack-starter/
├── AGENTS.md                        # 精简仓库地图与工程不变量（供人与 AI 共同遵循）
├── vite.config.ts                   # Vite+ 唯一根配置（fmt / lint / staged / run）
├── commitlint.config.mjs            # commitlint 配置（继承 @commitlint/config-angular）
├── drizzle.config.ts                # 自动扫描 apps/api/src/features/*/db/schema.ts
├── docker-compose.yml               # 本地 PostgreSQL 17 容器配置
├── .vite-hooks/                     # Vite+ 原生 Git Commit Hooks
│   ├── pre-commit                   # 提交前执行 vp staged（format + lint + type-check）
│   └── commit-msg                   # 调用 commitlint 校验 Angular 规范
├── tooling/lint/                    # 分层 Oxlint 规则与自动跨 Feature 边界围栏
├── packages/
│   ├── contracts/                   # 共享 Zod 契约与统一错误信封（按 Feature 分子路径导出）
│   ├── db/                          # 纯 PostgreSQL / PGlite 连接基座（不含业务表）
│   └── env/                         # 前后端分离的环境变量强校验
└── apps/
    ├── api/src/features/<name>/     # 后端垂直切片：db/schema.ts、repo、service、routes、public.ts
    └── web/src/features/<name>/     # 前端垂直切片：api/、store.ts、components/、routes.tsx、public.ts
```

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
vp -C apps/api test run   # 后端测试：Fastify app.inject() + PGlite 真实 PG + OpenAPI 校验
vp -C apps/web test run   # 前端测试：Zustand 单测 + React Router / TanStack Query / MSW 集成测试
vp run -r build           # 构建生产产物：apps/web (Vite) + apps/api (vp pack / tsdown)
vp run verify             # 完整验收流水线：check → build → 全部 test
```

---

## Git Commit Hook 说明

本项目直接使用 Vite+ 原生 Git Hook（无需 Husky 与独立 `lint-staged`）：

- **启用 / 查看状态**：
  ```bash
  vp hooks enable
  vp hooks status
  ```
- **`pre-commit`（`.vite-hooks/pre-commit`）**：自动运行 `vp staged`，按根 `vite.config.ts` 中的 `staged` 配置对暂存改动执行 `vp check --fix`（同时覆盖 **format、lint、架构边界与 TypeScript type-check**），修复后的文件自动回写暂存区。
- **`commit-msg`（`.vite-hooks/commit-msg`）**：调用 `@commitlint/cli` + `@commitlint/config-angular`（配置见 `commitlint.config.mjs`），强制校验提交信息符合 **Angular Commit Message 规范**：
  - 格式：`<type>(<scope>): <short summary>`（`scope` 小写可选；首行 ≤ 100 字符；英文 summary 首字母小写且末尾不加句号；含正文时第 2 行必须为空行）
  - 允许类型：`build`、`ci`、`docs`、`feat`、`fix`、`perf`、`refactor`、`revert`、`test`
  - 示例：`feat(tasks): 支持按状态筛选任务`、`fix(api): handle duplicate idempotency key`、`build(deps): 升级 vite-plus`
- **临时跳过（仅限特殊自动化场景）**：设置环境变量 `VP_GIT_HOOKS=0` 即可跳过 Vite+ Hook。
