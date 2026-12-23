# Fee Witness: See who actually paid a Stellar fee.

## Problem
When closing a grant, a bookkeeper can receive one receipt reference from the disbursing team and another from its fee sponsor. They look different, but reimbursing both can book the same network charge twice.

## Solution
Fee Witness shows grant bookkeepers when two submitted receipts claim the same Stellar fee and identifies the account that paid it.

## Must-have demo features
1. Generate an original, faucet-funded **testnet** classic fee-bump transaction: one sponsor pays the network fee for two small native-XLM payments made by a different sender. Retain the public inner and outer references and the confirmed ledger number, never disposable keys, in the evidence file.
2. Reconcile a two-row expense claim against the confirmed testnet record. Resolve both references to the same outer transaction; show who actually paid and the fee actually charged in integer stroops, separately from the payment principals and maximum bid. A reference is not itself a fee.
3. Export an evidence journal with two payment rows, one fee row, one duplicate-claim exception and verifiable links. A repeated import is idempotent. Unsupported operations, ledger lookup errors, failed transactions and network mismatches must be explicit unresolved states, not guessed matches.

## Target sponsor track(s)
Full Orbit's single open pool; Stellar payments and treasury operations. There is no separate track or bounty.

## Judging criteria (published)
Working product 30, innovation 25, market fit 25, code quality 20. Working product breaks ties. Source: [Full Orbit rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules), captured in the resource pack.

## Why it wins
The [Stellar Disbursement Platform](https://stellar.org/products-and-tools/disbursement-platform) tracks payouts and exports payment data. Our proposed market-fit edge is a different job after payout: a bookkeeper can compare two separately submitted expense claims, see which duplicate to exclude, and independently check the sponsor and the single charge without access to an operator's SDP database. Fee sponsorship itself is [established Stellar functionality](https://developers.stellar.org/docs/build/guides/transactions/fee-bump-transactions), not an invention.

## Demo money shot
- **0–4 s:** A grant expense sheet shows two fee claims, one with the sender's inner hash and one with the sponsor's outer hash. Both rows claim the same network charge.
- **4–8 s:** Click **Verify claims** to resolve the references against the app's own previously confirmed Stellar testnet transaction.
- **8–15 s:** Two payment principals remain. The fee total halves: one fee, its actual payer, and an exception naming the duplicate. Open the linked transaction to confirm the ledger evidence. Newly seeded transactions are created before this timed view; no simulated or borrowed public receipt stands in for our own.

## Out of scope (explicit)
No real grants, money movement on mainnet, expense reimbursement, tax advice, automated accounting entries, token prices, financial guarantees, arbitrary asset conversions, Soroban resource-fee analysis or control of the sponsor's production wallet. Owner-issued demo receipts and synthetic claims only. A missing or expired testnet receipt is never reclassified as verified. Production demand is a hypothesis, not established customer adoption.

## Feasibility notes for the architect (primitives, not design)
From the supplied core sponsor sheet: “JavaScript SDK 17.4.0 (Node 22.12 or later).” Testnet passphrase: `Test SDF Network ; September 2015`. Testnet Horizon: `https://horizon-testnet.stellar.org`. No contract deployment or contract ID is needed for a classic fee-bump; deliver genuine, self-generated testnet transaction hashes.
- [Stellar JS SDK](https://stellar.github.io/js-stellar-sdk/reference/core-transactions/): `static buildFeeBumpTransaction(feeSource: string | Keypair, baseFee: string, innerTx: Transaction, networkPassphrase: string): FeeBumpTransaction;` Check types against the pinned install. Read the outer fee source and inner operations through established SDK APIs, not custom cryptography.
- [Horizon transaction object](https://developers.stellar.org/docs/data/apis/horizon/api-reference/resources/transactions/object): use `fee_charged`, not `max_fee`, for cost, and record the outer transaction hash, ledger and envelope. [Stellar fee-bump guide](https://developers.stellar.org/docs/build/guides/transactions/fee-bump-transactions) documents inner-hash lookup for the outer transaction. The native XLM fee is transaction-wide; it must not be copied onto each payment as another expense.
- Day-one external dependency: free testnet faucet for disposable project accounts plus public Horizon read/submit access. Keep fee-payer and transfer-source accounts distinct, use only the testnet passphrase, and confirm readback after inclusion. If this fails, offline replay must be labeled; it cannot substitute for the event's original on-chain proof.

## Assumptions (autonomous runs only)
- assumed: tracks = open; payment accounting as a focus, not a prize category.
- assumed: team/build capacity = autonomous pipeline plus builder, actual execution adapted to the available local/inline workflow.
- assumed: skills = TypeScript and Stellar SDK.
- assumed: risk appetite = safe-feasible, because the event's heaviest and tie-breaking criterion is working product.
