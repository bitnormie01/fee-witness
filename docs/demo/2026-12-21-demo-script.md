<!-- demo-script-schema: v2 -->
# Fee Witness — demo script

## 0 — Production card

| field | value |
|---|---|
| Project | Fee Witness |
| Event | Stellar Hacks: Full Orbit |
| Target length | 3:00 |
| Resolution / fps | 1920×1080 @ 30 |
| Voice | Kokoro ONNX, English, af_heart, default speed; local synthesis after pinned bootstrap |
| Music | off |
| Wallet on camera | N/A — read-only original receipt verification; no wallet, extension or new transaction |
| Upload target | GitHub Release asset — hub-only if independently authorized and identity verified; LOCAL/manual hold |
| Layout | framed · 1360×765 |
| Assembly | compose |
| Schema | v2 |

## 1 — Story & time budget

Prove: two synthetic fee claims point to one already-included Stellar Testnet network charge, while both actual principal payments stay visible and the duplicated representation is flagged for human review.
Money shot: scene S2.

| criterion | weight | seconds |
|---|---|---|
| Working product | 30 | 54 |
| Innovation | 25 | 45 |
| Market fit | 25 | 45 |
| Code quality | 20 | 36 |

Allocation: S2 (46) and S3 (8) show the working product; S3 (30) and S4 (15) show the distinguishing evidence workflow; S0 (8), S1 (17), S4 (14) and S6 (6) show the closeout use case; S5 (29) and S6 (7) show code quality and bounded failure behavior. Total: 180 s. The event video is optional and specifies no mandatory duration; the locked campaign selects approximately three minutes.

## 2 — Pre-flight — set up before recording

| # | item | how to verify | ✓ |
|---|---|---|---|
| 1 | App running — npm run demo | http://127.0.0.1:4173 opens in a fresh headless context; /example yields the two distinct ready claims; the live /verify request, not an automated fixture, must pass. | ✓ |
| 2 | Demo data — original included Testnet fee-bump and synthetic claims | Clean checkout proof/testnet.json and npm run proof:live agree on original inner f9466083ee99a678683dbfad4ca356f7803ac7f557687a094daa6cec1cd35997, outer 63657f1e689ae3ad213013b03c398adb3dad97a8c00646c66d8d6ede25bef5c5, ledger 6372709, native principals 12500000 and 25000000 stroops, actual fee 300 versus maximum bid 600. Keep the event's own staged evidence. | ✓ |
| 3 | Wallet state — N/A, no wallet scenes | No wallet, profile, key, signing, faucet, replacement, or chain submission. The already confirmed original public receipt is read only. | N/A |
| 4 | Browser hygiene — viewport per Layout, headless | Fresh capture context with no login, persisted session, cookies or wallet extension. Before capture, follow the actual verified ledger anchor in a separate fresh browser context that has no video or screen recording configured; verify only the public status, hash and ledger in memory and close it. In capture, require identical anchor href and do not click it. | ✓ |
| 5 | Desktop hygiene — N/A for foreground capture | Do not use device or foreground capture. Only a clean cloud checkout and a headless browser are in scope; no terminals, notifications, keys, account screens or raw signed envelopes in frame. | N/A |
| 6 | Capture toolchain — tollgate card green before take | Consult docs/tollgate/2026-12-21-tollgate.md; after script approval require row 20 on the pinned recorder's actual browser plus its encoder and tested voice prerequisites. E17 product browser evidence is not recorder clearance. | ✓ |
| 7 | Assets — title and outro cards, no external media | Title Fee Witness; subtitle Two claims. One verified Testnet fee. Outro shows the canonical original public outer hash as a LOCAL plain receipt-ID QR (not a repo, URL or launch link) plus Full Orbit open pool · Stellar payments and treasury operations · no separate bounty. No imported logo, music or public repo URL. | ✓ |

## 3 — Shot list

