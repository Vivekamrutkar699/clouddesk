import { z } from 'zod';

// bcrypt ignores everything after 72 bytes, so longer passwords are rejected.
const fitsBcrypt = (value) => Buffer.byteLength(value, 'utf8') <= 72;

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address'));

const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .refine(fitsBcrypt, 'Password is too long');

// strictObject rejects unknown fields, so a request cannot smuggle in `role`.
export const registerSchema = z.strictObject({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email,
  password: newPassword,
});

export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1, 'Password is required').refine(fitsBcrypt, 'Password is too long'),
});
