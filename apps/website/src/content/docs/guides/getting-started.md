---
title: 快速开始
description: 三步启动全栈开发环境、运行全仓门禁并体验垂直分治示例。
---

本模板基于 **Vite+（`vp`）** 构建，单仓库内聚后端服务、前端应用、共享契约与官网文档站。

## 环境要求

- Node.js `>= 24.0.0`（仓库通过 `package.json` 的 `devEngines.runtime` 与 `engines.node` 统一声明 Node 24 LTS）
- 全局已安装 Vite+ CLI（`vp`）
- 可选：Docker Desktop（未启动 Docker 时，后端自动使用嵌入式 PGlite 运行真实 PostgreSQL 引擎）

## 三步运行

```bash
# 1. 安装依赖（自动启用 Vite+ Git Hooks 并同步对外 Skill 软链接）
vp install

# 2. （可选）启动本地 PostgreSQL 17 容器
pnpm db:up

# 3. 并行启动后端 API (3001)、前端应用 (5173) 与官网文档站 (5174)
vp run dev
```

## 验收全仓

```bash
# 日常全仓验收：格式化、静态边界与类型检查、三端构建与单元/集成测试
vp run verify

# 跨应用真实浏览器全栈集成测试（首次缺浏览器可执行 pnpm test:e2e:install）
vp run e2e
```

`vp run verify` 负责秒级日常全仓门禁；`vp run e2e` 通过 Playwright 自动拉起嵌入式 PGlite 后端与前端同源代理，验证真实浏览器中的 Cookie 会话持久化与完整业务旅程。
