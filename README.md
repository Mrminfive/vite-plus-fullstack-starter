# Vite+ 全栈垂直分治 Starter 模板

基于 **Vite+（`vp`）** 的 TypeScript 7 全栈 Monorepo 启动模板，按业务 Feature 做全链路垂直分治：

- **工具链**：Vite+（`vp fmt`、`vp lint`、`vp check`、`vp test`、`vp pack`、`vp run`、`vp staged`、`vp hooks`、`vpx`）+ pnpm Workspaces
- **前端（`apps/web`）**：React 19 + shadcn/ui + Tailwind CSS v4 + React Router + TanStack Query + Zustand
- **官网与文档站（`apps/website`）**：React 19 + Tailwind CSS v4 + React Router + Markdown 文档中心
- **后端（`apps/api`）**：Fastify v5 + `fastify-type-provider-zod` + `@fastify/swagger` + Drizzle ORM + PostgreSQL

## 文档导航

- **仓库总览**：[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)（系统架构设计）、[docs/FEATURES.md](./docs/FEATURES.md)（全仓功能地图）
- **跨端契约**：[packages/contracts/docs/ARCHITECTURE.md](./packages/contracts/docs/ARCHITECTURE.md)
- **后端设计**：[apps/api/docs/ARCHITECTURE.md](./apps/api/docs/ARCHITECTURE.md)、[apps/api/docs/features/auth.md](./apps/api/docs/features/auth.md)、[apps/api/docs/features/tasks.md](./apps/api/docs/features/tasks.md)
- **前端设计**：[apps/web/docs/ARCHITECTURE.md](./apps/web/docs/ARCHITECTURE.md)、[apps/web/docs/DESIGN.md](./apps/web/docs/DESIGN.md)、[apps/web/docs/features/auth.md](./apps/web/docs/features/auth.md)、[apps/web/docs/features/tasks.md](./apps/web/docs/features/tasks.md)
- **官网与文档站设计**：[apps/website/docs/ARCHITECTURE.md](./apps/website/docs/ARCHITECTURE.md)、[apps/website/docs/DESIGN.md](./apps/website/docs/DESIGN.md)

## 目录概览

```text
vite-plus-fullstack-starter/
├── AGENTS.md                        # 仓库级 Agent 规则（子包特有规则位于各自 AGENTS.md）
├── docs/                            # 仓库级设计文档（ARCHITECTURE.md、FEATURES.md）
├── skills/                          # 项目自有 Agent Skills（软链接至 .agents/skills/）
├── .agents/skills/                  # Agent Skill 统一发现目录（外部 Skill + 自有 Skill 软链接）
├── skills-lock.json                 # 外部 Skill 版本锁文件（npx skills 维护）
├── vite.config.ts                   # Vite+ 唯一根配置（fmt / lint / staged / run）
├── commitlint.config.mjs            # Angular Commit Message 校验（含必填正文）
├── drizzle.config.ts                # 数据库 Schema 聚合配置
├── docker-compose.yml               # 本地 PostgreSQL 17 容器配置
├── .vite-hooks/                     # Vite+ 原生 Git Hooks（pre-commit + commit-msg）
├── .vscode/                         # VS Code 推荐扩展与工作区配置（Vite+ / Tailwind / TS 7）
├── tooling/                         # Vite+ Lint 边界围栏与工程脚本
├── packages/
│   ├── contracts/                   # 跨端共享 Zod 契约（含 docs/）
│   ├── db/                          # PostgreSQL / PGlite 连接与 Outbox 底座
│   └── env/                         # 前后端环境变量强校验
└── apps/
    ├── api/                         # Fastify 后端（含 AGENTS.md、docs/、src/features/*）
    ├── web/                         # React 前端（含 AGENTS.md、docs/、src/{app,shared,features}/*）
    └── website/                     # 官网与官方文档站（含 AGENTS.md、docs/、content/docs/*）
```

## 快速开始

```bash
# 1. 安装依赖（prepare 自动激活 Vite+ Git Hooks 并同步项目自有 Skill 软链接）
vp install

# 2. （可选）启动本地 Docker PostgreSQL
#    未配置 DATABASE_URL 时，apps/api 自动回退嵌入式 PGlite（PostgreSQL WASM）运行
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
vp -C apps/api test run       # 后端测试
vp -C apps/web test run       # 前端测试
vp -C apps/website test run   # 官网与文档站测试
vp run -r build           # 全仓生产构建
vp run verify             # 完整验收：check → build → 全部 test
pnpm skills:list          # 查看当前项目生效的全部 Agent Skills
pnpm skills:link          # 同步 skills/ 下自有 Skill 软链接至 .agents/skills/
npx skills add <repo>     # 安装外部 Skill 至 .agents/skills/ 并更新 skills-lock.json
```

## 组件与 Skill 维护

- **新增 shadcn/ui 组件**：在 `apps/web` 执行 `npx shadcn@latest add <component>`，组件按 `apps/web/components.json` 写入 `apps/web/src/shared/components/ui/`。
- **项目自有 Skill**：维护在 `skills/<name>/SKILL.md`（内置示例 `skills/add-vertical-feature`），执行 `pnpm skills:link` 建立相对软链接至 `.agents/skills/<name>`。
- **外部 Skill**：通过 `npx skills add <owner/repo> -s <skill>` 安装至 `.agents/skills/` 并写入 `skills-lock.json`（内置官方 `shadcn` Skill），新克隆仓库可执行 `pnpm skills:install` 按锁文件恢复。

## Git Commit Hook

- **启用 / 查看状态**：`vp hooks enable` / `vp hooks status`
- **`pre-commit`**：运行 `vp staged`，对暂存改动执行 `vp check --fix`。
- **`commit-msg`**：按 `@commitlint/config-angular` 校验 **Angular Commit Message 规范**，并要求空一行后附简明正文说明需求场景或改动动机，例如：
  ```text
  feat(tasks): 支持按状态筛选任务

  用户需要在任务列表按 todo/in_progress/done 过滤，并通过 URL 分享筛选结果。
  ```
- **临时跳过（仅限自动化场景）**：设置环境变量 `VP_GIT_HOOKS=0`。
