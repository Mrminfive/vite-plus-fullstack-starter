import fs from 'node:fs';
import path from 'node:path';
import { createPgliteHandle } from '@repo/db/client';
import { buildApp } from '@/app';

const OUTPUT_FILE = path.resolve(
  import.meta.dirname,
  '../../../packages/contracts/generated/openapi.json',
);
const CHECK_ONLY = process.argv.includes('--check');

async function exportOpenApiSpec() {
  const dbHandle = await createPgliteHandle();
  const app = await buildApp({
    dbHandle,
    logger: false,
    rateLimitMax: 0,
  });

  try {
    await app.ready();
    const spec = app.swagger();
    const serialized = `${JSON.stringify(spec, null, 2)}\n`;

    if (CHECK_ONLY) {
      if (!('openapi' in spec) || !spec.paths || Object.keys(spec.paths).length === 0) {
        console.error('Generated OpenAPI spec is invalid or contains no paths.');
        process.exitCode = 1;
        return;
      }
      if (fs.existsSync(OUTPUT_FILE)) {
        const existing = fs.readFileSync(OUTPUT_FILE, 'utf8');
        if (existing !== serialized) {
          console.error(
            'Local OpenAPI snapshot is out of date. Run "pnpm openapi:export" to refresh packages/contracts/generated/openapi.json.',
          );
          process.exitCode = 1;
        }
      }
      return;
    }

    fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
    fs.writeFileSync(OUTPUT_FILE, serialized, 'utf8');
  } finally {
    await app.close();
    await dbHandle.close();
  }
}

void exportOpenApiSpec().catch((err: unknown) => {
  console.error('Failed to export OpenAPI spec:', err);
  process.exit(1);
});
