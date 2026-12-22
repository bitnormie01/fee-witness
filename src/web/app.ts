/** The whole page runs in the browser and only reads from Horizon. */
import { audit, toCsv, toJson, type Audit, type Flag, type Query } from '../audit.ts';
import { parseClaims } from '../claims.ts';
import { horizonSource, NETWORKS, parseNetwork, type Source } from '../horizon.ts';
import { recordedSource, type Sample } from '../recorded.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const network = $<HTMLSelectElement>('network'), sponsor = $<HTMLInputElement>('sponsor');
const from = $<HTMLInputElement>('from'), to = $<HTMLInputElement>('to');
const claims = $<HTMLTextAreaElement>('claims'), file = $<HTMLInputElement>('file');
const status = $('status'), results = $('results');
const buttons = ['run', 'sample', 'recorded'].map(id => $<HTMLButtonElement>(id));

const LABELS: Record<Flag, string> = {
  duplicate: 'Duplicate: another claim points at this charge',
  'amount-differs': 'Claimed fee differs from the fee charged',
  'not-paid-by-sponsor': 'This sponsor did not pay this fee',
  'outside-period': 'Paid by the sponsor, outside these dates',
  'not-found': 'No such transaction on this network'
};

let report: Audit | null = null;
/** Every change to the form or a new run makes older answers stale. */
let generation = 0;

// All page text is set through textContent: claimant names and chain data are never parsed as HTML.
function el(tag: string, text?: string | number, className?: string): HTMLElement {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = String(text);
  if (className) node.className = className;
  return node;
}

const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;

