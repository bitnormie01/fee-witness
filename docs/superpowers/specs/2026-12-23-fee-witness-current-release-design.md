# Fee Witness — current-release design record (RETROSPECTIVE)

**DO NOT DISPATCH**: these are retrospective, unapproved verification artifacts, not a new approved build/Idea Forge/Architect baton. Current Step 1 remains blocked pending proper stage review. Historical archive plans and manifest are not dispatch inputs.

Base: `58f79fc8cc87d1bf8814e1d7b98dc42e2db99d65`. Prepared 2026-12-23 from public release tree, not historical design approval. Existing code is not changed.
## Problem and goal
A reviewer enters a sponsor and date range, imports optional fee claims, matches either a canonical fee-bump hash or inner hash to one network charge and exports account-level totals and flags.
## Scope and architecture
src/horizon.ts: bounded paging and fixed Testnet/public read-only APIs; src/charge.ts decodes and validates signed envelope plus fee fields; src/claims.ts CSV parsing and spreadsheet-safe cells; src/audit.ts deterministic one-charge matching, dates, flags and totals; src/recorded.ts offline saved source; src/web/app.ts static UI; tools/audit.ts CLI.
Single static browser app + CLI where present, public Horizon dependency. No proprietary account backend.
## Data flow and error boundaries
web/sample.json; read-only Testnet verifier PASS, matches saved sample with 7 claims, 5 flagged, 5 fees (1100 stroops), one failed and one unclaimed, as README.
Mainnet option in current release is read-only, never sign/submit. Trusts one Horizon source for ledger, status, charged fee. No reimbursement decision, currency conversion or fee allocation across operations, no production wallet. History bounded at 10,000 transactions; fail closed, no partial report. Fresh Testnet fixture command signs/moves faucet funds only under separate consent; not invoked.
## Design decisions
Choose this documented existing architecture instead of inventing a contract; actual code and README are the evidence. Earlier prototype and present release differ, so old plan tasks must not be replayed. Current public source and read-only verification only. Keep operational writes, wallets, faucet and submission gates outside this repair.
## Acceptance
Install lockfile, compile/build, run offline unit tests, and perform existing read-only verification. Browser status separately reported; no inferred CI, deployment or original TDD approval. An independent review of current documentation is required before dispatching any new build task. No historical review assertion added.
