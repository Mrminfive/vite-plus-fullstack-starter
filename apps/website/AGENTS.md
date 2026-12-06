# apps/website/AGENTS.md

## 目录结构与职责边界

`apps/website` 是完全静态的官网与官方文档站，零后端数据依赖；页面与内容按 Feature 垂直组织：

```text
apps/website/
├── docs/                                # 站点自身设计文档（ARCHITECTURE.md、DESIGN.md）
├── content/
│   └── docs/                            # 对外展示的官方文档 Markdown 源文件（数字前缀控制排序）
├── vite.config.ts                       # React + Tailwind v4 插件、@ 别名、5174 端口与 vp test (jsdom)
└── src/
    ├── main.tsx                         # React 根挂载入口
    ├── styles.css                       # Tailwind v4 语义令牌与文档排版样式
    ├── app/                             # 站点顶栏、页脚与根路由装配；仅导入 features/*/public.ts
    │   ├── layout.tsx
    │   └── router.tsx
    ├── test/
    │   └── setup.ts                     # Testing Library 自动清理
    └── features/
        ├── landing/                     # 官网首页切片（components/、routes.tsx、public.ts）
        └── docs/                        # 文档中心切片（lib/doc-registry.ts、components/、routes.tsx、public.ts、__tests__/）
```

## 站点硬边界

- **新增对外官方文档章节时**，直接放入 `apps/website/content/docs/<两位序号>-<slug>.md` 并填写 Frontmatter（`title`、`description`、`order`），无需手改路由表。
- **渲染 Markdown 内容时**，始终经由 `react-markdown` + `remark-gfm` 输出安全 React 节点，禁止使用 `dangerouslySetInnerHTML`。
- **保持站点独立可部署**：禁止依赖 `@repo/db`、`@repo/env/server`、`apps/api` 或 `apps/web` 的内部实现。

**完成条件：**站点改动完成后通过 `vp check`、`vp -C apps/website test run` 与 `vp -C apps/website build`。
