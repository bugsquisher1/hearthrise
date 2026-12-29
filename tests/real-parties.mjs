// tests/real-parties.mjs — THE BALANCE TEST'S OWN GUARD (tools/real-parties): the copied parties play through the shipped settle, the same twice, a
// change reaches the fight, and nobody can be told from the copy.
//
//   node tests/real-parties.mjs               the cases
//   node tests/real-parties.mjs --selftest    each planted fault is caught
//
// ci-step: economy-selftests-5 | Real parties — the balance test plays, repeats itself and names nobody
// ci-run: node tests/real-parties.mjs
// ci-run: node tools/mutant-gate.mjs node tests/real-parties.mjs --selftest
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { loadGame, play, beside } from '../tools/real-parties/run.mjs';
import weaponOnly from '../tools/real-parties/changes/weapon-only.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEXT = readFileSync(join(ROOT, 'tools/real-parties/parties.json'), 'utf8');

/** What in the copy could name a player, or null: an id that isn't a made one, a mail address, a secret, a purse. */
export function namedIn(text) {
  const real = (text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) || []).find((u) => !u.startsWith('00000000-0000-4000-8000-'));
  if (real) return 'a live id';
  if (/[\w.]+@[\w-]+\.\w/.test(text)) return 'a mail address';
  if (/"secret"|"name"|"email"/.test(text)) return 'a secret or a name';
  return /"gold":[1-9]/.test(text) ? 'a purse' : null;
}
const bare = (r) => { const { log, ...rest } = r; return JSON.stringify([rest, log]); };

async function cases() {
  const bad = [], G = await loadGame(ROOT), parties = JSON.parse(TEXT);
  if (namedIn(TEXT)) bad.push('the copy holds ' + namedIn(TEXT));
  const o = { stance: 'bold', hours: 0.2, seed: 1 }, P = parties[parties.length - 1];
  for (const p of parties) {
    const r = await play(G, p, o);
    if (!(r.kills > 50 && r.levelXp > 1000 && r.gold > 0 && r.depth >= 1 && r.depth <= 25)) bad.push(p.id + ' reads ' + JSON.stringify({ ...r, log: undefined }));
  }
  const one = await play(G, P, o);
  if (bare(one) !== bare(await play(G, P, o))) bad.push('the same hunt twice is two hunts');
  if (bare(one) === bare(await play(G, P, { ...o, change: weaponOnly }))) bad.push('a party with its armor off fights as it did');
  /* a party that keeps dying is counted and starts again, and its Depth stays a Depth (past 25, where a hero can die: the one Depth rule 2026-12-29) */
  const frail = await play(G, P, { ...o, hold: true, start: 'limit', limit: 40, change: { member(m) { m.levelXp = 0; m.equipment = { weapon: m.equipment.weapon }; } } });
  if (!(frail.deaths > 0 && frail.depth >= 1 && frail.depth <= 40 && frail.atLimit <= 1)) bad.push('a party that dies reads ' + JSON.stringify({ ...frail, log: undefined }));
  if (beside([10, 11, 12], [10.5, 10.4, 12.3]).clear) bad.push('a difference inside its margin reads as one');
  if (!beside([10, 11, 12], [12, 13.1, 13.9]).clear) bad.push('a plain difference reads as none');
  return bad;
}
function selftest() {
  const plants = { 'a live id': '{"user":"9b2c7f10-1d2e-4f5a-8b6c-0123456789ab"}', 'a mail address': '{"x":"someone@example.com"}', 'a secret or a name': '{"secret":"12"}', 'a purse': '{"gold":512}' };
  return Object.entries(plants).filter(([want, text]) => namedIn(text) !== want).map(([want]) => 'missed ' + want);
}
const bad = process.argv.includes('--selftest') ? selftest() : await cases();
for (const b of bad) console.error('✗ ' + b);
console.log(bad.length ? 'real-parties: RED' : 'real-parties: ok');
process.exitCode = bad.length ? 1 : 0;
