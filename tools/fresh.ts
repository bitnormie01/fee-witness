/**
 * `npm run proof:fresh`: send a new sponsored payment on Testnet and reconcile both of its hashes.
 *
 * The three keypairs are generated in memory, funded by Friendbot and discarded on exit.
 * No key is read from or written to disk, and the network is fixed to Testnet.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Asset, Horizon, Keypair, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { HORIZON } from '../src/horizon.ts';
import { exampleClaims, mismatches, type Proof } from '../src/proof.ts';
import { reconcile, summarize } from '../src/reconcile.ts';

const AMOUNTS = ['1.2500000', '2.5000000'];
const OUTPUT = 'proof/fresh.json';

/** Two payments signed by the sender, wrapped in a fee bump signed by the sponsor. */
export function buildSponsoredPayment(account: ConstructorParameters<typeof TransactionBuilder>[0], sender: Keypair, sponsor: Keypair, recipient: string) {
  const builder = new TransactionBuilder(account, { fee: '100', networkPassphrase: Networks.TESTNET });
  for (const amount of AMOUNTS) {
    builder.addOperation(Operation.payment({ destination: recipient, asset: Asset.native(), amount }));
  }
  const inner = builder.setTimeout(180).build();
  inner.sign(sender);
  const outer = TransactionBuilder.buildFeeBumpTransaction(sponsor, '200', inner, Networks.TESTNET);
  outer.sign(sponsor);
  return { inner, outer };
}

async function friendbot(account: string): Promise<void> {
  const response = await fetch(`https://friendbot.stellar.org/?addr=${account}`, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw Error(`Friendbot returned HTTP ${response.status}; wait a minute and retry`);
}

async function main(): Promise<void> {
  const [sender, sponsor, recipient] = [Keypair.random(), Keypair.random(), Keypair.random()];
  console.log('Funding three throwaway accounts with Friendbot...');
  for (const key of [sender, sponsor, recipient]) await friendbot(key.publicKey());

  const server = new Horizon.Server(HORIZON);
  const account = await server.loadAccount(sender.publicKey());
  const { inner, outer } = buildSponsoredPayment(account, sender, sponsor, recipient.publicKey());
  console.log('Submitting the sponsored payment...');
  const submitted = await server.submitTransaction(outer);

  const proof: Proof = {
    network: 'stellar-testnet',
    inner: Buffer.from(inner.hash()).toString('hex'),
    outer: Buffer.from(outer.hash()).toString('hex'),
    ledger: submitted.ledger,
    sender: sender.publicKey(),
    payer: sponsor.publicKey(),
    recipient: recipient.publicKey(),
    principals: ['12500000', '25000000'],
    fee: '300',
    bid: outer.fee
  };
  const report = await reconcile(exampleClaims(proof));
  // The charged fee depends on network load, so record what the ledger says.
  proof.fee = report.charges[0].feeChargedStroops;
  const wrong = mismatches(report, proof);
  if (wrong.length) throw Error(`the new receipt does not match what was sent: ${wrong.join(', ')}`);
  writeFileSync(OUTPUT, JSON.stringify(proof, null, 2) + '\n');

  console.log(`\n${summarize(report)}\n`);
  console.log(`Inner hash:    ${proof.inner}\nFee-bump hash: ${proof.outer}`);
  console.log(`\nSaved ${OUTPUT}. Show it in the browser with: npm run demo -- ${OUTPUT}`);
}

if (resolve(process.argv[1] ?? '.') === fileURLToPath(import.meta.url)) {
  main().catch(e => {
    console.error(`Could not create a fresh receipt: ${e instanceof Error ? e.message : 'unknown error'}`);
    process.exitCode = 1;
  });
}
