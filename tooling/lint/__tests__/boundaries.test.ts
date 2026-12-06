import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';

const ROOT_DIR = path.resolve(import.meta.dirname, '../../..');

interface ProbeFile {
  relPath: string;
  content: string;
}

function collectMissingAncestors(dir: string): string[] {
  const missing: string[] = [];
  let cursor = dir;
  while (cursor.startsWith(ROOT_DIR) && !fs.existsSync(cursor)) {
    missing.push(cursor);
    const parent = path.dirname(cursor);
    if (parent === cursor) {
      break;
    }
    cursor = parent;
  }
  return missing.reverse();
}

function withProbeFiles<T>(files: readonly ProbeFile[], run: (absPaths: string[]) => T): T {
  const createdFiles: string[] = [];
  const createdDirs: string[] = [];

  const cleanup = () => {
    for (const absPath of createdFiles.splice(0)) {
      fs.rmSync(absPath, { force: true });
    }
    for (const dir of createdDirs.splice(0).reverse()) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };

  const onSigInt = () => {
    cleanup();
    process.exit(130);
  };
  const onSigTerm = () => {
    cleanup();
    process.exit(143);
  };

  process.once('exit', cleanup);
  process.once('SIGINT', onSigInt);
  process.once('SIGTERM', onSigTerm);
  try {
    for (const file of files) {
      const absPath = path.join(ROOT_DIR, file.relPath);
      const missingDirs = collectMissingAncestors(path.dirname(absPath));
      if (missingDirs.length > 0) {
        fs.mkdirSync(path.dirname(absPath), { recursive: true });
        createdDirs.push(...missingDirs);
      }
      fs.writeFileSync(absPath, file.content, 'utf8');
      createdFiles.push(absPath);
    }
    return run(createdFiles);
  } finally {
    process.off('exit', cleanup);
    process.off('SIGINT', onSigInt);
    process.off('SIGTERM', onSigTerm);
    cleanup();
  }
}

function runVp(args: string[]) {
  const res = spawnSync('vp', args, {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  });
  return {
    status: res.status ?? 1,
    output: `${res.stdout ?? ''}\n${res.stderr ?? ''}`,
  };
}

