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
    group: ['@repo/db', '@repo/db/*', '@repo/db/**'],
    message:
      'Frontend cannot import @repo/db; communicate with backend via @repo/contracts and @/shared/api/http-client.',
  },
  {
    group: ['@repo/env/server'],
    message: 'Frontend cannot import @repo/env/server; use @repo/env/client instead.',
  },
  {
    group: ['node:*'],
    message: 'Browser code cannot import Node.js built-in modules.',
  },
  {
    group: ['**/apps/server/*', '**/apps/server/**'],
    message: 'Frontend cannot import apps/server internals; share types via @repo/contracts.',
  },
];

const API_BASE_PATTERNS: RestrictedPattern[] = [
  {
    group: ['@repo/env/client'],
    message: 'Backend cannot import @repo/env/client; use @repo/env/server instead.',
  },
  {
    group: [
      'react',
      'react/*',
      'react/**',
      'react-dom',
      'react-dom/*',
      'react-dom/**',
      'react-router',
      'react-router/*',
      'react-router/**',
      '@tanstack/react-query',
      '@tanstack/react-query/*',
      '@tanstack/react-query/**',
      'zustand',
      'zustand/*',
      'zustand/**',
    ],
    message: 'Backend cannot depend on frontend UI/state libraries.',
  },
  {
    group: ['**/apps/web/*', '**/apps/web/**'],
    message: 'Backend cannot import apps/web internals; share types via @repo/contracts.',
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
        `**/features/${other}`,
        `**/features/${other}/*`,
        `**/features/${other}/**`,
        `@/features/${other}`,
        `@/features/${other}/*`,
        `@/features/${other}/**`,
        `../${other}`,
        `../${other}/*`,
        `../${other}/**`,
        `../../${other}/*`,
        `../../${other}/**`,
        `../../../${other}/*`,
        `../../../${other}/**`,
        ...allowedEntries.flatMap((entry) => [
          `!**/features/${other}/${entry}`,
          `!**/features/${other}/${entry}.ts`,
          `!@/features/${other}/${entry}`,
          `!@/features/${other}/${entry}.ts`,
          `!../${other}/${entry}`,
          `!../${other}/${entry}.ts`,
          `!../../${other}/${entry}`,
          `!../../${other}/${entry}.ts`,
          `!../../../${other}/${entry}`,
          `!../../../${other}/${entry}.ts`,
        ]),
      ],
      message: `${sideLabel} feature [${current}] cannot import internals of [${other}]; import from @/features/${other}/${allowedEntries.join(' or @/features/' + other + '/')} instead.`,
    }));
}

/**
 * 构建基于 Rust 原生 Oxlint 的确定性导入边界围栏：
 * 1. 跨包层级隔离（packages/*、apps/*、e2e/*）
 * 2. 动态扫描 apps/server 与 apps/web 下的 features/* 自动生成跨 Feature 隔离规则
 * 3. Feature 内部各层约束（同时拦截相对路径与 @/features/<self>/* 别名）
 */
