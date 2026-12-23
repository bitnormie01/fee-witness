# Receipt Core Implementation Plan

**Goal:** Validate exact claims, independently interpret confirmed Stellar receipts and serialize a read-only journal.
**Architecture:** Small validation and receipt modules isolate the SDK from deterministic expense reconciliation. Fixed-origin reads inject a fixture transport only in offline tests.
**Tech Stack:** Node.js ≥22.12, npm ≥10, TypeScript 5.8.3, @types/node 22.15.30, @stellar/stellar-sdk 17.4.0, Node built-in HTTP/test, Stellar Testnet Horizon; ES modules.
**Source spec:** docs/superpowers/specs/2026-12-21-fee-witness-design.md

### File map
- Task 1 (Pin runtime and strict checks): `package.json`, `tsconfig.json`, `src/runtime.ts`, `tests/runtime.test.mjs`
- Task 2 (Model and validate the public proof and claims): `src/public.ts`, `tests/public.test.mjs`
- Task 3 (Decode and validate independently queried receipts): `src/receipt.ts`, `tests/receipt.test.mjs`
- Task 4 (Reconcile aliases and serialize the deterministic journal): `src/journal.ts`, `tests/journal.test.mjs`
- Task 5 (Fetch fixed Testnet aliases independently): `src/horizon.ts`, `tests/horizon.test.mjs`

---

### Task 1: Pin runtime and strict checks

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `src/runtime.ts`
- Test: `tests/runtime.test.mjs`

**Effort:** low
**Model tier:** fast
**Provides:** `npm test`, `npm run typecheck`, `node --experimental-strip-types`, `testnetLabel = stellar-testnet`

- [ ] **Step 1: Write the failing test**
      **`tests/runtime.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { readFileSync } from 'node:fs';
      test('pins SDK and checks strict compiler options', () => {
        const p = JSON.parse(readFileSync('package.json','utf8'));
        const t = JSON.parse(readFileSync('tsconfig.json','utf8'));
        assert.equal(p.dependencies['@stellar/stellar-sdk'],'17.4.0');
        assert.equal(t.compilerOptions.strict,true);
        assert.equal(t.compilerOptions.allowImportingTsExtensions,true);
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --test tests/runtime.test.mjs`
      Expected: FAIL — the required implementation does not exist or its invariant has not yet been implemented.
- [ ] **Step 3: Minimal implementation**
      **`package.json`**
      ````json
      {
        "name": "fee-witness",
        "version": "0.1.0",
        "private": true,
        "type": "module",
        "engines": {"node": ">=22.12.0"},
        "scripts": {
          "demo": "node --experimental-strip-types src/main.ts",
          "typecheck": "tsc --noEmit",
          "test": "node --experimental-strip-types --test tests/*.test.mjs",
          "proof:live": "node --experimental-strip-types tools/live-check.ts"
        },
        "dependencies": {"@stellar/stellar-sdk": "17.4.0"},
        "devDependencies": {"@types/node": "22.15.30", "typescript": "5.8.3"}
      }
      ````
      **`tsconfig.json`**
      ````json
      {
        "compilerOptions": {
          "target": "ES2022",
          "module": "NodeNext",
          "moduleResolution": "NodeNext",
          "strict": true,
          "noEmit": true,
          "allowImportingTsExtensions": true,
          "types": ["node"],
          "skipLibCheck": true
        },
        "include": ["src/**/*.ts", "tools/**/*.ts"]
      }
      ````
      **`src/runtime.ts`**
      ````ts
      export const testnetLabel = 'stellar-testnet' as const;
      ````
      Install with `npm install --ignore-scripts`; keep the generated package-lock.json as the allowed incidental lockfile. This does not contact Stellar.
- [ ] **Step 4: Run to confirm it passes**
      Run: `node --test tests/runtime.test.mjs && npm run typecheck && node -e "import('@stellar/stellar-sdk').then(s=>{if(!s.TransactionBuilder||!s.Networks.TESTNET)process.exit(1);console.log('PASS')})"`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `chore: pin Fee Witness runtime and Stellar SDK`

### Task 2: Model and validate the public proof and claims

**Files:**
- Create: `src/public.ts`
- Test: `tests/public.test.mjs`

