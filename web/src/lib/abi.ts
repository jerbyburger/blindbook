import { parseAbi } from 'viem';

export const tokenAbi = parseAbi([
  'function symbol() view returns (string)',
  'function balanceOf(address account) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function faucet()',
  'function faucetAmount() view returns (uint256)',
  'function lastClaim(address account) view returns (uint256)',
  'error FaucetCooldown(uint256 availableAt)',
]);

export const poolAbi = parseAbi([
  'struct Order { address trader; bytes32 commitment; bool revealed; bool isBuy; uint128 size; uint128 limitPrice; uint128 filled; }',
  'function sealKey() view returns (bytes)',
  'function currentEpoch() view returns (uint256)',
  'function epochs(uint256) view returns (uint64 endTime, uint64 revealDeadline, uint128 price, uint8 phase, uint32 liveOrders, uint32 revealed)',
  'function orderCount(uint256 epochId) view returns (uint256)',
  'function orderAt(uint256 epochId, uint256 index) view returns (Order)',
  'function sealedOrderAt(uint256 epochId, uint256 index) view returns (bytes)',
  'function orderIndexPlusOne(uint256 epochId, address trader) view returns (uint256)',
  'function baseBalance(address trader) view returns (uint256)',
  'function quoteBalance(address trader) view returns (uint256)',
  'function currentPrice() view returns (uint256)',
  'function deposit(bool isBase, uint256 amount)',
  'function withdraw(bool isBase, uint256 amount)',
  'function placeOrder(bytes32 commitment, bytes sealedOrder) returns (uint256)',
  'function cancelOrder()',
  'function close()',
  'function reveal(uint256 epochId, uint256[] indices, bool[] isBuy, uint128[] size, uint128[] limitPrice, bytes32[] salt)',
  'function settle(uint256 epochId)',
  'event OrderPlaced(uint256 indexed epochId, address indexed trader, uint256 index)',
  'event Filled(uint256 indexed epochId, address indexed trader, bool isBuy, uint256 size, uint256 notional)',
  'event EpochSettled(uint256 indexed epochId, uint256 price, uint256 matchedSize)',
  'error EpochNotOpen()',
  'error EpochStillRunning()',
  'error EpochFull()',
  'error AlreadyOrdered()',
  'error NotYourOrder()',
  'error NotRevealPhase()',
  'error RevealStillRunning()',
  'error NoSealKey()',
  'error SealedTooLarge()',
  'error BadPrice()',
  'error StalePrice()',
  'error InsufficientBalance()',
  'error ZeroAmount()',
]);

/** Epoch.phase values. */
export const PHASE = { Open: 0, Reveal: 1, Settled: 2 } as const;
