# Testnet Proof Implementation Plan

**Goal:** Create independent public proof using disposable Stellar testnet accounts and a separate live-read assertion.
**Architecture:** Every key, funding, and signing operation has its own protected CLI gate. Public proof contains only allowlisted Testnet metadata, and the read-only check requires no keys.
**Tech Stack:** Node.js ≥22.12, npm ≥10, TypeScript 5.8.3, @types/node 22.15.30, @stellar/stellar-sdk 17.4.0, Node built-in HTTP/test, Stellar Testnet Horizon; ES modules.
**Source spec:** docs/superpowers/specs/2026-12-21-fee-witness-design.md

### File map
- Task 6 (Prepare and check three disposable testnet roles): `tools/burner.ts`, `tests/burner-guard.test.mjs`
- Task 7 (Fund and verify the three disposable Testnet accounts): `tools/fund.ts`, `tests/fund-guard.test.mjs`
- Task 8 (Seed the original Testnet fee bump and public evidence): `tools/seed.ts`, `proof/testnet.json`, `.gitignore`, `tests/seed-guard.test.mjs`
- Task 9 (Provide a separate read-only live dual-alias check): `tools/live-check.ts`, `tests/live-check-guard.test.mjs`

---

### Task 6: Prepare and check three disposable testnet roles

**Files:**
- Create: `tools/burner.ts`
- Test: `tests/burner-guard.test.mjs`

**Depends on:** Task 1
**Effort:** medium
**Model tier:** top
**Provides:** `type Roles = testnet-only sender, payer, and recipient Keypairs`, `roles():Roles`, `assertTestnet():Promise<void>`, `ack():void`, `server = fixed Horizon testnet SDK client`
**Requires:** `node --experimental-strip-types`

- [ ] **Step 1: Write the failing test**
      **`tests/burner-guard.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { spawnSync } from 'node:child_process';
      test('burner CLI refuses to write without operator acknowledgment',()=>{
        const r=spawnSync(process.execPath,['--experimental-strip-types','tools/burner.ts'],{encoding:'utf8'});
        assert.equal(r.status,1);assert.match(r.stderr,/testnet gate acknowledgment required/i);
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/burner-guard.test.mjs`
      Expected: FAIL — the required implementation does not exist or its invariant has not yet been implemented.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `node --experimental-strip-types`.
      **`tools/burner.ts`**
      ````ts
      import { readFileSync,writeFileSync,lstatSync } from 'node:fs';
      import { fileURLToPath } from 'node:url';
      import { resolve } from 'node:path';
      import { parseEnv } from 'node:util';
      import { Horizon,Keypair,Networks } from '@stellar/stellar-sdk';
      export const server=new Horizon.Server('https://horizon-testnet.stellar.org');
      export type Roles={sender:Keypair;payer:Keypair;recipient:Keypair};
      export function ack(){
        if(process.argv.length!==3||process.argv[2]!=='--ack-disposable-testnet')throw Error('Testnet gate acknowledgment required');
      }
      export async function assertTestnet(){
        const r=await fetch('https://horizon-testnet.stellar.org/',{redirect:'error',signal:AbortSignal.timeout(4500)});
        if(!r.ok)throw Error('Testnet health check failed');
        const c=await r.json() as {network_passphrase?:unknown};
        if(c.network_passphrase!==Networks.TESTNET)throw Error('Unexpected testnet passphrase');
      }
      export function roles():Roles{
        const st=lstatSync('.env');
        if(!st.isFile()||(st.mode&0o077)!==0)throw Error('Secret file must be a regular owner-only .env');
        const vars=parseEnv(readFileSync('.env','utf8'));
        if(vars.FEE_WITNESS_NETWORK!=='stellar-testnet')throw Error('Missing testnet-only burner designation');
        const sender=Keypair.fromSecret(vars.FEE_WITNESS_SENDER??''),payer=Keypair.fromSecret(vars.FEE_WITNESS_PAYER??''),recipient=Keypair.fromSecret(vars.FEE_WITNESS_RECIPIENT??'');
        if(new Set([sender.publicKey(),payer.publicKey(),recipient.publicKey()]).size!==3)throw Error('Use distinct disposable roles');
        return {sender,payer,recipient};
      }
      async function main(){
        ack();
        try{lstatSync('.env');}
        catch(e){
          if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;
          const local=['FEE_WITNESS_NETWORK=stellar-testnet',
            'FEE_WITNESS_SENDER='+Keypair.random().secret(),
            'FEE_WITNESS_PAYER='+Keypair.random().secret(),
            'FEE_WITNESS_RECIPIENT='+Keypair.random().secret(),''].join('\n');
          writeFileSync('.env',local,{flag:'wx',mode:0o600});
        }
        roles();
        console.log('PASS: distinct local testnet roles available');
      }
      if(resolve(process.argv[1]??'.')===fileURLToPath(import.meta.url)){
        main().catch(()=>{console.error(process.argv.length===2?'Testnet gate acknowledgment required':'Local disposable role gate failed; verify dedicated owner-only file');process.exitCode=1;});
      }
      ````
      Operator only. First verify `git check-ignore -q .env`; do not copy the ignored file into the bundle or commit it. The script refuses to replace an existing file. The gate below creates only disposable local keys, never authenticates as the user.
