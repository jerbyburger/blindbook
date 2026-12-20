import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

// Chainlink BNB/USD on BNB Smart Chain mainnet (8 decimals).
const CHAINLINK_BNB_USD_BSC = '0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE';

// Parameters come from ignition/parameters/<network>.json, written by web/scripts/keeper-keys.mjs:
//   sealKey  ML-KEM-768 public key the browser seals orders to
//   keeper   settlement service wallet, funded here with a little BNB for gas
export default buildModule('Encryptic', (m) => {
  const sealKey = m.getParameter<string>('sealKey');
  const keeper = m.getParameter<string>('keeper');
  const keeperFunding = m.getParameter('keeperFunding', 5_000_000_000_000_000n); // 0.005 BNB
  const priceFeed = m.getParameter('priceFeed', CHAINLINK_BNB_USD_BSC);
  const epochSeconds = m.getParameter('epochSeconds', 120n);
  const revealSeconds = m.getParameter('revealSeconds', 300n);

  const base = m.contract('DemoToken', ['Encryptic BNB', 'eBNB', 10n * 10n ** 18n], { id: 'eBNB' });
  const quote = m.contract('DemoToken', ['Encryptic USD', 'eUSD', 5000n * 10n ** 18n], { id: 'eUSD' });
  const pool = m.contract('Encryptic', [base, quote, priceFeed, epochSeconds, revealSeconds, sealKey]);
  m.send('FundKeeper', keeper, keeperFunding);

  return { base, quote, pool };
});
