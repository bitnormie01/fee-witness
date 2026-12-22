import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { request } from 'node:http';
import { site } from '../src/site.ts';

const proof = { inner: 'a'.repeat(64), outer: 'b'.repeat(64) };

async function start(t, proofOrNull, verify) {
  let origin = '';
  const server = site(proofOrNull, () => origin, verify);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
  t.after(() => server.close());
  return origin;
}

const post = (origin, body, headers = {}) => fetch(origin + '/verify', {
  method: 'POST', headers: { 'content-type': 'application/json', origin, ...headers }, body
});

test('the API takes only same-origin, bounded JSON', async t => {
  const origin = await start(t, proof, async claims => {
    assert.equal(claims.length, 2);
    return '{"fixture":true}\n';
  });
  const { claims } = await (await fetch(origin + '/example')).json();
  assert.deepEqual(claims.map(c => c.hash), [proof.inner, proof.outer]);
  assert.equal(await (await post(origin, JSON.stringify(claims))).text(), '{"fixture":true}\n');
  assert.equal((await post(origin, '[]', { origin: 'https://bad.test' })).status, 403);
  assert.equal((await post(origin, '[]', { 'content-type': 'text/plain' })).status, 403);
  assert.equal((await post(origin, ' '.repeat(9000))).status, 413);
  assert.equal((await post(origin, 'invalid')).status, 422);
});

test('other Host names and unlisted paths are refused', async t => {
  const origin = await start(t, proof);
  const status = await new Promise((resolve, reject) => {
    request(origin + '/example', { headers: { host: 'rebound.test' } }, res => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject).end();
  });
  assert.equal(status, 403);
  assert.equal((await fetch(origin.replace('127.0.0.1', 'localhost') + '/example')).status, 200);
  assert.equal((await fetch(origin + '/../.env')).status, 404);
  assert.equal((await fetch(origin + '/%2e%2e/package.json')).status, 404);
});

test('invalid claims are reported without contacting the network', async t => {
  const origin = await start(t, null);
  assert.deepEqual(await (await fetch(origin + '/example')).json(), { claims: [] });
  const response = await post(origin, '[]');
  assert.equal(response.status, 422);
  assert.match((await response.json()).error, /between 1 and 20/);
});

test('page assets are served and the client never injects HTML', async t => {
  const origin = await start(t, proof);
  for (const path of ['/', '/app.mjs', '/verify-state.mjs', '/style.css']) {
    assert.equal((await fetch(origin + path)).status, 200, path);
  }
  const client = await readFile('web/app.mjs', 'utf8');
  assert.doesNotMatch(client, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
});