| id | title | seconds | visual (route/action/window) | narration cue | driver | wallet verbs | gate assertion | retakes | take |
|---|---|---|---|---|---|---|---|---|---|
| S0 | Fee Witness | 8 | showCard title: Fee Witness / Two claims. One verified Testnet fee. | S0 Two expense claims… | recorder | N/A | Exact project title and Testnet scope legible; no mock result shown. | 1 | 1 |
| S1 | Two references, two claims | 17 | / — actual ready screen. Point to the separate synthetic claim rows and their distinct hash strings. Leave Verify claims untouched until the money shot. | S1 Open the synthetic… | recorder | N/A | Two distinct pinned hashes and both matching 300-stroop claims visible; Download journal disabled while unverified. | 3 | 1 |
| S2 | Follow the fee | 46 | / — show both claims for the first four seconds of this shot, visibly click Verify claims, await genuine result, then scroll naturally to the Reconciliation card. Point from the genuine displayed rows Payment 1: 12500000 stroops and Payment 2: 25000000 stroops to Actual network fee, payer, Maximum bid and the review exception. No additional labels on the app. | S2 I will click… | recorder | N/A | Actual localhost verification response 200 for this attempt against original live Testnet records; same original pair and ledger 6372709; the displayed rows begin Payment 1: 12500000 stroops and Payment 2: 25000000 stroops; one actual 300-stroop fee, sponsor address, separate 600-stroop bid and one review exception. No fixed wait that pretends success. | 3 | 1 |
| S3 | Evidence you can check | 38 | / — point to the verified receipt anchor but do not click it in capture. Before recording, in a genuinely non-recording separate fresh context, run the same Verify claims case and click that actual anchor; check the popup response and close it and the context. In capture, confirm identical href, download, re-verify the same claims live, and download again. | S3 The result links… | recorder | N/A | Separate actual anchor click returns HTTP 200, successful inclusion and exact original canonical outer hash at ledger 6372709. Captured visible anchor href must match the clicked href byte-for-byte. Both real downloads match the independent CLI journal. No popup in the capture context and no raw Horizon response body, XDR, or file picker saved or filmed. | 3 | 1 |
| S4 | What the bookkeeper keeps | 29 | / — keep the live verified card on screen; move through the ordered payment rows, actual payer, and single human-review exception. Show the fixed evidence link if it fits. | S4 Grant closeout can… | recorder | N/A | The view is still the successfully verified original, not fabricated; no entitlement decision, new expense approval or new payment is shown. | 2 | 1 |
| S5 | No stale verification | 29 | / — open a fresh app view and genuinely verify its first request. Stop only the take's own local demo process off-camera; visibly click Verify claims again in the still-open tab and show the real unresolved state. | S5 An old verified… | recorder | N/A | Before intervention the original genuine result was visible; after deliberate localhost-only refusal the evidence link and verified rows disappear and Download journal is disabled. No cached success remains. Restart only this local service and re-establish genuine state for a retake. | 2 | 1 |
| S6 | One fee, one review | 13 | showCard outro: LOCAL QR contains only the canonical original public outer hash, labeled Original Stellar Testnet receipt ID. Show Full Orbit open pool · Stellar payments and treasury operations · no separate bounty. | S6 Fee Witness turns… | recorder | N/A | Outro labels the QR as a LOCAL plain original Testnet receipt-ID substitute, not a repo, URL or launch link. Required open pool/payments-and-treasury/no separate bounty text legible; no wallet, secret or entitlement claim. | 1 | 1 |

## 4 — Narration script

**S0** · words: 19 · planned: 7.9s @ ~2.4 w/s · tone: direct and curious · gloss: Fee Witness → fee WIT-niss
1. Two expense claims can point to one network fee.
2. Fee Witness checks both receipts and shows who paid it.

**S1** · words: 39 · planned: 16.2s @ ~2.4 w/s · tone: plain and concrete · gloss: stroops → rhymes with loops
1. Open the synthetic grant closeout case and look at the two fee claims.
2. The disburser and the fee sponsor submit different references.
3. Both rows claim three hundred stroops for the network fee.
4. Different references do not prove two fees.

