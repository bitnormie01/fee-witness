<!-- demo-script-schema: v2 -->
# Fee Witness — current replay script (new draft, not actual historic recording)
## 0 — Production card
| field | value |
|---|---|
| Project | Fee Witness |
| Event | Stellar Hacks: Full Orbit |
| Target length | 0:45 |
| Resolution / fps | 1920×1080 @ 30 (target only) |
| Voice | none in this review |
| Music | off |
| Wallet on camera | no |
| Upload target | no new upload authorized |
| Layout | framed · 1920×1080 |
| Assembly | compose |
| Schema | v2 |
## 1 — Story & time budget
Prove: Try sample: show one fee-bump with both receipt hashes flagged duplicate, then totals and export. Money shot: scene S1.
| criterion | weight | seconds |
|---|---:|---:|
| Working product | 30 | 15 |
| Innovation | 25 | 11 |
| Market fit | 25 | 11 |
| Code quality | 20 | 8 |
## 2 — Pre-flight — set up before recording
| # | item | how to verify | ✓ |
|---:|---|---|---|
| 1 | App running | npm run demo at http://127.0.0.1:4173 | not recorded |
| 2 | Demo data | web/sample.json; read-only Testnet verifier PASS, matches saved sample with 7 claims, 5 flagged, 5 fees (1100 stroops), one failed and one unclaimed, as README. | read-only verifier PASS |
| 3 | Wallet state | not needed; do not create/sign | not applicable |
| 4 | Browser hygiene | fresh profile, no local secrets | pending |
| 5 | Desktop hygiene | separate consent required for capture | pending |
| 6 | Capture toolchain | current tollgate, re-probe recorder | pending |
| 7 | Assets | no new capture | pending |
## 3 — Shot list

| id | title | seconds | visual (route/action/window) | narration cue | driver | wallet verbs | gate assertion | retakes | take |
|---|---|---:|---|---|---|---|---|---:|---|
| S0 | Title card | 8 | showCard title | S0 Fee Witness helps… | recorder | — | Title card visible | 3 | pending |
| S1 | Money shot | 15 | Open the recorded sample without network, show duplicate row and one-charge totals. Use live sample only if available. | S1 Open the recorded… | recorder | — | Evidence/flags visible | 3 | pending |
| S2 | Why it differs | 10 | README and relevant output | S2 The audit sorts… | recorder | — | Product claim and caveats visible | 3 | pending |
| S3 | Run and proof | 8 | README run and evidence links | S3 Reproduce the sample… | recorder | — | Keyless commands and evidence links visible | 3 | pending |
| S4 | Outro | 4 | showCard outro | S4 Fee Witness is… | recorder | — | Repository title visible | 3 | pending |

## 4 — Narration script

**S0** · words: 18 · planned: 7.5s @ ~2.4 w/s · tone: plain · gloss: Stellar → STEL-er
1. Fee Witness helps reviewers reconcile fees paid by Stellar sponsors.
2. One network fee can have two receipt hashes.

**S1** · words: 31 · planned: 12.9s @ ~2.4 w/s · tone: plain · gloss: Stellar → STEL-er
1. Open the recorded sample and look for the duplicate claim.
2. The inner and outer hashes refer to the same fee.
3. The failed payment may still cost the sponsor a network charge.

**S2** · words: 26 · planned: 10.8s @ ~2.4 w/s · tone: plain · gloss: Stellar → STEL-er
1. The audit sorts actual charged fees by account and operation.
2. It never allocates the same fee twice.
3. This is a bookkeeping check, not a reimbursement decision.

**S3** · words: 16 · planned: 6.7s @ ~2.4 w/s · tone: plain · gloss: Stellar → STEL-er
1. Reproduce the sample using the public repository and read-only proof command.
2. No wallet keys are needed.

**S4** · words: 10 · planned: 4.2s @ ~2.4 w/s · tone: plain · gloss: Stellar → STEL-er
1. Fee Witness is open source.
2. Read the limitations before use.

## 5 — Assembly plan
S0 → S1 → S2 → S3 → S4; hard cuts. Captions: on, sentence-timed, high contrast. Music: off. Finish: finish.py −14 LUFS; export 1080p h264, exports/demo-final.mp4. Mechanics: references/demo-stack.md. No assembly, recording or new upload performed.
## 6 — QC record
Existing tracked video MP4 is separate from this draft: 126.800 s, 1280×720 H.264 and AAC; SHA-256 `1b7e24ab913f4e62f9f53b67a6d606429b98d35e636ced772293643a478d1804` by local ffprobe / hash. No original recording approval, caption alignment, narration, visual content or per-scene QC inferred. Full frame/audio human review pending for any new recording.

| check | scene(s) | pass/fail | note |
|---|---|---|---|
| money shot visible | planned replay | N/A | Not recorded; no historical approval inferred |
| text legible at 1080p | planned replay | N/A | Not recorded; no historical approval inferred |
| captions present + synced | planned replay | N/A | Not recorded; no historical approval inferred |
| no capture yellow border | planned replay | N/A | Not recorded; no historical approval inferred |
| no secret / no address that shouldn't be on screen | planned replay | N/A | Not recorded; no historical approval inferred |
| per-scene duration within budget | planned replay | N/A | Not recorded; no historical approval inferred |
| total duration within ±10% | planned replay | N/A | Not recorded; no historical approval inferred |
| audio present, loudness sane | planned replay | N/A | Not recorded; no historical approval inferred |
| pointer visible at every click | planned replay | N/A | Not recorded; no historical approval inferred |
| title and captions clear of the product | planned replay | N/A | Not recorded; no historical approval inferred |
| narration matches the recorded result | planned replay | N/A | Not recorded; no historical approval inferred |
| page errors reviewed (each listed with a verdict) | planned replay | N/A | Not recorded; no historical approval inferred |

## 7 — Publish block
| field | value |
|---|---|
| Upload target + account | none approved |
| Title | Fee Witness — replay |
| Description | Read-only sample replay; music attribution: none |
| Tags | Stellar, Testnet, hackathon |
| Disclosures | synthetic sample data; no new voice rendered; sped-up footage none planned |
| Visibility | unlisted, if authorized in future |
| URL | TBD — new upload not authorized |
| Verified logged-out | TBD |
| Resolves | submission-draft demo video URL |

Existing tracked video: https://github.com/bitnormie01/fee-witness/blob/main/docs/demo/fee-witness-demo.mp4 . This is not the planned replay. No new upload or watch approval.

## 8 — Status ledger
| date | event | by |
|---|---|---|
| 2026-12-23 | scripted | documentation review (unapproved future replay; separate existing MP4 metadata observed) |
