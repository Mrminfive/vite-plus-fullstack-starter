# 前端 UI/UX 设计规范（apps/web）

本文档定义 `apps/web` 的基础视觉语言、布局骨架与交互反馈约定，确保各 Feature 界面保持一致体验。

## 1. 视觉基础（定义于 `src/styles.css`）

- **色彩基线**：中性石板灰体系（背景 `#f8fafc`、卡片 `#ffffff`、主文本 `#0f172a`、次要元信息 `#64748b`、边框 `#e2e8f0`）。
- **状态语义色**：
  - 成功 / 在线：`#065f46`（浅绿底 `#ecfdf5`）
  - 错误 / 失败：`#991b1b`
  - 常规信息：`#0f172a`
- **布局宽度与圆角**：主容器居中限宽 `860px`，卡片圆角 `12px`，表单控件与列表项圆角 `8px`。

## 2. 页面骨架与公共反馈组件

- **全局顶栏（`src/app/layout.tsx`）**：左侧为路由导航（高亮当前激活项，并在 `Tasks` 展示已选计数），右侧依次放置账号切换器（`UserSwitcher`）与后端健康徽章（`HealthBadge`）。
- **空状态（`shared/components/empty-state.tsx`）**：列表无数据时统一使用 `EmptyState`，提供标题与针对当前登录态的操作引导文案，禁止只留空白区域。
- **全局轻提示（`shared/components/toast-viewport.tsx`）**：固定右下角展示，最多保留最近 3 条，支持手动关闭；写操作成功或接口失败时通过 `useToastActions().push(...)` 反馈。

## 3. 交互状态与无障碍约定

- **加载与错误态**：异步加载显式提示加载状态；错误态使用 `role="alert"`；通知区使用 `aria-live="polite"` 与 `role="status"`。
- **未登录保护态**：当 `useCurrentUser()` 为 `null` 时，写操作控件统一呈现 `disabled` 状态并给出清晰引导文案，同时依赖后端 `401` 门禁做最终裁决。
- **表单控件**：所有输入框与筛选下拉框必须提供可见标签或 `aria-label`，按钮显式声明 `type="button"` / `type="submit"`。
