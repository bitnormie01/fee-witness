/** `npm run proof:live [-- path/to/proof.json]`: does Testnet still report the recorded facts? */
import { exampleClaims, mismatches, readProof } from '../src/proof.ts';
import { reconcile, summarize } from '../src/reconcile.ts';

try {
  const proof = readProof(process.argv[2] ?? 'proof/testnet.json');
  const report = await reconcile(exampleClaims(proof));
  const wrong = mismatches(report, proof);
  if (wrong.length) throw Error(`live facts differ from the proof file: ${wrong.join(', ')}`);
  console.log(summarize(report));
  console.log('\nPASS: Testnet matches the recorded proof under both hashes');
} catch (e) {
  console.error(`Live Testnet proof unresolved: ${e instanceof Error ? e.message : 'unknown error'}`);
  console.error('If Testnet has been reset, run `npm run proof:fresh` to create a new receipt.');
  process.exitCode = 1;
}
