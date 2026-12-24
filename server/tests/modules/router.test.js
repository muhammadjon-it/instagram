import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../src/app.js';
import { AppError } from '../../src/http/errors.js';
import { moduleRoutes } from '../../src/modules/index.js';

const db = {};
const app = (...routes) => createApp({ db, routes, authenticate: async () => 'user-1', logger: { error() {} } });

test('[001-AC2] module route receives params, query and body', async () => {
  const handler = async ({ params, query, body }) => ({ statusCode: 201, body: { ...params, ...query, ...body } });
  const result = await app({ method: 'POST', path: '/api/demo/:id', handler })
    .inject({ method: 'POST', path: '/api/demo/a%20b', query: { q: '1' }, body: { x: 2 } });
  assert.deepEqual(result, { statusCode: 201, body: { id: 'a b', q: '1', x: 2 } });
});

test('[001-AC11] module AppError keeps its status and code', async () => {
  const handler = async () => { throw new AppError(403, 'FORBIDDEN', 'errors.forbidden'); };
  const result = await app({ method: 'GET', path: '/api/demo', handler }).inject({ method: 'GET', path: '/api/demo' });
  assert.equal(result.statusCode, 403);
  assert.equal(result.body.code, 'FORBIDDEN');
});

test('[001-AC10] unexpected module error does not leak its message', async () => {
  const handler = async () => { throw new Error('secret detail'); };
  const result = await app({ method: 'GET', path: '/api/demo', handler }).inject({ method: 'GET', path: '/api/demo' });
  assert.equal(result.statusCode, 500);
  assert.ok(!JSON.stringify(result.body).includes('secret'));
});

test('[001-AC11] no two modules claim the same route', () => {
  const keys = moduleRoutes.map((r) => `${r.method} ${r.path.replace(/:[^/]+/g, ':')}`);
  assert.equal(new Set(keys).size, keys.length);
});
