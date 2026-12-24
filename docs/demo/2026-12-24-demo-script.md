<!-- demo-script-schema: v2 -->
# Fee Witness — demo script

## 0 — Production card

| field | value |
|---|---|
| Project | Fee Witness |
| Event | Stellar Hacks: Full Orbit |
| Target length | 1:30 |
| Resolution / fps | 1920×1080 @ 30 |
| Voice | Kokoro ONNX · af_heart |
| Music | off |
| Wallet on camera | N/A · read-only |
| Upload target | Local review only |
| Layout | framed · 1360×765 |
| Assembly | compose |
| Schema | v2 |

## 1 — Story & time budget

Prove: Two different receipt hashes refer to the same fee in a sponsored payment.
Money shot: scene S2.

| criterion | weight | seconds |
|---|---|---|
| Working product | 30 | 27 |
| Innovation | 25 | 22.5 |
| Market fit | 25 | 22.5 |
| Code quality | 20 | 18 |

## 2 — Pre-flight — set up before recording

| # | item | how to verify | ✓ |
|---|---|---|---|
| 1 | App running | Hosted build, no local server. Open https://bitnormie01.github.io/fee-witness/ and https://github.com/bitnormie01/fee-witness and verify project headings. | ✓ |
| 2 | Demo data | Check the public Testnet example against the README. Confirm the duplicate claim maps to one charge. | ✓ |
| 3 | Wallet state | N/A. Public examples only, no signing or funding. | ✓ |
| 4 | Browser hygiene | New headless context at 1360×765, no login, storage state or extensions. | ✓ |
| 5 | Desktop hygiene | No desktop capture. Check the viewport for private data and notifications. | ✓ |
| 6 | Capture toolchain | See the session card below. Require row 20 before capture. | ✓ |
| 7 | Assets | Text title “Fee Witness”, Full Orbit outro and QR for https://github.com/bitnormie01/fee-witness. No logo or music. | ✓ |

Session card · 2026-12-24 · Step 2.5. Rows 9, 11, 16 and 19 passed with Node 22.21, npm 10.9, Python 3.13, over 35 GiB free and FFmpeg 8.1.1 with libx264, AAC and subtitles. Rows 5, 6, 8, 10, 12 and 13 are inapplicable for local headless capture with Kokoro. Row 20 subsequently passed with Chromium 161.0.8219.4 and Playwright FFmpeg.

## 3 — Shot list

| id | title | seconds | visual (route/action/window) | narration cue | driver | wallet verbs | gate assertion | retakes | take |
|---|---|---|---|---|---|---|---|---|---|
| S0 | Fee Witness | 6.3 | showCard title | S0 Two people submit… | recorder | — | Project and claim visible | 3 | 1 |
| S1 | Open a sponsor audit | 18.9 | Open the sample without the network and show the saved history label | S1 A sponsor pays… | recorder | — | Recorded sponsor example loaded | 3 | 1 |
| S2 | Two hashes, one charge | 25.6 | Trace the duplicate flag to its matching charge and inspect both hashes | S2 The sender signs… | recorder | — | the duplicate claim maps to one charge | 3 | 1 |
| S3 | A failed payment can cost money | 18.9 | Inspect the failed transaction and fee totals in the audit | S3 There is another… | recorder | — | Failed transaction with fee visible | 3 | 1 |
| S4 | Export the findings | 12.6 | Show CSV and JSON export controls and README audit scope | S4 Export the findings… | recorder | — | Export options visible | 3 | 1 |
| S5 | Try it yourself | 5.8 | showCard outro | S5 The repository includes… | recorder | — | Full Orbit and repository QR visible | 3 | 1 |

## 4 — Narration script

**S0** · words: 13 · planned: 5.4s @ ~2.4 w/s · tone: conversational · gloss: Stellar → STEL-er
1. Two people submit different receipts for one fee.
2. Would your spreadsheet catch it?

**S1** · words: 39 · planned: 16.2s @ ~2.4 w/s · tone: conversational · gloss: Stellar → STEL-er
1. A sponsor pays network fees on behalf of other accounts.
2. At the end of the month, someone needs to reconcile the claims.
3. This saved Testnet example uses invented claimant names.
4. Watch what happens when the receipts have different identifiers.

