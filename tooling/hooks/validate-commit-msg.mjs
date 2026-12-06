#!/usr/bin/env node
import fs from 'node:fs';

const COMMIT_TYPES = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
];

const CONVENTIONAL_RE = new RegExp(`^(${COMMIT_TYPES.join('|')})(\\([a-z0-9._/-]+\\))?(!)?:\\s.+`);

const BYPASS_RE = /^(Merge\b|Revert\b|fixup!|squash!|amend!)/;

const msgFile = process.argv[2];
if (!msgFile) {
  console.error('❌ 缺少 commit message 文件路径参数。');
  process.exit(1);
}

const raw = fs.readFileSync(msgFile, 'utf8');
const firstLine =
  raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith('#')) ?? '';

if (!firstLine) {
  console.error('❌ Commit message 不能为空。');
  process.exit(1);
}

if (BYPASS_RE.test(firstLine)) {
  process.exit(0);
}

if (!CONVENTIONAL_RE.test(firstLine) || firstLine.length > 100) {
  console.error('');
  console.error('❌ Commit message 格式不符合 Conventional Commits 规范：');
  console.error(`   当前内容: "${firstLine}"`);
  console.error('');
  console.error('正确格式: <type>(<scope>): <subject>（首行不超过 100 字符）');
  console.error(`允许的 type: ${COMMIT_TYPES.join(', ')}`);
  console.error('');
  console.error('示例:');
  console.error('  feat(tasks): 支持按状态筛选任务');
  console.error('  fix(api): 修复重复幂等键返回状态码异常');
  console.error('  chore: 升级 vite-plus 工具链');
  console.error('');
  process.exit(1);
}
