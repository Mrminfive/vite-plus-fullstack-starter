import pluginQuery from '@tanstack/eslint-plugin-query';
import type { OxlintOverride } from 'vite-plus/lint';

export const reactLint = {
  plugins: ['react'],
  jsPlugins: ['@tanstack/eslint-plugin-query'],
  rules: {
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'error',
    ...pluginQuery.configs.recommended.rules,
  },
} satisfies Omit<OxlintOverride, 'files'>;
