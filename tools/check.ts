/** `npm run check -- <hash> [<hash> ...] [--json]`: read-only reconciliation of any Testnet hashes. */
import { reconcile, serialize, summarize } from '../src/reconcile.ts';

const args = process.argv.slice(2);
const json = args.includes('--json');
const claims = args.filter(a => a !== '--json').map((hash, i) => ({ id: `claim-${i + 1}`, hash }));

try {
  const report = await reconcile(claims);
  console.log(json ? serialize(report) : summarize(report));
} catch (e) {
  console.error(`Unresolved: ${e instanceof Error ? e.message : 'unknown error'}`);
  console.error('Usage: npm run check -- <transaction hash> [<transaction hash> ...] [--json]');
  process.exitCode = 1;
}