**S2** · words: 120 · planned: 50.0s @ ~2.4 w/s · tone: measured; let the real verified result land · gloss: Stellar Testnet → STELL-er TEST-net; Horizon → huh-RYE-zun; test lumens = Testnet XLM equivalents, not rendered units
1. I will click Verify claims and let Fee Witness read both receipts.
2. It checks the two requested references separately against Stellar Testnet Horizon.
3. Their included transaction is the same, even though the references differ.
4. Two principal payments stay visible in their original order.
5. The first stroop amount converts to one point two five test lumens.
6. The second converts to two point five test lumens.
7. The sponsor's account paid one verified network fee of three hundred stroops.
8. The six hundred stroop maximum bid was not a second charge.
9. The two claim lines add to six hundred for this example.
10. The network evidence supports one charge of three hundred, not both lines.
11. The app flags the duplicate fee representation for human review.

**S3** · words: 82 · planned: 34.2s @ ~2.4 w/s · tone: patient and demonstrative · gloss: journal → JUR-nuhl; ledger → LED-jer
1. The result links to the public outer receipt for this exact transaction.
2. That receipt and the two aliases agree on the same confirmed ledger.
3. I download a journal that keeps each payment separate from the fee.
4. I verify the same claims again, without submitting any new transaction.
5. Then I download a second journal from the live result.
6. The two exports match byte for byte, including the independent evidence link.
7. A reviewer can start from those exact facts instead of guessing from labels.

**S4** · words: 68 · planned: 28.3s @ ~2.4 w/s · tone: matter of fact, like a handoff to a colleague · gloss: payer → PAY-er
1. Grant closeout can involve a sender, a sponsor, and separate expense records.
2. A payout list tells you who received funds, not which fee someone claimed.
3. This journal shows which account actually paid the verified network fee.
4. It preserves the two payment rows and leaves one exception for review.
5. It needs no wallet connection to check this original public record.
6. Nothing here authorizes reimbursement or changes the underlying ledger.

**S5** · words: 70 · planned: 29.2s @ ~2.4 w/s · tone: clear that the outage is controlled · gloss: Fee Witness → fee WIT-niss
1. An old verified result should not survive a failed new check.
2. I stop this view’s local demo service before its second request.
3. This is a controlled interruption, not a new transaction on Stellar.
4. The page clears the verified rows and removes the public evidence link.
5. Download stays disabled, so the earlier journal is not offered as fresh.
6. If an original receipt is missing, Fee Witness also leaves the case unresolved.

**S6** · words: 31 · planned: 12.9s @ ~2.4 w/s · tone: short and confident · gloss: Fee Witness → fee WIT-niss
1. Fee Witness turns two receipt references into one verified network fee.
2. It keeps the payments and flags the duplicate for human review.
3. Run the verifier locally with the original public proof.

## 5 — Assembly plan

Order: S0 (title card) → S1 → S2 → S3 → S4 → S5 → S6 (outro card). Transitions: hard cuts. Captions: on, sentence-timed (compose), high-contrast framing outside the app viewport and clear of links and verified rows. Music: off. Finish: finish.py, −14 LUFS. Export: 1080p h264, exports/demo-final.mp4. Mechanics: references/demo-stack.md. Keep the working UI genuine, at normal speed, and do not use E17 screenshots as footage. Allow the narration to breathe over actual app holds. Any test-lumen conversions in narration are English equivalents of the displayed stroops, never new on-screen labels. Public variant repo CTA or QR only after the exact repository URL is real, public, verified logged out, and the revised script/outro is separately reapproved; no such claim in this LOCAL cut.

## 6 — QC record

