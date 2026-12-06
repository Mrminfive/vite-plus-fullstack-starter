#!/usr/bin/env node
import fs from 'node:fs';

/**
 * Angular Commit Message 规范校验（对齐 Angular 官方指南与 @commitlint/config-angular）
 * 格式: <type>(<scope>): <short summary>
 */
const ANGULAR_TYPES = ['build', 'ci', 'docs', 'feat', 'fix', 'perf', 'refactor', 'revert', 'test'];

const HEADER_RE = new RegExp(`^(${ANGULAR_TYPES.join('|')})(?:\\(([a-z0-9._/-]+)\\))?:\\s(.+)$`);
const BYPASS_RE = /^(Merge\b|Revert\s+"|fixup!|squash!|amend!)/;
const MAX_HEADER_LENGTH = 100;

function fail(errors, header) {
  console.error('');
  console.error('❌ Commit message 不符合 Angular 规范：');
  if (header) {
    console.error(`   当前首行: "${header}"`);
  }
  for (const err of errors) {
    console.error(`   - ${err}`);
  }
  console.error('');
  console.error('正确格式: <type>(<scope>): <short summary>');
  console.error(`允许的 type: ${ANGULAR_TYPES.join(', ')}`);
  console.error(
    '规则: scope 小写可选；英文 summary 首字母小写且末尾不加句号；首行 ≤ 100 字符；含正文时第 2 行为空行。',
  );
  console.error('');
  console.error('示例:');
  console.error('  feat(tasks): 支持按状态筛选任务');
  console.error('  fix(api): handle duplicate idempotency key');
  console.error('  build(deps): 升级 vite-plus 到 1.9.0');
  console.error('');
  process.exit(1);
}

const msgFile = process.argv[2];
if (!msgFile) {
  fail(['缺少 commit message 文件路径参数'], '');
}

const rawLines = fs
  .readFileSync(msgFile, 'utf8')
  .split(/\r?\n/)
  .filter((line) => !line.startsWith('#'));

while (rawLines.length > 0 && rawLines[rawLines.length - 1].trim() === '') {
  rawLines.pop();
}

const header = (rawLines[0] ?? '').trim();
if (!header) {
  fail(['Commit message 不能为空'], '');
}

if (BYPASS_RE.test(header)) {
  process.exit(0);
}

const errors = [];

if (header.length > MAX_HEADER_LENGTH) {
  errors.push(`首行长度超出 ${MAX_HEADER_LENGTH} 字符（当前 ${header.length}）`);
}

const match = HEADER_RE.exec(header);
if (!match) {
  errors.push(
    `首行必须符合 "<type>(<scope>): <short summary>" 且 type 属于 [${ANGULAR_TYPES.join(', ')}]`,
  );
} else {
  const [, type, , summary] = match;
  if (type !== 'revert') {
    if (/^[A-Z]/.test(summary)) {
      errors.push('英文 summary 首字母必须小写（Angular 规范）');
    }
    if (/[.。]$/.test(summary)) {
      errors.push('summary 末尾不能带句号（. 或 。）');
    }
  }
}

if (rawLines.length > 1 && rawLines[1].trim() !== '') {
  errors.push('包含 body/footer 时，第 2 行必须为空行');
}

if (errors.length > 0) {
  fail(errors, header);
}