- [ ] **Step 4: Run to confirm it passes**
      Run: `git check-ignore -q .env && node --experimental-strip-types --test tests/burner-guard.test.mjs && npm run typecheck && node --experimental-strip-types tools/burner.ts --ack-disposable-testnet`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `feat: add isolated disposable testnet role setup`

### Task 7: Fund and verify the three disposable Testnet accounts

**Files:**
- Create: `tools/fund.ts`
- Test: `tests/fund-guard.test.mjs`

**Depends on:** Task 6
**Effort:** medium
**Model tier:** top
**Provides:** `three confirmed project-owned testnet accounts`
**Requires:** `type Roles = testnet-only sender, payer, and recipient Keypairs`, `roles():Roles`, `assertTestnet():Promise<void>`, `ack():void`, `server = fixed Horizon testnet SDK client`

- [ ] **Step 1: Write the failing test**
      **`tests/fund-guard.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { spawnSync } from 'node:child_process';
      test('faucet command refuses without testnet gate acknowledgment',()=>{
       const r=spawnSync(process.execPath,['--experimental-strip-types','tools/fund.ts'],{encoding:'utf8'});
       assert.equal(r.status,1);assert.match(r.stderr,/acknowledgment required/);
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/fund-guard.test.mjs`
      Expected: FAIL — the required implementation does not exist or its invariant has not yet been implemented.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `type Roles = testnet-only sender, payer, and recipient Keypairs`, `roles():Roles`, `assertTestnet():Promise<void>`, `ack():void`, `server = fixed Horizon testnet SDK client`.
      **`tools/fund.ts`**
      ````ts
      import { ack,assertTestnet,roles,server } from './burner.ts';
      async function fund(publicKey:string){
        try{ await server.loadAccount(publicKey);return; }
        catch(e){
          const status=(e as {response?:{status?:number}})?.response?.status;
          if(status!==404&&(e as {name?:string})?.name!=='NotFoundError')throw Error('Testnet account lookup failed');
        }
        const r=await fetch('https://friendbot.stellar.org/?addr='+encodeURIComponent(publicKey),{redirect:'error',signal:AbortSignal.timeout(15000)});
        if(!r.ok)throw Error('Friendbot unavailable; no alternate network or paid provider');
        await server.loadAccount(publicKey);
      }
      async function main(){
        ack();
        const accounts=roles();
        await assertTestnet();
        for(const role of [accounts.sender,accounts.payer,accounts.recipient])await fund(role.publicKey());
        console.log('PASS: three confirmed disposable Testnet accounts');
      }
      main().catch(e=>{console.error(e instanceof Error&&e.message.includes('acknowledgment')?'Testnet gate acknowledgment required':'Testnet faucet/readback gate failed');process.exitCode=1;});
      ````
      Operator only after verified testnet identity. If Friendbot is temporarily unavailable, allow a bounded retry only after read-only account rechecks; no provider signup, alternate network or paid access.
- [ ] **Step 4: Run to confirm it passes**
      Run: `node --experimental-strip-types --test tests/fund-guard.test.mjs && npm run typecheck && node --experimental-strip-types tools/fund.ts --ack-disposable-testnet`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `feat: gate funding of disposable Stellar testnet accounts`

