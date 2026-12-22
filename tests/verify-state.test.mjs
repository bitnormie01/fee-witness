import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVerifier, parseLines } from '../web/verify-state.mjs';

function harness() {
  const events = [], waiting = new Map();
  const verifier = makeVerifier(
    key => new Promise((resolve, reject) => waiting.set(key, { resolve, reject })),
    state => events.push(state));
  return { events, waiting, verifier };
}

test('a newer run clears the old download and late replies cannot restore it', async () => {
  const { events, waiting, verifier } = harness();
  const old = verifier.run('old'), fresh = verifier.run('fresh');
  waiting.get('fresh').reject(Error('not found'));
  await fresh;
  waiting.get('old').resolve('{}\n');
  await old;
  assert.equal(verifier.download(), null);
  assert.equal(events.at(-1).status, 'unresolved');

  const valid = verifier.run('valid');
  waiting.get('valid').resolve('{ "ok": true }\n');
  await valid;
  assert.equal(verifier.download(), '{ "ok": true }\n');
});

test('editing the claims discards the result and any reply still in flight', async () => {
  const { events, waiting, verifier } = harness();
  const pending = verifier.run('a');
  verifier.reset();
  waiting.get('a').resolve('{}\n');
  await pending;
  assert.equal(verifier.download(), null);
  assert.equal(events.at(-1).status, 'edited');
});

test('claim lines accept a name and hash, or a bare hash', () => {
  assert.deepEqual(parseLines(' Disburser  abc \r\n\nSponsor, def\nghi\n'),
    [{ id: 'Disburser', hash: 'abc' }, { id: 'Sponsor', hash: 'def' }, { id: 'claim-3', hash: 'ghi' }]);
  assert.throws(() => parseLines('a b c'), /Line 1/);
});
