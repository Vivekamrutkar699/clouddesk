import { describe, expect, it, vi } from 'vitest';
import { clearTestDatabase, connectIfTestDatabase } from './helpers/db.js';
import { runDatabaseUri } from './helpers/runDatabase.js';

describe('per-run test database', () => {
  it('adds the run id and keeps the _test suffix and options', () => {
    expect(runDatabaseUri('mongodb://h/clouddesk_test', 42)).toBe('mongodb://h/clouddesk_42_test');
    expect(runDatabaseUri('mongodb://h/clouddesk_test?w=1', 42)).toBe(
      'mongodb://h/clouddesk_42_test?w=1',
    );
  });

  it('leaves an unsafe name unchanged, so the guard still refuses it', () => {
    expect(runDatabaseUri('mongodb://h/clouddesk', 42)).toBe('mongodb://h/clouddesk');
  });
});

// Nothing here opens a connection, so no database can be written to.
describe('test database guard', () => {
  it.each([
    ['the development database', 'mongodb://127.0.0.1:27017/clouddesk'],
    ['no database name', 'mongodb://127.0.0.1:27017'],
    ['only the suffix', 'mongodb://127.0.0.1:27017/_test'],
    ['_test in the middle', 'mongodb://127.0.0.1:27017/clouddesk_test_backup'],
    ['_test only in an option', 'mongodb://127.0.0.1:27017/clouddesk?appName=x_test'],
    ['_test only in the host', 'mongodb://db_test:27017/clouddesk'],
    ['an empty string', ''],
    ['another kind of URL', 'http://127.0.0.1/clouddesk_test'],
  ])('refuses %s before connecting', async (label, uri) => {
    const connect = vi.fn();

    await expect(connectIfTestDatabase(uri, connect)).rejects.toThrow('Refusing to run tests');
    expect(connect).not.toHaveBeenCalled();
  });

  it('does not repeat credentials from a rejected connection string', async () => {
    const uri = 'mongodb://admin:hunter2@127.0.0.1:27017/clouddesk';
    const error = await connectIfTestDatabase(uri, vi.fn()).catch((e) => e);

    expect(error.message).not.toContain('hunter2');
  });

  it('refuses to delete when not connected to a test database', async () => {
    await expect(clearTestDatabase()).rejects.toThrow('Refusing to run tests');
  });
});
