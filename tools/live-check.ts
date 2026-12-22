/** `npm run proof:live`: does Testnet still give the same answer as the records saved in web/sample.json? */
import { readFileSync } from 'node:fs';
import { audit, summarize, toJson, type Query } from '../src/audit.ts';
import { parseClaims } from '../src/claims.ts';
import { horizonSource } from '../src/horizon.ts';
import { recordedSource, type Sample } from '../src/recorded.ts';

try {
  const sample = JSON.parse(readFileSync(process.argv[2] ?? 'web/sample.json', 'utf8')) as Sample;
  const query: Query = {
    network: sample.network, sponsor: sample.sponsor, from: sample.from, to: sample.to, claims: parseClaims(sample.claims)
  };
  const live = await audit(query, horizonSource(sample.network));
  if (toJson(live) !== toJson(await audit(query, recordedSource(sample)))) throw Error('live facts differ from the saved records');
  console.log(summarize(live));
  console.log('\nPASS: Testnet matches the saved sample');
} catch (e) {
  console.error(`Live Testnet proof unresolved: ${e instanceof Error ? e.message : 'unknown error'}`);
  console.error('If Testnet has been reset, run `npm run sample:new` to build a new history.');
  process.exitCode = 1;
}
