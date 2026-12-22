/** Claims come from a spreadsheet: CSV or one "name hash" pair per line. Reports go back out as CSV. */
import { parseHash } from './horizon.ts';

export const MAX_CLAIMS = 1000;

export type Claim = { id: string; hash: string; stroops: string | null };

/** RFC 4180 fields: quotes may hold commas, newlines and doubled quotes. */
export function parseCsv(text: string, separator = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === separator) { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (quoted) throw Error('A quoted CSV field is never closed');
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.map(r => r.map(v => v.trim())).filter(r => r.some(v => v !== ''));
}

const NAMES = ['claimant', 'claim', 'name', 'id', 'who', 'reference', 'ref'];
const HASHES = ['hash', 'transaction', 'transaction_hash', 'tx', 'tx_hash', 'txhash', 'transaction id'];
const STROOPS = ['stroops', 'fee_stroops'];
const XLM = ['xlm', 'fee_xlm', 'amount_xlm', 'fee (xlm)'];

function fromXlm(text: string): string {
  const m = /^(\d{1,11})(?:\.(\d{0,7}))?$/.exec(text);
  if (!m) throw Error(`"${text}" is not an XLM amount with at most 7 decimals`);
  return String(BigInt(m[1] + (m[2] ?? '').padEnd(7, '0')));
}

export function parseClaims(text: string): Claim[] {
  const first = text.split('\n').find(line => line.trim()) ?? '';
  let rows: string[][];
  if (first.includes(',') || first.includes(';') || first.includes('\t')) {
    rows = parseCsv(text, first.includes('\t') ? '\t' : first.includes(',') ? ',' : ';');
  } else {
    rows = text.split('\n').map(line => line.trim()).filter(Boolean).map(line => line.split(/\s+/));
  }
  if (!rows.length) return [];
  const header = rows[0].map(v => v.toLowerCase());
  const hasHeader = header.some(v => HASHES.includes(v));
  const column = (names: string[]) => header.findIndex(v => names.includes(v));
  const at = hasHeader
    ? { name: column(NAMES), hash: column(HASHES), stroops: column(STROOPS), xlm: column(XLM) }
    : { name: 0, hash: 1, stroops: 2, xlm: -1 };
  const body = hasHeader ? rows.slice(1) : rows;
  if (body.length > MAX_CLAIMS) throw Error(`At most ${MAX_CLAIMS} claims at a time`);
  return body.map((row, index) => {
    const line = `Claim ${index + 1}`;
    const rawHash = row[at.hash] ?? '';
    let hash: string;
    try { hash = parseHash(rawHash); }
    catch { throw Error(`${line}: "${rawHash.slice(0, 20)}" is not a 64-character transaction hash`); }
    const id = (at.name >= 0 ? row[at.name] ?? '' : '').slice(0, 80) || `claim-${index + 1}`;
    let stroops: string | null = null;
    const inStroops = at.stroops >= 0 ? row[at.stroops] ?? '' : '';
    const inXlm = at.xlm >= 0 ? row[at.xlm] ?? '' : '';
    if (inStroops) {
      if (!/^\d{1,18}$/.test(inStroops)) throw Error(`${line}: stroops must be a whole number`);
      stroops = String(BigInt(inStroops));
    } else if (inXlm) stroops = fromXlm(inXlm);
    return { id, hash, stroops };
  });
}

/** Quote for CSV, and stop a spreadsheet from running a claimant name as a formula. */
export function csvCell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
