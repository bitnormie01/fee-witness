import test from 'node:test';
import assert from 'node:assert/strict';
import { Account, Keypair } from '@stellar/stellar-sdk';
import { buildSponsoredPayment } from '../tools/fresh.ts';
import { readInclusion } from '../src/reconcile.ts';

test('the fresh-receipt script builds a signed fee bump that reconciles under both hashes', () => {
  const [sender, sponsor, recipient] = [Keypair.random(), Keypair.random(), Keypair.random()];
  const { inner, outer } = buildSponsoredPayment(
    new Account(sender.publicKey(), '1'), sender, sponsor, recipient.publicKey());
  assert.equal(inner.signatures.length, 1);
  assert.equal(outer.signatures.length, 1);
  assert.equal(outer.fee, '600');
  for (const tx of [inner, outer]) {
    const hash = Buffer.from(tx.hash()).toString('hex');
    const found = readInclusion(
      { hash, successful: true, ledger: 1, envelope_xdr: outer.toXdr(), fee_charged: '300', max_fee: '600' }, hash);
    assert.equal(found.feePayer, sponsor.publicKey());
    assert.equal(found.payments.length, 2);
  }
});
