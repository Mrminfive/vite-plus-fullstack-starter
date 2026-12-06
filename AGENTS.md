# AGENTS.md

基于 Vite+ 统一工具链与垂直分治模块化单体构建。子应用与包级约束下沉在对应子目录的 `AGENTS.md`；架构取舍见 `docs/ARCHITECTURE.md`，业务规格索引见 `docs/FEATURES.md`。

## 权威命令

- 静态门禁（format + Oxlint 边界围栏 + TS 类型检查）：`vp check`（自动修复：`vp check --fix`）
- 架构围栏正反例回归测试：`pnpm test:boundaries`
- OpenAPI 离线导出与生成校验（本地已导出快照时额外校验无漂移）：`pnpm openapi:export` / `pnpm openapi:check`
- 全仓验收（`check` + 全仓构建 → 围栏回归 → OpenAPI 校验 → 全仓测试）：`vp run verify`
- 全栈浏览器 E2E（动态空闲端口隔离，支持多 worktree 并行）：`vp run e2e`（首次缺浏览器执行 `pnpm test:e2e:install`）

## 全局硬边界与易错陷阱

- **路径别名与导入风格**：`apps/server` 与 `apps/web` 跨目录/跨模块引用（`shared/`、`app/`、`test/`、其他 `features/<other>/public|state`、`tests/`、`scripts/`）统一使用 `@/*`（映射到各自 `src/*`）；同一 Feature 切片内部保持相对导入（`./*` 与单层 `../*`）。
- **契约先行与宽严分离**：跨端载荷、错误信封与查询参数先改 `packages/contracts/src/<name>.ts`（通配子路径 `./*` 自动暴露，无需手改 `package.json`），再同步消费方；浏览器 URL 查询用宽容 Schema（`.catch(undefined)`），后端 HTTP 查询参数用严格 Schema 返回 `400`。修改任何后端路由契约后，若本地存在 OpenAPI 快照须执行 `pnpm openapi:export` 刷新（`pnpm openapi:check` 会校验零端口导出有效性及本地快照一致性）。
- **并发分支数据库迁移**：多个 Agent 在独立 worktree 并行新增/修改不同 Feature 的 `db/schema.ts` 时，避免在并发分支各自提交争用 `packages/db/migrations/meta/_journal.json` 的迁移号；合入主干前按序执行 `pnpm db:generate` 生成线性权威迁移。
- **测试三层归属**：
  1. 单模块单测与切片集成：就近共置 `src/**/__tests__/*.test.ts(x)`；
  2. 跨 Feature 应用级集成：`apps/<app>/tests/integration/*.test.ts(x)`，共享夹具归 `apps/<app>/src/test/`；
  3. 跨应用全栈浏览器 E2E：`e2e/tests/*.spec.ts`（黑盒测试，禁止导入任何工作区包或业务源码）。
- **按需加载指引**：
  - **新增完整垂直业务域时**，读取 `.agents/skills/add-vertical-feature/SKILL.md` 按复杂度分级落地；仅做局部修复时不读取。
  - **修改前端 / 后端 / 官网代码时**，先读取对应子目录的 `apps/<app>/AGENTS.md`。
- **文档与规范**：`docs/` 按包分层（上层只写概述与导航，禁止引用具体源码路径、函数名或类名）；Commit message、Markdown 文档与注释统一使用当前用户交互语言；提交由 `.vite-hooks/` 执行 `vp staged` 与 `commitlint`（Angular 规范 + 空一行附简明正文，严禁 `--no-verify`）。
- **Agent Skills 归属**：第三方 Skill 用 `npx skills add <repo> -s <name>` 装入 `.agents/skills/`（仅提交 `skills-lock.json`）；项目内部 Skill 放 `.agents/skills/<name>/SKILL.md` 并在 `.gitignore` 白名单放行；对外公开 Skill 放 `skills/<name>/SKILL.md` 并执行 `pnpm skills:link`。

**完成条件：**改动收口前在最终代码上实际运行 `vp run verify` 且全部通过。
