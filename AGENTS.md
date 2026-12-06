# AGENTS.md

## 仓库目录结构

```text
.
├── docs/                         # 仓库级总览文档（ARCHITECTURE.md、FEATURES.md，不重复子包细节）
├── skills/                       # 项目自有 Agent Skills（软链接至 .agents/skills/）
├── .agents/skills/               # 统一 Skill 发现目录（外部 Skill 由 npx skills 安装，自有 Skill 软链接至此）
├── skills-lock.json              # 外部 Skill 版本锁文件（由 npx skills 维护）
├── vite.config.ts                # Vite+ 唯一根配置（fmt / lint / staged / run）
├── commitlint.config.mjs         # Angular Commit Message 校验配置（含正文强制校验）
├── drizzle.config.ts             # 聚合数据库基础设施与各后端 Feature Schema
├── .vite-hooks/                  # Vite+ 原生 Git Hooks（pre-commit + commit-msg）
├── tooling/                      # Vite+ Lint 边界围栏与工程辅助脚本（如 link-skills.mjs）
├── packages/
│   ├── contracts/                # 跨端共享契约与统一错误码（零内部工作区依赖）
│   ├── db/                       # 数据库连接与 Outbox 基础设施（严禁放业务表）
│   └── env/                      # 前后端环境变量强校验
└── apps/
    ├── api/                      # 后端应用
    └── web/                      # 前端应用
```

## 全局命令与提交规范

- 静态门禁（format + Vite+ Lint 边界围栏 + TS 类型检查）：`vp check`（自动修复：`vp check --fix`）
- 完整验收（`check` → 全仓构建 → 全仓测试）：`vp run verify`
- **提交代码时**，`.vite-hooks/` 自动执行 `vp staged` 与 `commitlint`；Commit message 须符合 Angular 规范且**包含简明正文**（空一行后说明需求场景或改动动机），不得使用 `--no-verify` 绕过。

## 全局硬边界

- **语言一致性**：Commit message、Markdown 文档与代码注释统一使用当前用户的交互语言。
- **修改跨端接口或 URL 参数契约时**，先更新 `packages/contracts`，再同步更新消费方。
- **编写 `docs/` 设计文档时**，遵循按包分层（上层只写大体概述与导航，细节下沉对应子包，同一规则单一权威），且**禁止在 `docs/` 文档中直接引用具体代码、函数签名、类名或实现源码路径**，只描述设计决策、边界、行为与体验规格。
- **维护 Agent Skills 时**，外部 Skill 通过 `npx skills add <repo> -s <name>` 安装至 `.agents/skills/`（同步更新 `skills-lock.json`）；项目自有 Skill 维护在 `skills/<name>/SKILL.md`，通过 `pnpm skills:link` 建立相对软链接到 `.agents/skills/`。
- **新增或修改任何源码时**，文件名统一 `kebab-case`（`unicorn/filename-case`），禁止使用已弃用 API（`typescript/no-deprecated`）。

**完成条件：**改动收口前须实际运行 `vp run verify` 并全部通过。
