# Fee Witness

**One Stellar network fee can be claimed twice, under two different hashes. Fee Witness shows that it was charged once, and who paid it.**

[![Watch the demo](docs/demo/thumbnail.png)](https://github.com/user-attachments/assets/c94dcd96-baa6-455c-911b-2cd7b917648a)

https://github.com/user-attachments/assets/c94dcd96-baa6-455c-911b-2cd7b917648a

Demo video, 96 seconds, narrated. The MP4 is also in [docs/demo/fee-witness-demo.mp4](docs/demo/fee-witness-demo.mp4).

## The problem

When a transaction is sponsored with a [fee bump](https://developers.stellar.org/docs/build/guides/transactions/fee-bump-transactions), it has two hashes: one for the inner transaction the sender signed, and one for the wrapper the sponsor signed. Horizon answers to both. The network charges one fee, to the sponsor.

So two people can each file a truthful receipt for the same charge: the team that sent the payment quotes the inner hash, the team that sponsored it quotes the fee-bump hash. A spreadsheet that removes duplicates by hash keeps both rows.

## Who it is for

Finance and operations people at grant programs, payout services and wallets that sponsor fees for others, and anyone who reimburses or books network fees from receipts that more than one party can submit.

## What it does

Give it up to 20 claims, each a name and a Testnet transaction hash. It:

- looks up every hash on Horizon and recomputes both hashes from the signed envelope,
- groups claims that point at the same charge,
- shows the fee the network charged, the account that paid it and the payments inside,
- compares that with what paying every claim would cost, and flags the duplicates for review,
- exports a JSON report that is byte-identical for the same claims and chain data.

It is read-only. It does not decide who is entitled to reimbursement.

## How to run

Needs Node.js 22.12 or newer. No wallet, account, API key or environment variable.

```sh
npm ci
npm run demo
```

Open <http://127.0.0.1:4173> and press **Verify claims**. You should see 2 claims, 1 network charge, 300 stroops charged, and 600 stroops if every claim were paid.

| Command | What it does |
|---|---|
| `npm run demo` | Web page at 127.0.0.1:4173 (`PORT` changes the port) |
| `npm run check -- <hash> <hash>` | Reconcile any Testnet hashes in the terminal (`--json` for the full report) |
| `npm run proof:live` | Check that Testnet still matches the recorded example |
| `npm run proof:fresh` | Create your own sponsored payment on Testnet and reconcile it |
| `npm test` | Tests, offline |
| `npm run typecheck` | Strict TypeScript check |

## Check it on Testnet

The recorded example is one fee-bump transaction in ledger 6372709 with two payments (1.25 and 2.5 XLM). Its facts are in [`proof/testnet.json`](proof/testnet.json).

| Reference | Hash |
|---|---|
| Inner | [`f9466083ee99a678683dbfad4ca356f7803ac7f557687a094daa6cec1cd35997`](https://horizon-testnet.stellar.org/transactions/f9466083ee99a678683dbfad4ca356f7803ac7f557687a094daa6cec1cd35997) |
| Fee bump | [`63657f1e689ae3ad213013b03c398adb3dad97a8c00646c66d8d6ede25bef5c5`](https://horizon-testnet.stellar.org/transactions/63657f1e689ae3ad213013b03c398adb3dad97a8c00646c66d8d6ede25bef5c5) |

Testnet is reset from time to time, and a reset erases these. To make your own:

```sh
npm run proof:fresh
npm run demo -- proof/fresh.json
```

`proof:fresh` generates three throwaway keys in memory, funds them with [Friendbot](https://developers.stellar.org/docs/learn/fundamentals/networks#friendbot), sends a new sponsored payment and prints both hashes. No key is written to disk.

## How it works

```
claims ──> Horizon GET /transactions/{hash} ──> decode envelope XDR ──> group by outer hash ──> report
```

| File | Role |
|---|---|
| [`src/reconcile.ts`](src/reconcile.ts) | Validates claims, checks each record, groups by charge |
| [`src/horizon.ts`](src/horizon.ts) | The only network read: fixed origin, no redirects, 10 s timeout |
| [`src/site.ts`](src/site.ts) | Loopback web server: Host and Origin checks, 8 KB body limit, strict CSP |
| [`tools/fresh.ts`](tools/fresh.ts) | The only code that signs or submits; Testnet, throwaway keys |

A record is rejected, and nothing is reported, if its envelope does not hash to what was asked for, its fee fields contradict the envelope, or two lookups of one transaction disagree. A missing or unreachable transaction leaves the whole set unresolved.

The tests in [`tests/`](tests) run against two real Horizon responses captured from the example, plus altered copies of them.

## What is mocked, limited or not done

- The claim names "Disburser" and "Sponsor" are made up. There is no real expense system behind them. The transaction is real Testnet data.
- Testnet only. Mainnet is not wired in.
- Ledger number, success and charged fee come from Horizon; they cannot be recomputed from the envelope. The tool trusts one Horizon server for them.
- It compares hashes you give it. It does not search an account's history for duplicates, keep past claims, or import from accounting software.
- Only `payment` operations are listed. Other operations are still counted in the fee.
- No user accounts, hosting or production hardening. The web page is meant for your own machine.

## Built at

Stellar Hacks: Full Orbit, with help from AI coding assistants.

## License

[MIT](LICENSE)
