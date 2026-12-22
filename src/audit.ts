/** Audit what a sponsor paid over a period, and match submitted fee claims against it. */
import { readCharge, type Charge } from './charge.ts';
import { csvCell, type Claim } from './claims.ts';
import type { Network, Source } from './horizon.ts';

export type Flag = 'duplicate' | 'amount-differs' | 'not-paid-by-sponsor' | 'outside-period' | 'not-found';

export type ClaimResult = Claim & {
  transaction: string | null;
  hashKind: 'transaction' | 'inner' | 'fee-bump' | null;
  feeChargedStroops: string | null;
  flags: Flag[];
};

export type Query = {
  network: Network;
  /** Empty: no account audit, only the claims are checked against each other. */
  sponsor: string;
  /** Calendar days (UTC), both included. */
  from: string;
  to: string;
  claims: Claim[];
};

export type Audit = {
  network: Network;
  sponsor: string | null;
  from: string | null;
  to: string | null;
  totals: {
    charges: number; feesStroops: string; sponsoredCharges: number; sponsoredStroops: string; failedCharges: number;
    claims: number; flaggedClaims: number; claimedCharges: number; claimedStroops: string; paidPerClaimStroops: string;
    unclaimedCharges: number; unclaimedStroops: string;
  };
  bySource: { account: string; charges: number; stroops: string }[];
  byOperation: { type: string; operations: number }[];
  claims: ClaimResult[];
  charges: Charge[];
};

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const sum = (charges: Charge[]) => String(charges.reduce((t, c) => t + BigInt(c.feeChargedStroops), 0n));

export function parsePeriod(from: string, to: string): [number, number] {
  const day = (text: string) => {
    const ms = /^\d{4}-\d{2}-\d{2}$/.test(text) ? Date.parse(`${text}T00:00:00Z`) : NaN;
    if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== text) throw Error('Dates are written YYYY-MM-DD');
    return ms;
  };
  const start = day(from), end = day(to) + 86_400_000 - 1;
  if (start > end) throw Error('The start date is after the end date');
  return [start, end];
}

export async function audit(query: Query, source: Source, progress?: (message: string) => void): Promise<Audit> {
  const { network, claims } = query;
  const sponsor = query.sponsor.trim();
  if (!sponsor && !claims.length) throw Error('Give a sponsor account, some claims, or both');

  const inPeriod = new Map<string, Charge>();
  const byHash = new Map<string, Charge>();
  const remember = (charge: Charge) => {
    byHash.set(charge.transaction, charge);
    if (charge.innerTransaction) byHash.set(charge.innerTransaction, charge);
  };

  let period: [number, number] | null = null;
  if (sponsor) {
    period = parsePeriod(query.from, query.to);
    progress?.('Reading the account history…');
    const rows = await source.history(sponsor, ...period, seen => progress?.(`Read ${seen} transactions…`));
    for (const row of rows) {
      const charge = readCharge(row, network);
      // The history also lists transactions the account only took part in; keep the ones it paid for.
      if (charge.feePayer !== sponsor) continue;
      inPeriod.set(charge.transaction, charge);
      remember(charge);
    }
  }

  const missing = [...new Set(claims.map(c => c.hash))].filter(h => !byHash.has(h));
  const absent = new Set<string>();
  for (let i = 0; i < missing.length; i += 4) {
    progress?.(`Looking up claimed hashes ${i + 1} to ${Math.min(i + 4, missing.length)} of ${missing.length}…`);
    await Promise.all(missing.slice(i, i + 4).map(async hash => {
      const row = await source.transaction(hash);
      if (row === null) { absent.add(hash); return; }
      remember(readCharge(row, network, hash));
    }));
  }

  const claimsOn = new Map<string, number>();
  for (const claim of claims) {
    const charge = byHash.get(claim.hash);
    if (charge) claimsOn.set(charge.transaction, (claimsOn.get(charge.transaction) ?? 0) + 1);
  }

  const results: ClaimResult[] = claims.map(claim => {
    const charge = byHash.get(claim.hash);
    if (!charge) return { ...claim, transaction: null, hashKind: null, feeChargedStroops: null, flags: ['not-found'] };
    const flags: Flag[] = [];
    if (sponsor && charge.feePayer !== sponsor) flags.push('not-paid-by-sponsor');
    else if (sponsor && !inPeriod.has(charge.transaction)) flags.push('outside-period');
    if (claimsOn.get(charge.transaction)! > 1) flags.push('duplicate');
    if (claim.stroops !== null && claim.stroops !== charge.feeChargedStroops) flags.push('amount-differs');
    return {
      ...claim, transaction: charge.transaction, feeChargedStroops: charge.feeChargedStroops, flags,
      hashKind: charge.innerTransaction === null ? 'transaction' : claim.hash === charge.transaction ? 'fee-bump' : 'inner'
    };
  });

  // Without a sponsor, the charges are the ones the claims point at.
  const listed = sponsor ? inPeriod : new Map([...byHash.values()].map(c => [c.transaction, c]));
  const charges = [...listed.values()].sort((a, b) => byText(a.closedAt, b.closedAt) || byText(a.transaction, b.transaction));
  const claimed = charges.filter(c => claimsOn.has(c.transaction));
  const unclaimed = claims.length ? charges.filter(c => !claimsOn.has(c.transaction)) : [];
  const sponsored = charges.filter(c => c.sourceAccount !== c.feePayer);
  const sources = [...new Set(charges.map(c => c.sourceAccount))];
  const operations = new Map<string, number>();
  for (const charge of charges) for (const op of charge.operations) operations.set(op.type, (operations.get(op.type) ?? 0) + 1);

  return {
    network,
    sponsor: sponsor || null,
    from: period ? query.from : null,
    to: period ? query.to : null,
    totals: {
      charges: charges.length, feesStroops: sum(charges),
      sponsoredCharges: sponsored.length, sponsoredStroops: sum(sponsored),
      failedCharges: charges.filter(c => !c.successful).length,
      claims: claims.length, flaggedClaims: results.filter(r => r.flags.length).length,
      claimedCharges: claimed.length, claimedStroops: sum(claimed),
      paidPerClaimStroops: String(results.reduce((t, r) =>
        t + (r.transaction && listed.has(r.transaction) ? BigInt(r.feeChargedStroops!) : 0n), 0n)),
      unclaimedCharges: unclaimed.length, unclaimedStroops: sum(unclaimed)
    },
    bySource: sources.map(account => {
      const mine = charges.filter(c => c.sourceAccount === account);
      return { account, charges: mine.length, stroops: sum(mine) };
    }).sort((a, b) => Number(BigInt(b.stroops) - BigInt(a.stroops)) || byText(a.account, b.account)),
    byOperation: [...operations].map(([type, n]) => ({ type, operations: n }))
      .sort((a, b) => b.operations - a.operations || byText(a.type, b.type)),
    claims: results,
    charges
  };
}

