import { makeVerifier, parseLines } from './verify-state.mjs';

const $ = id => document.getElementById(id);
const input = $('claims'), status = $('status'), totals = $('totals'), results = $('results');
const verifyButton = $('verify'), download = $('download');

// All page text is set through textContent: claim names and chain data are never parsed as HTML.
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function fact(list, term, value) {
  list.append(el('dt', term), el('dd', value));
}

function chargeCard(charge) {
  const card = el('article', undefined, charge.claims.length > 1 ? 'charge duplicate' : 'charge');
  card.append(el('h3', charge.claims.length > 1
    ? charge.claims.length + ' claims, one network charge'
    : 'One claim, one network charge'));
  const facts = el('dl');
  for (const claim of charge.claims) {
    const form = charge.innerTransaction === null ? 'transaction hash'
      : claim.hash === charge.transaction ? 'fee-bump hash' : 'inner hash';
    fact(facts, claim.id, form + ' ' + claim.hash);
  }
  fact(facts, 'Fee charged', charge.feeChargedStroops + ' stroops (maximum bid ' + charge.maxFeeStroops + ')');
  fact(facts, 'Paid by', charge.feePayer);
  for (const p of charge.payments) fact(facts, 'Payment', p.amount + ' ' + p.asset + ' to ' + p.destination);
  fact(facts, 'Ledger', charge.ledger + (charge.successful ? '' : ' (transaction failed; the fee was still charged)'));
  const link = el('a', 'Open this transaction on Testnet Horizon');
  link.href = charge.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  card.append(facts, link);
  return card;
}

function render(state) {
  results.replaceChildren();
  totals.hidden = true;
  download.disabled = true;
  if (state.status === 'edited') { status.textContent = 'Claims changed. Verify again.'; return; }
  if (state.status === 'pending') { status.textContent = 'Looking up each hash on Testnet…'; return; }
  if (state.status === 'unresolved') { status.textContent = 'Unresolved: ' + state.message; return; }

  const { totals: sum, charges, exceptions } = state.report;
  status.textContent = exceptions.length
    ? exceptions.map(e => e.kind + ': ' + e.claims.join(' and ')).join('. ')
    : 'Verified: every claim points at a different network charge.';
  status.className = exceptions.length ? 'warning' : '';
  $('claim-count').textContent = sum.claims;
  $('charge-count').textContent = sum.charges;
  $('charged').textContent = sum.chargedStroops;
  $('per-claim').textContent = sum.paidPerClaimStroops;
  totals.hidden = false;
  results.append(...charges.map(chargeCard));
  download.disabled = false;
}

const verifier = makeVerifier(async claims => {
  const response = await fetch('/verify', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(claims)
  });
  const body = await response.text();
  if (!response.ok) throw Error(JSON.parse(body).error ?? 'Could not verify claims');
  return body;
}, state => { status.className = ''; render(state); });

verifyButton.addEventListener('click', () => {
  let claims;
  try { claims = parseLines(input.value); }
  catch (e) { verifier.reset(); status.textContent = 'Unresolved: ' + e.message; return; }
  void verifier.run(claims);
});
input.addEventListener('input', () => verifier.reset());
download.addEventListener('click', () => {
  const value = verifier.download();
  if (value === null) return;
  const url = URL.createObjectURL(new Blob([value], { type: 'application/json;charset=utf-8' }));
  const a = el('a');
  a.href = url;
  a.download = 'fee-witness-report.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

fetch('/example').then(async r => {
  const { claims } = await r.json();
  input.value = claims.map(c => c.id + ' ' + c.hash).join('\n');
  status.textContent = 'Ready.';
}).catch(() => {
  status.textContent = 'Example claims unavailable. Paste your own.';
}).finally(() => { verifyButton.disabled = false; });
