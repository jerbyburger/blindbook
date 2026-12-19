# BlindBook 盲簿

**The order book no one can see: a quantum-safe dark pool on BNB Chain.** Traders submit sealed orders whose side, size and limit
price are encrypted with [Zama FHEVM](https://docs.zama.ai). The contract matches them in batches at
an oracle midpoint without ever decrypting them, and each trader can decrypt only their own fill.

Built for the BNB Chain Privacy Hackathon (Zama track). Live on BSC testnet, deployed on BSC mainnet. Not audited.

Live site: https://blindbook-bnb.netlify.app (the on-chain contracts keep their original `DarkPool` names).

## Why "quantum-safe"

- **Front-running:** on a public DEX every order is visible in the mempool. Here only ciphertext is.
- **Harvest now, decrypt later:** chain data is stored forever. Data encrypted to elliptic-curve keys
  could be opened by a future quantum computer. Zama's TFHE is lattice-based (the same family as
  NIST's post-quantum standards), so sealed orders stay sealed.
- **Withdrawals:** wallets still sign with ECDSA, which quantum computers would break. Traders can opt
  into **PQ mode**: every withdrawal then also needs a one-time **Lamport** (hash-based) signature, and
  the key rotates on each use.

Honest limits: the fact that an address ordered in an epoch, deposit and withdraw events, and the
reference price are public. PQ mode protects withdrawals only, not order placement.

## How a batch works

1. **Open:** each trader places one encrypted order `(isBuy, size, limit)` per epoch.
2. **`close()`:** after the epoch ends, anyone snapshots the oracle midpoint.
3. **`settleStep()` pass 1:** for each order, check the limit against the mid and the trader's
   encrypted balance; sum eligible buys and sells. `matched = min(buys, sells)`.
4. **Pass 2:** fill first-come-first-served up to `matched`, move encrypted balances. Both branches
   (buy and sell) are computed for every order, so the side never leaks.

Settlement is chunked so each transaction stays under Zama's per-transaction FHE limits
(20M HCU, 5M depth). Measured: a 4-order chunk uses ~7.3M HCU and ~2.3M depth.

## Layout

| Path | What |
|---|---|
| `contracts/contracts/DarkPool.sol` | Batch auction, encrypted balances, PQ withdraw mode |
| `contracts/contracts/ConfidentialToken.sol` | Minimal encrypted-balance token (ERC-7984 shape) with a testnet faucet |
| `contracts/contracts/oracle/MockPriceOracle.sol` | Owner-set midpoint (swap for Chainlink later) |
| `contracts/contracts/pq/LamportLib.sol` | Lamport one-time signature verifier (SHA-256) |
| `contracts/test/DarkPool.ts` | 10 tests on Zama's local FHE mock |
| `web/` | Next.js app: landing page + `/trade` (encrypts in the browser with `@fhevm/sdk`) |

Units: cBNB has 3 decimals (1 unit = 0.001 BNB), cUSDT has 6. Price is cUSDT units per cBNB unit,
so $700/BNB = `700000`.

## Run it

```bash
cd contracts
npm install
npm test                      # 10 passing, uses Zama's local cleartext FHE stack

cd ../web
npm install
npm run dev                   # http://localhost:3000
```

## Live deployment (BSC mainnet, chain 56)

| Contract | Address |
|---|---|
| DarkPool | [`0xE2933f205580692BB945B275629470CCB7efd6C8`](https://bscscan.com/address/0xE2933f205580692BB945B275629470CCB7efd6C8) |
| cBNB (demo token, 3 decimals) | [`0xF74779966cCEDbd703E9EBF87Ec91D475097E5B7`](https://bscscan.com/address/0xF74779966cCEDbd703E9EBF87Ec91D475097E5B7) |
| cUSDT (demo token, 6 decimals) | [`0x5990d35E71067DcAC76ED42447275c8f719ce82F`](https://bscscan.com/address/0x5990d35E71067DcAC76ED42447275c8f719ce82F) |
| MockPriceOracle ($700/BNB) | [`0x9eDB0711f0412E98338639711c7B254a64152778`](https://bscscan.com/address/0x9eDB0711f0412E98338639711c7B254a64152778) |

The same four addresses are also live on **BSC testnet (chain 97)**: see [testnet.bscscan.com](https://testnet.bscscan.com/address/0xE2933f205580692BB945B275629470CCB7efd6C8). Switch the site between them with `NEXT_PUBLIC_NETWORK` (`bscTestnet` or `bsc`; mainnet also needs `ZAMA_API_KEY`).

Deployer and oracle owner: `0xe682d0ab1f2829b7CdCe399D487d710C3B466602`. Epochs last 120 seconds.

## Deploy to BSC mainnet

The web app targets BSC mainnet by default (`NEXT_PUBLIC_NETWORK=bsc`; set `bscTestnet` for testnet).
The pool still trades the free faucet tokens cBNB and cUSDT: they have no value, and the price comes from a
demo oracle the deployer controls. Nothing here is audited.

You need:

1. A **fresh deployer wallet** holding a little real BNB for gas. Use a new wallet, not your main one.
2. A **Zama API key** for the mainnet relayer (`relayer.mainnet.zama.org` rejects requests without one).

Hardhat keeps the key in its encrypted keystore, not in a file:

```bash
cd contracts
npx hardhat keystore set DEPLOYER_PRIVATE_KEY
npx hardhat keystore set BSC_RPC_URL              # e.g. https://bsc-dataseed.bnbchain.org
npm run deploy:bsc
```

Then put the four printed addresses and `ZAMA_API_KEY` in `web/.env.local` (see `web/.env.example`) and in
the Netlify site's environment variables. The browser never sees the API key: the SDK calls
`/api/relayer/*` on our own site, which adds the key on the server and forwards only relayer endpoints.

For testnet instead: `BSC_TESTNET_RPC_URL`, `npm run deploy:bscTestnet`, `NEXT_PUBLIC_NETWORK=bscTestnet`
(no API key needed).

## Netlify

`netlify.toml` builds `web/` from GitHub. Link the repo in Netlify, set the `NEXT_PUBLIC_*` variables and `ZAMA_API_KEY`,
and push.

## Roadmap

- PQ mode in the web app (browser-side Lamport keys)
- Chainlink BNB/USD feed instead of the mock oracle
- Keeper bot that closes and settles epochs automatically
- Front-running demo bot for the video

## Site visuals (Higgsfield)

- `web/public/media/plate.webp`: hero still, Higgsfield Cinema Studio Image 2.5 (16:9, 2k), a smoked-glass lattice with cobalt-lit edges holding sealed orders, in a dark navy hall.
- `web/public/media/story.h264`: Seedance 2.5 fly-in (8 s, 1080p, plate as start frame), scrubbed by scroll in the hero. Re-encode a new clip with:
  `ffmpeg -i in.mp4 -an -vf "scale=1600:-2:flags=lanczos,minterpolate=fps=48:mi_mode=mci:mc_mode=aobmc:vsbmc=1,format=yuv420p" -c:v libx264 -profile:v high -preset slow -crf 24 -bf 0 -g 12 -x264-params aud=1 -bsf:v h264_mp4toannexb -f h264 story.h264`
- The scrubber (`web/src/components/fx/frame-scrubber.ts`) decodes the stream with WebCodecs; browsers without it keep the still plate. Set `STORY_FRAMES` in `web/src/app/page.tsx` to `undefined` to turn the clip off.
- Palette lives at the top of `web/src/app/globals.css` (`--paper` is the dark background, `--ink` the text, `--cobalt` the accent).

## Languages

The site opens in Simplified Chinese; the 中文 / EN switch in the top-right corner changes to English and is remembered. Both languages are rendered on the server and CSS shows the chosen one (`html[data-lang]`), so there is no flash on load. Copy lives next to the markup as `<L zh="…" en="…" />`, `useT()('中文', 'English')` in client components, and `<Words zh="分块|标题" en="Headline" />` (Chinese chunks split with `|`).
