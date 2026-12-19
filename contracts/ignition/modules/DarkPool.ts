import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

// cBNB: 3 decimals (1 unit = 0.001 BNB). cUSDT: 6 decimals.
// Price = cUSDT units per 1 cBNB unit. BNB at $700 -> 700_000.
export default buildModule('DarkPool', (m) => {
  const faucetAmount = m.getParameter('faucetAmount', 1_000_000_000n);
  const initialPrice = m.getParameter('initialPrice', 700_000n);
  const epochSeconds = m.getParameter('epochSeconds', 120n);

  const base = m.contract('ConfidentialToken', ['Confidential BNB', 'cBNB', 3, faucetAmount], { id: 'cBNB' });
  const quote = m.contract('ConfidentialToken', ['Confidential USDT', 'cUSDT', 6, faucetAmount], { id: 'cUSDT' });
  const oracle = m.contract('MockPriceOracle', [initialPrice]);
  const pool = m.contract('DarkPool', [base, quote, oracle, epochSeconds]);

  return { base, quote, oracle, pool };
});