### Task 8: Reconcile the one original Testnet fee bump and write public evidence

**Files:**
- Create: `tools/seed.ts`
- Create: `proof/testnet.json`
- Modify: `.gitignore`
- Test: `tests/seed-guard.test.mjs`

**Depends on:** Task 2, Task 3, Task 5, Task 6, Task 7
**Effort:** high
**Model tier:** top
**Provides:** `proof/testnet.json = public-only original confirmed seed evidence`, `two expected live native Classic payments`
**Requires:** `type Proof = validated public-only Stellar testnet seed`, `parseProof(raw:unknown):Proof`, `obj(raw:unknown):Record<string,unknown>`, `stroops(raw:unknown):string`, `verify(raw:unknown,proof:Proof,lookup?:typeof lookUp):Promise<string>`, `assertTestnet():Promise<void>`, `three confirmed project-owned testnet accounts`

Already executed once and terminally observed in prior E14. On-chain inclusion is not app acceptance. The locked public marker, E13/E14 history and both existing local locks are preserved, not used to enable writes. This carry-forward task stays protected top; present the exact read-only gate and obtain hub authorization for reconciliation. Only read both original Testnet IDs. Do not restore original staging wholesale or modify its archived E12 bytes: replace the three still-uncommitted staged task paths with the reviewed current Task 8 sources after the reviewed core amendments, preserving archive and all local locks. No job may prepare, payer-sign, send, submit, replay, replace or fund. Expiry closed the send window, not the ability to read already-included public history. If the original history is missing or disagrees, stop unresolved with no substitute.

