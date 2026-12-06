# 跨端契约规范（packages/contracts）

`@repo/contracts` 是前后端通信与 URL 查询参数的唯一真相源，严禁依赖任何其他 `@repo/*` 内部包。

## 1. 导出与编写规则

- **按 Feature 拆分子路径导出**：每个业务域独立一个源文件并在 `package.json` 的 `exports` 中声明（如 `./auth`、`./tasks`），禁止堆叠巨型根 `index.ts`。
- **使用 Zod v4 顶层格式 API**：UUID 统一用 `z.uuid()`、URL 用 `z.url()`，避免使用已弃用的 `z.string().uuid()` 等链式旧写法。
- **URL Search Params 容错**：供前端路由解析的查询 Schema（如 `TaskListSearchSchema`）应配合 `.catch(undefined)`，防止非法 URL 参数导致页面崩溃。

## 2. 统一错误信封（`src/errors.ts`）

所有非 2xx 接口错误统一返回 `ApiErrorSchema`（`code`、`message`、`requestId`、`details?`），前后端分别据此做错误序列化与解析，不透传裸堆栈。

## 3. 演进兼容原则

前后端分离部署存在短时版本窗口；破坏性字段变更须采用 **Expand-and-Contract**（先新增可选字段兼容旧版 → 前后端均上线新版本 → 再移除旧字段）。
