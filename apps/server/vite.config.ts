import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite-plus';

interface ApiPackageJson {
  dependencies?: Record<string, string>;
}

const SRC_DIR = path.resolve(import.meta.dirname, 'src');

const pkg = JSON.parse(
  fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as ApiPackageJson;

// 自动外部化所有非工作区运行时依赖（含子路径），避免新增依赖后遗漏手工清单
const externalRuntimeDeps = Object.keys(pkg.dependencies ?? {})
  .filter((name) => !name.startsWith('@repo/'))
  .map((name) => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:/|$)`));

export default defineConfig({
  resolve: {
    alias: {
      '@': SRC_DIR,
    },
  },
  pack: {
    entry: ['src/main.ts'],
    format: 'esm',
    platform: 'node',
    target: 'node24',
    clean: true,
    dts: false,
    alias: {
      '@': SRC_DIR,
    },
    deps: {
      // 将内部工作区源码包内联打进 dist，外部运行时与日志 Worker 保持外部化
      alwaysBundle: [/^@repo\//],
      neverBundle: [...externalRuntimeDeps, 'pino', /^pino-/],
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
  },
});
