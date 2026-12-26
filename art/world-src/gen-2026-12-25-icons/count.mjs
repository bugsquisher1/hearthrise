// node count.mjs : what is left on both PixelLab accounts, and any reset date the answer carries. Reads each key inside this process only and prints no key, id or
// address. It draws nothing.
const say = async (name, key) => {
  if (!key) return console.log(name, 'key not set');
  const r = await fetch('https://api.pixellab.ai/v2/balance', { headers: { Authorization: `Bearer ${key}` } });
  if (!r.ok) return console.log(name, 'answer', r.status);
  const b = await r.json(), s = b.subscription || {};
  const plain = Object.fromEntries(Object.entries(s).filter(([k, v]) => !/id$|email|customer|key|token/i.test(k) && ['number', 'string', 'boolean'].includes(typeof v)));
  console.log(name, JSON.stringify({ credits_usd: b.credits?.usd ?? null, subscription: plain }));
};
await say('first', process.env.PIXELLAB_API_KEY);
await say('second', process.env.PIXELLAB_API_KEY_2);
