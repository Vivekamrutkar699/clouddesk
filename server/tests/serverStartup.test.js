import { createServer } from 'node:http';
import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertTestDatabaseUri } from './helpers/db.js';

// These tests run the real src/server.js start-up file. Everything that could affect the
// machine is replaced: process.exit, the signal handlers (they are recorded, not registered),
// the console, and (where noted) the database, the app and the frontend check. No real signal
// is ever sent, so the tests behave the same on Windows, macOS and Linux.
const DB = '../src/config/db.js';
const APP = '../src/app.js';
const FRONTEND = '../src/middleware/frontend.js';
const REAL_SIGNALS = ['SIGINT', 'SIGTERM'];
const listenersBefore = Object.fromEntries(REAL_SIGNALS.map((s) => [s, process.listenerCount(s)]));

class ExitCalled extends Error {
  constructor(code) {
    super(`process.exit(${code})`);
    this.exitCode = code;
  }
}

let exit;
let errors;
let logs;
let signalHandlers;
let blocker;

// `exitThrows` stops the start-up file at the exit call, like a real exit would.
function start({ exitThrows = false, env = {} } = {}) {
  vi.resetModules();
  // src/ modules are loaded again, but mongoose is shared, so forget the models first.
  mongoose.deleteModel(/.*/);
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);

  exit = vi.spyOn(process, 'exit').mockImplementation((code) => {
    if (exitThrows) throw new ExitCalled(code);
  });
  errors = [];
  logs = [];
  vi.spyOn(console, 'error').mockImplementation((message) => errors.push(String(message)));
  vi.spyOn(console, 'log').mockImplementation((message) => logs.push(String(message)));
  signalHandlers = {};
  const realOn = process.on.bind(process);
  vi.spyOn(process, 'on').mockImplementation((event, handler) => {
    if (!REAL_SIGNALS.includes(event)) return realOn(event, handler);
    signalHandlers[event] = handler;
    return process;
  });

  return import('../src/server.js');
}

const mockModule = (path, overrides) =>
  vi.doMock(path, async (original) => {
    const module = await original();
    return { ...module, ...(await overrides(module)) };
  });
const fakeServer = () => ({ close: vi.fn((done) => done()), closeIdleConnections: vi.fn() });
const fakeApp = (server = fakeServer()) => ({
  createApp: vi.fn(() => ({ listen: vi.fn((port, done) => (done(), server)) })),
});

afterEach(async () => {
  await mongoose.disconnect();
  mongoose.deleteModel(/.*/);
  if (blocker?.listening) await new Promise((resolve) => blocker.close(resolve));
  blocker = undefined;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  for (const path of [DB, APP, FRONTEND]) vi.doUnmock(path);
  vi.resetModules();

  // Nothing may be left behind on the real process.
  for (const signal of REAL_SIGNALS) {
    expect(process.listenerCount(signal)).toBe(listenersBefore[signal]);
  }
});

describe('start-up in production without a build', () => {
  it('stops with the instruction to build, before the database is touched', async () => {
    const connectDatabase = vi.fn();
    mockModule(DB, () => ({ connectDatabase }));
    mockModule(FRONTEND, () => ({
      clientDistPath: '/no/such/dist',
      requireFrontendBuild: () => {
        throw new Error('The React build was not found. Run "npm run build" first, then "npm start".');
      },
    }));

    await expect(start({ exitThrows: true, env: { NODE_ENV: 'production' } })).rejects.toMatchObject({
      exitCode: 1,
    });

    expect(errors).toEqual([expect.stringContaining('Run "npm run build" first')]);
    expect(connectDatabase).not.toHaveBeenCalled();
    expect(signalHandlers).toEqual({});
  });
});

describe('start-up when the database cannot be used', () => {
  const failWith = (stage) =>
    mockModule(DB, (module) => ({
      connectDatabase: async () => {
        throw new module.DatabaseStartupError(
          stage,
          Object.assign(new Error('failed for mongodb://admin:hunter2@db.example.test/x'), {
            name: 'MongoServerError',
            codeName: 'AuthenticationFailed',
          }),
        );
      },
    }));

  it.each([
    ['connect', 'Could not connect to MongoDB'],
    ['indexes', 'could not create the indexes'],
  ])('exits with 1 and says what failed when the %s step fails', async (stage, expected) => {
    failWith(stage);
    const app = fakeApp();
    mockModule(APP, () => app);

    await expect(start({ exitThrows: true })).rejects.toMatchObject({ exitCode: 1 });

    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain(expected);
    expect(errors[0]).toContain('AuthenticationFailed');
    expect(errors[0]).not.toMatch(/hunter2|mongodb:/);
    expect(app.createApp).not.toHaveBeenCalled();
  });
});

describe('what the start-up file passes to the app', () => {
  const setup = () => {
    const app = fakeApp();
    const requireFrontendBuild = vi.fn();
    mockModule(DB, () => ({ connectDatabase: vi.fn(async () => {}) }));
    mockModule(FRONTEND, () => ({ clientDistPath: '/fake/dist', requireFrontendBuild }));
    mockModule(APP, () => app);
    return { app, requireFrontendBuild };
  };

  it('serves the built frontend in production, after checking that it exists', async () => {
    const { app, requireFrontendBuild } = setup();

    await start({ env: { NODE_ENV: 'production', PORT: '45123' } });

    expect(requireFrontendBuild).toHaveBeenCalledExactlyOnceWith('/fake/dist');
    expect(app.createApp).toHaveBeenCalledExactlyOnceWith({ clientDist: '/fake/dist' });
    expect(app.createApp.mock.results[0].value.listen).toHaveBeenCalledWith(45123, expect.any(Function));
    expect(logs).toContain('CloudDesk listening on http://localhost:45123');
  });

  it('serves no frontend outside production, so Vite keeps serving the pages', async () => {
    const { app, requireFrontendBuild } = setup();

    await start({ env: { NODE_ENV: 'development' } });

    expect(requireFrontendBuild).not.toHaveBeenCalled();
    expect(app.createApp).toHaveBeenCalledExactlyOnceWith({ clientDist: undefined });
  });
});

describe('graceful shutdown', () => {
  it('registers SIGINT and SIGTERM, then stops the server, closes the database and exits 0', async () => {
    assertTestDatabaseUri(process.env.MONGODB_URI); // this test connects for real
    const server = fakeServer();
    mockModule(APP, () => fakeApp(server));

    await start();

    expect(Object.keys(signalHandlers).sort()).toEqual(['SIGINT', 'SIGTERM']);
    expect(mongoose.connection.readyState).toBe(1);

    await signalHandlers.SIGTERM();

    expect(logs).toContain('SIGTERM received: finishing open requests, then closing.');
    expect(server.close).toHaveBeenCalledOnce();
    expect(server.closeIdleConnections).toHaveBeenCalledOnce();
    expect(mongoose.connection.readyState).toBe(0);
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);

    await signalHandlers.SIGINT(); // a second signal must not run it again
    expect(server.close).toHaveBeenCalledOnce();
    expect(exit).toHaveBeenCalledOnce();
  });
});

describe('a port that is already in use', () => {
  it('prints what to do and exits with 1', async () => {
    assertTestDatabaseUri(process.env.MONGODB_URI); // this test connects for real
    blocker = createServer();
    await new Promise((resolve) => blocker.listen(0, resolve));
    const { port } = blocker.address();

    await start({ env: { PORT: String(port) } });
    await vi.waitFor(() => expect(exit).toHaveBeenCalled());

    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(errors).toEqual([
      `Port ${port} is already in use. Stop the other program, or set PORT to a free port.`,
    ]);
  });
});
