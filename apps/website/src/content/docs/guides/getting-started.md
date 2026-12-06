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
vp run verify
```

单条命令依次完成全仓格式化校验、静态与类型检查、三端生产构建以及全部自动化测试。
