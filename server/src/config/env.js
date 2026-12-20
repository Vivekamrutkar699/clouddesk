import { z } from 'zod';

const MAX_TOKEN_LIFETIME_SECONDS = 365 * 24 * 60 * 60;
const SECONDS_PER_UNIT = { s: 1, m: 60, h: 60 * 60, d: 24 * 60 * 60 };

// An origin is scheme, host and optional port: nothing after it and no credentials.
function isWebOrigin(value) {
  if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.href === `${url.origin}/`;
}

function isUsableLifetime(value) {
  const seconds = Number(value.slice(0, -1)) * SECONDS_PER_UNIT[value.at(-1)];
  return seconds > 0 && seconds <= MAX_TOKEN_LIFETIME_SECONDS;
}

const schema = z.object({
  // No default: forgetting it must not silently turn off production settings.
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z
    .string()
    .regex(/^\d+$/, 'must be a whole number')
    .transform(Number)
    .pipe(z.number().min(1).max(65535))
    .default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z
    .string()
    .min(32)
    .refine((value) => !value.startsWith('replace-with'), 'still the example placeholder'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, { message: 'use a number followed by s, m, h or d', abort: true })
    .refine(isUsableLifetime, 'must be more than zero and at most 365 days')
    .default('1d'),
  CLIENT_ORIGIN: z
    .string()
    .refine(isWebOrigin, 'must be an http or https origin such as http://localhost:5173'),
});

export function parseEnv(source) {
  const result = schema.safeParse(source);

  if (!result.success) {
    // Name the variables that are wrong, but never print their values.
    const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(
      `Invalid environment configuration (see server/.env.example):\n${problems.join('\n')}`,
    );
  }

  const values = result.data;

  return {
    nodeEnv: values.NODE_ENV,
    isProduction: values.NODE_ENV === 'production',
    port: values.PORT,
    mongoUri: values.MONGODB_URI,
    jwtSecret: values.JWT_SECRET,
    jwtExpiresIn: values.JWT_EXPIRES_IN,
    clientOrigin: new URL(values.CLIENT_ORIGIN).origin,
  };
}

export const env = parseEnv(process.env);
