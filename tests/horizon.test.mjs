import test from 'node:test';
import assert from 'node:assert/strict';
import { lookUp } from '../src/horizon.ts';

const hash = 'a'.repeat(64);

test('lookups are GET requests to Testnet Horizon that refuse redirects', async () => {
  const body = await lookUp(hash.toUpperCase(), async (url, options) => {
    assert.equal(url, 'https://horizon-testnet.stellar.org/transactions/' + hash);
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal);
    return new Response('{}');
  });
  assert.deepEqual(body, {});
});

test('failures are reported, never turned into a result', async () => {
  const reply = status => async () => new Response('', { status });
  await assert.rejects(lookUp('https://example.test/'), /Invalid transaction hash/);
  await assert.rejects(lookUp(hash, reply(404)), /not found/);
  await assert.rejects(lookUp(hash, reply(429)), /HTTP 429/);
  await assert.rejects(lookUp(hash, reply(200)), /not readable/);
  await assert.rejects(lookUp(hash, async () => { throw Error('offline'); }), /timed out or was unavailable/);
});
