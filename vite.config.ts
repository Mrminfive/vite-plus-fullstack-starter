import { defineConfig } from 'vite-plus';
import { buildBoundaryOverrides } from './tooling/lint/boundaries';
import { nodeLint } from './tooling/lint/node';
import { reactLint } from './tooling/lint/react';

export default defineConfig({
  defaultPackage: {
    dev: './apps/web',
    build: './apps/web',
    pack: './apps/server',
  },

  fmt: {
    singleQuote: true,
    semi: true,
    printWidth: 100,
    ignorePatterns: [
      '**/dist/**',
      '**/.astro/**',
      'packages/db/migrations/**',
      'packages/contracts/generated/**',
      '.vite-hooks/_/**',
      '.agents/skills/**',
      'skills-lock.json',
      'e2e/playwright-report/**',
      'e2e/test-results/**',
    ],
  },

  lint: {
    plugins: ['typescript', 'unicorn'],
    ignorePatterns: [
      '**/dist/**',
      '**/.vite/**',
      '**/.astro/**',
      '**/.vite-hooks/_/**',
      '**/.agents/skills/**',
      '**/coverage/**',
      'packages/db/migrations/**',
      'packages/contracts/generated/**',
      'e2e/playwright-report/**',
      'e2e/test-results/**',
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'typescript/no-deprecated': 'error',
      'unicorn/filename-case': ['error', { case: 'kebabCase' }],
    },
    overrides: [
      {
        files: ['apps/web/**'],
        ...reactLint,
      },
      {
        files: [
          'apps/server/**',
          'packages/db/**',
          'packages/env/src/server.ts',
          'tooling/**',
          'apps/website/tests/**',
          'e2e/**',
        ],
        ...nodeLint,
      },
      {
        files: ['**/*.test.ts', '**/*.test.tsx'],
        plugins: ['vitest'],
        rules: {
          'vitest/no-disabled-tests': 'error',
          'typescript/no-explicit-any': 'off',
        },
      },
      ...buildBoundaryOverrides(import.meta.dirname),
    ],
  },

  staged: {
    '*': 'vp check --fix',
  },

  test: {
    environment: 'node',
    include: ['tooling/**/*.test.ts'],
  },

  run: {
    enablePrePostScripts: false,
    cache: {
      scripts: true,
      tasks: true,
    },
    tasks: {
      dev: {
        command: 'vp run -r --parallel dev',
        cache: false,
      },
      check: {
        command: 'vp check',
        cache: false,
      },
      boundaries: {
        command: 'vp test run tooling/lint/__tests__/boundaries.test.ts',
        cache: false,
      },
      'openapi-check': {
        command: 'pnpm openapi:check',
        cache: false,
      },
      verify: {
        command: 'pnpm test:boundaries && pnpm openapi:check && vp run -r test',
        dependsOn: ['check', '@repo/web#build', '@repo/website#build', '@repo/server#build'],
        cache: false,
      },
      e2e: {
        command: 'vp exec playwright test --config e2e/playwright.config.ts',
        cache: false,
      },
    },
  },
});
