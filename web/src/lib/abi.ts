import { parseAbi } from 'viem';

export const tokenAbi = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function faucet()',
  'function setOperator(address operator, bool approved)',
  'function isOperator(address holder, address operator) view returns (bool)',
  'function confidentialBalanceOf(address account) view returns (bytes32)',
]);

export const poolAbi = parseAbi([
  'function currentEpoch() view returns (uint256)',
  'function epochs(uint256) view returns (uint64 endTime, uint64 price, uint8 phase, uint32 cursor, bytes32 totalBuy, bytes32 totalSell, bytes32 remBuy, bytes32 remSell)',
  'function orderCount(uint256 epochId) view returns (uint256)',
  'function orderAt(uint256 epochId, uint256 index) view returns (address trader, bytes32 isBuy, bytes32 size, bytes32 limitPrice, bytes32 filled)',
  'function hasOrder(uint256 epochId, address trader) view returns (bool)',
  'function lastOrderEpochPlusOne(address trader) view returns (uint256)',
  'function confidentialBalances(address trader) view returns (bytes32 baseBal, bytes32 quoteBal)',
  'function pqCommitment(address trader) view returns (bytes32)',
  'function deposit(bool isBase, bytes32 encryptedAmount, bytes inputProof)',
  'function withdraw(bool isBase, bytes32 encryptedAmount, bytes inputProof)',
  'function placeOrder(bytes32 encIsBuy, bytes32 encSize, bytes32 encLimit, bytes inputProof) returns (uint256)',
  'function cancelOrder(uint256 index)',
  'function close()',
  'function settleStep(uint256 epochId, uint32 maxOrders) returns (bool)',
  'event OrderPlaced(uint256 indexed epochId, address indexed trader, uint256 index)',
  'event EpochSettled(uint256 indexed epochId)',
]);

export const oracleAbi = parseAbi(['function midPrice() view returns (uint64)']);

export const PHASES = ['Open', 'Matching (pass 1)', 'Filling (pass 2)', 'Settled'] as const;
