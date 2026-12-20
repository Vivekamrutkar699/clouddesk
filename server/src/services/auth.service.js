import bcrypt from 'bcrypt';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export const BCRYPT_ROUNDS = 12;

// Compared against when the email is unknown, so both failures take similar time.
const dummyHash = bcrypt.hashSync('no-such-user', BCRYPT_ROUNDS);

export async function registerEmployee({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  try {
    return await User.create({ name, email, passwordHash, role: 'employee' });
  } catch (error) {
    // 11000 is MongoDB's duplicate key error. The unique index also covers races.
    if (error.code === 11000) {
      throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
    }
    throw error;
  }
}

export async function verifyCredentials({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);

  if (!user || !matches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
  }
  return user;
}
