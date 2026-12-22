// The two fixtures are real Testnet Horizon responses, captured for the inner and fee-bump hashes
// of one transaction. Mutated copies of them stand in for a faulty or lying server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Account, Asset, Keypair, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { parseClaims, readInclusion, reconcile, serialize, summarize } from '../src/reconcile.ts';

const fixture = name => JSON.parse(readFileSync(new URL(`fixtures/${name}.json`, import.meta.url), 'utf8'));
const inner = fixture('horizon-inner'), outer = fixture('horizon-outer');
const rows = new Map([[inner.hash, inner], [outer.hash, outer]]);
const lookup = async hash => rows.get(hash);
const claims = [{ id: 'Disburser', hash: inner.hash }, { id: 'Sponsor', hash: outer.hash }];

test('two different hashes of one fee bump are one charge and one exception', async () => {
  const report = await reconcile(claims, lookup);
  assert.deepEqual(report.totals, { claims: 2, charges: 1, chargedStroops: '300', paidPerClaimStroops: '600' });
  const [charge] = report.charges;
  assert.equal(charge.transaction, outer.hash);
  assert.equal(charge.innerTransaction, inner.hash);
  assert.equal(charge.feePayer, outer.fee_account);
  assert.equal(charge.maxFeeStroops, '600');
  assert.deepEqual(charge.payments.map(p => [p.amount, p.asset]), [['1.2500000', 'XLM'], ['2.5000000', 'XLM']]);
  assert.deepEqual(report.exceptions, [{
    kind: 'Duplicate fee claim — review', transaction: outer.hash, claims: ['Disburser', 'Sponsor'], differentHashes: true
  }]);
  assert.match(summarize(report), /2 claim\(s\) -> 1 network charge\(s\)/);
});

test('the report does not depend on claim order or hash letter case', async () => {
  const a = serialize(await reconcile(claims, lookup));
  const b = serialize(await reconcile([claims[1], { id: 'Disburser', hash: inner.hash.toUpperCase() }], lookup));
  assert.equal(a, b);
});

test('the same hash submitted twice is flagged; a single claim is not', async () => {
  const twice = await reconcile([{ id: 'a', hash: inner.hash }, { id: 'b', hash: inner.hash }], lookup);
  assert.equal(twice.exceptions[0].differentHashes, false);
  const once = await reconcile([claims[0]], lookup);
  assert.equal(once.exceptions.length, 0);
  assert.equal(once.totals.paidPerClaimStroops, '300');
});

test('separate transactions without a fee bump stay separate charges', async () => {
  const sender = Keypair.random(), recipient = Keypair.random().publicKey();
  const account = new Account(sender.publicKey(), '1');
  const made = new Map();
  const ids = [1, 2].map(n => {
    const tx = new TransactionBuilder(account, { fee: '100', networkPassphrase: Networks.TESTNET })
      .addOperation(Operation.payment({ destination: recipient, asset: Asset.native(), amount: String(n) }))
      .setTimeout(60).build();
    const hash = Buffer.from(tx.hash()).toString('hex');
    made.set(hash, { hash, successful: n === 1, ledger: 5, envelope_xdr: tx.toXdr(), fee_charged: '100', max_fee: '100' });
    return { id: `c${n}`, hash };
  });
  const report = await reconcile(ids, async hash => made.get(hash));
  assert.equal(report.totals.charges, 2);
  assert.equal(report.totals.chargedStroops, '200');
  assert.deepEqual(report.exceptions, []);
  assert.match(summarize(report), /FAILED, fee still charged/);
});

test('records that contradict the request or the signed envelope are rejected', () => {
  for (const [change, expected] of [
    [{ hash: 'a'.repeat(64) }, /does not match the requested/],
    [{ successful: 'yes' }, /does not match the requested/],
    [{ ledger: 0 }, /does not match the requested/],
    [{ max_fee: '601' }, /contradict the signed envelope/],
    [{ fee_charged: '601' }, /contradict the signed envelope/],
    [{ fee_account: inner.source_account }, /contradict the signed envelope/],
    [{ fee_charged: -1 }, /Invalid fee amount/]
  ]) assert.throws(() => readInclusion({ ...outer, ...change }, outer.hash), expected);
  const other = 'b'.repeat(64);
  assert.throws(() => readInclusion({ ...outer, hash: other }, other), /does not hash to the requested/);
  assert.throws(() => readInclusion({ ...outer, envelope_xdr: 'not-xdr' }, outer.hash));
  assert.throws(() => readInclusion(null, outer.hash));
});

test('two lookups of one transaction must agree on the ledger facts', async () => {
  for (const change of [{ ledger: inner.ledger + 1 }, { fee_charged: '299' }, { successful: false }]) {
    await assert.rejects(reconcile(claims, async hash => hash === inner.hash ? { ...inner, ...change } : outer),
      /disagree/);
  }
});

test('claims are validated before any lookup', async () => {
  const hash = 'a'.repeat(64);
  for (const bad of [
    [], {}, Array(21).fill({ id: 'a', hash }), [{ id: 'a', hash: 'short' }], [{ id: '<b>', hash }],
    [{ id: 'a', hash, extra: 1 }], [{ id: 'a', hash }, { id: 'a', hash }]
  ]) await assert.rejects(reconcile(bad, async () => assert.fail('must not fetch')));
  assert.deepEqual(parseClaims([{ id: 'b', hash }, { id: 'a', hash }]).map(c => c.id), ['a', 'b']);
});
