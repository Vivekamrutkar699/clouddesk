import mongoose from 'mongoose';
import { User } from '../models/User.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  // Wait for indexes, so the unique email rule exists before any request arrives.
  await User.init();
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
