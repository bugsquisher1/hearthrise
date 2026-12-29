// tests/_settled-rss.mjs: THIS PROCESS'S MEMORY ONCE WHAT WAS CLOSED IS GIVEN BACK, for a guard that holds a line on it (danger-db, goal-counters).
// A closed database's memory goes back a turn or two after the collector ran, later on a busy machine: ask until it stops falling, at most 3 s.
// One left open is still held, and still counts.
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';

setFlagsFromString('--expose-gc');
const collect = runInNewContext('gc');

export async function settledRss() {
  let low = Infinity;
  for (let i = 0, still = 0; i < 30 && still < 5; i++) {
    collect();
    await new Promise((r) => { setTimeout(r, i < 3 ? 20 : 100); });
    const now = process.memoryUsage().rss;
    still = now < low - 16 * 1048576 ? 0 : still + 1;
    low = Math.min(low, now);
  }
  return low;
}
