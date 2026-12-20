import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';

const valid = {
  NODE_ENV: 'development',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/clouddesk',
  JWT_SECRET: 'x'.repeat(32),
  CLIENT_ORIGIN: 'http://localhost:5173',
};

const parse = (overrides) => parseEnv({ ...valid, ...overrides });

describe('NODE_ENV', () => {
  it.each([undefined, '', 'prod'])('rejects %j', (value) => {
    expect(() => parse({ NODE_ENV: value })).toThrow('NODE_ENV');
  });

  it('marks only production as production', () => {
    expect(parse({ NODE_ENV: 'production' }).isProduction).toBe(true);
    expect(parse({ NODE_ENV: 'development' }).isProduction).toBe(false);
    expect(parse({ NODE_ENV: 'test' }).isProduction).toBe(false);
  });
});

describe('CLIENT_ORIGIN', () => {
  it.each([
    ['http://localhost:5173', 'http://localhost:5173'],
    ['http://localhost:5173/', 'http://localhost:5173'],
    ['http://127.0.0.1:5173', 'http://127.0.0.1:5173'],
    ['https://desk.example.com', 'https://desk.example.com'],
  ])('accepts %s', (input, origin) => {
    expect(parse({ CLIENT_ORIGIN: input }).clientOrigin).toBe(origin);
  });

  it.each([
    undefined,
    '',
    'null',
    'localhost:5173',
    'http:localhost',
    'ftp://example.com',
    'file:///tmp/a',
    'http://',
    'http://localhost:5173/app',
    'http://localhost:5173?a=1',
    'http://localhost:5173#a',
    'http://user:pass@localhost:5173',
  ])('rejects %j', (value) => {
    expect(() => parse({ CLIENT_ORIGIN: value })).toThrow('CLIENT_ORIGIN');
  });
});

describe('PORT', () => {
  it('defaults to 4000 and accepts the limits of the TCP range', () => {
    expect(parse({}).port).toBe(4000);
    expect(parse({ PORT: '1' }).port).toBe(1);
    expect(parse({ PORT: '65535' }).port).toBe(65535);
  });

  it.each(['', '0', '-1', '65536', '70000', '80.5', '1e3', '0x50', 'abc'])('rejects %j', (value) => {
    expect(() => parse({ PORT: value })).toThrow('PORT');
  });
});

describe('JWT_EXPIRES_IN', () => {
  it('defaults to one day', () => {
    expect(parse({}).jwtExpiresIn).toBe('1d');
  });

  it.each(['30s', '15m', '12h', '7d', '365d'])('accepts %s', (value) => {
    expect(parse({ JWT_EXPIRES_IN: value }).jwtExpiresIn).toBe(value);
  });

  it.each(['', '0d', '00s', '-1d', '1.5h', '1w', '60', '366d', '999999999999d'])(
    'rejects %j',
    (value) => {
      expect(() => parse({ JWT_EXPIRES_IN: value })).toThrow('JWT_EXPIRES_IN');
    },
  );
});

describe('error message', () => {
  it('names the variable without printing its value', () => {
    let message = '';
    try {
      parse({ CLIENT_ORIGIN: 'http://admin:hunter2@example.com' });
    } catch (error) {
      message = error.message;
    }

    expect(message).toContain('CLIENT_ORIGIN');
    expect(message).not.toContain('hunter2');
  });
});
