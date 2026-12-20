import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { requireProductionMode } from '../src/config/productionMode.js';

const entry = fileURLToPath(new URL('../src/start.production.js', import.meta.url));

describe('production start', () => {
  it.each([{}, { NODE_ENV: 'production' }])('runs as production given %j', (source) => {
    requireProductionMode(source);

    expect(source.NODE_ENV).toBe('production');
  });

  it.each(['development', 'test', '', 'Production'])('refuses NODE_ENV=%j', (value) => {
    expect(() => requireProductionMode({ NODE_ENV: value })).toThrow('npm start runs in production');
  });

  it('exits with a clear error before starting the server', () => {
    const result = spawnSync(process.execPath, [entry], {
      env: { ...process.env, NODE_ENV: 'development' },
      encoding: 'utf8',
      timeout: 10000,
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('npm start runs in production');
    expect(result.stdout).not.toContain('listening');
  });
});
