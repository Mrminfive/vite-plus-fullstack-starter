---
title: Agent Skills 与协作规范
description: 通过分级 AGENTS.md 与 npx skills 构建对人与 AI 共友好的仓库环境。
order: 4
---

# Agent Skills 与协作规范

代码库本身就是 Coding Agent 的长期记忆。本模板从目录边界、分级指令与可复用 Skill 三层构建高信任协作环境。

## 分级指令与分层文档

- **分级指令**：根目录仅放全局命令与跨包硬边界；子应用专属目录树与约束下沉至各子应用目录，避免上下文污染。
- **分层设计文档**：仓库顶层维护系统架构与功能总览，子包分别维护各自的架构、体验与功能规格，且设计文档不绑定具体源码实现。

## 外部 Skill 与项目自有 Skill

- **外部 Skill**：通过 `npx skills add <repo> -s <skill>` 安装到 `.agents/skills/`，由锁文件记录版本。
- **项目自有 Skill**：维护在根目录 `skills/`，通过脚本以相对路径软链接进 `.agents/skills/`，克隆仓库安装依赖时自动生效。
