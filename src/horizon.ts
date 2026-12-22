/** Read-only access to Stellar Testnet Horizon. Nothing in this module signs or submits. */
export const HORIZON = 'https://horizon-testnet.stellar.org';

export type LookUp = (hash: string) => Promise<unknown>;

export function parseHash(raw: unknown): string {
  if (typeof raw !== 'string' || !/^[0-9a-f]{64}$/i.test(raw)) throw Error('Invalid transaction hash');
  return raw.toLowerCase();
}

export async function lookUp(ref: string, f: typeof fetch = fetch): Promise<unknown> {
  const hash = parseHash(ref);
  const short = hash.slice(0, 8);
  let response: Response;
  try {
    response = await f(`${HORIZON}/transactions/${hash}`, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      headers: { accept: 'application/json' }
    });
  } catch {
    throw Error(`Testnet lookup for ${short} timed out or was unavailable`);
  }
  if (response.status === 404) throw Error(`Testnet transaction ${short} not found`);
  if (!response.ok) throw Error(`Testnet lookup for ${short} returned HTTP ${response.status}`);
  try {
    return await response.json() as unknown;
  } catch {
    throw Error(`Testnet response for ${short} was not readable`);
  }
}
