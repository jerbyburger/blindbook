import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';
import type { Hex } from 'viem';

import { LamportKey } from './helpers/lamport.js';

// Units: cBNB has 3 decimals (1 unit = 0.001 BNB), cUSDT has 6.
// Price = cUSDT units per 1 cBNB unit. BNB at $700 -> 0.001 BNB = $0.70 = 700_000.
const PRICE = 700_000n;
const EPOCH = 300n;
const FAUCET = 1_000_000_000n; // each token's faucet amount (raw units)

void describe('DarkPool', async function () {
  const connection = await network.create();
  const { fhevm, viem, provider } = connection;
  const [deployer, alice, bob, carol] = await viem.getWalletClients();

  async function advance(seconds: bigint) {
    await provider.request({ method: 'evm_increaseTime', params: [Number(seconds)] });
    await provider.request({ method: 'evm_mine', params: [] });
  }

  async function setup() {
    const base = await viem.deployContract('ConfidentialToken', ['Confidential BNB', 'cBNB', 3, FAUCET]);
    const quote = await viem.deployContract('ConfidentialToken', ['Confidential USDT', 'cUSDT', 6, FAUCET]);
    const oracle = await viem.deployContract('MockPriceOracle', [PRICE]);
    const pool = await viem.deployContract('DarkPool', [base.address, quote.address, oracle.address, EPOCH]);
    return { base, quote, oracle, pool };
  }

  type Setup = Awaited<ReturnType<typeof setup>>;
  type Wallet = typeof alice;

  async function as(s: Setup, who: Wallet) {
    const opts = { client: { wallet: who } };
    return {
      base: await viem.getContractAt('ConfidentialToken', s.base.address, opts),
      quote: await viem.getContractAt('ConfidentialToken', s.quote.address, opts),
      pool: await viem.getContractAt('DarkPool', s.pool.address, opts),
    };
  }

  async function fundAndDeposit(s: Setup, who: Wallet, baseAmt: bigint, quoteAmt: bigint) {
    const c = await as(s, who);
    for (const [tok, isBase, amt] of [
      [c.base, true, baseAmt],
      [c.quote, false, quoteAmt],
    ] as const) {
      if (amt === 0n) continue;
      await tok.write.faucet();
      await tok.write.setOperator([s.pool.address, true]);
      const enc = await fhevm.helpers.encryptUint64({
        value: amt,
        contractAddress: s.pool.address,
        userAddress: who.account.address,
      });
      await c.pool.write.deposit([isBase, enc.externalEuint64, enc.inputProof]);
    }
  }

  async function place(s: Setup, who: Wallet, isBuy: boolean, size: bigint, limit: bigint) {
    // Three values under one input proof, as the browser SDK does.
    const res = await fhevm.client.encryptValues({
      values: [
        { type: 'ebool', value: isBuy },
        { type: 'euint64', value: size },
        { type: 'euint64', value: limit },
      ],
      contractAddress: s.pool.address,
      userAddress: who.account.address,
    } as never);
    const handles = [...res.encryptedValues] as Hex[];
    const inputProof = res.inputProof as Hex;
    const c = await as(s, who);
    await c.pool.write.placeOrder([handles[0], handles[1], handles[2], inputProof]);
  }

  async function settle(s: Setup) {
    const id = await s.pool.read.currentEpoch();
    await advance(EPOCH + 1n);
    await s.pool.write.close();
    for (let i = 0; i < 10; i++) {
      const [, , phase] = await s.pool.read.epochs([id]);
      if (phase === 3) return id;
      await s.pool.write.settleStep([id, 2]); // small chunks to exercise the cursor
    }
    throw new Error('did not settle');
  }

  async function balances(s: Setup, who: Wallet) {
    const [b, q] = await s.pool.read.confidentialBalances([who.account.address]);
    const dec = async (h: Hex) =>
      BigInt(h) === 0n
        ? 0n // never written: the contract treats it as zero
        : fhevm.helpers.decryptUint64({ euint64: h, contractAddress: s.pool.address, userAddress: who.account.address });
    return { base: await dec(b), quote: await dec(q) };
  }

  async function fillOf(s: Setup, who: Wallet, epochId: bigint, index: bigint) {
    const [, , , , filled] = await s.pool.read.orderAt([epochId, index]);
    return fhevm.helpers.decryptUint64({
      euint64: filled,
      contractAddress: s.pool.address,
      userAddress: who.account.address,
    });
  }

  void it('crosses a buy and a sell at the oracle midpoint', async function () {
    const s = await setup();
    await fundAndDeposit(s, alice, 500n, 0n); // seller: 0.5 BNB
    await fundAndDeposit(s, bob, 0n, 100_000_000n); // buyer: 100 USDT

    await place(s, alice, false, 100n, 650_000n); // sell 0.1 BNB, min $0.65 per unit
    await place(s, bob, true, 60n, 800_000n); // buy 0.06 BNB, max $0.80 per unit
    const id = await settle(s);

    assert.equal(await fillOf(s, alice, id, 0n), 60n);
    assert.equal(await fillOf(s, bob, id, 1n), 60n);
    assert.deepEqual(await balances(s, alice), { base: 440n, quote: 60n * PRICE });
    assert.deepEqual(await balances(s, bob), { base: 60n, quote: 100_000_000n - 60n * PRICE });
    assert.equal(await s.pool.read.currentEpoch(), id + 1n);
  });

  void it('skips orders whose limit is on the wrong side of the mid', async function () {
    const s = await setup();
    await fundAndDeposit(s, alice, 500n, 0n);
    await fundAndDeposit(s, bob, 0n, 100_000_000n);

    await place(s, alice, false, 100n, 650_000n);
    await place(s, bob, true, 60n, 690_000n); // max $0.69 < mid $0.70: no trade
    const id = await settle(s);

    assert.equal(await fillOf(s, alice, id, 0n), 0n);
    assert.equal(await fillOf(s, bob, id, 1n), 0n);
    assert.deepEqual(await balances(s, alice), { base: 500n, quote: 0n });
  });

  void it('ignores an unfunded buy without reverting', async function () {
    const s = await setup();
    await fundAndDeposit(s, alice, 500n, 0n);
    await fundAndDeposit(s, bob, 0n, 1_000_000n); // only $1

    await place(s, alice, false, 100n, 650_000n);
    await place(s, bob, true, 60n, 800_000n); // needs $42
    const id = await settle(s);

    assert.equal(await fillOf(s, bob, id, 1n), 0n);
    assert.deepEqual(await balances(s, bob), { base: 0n, quote: 1_000_000n });
  });

  void it('fills sellers first-come-first-served when buys are smaller', async function () {
    const s = await setup();
    await fundAndDeposit(s, alice, 500n, 0n);
    await fundAndDeposit(s, carol, 500n, 0n);
    await fundAndDeposit(s, bob, 0n, 100_000_000n);

    await place(s, alice, false, 50n, 600_000n);
    await place(s, carol, false, 50n, 600_000n);
    await place(s, bob, true, 70n, 800_000n);
    const id = await settle(s);

    assert.equal(await fillOf(s, alice, id, 0n), 50n);
    assert.equal(await fillOf(s, carol, id, 1n), 20n);
    assert.equal(await fillOf(s, bob, id, 2n), 70n);
    assert.deepEqual(await balances(s, carol), { base: 480n, quote: 20n * PRICE });
  });

  void it('keeps funds locked until the epoch settles, then withdraws', async function () {
    const s = await setup();
    await fundAndDeposit(s, alice, 500n, 0n);
    await place(s, alice, false, 100n, 650_000n);

    const c = await as(s, alice);
    const enc = await fhevm.helpers.encryptUint64({
      value: 200n,
      contractAddress: s.pool.address,
      userAddress: alice.account.address,
    });
    await assert.rejects(c.pool.write.withdraw([true, enc.externalEuint64, enc.inputProof]), /OrdersPending/);

    await settle(s);
    await c.pool.write.withdraw([true, enc.externalEuint64, enc.inputProof]);
    assert.deepEqual(await balances(s, alice), { base: 300n, quote: 0n });

    const walletBal = await fhevm.helpers.decryptUint64({
      euint64: await s.base.read.confidentialBalanceOf([alice.account.address]),
      contractAddress: s.base.address,
      userAddress: alice.account.address,
    });
    assert.equal(walletBal, FAUCET - 500n + 200n);
  });

  void it('enforces the epoch window', async function () {
    const s = await setup();
    await fundAndDeposit(s, alice, 500n, 0n);
    await assert.rejects(s.pool.write.close(), /EpochStillRunning/);
    await advance(EPOCH + 1n);
    await assert.rejects(place(s, alice, false, 1n, 1n), /EpochNotOpen/);
  });

  void it('rejects a second order from the same trader in one epoch', async function () {
    const s = await setup();
    await fundAndDeposit(s, alice, 500n, 0n);
    await place(s, alice, false, 10n, 1n);
    await assert.rejects(place(s, alice, false, 10n, 1n), /AlreadyOrdered/);
  });

  void it('post-quantum mode: withdrawals need a Lamport signature and rotate the key', async function () {
    const s = await setup();
    await fundAndDeposit(s, alice, 500n, 0n);
    const c = await as(s, alice);

    const key1 = new LamportKey();
    const key2 = new LamportKey();
    await c.pool.write.registerPQKey([key1.commitment]);

    const enc = await fhevm.helpers.encryptUint64({
      value: 100n,
      contractAddress: s.pool.address,
      userAddress: alice.account.address,
    });
    await assert.rejects(c.pool.write.withdraw([true, enc.externalEuint64, enc.inputProof]), /PQModeOn/);

    const digest = await s.pool.read.pqWithdrawDigest([
      alice.account.address,
      true,
      enc.externalEuint64,
      key2.commitment,
    ]);

    // A signature from the wrong key fails.
    const forged = new LamportKey().sign(digest);
    await assert.rejects(
      c.pool.write.withdrawPQ([
        true,
        enc.externalEuint64,
        enc.inputProof,
        key2.commitment,
        forged.revealed,
        forged.otherHalf,
      ]),
      /BadPQSignature/,
    );

    const sig = key1.sign(digest);
    await c.pool.write.withdrawPQ([true, enc.externalEuint64, enc.inputProof, key2.commitment, sig.revealed, sig.otherHalf]);
    assert.deepEqual(await balances(s, alice), { base: 400n, quote: 0n });
    assert.equal(await s.pool.read.pqCommitment([alice.account.address]), key2.commitment);
    assert.equal(await s.pool.read.pqNonce([alice.account.address]), 1n);

    // Replaying the used signature fails (nonce and key both moved on).
    await assert.rejects(
      c.pool.write.withdrawPQ([true, enc.externalEuint64, enc.inputProof, key2.commitment, sig.revealed, sig.otherHalf]),
      /BadPQSignature/,
    );
  });

  void it('settles 12 orders in chunks that stay under the per-tx HCU caps', async function () {
    const MAX_HCU = 20_000_000;
    const MAX_DEPTH = 5_000_000;
    const CHUNK = 4;
    const s = await setup();
    const traders = (await viem.getWalletClients()).slice(1, 13);
    for (const [i, t] of traders.entries()) {
      const isBuy = i % 2 === 0;
      await fundAndDeposit(s, t, isBuy ? 0n : 500n, isBuy ? 100_000_000n : 0n);
      await place(s, t, isBuy, 10n + BigInt(i), isBuy ? 800_000n : 600_000n);
    }
    const id = await s.pool.read.currentEpoch();
    await advance(EPOCH + 1n);
    await s.pool.write.close();
    let worst = { hcu: 0, depth: 0 };
    for (let i = 0; i < 10; i++) {
      const [, , phase] = await s.pool.read.epochs([id]);
      if (phase === 3) break;
      const h = await s.pool.write.settleStep([id, CHUNK]);
      const r = await fhevm.computeTransactionHCU(h);
      worst = { hcu: Math.max(worst.hcu, Number(r.globalHCU)), depth: Math.max(worst.depth, Number(r.maxHCUDepth)) };
    }
    console.log(`    chunk ${CHUNK}: worst HCU ${worst.hcu} / ${MAX_HCU}, depth ${worst.depth} / ${MAX_DEPTH}`);
    assert.ok(worst.hcu < MAX_HCU && worst.depth < MAX_DEPTH);
    // 6 buys of 10,12,..,20 (=90) vs 6 sells of 11,13,..,21 (=96): 90 matched.
    assert.equal(await fillOf(s, traders[0], id, 0n), 10n);
  });

  void it('reports HCU usage for a settlement chunk', async function () {
    const s = await setup();
    await fundAndDeposit(s, alice, 500n, 0n);
    await fundAndDeposit(s, bob, 0n, 100_000_000n);
    await place(s, alice, false, 100n, 650_000n);
    await place(s, bob, true, 60n, 800_000n);
    const id = await s.pool.read.currentEpoch();
    await advance(EPOCH + 1n);
    await s.pool.write.close();
    const h1 = await s.pool.write.settleStep([id, 2]);
    const h2 = await s.pool.write.settleStep([id, 2]);
    const p1 = await fhevm.computeTransactionHCU(h1);
    const p2 = await fhevm.computeTransactionHCU(h2);
    console.log(`    pass1 (2 orders): HCU ${p1.globalHCU}, depth ${p1.maxHCUDepth}`);
    console.log(`    pass2 (2 orders): HCU ${p2.globalHCU}, depth ${p2.maxHCUDepth}`);
    assert.ok(p1.globalHCU > 0);
    void deployer;
  });
});
