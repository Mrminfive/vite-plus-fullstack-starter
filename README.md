# Vite+ 全栈垂直分治 Starter 模板

基于 **Vite+（`vp`）** 的 TypeScript 7 全栈 Monorepo 启动模板，按业务 Feature 做全链路垂直分治：

- **工具链**：Vite+（`vp fmt`、`vp lint`、`vp check`、`vp test`、`vp pack`、`vp run`、`vp staged`、`vp hooks`、`vpx`）+ pnpm Workspaces
- **前端（`apps/web`）**：React 19 + shadcn/ui + Tailwind CSS v4 + React Router + TanStack Query + Zustand
- **官网与文档站（`apps/website`）**：Astro 7 + Starlight（静态 HTML 直出 / 按需 SSR + Pagefind 全文搜索）
- **后端（`apps/server`）**：Fastify v5 + `fastify-type-provider-zod` + `@fastify/swagger` + Drizzle ORM + PostgreSQL

## 文档导航

- **仓库总览**：[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)（系统架构设计）、[docs/FEATURES.md](./docs/FEATURES.md)（全仓功能地图）
- **跨端契约**：[packages/contracts/docs/ARCHITECTURE.md](./packages/contracts/docs/ARCHITECTURE.md)
- **后端设计**：[apps/server/docs/ARCHITECTURE.md](./apps/server/docs/ARCHITECTURE.md)、[apps/server/docs/features/auth.md](./apps/server/docs/features/auth.md)、[apps/server/docs/features/tasks.md](./apps/server/docs/features/tasks.md)
- **前端设计**：[apps/web/docs/ARCHITECTURE.md](./apps/web/docs/ARCHITECTURE.md)、[apps/web/docs/DESIGN.md](./apps/web/docs/DESIGN.md)、[apps/web/docs/features/auth.md](./apps/web/docs/features/auth.md)、[apps/web/docs/features/tasks.md](./apps/web/docs/features/tasks.md)
- **官网与文档站设计**：[apps/website/docs/ARCHITECTURE.md](./apps/website/docs/ARCHITECTURE.md)、[apps/website/docs/DESIGN.md](./apps/website/docs/DESIGN.md)

## 目录概览

```text
vite-plus-fullstack-starter/
├── AGENTS.md                        # 仓库级 Agent 规则（子包特有规则位于各自 AGENTS.md）
├── docs/                            # 仓库级设计文档（ARCHITECTURE.md、FEATURES.md）
├── e2e/                             # 跨应用全栈浏览器集成测试（Playwright：playwright.config.ts、tests/*.spec.ts）
├── skills/                          # 对外暴露的公开 Skills（Git 追踪，软链至 .agents/skills/）
├── .agents/skills/                  # Agent Skill 统一发现目录（第三方默认忽略，项目开发白名单追踪）
├── skills-lock.json                 # 第三方 Skill 版本锁文件（npx skills 维护）
├── vite.config.ts                   # Vite+ 唯一根配置（fmt / lint / staged / run）
├── commitlint.config.mjs            # Angular Commit Message 校验（含必填正文）
├── drizzle.config.ts                # 数据库 Schema 聚合配置
├── docker-compose.yml               # 本地 PostgreSQL 17 容器配置
├── .vite-hooks/                     # Vite+ 原生 Git Hooks（pre-commit + commit-msg）
├── .vscode/                         # VS Code 推荐扩展与工作区配置（Vite+ / Tailwind / TS 7）
├── tooling/                         # Vite+ Lint 边界围栏（lint/）与工程脚本（scripts/）
├── packages/
│   ├── contracts/                   # 跨端共享 Zod 契约（含 docs/ 与单测）
│   ├── db/                          # PostgreSQL / PGlite 连接、Outbox 底座与权威 migrations/
│   └── env/                         # 前后端环境变量强校验与生产安全默认值（含单测）
└── apps/
    ├── server/                      # Fastify 后端（含 AGENTS.md、docs/、src/features/*、tests/integration/）
    ├── web/                         # React 前端（含 AGENTS.md、docs/、src/{app,shared,features}/*、tests/integration/）
    └── website/                     # Astro + Starlight 官网与文档站（HTML 直出，含 AGENTS.md、docs/、tests/）
```

