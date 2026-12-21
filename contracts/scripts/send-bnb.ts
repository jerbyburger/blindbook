// Sends BNB from the deployer wallet (Hardhat keystore) to another address.
// Usage (PowerShell): $env:TO="0x..."; $env:AMOUNT="0.005"; npx hardhat run scripts/send-bnb.ts --network bsc
import { network } from 'hardhat';
import { formatEther, getAddress, parseEther } from 'viem';

const to = getAddress(process.env.TO ?? '');
const amount = parseEther(process.env.AMOUNT ?? '');

const { viem } = await network.connect();
const [wallet] = await viem.getWalletClients();
const client = await viem.getPublicClient();

const before = await client.getBalance({ address: wallet.account.address });
console.log(`from ${wallet.account.address} (${formatEther(before)} BNB) -> ${to}: ${formatEther(amount)} BNB`);
const hash = await wallet.sendTransaction({ to, value: amount });
await client.waitForTransactionReceipt({ hash });
console.log(`sent: https://bscscan.com/tx/${hash}`);
console.log(`recipient now has ${formatEther(await client.getBalance({ address: to }))} BNB`);
