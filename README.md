# Encryptic 密易

**The order book no one can see, on BNB Chain.** Traders place sealed orders: side, size and limit price
are encrypted in the browser with **ML-KEM-768** (NIST FIPS 203, post-quantum) and nobody can read them
while the round is open. When the round closes, every order is opened and matched together at one
**Chainlink** price, so there is nothing to front-run.

Built for the BNB Chain Privacy Hackathon. Live on BSC mainnet with free demo tokens. Not audited.

Live site: https://encrypticqtm.xyz

## The problem

On a public chain every order sits in the mempool before it executes. Bots read it, trade ahead of it
and sell back at a worse price (front-running, MEV). And chain data is stored forever: anything
encrypted to elliptic-curve keys today could be opened by a future quantum computer
("harvest now, decrypt later").

## How a round works

1. **Seal.** The browser draws a random salt and seals `(isBuy, size, limit, salt)` to the pool's
   published ML-KEM-768 key (ML-KEM wraps a one-time AES-256-GCM key). It sends the sealed bytes plus a
   commitment `keccak256(trader, isBuy, size, limit, salt)`. On-chain there is only ciphertext.
2. **Close.** After 120 seconds anyone can close the round. The contract snapshots the Chainlink BNB/USD
   price (rejected if older than an hour).
3. **Reveal.** The settlement service opens each sealed order with the ML-KEM secret key and reveals it.
   The contract checks every reveal against its commitment, so the service cannot change an order.
   Traders keep their salt and can reveal their own order too.
4. **Settle.** All revealed orders are matched at the one snapshot price: limits are checked, the
   smaller side fills completely and the bigger side fills first come first served.

Orders never lock funds, so balances can always be withdrawn. An order that is never revealed is
skipped once the 5-minute reveal window ends.

**What stays private:** side, size and limit price of every order until its round closes.
**What is public:** that an address placed an order in a round, deposits and withdrawals, the
settlement price, and the fills after settlement. The settlement service can read orders after the
round closes, but it cannot alter them (commitments) or trade ahead of them (the round is already closed).

## Live deployment (BSC mainnet, chain 56)

| Contract | Address |
|---|---|
| Encryptic (order book) | [`0x5E991019404466B3ec840a6cF7dB4516FFCACb9e`](https://bscscan.com/address/0x5E991019404466B3ec840a6cF7dB4516FFCACb9e) |
| Encryptic BNB, eBNB (demo token, free faucet) | [`0xeDF5f423F4EC9fA1AC2DD503da9E29B8aE3459e3`](https://bscscan.com/address/0xeDF5f423F4EC9fA1AC2DD503da9E29B8aE3459e3) |
| Encryptic USD, eUSD (demo token, free faucet) | [`0x762Fad4A2Bc2AeE8b6C4d0F4f02FD347EB221Cf8`](https://bscscan.com/address/0x762Fad4A2Bc2AeE8b6C4d0F4f02FD347EB221Cf8) |
| Chainlink BNB/USD price feed | [`0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE`](https://bscscan.com/address/0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE) |

The demo tokens have no value: claim them from the faucet buttons on the trade page. Rounds last
120 seconds; a Netlify scheduled function runs the settlement service every minute.

## Layout

| Path | What |
|---|---|
| `contracts/contracts/Encryptic.sol` | Sealed-batch order book: commitments, sealed orders, reveal, settle at the Chainlink price |
| `contracts/contracts/DemoToken.sol` | Free demo ERC-20 with an hourly faucet |
| `contracts/test/Encryptic.ts` | 10 tests: matching, partial fills, bad reveals, reveal window, cancel, stale price, solvency, faucet |
| `web/src/lib/seal.ts` | ML-KEM-768 + AES-256-GCM sealing (browser) and opening (server) |
| `web/src/lib/keeper.ts` | Settlement service: close, open and reveal, settle; every step is idempotent |
| `web/netlify/functions/keeper-cron.mts` | Runs the settlement service every minute |
| `web/scripts/keeper-keys.mjs` | Creates the settlement wallet and ML-KEM key pair without printing secrets |
| `web/src/app/trade/` | Trade page: faucet, deposit, place a sealed order, watch the round settle |

An earlier prototype with Zama FHE (`DarkPool.sol`, its tests and its deployment) is kept in the repo for reference.

## Run it

```bash
cd contracts
npm install
npm test                      # 20 passing (10 Encryptic, 10 for the earlier FHE prototype)

cd ../web
npm install
npm run dev                   # http://localhost:3000
```

## Deploy your own

```bash
cd web && node scripts/keeper-keys.mjs bsc      # settlement wallet + ML-KEM key; secrets go to web/.env.local
cd ../contracts
npx hardhat keystore set DEPLOYER_PRIVATE_KEY   # a fresh wallet with a little BNB for gas
npx hardhat keystore set BSC_RPC_URL            # e.g. https://bsc-dataseed.bnbchain.org
npm run deploy:bsc
```

Put the printed addresses in `web/src/lib/config.ts`, and set `KEEPER_PRIVATE_KEY` and `SEAL_SEED`
(from `web/.env.local`, marked secret) and `NEXT_PUBLIC_NETWORK=bsc` in the Netlify site's environment variables.

## Languages

The site opens in Simplified Chinese; the 中文 / EN switch in the top-right corner changes to English and is remembered. Both languages are rendered on the server and CSS shows the chosen one (`html[data-lang]`), so there is no flash on load. Copy lives next to the markup as `<L zh="…" en="…" />` and `useT()('中文', 'English')` in client components.
