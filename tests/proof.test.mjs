import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { exampleClaims, mismatches, readProof, toXlm } from '../src/proof.ts';
import { reconcile } from '../src/reconcile.ts';

const fixture = name => JSON.parse(readFileSync(new URL(`fixtures/${name}.json`, import.meta.url), 'utf8'));
const rows = [fixture('horizon-inner'), fixture('horizon-outer')];
const lookup = async hash => rows.find(r => r.hash === hash);
const proof = readProof('proof/testnet.json');

test('the committed proof matches the captured Testnet responses', async () => {
  const report = await reconcile(exampleClaims(proof), lookup);
  assert.deepEqual(mismatches(report, proof), []);
});

test('a changed fact in the proof file is named', async () => {
  const report = await reconcile(exampleClaims(proof), lookup);
  assert.deepEqual(mismatches(report, { ...proof, fee: '100' }), ['fee charged']);
  assert.deepEqual(mismatches(report, { ...proof, payer: proof.sender }), ['fee payer']);
  assert.deepEqual(mismatches(report, { ...proof, principals: ['1', '2'] }), ['payments']);
});

test('stroops convert to XLM text without rounding', () => {
  assert.equal(toXlm('1'), '0.0000001');
  assert.equal(toXlm('12500000'), '1.2500000');
  assert.equal(toXlm('9223372036854775807'), '922337203685.4775807');
});
