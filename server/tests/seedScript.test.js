import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { User } from '../src/models/User.js';
import {
  assertTestDatabaseUri,
  clearTestDatabase,
  connectTestDatabase,
  disconnectDatabase,
} from './helpers/db.js';

// Runs scripts/seed.js as its own process, in the isolated test database. The script can only
// finish if it closes its database connection, so "it finished" is the cleanup check.
const script = fileURLToPath(new URL('../scripts/seed.js', import.meta.url));

const seedEnv = {
  SEED_AGENT_NAME: 'Test Agent',
  SEED_AGENT_EMAIL: 'agent@example.test',
  SEED_AGENT_PASSWORD: 'Agent-passw0rd',
  SEED_EMPLOYEE_NAME: 'Test Employee',
  SEED_EMPLOYEE_EMAIL: 'employee@example.test',
  SEED_EMPLOYEE_PASSWORD: 'Employee-passw0rd',
};

function runSeed(overrides = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script], {
      env: { ...process.env, NODE_ENV: 'test', ...seedEnv, ...overrides },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, 25000);
    child.once('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
  });
}

beforeAll(async () => {
  assertTestDatabaseUri(process.env.MONGODB_URI); // the child inherits this URI
  await connectTestDatabase();
});
afterAll(disconnectDatabase);
afterEach(clearTestDatabase);

describe('npm run seed (scripts/seed.js)', () => {
  it('creates the two accounts, skips the demo tickets, and exits by itself', async () => {
    const result = await runSeed();

    expect(result.timedOut).toBe(false);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('Support agent: created');
    expect(result.stdout).toContain('Employee: created');
    expect(result.stdout).toContain('Demo tickets: skipped');
    expect(await User.countDocuments()).toBe(2);
  }, 60000);

  it('changes nothing when run again', async () => {
    await runSeed();
    const again = await runSeed();

    expect(again.code).toBe(0);
    expect(again.stdout).toContain('Support agent: already exists');
    expect(await User.countDocuments()).toBe(2);
  }, 60000);

  it.each([
    ['a too-short password', { SEED_AGENT_PASSWORD: 'short' }, 'Check the SEED_* variables'],
    ['an example placeholder', { SEED_AGENT_EMAIL: 'replace-with-agent-email' }, 'Check the SEED_* variables'],
    ['one email for both accounts', { SEED_EMPLOYEE_EMAIL: seedEnv.SEED_AGENT_EMAIL }, 'different email addresses'],
  ])('exits with 1 and creates nothing for %s', async (label, overrides, message) => {
    const result = await runSeed(overrides);

    expect(result.timedOut).toBe(false);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(message);
    expect(result.stderr).not.toContain('Agent-passw0rd');
    expect(await User.countDocuments()).toBe(0);
  }, 60000);

  it('refuses to run in production, before reading any account or connecting', async () => {
    const result = await runSeed({ NODE_ENV: 'production' });

    expect(result.timedOut).toBe(false);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Refusing to seed in production.');
    expect(await User.countDocuments()).toBe(0);
  }, 60000);

  it('exits with 1, and does not print the connection string, when the database is unreachable', async () => {
    const result = await runSeed({ MONGODB_URI: 'mongodb://admin:hunter2@127.0.0.1:1/seedfail_test' });

    expect(result.timedOut).toBe(false);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Could not connect to MongoDB');
    expect(`${result.stdout}${result.stderr}`).not.toMatch(/hunter2|mongodb:/);
  }, 60000);
});
