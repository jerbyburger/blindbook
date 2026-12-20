// Sealing orders for BlindBook: ML-KEM-768 (post-quantum, FIPS 203) wraps a one-time key,
// AES-256-GCM encrypts the order with it. Used in the browser (seal) and on the server (open).
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { bytesToHex, encodeAbiParameters, hexToBytes, keccak256, type Address, type Hex } from 'viem';

export type PlainOrder = { isBuy: boolean; size: bigint; limitPrice: bigint; salt: Hex };

const KEM_CT_BYTES = 1088; // ML-KEM-768 ciphertext
const IV_BYTES = 12;

/** Must match BlindBook.sol: keccak256(abi.encode(trader, isBuy, size, limitPrice, salt)). */
export function orderCommitment(trader: Address, o: PlainOrder): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: 'address' }, { type: 'bool' }, { type: 'uint128' }, { type: 'uint128' }, { type: 'bytes32' }],
      [trader, o.isBuy, o.size, o.limitPrice, o.salt],
    ),
  );
}

export function randomSalt(): Hex {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
}

async function aesKey(secret: Uint8Array, usage: KeyUsage) {
  return crypto.subtle.importKey('raw', secret as BufferSource, 'AES-GCM', false, [usage]);
}

/** Seal an order to the settlement public key. Output: kemCiphertext || iv || aesCiphertext. */
export async function sealOrder(publicKey: Uint8Array, trader: Address, o: PlainOrder): Promise<Hex> {
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(publicKey);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const body = new TextEncoder().encode(
    JSON.stringify({ v: 1, t: trader, b: o.isBuy, s: o.size.toString(), l: o.limitPrice.toString(), z: o.salt }),
  );
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(sharedSecret, 'encrypt'), body),
  );
  const out = new Uint8Array(KEM_CT_BYTES + IV_BYTES + ct.length);
  out.set(cipherText, 0);
  out.set(iv, KEM_CT_BYTES);
  out.set(ct, KEM_CT_BYTES + IV_BYTES);
  return bytesToHex(out);
}

/** Open a sealed order with the settlement secret key. Returns null if it does not decrypt. */
export async function openOrder(secretKey: Uint8Array, sealed: Hex): Promise<(PlainOrder & { trader: Address }) | null> {
  try {
    const bytes = hexToBytes(sealed);
    if (bytes.length <= KEM_CT_BYTES + IV_BYTES) return null;
    const shared = ml_kem768.decapsulate(bytes.slice(0, KEM_CT_BYTES), secretKey);
    const iv = bytes.slice(KEM_CT_BYTES, KEM_CT_BYTES + IV_BYTES);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      await aesKey(shared, 'decrypt'),
      bytes.slice(KEM_CT_BYTES + IV_BYTES) as BufferSource,
    );
    const j = JSON.parse(new TextDecoder().decode(plain));
    if (j.v !== 1) return null;
    return { trader: j.t, isBuy: Boolean(j.b), size: BigInt(j.s), limitPrice: BigInt(j.l), salt: j.z };
  } catch {
    return null;
  }
}

/** Derive the ML-KEM-768 key pair from a 64-byte seed (the server keeps only the seed). */
export function sealKeysFromSeed(seedHex: string) {
  const seed = hexToBytes(seedHex as Hex);
  if (seed.length !== 64) throw new Error('SEAL_SEED must be 64 bytes of hex');
  return ml_kem768.keygen(seed);
}