| check | scene(s) | pass/fail | note |
|---|---|---|---|
| money shot visible | S2 | PASS | Genuine state: 12500000 and 25000000 stroops, one 300 actual fee, separate 600 bid, payer, original ledger 6372709, one review exception. |
| text legible at 1080p | S0–S6 | PASS | 21 final frames and 7 native end stills inspected. S5 scroll clips only the top of the repeated app heading, not result or controls. |
| captions present + synced | S0–S6 | PASS | 39 exact audio-first cues, in order and within scenes; S3 action timing residual below. |
| no capture yellow border | S0–S6 | N/A | No gfxcapture, native or foreground wallet scene. |
| no secret / no address that shouldn't be on screen | S0–S6 | PASS | Only allowlisted loopback and cards; no wallet, credentials, signed envelope or Horizon raw body. Only already-public original Testnet identifiers. |
| per-scene duration within budget | S0–S6 | PASS | 8.133, 17.100, 48.700, 38.100, 29.167, 29.100, 13.733 s; each at least its minimum with natural narration held. |
| total duration within ±10% | S0–S6 | PASS | 184.108 s final container, 184.033 s video report vs 180 s; 183.152 s measured before take vs 185.4 s cap. |
| audio present, loudness sane | S0–S6 | PASS (decoded) | 48 kHz AAC, voice signal in all seven; −14.7 LUFS, −0.5 dBFS true peak; local Kokoro ONNX full af_heart at 1.0 speed; no music. No perceptual listening here. |
| pointer visible at every click | S2/S3/S5 | PASS | Six real click windows checked near 29.0, 84.7, 90.7, 98.5, 144.7 and 153.3 s; public anchor pointed at only in capture. |
| title and captions clear of the product | S0–S6 | PASS | Framed letterbox titles and captions outside the app; no overlays covering product. |
| narration matches the recorded result | S0–S6 | PASS with timing residual | Approved narration input and visible results agree. S3 second Download at ~98.5 s follows its spoken line ending 95.369 s, under the next comparison caption. Independent listen/watch pending. |
| page errors reviewed (each listed with a verdict) | S0–S6 | PASS | Zero corrected-take page errors/retries/blocked; expected forced loopback request failure is not a page error. Earlier failed takes preserved below. |
| failed take | S3 take 1 (first job) | superseded by valid retake | Live original loopback verifier HTTP 422 |
| failed take | S5 take 1 (first job) | first-job BLOCKED; corrected driver independently checks absent href | locator.getAttribute: Timeout 20000ms exceeded. |
| failed take | S5 take 2 (first job) | first-job BLOCKED; corrected driver independently checks absent href | locator.getAttribute: Timeout 20000ms exceeded. |
| money shot visible | S2 | E21 PASS | Exact cached scene and encoded video packets reused; same original 12500000/25000000, 300 actual fee, 600 bid, payer, ledger 6372709. |
| text legible at 1080p | S0–S6 | E21 PASS | Regenerated 21 QC frames; 18 non-S3 frame files byte-identical, S3 three samples and actual click/cue windows read. |
| captions present + synced | S0–S6 | E21 PASS | 39 unchanged sentences. Only S3 cues 22–24 shift +4.800 s with their exact unmodified voice clips; actual pointer click now occurs inside cue 22. |
| no capture yellow border | S0–S6 | E21 N/A | Same original headless footage; no foreground capture. |
| no secret / no address that shouldn't be on screen | S0–S6 | E21 PASS | No new footage. S3 verifies visually same app and no external popup; other video frames exactly equal; no new auth or account. |
| per-scene duration within budget | S0–S6 | E21 PASS | All original scene bounds and all 5,517 video PTS unchanged; S3 last caption ends 109.649 s, same scene end 112.033 s. |
| total duration within ±10% | S0–S6 | E21 PASS | 184.108 s MP4 / 184.033 s video, unchanged and within target. |
| audio present, loudness sane | S0–S6 | E21 PASS (decoded) | Single 48 kHz AAC, all 39 exact original clips audible signal measured; −14.7 LUFS, −0.5 dBFS true peak, full Kokoro ONNX af_heart, no music. No perceptual listening claimed. |
| pointer visible at every click | S2/S3/S5 | E21 PASS | Original times preserved. Original S3 98.383, 98.483, 98.593 s make ring/action legible with matching burned-in second-download cue. |
| title and captions clear of the product | S0–S6 | E21 PASS | Same framed viewport and caption style. S3 adjusted titles/captions remain outside product. |
| narration matches the recorded result | S0–S6 | E21 PASS (E21 timing correction) | Second Download cue now 96.967–100.169 s, actual click 98.383–98.593; comparison begins 100.419 s after real click. Identical source speech and no new proof. |
| page errors reviewed (each listed with a verdict) | S0–S6 | E21 PASS | Same original evidence, zero corrected capture page errors or failed takes, expected existing localhost outage only; earlier failed job history retained. |

