# AGENTS.md

## 仓库目录结构

```text
.
├── docs/                         # 仓库级总览文档（ARCHITECTURE.md、FEATURES.md）
├── e2e/                          # 跨应用全栈浏览器集成测试（Playwright：playwright.config.ts、tests/*.spec.ts；独立端口 + PGlite，禁导业务源码）
├── skills/                       # 对外暴露的公开 Skills（Git 追踪，软链至 .agents/skills/）
├── .agents/skills/               # 统一 Skill 发现目录（第三方默认忽略，项目开发白名单追踪）
├── skills-lock.json              # 第三方 Skill 版本锁文件（npx skills 维护）
├── vite.config.ts                # Vite+ 唯一根配置（fmt / lint / staged / run）
├── commitlint.config.mjs         # Angular Commit Message 校验配置（含必填正文）
├── drizzle.config.ts             # 数据库基础设施与各后端 Feature Schema 聚合
├── .vite-hooks/                  # Vite+ 原生 Git Hooks（pre-commit + commit-msg）
├── tooling/                      # 工程治理工具（lint/ 边界围栏与环境规则、scripts/ 仓库脚本）
├── packages/
│   ├── contracts/                # 跨端共享契约与错误码（零内部工作区依赖，含 docs/ 与单测）
│   ├── db/                       # 数据库连接/探活/迁移执行、Outbox 底座与权威 migrations/（严禁放业务表）
│   └── env/                      # 前后端环境变量强校验与生产安全默认值（含单测）
└── apps/
    ├── server/                   # 后端应用（详见 apps/server/AGENTS.md）
    ├── web/                      # 前端应用（详见 apps/web/AGENTS.md）
    └── website/                  # 官网与官方文档站（详见 apps/website/AGENTS.md）
```

## 全局命令与硬边界

- 静态门禁（format + Vite+ Lint 边界围栏 + TS 类型检查）：`vp check`（自动修复：`vp check --fix`）
- 全仓验收（`check` → 全仓构建 → 全仓单元与集成测试）：`vp run verify`
- 全栈浏览器集成测试（Playwright 自动拉起 PGlite 后端与前端代理）：`vp run e2e`（首次缺浏览器执行 `pnpm test:e2e:install`）
- **组织测试目录与命名时**，按归属半径三层放置：
  1. **单包/单模块单测与切片集成**：就近共置在 `src/**/__tests__/*.test.ts(x)`（随模块演进与删除）；
  2. **跨 Feature 应用级集成**：放在对应应用的 `apps/<app>/tests/integration/*.test.ts(x)`，共享测试夹具放在 `apps/<app>/src/test/`；
  3. **跨应用全栈浏览器 E2E**：放在仓库根 `e2e/tests/*.spec.ts`（用 `.spec.ts` 与 Vitest 的 `.test.ts(x)` 隔离）。
- **撰写 Commit message、Markdown 文档或代码注释时**，统一使用当前用户的交互语言。
- **提交代码时**，`.vite-hooks/` 自动执行 `vp staged` 与 `commitlint`；Commit message 须遵循 Angular 规范并**空一行附简明正文**说明需求场景或改动动机，不得使用 `--no-verify` 绕过。
- **修改跨端接口或 URL 参数契约时**，先更新 `packages/contracts`，再同步更新消费方。
- **编写 `docs/` 设计文档时**，遵循按包分层（上层只写大体概述与导航，细节下沉对应子包，同一规则单一权威），禁止直接引用具体代码、函数签名、类名或实现源码路径。
- **维护 Agent Skills 时**，按三类归属严格区分：
  1. **第三方 Skill**：通过 `npx skills add <repo> -s <name>` 安装至 `.agents/skills/`（默认 `.gitignore` 忽略，仅提交 `skills-lock.json`）；
  2. **项目开发 Skill**：仅服务本仓研发，放在 `.agents/skills/<name>/SKILL.md` 并在 `.gitignore` 追加 `!.agents/skills/<name>/` 纳入 Git 追踪；
  3. **对外暴露 Skill**：面向外部消费者发布，放在 `skills/<name>/SKILL.md`（Git 追踪），执行 `pnpm skills:link` 软链接到 `.agents/skills/<name>`。
- **新增或修改任何源码时**，文件名统一 `kebab-case`（`unicorn/filename-case`），禁止使用已弃用 API（`typescript/no-deprecated`）。

**完成条件：**改动收口前实际运行 `vp run verify` 并全部通过。
