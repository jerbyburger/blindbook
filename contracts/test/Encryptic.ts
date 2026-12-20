import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';
import { encodeAbiParameters, keccak256, parseEther, toHex, type Address, type Hex } from 'viem';

const PRICE = 450_00000000n; // $450, 8 decimals
const EPOCH = 120n;
const REVEAL = 600n;
const FAUCET = parseEther('1000');
const SEAL_KEY = toHex(new Uint8Array(1184).fill(7)); // stands in for an ML-KEM-768 public key

function commitment(trader: Address, isBuy: boolean, size: bigint, limit: bigint, salt: Hex) {
  return keccak256(
    encodeAbiParameters(
      [{ type: 'address' }, { type: 'bool' }, { type: 'uint128' }, { type: 'uint128' }, { type: 'bytes32' }],
      [trader, isBuy, size, limit, salt],
    ),
  );
}

const salt = (n: number) => toHex(n, { size: 32 });

void describe('Encryptic', async function () {
  const { viem, provider } = await network.create();
  const [, alice, bob, carol] = await viem.getWalletClients();
  const publicClient = await viem.getPublicClient();

  async function advance(seconds: bigint) {
    await provider.request({ method: 'evm_increaseTime', params: [Number(seconds)] });
    await provider.request({ method: 'evm_mine', params: [] });
  }

  async function setup() {
    const base = await viem.deployContract('DemoToken', ['Encryptic BNB', 'eBNB', FAUCET]);
    const quote = await viem.deployContract('DemoToken', ['Encryptic USD', 'eUSD', FAUCET * 1000n]);
    const feed = await viem.deployContract('MockAggregator', [PRICE]);
    const pool = await viem.deployContract('Encryptic', [base.address, quote.address, feed.address, EPOCH, REVEAL, SEAL_KEY]);
    return { base, quote, feed, pool };
  }
  type S = Awaited<ReturnType<typeof setup>>;
  type W = typeof alice;

  async function as(s: S, who: W) {
    const opts = { client: { wallet: who } };
    return {
      base: await viem.getContractAt('DemoToken', s.base.address, opts),
      quote: await viem.getContractAt('DemoToken', s.quote.address, opts),
      pool: await viem.getContractAt('Encryptic', s.pool.address, opts),
    };
  }

  async function fund(s: S, who: W, baseAmt: bigint, quoteAmt: bigint) {
    const c = await as(s, who);
    if (baseAmt > 0n) {
      await c.base.write.faucet();
      await c.base.write.approve([s.pool.address, baseAmt]);
      await c.pool.write.deposit([true, baseAmt]);
    }
    if (quoteAmt > 0n) {
      await c.quote.write.faucet();
      await c.quote.write.approve([s.pool.address, quoteAmt]);
      await c.pool.write.deposit([false, quoteAmt]);
    }
  }

  type Ord = { who: W; isBuy: boolean; size: bigint; limit: bigint; salt: Hex };

  async function place(s: S, o: Ord) {
    const c = await as(s, o.who);
    await c.pool.write.placeOrder([commitment(o.who.account.address, o.isBuy, o.size, o.limit, o.salt), '0x1234']);
  }

  async function revealAll(s: S, id: bigint, orders: Ord[], indices: bigint[]) {
    await s.pool.write.reveal([
      id,
      indices,
      orders.map((o) => o.isBuy),
      orders.map((o) => o.size),
      orders.map((o) => o.limit),
      orders.map((o) => o.salt),
    ]);
  }

  async function bal(s: S, who: W) {
    const a = who.account.address;
    return { base: await s.pool.read.baseBalance([a]), quote: await s.pool.read.quoteBalance([a]) };
  }

  it('matches a buy and a sell at the Chainlink price', async () => {
    const s = await setup();
    await fund(s, alice, 0n, parseEther('1000'));
    await fund(s, bob, parseEther('2'), 0n);
    const orders: Ord[] = [
      { who: alice, isBuy: true, size: parseEther('1'), limit: 460_00000000n, salt: salt(1) },
      { who: bob, isBuy: false, size: parseEther('1'), limit: 440_00000000n, salt: salt(2) },
    ];
    for (const o of orders) await place(s, o);
    await advance(EPOCH);
    await s.pool.write.close();
    await revealAll(s, 0n, orders, [0n, 1n]);
    await s.pool.write.settle([0n]);

    const a = await bal(s, alice);
    const b = await bal(s, bob);
    assert.equal(a.base, parseEther('1'));
    assert.equal(a.quote, parseEther('1000') - parseEther('450'));
    assert.equal(b.base, parseEther('1'));
    assert.equal(b.quote, parseEther('450'));
    assert.equal(await s.pool.read.currentEpoch(), 1n);
  });

  it('partially fills the bigger side first come first served', async () => {
    const s = await setup();
    await fund(s, alice, 0n, parseEther('2000'));
    await fund(s, carol, 0n, parseEther('2000'));
    await fund(s, bob, parseEther('3'), 0n);
    const orders: Ord[] = [
      { who: alice, isBuy: true, size: parseEther('2'), limit: PRICE, salt: salt(1) },
      { who: carol, isBuy: true, size: parseEther('2'), limit: PRICE, salt: salt(2) },
      { who: bob, isBuy: false, size: parseEther('3'), limit: PRICE, salt: salt(3) },
    ];
    for (const o of orders) await place(s, o);
    await advance(EPOCH);
    await s.pool.write.close();
    await revealAll(s, 0n, orders, [0n, 1n, 2n]);
    await s.pool.write.settle([0n]);
    assert.equal((await bal(s, alice)).base, parseEther('2'));
    assert.equal((await bal(s, carol)).base, parseEther('1'));
    assert.equal((await bal(s, bob)).base, 0n);
    assert.equal((await s.pool.read.orderAt([0n, 1n])).filled, parseEther('1'));
  });

  it('skips orders whose limit is not met or that lack funds', async () => {
    const s = await setup();
    await fund(s, alice, 0n, parseEther('100')); // can't afford 1 BNB at $450
    await fund(s, carol, 0n, parseEther('1000'));
    await fund(s, bob, parseEther('1'), 0n);
    const orders: Ord[] = [
      { who: alice, isBuy: true, size: parseEther('1'), limit: PRICE, salt: salt(1) },
      { who: carol, isBuy: true, size: parseEther('1'), limit: 400_00000000n, salt: salt(2) }, // limit below price
      { who: bob, isBuy: false, size: parseEther('1'), limit: PRICE, salt: salt(3) },
    ];
    for (const o of orders) await place(s, o);
    await advance(EPOCH);
    await s.pool.write.close();
    await revealAll(s, 0n, orders, [0n, 1n, 2n]);
    await s.pool.write.settle([0n]);
    assert.equal((await bal(s, alice)).base, 0n);
    assert.equal((await bal(s, carol)).base, 0n);
    assert.equal((await bal(s, bob)).base, parseEther('1'));
  });

  it('ignores a reveal that does not match the commitment', async () => {
    const s = await setup();
    await fund(s, alice, 0n, parseEther('1000'));
    const o: Ord = { who: alice, isBuy: true, size: parseEther('1'), limit: PRICE, salt: salt(1) };
    await place(s, o);
    await advance(EPOCH);
    await s.pool.write.close();
    await revealAll(s, 0n, [{ ...o, size: parseEther('2') }], [0n]);
    assert.equal((await s.pool.read.orderAt([0n, 0n])).revealed, false);
    await revealAll(s, 0n, [o], [0n]);
    assert.equal((await s.pool.read.orderAt([0n, 0n])).revealed, true);
  });

  it('waits for reveals, then settles without stragglers after the window', async () => {
    const s = await setup();
    await fund(s, alice, 0n, parseEther('1000'));
    await fund(s, bob, parseEther('1'), 0n);
    const orders: Ord[] = [
      { who: alice, isBuy: true, size: parseEther('1'), limit: PRICE, salt: salt(1) },
      { who: bob, isBuy: false, size: parseEther('1'), limit: PRICE, salt: salt(2) },
    ];
    for (const o of orders) await place(s, o);
    await advance(EPOCH);
    await s.pool.write.close();
    await revealAll(s, 0n, [orders[0]], [0n]);
    await viem.assertions.revertWithCustomError(s.pool.write.settle([0n]), s.pool, 'RevealStillRunning');
    await advance(REVEAL);
    await s.pool.write.settle([0n]);
    assert.equal((await bal(s, alice)).base, 0n, 'nothing to match against');
    assert.equal((await bal(s, bob)).base, parseEther('1'));
  });

  it('lets a trader reveal their own order and cancel during the round', async () => {
    const s = await setup();
    await fund(s, alice, 0n, parseEther('1000'));
    await fund(s, bob, parseEther('1'), 0n);
    const a: Ord = { who: alice, isBuy: true, size: parseEther('1'), limit: PRICE, salt: salt(1) };
    const b: Ord = { who: bob, isBuy: false, size: parseEther('1'), limit: PRICE, salt: salt(2) };
    await place(s, a);
    await place(s, b);
    const bobPool = (await as(s, bob)).pool;
    await bobPool.write.cancelOrder();
    await advance(EPOCH);
    await s.pool.write.close();
    const alicePool = (await as(s, alice)).pool;
    await alicePool.write.reveal([0n, [0n], [a.isBuy], [a.size], [a.limit], [a.salt]]);
    await s.pool.write.settle([0n]); // only live order is revealed, no wait
    assert.equal((await bal(s, bob)).base, parseEther('1'));
  });

  it('closes an empty round straight away and rejects stale prices', async () => {
    const s = await setup();
    await advance(EPOCH);
    await s.pool.write.close();
    assert.equal(await s.pool.read.currentEpoch(), 1n);
    await advance(EPOCH);
    const now = (await publicClient.getBlock()).timestamp;
    await s.feed.write.setUpdatedAt([now - 7200n]);
    await viem.assertions.revertWithCustomError(s.pool.write.close(), s.pool, 'StalePrice');
  });

  it('keeps the pool solvent with rounding dust', async () => {
    const s = await setup();
    await s.feed.write.setAnswer([333_33333333n]);
    await fund(s, alice, 0n, parseEther('1000'));
    await fund(s, bob, parseEther('1'), 0n);
    const orders: Ord[] = [
      { who: alice, isBuy: true, size: 7n, limit: 400_00000000n, salt: salt(1) },
      { who: bob, isBuy: false, size: 7n, limit: 300_00000000n, salt: salt(2) },
    ];
    for (const o of orders) await place(s, o);
    await advance(EPOCH);
    await s.feed.write.setAnswer([333_33333333n]);
    await s.pool.write.close();
    await revealAll(s, 0n, orders, [0n, 1n]);
    await s.pool.write.settle([0n]);
    const owedQuote = (await bal(s, alice)).quote + (await bal(s, bob)).quote;
    const heldQuote = await s.quote.read.balanceOf([s.pool.address]);
    assert.ok(heldQuote >= owedQuote);
  });

  it('rolls an expired empty round over when the next order arrives', async () => {
    const s = await setup();
    await fund(s, alice, 0n, parseEther('1000'));
    await advance(EPOCH * 3n);
    await place(s, { who: alice, isBuy: true, size: 1n, limit: PRICE, salt: salt(1) });
    assert.equal(await s.pool.read.currentEpoch(), 1n);
    assert.equal(await s.pool.read.orderIndexPlusOne([1n, alice.account.address]), 1n);
  });

  it('withdraws balances and enforces the faucet cooldown', async () => {
    const s = await setup();
    await fund(s, alice, parseEther('1'), 0n);
    const c = await as(s, alice);
    await c.pool.write.withdraw([true, parseEther('1')]);
    assert.equal(await s.base.read.balanceOf([alice.account.address]), FAUCET);
    await viem.assertions.revertWithCustomError(c.base.write.faucet(), s.base, 'FaucetCooldown');
  });
});
