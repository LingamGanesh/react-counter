import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const validEnv = {
  ...process.env,
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_ORIGIN: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/founderos_test',
  JWT_ACCESS_SECRET: 'a-valid-test-secret-that-is-at-least-thirty-two-characters'
};

test('environment accepts valid required configuration', () => {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', "import('./src/config/env.js').then(({env}) => { if (env.PORT !== 5000) process.exit(2) })"], {
    cwd: new URL('..', import.meta.url),
    env: validEnv,
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr);
});

test('environment rejects a short JWT secret', () => {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', "import('./src/config/env.js')"], {
    cwd: new URL('..', import.meta.url),
    env: { ...validEnv, JWT_ACCESS_SECRET: 'short' },
    encoding: 'utf8'
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /JWT_ACCESS_SECRET/);
});
