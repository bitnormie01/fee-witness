import assert from 'node:assert/strict';
import test from 'node:test';
import { horizonSource, MAX_PAGES } from '../src/horizon.ts';

const account = 'G' + 'A'.repeat(55);
const reply = (body, status = 200) => ({ ok: status === 200, status, json: async () => body });
const page = (from, count) => reply({ _embedded: { records: Array.from({ length: count }, (_, i) =>
  ({ created_at: new Date(from - i * 1000).toISOString(), paging_token: String(1000 - i) })) } });

test('follows pages backwards and stops at the start date', async () => {
  const urls = [];
  const now = Date.parse('2026-06-01T00:00:00Z');
  const source = horizonSource('testnet', async url => {
    urls.push(url);
    return urls.length === 1 ? page(now, 200) : page(now - 200_000, 200);
  });
  const rows = await source.history(account, now - 250_000, now - 1000);
  assert.equal(rows.length, 250);
  assert.match(urls[1], /cursor=801/);
  assert.match(urls[0], /^https:\/\/horizon-testnet\.stellar\.org\/.*include_failed=true/);
});

test('refuses a history too long to read in full', async () => {
  let calls = 0;
  const source = horizonSource('public', async () => { calls++; return page(Date.now(), 200); });
  await assert.rejects(source.history(account, 0, Date.now() + 1000), /later start date/);
  assert.equal(calls, MAX_PAGES);
});

test('a missing transaction is null; a server error or a bad address throws', async () => {
  assert.equal(await horizonSource('testnet', async () => reply(null, 404)).transaction('a'.repeat(64)), null);
  await assert.rejects(horizonSource('testnet', async () => reply(null, 500)).transaction('a'.repeat(64)), /HTTP 500/);
  await assert.rejects(horizonSource('testnet', async () => reply(null, 429)).history(account, 0, 1), /rate limited/);
  await assert.rejects(horizonSource('testnet').history('../x', 0, 1), /56-character/);
});
