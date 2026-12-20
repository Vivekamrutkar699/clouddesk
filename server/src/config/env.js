import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z
    .string()
    .min(32)
    .refine((value) => !value.startsWith('replace-with'), 'still the example placeholder'),
  JWT_EXPIRES_IN: z.string().regex(/^\d+[smhd]$/).default('1d'),
  CLIENT_ORIGIN: z.url(),
});

const result = schema.safeParse(process.env);

if (!result.success) {
  // Name the variables that are wrong, but never print their values.
  const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
  throw new Error(`Invalid environment configuration (see server/.env.example):\n${problems.join('\n')}`);
}

const values = result.data;

export const env = {
  nodeEnv: values.NODE_ENV,
  isProduction: values.NODE_ENV === 'production',
  port: values.PORT,
  mongoUri: values.MONGODB_URI,
  jwtSecret: values.JWT_SECRET,
  jwtExpiresIn: values.JWT_EXPIRES_IN,
  clientOrigin: new URL(values.CLIENT_ORIGIN).origin,
};
