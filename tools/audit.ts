/** `npm run audit -- --sponsor G... --from YYYY-MM-DD --to YYYY-MM-DD [--claims file.csv] [--network public] [--json|--csv]` */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { audit, summarize, toCsv, toJson } from '../src/audit.ts';
import { parseClaims } from '../src/claims.ts';
import { horizonSource, parseNetwork } from '../src/horizon.ts';

try {
  const { values } = parseArgs({
    options: {
      network: { type: 'string', default: 'testnet' }, sponsor: { type: 'string', default: '' },
      from: { type: 'string', default: '' }, to: { type: 'string', default: '' },
      claims: { type: 'string' }, json: { type: 'boolean' }, csv: { type: 'boolean' }
    }
  });
  const network = parseNetwork(values.network);
  const claims = values.claims ? parseClaims(readFileSync(values.claims, 'utf8')) : [];
  const report = await audit(
    { network, sponsor: values.sponsor, from: values.from, to: values.to, claims }, horizonSource(network));
  console.log(values.json ? toJson(report) : values.csv ? toCsv(report) : summarize(report));
} catch (e) {
  console.error(`Unresolved: ${e instanceof Error ? e.message : 'unknown error'}`);
  console.error('Usage: npm run audit -- --sponsor G... --from 2026-12-01 --to 2026-12-31 [--claims claims.csv] [--network public] [--json|--csv]');
  process.exitCode = 1;
}
