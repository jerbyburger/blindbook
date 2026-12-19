'use client';

import { useMemo, useState } from 'react';
import { createPublicClient, http, type Address } from 'viem';

import { chain, NETWORK_LABEL } from '@/lib/config';
import { encrypt } from '@/lib/fhe';

// Diagnostic: loads the Zama WASM and asks Zama's relayer for an input proof.
// Needs no wallet and no deployed contract. Open /trade?selftest=1.
export default function SelfTest() {
  const publicClient = useMemo(() => createPublicClient({ chain: chain, transport: http() }), []);
  const [out, setOut] = useState('');

  async function go() {
    setOut('loading FHE engine…');
    const t0 = performance.now();
    try {
      const dummy = '0x000000000000000000000000000000000000dEaD' as Address;
      const { handles, inputProof } = await encrypt(publicClient, dummy, dummy, [
        { type: 'ebool', value: true },
        { type: 'euint64', value: 42n },
      ]);
      setOut(
        `OK in ${Math.round(performance.now() - t0)} ms\nhandles:\n${handles.join('\n')}\nproof bytes: ${(inputProof.length - 2) / 2}`,
      );
    } catch (err) {
      setOut(`FAILED after ${Math.round(performance.now() - t0)} ms: ${(err as Error).message}`);
      console.error(err);
    }
  }

  return (
    <div className="card" style={{ marginTop: 16 }} data-testid="selftest">
      <h3>Encryption self-test</h3>
      <p>Loads Zama&apos;s FHE engine and requests an input proof from Zama&apos;s relayer on {NETWORK_LABEL}.</p>
      <button className="btn ghost" style={{ marginTop: 10 }} onClick={go}>
        Run self-test
      </button>
      <div className="log" style={{ marginTop: 10 }}>{out}</div>
    </div>
  );
}