export function buildBoundaryOverrides(rootDir: string): OxlintOverride[] {
  const overrides: OxlintOverride[] = [
    // contracts 为最底层共享契约，禁止依赖其他工作区内部包或相对路径逃逸
    {
      files: ['packages/contracts/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            {
              group: ['@repo/*', '@repo/**', '../../*', '../../**', '**/packages/**', '**/apps/**'],
              message:
                '@repo/contracts is the lowest shared layer and cannot import other workspace packages or escape its package root; keep schemas self-contained with Zod.',
            },
          ],
        }),
      },
    },
    // db 底座严格领域无关，禁止反向依赖其他工作区包或业务框架
    {
      files: ['packages/db/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            {
              group: [
                '@repo/*',
                '@repo/**',
                '../../*',
                '../../**',
                '**/packages/**',
                '**/apps/**',
                'fastify',
                'fastify/**',
                '@fastify/**',
                'react',
                'react/**',
              ],
              message:
                '@repo/db is a domain-free database foundation; place business table schemas inside apps/server/src/features/<name>/db/schema.ts.',
            },
          ],
        }),
      },
    },
    // env 校验层禁止反向依赖其他工作区包
    {
      files: ['packages/env/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            {
              group: ['@repo/*', '@repo/**', '../../*', '../../**', '**/packages/**', '**/apps/**'],
              message:
                '@repo/env is a foundational env layer and cannot import other workspace packages or escape its package root.',
            },
          ],
        }),
      },
    },
    // E2E 浏览器集成测试必须黑盒运行，严禁导入业务源码或工作区内部包
    {
      files: ['e2e/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            {
              group: [
                '@repo/*',
                '@repo/**',
                '../apps/*',
                '../apps/**',
                '../packages/*',
                '../packages/**',
                '**/apps/*',
                '**/apps/**',
                '**/packages/*',
                '**/packages/**',
              ],
              message:
                'e2e/** must stay black-box over HTTP/browser boundaries; do not import workspace packages or app source code.',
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
              group: [
                '@repo/db',
                '@repo/db/*',
                '@repo/db/**',
                '@repo/env/server',
                '@repo/contracts',
                '@repo/contracts/*',
                '@repo/contracts/**',
                '**/apps/web/*',
                '**/apps/web/**',
                '**/apps/server/*',
                '**/apps/server/**',
              ],
              message:
                'apps/website must remain decoupled from backend/app internals; keep docs and marketing pages self-contained.',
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
    // 后端应用装配壳与全局插件：仅允许导入各 Feature 的 public.ts 公开入口
    {
      files: ['apps/server/src/app.ts', 'apps/server/src/main.ts', 'apps/server/src/plugins/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            ...API_BASE_PATTERNS,
            {
              group: [
                '**/features/*',
                '**/features/*/*',
                '**/features/*/**',
                '@/features/*',
                '@/features/*/*',
                '@/features/*/**',
                '!**/features/*/public',
                '!**/features/*/public.ts',
                '!@/features/*/public',
                '!@/features/*/public.ts',
              ],
              message:
                'Backend app shell and global plugins can only import @/features/*/public; do not bypass feature boundaries.',
            },
          ],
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
              group: [
                '**/features/*',
                '**/features/**',
                '@/features/*',
                '@/features/**',
                '../features/*',
                '../features/**',
              ],
              message:
                'apps/server/src/shared/** cannot import from features/; keep shared domain-free and augment extension points from the owning feature.',
            },
          ],
        }),
      },
    },
    // 前端 shared 全局公共层必须严格领域无关，禁止反向依赖 features/ 或 app/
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
                '@tanstack/react-query/*',
                '**/features/*',
                '**/features/**',
                '@/features/*',
                '@/features/**',
                '**/app/*',
                '**/app/**',
                '@/app/*',
                '@/app/**',
                '**/shared/api/*',
                '**/shared/api/**',
                '@/shared/api/*',
                '@/shared/api/**',
                '../api/*',
                '../api/**',
              ],
              message:
                'Global Zustand store cannot import features, app, TanStack Query, or network client.',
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
                '**/features/*',
                '**/features/*/*',
                '**/features/*/**',
                '@/features/*',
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
                'apps/web/src/app/** is the composition shell; only import @/features/*/public or @/features/*/state.',
            },
          ],
        }),
      },
    },
  ];

  // 后端 Feature 隔离与内部层级约束（routes / domain / policy / repo / service）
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
                  '@repo/db/**',
                  './repo',
                  './repo.*',
                  '../repo',
                  '../repo.*',
                  '../../repo',
                  '../../repo.*',
                  './repos/*',
                  './repos/**',
                  '../repos/*',
                  '../repos/**',
                  './db/*',
                  './db/**',
                  '../db/*',
                  '../db/**',
                  '../../db/**',
                  `@/features/${feature}/repo`,
                  `@/features/${feature}/repo.*`,
                  `@/features/${feature}/repos/**`,
                  `@/features/${feature}/db/**`,
                ],
                message:
                  'routes cannot access database or repo directly; delegate persistence and orchestration to service.ts.',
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
          `apps/server/src/features/${feature}/events.ts`,
          `apps/server/src/features/${feature}/events/**`,
        ],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            paths: [
              {
                name: 'fastify',
                message:
                  'domain/policy/events must stay pure and framework-agnostic; do not import fastify.',
              },
              {
                name: 'drizzle-orm',
                message:
                  'domain/policy/events must stay pure and persistence-agnostic; do not import drizzle-orm.',
              },
            ],
            patterns: [
              ...API_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: [
                  'fastify/*',
                  'fastify/**',
                  '@fastify/*',
                  '@fastify/**',
                  'drizzle-orm/*',
                  'drizzle-orm/**',
                  '@repo/db',
                  '@repo/db/*',
                  '@repo/db/**',
                  './db/*',
                  './db/**',
                  '../db/*',
                  '../db/**',
                  '../../db/**',
                  './repo',
                  './repo.*',
                  '../repo',
                  '../repo.*',
                  '../../repo',
                  '../../repo.*',
                  './repos/*',
                  './repos/**',
                  '../repos/*',
                  '../repos/**',
                  `@/features/${feature}/db/**`,
                  `@/features/${feature}/repo`,
                  `@/features/${feature}/repo.*`,
                  `@/features/${feature}/repos/**`,
                ],
                message:
                  'domain/policy/events must remain pure and cannot depend on Fastify, Drizzle, database, schema, or repo.',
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
                group: [
                  'fastify/*',
                  'fastify/**',
                  '@fastify/*',
                  '@fastify/**',
                  '**/shared/errors',
                  '**/shared/errors.*',
                  '@/shared/errors',
                  '@/shared/errors.*',
                  '../../shared/errors*',
                ],
                message:
                  'repo must stay persistence-focused without Fastify or DomainError; decide domain errors in service.ts or policy.ts.',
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
                group: [
                  'fastify/*',
                  'fastify/**',
                  '@fastify/*',
                  '@fastify/**',
                  './db/*',
                  './db/**',
                  '../db/*',
                  '../db/**',
                  '../../db/**',
                  `@/features/${feature}/db/**`,
                ],
                message:
                  'service cannot import Fastify or db/schema directly; persist via repo.ts and keep HTTP handling in routes.ts.',
              },
            ],
          }),
        },
      },
    );
  }

  // 前端 Feature 隔离与内部层级约束（store / components / hooks / api）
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
                group: [
                  '@tanstack/react-query/*',
                  '**/shared/api/*',
                  '**/shared/api/**',
                  '@/shared/api/*',
                  '@/shared/api/**',
                  './api/*',
                  './api/**',
                  '../api/*',
                  '../api/**',
                  `@/features/${feature}/api/*`,
                  `@/features/${feature}/api/**`,
                ],
                message:
                  'Zustand store cannot perform network I/O; move server reads/writes to api/queries.ts or api/mutations.ts.',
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
                  '@tanstack/react-query/*',
                  '**/shared/api/*',
                  '**/shared/api/**',
                  '@/shared/api/*',
                  '@/shared/api/**',
                  '../api/*',
                  '../api/**',
                  '../../api/**',
                  './api/*',
                  './api/**',
                  `@/features/${feature}/api/*`,
                  `@/features/${feature}/api/**`,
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
                group: [
                  '../components/*',
                  '../components/**',
                  '../../components/**',
                  `@/features/${feature}/components/*`,
                  `@/features/${feature}/components/**`,
                ],
                message:
                  'Feature hooks must stay view-agnostic and cannot import components/; expose flat view-model data and actions instead.',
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
                group: [
                  '../store',
                  '../store.*',
                  '../../store',
                  '../../store.*',
                  '../stores/*',
                  '../stores/**',
                  '../../stores/*',
                  '../../stores/**',
                  '../components/*',
                  '../components/**',
                  '../../components/*',
                  '../../components/**',
                  `@/features/${feature}/store`,
                  `@/features/${feature}/store.*`,
                  `@/features/${feature}/stores/**`,
                  `@/features/${feature}/components/*`,
                  `@/features/${feature}/components/**`,
                ],
                message:
                  'Feature api layer cannot import UI Zustand store or components; bridge them inside hooks/.',
              },
            ],
          }),
        },
      },
    );
  }

  return overrides;
}