**Depends on:** Task 1
**Effort:** medium
**Model tier:** top
**Provides:** `type Proof = validated public-only Stellar testnet seed`, `type Claim = {id:string;hash:string;fee:string}`, `parseProof(raw:unknown):Proof`, `parseClaims(raw:unknown, proof:Proof):Claim[]`, `stroops(raw:unknown):string`, `xlm(raw:unknown):string`, `hash(raw:unknown):string`, `obj(raw:unknown):Record<string,unknown>`
**Requires:** `testnetLabel = stellar-testnet`

- [ ] **Step 1: Write the failing test**
      **`tests/public.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { parseProof, parseClaims, stroops, xlm } from '../src/public.ts';
      import { StrKey } from '@stellar/stellar-sdk';
      const a=n=>StrKey.encodeEd25519PublicKey(Buffer.alloc(32,n));
      const inner='a'.repeat(64), outer='b'.repeat(64);
      const p={network:'stellar-testnet',inner,outer,ledger:42,sender:a(1),payer:a(2),recipient:a(3),principals:['12500000','25000000'],fee:'200',bid:'400'};
      test('range and native precision are exact',()=>{
        assert.equal(xlm('1.25'),'12500000');
        assert.equal(stroops('9223372036854775807'),'9223372036854775807');
        assert.throws(()=>stroops(9007199254740992));
        assert.throws(()=>xlm('0.00000001'));
      });
      test('exact public proof shape with distinct actors and alias pair',()=>{
        assert.deepEqual(parseProof(p),p);
        assert.throws(()=>parseProof({...p,unexpected:'x'}));
        assert.throws(()=>parseProof({...p,payer:p.sender}));
        assert.throws(()=>parseProof({...p,network:'public'}));
        const accepted=parseClaims([{id:'a',hash:inner.toUpperCase(),fee:'200'},{id:'B',hash:outer,fee:'200'}],p);
        assert.deepEqual(accepted.map(c=>c.id),['B','a']);
        for(const rows of [
          [{id:'a',hash:inner,fee:'200'},{id:'b',hash:inner,fee:'200'}],
          [{id:'a',hash:inner,fee:'200'},{id:'a',hash:outer,fee:'200'}],
          [{id:'a',hash:inner,fee:'100'},{id:'b',hash:outer,fee:'200'}],
          [{id:'a',hash:inner,fee:'200',other:3},{id:'b',hash:outer,fee:'200'}]
        ])assert.throws(()=>parseClaims(rows,p));
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/public.test.mjs`
      Expected: FAIL — the required implementation does not exist or its invariant has not yet been implemented.
