'use client';

// Browser-side Zama FHEVM client for BSC testnet. Loaded lazily (the TFHE WASM is large)
// and only in the browser. Encryption happens here, so plaintext orders never leave the page.
import type { Address, Hex, PublicClient, WalletClient } from 'viem';

type FhevmClientLike = {
  ready: Promise<unknown>;
  encryptValues: (args: {
    values: { type: string; value: unknown }[];
    contractAddress: string;
    userAddress: string;
  }) => Promise<{ encryptedValues: readonly Hex[]; inputProof: Hex }>;
  generateTransportKeyPair: () => Promise<unknown>;
  signLegacyDecryptionPermit: (args: Record<string, unknown>) => Promise<unknown>;
  decryptValues: (args: Record<string, unknown>) => Promise<readonly { type: string; value: unknown }[]>;
};

let clientPromise: Promise<FhevmClientLike> | undefined;

export function getFhevm(publicClient: PublicClient): Promise<FhevmClientLike> {
  clientPromise ??= (async () => {
    const sdk = await import('@fhevm/sdk/viem');
    const { bscTestnet, sepolia: fhevmSepolia } = await import('@fhevm/sdk/chains');
    const { createPublicClient, http } = await import('viem');
    const { sepolia } = await import('viem/chains');
    if (!sdk.hasFhevmRuntimeConfig()) {
      // Embedded WASM + single thread: works on static hosting without COOP/COEP headers.
      sdk.setFhevmRuntimeConfig({ wasmAssetLoadMode: 'embedded-base64', singleThread: true });
    }
    // BSC testnet shares Zama's testnet gateway; the FHE key is verified against the
    // KMSGeneration contract on Ethereum Sepolia, so the SDK needs a Sepolia reader too.
    const sepoliaClient = createPublicClient({
      chain: sepolia,
      transport: http(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com'),
    });
    const client = sdk.createFhevmClient({
      publicClient,
      chain: bscTestnet,
      options: { keyVerification: { chain: fhevmSepolia, client: sepoliaClient } },
    } as never) as unknown as FhevmClientLike;
    await client.ready;
    return client;
  })();
  clientPromise.catch(() => (clientPromise = undefined));
  return clientPromise;
}

export async function encrypt(
  publicClient: PublicClient,
  contractAddress: Address,
  userAddress: Address,
  values: { type: 'ebool' | 'euint64'; value: boolean | bigint }[],
) {
  const fhe = await getFhevm(publicClient);
  const res = await fhe.encryptValues({ values, contractAddress, userAddress });
  return { handles: [...res.encryptedValues], inputProof: res.inputProof };
}

// One signed permit per session and contract set, so the wallet prompts once.
const permits = new Map<string, { transportKeyPair: unknown; signedPermit: unknown }>();

/** Decrypt handles the connected user is allowed to read (their balances and fills). */
export async function decryptMine(
  publicClient: PublicClient,
  wallet: WalletClient,
  contractAddress: Address,
  handles: Hex[],
): Promise<bigint[]> {
  const live = handles.filter((h) => BigInt(h) !== 0n);
  if (live.length === 0) return handles.map(() => 0n);
  const account = wallet.account;
  if (!account) throw new Error('Wallet not connected');
  const fhe = await getFhevm(publicClient);

  const key = `${account.address}:${contractAddress}`;
  let p = permits.get(key);
  if (!p) {
    const transportKeyPair = await fhe.generateTransportKeyPair();
    const signedPermit = await fhe.signLegacyDecryptionPermit({
      contractAddresses: [contractAddress],
      startTimestamp: Math.floor(Date.now() / 1000) - 60,
      durationSeconds: 24 * 60 * 60,
      signerAddress: account.address,
      signer: {
        signTypedData: (data: Parameters<WalletClient['signTypedData']>[0]) =>
          wallet.signTypedData({ ...data, account } as Parameters<WalletClient['signTypedData']>[0]),
      },
      transportKeyPair,
    });
    p = { transportKeyPair, signedPermit };
    permits.set(key, p);
  }
  const out = await fhe.decryptValues({ encryptedValues: live, contractAddress, ...p });
  const map = new Map(live.map((h, i) => [h, BigInt(out[i]?.value as bigint | number | boolean)]));
  return handles.map((h) => map.get(h) ?? 0n);
}
