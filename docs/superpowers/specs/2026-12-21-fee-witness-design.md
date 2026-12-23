# Fee Witness — design specification

**Project:** Fee Witness shows grant bookkeepers when two submitted receipts claim the same Stellar fee and identifies the account that paid it.  
**Platform:** Stellar testnet, Classic payments and fee bumps only.  
**Runtime:** strict TypeScript/ES modules; Node ≥22.12; @stellar/stellar-sdk pinned to 17.4.0. Verify install, exported types, and public testnet payload shape before product acceptance.  
**Constraints:** Full Orbit open pool, payments; captured deadline 2026-12-29 20:00 UTC, official countdown controls; $0; local-only and no publication while account/access checks are parked. Team = solo builder with AI assistance.  
**Design approved:** independent Stage 2 approval, reviewed main 55967e2119debd7dfd2d598bf66fc304524fc413; verdict SHA-256 07f5267af237cc30836b86de5e5f89916f08eb037cff24e608c7480d39e17a46. Written-spec review is separate.

## Executive summary

A sender's and a fee sponsor's receipts may use different identifiers for the very same fee-bump transaction. When two synthetic expense rows assert the full charge, the app shows the one fee charged by the network, who paid it, and a single human-review exception. Both underlying principal payments remain visible. It neither decides if a claim is payable nor alleges fraud, attempts to reallocate payments, or writes to an accounting system.

A bookkeeper or judge can run the app on a local machine, start with the prepared project-owned testnet example, select **Verify claims**, inspect the actual Testnet record, and download the deterministic journal. Input expense rows are synthetic, even when the verified testnet evidence is original. No successful testnet proof, browser take, publication or submission is claimed at the design stage.

## Design decisions

