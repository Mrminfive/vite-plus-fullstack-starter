import fs from 'node:fs';
import path from 'node:path';
import type { OxlintOverride } from 'vite-plus/lint';

interface RestrictedPattern {
  group: string[];
  message: string;
}

interface RestrictedPath {
  name: string;
  message: string;
}

function listFeatures(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function makeRestrictedImportsRule(options: {
  paths?: RestrictedPath[];
  patterns?: RestrictedPattern[];
}): ['error', { paths?: RestrictedPath[]; patterns?: RestrictedPattern[] }] {
  return ['error', options];
}

const WEB_BASE_PATTERNS: RestrictedPattern[] = [
  {
    group: ['@repo/db', '@repo/db/*'],
    message: 'Frontend cannot import @repo/db; communicate via @repo/contracts and HTTP API.',
  },
  {
    group: ['@repo/env/server'],
    message: 'Frontend cannot import @repo/env/server; use @repo/env/client.',
  },
  {
    group: ['node:*'],
    message: 'Browser code cannot import Node.js built-in modules.',
  },
];

const API_BASE_PATTERNS: RestrictedPattern[] = [
  {
    group: ['@repo/env/client'],
    message: 'Backend cannot import @repo/env/client; use @repo/env/server.',
  },
  {
    group: ['react', 'react-dom', 'react-router', '@tanstack/react-query', 'zustand'],
    message: 'Backend cannot depend on frontend UI/state libraries.',
  },
];

function crossFeaturePatterns(
  current: string,
  allFeatures: string[],
  allowedEntries: string[],
  sideLabel: string,
): RestrictedPattern[] {
  return allFeatures
    .filter((other) => other !== current)
    .map((other) => ({
      group: [
        `**/features/${other}/*`,
        `**/features/${other}/**`,
        `@/features/${other}/*`,
        `@/features/${other}/**`,
        `../${other}/*`,
        `../${other}/**`,
        `../../${other}/*`,
        `../../${other}/**`,
        ...allowedEntries.flatMap((entry) => [
          `!**/features/${other}/${entry}`,
          `!**/features/${other}/${entry}.ts`,
          `!@/features/${other}/${entry}`,
          `!@/features/${other}/${entry}.ts`,
          `!../${other}/${entry}`,
          `!../${other}/${entry}.ts`,
          `!../../${other}/${entry}`,
          `!../../${other}/${entry}.ts`,
        ]),
      ],
      message: `${sideLabel} feature [${current}] cannot import internals of [${other}]; only ${allowedEntries.join(' / ')} is allowed.`,
    }));
}

/**
 * 构建基于 Rust 原生 Oxlint 的确定性导入边界围栏：
 * 1. 跨包层级隔离（web / api / contracts）
 * 2. 动态扫描 apps/server 与 apps/web 下的 features/* 自动生成跨 Feature 隔离规则
 * 3. Feature 内部各层约束（routes、service、store、components、api）
 */
export function buildBoundaryOverrides(rootDir: string): OxlintOverride[] {
  const overrides: OxlintOverride[] = [
    // contracts 为最底层共享契约，禁止依赖其他工作区内部包
    {
      files: ['packages/contracts/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            {
              group: ['@repo/*'],
              message:
                '@repo/contracts is the lowest shared layer and cannot import other workspace packages.',
            },
          ],
        }),
      },
    },
    // 前后端基础跨层禁令
    {
      files: ['apps/web/src/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: WEB_BASE_PATTERNS,
        }),
      },
    },
    {
      files: ['apps/website/src/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            {
              group: ['@repo/db', '@repo/db/*', '@repo/env/server'],
              message: '官网站点禁止导入后端数据库或服务端环境变量。',
            },
          ],
        }),
      },
    },
    {
      files: ['apps/server/src/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: API_BASE_PATTERNS,
        }),
      },
    },
    // 后端 shared 公共层必须严格领域无关，禁止反向依赖 features/
    {
      files: ['apps/server/src/shared/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            ...API_BASE_PATTERNS,
            {
              group: ['**/features/*', '**/features/**', '../features/*', '../features/**'],
              message:
                'apps/server/src/shared/** cannot import from features/; keep shared domain-free.',
            },
          ],
        }),
      },
    },
    // shared 全局公共层必须严格领域无关，禁止反向依赖 features/ 或 app/
    {
      files: ['apps/web/src/shared/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            ...WEB_BASE_PATTERNS,
            {
              group: [
                '**/features/*',
                '**/features/**',
                '@/features/*',
                '@/features/**',
                '**/app/*',
                '**/app/**',
                '@/app/*',
                '@/app/**',
              ],
              message:
                'apps/web/src/shared/** cannot import from features/ or app/; keep shared domain-free.',
            },
          ],
        }),
      },
    },
    // shared/stores/** 下的全局 Zustand Store 同样只能存放纯客户端 UI 状态
    {
      files: ['apps/web/src/shared/stores/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          paths: [
            {
              name: '@tanstack/react-query',
              message: 'Global Zustand store cannot import TanStack Query.',
            },
          ],
          patterns: [
            ...WEB_BASE_PATTERNS,
            {
              group: [
                '**/features/*',
                '**/features/**',
                '@/features/*',
                '@/features/**',
                '**/app/*',
                '**/app/**',
                '@/app/*',
                '@/app/**',
                '**/shared/api/*',
                '@/shared/api/*',
              ],
              message: 'Global Zustand store cannot import features, app, or network client.',
            },
          ],
        }),
      },
    },
    // 应用装配壳：app/** 仅允许导入各 Feature 的 public.ts 或 state.ts
    {
      files: ['apps/web/src/app/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            ...WEB_BASE_PATTERNS,
            {
              group: [
                '**/features/*/*',
                '**/features/*/**',
                '@/features/*/*',
                '@/features/*/**',
                '!**/features/*/public',
                '!**/features/*/public.ts',
                '!**/features/*/state',
                '!**/features/*/state.ts',
                '!@/features/*/public',
                '!@/features/*/public.ts',
                '!@/features/*/state',
                '!@/features/*/state.ts',
              ],
              message:
                'apps/web/src/app/** is the composition shell; only import features/*/public.ts or state.ts.',
            },
          ],
        }),
      },
    },
  ];

  // 后端 Feature 隔离与内部层级约束（routes / service）
  const serverFeatures = listFeatures(path.join(rootDir, 'apps/server/src/features'));
  for (const feature of serverFeatures) {
    const crossPatterns = crossFeaturePatterns(feature, serverFeatures, ['public'], 'Backend');

    overrides.push(
      {
        files: [`apps/server/src/features/${feature}/**`],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            patterns: [...API_BASE_PATTERNS, ...crossPatterns],
          }),
        },
      },
      {
        files: [
          `apps/server/src/features/${feature}/routes.ts`,
          `apps/server/src/features/${feature}/routes/**`,
        ],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            patterns: [
              ...API_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: [
                  '@repo/db',
                  '@repo/db/*',
                  './repo',
                  './repo.*',
                  '../repo',
                  '../repo.*',
                  './db/*',
                  '../db/*',
                ],
                message: 'routes cannot access database or repo directly; call service.',
              },
            ],
          }),
        },
      },
      {
        files: [
          `apps/server/src/features/${feature}/domain.ts`,
          `apps/server/src/features/${feature}/domain/**`,
          `apps/server/src/features/${feature}/policy.ts`,
          `apps/server/src/features/${feature}/policies/**`,
        ],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            paths: [
              {
                name: 'fastify',
                message:
                  'domain/policy must stay pure and framework-agnostic; do not import fastify.',
              },
              {
                name: 'drizzle-orm',
                message:
                  'domain/policy must stay pure and persistence-agnostic; do not import drizzle-orm.',
              },
            ],
            patterns: [
              ...API_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: [
                  '@repo/db',
                  '@repo/db/*',
                  './db/*',
                  '../db/*',
                  './repo',
                  './repo.*',
                  '../repo',
                  '../repo.*',
                ],
                message: 'domain/policy cannot depend on database, schema, or repo.',
              },
            ],
          }),
        },
      },
      {
        files: [
          `apps/server/src/features/${feature}/repo.ts`,
          `apps/server/src/features/${feature}/repos/**`,
        ],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            paths: [
              {
                name: 'fastify',
                message: 'repo must stay HTTP-framework agnostic; do not import fastify.',
              },
            ],
            patterns: [
              ...API_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: ['**/shared/errors', '**/shared/errors.*', '../../shared/errors*'],
                message:
                  'repo should stay persistence-focused and not throw DomainError; decide errors in service/policy.',
              },
            ],
          }),
        },
      },
      {
        files: [
          `apps/server/src/features/${feature}/service.ts`,
          `apps/server/src/features/${feature}/services/**`,
        ],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            paths: [
              {
                name: 'fastify',
                message: 'service must stay HTTP-framework agnostic; do not import fastify.',
              },
            ],
            patterns: [
              ...API_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: ['./db/*', '../db/*'],
                message: 'service cannot import db/schema directly; persist via repo.',
              },
            ],
          }),
        },
      },
    );
  }

  // 前端 Feature 隔离与内部层级约束（store / components / api）
  const webFeatures = listFeatures(path.join(rootDir, 'apps/web/src/features'));
  for (const feature of webFeatures) {
    const crossPatterns = crossFeaturePatterns(
      feature,
      webFeatures,
      ['public', 'state'],
      'Frontend',
    );

    overrides.push(
      {
        files: [`apps/web/src/features/${feature}/**`],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            patterns: [...WEB_BASE_PATTERNS, ...crossPatterns],
          }),
        },
      },
      {
        files: [
          `apps/web/src/features/${feature}/store.ts`,
          `apps/web/src/features/${feature}/stores/**`,
        ],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            paths: [
              {
                name: '@tanstack/react-query',
                message:
                  'Zustand store cannot import TanStack Query; server state belongs in api/queries.ts.',
              },
            ],
            patterns: [
              ...WEB_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: ['**/shared/api/*', '@/shared/api/*', './api/*', '../api/*'],
                message:
                  'Zustand store cannot perform network I/O; use api/queries.ts or api/mutations.ts.',
              },
            ],
          }),
        },
      },
      {
        files: [`apps/web/src/features/${feature}/components/**`],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            paths: [
              {
                name: '@tanstack/react-query',
                message:
                  'Components are presentation-only; move TanStack Query orchestration into feature hooks/.',
              },
            ],
            patterns: [
              ...WEB_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: [
                  '**/shared/api/*',
                  '@/shared/api/*',
                  '../api/*',
                  '../api/**',
                  './api/*',
                  './api/**',
                ],
                message:
                  'Components cannot import feature api/ or http-client directly; consume props or feature hooks/.',
              },
            ],
          }),
        },
      },
      {
        files: [`apps/web/src/features/${feature}/hooks/**`],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            patterns: [
              ...WEB_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: ['../components/*', '../components/**'],
                message: 'Feature hooks must stay view-agnostic and cannot import components/.',
              },
            ],
          }),
        },
      },
      {
        files: [`apps/web/src/features/${feature}/api/**`],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            patterns: [
              ...WEB_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: ['../store', '../store.*', '../stores/*', '../stores/**', '../components/*'],
                message: 'Feature api layer cannot import UI Zustand store or components.',
              },
            ],
          }),
        },
      },
    );
  }

  return overrides;
}
