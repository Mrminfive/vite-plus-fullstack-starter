import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

export default defineConfig({
  integrations: [
    starlight({
      title: 'Vite+ Starter',
      description: '基于 Vite+、React 19、Fastify v5 与 PostgreSQL 的全栈垂直分治 Monorepo 模板',
      defaultLocale: 'root',
      locales: {
        root: {
          label: '简体中文',
          lang: 'zh-CN',
        },
      },
      customCss: ['./src/styles/custom.css'],
      sidebar: [
        {
          label: '指南',
          items: [
            { label: '快速开始', slug: 'guides/getting-started' },
            { label: '垂直分治架构', slug: 'guides/architecture' },
            { label: '工具链与质量门禁', slug: 'guides/toolchain' },
            { label: 'Agent Skills 与协作规范', slug: 'guides/skills-and-agents' },
          ],
        },
      ],
    }),
  ],
});
