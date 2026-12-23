# Loopback Web Implementation Plan

**Goal:** Serve an accessible local browser flow with exact downloaded evidence and no payment capability.
**Architecture:** A loopback-only server serves allowlisted files and accepts bounded same-origin claim verification. The browser rejects late responses, never handles secrets, and downloads the exact verified bytes.
**Tech Stack:** Node.js ≥22.12, npm ≥10, TypeScript 5.8.3, @types/node 22.15.30, @stellar/stellar-sdk 17.4.0, Node built-in HTTP/test, Stellar Testnet Horizon; standards-based browser for the later acceptance gate.
**Source spec:** docs/superpowers/specs/2026-12-21-fee-witness-design.md

### File map
- Task 10 (Serve a safe loopback claim-verification endpoint): `src/site.ts`, `tests/site.test.mjs`
- Task 11 (Add a testable stale-result and export guard): `web/verify-state.mjs`, `tests/verify-state.test.mjs`
- Task 12 (Wire the one-command browser demo and accessible journal): `src/main.ts`, `web/index.html`, `web/style.css`, `web/app.mjs`, `src/site.ts`, `tests/demo-ui.test.mjs`
- Task 13 (Separate offline checks from live and browser acceptance): `docs/verification.md`
- Task 14 (Write the schema-locked judge README): `README.md`

---

### Task 10: Serve a safe loopback claim-verification endpoint

**Files:**
- Create: `src/site.ts`
- Test: `tests/site.test.mjs`

**Depends on:** Task 2, Task 5
**Effort:** high
**Model tier:** top
**Provides:** `site(proof:Proof|null,verifyFn?:typeof verify,allowedOrigin?:()=>string):Server`, `GET /example; POST /verify; GET /; GET /app.mjs; GET /style.css`
**Requires:** `type Proof = validated public-only Stellar testnet seed`, `verify(raw:unknown,proof:Proof,lookup?:typeof lookUp):Promise<string>`

