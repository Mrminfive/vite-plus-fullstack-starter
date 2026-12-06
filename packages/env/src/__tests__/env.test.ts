import { describe, expect, it } from 'vite-plus/test';
import { parseClientEnv } from '../client';
import { parseServerEnv } from '../server';

describe('environment variable parsing and safety defaults', () => {
  it('enables demo auth by default outside production and disables it by default in production', () => {
    const devEnv = parseServerEnv({});
    expect(devEnv.NODE_ENV).toBe('development');
    expect(devEnv.ENABLE_DEMO_AUTH).toBe(true);
    expect(devEnv.PORT).toBe(3001);
    expect(devEnv.RATE_LIMIT_MAX).toBe(120);
    expect(devEnv.OUTBOX_POLL_INTERVAL_MS).toBe(5_000);

    const prodEnv = parseServerEnv({ NODE_ENV: 'production' });
    expect(prodEnv.ENABLE_DEMO_AUTH).toBe(false);

    const explicitProdEnv = parseServerEnv({
      NODE_ENV: 'production',
      ENABLE_DEMO_AUTH: 'true',
    });
    expect(explicitProdEnv.ENABLE_DEMO_AUTH).toBe(true);
  });

  it('rejects malformed DATABASE_URL and out-of-range PORT', () => {
    expect(() => parseServerEnv({ DATABASE_URL: 'not-a-url' })).toThrow(/Invalid URL/i);
    expect(() => parseServerEnv({ PORT: '70000' })).toThrow(/65535/);
  });

  it('normalizes missing or non-string client API base URL to empty string', () => {
    expect(parseClientEnv({})).toEqual({ VITE_API_BASE_URL: '' });
    expect(parseClientEnv({ VITE_API_BASE_URL: 'https://api.example.com' })).toEqual({
      VITE_API_BASE_URL: 'https://api.example.com',
    });
  });
});
