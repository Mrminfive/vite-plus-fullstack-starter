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
        `../${other}/*`,
        `../${other}/**`,
        `../../${other}/*`,
        `../../${other}/**`,
        ...allowedEntries.flatMap((entry) => [
          `!**/features/${other}/${entry}`,
          `!**/features/${other}/${entry}.ts`,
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
 * Builds deterministic Rust-native Oxlint import boundary overrides for:
 * 1. Cross-package layer isolation (web vs api vs contracts)
 * 2. Automatic cross-feature isolation by scanning apps/api & apps/web features/*
 * 3. Intra-feature layer boundaries (routes, services, stores, components, api queries)
 */
export function buildBoundaryOverrides(rootDir: string): OxlintOverride[] {
  const overrides: OxlintOverride[] = [
    // Contracts must remain dependency-free from other workspace packages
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
    // Base web & api cross-layer rules
    {
      files: ['apps/web/src/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: WEB_BASE_PATTERNS,
        }),
      },
    },
    {
      files: ['apps/api/src/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: API_BASE_PATTERNS,
        }),
      },
    },
    // Shared layer must stay strictly domain-free (cannot depend upward on features/ or app/)
    {
      files: ['apps/web/src/shared/**'],
      rules: {
        'no-restricted-imports': makeRestrictedImportsRule({
          patterns: [
            ...WEB_BASE_PATTERNS,
            {
              group: ['**/features/*', '**/features/**', '**/app/*', '**/app/**'],
              message:
                'apps/web/src/shared/** cannot import from features/ or app/; keep shared domain-free.',
            },
          ],
        }),
      },
    },
    // Global Zustand stores under shared/stores/** must still stay pure client UI state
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
                '**/app/*',
                '**/app/**',
                '**/shared/api/*',
              ],
              message: 'Global Zustand store cannot import features, app, or network client.',
            },
          ],
        }),
      },
    },
    // App composition shell: app/** may only import features/*/public.ts or state.ts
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
                '!**/features/*/public',
                '!**/features/*/public.ts',
                '!**/features/*/state',
                '!**/features/*/state.ts',
              ],
              message:
                'apps/web/src/app/** is the composition shell; only import features/*/public.ts or state.ts.',
            },
          ],
        }),
      },
    },
  ];

  // Backend feature isolation + intra-feature layers (routes / service)
  const apiFeatures = listFeatures(path.join(rootDir, 'apps/api/src/features'));
  for (const feature of apiFeatures) {
    const crossPatterns = crossFeaturePatterns(feature, apiFeatures, ['public'], 'Backend');

    overrides.push(
      {
        files: [`apps/api/src/features/${feature}/**`],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            patterns: [...API_BASE_PATTERNS, ...crossPatterns],
          }),
        },
      },
      {
        files: [`apps/api/src/features/${feature}/routes.ts`],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            patterns: [
              ...API_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: ['@repo/db', '@repo/db/*', './repo', './repo.*', './db/*'],
                message: 'routes.ts cannot access database or repo directly; call ./service.ts.',
              },
            ],
          }),
        },
      },
      {
        files: [`apps/api/src/features/${feature}/service.ts`],
        rules: {
          'no-restricted-imports': makeRestrictedImportsRule({
            paths: [
              {
                name: 'fastify',
                message: 'service.ts must stay HTTP-framework agnostic; do not import fastify.',
              },
            ],
            patterns: [...API_BASE_PATTERNS, ...crossPatterns],
          }),
        },
      },
    );
  }

  // Frontend feature isolation + intra-feature layers (store / components / api)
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
        files: [`apps/web/src/features/${feature}/store.ts`],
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
                group: ['**/shared/api/*', './api/*'],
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
            patterns: [
              ...WEB_BASE_PATTERNS,
              ...crossPatterns,
              {
                group: ['**/shared/api/http-client*'],
                message:
                  'Components cannot call http-client directly; use feature api/queries.ts or api/mutations.ts.',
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
                group: ['../store', '../store.*', '../components/*'],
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
