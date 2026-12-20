import mongoose from 'mongoose';
import { Ticket } from '../models/Ticket.js';
import { User } from '../models/User.js';

const STARTUP_HINTS = {
  connect: 'Could not connect to MongoDB. Check that it is running and that MONGODB_URI is correct.',
  indexes:
    'Connected to MongoDB, but could not create the indexes. Check for duplicate data and database user permissions.',
};

export class DatabaseStartupError extends Error {
  constructor(stage, cause) {
    super(STARTUP_HINTS[stage], { cause });
    this.name = 'DatabaseStartupError';
    this.stage = stage;
  }
}

// Only the error type and code are added: messages can echo the connection string or stored data.
export function describeStartupError(error) {
  const { name, codeName, code } = error.cause;
  const reason = [name, codeName ?? code].filter(Boolean).join(', ');
  return `${error.message} (${reason})`;
}

export async function connectDatabase(uri) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  } catch (error) {
    throw new DatabaseStartupError('connect', error);
  }

  try {
    // Wait for indexes, so the unique email rule exists before any request arrives.
    await User.init();
    await Ticket.init();
  } catch (error) {
    throw new DatabaseStartupError('indexes', error);
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}

export async function isDatabaseHealthy() {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) return false;

  try {
    await mongoose.connection.db.admin().ping();
    return true;
  } catch {
    return false;
  }
}