- [ ] **Step 3: Minimal implementation**
      Upstream interface used here: `testnetLabel = stellar-testnet`.
      **`src/public.ts`**
      ````ts
      import { StrKey } from '@stellar/stellar-sdk';
      import { testnetLabel } from './runtime.ts';
      export type Proof = {network:'stellar-testnet';inner:string;outer:string;ledger:number;sender:string;payer:string;recipient:string;principals:[string,string];fee:string;bid:string};
      export type Claim = {id:string;hash:string;fee:string};
      export function obj(raw:unknown):Record<string,unknown>{
        if(typeof raw!=='object'||raw===null||Array.isArray(raw))throw Error('Expected object');
        return raw as Record<string,unknown>;
      }
      function keys(o:Record<string,unknown>, want:string[]){
        if(Object.keys(o).sort().join(',')!==[...want].sort().join(','))throw Error('Unexpected input fields');
      }
      export function stroops(raw:unknown):string{
        const s=typeof raw==='number'&&Number.isSafeInteger(raw)?String(raw):raw;
        if(typeof s!=='string'||!/^(0|[1-9][0-9]{0,18})$/.test(s)||BigInt(s)>9223372036854775807n)throw Error('Invalid stroops');
        return s;
      }
      export function xlm(raw:unknown):string{
        if(typeof raw!=='string'||!/^(0|[1-9][0-9]{0,11})(\.[0-9]{1,7})?$/.test(raw))throw Error('Inexact XLM');
        const [whole,fraction='']=raw.split('.');
        return stroops(String(BigInt(whole)*10000000n+BigInt(fraction.padEnd(7,'0'))));
      }
      export function hash(raw:unknown):string{
        if(typeof raw!=='string'||! /^[0-9a-f]{64}$/i.test(raw))throw Error('Invalid receipt hash');
        return raw.toLowerCase();
      }
      function address(raw:unknown):string{
        if(typeof raw!=='string'||!StrKey.isValidEd25519PublicKey(raw))throw Error('Invalid classic account');
        return raw;
      }
      export function parseProof(raw:unknown):Proof{
        const o=obj(raw);
        keys(o,['network','inner','outer','ledger','sender','payer','recipient','principals','fee','bid']);
        if(o.network!==testnetLabel||typeof o.ledger!=='number'||!Number.isSafeInteger(o.ledger)||o.ledger<1)throw Error('Not scoped testnet proof');
        const inner=hash(o.inner),outer=hash(o.outer),sender=address(o.sender),payer=address(o.payer),recipient=address(o.recipient);
        if(inner===outer||new Set([sender,payer,recipient]).size!==3)throw Error('Expected distinct references and roles');
        if(!Array.isArray(o.principals)||o.principals.length!==2||o.principals.some(p=>typeof p!=='string')||typeof o.fee!=='string'||typeof o.bid!=='string')throw Error('Missing exact public amounts');
        const principals:[string,string]=[stroops(o.principals[0]),stroops(o.principals[1])];
        const fee=stroops(o.fee),bid=stroops(o.bid);
        if(principals.includes('0')||principals[0]===principals[1]||fee==='0'||BigInt(fee)>BigInt(bid))throw Error('Invalid proof amounts');
        return {network:testnetLabel,inner,outer,ledger:o.ledger,sender,payer,recipient,principals,fee,bid};
      }
      export function parseClaims(raw:unknown, proof:Proof):Claim[]{
        if(!Array.isArray(raw)||raw.length!==2)throw Error('Expected two claims');
        const rows=raw.map(value=>{
          const o=obj(value); keys(o,['id','hash','fee']);
          if(typeof o.id!=='string'||!/^[A-Za-z0-9_-]{1,32}$/.test(o.id)||typeof o.fee!=='string'||stroops(o.fee)!==proof.fee)throw Error('Claims must use unique ASCII IDs and the full fee');
          return {id:o.id,hash:hash(o.hash),fee:o.fee};
        });
        if(rows[0].id===rows[1].id||new Set(rows.map(r=>r.hash)).size!==2||!rows.some(r=>r.hash===proof.inner)||!rows.some(r=>r.hash===proof.outer))throw Error('Expected one inner and one outer claim');
        return rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
      }
      ````
- [ ] **Step 4: Run to confirm it passes**
      Run: `node --experimental-strip-types --test tests/public.test.mjs && npm run typecheck && printf PASS`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `feat: validate Fee Witness public proof and claims`

### Task 3: Decode and validate independently queried receipts

**Files:**
- Modify: `src/receipt.ts`
- Test: `tests/receipt.test.mjs`

**Depends on:** Task 2

Mid-build amendment of historical 37b9c5476962cf5d164750373b1556cc59996a28; new RED, exact gate and scoped new commit required. The historical code-only PASS does not satisfy this task revision.
**Effort:** high
**Model tier:** top
**Provides:** `type Receipt = independently verified fee bump fact set`, `decode(envelope:string):Decoded`, `readReceipt(raw:unknown,proof:Proof,decoder?:Decoder):Receipt`, `readReceiptForAlias(raw:unknown,proof:Proof,requestedAlias:string,decoder?:Decoder):Receipt`
**Requires:** `type Proof = validated public-only Stellar testnet seed`, `obj(raw:unknown):Record<string,unknown>`, `stroops(raw:unknown):string`, `xlm(raw:unknown):string`

