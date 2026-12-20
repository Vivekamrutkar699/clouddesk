import { createServer } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShutdown, describeListenError } from '../src/config/lifecycle.js';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const listening = () =>
  new Promise((resolve) => {
    const server = createServer((req, res) => res.end('ok')).listen(0, () => resolve(server));
  });
const canConnect = (port) =>
  fetch(`http://127.0.0.1:${port}/`).then(
    () => true,
    () => false,
  );

describe('describeListenError', () => {
  it('tells the user what to do when the port is taken', () => {
    const text = describeListenError({ code: 'EADDRINUSE' }, 4000);

    expect(text).toContain('Port 4000 is already in use');
    expect(text).toContain('PORT');
  });

  it('explains a refused port', () => {
    expect(describeListenError({ code: 'EACCES' }, 80)).toContain('not allowed to listen on port 80');
  });

  it('names the error code for anything else, without the raw message', () => {
    const text = describeListenError({ code: 'EOTHER', message: 'detail with /private/path' }, 4000);

    expect(text).toContain('EOTHER');
    expect(text).not.toContain('/private/path');
  });
});

describe('createShutdown', () => {
  it('stops the real server, then closes the database, then exits with 0', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const server = await listening();
    const { port } = server.address();
    const order = [];
    const closeDatabase = vi.fn(async () => order.push('database'));
    const exit = vi.fn((code) => order.push(`exit ${code}`));
    expect(await canConnect(port)).toBe(true);

    await createShutdown({ server, closeDatabase, exit })('SIGTERM');

    expect(server.listening).toBe(false);
    expect(await canConnect(port)).toBe(false);
    expect(order).toEqual(['database', 'exit 0']);
  });

  it('does not wait for a connection that is only being kept alive', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const server = await listening();
    const { port } = server.address();
    // keepalive leaves an idle socket open after the response, as a browser does.
    await fetch(`http://127.0.0.1:${port}/`, { headers: { Connection: 'keep-alive' } });
    const exit = vi.fn();

    await createShutdown({ server, closeDatabase: async () => {}, exit, timeoutMs: 5000 })('SIGINT');

    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('ignores a second signal while it is already shutting down', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const server = await listening();
    const closeDatabase = vi.fn(async () => {});
    const exit = vi.fn();
    const shutdown = createShutdown({ server, closeDatabase, exit });

    await Promise.all([shutdown('SIGINT'), shutdown('SIGINT')]);

    expect(closeDatabase).toHaveBeenCalledOnce();
    expect(exit).toHaveBeenCalledOnce();
  });

  it('exits with 1 and does not leak details when the database cannot close', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const server = await listening();
    const exit = vi.fn();
    const closeDatabase = async () => {
      throw new Error('close failed');
    };

    await createShutdown({ server, closeDatabase, exit })('SIGTERM');

    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(logged).toHaveBeenCalledWith('Shutdown failed: close failed');
  });

  it('exits with 1 when requests do not finish in time', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // A server whose close never finishes, like a request that never ends.
    const server = { close: vi.fn(), closeIdleConnections: vi.fn() };
    const exit = vi.fn();

    createShutdown({ server, closeDatabase: async () => {}, exit, timeoutMs: 1000 })('SIGTERM');
    expect(exit).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);

    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
  });
});
