import { defineConfig } from 'vite-plus';
import { buildBoundaryOverrides } from './tooling/lint/boundaries';
import { nodeLint } from './tooling/lint/node';
import { reactLint } from './tooling/lint/react';

export default defineConfig({
  defaultPackage: {
    dev: './apps/web',
    build: './apps/web',
    pack: './apps/api',
  },

  fmt: {
    singleQuote: true,
    semi: true,
    printWidth: 100,
    ignorePatterns: [
      '**/dist/**',
      'packages/db/migrations/**',
      '.vite-hooks/_/**',
      '.agents/skills/**',
      'skills-lock.json',
    ],
  },

  lint: {
    plugins: ['typescript', 'unicorn'],
    ignorePatterns: [
      '**/dist/**',
      '**/.vite/**',
      '**/.vite-hooks/_/**',
      '**/.agents/skills/**',
      '**/coverage/**',
      'packages/db/migrations/**',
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
        files: ['apps/website/**'],
        plugins: ['react'],
        rules: {
          'react-hooks/rules-of-hooks': 'error',
          'react-hooks/exhaustive-deps': 'error',
        },
      },
      {
        files: [
          'apps/api/**',
          'packages/db/**',
          'packages/env/src/server.ts',
          'tooling/scripts/**',
        ],
        ...nodeLint,
      },
      {
        files: ['**/*.test.ts', '**/*.test.tsx', '**/*.spec.ts'],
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
      verify: {
        command: 'vp run -r test',
        dependsOn: ['check', '@repo/web#build', '@repo/website#build', '@repo/api#build'],
        cache: false,
      },
    },
  },
});
