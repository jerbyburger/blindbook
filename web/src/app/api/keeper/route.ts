import { runKeeper } from '@/lib/keeper';

// Advances the current Encryptic round (close, reveal, settle). Safe to call by anyone, any time:
// each step is simulated first and skipped if there is nothing to do.
export async function POST() {
  try {
    return Response.json(await runKeeper());
  } catch (e) {
    return Response.json({ error: (e as Error).message.split('\n')[0] }, { status: 500 });
  }
}
