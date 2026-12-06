# apps/website/AGENTS.md

官网与官方文档站基于 Astro 7 + Starlight（SSG 静态 HTML 直出，默认零客户端 JS），与业务前后端零运行时耦合。详细设计见 `apps/website/docs/ARCHITECTURE.md`。

## 站点硬边界

- **新增文档章节时**：在 `src/content/docs/guides/<slug>.md` 创建文档，在 `astro.config.mjs` 的 `sidebar` 注册，并在 `tests/build-output.test.ts` 补齐直出 HTML 校验。
- **保持静态直出与零业务耦合**：严禁改回纯客户端 SPA，仅在确需局部交互时使用 Astro Islands；禁止导入工作区业务包或 `apps/web`、`apps/server` 实现。
- **测试顺序陷阱**：`tests/build-output.test.ts` 直接校验 `dist/` 产物，单独跑站点测试前须先执行 `vp -C apps/website run build`。

**完成条件：**站点改动完成后通过 `vp -C apps/website run build`、`vp -C apps/website test run` 与 `vp check`。
