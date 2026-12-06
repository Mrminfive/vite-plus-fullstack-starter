#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

/**
 * 将对外暴露的 skills/<name> 目录以相对软链接方式同步到 .agents/skills/<name>：
 * - 不影响 .agents/skills/ 下的第三方 Skill（.gitignore 忽略）与项目开发 Skill（Git 白名单追踪）
 * - 自动清理已删除对外 Skill 残留的失效软链接
 */
const rootDir = path.resolve(import.meta.dirname, '../..');
const ownSkillsDir = path.join(rootDir, 'skills');
const agentSkillsDir = path.join(rootDir, '.agents', 'skills');

fs.mkdirSync(agentSkillsDir, { recursive: true });

const ownSkills = fs.existsSync(ownSkillsDir)
  ? fs
      .readdirSync(ownSkillsDir, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isDirectory() && fs.existsSync(path.join(ownSkillsDir, entry.name, 'SKILL.md')),
      )
      .map((entry) => entry.name)
      .sort()
  : [];

const ownSkillSet = new Set(ownSkills);

// 清理指向 ../../skills/* 但源目录已删除的悬空软链接
for (const entry of fs.readdirSync(agentSkillsDir, { withFileTypes: true })) {
  if (!entry.isSymbolicLink()) {
    continue;
  }
  const linkPath = path.join(agentSkillsDir, entry.name);
  const target = fs.readlinkSync(linkPath);
  if (target.startsWith('../../skills/') && !ownSkillSet.has(entry.name)) {
    fs.unlinkSync(linkPath);
  }
}

// 为每个项目自有 Skill 建立相对路径软链接
for (const name of ownSkills) {
  const linkPath = path.join(agentSkillsDir, name);
  const expectedTarget = path.posix.join('..', '..', 'skills', name);

  if (fs.existsSync(linkPath) || fs.lstatSync(linkPath, { throwIfNoEntry: false })) {
    const stat = fs.lstatSync(linkPath);
    if (stat.isSymbolicLink() && fs.readlinkSync(linkPath) === expectedTarget) {
      continue;
    }
    if (stat.isSymbolicLink()) {
      fs.unlinkSync(linkPath);
    } else {
      console.warn(`跳过 ${linkPath}：已存在非软链接路径，请手动确认是否与外部 Skill 同名。`);
      continue;
    }
  }

  fs.symlinkSync(expectedTarget, linkPath, 'dir');
}