- [ ] **Step 1: Write the failing test**
      **`tests/site.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { once } from 'node:events';
      import { site } from '../src/site.ts';
      const proof={network:'stellar-testnet',inner:'a'.repeat(64),outer:'b'.repeat(64),ledger:9,sender:'a',payer:'b',recipient:'c',principals:['1','2'],fee:'200',bid:'400'};
      test('local API rejects wrong-origin, oversized, and unresolved requests',async()=>{
        let allowed='';
        const server=site(proof,async body=>{
          assert.equal(body.length,2);
          return '{"fixture":true}\n';
        },()=>allowed);
        server.listen(0,'127.0.0.1');await once(server,'listening');
        allowed='http://127.0.0.1:'+server.address().port;
        const call=(body,origin=allowed)=>fetch(allowed+'/verify',{method:'POST',headers:{'content-type':'application/json',origin},body});
        try{
          const ex=await (await fetch(allowed+'/example')).json();
          assert.equal(ex.claims.length,2);
          assert.equal((await call('[]','https://bad.test')).status,403);
          assert.equal((await call(' '.repeat(9000))).status,413);
          assert.equal((await call('invalid')).status,422);
          assert.equal(await (await call(JSON.stringify(ex.claims))).text(),'{"fixture":true}\n');
          assert.equal((await fetch(allowed+'/../.env')).status,404);
        }finally{server.close();await once(server,'close');}
      });
      test('missing seed cannot be served or verified',async()=>{
        let origin='';
        const s=site(null,async()=>assert.fail('no network without public proof'),()=>origin);
        s.listen(0,'127.0.0.1');await once(s,'listening');origin='http://127.0.0.1:'+s.address().port;
        try{
          assert.equal((await fetch(origin+'/example')).status,503);
          assert.equal((await fetch(origin+'/verify',{method:'POST',headers:{'content-type':'application/json',origin},body:'[]'})).status,503);
        }finally{s.close();await once(s,'close');}
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/site.test.mjs`
      Expected: FAIL — the required implementation does not exist or its invariant has not yet been implemented.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `type Proof = validated public-only Stellar testnet seed`, `verify(raw:unknown,proof:Proof,lookup?:typeof lookUp):Promise<string>`.
      **`src/site.ts`**
      ````ts
      import { createServer,type Server,type IncomingMessage,type ServerResponse } from 'node:http';
      import { readFile } from 'node:fs/promises';
      import { type Proof } from './public.ts';
      import { verify } from './horizon.ts';
      const routes:Record<string,[string,string]>={
       '/':['web/index.html','text/html; charset=utf-8'],
       '/app.mjs':['web/app.mjs','text/javascript; charset=utf-8'],
       '/style.css':['web/style.css','text/css; charset=utf-8']
      };
      function json(res:ServerResponse,status:number,value:unknown){
       res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
       res.end(JSON.stringify(value));
      }
      async function body(req:IncomingMessage):Promise<unknown>{
       const arr:Buffer[]=[];let bytes=0;let tooLarge=false;
       for await(const value of req){
         const buf=Buffer.isBuffer(value)?value:Buffer.from(String(value));
         bytes+=buf.length;
         if(bytes>8192){tooLarge=true;continue;}
         arr.push(buf);
       }
       if(tooLarge)throw Error('Body too large');
       return JSON.parse(Buffer.concat(arr).toString('utf8')) as unknown;
      }
      export function site(proof:Proof|null,verifyFn:typeof verify=verify,allowedOrigin:()=>string=()=> 'http://127.0.0.1:4173'):Server{
       const s=createServer(async(req,res)=>{
         const path=req.url??'';
         res.setHeader('x-content-type-options','nosniff');
         res.setHeader('content-security-policy',"default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'");
         const expected=allowedOrigin().replace('http://','');
         if(req.headers.host!==expected){json(res,403,{error:'Unexpected loopback host'});return;}
         if(req.method==='GET'&&Object.hasOwn(routes,path)){
           try{
             const [file,mime]=routes[path];const data=await readFile(file);
             res.writeHead(200,{'content-type':mime,'cache-control':'no-store'});res.end(data);
           }catch{json(res,404,{error:'Page asset unavailable'});}
           return;
         }
         if(req.method==='GET'&&path==='/example'){
           if(!proof){json(res,503,{error:'Original Testnet seed unavailable; no verified records'});return;}
           json(res,200,{claims:[{id:'Disburser',hash:proof.inner,fee:proof.fee},{id:'Sponsor',hash:proof.outer,fee:proof.fee}]});
           return;
         }
         if(req.method==='POST'&&path==='/verify'){
           if(req.headers.origin!==allowedOrigin()||req.headers['content-type']!=='application/json'){json(res,403,{error:'Local JSON requests only'});return;}
           if(!proof){json(res,503,{error:'Original Testnet seed unavailable; no verified records'});return;}
           try{
             const verified=await verifyFn(await body(req),proof);
             res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(verified);
           }catch(e){
             const m=e instanceof Error?e.message:'Receipt could not be verified';
             json(res,m==='Body too large'?413:422,{error:e instanceof SyntaxError?'Invalid claim JSON':m});
           }
           return;
         }
         json(res,404,{error:'Route not found'});
       });
       s.requestTimeout=12000;
       return s;
      }
      ````
- [ ] **Step 4: Run to confirm it passes**
      Run: `node --experimental-strip-types --test tests/site.test.mjs && npm run typecheck && printf PASS`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `feat: serve local-only read-only verification with bounded inputs`

### Task 11: Add a testable stale-result and export guard

**Files:**
- Create: `web/verify-state.mjs`
- Test: `tests/verify-state.test.mjs`

**Depends on:** Task 1
**Effort:** medium
**Model tier:** top
**Provides:** `makeVerifier(resolve, update):{run(claims), download()}`

- [ ] **Step 1: Write the failing test**
      **`tests/verify-state.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { makeVerifier } from '../web/verify-state.mjs';
      test('new verification clears old export and late results cannot restore it',async()=>{
       const events=[], wait=new Map();
       const v=makeVerifier(x=>new Promise((res,rej)=>wait.set(x,{res,rej})),s=>events.push(s));
       const old=v.run('old'), fresh=v.run('fresh');
       assert.equal(v.download(),null);
       wait.get('fresh').rej(Error('expired proof'));await fresh;
       wait.get('old').res('{ "verified": true }\n');await old;
       assert.equal(v.download(),null);
       assert.equal(events.at(-1).status,'unresolved');
       const valid=v.run('valid');wait.get('valid').res('{ "verified": true }\n');await valid;
       assert.equal(v.download(),'{ "verified": true }\n');
       const repeat=v.run('repeat');assert.equal(v.download(),null);wait.get('repeat').res('{ "verified": true }\n');await repeat;
       assert.equal(v.download(),'{ "verified": true }\n');
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/verify-state.test.mjs`
      Expected: FAIL — the required implementation does not exist or its invariant has not yet been implemented.