function link(text: string, path: string): HTMLElement {
  const a = el('a', text) as HTMLAnchorElement;
  a.href = `${NETWORKS[report!.network].horizon}/${path}`;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function table(title: string, head: string[], rows: (string | number | Node)[][], rowClass?: (i: number) => string) {
  const wrap = el('div', undefined, 'table');
  const t = el('table');
  t.append(el('caption', title));
  const top = el('tr');
  top.append(...head.map(h => el('th', h)));
  t.append(top);
  rows.forEach((cells, i) => {
    const tr = el('tr', undefined, rowClass?.(i));
    for (const cell of cells) {
      const td = el('td');
      td.append(cell instanceof Node ? cell : String(cell));
      tr.append(td);
    }
    t.append(tr);
  });
  wrap.append(t);
  return wrap;
}

function tile(value: string | number, label: string, warn = false): HTMLElement {
  const p = el('p', undefined, warn ? 'tile over' : 'tile');
  p.append(el('strong', value), ' ' + label);
  return p;
}

function render(r: Audit): void {
  const t = r.totals;
  const tiles = el('div', undefined, 'totals');
  if (r.claims.length) {
    tiles.append(tile(t.claims, 'claims'), tile(t.flaggedClaims, 'flagged for review', t.flaggedClaims > 0),
      tile(t.paidPerClaimStroops, 'stroops if every matching claim were paid', t.paidPerClaimStroops !== t.claimedStroops),
      tile(t.claimedStroops, 'stroops really charged for them'));
  }
  tiles.append(tile(t.charges, r.sponsor ? 'fees this account paid' : 'network charges'),
    tile(t.feesStroops, 'stroops in all'), tile(t.sponsoredCharges, 'paid for other accounts'),
    tile(t.failedCharges, 'on failed transactions'));
  if (r.claims.length && r.sponsor) tiles.append(tile(t.unclaimedCharges, `fees nobody claimed (${t.unclaimedStroops} stroops)`));
  results.replaceChildren(tiles);

  const byHash = new Map(r.charges.map(c => [c.transaction, c]));
  const what = (hash: string) => byHash.get(hash)?.operations.map(o => `${o.type} ${o.summary}`).join('; ') ?? '';
  const detail = (text: string) => {
    const d = el('details');
    d.append(el('summary', text.split(' ')[0] || 'show'), el('span', text));
    return d;
  };

  if (r.claims.length) {
    results.append(table('Claims', ['Claimant', 'Hash claimed', 'Claimed', 'Charged', 'Result'], r.claims.map(c => [
      c.id,
      c.transaction ? link(`${c.hashKind} ${short(c.hash)}`, `transactions/${c.hash}`) : short(c.hash),
      c.stroops ?? '—', c.feeChargedStroops ?? '—',
      c.flags.length ? c.flags.map(f => LABELS[f]).join('. ') : 'OK'
    ]), i => r.claims[i].flags.length ? 'flagged' : ''));
  }
  const claimed = new Set(r.claims.map(c => c.transaction));
  results.append(table(r.sponsor ? 'Fees paid by this account' : 'Network charges',
    ['Closed (UTC)', 'Transaction', 'Sent by', 'Operations', 'Fee (stroops)', 'Claimed'],
    r.charges.map(c => [
      c.closedAt.replace('T', ' ').replace('Z', ''),
      link(short(c.transaction), `transactions/${c.transaction}`),
      c.sourceAccount === c.feePayer ? 'itself' : short(c.sourceAccount),
      detail(what(c.transaction)),
      c.feeChargedStroops + (c.successful ? '' : ' (failed)'),
      !r.claims.length ? '—' : claimed.has(c.transaction) ? 'yes' : 'no'
    ])));
  if (r.sponsor && r.charges.length) {
    results.append(table('Who the fees were paid for', ['Source account', 'Transactions', 'Stroops'],
      r.bySource.map(s => [link(short(s.account), `accounts/${s.account}`), s.charges, s.stroops])),
      table('Operations in those transactions', ['Type', 'Count'], r.byOperation.map(o => [o.type, o.operations])));
  }
}

function reset(message: string): void {
  generation++;
  report = null;
  results.replaceChildren();
  $<HTMLButtonElement>('csv').disabled = $<HTMLButtonElement>('json').disabled = true;
  status.textContent = message;
  status.className = '';
}

async function run(source?: Source): Promise<boolean> {
  reset('Reading…');
  const mine = generation;
  buttons.forEach(b => { b.disabled = true; });
  try {
    const chosen = parseNetwork(network.value);
    const query: Query = { network: chosen, sponsor: sponsor.value, from: from.value, to: to.value, claims: parseClaims(claims.value) };
    const answer = await audit(query, source ?? horizonSource(chosen), message => {
      if (mine === generation) status.textContent = message;
    });
    if (mine !== generation) return true;
    report = answer;
    render(answer);
    const flagged = answer.totals.flaggedClaims;
    status.textContent = flagged ? `${flagged} claim(s) need review.`
      : answer.claims.length ? 'Every claim points at its own charge.' : 'Done.';
    status.className = flagged ? 'warning' : '';
    $<HTMLButtonElement>('csv').disabled = $<HTMLButtonElement>('json').disabled = false;
    return true;
  } catch (e) {
    if (mine === generation) status.textContent = 'Unresolved: ' + (e instanceof Error ? e.message : 'unknown error');
    return false;
  } finally {
    buttons.forEach(b => { b.disabled = false; });
  }
}

async function loadSample(): Promise<Sample> {
  const response = await fetch('./sample.json');
  if (!response.ok) throw Error('The sample file is missing');
  const sample = await response.json() as Sample;
  network.value = sample.network;
  sponsor.value = sample.sponsor;
  from.value = sample.from;
  to.value = sample.to;
  claims.value = sample.claims;
  return sample;
}

async function trySample(live: boolean): Promise<void> {
  try {
    const sample = await loadSample();
    if (live && await run()) return;
    const why = live ? status.textContent + ' ' : '';
    if (await run(recordedSource(sample))) {
      status.textContent = `${why}Showing the copy of the Testnet records saved in this page, not live data. ${status.textContent}`;
    }
  } catch (e) {
    status.textContent = 'Unresolved: ' + (e instanceof Error ? e.message : 'unknown error');
  }
}

function download(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = el('a') as HTMLAnchorElement;
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('run').addEventListener('click', () => void run());
$('sample').addEventListener('click', () => void trySample(true));
$('recorded').addEventListener('click', () => void trySample(false));
$('csv').addEventListener('click', () => report && download('fee-witness.csv', 'text/csv;charset=utf-8', toCsv(report)));
$('json').addEventListener('click', () => report && download('fee-witness.json', 'application/json', toJson(report)));
for (const input of [network, sponsor, from, to, claims]) input.addEventListener('input', () => reset('Changed. Run the audit again.'));
file.addEventListener('change', async () => {
  const chosen = file.files?.[0];
  if (!chosen) return;
  if (chosen.size > 500_000) { reset('Unresolved: that file is larger than 500 KB'); return; }
  claims.value = await chosen.text();
  file.value = '';
  reset('File loaded. Run the audit.');
});

to.value = new Date().toISOString().slice(0, 10);
from.value = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
buttons.forEach(b => { b.disabled = false; });
