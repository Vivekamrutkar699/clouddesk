import bcrypt from 'bcrypt';
import { z } from 'zod';
import { User } from '../models/User.js';
import { registerSchema } from '../validators/auth.validators.js';
import { BCRYPT_ROUNDS } from './auth.service.js';

const account = registerSchema.refine(
  (a) => !Object.values(a).some((value) => value.startsWith('replace-with')),
  'still contains an example placeholder',
);

const accountsSchema = z.object({ agent: account, employee: account });

export function readSeedAccounts(source) {
  const read = (prefix) => ({
    name: source[`${prefix}_NAME`],
    email: source[`${prefix}_EMAIL`],
    password: source[`${prefix}_PASSWORD`],
  });
  const result = accountsSchema.safeParse({
    agent: read('SEED_AGENT'),
    employee: read('SEED_EMPLOYEE'),
  });

  if (!result.success) {
    const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Check the SEED_* variables in server/.env:\n${problems.join('\n')}`);
  }
  if (result.data.agent.email === result.data.employee.email) {
    throw new Error('The agent and employee need different email addresses');
  }
  return result.data;
}

// Creates the account only if it is missing. An existing account is never modified,
// so nobody who registered with the agent's email can be promoted by accident.
async function ensureAccount({ name, email, password }, role) {
  const existing = await User.findOne({ email });

  if (existing) {
    if (existing.role !== role) {
      throw new Error(
        `An account for the seed ${role} email already exists as "${existing.role}". Use another email.`,
      );
    }
    return 'already exists';
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  await User.create({ name, email, passwordHash, role });
  return 'created';
}

export async function seedAccounts({ agent, employee }) {
  return {
    agent: await ensureAccount(agent, 'agent'),
    employee: await ensureAccount(employee, 'employee'),
  };
}