- [ ] **Step 1: Write the failing test**
      **`tests/seed-guard.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { spawnSync } from 'node:child_process';
      import { StrKey } from '@stellar/stellar-sdk';
      import { original,parseAttempt,attemptFromLedger,probe,matchOriginalRows } from '../tools/seed.ts';
      const pub=n=>StrKey.encodeEd25519PublicKey(Buffer.alloc(32,n));
      const sample={network:'stellar-testnet',inner:original.inner,outer:original.outer,sender:pub(1),payer:pub(2),recipient:pub(3),baseSequence:original.baseSequence,expiresAt:original.expiresAt};
      const marker='<!-- fee-witness-proof8-prepared-v1 '+JSON.stringify(sample)+' -->';
      const row=(hash,ledger=original.ledger)=>({hash,ledger,successful:true,envelope_xdr:'non-XDR-test-stub',fee_charged:300,max_fee:'600'});
      const get=x=>async()=>Response.json(x);
      test('only an explicit read-only entry exists; prepare and send are permanently blocked',()=>{
       for(const [args,expected] of [
        [[],/acknowledgment required/],
        [['--ack-disposable-testnet','prepare'],/only reconcile/],
        [['--ack-disposable-testnet','send'],/only reconcile/],
       ]){
        const r=spawnSync(process.execPath,['--experimental-strip-types','tools/seed.ts',...args],{encoding:'utf8'});
        assert.equal(r.status,1);assert.match(r.stderr,expected);
       }
      });
      test('binds exactly one canonical original public ledger marker',()=>{
       assert.deepEqual(attemptFromLedger('# Gate ledger\n'+marker+'\n'),sample);
       assert.throws(()=>attemptFromLedger('# No recorded attempt'));
       assert.throws(()=>attemptFromLedger(marker+'\n'+marker));
       assert.throws(()=>parseAttempt({...sample,inner:'a'.repeat(64)}));
       assert.throws(()=>parseAttempt({...sample,network:'public'}));
       assert.throws(()=>parseAttempt({...sample,unexpected:'field'}));
       assert.throws(()=>parseAttempt({...sample,baseSequence:'0'}));
       assert.throws(()=>parseAttempt({...sample,payer:sample.sender}));
      });
      test('each live-shaped record must use its own requested alias, not merely a member of the pair',async()=>{
       const inner=Object.freeze(row(sample.inner)),outer=Object.freeze(row(sample.outer));
       assert.deepEqual(await probe(sample.inner,async(url,options)=>{
        assert.equal(url,'https://horizon-testnet.stellar.org/transactions/'+sample.inner);
        assert.equal(options.method,'GET');assert.equal(options.redirect,'error');
        return Response.json(inner);
       }),inner);
       assert.deepEqual(await probe(sample.outer,get(outer)),outer);
       await assert.rejects(probe(sample.inner,get(outer)));
       await assert.rejects(probe(sample.outer,get(inner)));
       for(const bad of [null,[],{},row('a'.repeat(64)),{...inner,envelope_xdr:null}]){
        await assert.rejects(probe(sample.inner,get(bad)));
       }
       for(const status of [404,429,503]){
        await assert.rejects(probe(sample.inner,async()=>new Response(null,{status})));
       }
       await assert.rejects(probe(sample.inner,async()=>{throw Error('offline unavailable');}));
      });
      test('both raw rows must match original terminal ledger and fees; never rewrite a row',()=>{
       const inner=Object.freeze(row(sample.inner)),outer=Object.freeze(row(sample.outer));
       assert.deepEqual(matchOriginalRows(sample,inner,outer).principals,['12500000','25000000']);
       assert.throws(()=>matchOriginalRows(sample,outer,inner));
       assert.throws(()=>matchOriginalRows(sample,inner,{...outer,ledger:original.ledger+1}));
       assert.throws(()=>matchOriginalRows(sample,{...inner,fee_charged:'301'},outer));
       assert.throws(()=>matchOriginalRows(sample,{...inner,successful:false},outer));
       assert.throws(()=>matchOriginalRows(sample,inner,{...outer,max_fee:'700'}));
       assert.equal(inner.hash,sample.inner);assert.equal(outer.hash,sample.outer);
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/seed-guard.test.mjs`
      Expected: FAIL — alias-specific read-only recovery has not been implemented.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `type Proof = validated public-only Stellar testnet seed`, `parseProof(raw:unknown):Proof`, `obj(raw:unknown):Record<string,unknown>`, `stroops(raw:unknown):string`, `verify(raw:unknown,proof:Proof,lookup?:typeof lookUp):Promise<string>`, `assertTestnet():Promise<void>`, `three confirmed project-owned testnet accounts`.
      **`tools/seed.ts`**
      ````ts
      import { StrKey } from '@stellar/stellar-sdk';
      import { lstatSync,mkdirSync,readFileSync,writeFileSync } from 'node:fs';
      import { execFileSync } from 'node:child_process';
      import { fileURLToPath } from 'node:url';
      import { resolve } from 'node:path';
      import { assertTestnet } from './burner.ts';
      import { obj,parseProof,stroops } from '../src/public.ts';
      import { verify } from '../src/horizon.ts';

      const ledger='docs/gates/2026-12-21-gate-ledger.md';
      const evidence='proof/testnet.json';
      const horizon='https://horizon-testnet.stellar.org';
      const marker='<!-- fee-witness-proof8-prepared-v1 ';
      const markerEnd=' -->';
      // E14 independently confirmed on-chain inclusion; this is an expectation, never a proof substitute.
      export const original=Object.freeze({
        inner:'f9466083ee99a678683dbfad4ca356f7803ac7f557687a094daa6cec1cd35997',
        outer:'63657f1e689ae3ad213013b03c398adb3dad97a8c00646c66d8d6ede25bef5c5',
        ledger:6372709,baseSequence:'27368961834221568',expiresAt:1797887937,fee:'300',bid:'600'
      });
      type Attempt={network:'stellar-testnet';inner:string;outer:string;sender:string;payer:string;recipient:string;baseSequence:string;expiresAt:number};
      export function parseAttempt(raw:unknown):Attempt{
        const a=obj(raw);
        if(Object.keys(a).sort().join(',')!=='baseSequence,expiresAt,inner,network,outer,payer,recipient,sender')throw Error('Unexpected attempt metadata');
        if(a.network!=='stellar-testnet'||a.inner!==original.inner||a.outer!==original.outer||
           a.baseSequence!==original.baseSequence||a.expiresAt!==original.expiresAt)throw Error('Not the one original Testnet attempt');
        if(typeof a.sender!=='string'||typeof a.payer!=='string'||typeof a.recipient!=='string'||new Set([a.sender,a.payer,a.recipient]).size!==3||
           ![a.sender,a.payer,a.recipient].every(p=>StrKey.isValidEd25519PublicKey(p)))throw Error('Invalid public attempt roles');
        return {network:'stellar-testnet',inner:original.inner,outer:original.outer,sender:a.sender,payer:a.payer,recipient:a.recipient,
          baseSequence:original.baseSequence,expiresAt:original.expiresAt};
      }
      export function attemptFromLedger(text:string):Attempt{
        const lines=text.split(/\r?\n/).filter(l=>l.startsWith(marker));
        if(lines.length!==1||!lines[0].endsWith(markerEnd))throw Error('Exactly one committed original marker is required');
        return parseAttempt(JSON.parse(lines[0].slice(marker.length,-markerEnd.length)));
      }
      function headLedger(){
        const cwd=process.cwd();
        const status=execFileSync('git',['status','--porcelain','--',ledger],{cwd,encoding:'utf8'});
        if(status.length)throw Error('Gate ledger must be clean and committed');
        return execFileSync('git',['show','HEAD:'+ledger],{cwd,encoding:'utf8'});
      }
      export async function probe(ref:string,f:typeof fetch=fetch):Promise<Record<string,unknown>>{
        if(ref!==original.inner&&ref!==original.outer)throw Error('Unexpected requested Testnet receipt');
        const r=await f(horizon+'/transactions/'+ref,{method:'GET',redirect:'error',signal:AbortSignal.timeout(6500),headers:{accept:'application/json'}});
        if(r.redirected||r.status!==200)throw Error('Original Testnet receipt unavailable');
        const row=obj(await r.json());
        if(row.hash!==ref||typeof row.ledger!=='number'||!Number.isSafeInteger(row.ledger)||row.ledger<1||
           typeof row.successful!=='boolean'||typeof row.envelope_xdr!=='string'||row.envelope_xdr.length===0)
          throw Error('Malformed or wrong exact-alias response');
        return row;
      }
      export function matchOriginalRows(binding:Attempt,inner:Record<string,unknown>,outer:Record<string,unknown>){
        for(const [row,ref] of [[inner,binding.inner],[outer,binding.outer]] as const){
          if(row.hash!==ref||row.successful!==true||row.ledger!==original.ledger||
             stroops(row.fee_charged)!==original.fee||stroops(row.max_fee)!==original.bid)
            throw Error('Original ledger identity or fee facts disagree');
        }
        return parseProof({network:'stellar-testnet',inner:binding.inner,outer:binding.outer,ledger:original.ledger,sender:binding.sender,
          payer:binding.payer,recipient:binding.recipient,principals:['12500000','25000000'],fee:original.fee,bid:original.bid});
      }
      function readExisting(){
        try{
          const s=lstatSync(evidence);
          if(!s.isFile())throw Error('Public proof must be a regular local file');
          return readFileSync(evidence,'utf8');
        }catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return null;throw e;}
      }
      async function reconcile(){
        const binding=attemptFromLedger(headLedger());
        await assertTestnet();
        const [inner,outer]=await Promise.all([probe(binding.inner),probe(binding.outer)]);
        const pub=matchOriginalRows(binding,inner,outer);
        const claims=[{id:'Disburser',hash:pub.inner,fee:pub.fee},{id:'Sponsor',hash:pub.outer,fee:pub.fee}];
        await verify(claims,pub,async id=>{
          // No rewrite: the paired verifier receives the original distinct Horizon rows unchanged.
          if(id===binding.inner)return inner;
          if(id===binding.outer)return outer;
          throw Error('Unexpected verifier lookup');
        });
        const payload=JSON.stringify(pub,null,2)+'\n',existing=readExisting();
        if(existing!==null&&existing!==payload)throw Error('Existing public proof differs; preserve it');
        if(existing===null){mkdirSync('proof',{recursive:true});writeFileSync(evidence,payload,{flag:'wx'});}
        console.log('PASS: original Testnet proof verified from both committed receipt identifiers');
      }
      async function main(){
        if(process.argv.length!==4||process.argv[2]!=='--ack-disposable-testnet')throw Error('ack');
        if(process.argv[3]!=='reconcile')throw Error('operation');
        await reconcile();
      }
      if(resolve(process.argv[1]??'.')===fileURLToPath(import.meta.url)){
        main().catch(e=>{
          console.error(e instanceof Error&&e.message==='ack'?'Testnet gate acknowledgment required':
           e instanceof Error&&e.message==='operation'?'Original Testnet send is terminal; only reconcile is allowed.':
           'Original Testnet evidence unresolved. Preserve the exact committed IDs and locks; never resend.');
          process.exitCode=1;
        });
      }
      ````
      Preserve exactly the two anchored lines `/proof/.seed-attempt` and `/proof/.seed-send-started` in .gitignore. Preserve the E13 binding and E14 terminal receipt evidence and both local locks. Before the live gate show the exact read-only command. Compare genuine positive responses for both original receipts, actual ledger effects, stable sanitized proof bytes, and independent read-only `npm run proof:live`. The ordinary verify path independently decodes both ledger envelopes under Networks.TESTNET and requires both original decoded IDs and same ledger, effective sponsor, sender, recipient, native asset, positional amounts and exact fee/bid. This path never logs an envelope, signer or secret, never reads a wallet file, and never grants recipient entitlements.
