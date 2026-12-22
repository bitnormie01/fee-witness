/** Read-only access to the two public Horizon servers. Nothing in this module signs or submits. */
import { Networks } from '@stellar/stellar-sdk';

export const NETWORKS = {
  testnet: { horizon: 'https://horizon-testnet.stellar.org', passphrase: Networks.TESTNET },
  public: { horizon: 'https://horizon.stellar.org', passphrase: Networks.PUBLIC }
} as const;
export type Network = keyof typeof NETWORKS;

const PAGE_SIZE = 200;
/** 50 pages of 200: a bigger history is refused rather than audited in part. */
export const MAX_PAGES = 50;

export function parseNetwork(raw: unknown): Network {
  if (raw !== 'testnet' && raw !== 'public') throw Error('Network must be testnet or public');
  return raw;
}

export function parseHash(raw: unknown): string {
  if (typeof raw !== 'string' || !/^[0-9a-f]{64}$/i.test(raw)) throw Error('Invalid transaction hash');
  return raw.toLowerCase();
}

/** Returns null when Horizon says there is no such resource; throws on anything else. */
async function get(url: string, what: string, f: typeof fetch): Promise<unknown> {
  let response: Response;
  try {
    response = await f(url, { redirect: 'error', signal: AbortSignal.timeout(20_000), headers: { accept: 'application/json' } });
  } catch {
    throw Error(`${what} timed out or was unavailable`);
  }
  if (response.status === 404) return null;
  if (response.status === 429) throw Error(`${what} was rate limited by Horizon; wait and try again`);
  if (!response.ok) throw Error(`${what} returned HTTP ${response.status}`);
  try {
    return await response.json() as unknown;
  } catch {
    throw Error(`${what} returned an unreadable response`);
  }
}

export type Source = {
  /** The record behind a transaction hash (inner or fee-bump), or null if the network has none. */
  transaction(hash: string): Promise<unknown>;
  /** Every transaction of an account, failed ones included, that closed between two instants. */
  history(account: string, from: number, to: number, progress?: (seen: number) => void): Promise<unknown[]>;
};

export function horizonSource(network: Network, f: typeof fetch = (...args) => fetch(...args)): Source {
  const base = NETWORKS[network].horizon;
  return {
    async transaction(ref) {
      const hash = parseHash(ref);
      return get(`${base}/transactions/${hash}`, `Lookup of ${hash.slice(0, 8)}`, f);
    },
    async history(account, from, to, progress) {
      if (!/^G[A-Z2-7]{55}$/.test(account)) throw Error('A sponsor account is a 56-character address starting with G');
      const found: unknown[] = [];
      let cursor = '';
      for (let page = 0; page < MAX_PAGES; page++) {
        const body = await get(
          `${base}/accounts/${account}/transactions?include_failed=true&order=desc&limit=${PAGE_SIZE}${cursor}`,
          'Account history', f) as { _embedded?: { records?: unknown } } | null;
        if (body === null) throw Error(`This account does not exist on ${network}`);
        const records = body._embedded?.records;
        if (!Array.isArray(records)) throw Error('Account history returned an unreadable response');
        for (const record of records as { created_at?: unknown; paging_token?: unknown }[]) {
          const at = Date.parse(String(record.created_at));
          if (Number.isNaN(at)) throw Error('Account history returned a record without a time');
          if (at < from) return found;
          if (at <= to) found.push(record);
        }
        progress?.((page * PAGE_SIZE) + records.length);
        if (records.length < PAGE_SIZE) return found;
        const token = String((records.at(-1) as { paging_token?: unknown }).paging_token);
        if (!/^\d+$/.test(token)) throw Error('Account history returned an unreadable response');
        cursor = `&cursor=${token}`;
      }
      throw Error(`More than ${MAX_PAGES * PAGE_SIZE} transactions since the start date; choose a later start date`);
    }
  };
}
