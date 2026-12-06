# apps/website/AGENTS.md

## 目录结构与职责边界

`apps/website` 基于 **Astro 7 + Starlight**，采用静态预渲染（SSG / HTML 直出，默认零客户端 JS），按需可切 Astro SSR 适配器：

```text
apps/website/
├── astro.config.mjs                     # Astro + Starlight 站点、语言与侧边栏导航配置
├── vite.config.ts                       # vp test (node) 测试配置（校验直出 HTML 与搜索索引）
├── docs/                                # 站点自身设计文档（ARCHITECTURE.md、DESIGN.md）
├── tests/
│   └── build-output.test.ts             # 校验 dist/ 下所有页面均为完整 SEO HTML 且含 Pagefind 索引
└── src/
    ├── content.config.ts                # Astro Content Layer 集合定义（docsLoader + docsSchema）
    ├── styles/
    │   └── custom.css                   # Starlight 品牌色与明暗主题覆盖
    └── content/
        └── docs/
            ├── index.mdx                # 官网首页（Starlight splash 模板 + Hero + CardGrid）
            └── guides/                  # 官方文档 Markdown 章节（kebab-case）
```

## 站点硬边界

- **新增官方文档章节时**，在 `src/content/docs/guides/<slug>.md` 新增 Markdown 文档并在 `astro.config.mjs` 的 `sidebar` 中注册；新增页面需同步纳入 `tests/build-output.test.ts` 直出校验。
- **保持零后端耦合与 HTML 直出**：严禁将官网文档站改回纯客户端 SPA，禁止导入 `@repo/db`、`@repo/env/server` 或耦合业务应用内部实现。
- **需要交互式组件岛时**，优先使用纯静态 Astro/Starlight 组件，仅在确需客户端交互的局部引入 Astro Islands（按需水合）。

**完成条件：**站点改动完成后通过 `vp -C apps/website run build`、`vp -C apps/website test run` 与 `vp check`。
