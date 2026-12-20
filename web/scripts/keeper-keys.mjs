// Creates the settlement keys for an Encryptic deployment, without printing any secret.
//   node scripts/keeper-keys.mjs <network>        network: bsc | bscTestnet
// Writes:
//   web/.env.local                                   KEEPER_PRIVATE_KEY, SEAL_SEED (secrets; git-ignored)
//   contracts/ignition/parameters/<network>.json     sealKey (ML-KEM-768 public key), keeper address (public)
// Refuses to replace keys that already exist, so a deployed pool never loses the key its orders are sealed to.
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { bytesToHex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const network = process.argv[2];
if (network !== 'bsc' && network !== 'bscTestnet') {
  console.error('usage: node scripts/keeper-keys.mjs bsc|bscTestnet');
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(here, '../.env.local');
const paramsPath = resolve(here, `../../contracts/ignition/parameters/${network}.json`);

const env = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
if (/^(KEEPER_PRIVATE_KEY|SEAL_SEED)=/m.test(env) || existsSync(paramsPath)) {
  console.error('Keys already exist (web/.env.local or the parameters file). Not replacing them.');
  process.exit(1);
}

const keeperKey = generatePrivateKey();
const seed = randomBytes(64);
const { publicKey } = ml_kem768.keygen(new Uint8Array(seed));
const keeper = privateKeyToAccount(keeperKey).address;

writeFileSync(
  envPath,
  `${env}${env && !env.endsWith('\n') ? '\n' : ''}KEEPER_PRIVATE_KEY=${keeperKey}\nSEAL_SEED=${bytesToHex(seed)}\n`,
);
mkdirSync(dirname(paramsPath), { recursive: true });
writeFileSync(paramsPath, `${JSON.stringify({ Encryptic: { sealKey: bytesToHex(publicKey), keeper } }, null, 2)}\n`);

console.log(`Keeper address: ${keeper}`);
console.log('Secrets written to web/.env.local; public parameters to', paramsPath);
