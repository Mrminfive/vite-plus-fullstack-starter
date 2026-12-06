import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';

const distDir = path.resolve(import.meta.dirname, '../dist');

describe('Astro + Starlight 静态 HTML 直出产物校验', () => {
  const expectedPages = [
    { file: 'index.html', heading: 'Vite+ 全栈垂直分治 Monorepo 模板' },
    { file: 'guides/getting-started/index.html', heading: '快速开始' },
    { file: 'guides/architecture/index.html', heading: '垂直分治架构' },
    { file: 'guides/toolchain/index.html', heading: '工具链与质量门禁' },
    { file: 'guides/skills-and-agents/index.html', heading: 'Agent Skills 与协作规范' },
  ];

  for (const page of expectedPages) {
    it(`pre-renders full SEO HTML for ${page.file}`, () => {
      const fullPath = path.join(distDir, page.file);
      expect(fs.existsSync(fullPath)).toBe(true);

      const html = fs.readFileSync(fullPath, 'utf8');
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<title>');
      expect(html).toContain('name="description"');
      expect(html).toContain(page.heading);
    });
  }

  it('generates Pagefind static search index', () => {
    expect(fs.existsSync(path.join(distDir, 'pagefind'))).toBe(true);
  });
});
