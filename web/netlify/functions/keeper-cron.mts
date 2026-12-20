// Runs every minute on Netlify and pokes the keeper route, so rounds settle even when nobody
// has the trade page open.
import type { Config } from '@netlify/functions';

export default async () => {
  const base = process.env.URL;
  if (!base) return;
  const res = await fetch(`${base}/api/keeper`, { method: 'POST' });
  console.log('keeper', res.status, await res.text());
};

export const config: Config = { schedule: '* * * * *' };