**S2** · words: 53 · planned: 22.1s @ ~2.4 w/s · tone: conversational · gloss: Stellar → STEL-er
1. The sender signs the inner transaction.
2. The sponsor wraps it and signs the outer transaction to cover the fee.
3. Each has its own hash, so a spreadsheet would keep both rows.
4. Fee Witness matches both references to the same charge.
5. The duplicate flag tells the reviewer exactly which claims need a second look.

**S3** · words: 39 · planned: 16.2s @ ~2.4 w/s · tone: conversational · gloss: Stellar → STEL-er
1. There is another trap in the totals.
2. A payment can fail and still cost the sponsor a fee.
3. Dropping every failed transaction would understate the bill.
4. Check who actually paid each charge before adding it to the sponsor’s total.

**S4** · words: 26 · planned: 10.8s @ ~2.4 w/s · tone: conversational · gloss: Stellar → STEL-er
1. Export the findings and keep the flagged claims for review.
2. The audit can show what the network charged.
3. Your team still decides who qualifies for reimbursement.

**S5** · words: 12 · planned: 5.0s @ ~2.4 w/s · tone: conversational · gloss: Stellar → STEL-er
1. The repository includes the sample history and the code that matches receipts.

## 5 — Assembly plan

Cut directly from the title through S1, S2, S3 and S4 to the S5 repository card. Use compose with high-contrast sentence captions below the footage and a separate SRT. Music off. Normalize to −14 LUFS with finish.py and export 1080p H.264 to exports/demo-final.mp4 per references/demo-stack.md.

## 6 — QC record

| check | scene(s) | pass/fail | note |
|---|---|---|---|
| money shot visible | S2 | pass | Verified against the public sample or linked Testnet evidence |
| text legible at 1080p | S0–S5 | pass | Reviewed scene frames and browser screenshots |
| captions present + synced | S0–S5 | pass | Sentence clips and SRT checked against the script |
| no capture yellow border | S0–S5 | N/A | Browser capture only |
| no secret / no address that shouldn't be on screen | S0–S5 | pass | Public examples and public identifiers only |
| per-scene duration within budget | S0–S5 | pass | Actual seconds in order: 6.4, 19.0, 25.7, 19.0, 12.7, 5.9 |
| total duration within ±10% | S0–S5 | pass | 88.6 seconds |
| audio present, loudness sane | S0–S5 | pass | AAC 48 kHz, -14.8 LUFS |
| pointer visible at every click | S0–S5 | pass | Recorder pointer used for app interactions |
| title and captions clear of the product | S0–S5 | pass | Framed layout |
| narration matches the recorded result | S0–S5 | pass | Claims checked against the captured results |
| page errors reviewed (each listed with a verdict) | S0–S5 | pass | No page errors |

## 7 — Publish block

| field | value |
|---|---|
| Upload target + account | Local only, no upload authorized |
| Title | Fee Witness — Two hashes, one charge |
| Description | Two different receipt hashes refer to the same fee in a sponsored payment. Try it at https://bitnormie01.github.io/fee-witness/ Source https://github.com/bitnormie01/fee-witness · Public Stellar Testnet examples and prior results; synthetic voice Kokoro af_heart; no sped-up footage. Music attribution is inapplicable. |
| Tags | Stellar, Full Orbit, Testnet, Fee Witness |
| Disclosures | Public Stellar Testnet examples and prior results; synthetic voice Kokoro af_heart; no sped-up footage |
| Visibility | unlisted |
| URL | TBD |
| Verified logged-out | TBD |
| Resolves | submission-draft demo video URL |

## 8 — Status ledger

| date | event | by |
|---|---|---|
| 2026-12-24 | scripted | demo-studio |
| 2026-12-24 | approved | Project owner in chat, including Kokoro af_heart |
| 2026-12-24 | pre-flight verified | Demo Studio, six headless scene checks passed |
| 2026-12-24 | narrated (kokoro-onnx full, af_heart) | Demo Studio |
| 2026-12-24 | recorded (6/6 scenes) | Demo Studio |
| 2026-12-24 | assembled | Demo Studio |
| 2026-12-24 | finished (I=-14.8 LUFS) | Demo Studio |
| 2026-12-24 | rehearsed (silent preview) | Demo Studio |
| 2026-12-24 | QC passed [residuals:  human watch and listening pending] | Demo Studio |
