import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

/**
 * 一次原子申请一对互不相同的本机空闲端口（在拿到第二个端口前保持第一个监听占用，杜绝端口复用自碰撞）。
 */
function pickTwoFreePorts(): [number, number] {
  const script = [
    "const net = require('node:net');",
    'const s1 = net.createServer(); const s2 = net.createServer();',
    "s1.listen(0, '127.0.0.1', () => {",
    "  s2.listen(0, '127.0.0.1', () => {",
    '    const p1 = s1.address().port; const p2 = s2.address().port;',
    "    process.stdout.write(p1 + ',' + p2);",
    '    s2.close(() => s1.close());',
    '  });',
    '});',
  ].join('');

  const raw = execFileSync(process.execPath, ['-e', script], { encoding: 'utf8' }).trim();
  const [rawApi, rawWeb] = raw.split(',');
  const apiPort = Number.parseInt(rawApi ?? '', 10);
  const webPort = Number.parseInt(rawWeb ?? '', 10);
  if (!Number.isInteger(apiPort) || apiPort <= 0 || !Number.isInteger(webPort) || webPort <= 0) {
    throw new Error(`Failed to allocate ephemeral ports, received: "${raw}"`);
  }
  return [apiPort, webPort];
}

function parseExplicitPort(envKey: 'E2E_API_PORT' | 'E2E_WEB_PORT'): number | null {
  const raw = process.env[envKey];
  if (raw === undefined || raw === '') {
    return null;
  }
  if (!/^\d+$/.test(raw)) {
    throw new Error(`Invalid ${envKey}="${raw}": expected an integer between 1 and 65535.`);
  }
  const port = Number.parseInt(raw, 10);
  if (port < 1 || port > 65535) {
    throw new Error(`Invalid ${envKey}="${raw}": expected an integer between 1 and 65535.`);
  }
  return port;
}

function resolveIsolatedPorts(): [number, number] {
  const explicitApi = parseExplicitPort('E2E_API_PORT');
  const explicitWeb = parseExplicitPort('E2E_WEB_PORT');

  let apiPort: number;
  let webPort: number;

  if (explicitApi !== null && explicitWeb !== null) {
    apiPort = explicitApi;
    webPort = explicitWeb;
  } else {
    const [free1, free2] = pickTwoFreePorts();
    apiPort = explicitApi ?? (free1 === explicitWeb ? free2 : free1);
    webPort = explicitWeb ?? (free2 === apiPort ? free1 : free2);
  }

  if (apiPort === webPort) {
    throw new Error(`E2E_API_PORT and E2E_WEB_PORT must differ (both resolved to ${apiPort}).`);
  }

  // 回写至 process.env 供 Playwright 子 Worker 继承，确保与 webServer 端口一致
  process.env.E2E_API_PORT = String(apiPort);
  process.env.E2E_WEB_PORT = String(webPort);
  return [apiPort, webPort];
}

const [API_PORT, WEB_PORT] = resolveIsolatedPorts();
const API_URL = `http://127.0.0.1:${API_PORT}`;
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;
const REUSE_SERVER = process.env.E2E_REUSE_SERVER === 'true';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { outputFolder: './playwright-report', open: 'never' }]],
  outputDir: './test-results',
  use: {
    baseURL: WEB_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
      },
    },
  ],
  webServer: [
    {
      command: 'vpx --tsconfig apps/server/tsconfig.json apps/server/src/main.ts',
      cwd: ROOT_DIR,
      url: `${API_URL}/api/v1/health`,
      reuseExistingServer: REUSE_SERVER,
      timeout: 30_000,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        PORT: String(API_PORT),
        HOST: '127.0.0.1',
        DATABASE_URL: '',
        PGLITE_DATA_DIR: '',
        ENABLE_DEMO_AUTH: 'true',
      },
    },
    {
      command: `vp -C apps/web dev --port ${WEB_PORT} --strictPort --host 127.0.0.1`,
      cwd: ROOT_DIR,
      url: WEB_URL,
      reuseExistingServer: REUSE_SERVER,
      timeout: 30_000,
      env: {
        ...process.env,
        API_PROXY_TARGET: API_URL,
      },
    },
  ],
});
