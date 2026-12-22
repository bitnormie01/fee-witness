/** Runs on the saved Testnet records in web/sample.json; no network. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { audit, parsePeriod, toCsv, toJson } from '../src/audit.ts';
import { readCharge } from '../src/charge.ts';
import { parseClaims } from '../src/claims.ts';
import { recordedSource } from '../src/recorded.ts';

const sample = JSON.parse(readFileSync(new URL('../web/sample.json', import.meta.url), 'utf8'));
const source = recordedSource(sample);
const query = changes => ({
  network: 'testnet', sponsor: sample.sponsor, from: sample.from, to: sample.to, claims: parseClaims(sample.claims), ...changes
});

test('totals the fees the sponsor paid and flags each kind of bad claim', async () => {
  const report = await audit(query(), source);
  assert.deepEqual(report.claims.map(c => c.flags),
    [['duplicate'], ['duplicate'], [], ['amount-differs'], [], ['not-paid-by-sponsor'], ['not-found']]);
  assert.equal(report.totals.charges, 5);
  assert.equal(report.totals.feesStroops, '1100');
  assert.equal(report.totals.failedCharges, 1);
  assert.equal(report.totals.claimedStroops, '900');
  assert.equal(report.totals.paidPerClaimStroops, '1200');
  assert.equal(report.totals.unclaimedCharges, 1);
  assert.equal(report.totals.unclaimedStroops, '200');
  assert.ok(report.byOperation.some(o => o.type === 'manageData'));
});

test('one charge is found under its inner hash and its fee-bump hash', async () => {
  const { sponsoredPayment } = sample.references;
  const claims = parseClaims(`a ${sponsoredPayment.inner}\nb ${sponsoredPayment.outer}`);
  const report = await audit(query({ sponsor: '', claims }), source);
  assert.equal(report.totals.charges, 1);
  assert.deepEqual(report.claims.map(c => c.hashKind), ['inner', 'fee-bump']);
  assert.equal(report.totals.paidPerClaimStroops, '600');
  assert.equal(report.totals.feesStroops, '300');
});

test('a charge paid by the sponsor before the period is flagged, not counted', async () => {
  const claims = parseClaims(`a ${sample.references.sponsoredPayment.inner}`);
  const report = await audit(query({ from: '2020-01-01', to: '2020-01-02', claims }), source);
  assert.deepEqual(report.claims[0].flags, ['outside-period']);
  assert.equal(report.totals.charges, 0);
  assert.equal(report.totals.paidPerClaimStroops, '0');
});

test('the same question gives the same bytes, and the CSV lists every claim and unclaimed charge', async () => {
  const report = await audit(query(), source);
  assert.equal(toJson(report), toJson(await audit(query(), source)));
  assert.equal(toCsv(report).trim().split('\n').length, 1 + 7 + 1);
});

test('refuses a record whose envelope or fee does not match', () => {
  const row = sample.records[0];
  assert.throws(() => readCharge({ ...row, hash: '1'.repeat(64) }, 'testnet'), /does not hash/);
  assert.throws(() => readCharge({ ...row, fee_charged: '999999' }, 'testnet'), /contradict/);
  assert.throws(() => readCharge(row, 'public'), /does not hash/);
});

test('rejects impossible dates and an empty question', async () => {
  assert.throws(() => parsePeriod('2026-02-30', '2026-03-01'), /YYYY-MM-DD/);
  assert.throws(() => parsePeriod('2026-03-02', '2026-03-01'), /after/);
  await assert.rejects(audit(query({ sponsor: '', claims: [] }), source), /sponsor/);
});