- [ ] **Step 1: Write the failing test**
      **`tests/receipt.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { decode,readReceipt,readReceiptForAlias } from '../src/receipt.ts';
      import { Account,Asset,BASE_FEE,Networks,Operation,StrKey,TransactionBuilder } from '@stellar/stellar-sdk';
      const p={network:'stellar-testnet',inner:'a'.repeat(64),outer:'b'.repeat(64),ledger:9,sender:'sender',payer:'payer',recipient:'recipient',principals:['12500000','25000000'],fee:'200',bid:'400'};
      const record={successful:true,hash:p.outer,ledger:9,envelope_xdr:'fixture-not-real',fee_charged:200,max_fee:'400',fee_account:p.payer};
      const op=(amount,source=p.sender,destination=p.recipient,native=true)=>({source,destination,amount,native});
      const facts={inner:p.inner,outer:p.outer,payer:p.payer,bid:'400',sender:p.sender,ops:[op('1.25'),op('2.5')]};
      test('simulated Horizon and decoded results are offline fixtures only',()=>{
        assert.deepEqual(readReceipt(record,p,()=>facts).principals,['12500000','25000000']);
        for(const wrong of [{ledger:8},{successful:false},{fee_charged:201},{max_fee:'500'},{fee_account:'other'},{hash:p.inner}])
          assert.throws(()=>readReceipt({...record,...wrong},p,()=>facts));
        for(const wrong of [{ops:[op('1.25','override'),op('2.5')]},{ops:[op('1.25',p.sender,'other'),op('2.5')]},{ops:[op('1.25'),op('2.5',p.sender,p.recipient,false)]},{ops:[op('2.5')]},{payer:'other'},{bid:'500'},{outer:p.inner}])
          assert.throws(()=>readReceipt(record,p,()=>({...facts,...wrong})));
        assert.throws(()=>decode('not-xdr'));
      });
      test('each requested alias has its own published hash and both derive one pinned wrapper',()=>{
        const innerRow={...record,hash:p.inner};
        assert.deepEqual(readReceiptForAlias(innerRow,p,p.inner,()=>facts),readReceiptForAlias(record,p,p.outer,()=>facts));
        assert.throws(()=>readReceiptForAlias(record,p,p.inner,()=>facts));
        assert.throws(()=>readReceiptForAlias(innerRow,p,p.outer,()=>facts));
        assert.throws(()=>readReceiptForAlias(innerRow,p,'c'.repeat(64),()=>facts));
        assert.throws(()=>readReceiptForAlias({...innerRow,hash:p.inner.toUpperCase()},p,p.inner,()=>facts));
        assert.throws(()=>readReceiptForAlias({...innerRow,ledger:p.ledger+1},p,p.inner,()=>facts));
        assert.throws(()=>readReceiptForAlias(innerRow,p,p.inner,()=>({...facts,inner:'c'.repeat(64)})));
        assert.throws(()=>readReceiptForAlias(innerRow,p,p.inner,()=>({...facts,outer:'d'.repeat(64)})));
      });
      test('decodes both receipt IDs from a real SDK-encoded unsigned offline envelope',()=>{
        const publicOnly=n=>StrKey.encodeEd25519PublicKey(Buffer.alloc(32,n));
        const sender=publicOnly(1),payer=publicOnly(2),recipient=publicOnly(3);
        const inner=new TransactionBuilder(new Account(sender,'1'),{fee:BASE_FEE,networkPassphrase:Networks.TESTNET})
          .addOperation(Operation.payment({destination:recipient,asset:Asset.native(),amount:'1.25'}))
          .addOperation(Operation.payment({destination:recipient,asset:Asset.native(),amount:'2.5'}))
          .setTimeout(60).build();
        const outer=TransactionBuilder.buildFeeBumpTransaction(payer,String(Number(BASE_FEE)*2),inner,Networks.TESTNET);
        assert.equal(inner.signatures.length,0);
        assert.equal(outer.signatures.length,0);
        const got=decode(outer.toXdr());
        assert.match(got.inner,/^[0-9a-f]{64}$/);
        assert.match(got.outer,/^[0-9a-f]{64}$/);
        assert.equal(got.inner,Buffer.from(inner.hash()).toString('hex'));
        assert.equal(got.outer,Buffer.from(outer.hash()).toString('hex'));
        assert.notEqual(got.inner,got.outer);
        assert.equal(got.payer,payer);
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/receipt.test.mjs`
      Expected: FAIL — the new alias-aware validator is absent on the previously green E9 source.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `type Proof = validated public-only Stellar testnet seed`, `obj(raw:unknown):Record<string,unknown>`, `stroops(raw:unknown):string`, `xlm(raw:unknown):string`.
      **`src/receipt.ts`**
      ````ts
      import { FeeBumpTransaction, Networks, TransactionBuilder } from '@stellar/stellar-sdk';
      import { obj,stroops,xlm,type Proof } from './public.ts';
      type Payment={source:string;destination:string;amount:string;native:boolean};
      type Decoded={inner:string;outer:string;payer:string;bid:string;sender:string;ops:Payment[]};
      type Decoder=(envelope:string)=>Decoded;
      export type Receipt={inner:string;outer:string;ledger:number;payer:string;sender:string;recipient:string;fee:string;bid:string;principals:[string,string]};
      export function decode(envelope:string):Decoded{
        const out=TransactionBuilder.fromXdr(envelope,Networks.TESTNET);
        if(!(out instanceof FeeBumpTransaction))throw Error('Not a classic fee bump');
        const tx=out.innerTransaction;
        return {inner:Buffer.from(tx.hash()).toString('hex'),outer:Buffer.from(out.hash()).toString('hex'),payer:out.feeSource,bid:stroops(out.fee),sender:tx.source,
          ops:tx.operations.map(op=>{
            if(op.type!=='payment')throw Error('Unsupported operation');
            return {source:op.source??tx.source,destination:op.destination,amount:op.amount,native:op.asset.isNative()};
          })};
      }
      export function readReceiptForAlias(raw:unknown,proof:Proof,requestedAlias:string,decoder:Decoder=decode):Receipt{
        if(requestedAlias!==proof.inner&&requestedAlias!==proof.outer)throw Error('Unexpected requested receipt reference');
        const o=obj(raw);
        if(o.successful!==true||o.ledger!==proof.ledger||o.hash!==requestedAlias||typeof o.envelope_xdr!=='string')throw Error('Record is not the exact requested successful inclusion');
        const d=decoder(o.envelope_xdr), fee=stroops(o.fee_charged),bid=stroops(o.max_fee);
        if(d.inner!==proof.inner||d.outer!==proof.outer||d.payer!==proof.payer||d.sender!==proof.sender||
           (o.fee_account!==undefined&&o.fee_account!==d.payer)||fee!==proof.fee||bid!==proof.bid||d.bid!==bid)
          throw Error('Receipt alias, fee or payer mismatch');
        if(d.ops.length!==2)throw Error('Expected two classic payments');
        const values=d.ops.map((op,i)=>{
          const amount=xlm(op.amount);
          if(!op.native||op.source!==proof.sender||op.destination!==proof.recipient||amount!==proof.principals[i])
            throw Error('Operation payer, destination, asset or amount mismatch');
          return amount;
        });
        return {inner:d.inner,outer:d.outer,ledger:proof.ledger,payer:d.payer,sender:d.sender,recipient:proof.recipient,fee,bid,principals:[values[0],values[1]]};
      }
      // Temporary outer-only compatibility for the old Task 4 until its following amendment lands.
      // It can never validate an inner row as outer; production Task 4 must use the explicit alias API.
      export function readReceipt(raw:unknown,proof:Proof,decoder:Decoder=decode):Receipt{
        return readReceiptForAlias(raw,proof,proof.outer,decoder);
      }
      ````
