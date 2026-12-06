import fs from 'node:fs';
import path from 'node:path';
import { createPgliteHandle } from '@repo/db/client';
import { buildApp } from '../src/app';

const OUTPUT_FILE = path.resolve(
  import.meta.dirname,
  '../../../packages/contracts/generated/openapi.json',
);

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
    fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
    fs.writeFileSync(OUTPUT_FILE, `${JSON.stringify(spec, null, 2)}\n`, 'utf8');
  } finally {
    await app.close();
    await dbHandle.close();
  }
}

void exportOpenApiSpec().catch((err: unknown) => {
  console.error('Failed to export OpenAPI spec:', err);
  process.exit(1);
});
