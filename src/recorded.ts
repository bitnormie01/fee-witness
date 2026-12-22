/** Answer the two Horizon questions from saved records, so a sample still opens after a Testnet reset. */
import type { Source } from './horizon.ts';

export type Sample = {
  network: 'testnet';
  sponsor: string;
  from: string;
  to: string;
  claims: string;
  records: Record<string, unknown>[];
};

export function recordedSource(sample: Sample): Source {
  const hashOf = (row: Record<string, unknown>, key: string) => (row[key] as { hash?: string } | undefined)?.hash;
  return {
    async transaction(hash) {
      const row = sample.records.find(r => r.hash === hash || hashOf(r, 'inner_transaction') === hash);
      return row ? { ...row, hash } : null;
    },
    async history(account, from, to) {
      if (account !== sample.sponsor) throw Error('The recorded sample holds only its own sponsor account');
      return sample.records.filter(r => {
        const at = Date.parse(String(r.created_at));
        return at >= from && at <= to;
      });
    }
  };
}