- [ ] **Step 3: Minimal implementation**
      **`web/verify-state.mjs`**
      ````javascript
      export function makeVerifier(resolve,update){
       let newest=0,verified=null;
       return{
         async run(claims){
           const id=++newest;
           verified=null;update({status:'pending'});
           try{
             const content=await resolve(claims);
             if(id!==newest)return;
             const journal=JSON.parse(content);
             verified=content;update({status:'verified',journal});
           }catch(e){
             if(id!==newest)return;
             verified=null;update({status:'unresolved',message:e instanceof Error?e.message:'Unresolved'});
           }
         },
         download(){return verified;}
       };
      }
      ````
- [ ] **Step 4: Run to confirm it passes**
      Run: `node --test tests/verify-state.test.mjs && printf PASS`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `feat: prevent overlapping requests from restoring old verified output`

### Task 12: Wire the one-command browser demo and accessible journal

**Files:**
- Create: `src/main.ts`
- Create: `web/index.html`
- Create: `web/style.css`
- Create: `web/app.mjs`
- Modify: `src/site.ts`
- Test: `tests/demo-ui.test.mjs`

**Depends on:** Task 2, Task 10, Task 11
**Effort:** medium
**Model tier:** top
**Provides:** `npm run demo = loopback Fee Witness UI`
**Requires:** `parseProof(raw:unknown):Proof`, `site(proof:Proof|null,verifyFn?:typeof verify,allowedOrigin?:()=>string):Server`, `GET /example; POST /verify; GET /; GET /app.mjs; GET /style.css`, `makeVerifier(resolve, update):{run(claims), download()}`

- [ ] **Step 1: Write the failing test**
      **`tests/demo-ui.test.mjs`**
      ```javascript
      import test from 'node:test';
      import assert from 'node:assert/strict';
      import { readFile } from 'node:fs/promises';
      import { once } from 'node:events';
      import { site } from '../src/site.ts';
      test('demo route and scripts are fixed; no signing client or secret endpoint',async()=>{
       let origin='';
       const server=site(null,undefined,()=>origin);server.listen(0,'127.0.0.1');await once(server,'listening');
       origin='http://127.0.0.1:'+server.address().port;
       try{
        const page=await fetch(origin+'/');
        assert.equal(page.status,200);
        assert.match(await page.text(),/Verify claims/);
        assert.equal((await fetch(origin+'/verify-state.mjs')).status,200);
        const client=await readFile('web/app.mjs','utf8');
        assert.match(client,/\.textContent/);
        assert.doesNotMatch(client,/innerHTML|stellar-sdk|\/submit|\.env/);
       }finally{server.close();await once(server,'close');}
      });
      ```
