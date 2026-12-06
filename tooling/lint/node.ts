import type { OxlintOverride } from 'vite-plus/lint';

export const nodeLint = {
  env: {
    node: true,
  },
  rules: {
    'no-console': ['error', { allow: ['warn', 'error'] }],
  },
} satisfies Omit<OxlintOverride, 'files'>;