/** Stable text form: the same question and the same chain facts give the same bytes. */
export const toJson = (report: Audit) => JSON.stringify(report, null, 2) + '\n';

/** One row per claim and one per unclaimed charge, for a spreadsheet. */
export function toCsv(report: Audit): string {
  const header = ['row', 'claimant', 'claimed_hash', 'claimed_stroops', 'flags', 'transaction', 'ledger', 'closed_at',
    'successful', 'fee_stroops', 'fee_payer', 'source_account', 'operations'];
  const charges = new Map(report.charges.map(c => [c.transaction, c]));
  const facts = (c: Charge | undefined) => c
    ? [c.transaction, c.ledger, c.closedAt, c.successful, c.feeChargedStroops, c.feePayer, c.sourceAccount,
      c.operations.map(o => o.type).join(' ')]
    : ['', '', '', '', '', '', '', ''];
  const claimed = new Set(report.claims.map(r => r.transaction));
  const rows = [
    ...report.claims.map(r => {
      const known = facts(charges.get(r.transaction ?? ''));
      // A charge outside the audit is not listed, but its hash and fee are still worth showing.
      if (!charges.has(r.transaction ?? '')) { known[0] = r.transaction ?? ''; known[4] = r.feeChargedStroops ?? ''; }
      return ['claim', r.id, r.hash, r.stroops, r.flags.join(' ') || 'ok', ...known];
    }),
    ...report.charges.filter(c => !claimed.has(c.transaction)).map(c => ['charge', '', '', '', 'unclaimed', ...facts(c)])
  ];
  return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\n') + '\n';
}

export function summarize(report: Audit): string {
  const t = report.totals;
  const lines = [report.sponsor
    ? `${report.sponsor} on ${report.network}, ${report.from} to ${report.to} (UTC)`
    : `Claims checked on ${report.network}`,
    `${t.charges} network charge(s), ${t.feesStroops} stroops; ${t.sponsoredCharges} paid for other accounts (${t.sponsoredStroops}); ${t.failedCharges} failed`];
  if (t.claims) {
    lines.push(`${t.claims} claim(s), ${t.flaggedClaims} flagged. Paying every matching claim: ${t.paidPerClaimStroops} stroops; charged for them: ${t.claimedStroops}.`,
      `${t.unclaimedCharges} charge(s) nobody claimed (${t.unclaimedStroops} stroops).`, '',
      ...report.claims.map(r => `  ${r.id}: ${r.flags.join(', ') || 'ok'} (${r.hashKind ?? 'no'} hash ${r.hash.slice(0, 16)}…)`));
  }
  return lines.join('\n');
}
