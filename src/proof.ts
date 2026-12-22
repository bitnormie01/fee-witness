/** A recorded Testnet example: two hashes and the facts the chain should report for them. */
import { readFileSync } from 'node:fs';
import { parseHash } from './horizon.ts';
import { type Claim, type Report } from './reconcile.ts';

export type Proof = {
  network: 'stellar-testnet';
  inner: string;
  outer: string;
  ledger: number;
  sender: string;
  payer: string;
  recipient: string;
  principals: string[];
  fee: string;
  bid: string;
};

export function readProof(path: string): Proof {
  const proof = JSON.parse(readFileSync(path, 'utf8')) as Proof;
  if (proof.network !== 'stellar-testnet' || !Array.isArray(proof.principals)) throw Error('Not a Testnet proof file');
  return { ...proof, inner: parseHash(proof.inner), outer: parseHash(proof.outer) };
}

/** The two synthetic expense claims: one quotes the inner hash, one the fee-bump hash. */
export function exampleClaims(proof: Proof): Claim[] {
  return [{ id: 'Disburser', hash: proof.inner }, { id: 'Sponsor', hash: proof.outer }];
}

/** Stroops to the 7-decimal XLM text the SDK uses, without floating point. */
export function toXlm(stroops: string): string {
  const digits = stroops.padStart(8, '0');
  return `${digits.slice(0, -7)}.${digits.slice(-7)}`;
}

/** Names of the recorded facts that the live report does not reproduce. */
export function mismatches(report: Report, proof: Proof): string[] {
  const [charge] = report.charges;
  if (report.charges.length !== 1) return ['charge count'];
  const paid = charge.payments.map(p => `${p.source} ${p.destination} ${p.asset} ${p.amount}`);
  const expected = proof.principals.map(v => `${proof.sender} ${proof.recipient} XLM ${toXlm(v)}`);
  const facts: [string, unknown, unknown][] = [
    ['fee-bump hash', charge.transaction, proof.outer],
    ['inner hash', charge.innerTransaction, proof.inner],
    ['ledger', charge.ledger, proof.ledger],
    ['success', charge.successful, true],
    ['fee payer', charge.feePayer, proof.payer],
    ['sender', charge.sourceAccount, proof.sender],
    ['fee charged', charge.feeChargedStroops, proof.fee],
    ['maximum fee', charge.maxFeeStroops, proof.bid],
    ['payments', paid.join('; '), expected.join('; ')]
  ];
  return facts.filter(([, got, want]) => got !== want).map(([name]) => name);
}
