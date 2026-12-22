/**
 * Read one network charge out of a Horizon record.
 *
 * A fee-bumped Stellar transaction has two hashes (the inner transaction and the fee-bump
 * wrapper) and Horizon answers to both, but the network charges one fee. Hashes are recomputed
 * here from the envelope XDR, so Horizon's own labelling of the two is never taken on trust.
 */
import { extractBaseAddress, FeeBumpTransaction, TransactionBuilder, type Operation } from '@stellar/stellar-sdk';
import { NETWORKS, type Network } from './horizon.ts';

export type Op = { type: string; source: string; summary: string };

export type Charge = {
  transaction: string;
  innerTransaction: string | null;
  ledger: number;
  closedAt: string;
  successful: boolean;
  feePayer: string;
  sourceAccount: string;
  feeChargedStroops: string;
  maxFeeStroops: string;
  operations: Op[];
};

function record(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw Error('A Horizon record must be an object');
  return raw as Record<string, unknown>;
}

function stroops(raw: unknown): string {
  const text = typeof raw === 'number' && Number.isSafeInteger(raw) ? String(raw) : raw;
  if (typeof text !== 'string' || !/^(0|[1-9][0-9]{0,18})$/.test(text)) throw Error('Invalid fee amount');
  return text;
}

const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

type Loose = Record<string, unknown> & { asset?: { code: string; issuer?: string; isNative?: () => boolean } };

function assetName(asset: unknown): string {
  const a = asset as { code?: string; issuer?: string } | undefined;
  if (!a?.code) return 'pool shares';
  return a.issuer ? `${a.code}:${a.issuer}` : 'XLM';
}

/** A one-line description of any operation; an unrecognised one still shows its type. */
export function describe(op: Operation): string {
  const o = op as unknown as Loose;
  switch (o.type) {
    case 'payment': return `${o.amount} ${assetName(o.asset)} to ${o.destination}`;
    case 'createAccount': return `${o.destination} with ${o.startingBalance} XLM`;
    case 'pathPaymentStrictSend':
      return `${o.sendAmount} ${assetName(o.sendAsset)} to ${o.destination} as at least ${o.destMin} ${assetName(o.destAsset)}`;
    case 'pathPaymentStrictReceive':
      return `${o.destAmount} ${assetName(o.destAsset)} to ${o.destination} for at most ${o.sendMax} ${assetName(o.sendAsset)}`;
    case 'changeTrust': return `${assetName(o.line)}, limit ${o.limit}`;
    case 'accountMerge': return `into ${o.destination}`;
    case 'manageData': return `${o.value === undefined ? 'delete' : 'set'} "${String(o.name).slice(0, 64)}"`;
    case 'manageSellOffer':
    case 'createPassiveSellOffer': return `sell ${o.amount} ${assetName(o.selling)} for ${assetName(o.buying)} at ${o.price}`;
    case 'manageBuyOffer': return `buy ${o.buyAmount} ${assetName(o.buying)} with ${assetName(o.selling)} at ${o.price}`;
    case 'createClaimableBalance': return `${o.amount} ${assetName(o.asset)}`;
    case 'claimClaimableBalance': return String(o.balanceId);
    case 'clawback': return `${o.amount} ${assetName(o.asset)} from ${o.from}`;
    case 'bumpSequence': return `to ${o.bumpTo}`;
    case 'beginSponsoringFutureReserves': return `for ${o.sponsoredId}`;
    case 'invokeHostFunction': return 'smart contract invocation';
    default: return '';
  }
}

/** Check one Horizon record against its own signed envelope, and against the hash asked for. */
export function readCharge(raw: unknown, network: Network, requested?: string): Charge {
  const row = record(raw);
  const asked = requested ?? row.hash;
  if (typeof asked !== 'string' || row.hash !== asked || typeof row.successful !== 'boolean' ||
      typeof row.envelope_xdr !== 'string' || typeof row.created_at !== 'string' ||
      typeof row.ledger !== 'number' || !Number.isSafeInteger(row.ledger) || row.ledger < 1) {
    throw Error('Horizon returned a record that does not match the requested transaction');
  }
  const envelope = TransactionBuilder.fromXdr(row.envelope_xdr, NETWORKS[network].passphrase);
  const bump = envelope instanceof FeeBumpTransaction ? envelope : null;
  const tx = envelope instanceof FeeBumpTransaction ? envelope.innerTransaction : envelope;
  const transaction = hex(envelope.hash());
  const innerTransaction = bump ? hex(tx.hash()) : null;
  if (asked !== transaction && asked !== innerTransaction) {
    throw Error('Horizon returned an envelope that does not hash to the requested transaction');
  }
  const feePayer = extractBaseAddress(bump ? bump.feeSource : tx.source);
  const maxFee = stroops(envelope.fee);
  const feeCharged = stroops(row.fee_charged);
  if (stroops(row.max_fee) !== maxFee || BigInt(feeCharged) > BigInt(maxFee) ||
      (row.fee_account !== undefined && row.fee_account !== feePayer)) {
    throw Error('Horizon fee fields contradict the signed envelope');
  }
  return {
    transaction, innerTransaction, ledger: row.ledger, closedAt: row.created_at, successful: row.successful,
    feePayer, sourceAccount: extractBaseAddress(tx.source), feeChargedStroops: feeCharged, maxFeeStroops: maxFee,
    operations: tx.operations.map(op => ({
      type: op.type, source: extractBaseAddress(op.source ?? tx.source), summary: describe(op)
    }))
  };
}
