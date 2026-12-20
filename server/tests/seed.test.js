import bcrypt from 'bcrypt';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { User } from '../src/models/User.js';
import { readSeedAccounts, seedAccounts } from '../src/services/seed.service.js';
import { clearTestDatabase, connectTestDatabase, disconnectDatabase } from './helpers/db.js';

const source = {
  SEED_AGENT_NAME: 'Test Agent',
  SEED_AGENT_EMAIL: 'agent@example.test',
  SEED_AGENT_PASSWORD: 'Agent-passw0rd',
  SEED_EMPLOYEE_NAME: 'Test Employee',
  SEED_EMPLOYEE_EMAIL: 'employee@example.test',
  SEED_EMPLOYEE_PASSWORD: 'Employee-passw0rd',
};

beforeAll(connectTestDatabase);
afterAll(disconnectDatabase);
beforeEach(clearTestDatabase);

describe('seeding accounts', () => {
  it('creates one agent and one employee with hashed passwords', async () => {
    await seedAccounts(readSeedAccounts(source));
    const agent = await User.findOne({ role: 'agent' }).select('+passwordHash');

    expect(agent.email).toBe(source.SEED_AGENT_EMAIL);
    expect(await bcrypt.compare(source.SEED_AGENT_PASSWORD, agent.passwordHash)).toBe(true);
    expect(await User.countDocuments({ role: 'employee' })).toBe(1);
  });

  it('can be run twice without duplicating or changing accounts', async () => {
    await seedAccounts(readSeedAccounts(source));
    const second = await seedAccounts(
      readSeedAccounts({ ...source, SEED_AGENT_NAME: 'Renamed Agent' }),
    );

    expect(second).toEqual({ agent: 'already exists', employee: 'already exists' });
    expect(await User.countDocuments()).toBe(2);
    expect((await User.findOne({ role: 'agent' })).name).toBe('Test Agent');
  });

  it('will not promote an existing employee to agent', async () => {
    await User.create({ name: 'Squatter', email: source.SEED_AGENT_EMAIL, passwordHash: 'unused' });

    await expect(seedAccounts(readSeedAccounts(source))).rejects.toThrow('already exists');
    expect(await User.countDocuments({ role: 'agent' })).toBe(0);
  });

  it.each([
    ['missing values', {}],
    ['placeholders', { ...source, SEED_AGENT_PASSWORD: 'replace-with-strong-password' }],
    ['a shared email', { ...source, SEED_EMPLOYEE_EMAIL: source.SEED_AGENT_EMAIL }],
  ])('refuses %s', (label, input) => {
    expect(() => readSeedAccounts(input)).toThrow();
  });
});
