// tests/_settled-rss.mjs: THIS PROCESS'S MEMORY ONCE WHAT WAS CLOSED IS GIVEN BACK, for a guard that holds a line on it (danger-db, goal-counters).
// A closed database's memory goes back a turn or two after the collector ran, later on a busy machine: ask until it stops falling, at most 3 s.
// Over `under` bytes it asks for up to 30 s: Node 20 beside two other tests held 2.1 GB of closed databases past the 3 s (52493434770).
// One left open is still held, and still counts.
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';

setFlagsFromString('--expose-gc');
const collect = runInNewContext('gc');

export async function settledRss(under = Infinity) {
  let low = Infinity;
  const end = Date.now() + 30000;
  for (let i = 0, still = 0; (i < 30 && still < 5) || (low > under && Date.now() < end); i++) {
    collect();
    await new Promise((r) => { setTimeout(r, i < 3 ? 20 : i < 30 ? 100 : 500); });
    const now = process.memoryUsage().rss;
    still = now < low - 16 * 1048576 ? 0 : still + 1;
    low = Math.min(low, now);
  }
  return low;
}
