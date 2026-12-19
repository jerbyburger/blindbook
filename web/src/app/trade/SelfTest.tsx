'use client';

import { useMemo, useState } from 'react';
import { createPublicClient, http, type Address } from 'viem';

import { chain, NETWORK_LABEL, NETWORK_LABEL_ZH } from '@/lib/config';
import { useT } from '@/lib/i18n';
import { encrypt } from '@/lib/fhe';

// Diagnostic: loads the Zama WASM and asks Zama's relayer for an input proof.
// Needs no wallet and no deployed contract. Open /trade?selftest=1.
export default function SelfTest() {
  const publicClient = useMemo(() => createPublicClient({ chain: chain, transport: http() }), []);
  const [out, setOut] = useState('');
  const t = useT();

  async function go() {
    setOut(t('正在加载 FHE 引擎…', 'loading FHE engine…'));
    const t0 = performance.now();
    try {
      const dummy = '0x000000000000000000000000000000000000dEaD' as Address;
      const { handles, inputProof } = await encrypt(publicClient, dummy, dummy, [
        { type: 'ebool', value: true },
        { type: 'euint64', value: 42n },
      ]);
      setOut(
        `${t('成功，用时', 'OK in')} ${Math.round(performance.now() - t0)} ms\n${t('句柄', 'handles')}:\n${handles.join('\n')}\n${t('证明字节数', 'proof bytes')}: ${(inputProof.length - 2) / 2}`,
      );
    } catch (err) {
      setOut(`${t('失败，用时', 'FAILED after')} ${Math.round(performance.now() - t0)} ms: ${(err as Error).message}`);
      console.error(err);
    }
  }

  return (
    <div className="card" style={{ marginTop: 16 }} data-testid="selftest">
      <h3>{t('加密自检', 'Encryption self-test')}</h3>
      <p>{t(`加载 Zama 的 FHE 引擎，并向 ${NETWORK_LABEL_ZH} 上的 Zama 中继器请求一个输入证明。`, `Loads Zama’s FHE engine and requests an input proof from Zama’s relayer on ${NETWORK_LABEL}.`)}</p>
      <button className="btn ghost" style={{ marginTop: 10 }} onClick={go}>
        {t('运行自检', 'Run self-test')}
      </button>
      <div className="log" style={{ marginTop: 10 }}>{out}</div>
    </div>
  );
}