describe('Architecture boundary enforcement (positive & negative probes)', () => {
  const suffix = `${process.pid}-${Date.now()}`;

  it('allows valid imports across contracts, features, and public/state entrypoints', () => {
    const probes: ProbeFile[] = [
      {
        relPath: `packages/contracts/src/boundary-ok-${suffix}.ts`,
        content: `import { z } from 'zod';\nimport { ApiErrorSchema } from './errors';\nexport const OkSchema = z.object({ err: ApiErrorSchema });\n`,
      },
      {
        relPath: `apps/web/src/features/tasks/hooks/boundary-ok-${suffix}.ts`,
        content: `import { useCurrentUser } from '@/features/auth/public';\nexport const okHook = () => useCurrentUser;\n`,
      },
      {
        relPath: `apps/server/src/features/tasks/domain/boundary-ok-${suffix}.ts`,
        content: `import { DomainError } from '@/shared/errors';\nexport const okErr = () => new DomainError({ code: 'CONFLICT', message: 'ok' });\n`,
      },
    ];

    withProbeFiles(probes, () => {
      const result = runVp(['lint', ...probes.map((p) => p.relPath)]);
      expect({ status: result.status, output: result.output }).toMatchObject({ status: 0 });
    });
  });

  it('blocks illegal cross-package, cross-feature, intra-feature alias, shell/events, subpath, and e2e imports with remediation messages', () => {
    const cases: Array<{ probe: ProbeFile; expectedImport: string; expectedMessage: RegExp }> = [
      {
        probe: {
          relPath: `packages/contracts/src/boundary-bad-rel-${suffix}.ts`,
          content: `import { parseClientEnv } from '../../env/src/client';\nexport const leaked = parseClientEnv;\n`,
        },
        expectedImport: '../../env/src/client',
        expectedMessage: /@repo\/contracts is the lowest shared layer/i,
      },
      {
        probe: {
          relPath: `packages/contracts/src/boundary-bad-pkg-${suffix}.ts`,
          content: `import { parseClientEnv } from '@repo/env/client';\nexport const leaked = parseClientEnv;\n`,
        },
        expectedImport: '@repo/env/client',
        expectedMessage: /@repo\/contracts is the lowest shared layer/i,
      },
      {
        probe: {
          relPath: `apps/web/src/features/tasks/hooks/boundary-bad-cross-${suffix}.ts`,
          content: `import { authQueries } from '@/features/auth/api/queries';\nexport const leaked = authQueries;\n`,
        },
        expectedImport: '@/features/auth/api/queries',
        expectedMessage: /cannot import internals of \[auth\]/i,
      },
      {
        probe: {
          relPath: `apps/web/src/features/tasks/components/boundary-bad-alias-${suffix}.ts`,
          content: `import { tasksQueries } from '@/features/tasks/api/queries';\nexport const leaked = tasksQueries;\n`,
        },
        expectedImport: '@/features/tasks/api/queries',
        expectedMessage: /Components cannot import feature api/i,
      },
      {
        probe: {
          relPath: `apps/server/src/features/tasks/domain/boundary-bad-subpath-${suffix}.ts`,
          content: `import { pgTable } from 'drizzle-orm/pg-core';\nexport const leaked = pgTable;\n`,
        },
        expectedImport: 'drizzle-orm/pg-core',
        expectedMessage: /domain\/policy\/events must remain pure/i,
      },
      {
        probe: {
          relPath: `apps/server/src/features/tasks/events/boundary-bad-events-${suffix}.ts`,
          content: `import { pgTable } from 'drizzle-orm/pg-core';\nexport const leaked = pgTable;\n`,
        },
        expectedImport: 'drizzle-orm/pg-core',
        expectedMessage: /domain\/policy\/events must remain pure/i,
      },
      {
        probe: {
          relPath: `apps/server/src/plugins/boundary-bad-plugin-${suffix}.ts`,
          content: `import { createTasksRepo } from '@/features/tasks/repo';\nexport const leaked = createTasksRepo;\n`,
        },
        expectedImport: '@/features/tasks/repo',
        expectedMessage: /Backend app shell and global plugins can only import/i,
      },
      {
        probe: {
          relPath: `e2e/tests/boundary-bad-e2e-${suffix}.ts`,
          content: `import { TaskSchema } from '@repo/contracts/tasks';\nexport const leaked = TaskSchema;\n`,
        },
        expectedImport: '@repo/contracts/tasks',
        expectedMessage: /e2e\/\*\* must stay black-box/i,
      },
    ];

    withProbeFiles(
      cases.map((c) => c.probe),
      () => {
        const result = runVp(['lint', ...cases.map((c) => c.probe.relPath)]);
        expect(result.status).not.toBe(0);
        for (const item of cases) {
          expect(result.output).toContain(
            `eslint(no-restricted-imports): '${item.expectedImport}'`,
          );
          expect(result.output).toMatch(item.expectedMessage);
        }
      },
    );
  });

  it('blocks relative cross-package escape at TypeScript compiler level via rootDir', () => {
    const probe: ProbeFile = {
      relPath: `packages/contracts/src/boundary-bad-tsc-${suffix}.ts`,
      content: `import { parseClientEnv } from '../../env/src/client';\nexport const leaked = parseClientEnv;\n`,
    };

    withProbeFiles([probe], () => {
      const result = runVp(['exec', 'tsc', '-p', 'packages/contracts/tsconfig.json', '--noEmit']);
      expect(result.status).not.toBe(0);
      expect(result.output).toMatch(/TS6059|rootDir/i);
    });
  });
});