- [ ] **Step 4: Run to confirm it passes**
      Run: `git check-ignore -q proof/.seed-attempt && git check-ignore -q proof/.seed-send-started && node --experimental-strip-types --test tests/seed-guard.test.mjs && npm run typecheck && node --experimental-strip-types tools/seed.ts --ack-disposable-testnet reconcile`
      Expected: PASS: original Testnet proof verified from both committed receipt identifiers
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      Re-run only the read-only gate, use separate read-only live check, scope-check the exactly declared files and conduct genuine patch-bound semantic review. Commit after these pass; no task-completion credit from E14 diagnostics, mocks or the existence of a ledger marker.
      Message: `feat: produce verified original Fee Witness testnet evidence`

### Task 9: Provide a separate read-only live dual-alias check

**Files:**
- Create: `tools/live-check.ts`
- Test: `tests/live-check-guard.test.mjs`

**Depends on:** Task 2, Task 5
**Effort:** medium
**Model tier:** standard
**Provides:** `npm run proof:live = read-only live dual-alias check`
**Requires:** `parseProof(raw:unknown):Proof`, `verify(raw:unknown,proof:Proof,lookup?:typeof lookUp):Promise<string>`

- [ ] **Step 1: Write the failing test**
      **`tests/live-check-guard.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { spawnSync } from 'node:child_process';
      test('live-check tool distinguishes offline proof absence without network traffic',()=>{
       const r=spawnSync(process.execPath,['--experimental-strip-types','tools/live-check.ts','proof/absent-test-only.json'],{encoding:'utf8'});
       assert.equal(r.status,1);assert.match(r.stderr,/live testnet proof unresolved/i);
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/live-check-guard.test.mjs`
      Expected: FAIL — the required implementation does not exist or its invariant has not yet been implemented.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `parseProof(raw:unknown):Proof`, `verify(raw:unknown,proof:Proof,lookup?:typeof lookUp):Promise<string>`.
      **`tools/live-check.ts`**
      ````ts
      import { readFileSync } from 'node:fs';
      import { parseProof } from '../src/public.ts';
      import { verify } from '../src/horizon.ts';
      try{
       const p=parseProof(JSON.parse(readFileSync(process.argv[2]??'proof/testnet.json','utf8')));
       const result=await verify([{id:'Disburser',hash:p.inner,fee:p.fee},{id:'Sponsor',hash:p.outer,fee:p.fee}],p);
       console.log('PASS: live original Testnet inclusion and both aliases agree');
       console.log(result);
      }catch{
       console.error('Live Testnet proof unresolved: check the public proof and both Testnet receipts');
       process.exitCode=1;
      }
      ````
      This task tests no live receipt. When the original proof exists, the later orchestrator separately runs `npm run proof:live`; a failed live read is never passed by the offline suite.
- [ ] **Step 4: Run to confirm it passes**
      Run: `node --experimental-strip-types --test tests/live-check-guard.test.mjs && npm run typecheck && printf PASS`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `feat: expose separate read-only live proof command`