- [ ] **Step 4: Run to confirm it passes**
      Run: `node --experimental-strip-types --test tests/receipt.test.mjs && npm run typecheck && printf PASS`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `fix: validate each requested Horizon receipt alias`

### Task 4: Reconcile aliases and serialize the deterministic journal

**Files:**
- Modify: `src/journal.ts`
- Test: `tests/journal.test.mjs`

**Depends on:** Task 2, Task 3

Mid-build amendment of historical 458fa5f48e22b026b714b244fe1983c2c1d54b06; execute after Task 3 amendment. Do not re-credit historical PASS.
**Effort:** medium
**Model tier:** top
**Provides:** `serialize(raw:unknown,proof:Proof,records:readonly [unknown,unknown],reader?:typeof readReceiptForAlias):string`, `endpoint = fixed Horizon testnet origin`
**Requires:** `type Proof = validated public-only Stellar testnet seed`, `parseClaims(raw:unknown, proof:Proof):Claim[]`, `type Receipt = independently verified fee bump fact set`, `readReceiptForAlias(raw:unknown,proof:Proof,requestedAlias:string,decoder?:Decoder):Receipt`

- [ ] **Step 1: Write the failing test**
      **`tests/journal.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { serialize } from '../src/journal.ts';
      import { readReceiptForAlias } from '../src/receipt.ts';
      const p={network:'stellar-testnet',inner:'a'.repeat(64),outer:'b'.repeat(64),ledger:9,sender:'sender',payer:'payer',recipient:'recipient',principals:['12500000','25000000'],fee:'200',bid:'400'};
      const {network,...facts}=p;
      const claims=[{id:'z',hash:p.inner,fee:p.fee},{id:'B',hash:p.outer,fee:p.fee}];
      test('identical export across order, count, and nonclaims',()=>{
        const a=serialize(claims,p,[facts,facts],x=>x);
        const b=serialize([...claims].reverse(),p,[facts,facts],x=>x);
        assert.equal(a,b);
        const j=JSON.parse(a);
        assert.equal(j.principals.length,2);assert.notEqual(j.principals[0].id,j.principals[1].id);
        assert.equal(j.fee.stroops,'200');assert.equal(j.fee.maxBidStroops,'400');
        assert.deepEqual(j.exceptions[0].claims,['B','z']);assert.equal(j.exceptions.length,1);
        for(const wrong of [{fee:'100'},{payer:'wrong'},{ledger:10}])
          assert.throws(()=>serialize(claims,p,[facts,{...facts,...wrong}],x=>x));
      });
      test('bind responses to their requested position and reject swaps, wrong pairs or ledger',()=>{
        const inner={successful:true,hash:p.inner,ledger:p.ledger,envelope_xdr:'synthetic-inner',fee_charged:p.fee,max_fee:p.bid,fee_account:p.payer};
        const outer={...inner,hash:p.outer,envelope_xdr:'synthetic-outer'};
        const d={...facts,ops:[{native:true,source:p.sender,destination:p.recipient,amount:'1.25'},
          {native:true,source:p.sender,destination:p.recipient,amount:'2.5'}]};
        const read=(row,proof,ref)=>readReceiptForAlias(row,proof,ref,x=>x==='synthetic-outer-wrong-pair'?{...d,outer:'c'.repeat(64)}:d);
        const a=serialize(claims,p,[inner,outer],read);
        assert.equal(a,serialize([...claims].reverse(),p,[inner,outer],read));
        assert.deepEqual(JSON.parse(a).evidence,{network:p.network,inner:p.inner,outer:p.outer,ledger:p.ledger,url:'https://horizon-testnet.stellar.org/transactions/'+p.outer});
        assert.throws(()=>serialize(claims,p,[outer,inner],read));
        assert.throws(()=>serialize(claims,p,[outer,outer],read));
        assert.throws(()=>serialize(claims,p,[inner,{...outer,ledger:p.ledger+1}],read));
        assert.throws(()=>serialize(claims,p,[inner,{...outer,envelope_xdr:'synthetic-outer-wrong-pair'}],read));
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/journal.test.mjs`
      Expected: FAIL — the previous journal does not pass the positional requested alias to the validator.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `type Proof = validated public-only Stellar testnet seed`, `parseClaims(raw:unknown, proof:Proof):Claim[]`, `type Receipt = independently verified fee bump fact set`, `readReceiptForAlias(raw:unknown,proof:Proof,requestedAlias:string,decoder?:Decoder):Receipt`.
      **`src/journal.ts`**
      ````ts
      import { parseClaims,type Proof } from './public.ts';
      import { readReceiptForAlias,type Receipt } from './receipt.ts';
      export const endpoint='https://horizon-testnet.stellar.org';
      function same(a:Receipt,b:Receipt){
        return a.inner===b.inner&&a.outer===b.outer&&a.ledger===b.ledger&&a.payer===b.payer&&
        a.sender===b.sender&&a.recipient===b.recipient&&a.fee===b.fee&&a.bid===b.bid&&
        a.principals.every((v,i)=>v===b.principals[i]);
      }
      export function serialize(raw:unknown,proof:Proof,records:readonly [unknown,unknown],reader:typeof readReceiptForAlias=readReceiptForAlias):string{
        const claims=parseClaims(raw,proof);
        const a=reader(records[0],proof,proof.inner),b=reader(records[1],proof,proof.outer);
        if(!same(a,b))throw Error('The two receipt lookups disagree');
        return JSON.stringify({
          evidence:{network:proof.network,inner:a.inner,outer:a.outer,ledger:a.ledger,url:endpoint+'/transactions/'+a.outer},
          principals:a.principals.map((value,index)=>({id:a.outer+':'+index,index,source:a.sender,destination:a.recipient,asset:'XLM',stroops:value})),
          fee:{id:a.outer,asset:'XLM',payer:a.payer,stroops:a.fee,maxBidStroops:a.bid},
          exceptions:[{kind:'Duplicate fee representation — review',claims:claims.map(c=>c.id),fee:a.outer}]
        },null,2)+'\n';
      }
      ````
