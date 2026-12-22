/**
 * Group submitted transaction hashes by the network charge they refer to.
 *
 * A fee-bumped Stellar transaction has two hashes (the inner transaction and the fee-bump
 * wrapper) and Horizon answers to both, but the network charges one fee. Hashes are recomputed
 * here from the envelope XDR, so Horizon's own labelling of the two is never taken on trust.
 */
import { extractBaseAddress, FeeBumpTransaction, Networks, TransactionBuilder } from '@stellar/stellar-sdk';
import { HORIZON, lookUp, parseHash, type LookUp } from './horizon.ts';

export const MAX_CLAIMS = 20;

export type Claim = { id: string; hash: string };
export type Payment = { operation: number; source: string; destination: string; asset: string; amount: string };

/** What one Horizon record says about the charge behind a hash. */
export type Inclusion = {
  transaction: string;
  innerTransaction: string | null;
  ledger: number;
  successful: boolean;
  feePayer: string;
  sourceAccount: string;
  feeChargedStroops: string;
  maxFeeStroops: string;
  payments: Payment[];
};

export type Charge = Inclusion & { url: string; claims: Claim[] };
export type Report = {
  network: 'stellar-testnet';
  totals: { claims: number; charges: number; chargedStroops: string; paidPerClaimStroops: string };
  charges: Charge[];
  exceptions: { kind: string; transaction: string; claims: string[]; differentHashes: boolean }[];
};

function record(raw: unknown, what: string): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw Error(`${what} must be an object`);
  return raw as Record<string, unknown>;
}

function stroops(raw: unknown): string {
  const text = typeof raw === 'number' && Number.isSafeInteger(raw) ? String(raw) : raw;
  if (typeof text !== 'string' || !/^(0|[1-9][0-9]{0,18})$/.test(text)) throw Error('Invalid fee amount');
  return text;
}

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function parseClaims(raw: unknown): Claim[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_CLAIMS) {
    throw Error(`Submit between 1 and ${MAX_CLAIMS} claims`);
  }
  const claims = raw.map(value => {
    const claim = record(value, 'A claim');
    if (Object.keys(claim).sort().join(',') !== 'hash,id') throw Error('A claim has exactly an id and a hash');
    if (typeof claim.id !== 'string' || !/^[A-Za-z0-9_.-]{1,32}$/.test(claim.id)) {
      throw Error('A claim id is 1-32 letters, digits, dots, dashes or underscores');
    }
    return { id: claim.id, hash: parseHash(claim.hash) };
  });
  if (new Set(claims.map(c => c.id)).size !== claims.length) throw Error('Claim ids must be unique');
  return claims.sort((a, b) => byText(a.id, b.id));
}

/** Check one Horizon record against the hash that was asked for, and read the charge out of it. */
export function readInclusion(raw: unknown, requested: string): Inclusion {
  const row = record(raw, 'A Horizon record');
  if (row.hash !== requested || typeof row.successful !== 'boolean' || typeof row.envelope_xdr !== 'string' ||
      typeof row.ledger !== 'number' || !Number.isSafeInteger(row.ledger) || row.ledger < 1) {
    throw Error('Horizon returned a record that does not match the requested transaction');
  }
  const envelope = TransactionBuilder.fromXdr(row.envelope_xdr, Networks.TESTNET);
  const bump = envelope instanceof FeeBumpTransaction ? envelope : null;
  const tx = envelope instanceof FeeBumpTransaction ? envelope.innerTransaction : envelope;
  const transaction = Buffer.from(envelope.hash()).toString('hex');
  const innerTransaction = bump ? Buffer.from(tx.hash()).toString('hex') : null;
  if (requested !== transaction && requested !== innerTransaction) {
    throw Error('Horizon returned an envelope that does not hash to the requested transaction');
  }
  const feePayer = bump ? bump.feeSource : tx.source;
  const maxFee = stroops(envelope.fee);
  const feeCharged = stroops(row.fee_charged);
  if (stroops(row.max_fee) !== maxFee || BigInt(feeCharged) > BigInt(maxFee) ||
      (row.fee_account !== undefined && row.fee_account !== extractBaseAddress(feePayer))) {
    throw Error('Horizon fee fields contradict the signed envelope');
  }
  const payments = tx.operations.flatMap((op, index) => op.type !== 'payment' ? [] : [{
    operation: index,
    source: op.source ?? tx.source,
    destination: op.destination,
    asset: op.asset.isNative() ? 'XLM' : `${op.asset.getCode()}:${op.asset.getIssuer()}`,
    amount: op.amount
  }]);
  return {
    transaction, innerTransaction, ledger: row.ledger, successful: row.successful, feePayer,
    sourceAccount: tx.source, feeChargedStroops: feeCharged, maxFeeStroops: maxFee, payments
  };
}