| Question | Answer | Source |
|---|---|---|
| Who can act on an exception? | A bookkeeper decides what to do. The tool reports one charged fee and a duplicate representation, not contractual rights, reimbursement instructions or fraud. | Brief problem and exclusions; Stage 2 approval. |
| Which receipts and claims are eligible? | A batch of two unique claim IDs, exactly one inner and one outer receipt reference of the one project-owned classic testnet fee bump. Each claimed fee must equal the full confirmed charge. The two claims can be supplied in either order. | Brief features 1–3 and independent approval. |
| What establishes the fee payer? | SDK decoding of the included outer wrapper for each lookup, with both agreeing on the canonical hash, network, ledger, charge, bid, payer and included payments; not the sender, expected wallet or a field label alone. | Brief feasibility, [Stellar fee bumps](https://developers.stellar.org/docs/build/guides/transactions/fee-bump-transactions). |
| How is repeat import handled? | A stateless calculation; same input facts and same confirmed record produce identical bytes for result download even when input order changes. Explicit export only. | Brief feature 3; approved local-only design. |
| How do we prove originality? | A separate guarded command records the project's own testnet inclusion and both aliases after authorized setup. The UI cannot generate transactions or present canned test fixture results as verified. | Brief feature 1; contract fields 5, 12–14; Full Orbit event proof requirement. |
| How many subsystems? | One coherent project, with separate proof generation, pure verification/journal, and loopback web boundaries; each is independently testable and will receive a separable implementation plan, without splitting into independent products. | Kit Stage 2 decomposition; approved design. |

## Architecture and component boundaries

- **Gated, standalone testnet seeder:** accepts only disposable test-only role inputs from the ignored local secret store, creates the original fee bump after gated setup, then writes local public-only evidence. No app route, server dependency, or page button can call it.
- **Transport and receipt interpreter:** makes two bounded read-only requests to the fixed Testnet Horizon origin and validates each response at the boundary. Decodes confirmed envelopes through the official SDK. The interpreter does not send requests or read private files; mocked records can exercise it in offline tests.
- **Pure reconciliation and serialization:** consumes validated claim rows and two independently interpreted receipt records; returns either unresolved evidence or a deterministic journal. Amount arithmetic uses integer stroops, never floating-point XLM.
- **Loopback browser app:** Node HTTP service bound to 127.0.0.1 serves the static page and local verification endpoint. The page renders the prepared case, verifies on demand, shows either the result or a clear unresolved reason, and offers a JSON download only for verified results. No database, analytics, deployment, private API keys or external services beyond testnet. Browser never stores or reads seed secrets.

## Data flow and evidence contracts

### 1. Setup and public proof

Only the later gated setup/seed may create, fund or sign on behalf of the disposable Testnet roles. Use three distinct classic Stellar accounts: sender, sponsor and recipient. Read eligibility and current testnet availability first; no mainnet option. The sender signs exactly two plain, positive, native XLM payments with distinct amounts to the expected recipient. The sponsor signs an outer classic fee bump using the official SDK. Both transfers use the effective sender, not the fee payer. Submit only through the enumerated testnet gate and wait for the result to be successful in a closed ledger before recording evidence.

The evidence file contains fixed network label `stellar-testnet`, included outer and inner transaction identifiers, positive ledger number, expected sender, sponsor and recipient public addresses, two expected native-XLM amounts keyed by zero-based operation index, actual fee charged in stroops, and maximum fee in stroops. No key material, exportable signed XDR, external receipts, or grant records belong in this file. The application never trusts it as confirmation by itself. If testnet has reset or history is no longer available, the prior receipt is unresolved and a new project-controlled testnet seed may be made only through the gate. Offline test fixtures are explicitly separate and do not satisfy the event proof.

The demo case contains two synthetic claim rows drawn from the public example: each has a distinct opaque claim ID, one receipt hash and the full confirmed fee as an exact decimal integer string. This is data for the demo, not a statement of a debt.

### 2. Input and network validation

- Accept exactly two rows within a bounded local request body, require the intended local origin for the browser, and reject invalid JSON, extra or absent fields, duplicate claim IDs, malformed hashes or malformed amounts. Normalize hex to lowercase and compare the unordered pair to the expected distinct project-owned inner and outer hashes. Two copies of either fail. Do not accept user-supplied URLs, unrelated transactions, or on-chain identifiers copied from another team.
- Fetch both references independently in parallel using bounded timeouts, no unbounded retries, and redirects disabled. Only the two known receipt hashes travel to the fixed `https://horizon-testnet.stellar.org` origin. Local claim IDs and amounts are never sent to it. Do not treat a cached local fixture, a single successful response or an unconfirmed submission acknowledgment as sufficient.
- Validate each record's type, successful inclusion, positive ledger, published hash, fee fields and envelope. Decode with the pinned SDK under `Networks.TESTNET`, require a fee-bump wrapper and two plain native payments, and compute both canonical alias values using SDK APIs. An unexpected successful wrapper for the same inner transaction is still rejected. Record the charge from Horizon's `fee_charged`; treat `max_fee` as the bid ceiling only. The decoded outer fee source is the payer; cross-check a separate payer field when Horizon supplies it. Both independently interpreted values and the local proof must agree on alias pair, canonical outer hash, ledger number, payer, actual charge, bid and operation facts. If a reference returns a different inclusion, mark unresolved.
- Resolve each operation's effective source from explicit operation source when present; otherwise use the inner transaction source. Verify it equals the expected sender for **each** operation, and each destination is the expected recipient. Require two distinct expected positive amounts in the corresponding operation positions, native XLM only, and confirm payer differs from sender. Reject unexpected or unsupported sources, payments, destination type, assets, counts or destinations rather than inferring a match.
- Amounts in the journal are strings in stroops. Parse a Horizon fee supplied as a JSON number only when it is a nonnegative safe integer; exact canonical decimal strings may be parsed as integers in range. Require positive actual charge, fee charged ≤ maximum bid, and both claim strings to equal the actual charge. Native XLM principal amounts must parse exactly to the supported ledger integer range at seven decimal places or fewer. Sum and compare in integers; no truncation or approximation.

References: [Stellar JS transaction APIs](https://stellar.github.io/js-stellar-sdk/reference/core-transactions/), [fee-bump examples and hash lookup behavior](https://developers.stellar.org/docs/build/guides/transactions/fee-bump-transactions), [Horizon transaction object](https://developers.stellar.org/docs/data/apis/horizon/api-reference/resources/transactions/object).

### 3. Deterministic journal and money shot

The successful JSON export, in a fixed field and array order, records:

| Section | Contents |
|---|---|
| Evidence | Testnet network label, both receipt references, included ledger number, and known canonical outer-hash link to the fixed Horizon origin. |
| Principals | Exactly two rows sorted by zero-based operation index; identity is canonical outer hash plus index. Each row includes source, destination and exact native-XLM principal in stroops. |
| Fee | Exactly one row keyed by canonical outer hash, with the sponsor's public address, actual charge and separate bid in stroops. Neither principal includes the fee. |
| Exception | Exactly one **Duplicate fee representation — review** exception; two opaque, synthetic claim IDs sorted by ID, and the single referenced network fee. No approved claimant field. |

No generated timestamp, random identifier, hidden mutable counter or data from outside the test case goes into the export. A repeat or reordering of the same claims does not append rows; comparing exact download bytes through the real UI is an acceptance check. Neither the UI nor the export calls payment, bookkeeping or notification APIs. Render receipts, errors and amount strings as text, not HTML interpreted from data. The local result stays in memory until explicitly downloaded and is not logged as personal data.

The prepared before view shows two distinct receipt hashes, each asserting the full charge. One click performs the two live lookups. The verified view shows two principal payments, one actual fee, the sponsor and the single review exception. The sum of the two submitted full-fee representations is twice the verified single network charge for this prepared example. The judge can inspect the public testnet transaction via the outer-hash link. Seed and confirm before filming; do not pretend a signed transaction completed during the presentation. The click-to-result shot is designed to fit about 15 seconds under a working network, not guaranteed performance.

## Error handling

Reject malformed/unexpected rows, wrong alias multiset, missing/late/downstream records, failed or unconfirmed ledger status, network mismatches, inconsistent inner/outer canonical identity, receipt disagreement on amount/role/ledger, unsupported operations or malformed numeric values, nonmatching principal amounts/destinations/sources, nonmatching fee claims, and expired proof. Return an actionable unresolved status and make verified journal export unavailable. Clear any prior successful result when a new verification begins so the browser cannot download stale verified output after a failure. Provide an explicit retry for transient public lookup errors, never silent placeholder verification, nor a generic substitute receipt. Limit raw diagnostics; never display a secret, signed payload or claim of fraud.

## Tests and acceptance

| Requirement | Offline or read-only acceptance evidence |
|---|---|
| Confirm one project-owned testnet fee bump | Independently query both aliases of the newly gated original transaction. Confirm the same successful canonical outer receipt, exact ledger, charge and effective sponsor, plus two native payments with expected effective source, destination and exact amounts. This test is live/read-only after seeding, not mocked. |
| Distinguish ledger facts from claims | Use an offline stub to test valid same-ledger/same-fee responses, mismatched fee/payer/ledger, invalid or non-bump/malformed receipt, incorrect effective source including overrides, unexpected destination/asset, negative/non-exact/too-large amount, and a repeated alias. Unsupported or divergent evidence fails closed. |
| Handle user input and failures | Test reordered rows, duplicate claim ID, partial or excessive charge, invalid hash, bad request, non-success, missing receipt, timeouts and out-of-date proof. Make sure a last-good verified export cannot be reused after a failing run. |
| Preserve accounting granularity and idempotency | Two separate operation indices even with one recipient, one fee, one exception, deterministic IDs and ordering; repeat and reorder batch and compare JSON bytes, including two actual UI downloads. Verify max bid cannot become charge, nor fee become principal. |
| Reproducible project and disclosure | From clean local checkout run documented install and one demo command, watch the actual Verify claims flow and follow the live included receipt. Distinguish original network evidence, synthetic claims and offline mocks in visible text. State what is incomplete. |
| Keep funds, credentials and publication separate | Offline pointer-only public evidence contains none of the keys; the app holds no signing capability. Testnet setup/seed marked gated downstream; no production network option or release/submission claim. |

## Deployment and limits

Run locally; no cloud deployment, paid services, smart contract, production accounts, signatures from the browser or mainnet. Faucet/seed, identity, repo, video and submission steps proceed only in later appropriately gated sessions under the locked contract. Recording the read-only demo does not need an on-camera wallet; recorder/QC still requires its kit gates. The capture date and bounded forecast do not prove the current portal deadline. Sharing or submitting is blocked while identity, eligibility, entry allowance, source rights and repository visibility remain unverified. If the project misses an authorized testnet proof or a working demo, report that exact condition rather than substituting another project's evidence.
