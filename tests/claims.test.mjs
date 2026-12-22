import assert from 'node:assert/strict';
import test from 'node:test';
import { csvCell, parseClaims, parseCsv } from '../src/claims.ts';

const hash = 'a'.repeat(64);

test('reads a spreadsheet export with its own column order and XLM amounts', () => {
  const text = `Transaction_Hash,xlm,claimant\r\n${hash.toUpperCase()},0.00003,"Ops, East"\r\n`;
  assert.deepEqual(parseClaims(text), [{ id: 'Ops, East', hash, stroops: '300' }]);
});

test('reads semicolon files and plain "name hash" lines', () => {
  assert.equal(parseClaims(`claimant;hash\nA;${hash}`)[0].id, 'A');
  assert.equal(parseClaims(`A ${hash}\n\nB ${hash}`).length, 2);
});

test('names the row that is wrong', () => {
  assert.throws(() => parseClaims(`claimant,hash\nA,${hash}\nB,nope`), /Claim 2/);
  assert.throws(() => parseClaims(`claimant,hash,xlm\nA,${hash},1.00000001`), /7 decimals/);
  assert.throws(() => parseCsv('a,"b'), /never closed/);
});

test('a claimant name cannot become a spreadsheet formula', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
});
