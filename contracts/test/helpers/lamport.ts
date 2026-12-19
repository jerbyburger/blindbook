import { createHash, randomBytes } from 'node:crypto';

import type { Hex } from 'viem';

const sha256 = (b: Buffer): Buffer => createHash('sha256').update(b).digest();
const hex = (b: Buffer): Hex => `0x${b.toString('hex')}`;

/** A Lamport one-time key matching contracts/pq/LamportLib.sol. Sign exactly once. */
export class LamportKey {
  readonly secret: [Buffer, Buffer][];
  readonly pub: [Buffer, Buffer][];
  readonly commitment: Hex;

  constructor() {
    this.secret = Array.from({ length: 256 }, () => [randomBytes(32), randomBytes(32)] as [Buffer, Buffer]);
    this.pub = this.secret.map(([a, b]) => [sha256(a), sha256(b)] as [Buffer, Buffer]);
    this.commitment = hex(sha256(Buffer.concat(this.pub.flat())));
  }

  /** Reveal one secret per digest bit (most significant bit first) plus the opposite public half. */
  sign(digest: Hex): { revealed: Hex[]; otherHalf: Hex[] } {
    const d = Buffer.from(digest.slice(2), 'hex');
    const revealed: Hex[] = [];
    const otherHalf: Hex[] = [];
    for (let i = 0; i < 256; i++) {
      const bit = (d[i >> 3] >> (7 - (i & 7))) & 1;
      revealed.push(hex(this.secret[i][bit]));
      otherHalf.push(hex(this.pub[i][1 - bit]));
    }
    return { revealed, otherHalf };
  }
}
