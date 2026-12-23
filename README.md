<!-- readme-schema: R1-web-app v1 + event-overlay -->
# Fee Witness

Audit what your Stellar sponsor account really paid in network fees, and check fee claims against it.

## Demo

**Audit what your Stellar sponsor account really paid in network fees, and check fee claims against it.**

**Live page (in your browser, no keys, read only):** https://bitnormie01.github.io/fee-witness/

[![Watch the demo](docs/demo/thumbnail.png)](docs/demo/fee-witness-demo.mp4)

https://github.com/user-attachments/assets/3a35a2a1-1017-4300-ac15-42ee980eeaba

Demo video, 2 minutes 7 seconds, synthetic voice. The MP4 is also in [docs/demo/fee-witness-demo.mp4](docs/demo/fee-witness-demo.mp4).

## What it does

A reviewer enters a sponsor and date range, imports optional fee claims, matches either a canonical fee-bump hash or inner hash to one network charge and exports account-level totals and flags.

### The problem

When a transaction is sponsored with a [fee bump](https://developers.stellar.org/docs/build/guides/transactions/fee-bump-transactions), the sponsor pays the fee for someone else, and the transaction has two hashes: the inner one the sender signed and the wrapper the sponsor signed. Horizon answers to both. So the sender and the sponsor can each file a truthful receipt for the same charge, and a spreadsheet that removes duplicates by hash keeps both rows. A sponsor also has no single list of what it paid for whom: its account history mixes the fees it paid with transactions it merely took part in.

### Who it is for

Finance and operations people at grant programs, payout services and wallets that sponsor fees for others, and anyone reimbursing network fees from receipts that more than one party can submit.

### What it does

- **Sponsor audit.** Give a sponsor account and a date range. It reads every transaction, keeps the fees that account paid (failed transactions included), and totals them by source account and operation type.
- **Claim matching.** Add a CSV of claims (`claimant,hash` and optionally `stroops` or `xlm`), up to 1,000 rows. Each row is matched to a charge under either hash and flagged: duplicate, claimed amount differs, not paid by this sponsor, outside the dates, or not found. Fees nobody claimed are listed too.
- **Export** to CSV or JSON. The same question on the same chain data gives the same bytes.
- **Testnet and Mainnet**, read-only. It runs entirely in the browser; the claim file is never uploaded. It does not decide who is entitled to reimbursement.

### Evidence of need

**Nobody is known to have asked for this**, and no one has used it. What can be checked is the mechanism:

- Stellar documents [fee bumps](https://developers.stellar.org/docs/build/guides/transactions/fee-bump-transactions) for paying another account's fee, with both hashes resolving.
- Services offer sponsorship as a feature, for example [OpenZeppelin Relayer](https://docs.openzeppelin.com/relayer/1.5.x/guides/stellar-sponsored-transactions-guide) and [Dfns fee sponsors](https://www.dfns.co/article/fee-sponsor-on-stellar). Neither page describes reconciling what the sponsor paid.

At 100 stroops a fee is tiny, so the case is bookkeeping correctness for high-volume sponsors and Soroban resource fees, not large sums.

## Quickstart

```sh
npm ci
npm run demo
```

Open http://127.0.0.1:4173. See How to run for the full instructions.

## Built at Stellar Hacks: Full Orbit

Stellar Hacks: Full Orbit, with help from AI coding assistants.

## How it works

### How it works

```
sponsor + dates ─> Horizon account history ─┐
                                            ├─> decode each envelope XDR ─> one row per charge ─> match claims ─> report
claim hashes ────> Horizon /transactions ───┘
```

| File | Role |
|---|---|
| [`src/charge.ts`](src/charge.ts) | Recomputes both hashes from the signed envelope, checks the fee fields, describes operations |
| [`src/audit.ts`](src/audit.ts) | Period, matching, flags, totals, CSV and JSON |
| [`src/claims.ts`](src/claims.ts) | CSV input and spreadsheet-safe CSV output |
| [`src/horizon.ts`](src/horizon.ts) | The only network reads: two fixed origins, no redirects, timeouts, paging |
| [`src/web/app.ts`](src/web/app.ts) | The page |
| [`tools/fresh.ts`](tools/fresh.ts) | The only code that signs or submits; Testnet, throwaway keys |

A record whose envelope does not hash to what was asked for, or whose fee fields contradict the envelope, stops the whole audit. A network error does the same: there is no partial report.

### Check it on Testnet

The sample sponsor is [`GD2J2JPJGCOLVLPW3POS57ZEKNV3E4GA6SMKPPCCSQ3NZQP52ENJNCXC`](https://horizon-testnet.stellar.org/accounts/GD2J2JPJGCOLVLPW3POS57ZEKNV3E4GA6SMKPPCCSQ3NZQP52ENJNCXC/transactions?include_failed=true), created for this project with made-up claimants. Its records are saved in [`web/sample.json`](web/sample.json).

| Transaction | Hash |
|---|---|
| Sponsored payment, inner | [`6eb245c153a4aa00ea4ec5f34dd135063efe3caf3d53ce91f535d97b51db7e0b`](https://horizon-testnet.stellar.org/transactions/6eb245c153a4aa00ea4ec5f34dd135063efe3caf3d53ce91f535d97b51db7e0b) |
| The same charge, fee bump | [`3b5a4616bf4ad426eaf89efb128325833ea5c3294aa34e791603ead11ad151df`](https://horizon-testnet.stellar.org/transactions/3b5a4616bf4ad426eaf89efb128325833ea5c3294aa34e791603ead11ad151df) |
| Failed on chain, fee still charged | [`356743ed066b16f8b3af213e4069aba3c6bcbb96cb465471c6adad57a1ff0d0e`](https://horizon-testnet.stellar.org/transactions/356743ed066b16f8b3af213e4069aba3c6bcbb96cb465471c6adad57a1ff0d0e) |
| Not sponsored (sender paid) | [`d0c5decfba53674d59bfd82f6490e6baebff75ac558e88494bb038ca88890c75`](https://horizon-testnet.stellar.org/transactions/d0c5decfba53674d59bfd82f6490e6baebff75ac558e88494bb038ca88890c75) |

[Testnet is reset from time to time](https://developers.stellar.org/docs/networks), which erases these. The page then says so and shows the saved records, labelled as saved. To make a new history: `npm run sample:new`, then `npm run demo` after `npm run build -- proof/fresh.json` (or write straight to `web/sample.json`).

## Tech stack

Node.js ≥22.12; npm; TypeScript 5.8.3; Stellar SDK 17.4.0; esbuild lockfile pin.

## Run locally

See [How to run](#how-to-run).

## How to run

### How to run

Needs Node.js 22.12 or newer. No wallet, account, API key or environment variable.

```sh
npm ci
npm run demo
```

Open <http://127.0.0.1:4173> and press **Try the sample**. You should see 7 claims, 5 flagged, 5 fees paid (1100 stroops), one of them on a failed transaction, and one fee nobody claimed. **Open the sample without the network** shows the same from records saved in the repository.

| Command | What it does |
|---|---|
| `npm run demo` | Build and serve the page at 127.0.0.1:4173 (`PORT` changes the port) |
| `npm run build` | Static site in `dist/`, for any static host |
| `npm run audit -- --sponsor G... --from 2026-12-01 --to 2026-12-31 [--claims file.csv] [--network public] [--json] [--csv]` | The same audit in a terminal |
| `npm run proof:live` | Check that Testnet still matches the saved sample |
| `npm run sample:new [-- out.json]` | Build a new sponsor history on Testnet with throwaway keys |
| `npm test`, `npm run typecheck` | Offline tests, strict TypeScript check |

## Roadmap

### Limits

- Ledger, success and charged fee come from one Horizon server; they cannot be recomputed from the envelope.
- The sample's claimants are made up, and its history was created by this project.
- History is read newest first from today, at most 10,000 transactions back to the start date. A busier account, or an old range on an active one, is refused rather than partly audited. Public Horizon servers also rate-limit and keep limited history.
- Fees are in stroops; no price conversion. Soroban calls are labelled as contract invocations without decoding.
- A fee is not split between the operations of one transaction.
- No accounts, stored history or accounting-software integration.

## License

[MIT](LICENSE)