## 快速开始

```bash
# 1. 安装依赖（prepare 自动激活 Vite+ Git Hooks 并同步对外 Skill 软链接）
vp install

# 1b. （可选）按 skills-lock.json 恢复第三方 Agent Skills 到 .agents/skills/
pnpm skills:install

# 2. （可选）启动本地 Docker PostgreSQL
#    未配置 DATABASE_URL 时，apps/server 自动回退嵌入式 PGlite（PostgreSQL WASM）运行
pnpm db:up

# 3. 并行启动后端 API (3001)、前端应用 (5173) 与官网文档站 (5174)
vp run dev
```

## 常用命令

```bash
vp fmt                    # 格式化全仓代码
vp fmt --check            # 检查代码格式
vp check                  # 静态门禁：format + lint + 边界围栏 + TypeScript 类型检查
vp check --fix            # 自动修复格式与可修复 Lint 问题
pnpm db:generate          # 根据各模块 Schema 生成权威 Drizzle 迁移脚本
pnpm openapi:export       # 零端口导出 OpenAPI 3 JSON 规范至 packages/contracts/generated/
vp -C packages/contracts test run  # 契约包单元测试
vp -C packages/env test run        # 环境变量校验单元测试
vp -C apps/server test run         # 后端切片与跨模块集成测试
vp -C apps/web test run            # 前端单测与跨模块集成测试
vp -C apps/website test run        # 官网与文档站直出产物测试
vp run -r build           # 全仓生产构建
vp run verify             # 完整验收：check → build → 全仓单元与集成测试
pnpm test:e2e:install     # 首次安装 Playwright Chromium 浏览器
vp run e2e                # Playwright 全栈浏览器集成测试（自动拉起 PGlite 后端与前端代理）
pnpm skills:list          # 查看当前项目生效的全部 Agent Skills
pnpm skills:link          # 将对外 skills/ 软链接至 .agents/skills/
pnpm skills:install       # 按 skills-lock.json 安装第三方 Skill 至 .agents/skills/
npx skills add <repo>     # 新增第三方 Skill 至 .agents/skills/ 并更新 skills-lock.json
```

## 组件与三类 Agent Skills 维护

- **新增 shadcn/ui 组件**：在 `apps/web` 执行 `npx shadcn@latest add <component>`，组件按 `apps/web/components.json` 写入 `apps/web/src/shared/components/ui/`。
- **第三方 Skill**（`.agents/skills/`，默认 `.gitignore` 忽略）：通过 `npx skills add <owner/repo> -s <skill>` 安装并记录在 `skills-lock.json`（如官方 `shadcn`），克隆仓库后运行 `pnpm skills:install` 恢复。
- **项目开发 Skill**（`.agents/skills/`，Git 追踪）：仅服务本仓库内部研发（如 `.agents/skills/add-vertical-feature`），需在 `.gitignore` 中以 `!.agents/skills/<name>/` 显式放行追踪。
- **对外暴露 Skill**（`skills/`，Git 追踪 + 软链至 `.agents/skills/`）：面向外部用户发布的 Skill（如 `skills/tasks-api-integration`），供外部通过 `npx skills add <本仓库>` 发现安装；本地通过 `pnpm skills:link`（或 `vp install` 的 `prepare`）自动软链接到 `.agents/skills/`。

## Git Commit Hook

- **启用 / 查看状态**：`vp hooks enable` / `vp hooks status`
- **`pre-commit`**：运行 `vp staged`，对暂存改动执行 `vp check --fix`。
- **`commit-msg`**：按 `@commitlint/config-angular` 校验 **Angular Commit Message 规范**，并要求空一行后附简明正文说明需求场景或改动动机，例如：
  ```text
  feat(tasks): 支持按状态筛选任务

  用户需要在任务列表按 todo/in_progress/done 过滤，并通过 URL 分享筛选结果。
  ```
- **临时跳过（仅限自动化场景）**：设置环境变量 `VP_GIT_HOOKS=0`。
