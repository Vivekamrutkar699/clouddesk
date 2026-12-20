import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectDatabase, describeStartupError } from '../src/config/db.js';
import { Ticket } from '../src/models/Ticket.js';
import { User } from '../src/models/User.js';

// Nothing here opens a connection: both database calls are replaced.
const URI = 'mongodb://admin:hunter2@db.example.test:27017/clouddesk';

const failure = () => connectDatabase(URI).catch((error) => error);

afterEach(() => vi.restoreAllMocks());

describe('database startup errors', () => {
  it('reports a connection failure without the message or credentials', async () => {
    const cause = Object.assign(new Error(`bad auth for ${URI}`), {
      name: 'MongoServerError',
      codeName: 'AuthenticationFailed',
    });
    vi.spyOn(mongoose, 'connect').mockRejectedValue(cause);
    const init = vi.spyOn(User, 'init');

    const error = await failure();
    const text = describeStartupError(error);

    expect(error.stage).toBe('connect');
    expect(text).toContain('Could not connect');
    expect(text).toContain('MongoServerError, AuthenticationFailed');
    expect(text).not.toMatch(/hunter2|mongodb:/);
    expect(init).not.toHaveBeenCalled();
  });

  it('also waits for the ticket indexes', async () => {
    vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    vi.spyOn(User, 'init').mockResolvedValue();
    vi.spyOn(Ticket, 'init').mockRejectedValue(new Error('index build failed'));

    expect((await failure()).stage).toBe('indexes');
  });

  it('reports an index failure separately from a connection failure', async () => {
    const cause = Object.assign(new Error('E11000 duplicate key: person@example.test'), {
      name: 'MongoServerError',
      code: 11000,
    });
    vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    vi.spyOn(User, 'init').mockRejectedValue(cause);

    const error = await failure();
    const text = describeStartupError(error);

    expect(error.stage).toBe('indexes');
    expect(text).toContain('could not create the indexes');
    expect(text).toContain('MongoServerError, 11000');
    expect(text).not.toContain('person@example.test');
  });
});
