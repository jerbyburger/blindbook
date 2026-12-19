// Forwards the browser SDK's relayer calls to Zama's mainnet relayer and adds the API key on the server, so the key
// never ships to the browser. Only the relayer endpoints the SDK uses are forwarded.
const UPSTREAM = process.env.ZAMA_RELAYER_URL || 'https://relayer.mainnet.zama.org';
const ALLOWED = /^v[1-3]\/(keyurl|input-proof|user-decrypt|delegated-user-decrypt|public-decrypt)(\/[\w-]+)?$/;

async function forward(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const path = (await ctx.params).path.join('/');
  if (!ALLOWED.test(path)) return Response.json({ error: 'not a relayer endpoint' }, { status: 404 });
  const key = process.env.ZAMA_API_KEY;
  if (!key) return Response.json({ error: 'ZAMA_API_KEY is not set on the server' }, { status: 503 });

  const headers = new Headers({ 'x-api-key': key });
  const type = req.headers.get('content-type');
  if (type) headers.set('content-type', type);
  for (const [k, v] of req.headers) if (k.startsWith('zama-') || k.startsWith('x-zama')) headers.set(k, v);

  const res = await fetch(`${UPSTREAM}/${path}${new URL(req.url).search}`, {
    method: req.method,
    headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.arrayBuffer(),
    cache: 'no-store',
  });
  const out = new Headers();
  for (const k of ['content-type', 'retry-after']) {
    const v = res.headers.get(k);
    if (v) out.set(k, v);
  }
  return new Response(res.body, { status: res.status, headers: out });
}

export const GET = forward;
export const POST = forward;