- [ ] **Step 2: Run to confirm it fails**
      Run: `node --experimental-strip-types --test tests/demo-ui.test.mjs`
      Expected: FAIL — the required implementation does not exist or its invariant has not yet been implemented.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `parseProof(raw:unknown):Proof`, `site(proof:Proof|null,verifyFn?:typeof verify,allowedOrigin?:()=>string):Server`, `GET /example; POST /verify; GET /; GET /app.mjs; GET /style.css`, `makeVerifier(resolve, update):{run(claims), download()}`.
      **`src/main.ts`**
      ````ts
      import { readFileSync } from 'node:fs';
      import { parseProof,type Proof } from './public.ts';
      import { site } from './site.ts';
      let proof:Proof|null=null;
      try{ proof=parseProof(JSON.parse(readFileSync('proof/testnet.json','utf8'))); }
      catch{console.error('Original Testnet proof unavailable; the demo will stay unresolved until a reviewed public proof is provided');}
      const app=site(proof);
      app.listen(4173,'127.0.0.1',()=>console.log('Fee Witness: http://127.0.0.1:4173'));

      ````
      **`web/index.html`**
      ````html
      <!doctype html>
      <html lang="en">
      <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>Fee Witness</title><link rel="stylesheet" href="/style.css">
      <script type="module" src="/app.mjs"></script></head>
      <body><main><p class="tag">STELLAR TESTNET · GRANT CLOSE</p>
      <h1>Fee Witness</h1><p>Two receipt references. How many times did the network charge a fee?</p>
      <section><h2>Submitted claims</h2><p>These expense rows are synthetic. Verification reads our original Stellar testnet receipts.</p><ul id="claims"></ul><button id="verify" disabled>Verify claims</button><button id="download" disabled>Download journal</button></section>
      <section><h2>Reconciliation</h2><p id="status" role="status">Loading the public demonstration case.</p><ul id="output"></ul><a id="ledger" hidden rel="noopener noreferrer" target="_blank">Open the original Testnet receipt</a></section>
      <p>For review only. This does not determine reimbursement entitlement.</p></main></body></html>
      ````
      **`web/style.css`**
      ````css
      :root{font:18px system-ui;color:#152631;background:#eef5f2}
      body{margin:0}main{max-width:54rem;margin:auto;padding:2rem 1.2rem}
      p{line-height:1.5}h1{font-size:clamp(2.5rem,8vw,4.8rem);letter-spacing:-.055em;margin:.25em 0}
      .tag{font-size:.8rem;letter-spacing:.14em;color:#095340;font-weight:700}
      section{padding:1.1rem 1.35rem;margin:1rem 0;border-radius:1rem;background:white;border:1px solid #b3cabe}
      li{overflow-wrap:anywhere;margin:.75rem 0}button{margin:.5rem .5rem .3rem 0;padding:.65rem 1rem;border-radius:.5rem;border:1px solid #0a644e;background:#0b614c;color:white;font:inherit}
      button:disabled{background:#e1eae5;color:#4d5e54;border-color:#b3cabe}a{color:#075549}
      ````
      **`web/app.mjs`**
      ````javascript
      import { makeVerifier } from './verify-state.mjs';
      const $=id=>document.getElementById(id);
      const log=$('output'), link=$('ledger'), verifyButton=$('verify'), download=$('download'), status=$('status');
      let claims=[];
      function lines(el,content){
       el.replaceChildren(...content.map(v=>{const li=document.createElement('li');li.textContent=v;return li;}));
      }
      const v=makeVerifier(async rows=>{
       const response=await fetch('/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(rows)});
       if(!response.ok){const body=await response.json();throw Error(body.error??'Could not verify claims');}
       return await response.text();
      },s=>{
       lines(log,[]);link.hidden=true;link.removeAttribute('href');download.disabled=true;
       status.textContent=s.status==='pending'?'Checking both testnet references…':s.status==='unresolved'?'Unresolved: '+s.message:'Verified: two principal payments, one network fee, one duplicate fee representation.';
       if(s.status!=='verified')return;
       const j=s.journal;
       lines(log,[...j.principals.map(p=>'Payment '+(p.index+1)+': '+p.stroops+' stroops to '+p.destination),
         'Actual network fee: '+j.fee.stroops+' stroops, paid by '+j.fee.payer,
         'Maximum bid: '+j.fee.maxBidStroops+' stroops (not a charge)',
         j.exceptions[0].kind+': '+j.exceptions[0].claims.join(' and '),
         'Confirmed Testnet ledger '+j.evidence.ledger]);
       if(/^https:\/\/horizon-testnet\.stellar\.org\/transactions\/[0-9a-f]{64}$/.test(j.evidence.url)){
         link.href=j.evidence.url;link.hidden=false;
       }
       download.disabled=false;
      });
      verifyButton.addEventListener('click',()=>void v.run(claims));
      download.addEventListener('click',()=>{
       const value=v.download();if(value===null)return;
       const url=URL.createObjectURL(new Blob([value],{type:'application/json;charset=utf-8'}));
       const a=document.createElement('a');a.href=url;a.download='fee-witness-journal.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      });
      fetch('/example').then(async r=>{
       const j=await r.json();if(!r.ok)throw Error(j.error??'Case unavailable');
       claims=j.claims;
       lines($('claims'),claims.map(c=>c.id+' claims '+c.fee+' stroops · '+c.hash));
       status.textContent='Ready to check the two submitted references.';
       verifyButton.disabled=false;
      }).catch(e=>{status.textContent='Unresolved: '+e.message;});
      ````
      In `src/site.ts` add this exact entry to the existing routes object after `/app.mjs`: `'/verify-state.mjs':['web/verify-state.mjs','text/javascript; charset=utf-8'],`. This is a single allowlisted static path; do not serve the whole worktree. No data fetching happens in this integration test except the local test server.
- [ ] **Step 4: Run to confirm it passes**
      Run: `node --experimental-strip-types --test tests/demo-ui.test.mjs tests/verify-state.test.mjs && npm run typecheck && printf PASS`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `feat: present Fee Witness and download a byte-stable journal`

### Task 13: Separate offline checks from live and browser acceptance

**Files:**
- Create: `docs/verification.md`

**Depends on:** Task 8, Task 9, Task 12
**Effort:** medium
**Model tier:** standard
**Provides:** `docs/verification.md = original proof and live browser protocol`
**Requires:** `proof/testnet.json = public-only original confirmed seed evidence`, `npm run proof:live = read-only live dual-alias check`, `npm run demo = loopback Fee Witness UI`

- [ ] **Step 1: Write the failing test**
      This documentation task uses the concrete content/heading assertion below as its red test; do not add an unrelated test file.
- [ ] **Step 2: Run to confirm it fails**
      Run: `test -s docs/verification.md`
      Expected: FAIL — the required final artifact is not present.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `proof/testnet.json = public-only original confirmed seed evidence`, `npm run proof:live = read-only live dual-alias check`, `npm run demo = loopback Fee Witness UI`.
      **`docs/verification.md`**
      ````markdown
      # Fee Witness verification
      Automated offline checks: run `npm test` and `npm run typecheck`. The request/record fixtures in the test suite are simulated inputs and do not demonstrate network confirmation.
      Original public evidence: `proof/testnet.json` is included in a complete project checkout only after the authorized gated seeder demonstrates both aliases. It contains only public role addresses, scenario amounts, the on-chain charge/bid, included ledger and original inner/outer hashes. No secret file is needed for read-only use. Do not substitute an external receipt.
      Live proof: run `npm run proof:live` and require `PASS: live original Testnet inclusion and both aliases agree`. If Testnet reset or retention intervened, report unresolved; the gate operator may regenerate a separate original fixture with disposable testnet roles only after verifying the last attempt.
      Browser acceptance: start `npm run demo`; open http://127.0.0.1:4173. Confirm the two submitted claim references differ. Click Verify claims; confirm two indexed principal operations, one actual charged fee, the sponsor's public account and one duplicate fee representation review exception. Follow the ledger link and compare the canonical outer hash. Download journal twice with a second verification between downloads and compare the files byte-for-byte. A failed second request must clear the first result and keep Download disabled. Do not count a screenshot, a mock or an expired proof as live.
      Unverified: no production readiness, adoption, reimbursement entitlement, or deployed service is claimed.

      ````
      The plan task's shell gate runs only tests and a live read, not the browser acceptance; the lead must separately repeat the protected entry point in a browser before claiming build/money-shot green, with downloaded journal byte comparison and no fake live evidence. A live result counts only when that exact command succeeds after Step 2; do not label this Stage 4 check as its result.
- [ ] **Step 4: Run to confirm it passes**
      Run: `test -s docs/verification.md && npm test && npm run typecheck && npm run proof:live`
      Expected: PASS: live original Testnet inclusion and both aliases agree
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `docs: specify offline, live proof and browser acceptance checks`

### Task 14: Write the schema-locked judge README

**Files:**
- Modify: `README.md`

**Depends on:** Task 8, Task 9, Task 12, Task 13
**Effort:** medium
**Model tier:** standard
**Provides:** `README.md = R1-web-app v1 with event overlay`
**Requires:** `proof/testnet.json = public-only original confirmed seed evidence`, `npm run proof:live = read-only live dual-alias check`, `npm run demo = loopback Fee Witness UI`, `docs/verification.md = original proof and live browser protocol`

- [ ] **Step 1: Write the failing test**
      This documentation task uses the concrete content/heading assertion below as its red test; do not add an unrelated test file.
- [ ] **Step 2: Run to confirm it fails**
      Run: `node -e "if(!require('node:fs').readFileSync('README.md','utf8').includes('readme-schema: R1-web-app v1 + event-overlay'))process.exit(1)"`
      Expected: FAIL — the required final artifact is not present.
- [ ] **Step 3: Minimal implementation**
      Upstream interfaces used here: `proof/testnet.json = public-only original confirmed seed evidence`, `npm run proof:live = read-only live dual-alias check`, `npm run demo = loopback Fee Witness UI`, `docs/verification.md = original proof and live browser protocol`.
      **`README.md`**
      ````markdown
      <!-- readme-schema: R1-web-app v1 + event-overlay -->
      # Fee Witness
      See which Stellar account paid a network fee when two expense claims point to the same charge.

      ## Demo
      TBD-post-build:demo video URL

      ## What it does
      Two teams can supply different receipt references for the same sponsored Stellar fee. Fee Witness verifies both against the project's own original testnet transfer. It keeps both principal payments and shows one charge, the actual payer, and one exception to review. It does not decide reimbursement entitlement or move money from the browser.

      ## Quickstart
      Install with `npm ci`, then run `npm run demo`. Open http://127.0.0.1:4173, verify both claims, and download the journal.

      ## Built at Stellar Hacks: Full Orbit
      Open pool, Stellar payments. The entrant built this testnet verification prototype during Full Orbit using OpenAI assistance for design, planning, code and test work. The expense claims are synthetic; the separately gated receipt was generated on testnet by this project.

      ## How it works
      Two independent Testnet Horizon lookups must confirm one inclusion. We interpret the included fee-bump wrapper with the Stellar SDK, then compare the measured fee, payer, amounts and two payment roles against the original public proof. Invalid or unavailable evidence stays unresolved.

      ## Tech stack
      Strict TypeScript, Node.js ≥22.12, Stellar JavaScript SDK 17.4.0, and the Stellar Testnet Horizon API. Browser UI uses plain HTML, CSS and JavaScript.

      ## Run locally
      No wallet or environment variables are needed to verify an existing public seed. `proof/testnet.json` records the project's original Testnet outer and inner references and ledger. The demo reads these live, never substitutes offline fixtures, and leaves an expired proof unresolved. Verification procedures are in `docs/verification.md`.

      ## How to run
      Run `npm ci` from a clean checkout. The one demo command is `npm run demo`. Then click Verify claims and open the ledger evidence link. `npm run proof:live` performs a read-only command-line check of both original receipts; `npm test` is the offline suite. The optional seed procedure is reserved for the isolated Testnet gate and never a judge prerequisite.

      ## License
      No redistribution permission is represented by the current private branch. Confirm the project's release license and third-party rights before a public submission.

      ````
      Schema R1-web-app v1 + event-overlay. Exact ordered headings are embedded in the conformance gate. Omit optional contract-addresses: this is Classic, not a contract. Event overlay: `## How to run`, wording as captured in event.md. The sole media pending marker is an allowed named closing output under readme-schemas.md.
- [ ] **Step 4: Run to confirm it passes**
      Run: `node -e "const a=require('node:fs').readFileSync('README.md','utf8').split(/\\r?\\n/); const want=['# Fee Witness','## Demo','## What it does','## Quickstart','## Built at Stellar Hacks: Full Orbit','## How it works','## Tech stack','## Run locally','## How to run','## License']; let f=false; const got=a.filter(l=>{if(l.startsWith(String.fromCharCode(96,96,96))){f=!f;return false;} return !f&&/^#{1,2} /.test(l);}); if(a[0]!=='<!-- readme-schema: R1-web-app v1 + event-overlay -->'||JSON.stringify(got)!==JSON.stringify(want))process.exit(1); console.log('PASS')"`
      Expected: PASS
- [ ] **Step 5: Commit (kernel-performed — no agent runs this)**
      The kernel re-runs the gate, scope-checks the worktree against `Files:`, and commits exactly those declared paths itself. Never commit ignored private files.
      Message: `docs: write schema-locked Fee Witness judge README`