export async function reconcile(raw: unknown, lookup: LookUp = lookUp): Promise<Report> {
  const claims = parseClaims(raw);
  const hashes = [...new Set(claims.map(c => c.hash))];
  const inclusions = new Map(await Promise.all(
    hashes.map(async hash => [hash, readInclusion(await lookup(hash), hash)] as const)
  ));

  const charges = new Map<string, Charge>();
  for (const claim of claims) {
    const found = inclusions.get(claim.hash)!;
    const charge = charges.get(found.transaction);
    if (!charge) {
      charges.set(found.transaction, { ...found, url: `${HORIZON}/transactions/${found.transaction}`, claims: [claim] });
      continue;
    }
    if (charge.ledger !== found.ledger || charge.successful !== found.successful ||
        charge.feeChargedStroops !== found.feeChargedStroops) {
      throw Error('Horizon lookups of the same transaction disagree');
    }
    charge.claims.push(claim);
  }

  const sorted = [...charges.values()].sort((a, b) => byText(a.transaction, b.transaction));
  const sum = (times: (charge: Charge) => number) =>
    String(sorted.reduce((total, c) => total + BigInt(c.feeChargedStroops) * BigInt(times(c)), 0n));

  return {
    network: 'stellar-testnet',
    totals: {
      claims: claims.length,
      charges: sorted.length,
      chargedStroops: sum(() => 1),
      paidPerClaimStroops: sum(c => c.claims.length)
    },
    charges: sorted,
    exceptions: sorted.filter(c => c.claims.length > 1).map(c => ({
      kind: 'Duplicate fee claim — review',
      transaction: c.transaction,
      claims: c.claims.map(claim => claim.id),
      differentHashes: new Set(c.claims.map(claim => claim.hash)).size > 1
    }))
  };
}

/** Stable text form: the same claims and the same chain facts give the same bytes. */
export function serialize(report: Report): string {
  return JSON.stringify(report, null, 2) + '\n';
}

/** Short plain-text summary for the command line. */
export function summarize(report: Report): string {
  const { totals } = report;
  const lines = [
    `${totals.claims} claim(s) -> ${totals.charges} network charge(s)`,
    `Charged on chain: ${totals.chargedStroops} stroops. Paying every claim would cost ${totals.paidPerClaimStroops}.`
  ];
  for (const charge of report.charges) {
    lines.push('', `Charge ${charge.transaction}`,
      `  ledger ${charge.ledger}${charge.successful ? '' : ' (transaction FAILED, fee still charged)'}`,
      `  fee ${charge.feeChargedStroops} stroops (maximum bid ${charge.maxFeeStroops}) paid by ${charge.feePayer}`,
      ...charge.claims.map(c => {
        const form = charge.innerTransaction === null ? 'transaction' : c.hash === charge.transaction ? 'fee-bump' : 'inner';
        return `  claim ${c.id}: ${form} hash ${c.hash.slice(0, 16)}...`;
      }),
      ...charge.payments.map(p => `  payment ${p.amount} ${p.asset} to ${p.destination}`));
  }
  for (const e of report.exceptions) lines.push('', `${e.kind}: ${e.claims.join(', ')}`);
  return lines.join('\n');
}
