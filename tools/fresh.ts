/**
 * `npm run sample:new [-- out.json]`: build a sponsor's history on Testnet and record it.
 *
 * Every keypair is generated in memory, funded by Friendbot and discarded on exit.
 * No key is read from or written to disk, and the network is fixed to Testnet.
 */
import { writeFileSync } from 'node:fs';
import { Asset, Horizon, Keypair, Networks, Operation, TransactionBuilder, type xdr } from '@stellar/stellar-sdk';
import { audit, summarize } from '../src/audit.ts';
import { parseClaims } from '../src/claims.ts';
import { horizonSource, NETWORKS } from '../src/horizon.ts';

const server = new Horizon.Server(NETWORKS.testnet.horizon);
const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');

async function friendbot(account: string): Promise<void> {
  const response = await fetch(`https://friendbot.stellar.org/?addr=${account}`, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw Error(`Friendbot returned HTTP ${response.status}; wait a minute and retry`);
}

/** Submit operations signed by `sender`; when a sponsor is given it pays through a fee bump. */
async function send(sender: Keypair, sponsor: Keypair | null, operations: xdr.Operation[], mayFail = false) {
  const builder = new TransactionBuilder(await server.loadAccount(sender.publicKey()),
    { fee: '100', networkPassphrase: Networks.TESTNET });
  for (const op of operations) builder.addOperation(op);
  const inner = builder.setTimeout(180).build();
  inner.sign(sender);
  const outer = sponsor ? TransactionBuilder.buildFeeBumpTransaction(sponsor, '200', inner, Networks.TESTNET) : null;
  if (sponsor) outer!.sign(sponsor);
  try {
    await server.submitTransaction(outer ?? inner);
  } catch (e) {
    if (!mayFail) throw e;
  }
  return { inner: hex(inner.hash()), outer: hex((outer ?? inner).hash()) };
}

async function main(): Promise<void> {
  const out = process.argv[2] ?? 'proof/fresh.json';
  const [sponsor, teamA, teamB, teamC, issuer] = Array.from({ length: 5 }, () => Keypair.random());
  console.log('Funding throwaway accounts with Friendbot…');
  for (const key of [sponsor, teamA, teamB, teamC, issuer]) await friendbot(key.publicKey());

  console.log('Submitting sponsored transactions…');
  const token = new Asset('GRANT', issuer.publicKey());
  const pay = (to: Keypair, amount: string) =>
    Operation.payment({ destination: to.publicKey(), asset: Asset.native(), amount });
  const payments = await send(teamA, sponsor, [pay(teamB, '1.25'), pay(teamC, '2.5')]);
  const trust = await send(teamB, sponsor, [Operation.changeTrust({ asset: token })]);
  const data = await send(teamC, sponsor, [Operation.manageData({ name: 'grant-report', value: 'submitted' })]);
  const created = await send(teamA, sponsor,
    [Operation.createAccount({ destination: Keypair.random().publicKey(), startingBalance: '2' })]);
  // More XLM than the account holds: the transaction fails on chain and the sponsor still pays.
  const failed = await send(teamB, sponsor, [pay(teamA, '1000000')], true);
  // Nobody sponsored this one: the sender paid its own fee.
  const own = await send(teamC, null, [pay(teamA, '1')]);

  const claims = [
    'claimant,hash,stroops',
    `Team A (sender),${payments.inner},300`,
    `Sponsor desk,${payments.outer},300`,
    `Team B,${trust.inner},200`,
    `Team C,${data.outer},500`,
    `Team B,${failed.inner},200`,
    `Team C,${own.outer},100`,
    `Team A,${'0'.repeat(64)},100`
  ].join('\n') + '\n';

  const source = horizonSource('testnet');
  const day = new Date().toISOString().slice(0, 10);
  const from = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const records = await source.history(sponsor.publicKey(), Date.parse(from), Date.now() + 86_400_000);
  const ownRecord = await source.transaction(own.outer);
  const sample = {
    network: 'testnet', sponsor: sponsor.publicKey(), from, to: day, claims,
    references: { sponsoredPayment: payments, failed, notSponsored: own.outer, created },
    records: [...records, ownRecord]
  };
  const report = await audit({ network: 'testnet', sponsor: sample.sponsor, from, to: day, claims: parseClaims(claims) }, source);
  if (report.totals.failedCharges !== 1 || report.totals.sponsoredCharges !== 5) {
    throw Error('The ledger does not show what was submitted');
  }
  writeFileSync(out, JSON.stringify(sample, null, 2) + '\n');
  console.log(`\n${summarize(report)}\n\nSaved ${out}.`);
}

main().catch(e => {
  console.error(`Could not create a new sample: ${e instanceof Error ? e.message : 'unknown error'}`);
  process.exitCode = 1;
});
