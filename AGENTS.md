# AGENTS.md

## 仓库目录结构

```text
.
├── vite.config.ts                # Vite+ 唯一根配置（fmt / lint / staged / run）
├── commitlint.config.mjs         # Angular Commit Message 校验配置
├── drizzle.config.ts             # 聚合 outbox 与各后端 Feature 的 PG Schema
├── .vite-hooks/                  # Vite+ 原生 Git Hooks（pre-commit + commit-msg）
├── tooling/lint/                 # 分层 Oxlint 规则与自动跨 Feature 边界围栏
├── packages/
│   ├── contracts/                # 共享 Zod 契约与错误码（零内部工作区依赖）
│   ├── db/                       # PostgreSQL / PGlite 连接与 Outbox 底座（严禁放业务表）
│   └── env/                      # 服务端与客户端环境变量校验
└── apps/
    ├── api/                      # Fastify v5 + PostgreSQL 后端服务
    └── web/                      # React 19 + React Router + Query + Zustand 前端应用
```

## 全仓验证命令与工具链陷阱

- 静态门禁（format + Oxlint 边界围栏 + TS 类型检查）：`vp check`（自动修复：`vp check --fix`）
- 后端测试：`vp -C apps/api test run`
- 前端测试：`vp -C apps/web test run`
- 完整验收（`check` → 全仓构建 → 全仓测试）：`vp run verify`
- **构建后端产物时**，使用 `vp -C apps/api pack` 或 `vp run -r build`；禁止运行 `vp -C apps/api build`（Vite+ 内置 `vp build` 会按 HTML 应用构建并报错）。
- **提交代码时**，`.vite-hooks/` 自动触发 `pre-commit`（`vp staged`）与 `commit-msg`（`@commitlint/config-angular`）；提交信息须符合 Angular 规范（`<type>(<scope>): <short summary>`），不得使用 `--no-verify` 绕过。

## 跨包全局硬边界

- **修改任何接口载荷、错误码或 URL 查询参数时**，先更新 `packages/contracts/src/<feature>.ts`（使用 Zod v4 顶层 API 如 `z.uuid()`、`z.url()`），再同步修改前后端调用方；`packages/contracts` 禁止依赖其他 `@repo/*` 包。
- **涉及数据库连接或异步事件基础设施时**，放在 `packages/db`；严禁在 `packages/db` 中定义任何业务表（业务表归属各自后端 Feature）。
- **新增任何源码文件、注释或调用三方 API 时**，文件名统一使用 `kebab-case`（`unicorn/filename-case` 强制），代码注释与 Markdown 文档统一使用中文，禁止使用已弃用 API（`typescript/no-deprecated` 强制）。

**完成条件：**改动收口前须实际运行 `vp run verify` 并全部通过；若规则存在歧义，以 `tooling/lint/boundaries.ts` 与对应目录 `AGENTS.md` 为准。