- [ ] **Step 4: Run to confirm it passes**
      Run: `node --experimental-strip-types --test tests/journal.test.mjs && npm run typecheck && printf PASS`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `fix: bind Fee Witness journal rows to each lookup alias`

### Task 5: Fetch fixed Testnet aliases independently

**Files:**
- Create: `src/horizon.ts`
- Test: `tests/horizon.test.mjs`

**Depends on:** Task 2, Task 4

Post-amendment revalidation required: use the exact existing gate on the amended Task 4 and review the positional lookup ordering below. No source rewrite or duplicate historical commit when unchanged. Record this as a new gate recheck before treating this node or its stale consumers as green.
**Effort:** medium
**Model tier:** top
**Provides:** `lookUp(ref:string,f?:typeof fetch):Promise<unknown>`, `verify(raw:unknown,proof:Proof,lookup?:typeof lookUp):Promise<string>`
**Requires:** `type Proof = validated public-only Stellar testnet seed`, `parseClaims(raw:unknown, proof:Proof):Claim[]`, `serialize(raw:unknown,proof:Proof,records:readonly [unknown,unknown],reader?:typeof readReceiptForAlias):string`, `endpoint = fixed Horizon testnet origin`, `hash(raw:unknown):string`

- [ ] **Step 1: Write the failing test**
      **`tests/horizon.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { lookUp,verify } from '../src/horizon.ts';
      const p={network:'stellar-testnet',inner:'a'.repeat(64),outer:'b'.repeat(64),ledger:9,sender:'sender',payer:'payer',recipient:'recipient',principals:['12500000','25000000'],fee:'200',bid:'400'};
      const claims=[{id:'a',hash:p.inner,fee:'200'},{id:'b',hash:p.outer,fee:'200'}];
      test('only fixed-origin GET without redirects; transport failures are explicit',async()=>{
        const good=await lookUp(p.inner,async(url,options)=>{
          assert.equal(url,'https://horizon-testnet.stellar.org/transactions/'+p.inner);
          assert.equal(options.method,'GET'); assert.equal(options.redirect,'error'); assert.ok(options.signal);
          return new Response('{}');
        });
        assert.deepEqual(good,{});
        await assert.rejects(lookUp('https://example.test/'),/Invalid receipt hash/);
        await assert.rejects(lookUp(p.inner,async()=>new Response('',{status:404})),/not found/i);
        await assert.rejects(lookUp(p.inner,async()=>{throw Error('fixture timeout');}),/timed out or unavailable/);
      });
      test('calls both aliases and cannot verify absent proof or duplicate claims',async()=>{
        const seen=[];
        await assert.rejects(verify(claims,p,async id=>{seen.push(id);return {}; }));
        assert.deepEqual(seen,[p.inner,p.outer]);
        await assert.rejects(verify([claims[0],{...claims[1],hash:p.inner}],p,async()=>assert.fail('must not fetch invalid input')));
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/horizon.test.mjs`
      Expected: FAIL — the required implementation does not exist or its invariant has not yet been implemented.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `type Proof = validated public-only Stellar testnet seed`, `parseClaims(raw:unknown, proof:Proof):Claim[]`, `serialize(raw:unknown,proof:Proof,records:readonly [unknown,unknown],reader?:typeof readReceiptForAlias):string`, `endpoint = fixed Horizon testnet origin`, `hash(raw:unknown):string`.
      **`src/horizon.ts`**
      ````ts
      import { hash,parseClaims,type Proof } from './public.ts';
      import { endpoint,serialize } from './journal.ts';
      export async function lookUp(ref:string,f:typeof fetch=fetch):Promise<unknown>{
        const id=hash(ref);
        let r:Response;
        try{r=await f(endpoint+'/transactions/'+id,{method:'GET',redirect:'error',signal:AbortSignal.timeout(4500),headers:{accept:'application/json'}});}
        catch{throw Error('Testnet receipt lookup timed out or unavailable');}
        if(r.status===404)throw Error('Testnet receipt not found');
        if(!r.ok)throw Error('Testnet lookup returned an error');
        try{return await r.json() as unknown;}
        catch{throw Error('Could not read Testnet receipt');}
      }
      export async function verify(raw:unknown,proof:Proof,lookup:typeof lookUp=lookUp):Promise<string>{
        parseClaims(raw,proof);
        const both=await Promise.all([lookup(proof.inner),lookup(proof.outer)]);
        return serialize(raw,proof,both);
      }
      ````
- [ ] **Step 4: Run to confirm it passes**
      Run: `node --experimental-strip-types --test tests/horizon.test.mjs && npm run typecheck && printf PASS`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `feat: query the two receipt aliases without redirects`