## 7 — Publish block

| field | value |
|---|---|
| Upload target + account | GitHub Release asset — account unverified; LOCAL manual hold, no upload authorized for this lead |
| Title | Fee Witness — Two claims, one verified Stellar Testnet fee |
| Description | In this Full Orbit demo, Fee Witness verifies two claimed fee references against the project's original Stellar Testnet transaction. See two principal payments, one verified network fee, the actual fee payer, and a duplicate representation to review. The expense claims are synthetic; the application does not decide reimbursement entitlement or move money. Planned narration: Kokoro ONNX af_heart. AI assistance: OpenAI supported design, planning, implementation and verification. Music attribution: none (music off). |
| Tags | Stellar Testnet, Fee Witness, Full Orbit, payment reconciliation, fee bump, open pool |
| Disclosures | Expense claims are synthetic; original transaction is confirmed Testnet only; synthetic voice: Kokoro ONNX af_heart English (planned, verify actual); sped-up footage: none |
| Visibility | LOCAL/private artifact only; no public release or upload in this stage |
| URL | TBD |
| Verified logged-out | TBD |
| Resolves | submission-draft demo video URL |

## 8 — Status ledger

| date | event | by |
|---|---|---|
| 2026-12-21 | scripted | P1 demo-studio |
| 2026-12-21 | superseded-edit (S2 displayed units, S3 separate actual link check, S6 LOCAL track/ID label) | P1 demo-studio |
| 2026-12-21 | approved | independent E19 script/storyboard quality review, SHA-256 5b7190151870152f4b3e6b6a78e2ecff7ded02f903406c1c5bba457f942b3b4a |
| 2026-12-21 | pre-flight verified | E20 pinned browser/encoder, genuine non-recording link, local source and measured length |
| 2026-12-21 | narrated (kokoro-onnx full, af_heart) | E20 approved sentences, speed 1.0, stop-before-recording length gate passed |
| 2026-12-21 | recorded (7/7 scenes) | E20 corrected job, take 1 all seven |
| 2026-12-21 | assembled | E20 exact compose; 39 sentence captions |
| 2026-12-21 | finished (I=-14.7 LUFS) | E20 exact finish, no music |
| 2026-12-21 | rehearsed (silent preview) | E20 combined still, cut frame and decoded-media review; locked name, not a separate silent file |
| 2026-12-21 | QC passed [residuals: S3 second visible download follows its narration cue; independent perceptual listen/watch still due] | E20 author only, not Stage 7 approval |
| 2026-12-21 | superseded-edit (S3 cue 22 through 24 timing only, no new words or footage) | E21 bounded local correction after independent E20 quality CHANGES |
| 2026-12-21 | assembled | E21 changed S3 only, exact other six cached parts |
| 2026-12-21 | finished (I=-14.7 LUFS) | E21 exact kit finish, no music |
| 2026-12-21 | rehearsed (silent preview) | E21 combined visual and technical decoded-media review; this locked term does not mean a silent export |
| 2026-12-21 | QC passed [residuals: perceptual listen not available in author context, independent Stage 7 decision still pending] | E21 author QC only |
| 2026-12-21 | delegated-review passed | Fresh independent E21 frame/audio APPROVE on exact MP4 1315971aee7d6575369c728b9ebaac1d6952c3b4f6614471b74f93edc08fbb3e; canonical verdict text SHA-256 d45aebf6c41606c089052e3f5a06fbcb4b5eb0f08231fcc17e7a4076958dcbc7; relayed to E22. Perceptual listening not assessed. |
