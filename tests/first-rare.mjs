#!/usr/bin/env node
// ci-step: economy-selftests | First Rare - a new hero's first Rare about 9 hunted hours in, the long-run Rare 15 h, the server's seed the twin
// ci-run: node tests/first-rare.mjs
// ci-run: node tools/mutant-gate.mjs node tests/first-rare.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/first-rare.mjs — A NEW HERO'S FIRST RARE, AND THE LONG-RUN RARE, ON THE REAL ENGINE (lane v0311-rare-rate, 2026-12-13).
//
// The designer's call (2026-12-13): a hero's FIRST Rare comes early, about 8 to 10 hunted hours from a fresh start, so a newcomer four
// usually sees one on its first evening; the long-run Rare stays one in 15 hunted hours a hero (src/data/drop-hours.js rare everyHours).
// The dial is src/data/first-rare.js FIRST_RARE.owedPm: a new hero starts its Rare pity that many thousandths of a find owed
// (src/core/first-rare.js freshPity), the server seeds the same row when a hero is made (1243-first-rare-pity.sql), and the first find
// resets it to 0 like any find. MEASURED before the dial (0): a fresh hero's first Rare at 16.6 h (this estimator, 120 lives to Level 20),
// Levels 1-10 one Rare in 80 hero-hours; at 350, about 9 h.
//
//   FR-1  THE FIRST RARE: the newcomer four as LEVEL_PACE.newPlayer has it (its party, recruits, Steady), on the grounds the Hunts window
//         advises (life.mjs policy rec, the server's Trait roll with each hero's pity where the server seeds a new hero: life.mjs
//         newHeroRoll), LIVES seeded lives each until every hero has found one (or TO_LEVEL): the hunted hours a hero takes to its first
//         Rare, held to FIRST_HOURS [8, 10] x [0.75, 1.25]. The estimator counts a hero that never found one by its hours (censored):
//         sum of hours to the first find or to the life's end / heroes that found one
//   FR-2  THE LONG RUN: the real roller (src/core/trait-roll.js traitSwing / rollKillFor) at each newcomer ground's reference hold (depth
//         x1), four heroes at the ground's reference kills a head an hour, each starting as a new hero: the mean hunted hours between a
//         hero's finds after its first, held to LONG_HOURS (15) x [0.8, 1.2] on each ground
//   FR-3  THE SERVER'S TWIN: supabase/migrations/1243-first-rare-pity.sql seeds hero_pity 'rare' at freshPity().rare, after insert on
//         player_state, never over a row already there, and seeds no Very Rare
//
//   node tests/first-rare.mjs           the guard (lives in parallel child processes, about 3 min)
//   node tests/first-rare.mjs --mutate  each planted drift turns its own line red
//
// mutant-anchors: src/data/first-rare.js, src/data/party.js, src/data/drop-hours.js, supabase/migrations/1243-first-rare-pity.sql
//
// A red FR-1: the first Rare moved (content, kill rate, depth or the dial): re-set src/data/first-rare.js FIRST_RARE.owedPm and regenerate its SQL
// twin as a new forward file. A red FR-2: the long-run Rare moved (drop-hours.js rare, PERSONAL_LOOT pity, the roller).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { isMain } from './_is-main.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SELF = fileURLToPath(import.meta.url);
export const FIRST_HOURS = Object.freeze([8, 10]);
export const FIRST_TOL = 0.25;
export const LONG_TOL = 0.2;
/* the long-run Rare the designer holds (2026-12-12 and 2026-12-13): one in 15 hunted hours a hero at the reference. A constant, not read
   from drop-hours.js, so a moved dial is red here (the FR-2 mutant) */
export const LONG_HOURS = 15;
export const LIVES = 16;
export const TO_LEVEL = 24;
const MIGRATION = 'supabase/migrations/1243-first-rare-pity.sql';
const LONG_GROUNDS = Object.freeze(['mill_cellar', 'meadowbrook_thicket', 'wickstead', 'mosslight_glade']);
const LONG_HERO_HOURS = 2400;

const imp = (root, p) => import(pathToFileURL(join(root, p)).href);

/* ── one life (the child process): { heroes: [{ hours, first }] }, first null when it found none ── */
async function oneLife(root, seed) {
  const { playLife, newHeroRoll } = await imp(root, 'tools/balance-sim/life.mjs');
  const { LEVEL_PACE } = await imp(root, 'src/data/core-model.js');
  const { RECRUITS } = await imp(root, 'src/data/recruits.js');
  const NP = LEVEL_PACE.newPlayer, td = await newHeroRoll(root);
  const party = [...NP.party], hours = party.map(() => 0), first = party.map(() => null);
  let seen = 0;
  await playLife({ party, policy: 'rec', to: TO_LEVEL, maxHours: 60, risk: NP.risk, recruits: NP.recruits ? RECRUITS : null, seedBase: 91000 + seed * 1000, traitDrops: td,
    onChunk: ({ m, levels }) => {
      const h = m.party.hours;
      /* a find inside the chunk is dated at its middle (chunks are a quarter hour to an hour) */
      for (const f of td.found.slice(seen)) { const s = parseInt(f.key, 10); if (first[s] === null) first[s] = hours[s] + h / 2; }
      seen = td.found.length;
      for (let s = 0; s < levels.length; s++) hours[s] += h;
    },
    stop: () => first.every((x) => x !== null) });
  return { heroes: party.map((_, s) => ({ hours: hours[s], first: first[s] })) };
}

/* the lives, LIVES of them, on `root`, in child processes */
function lives(root, n = LIVES) {
  const width = Math.max(1, Math.min(6, cpus().length - 2));
  const out = new Array(n);
  let next = 0;
  const run = () => {
    if (next >= n) return Promise.resolve();
    const seed = next++;
    return new Promise((res, rej) => {
      const ch = spawn(process.execPath, [SELF, '--life', String(seed), '--root', root], { stdio: ['ignore', 'pipe', 'inherit'] });
      let buf = '';
      ch.stdout.on('data', (d) => { buf += d; });
      ch.on('close', (code) => {
        if (code !== 0) return rej(new Error('life ' + seed + ' exited ' + code));
        try { out[seed] = JSON.parse(buf.trim().split('\n').pop()); } catch (e) { return rej(e); }
        res();
      });
    }).then(run);
  };
  return Promise.all(Array.from({ length: width }, run)).then(() => out);
}

/** FR-1's read: { perFirst, found, heroes }. Pure. */
export function firstOf(ls) {
  let H = 0, found = 0, heroes = 0;
  for (const l of ls) for (const h of l.heroes) { heroes++; if (h.first !== null) { found++; H += h.first; } else H += h.hours; }
  return { perFirst: found ? H / found : Infinity, found, heroes };
}
/** FR-1's verdicts. Pure. */
export function judgeFirst(r) {
  const lo = FIRST_HOURS[0] * (1 - FIRST_TOL), hi = FIRST_HOURS[1] * (1 + FIRST_TOL);
  return r.perFirst >= lo && r.perFirst <= hi ? []
    : [`FR-1: a new hero's first Rare at ${r.perFirst.toFixed(2)} hunted hours (${r.found} of ${r.heroes} heroes found one), held to ${lo}-${hi} h`];
}

/* ── FR-2: the long run on the real roller ── */
async function longRun(root) {
  const TR = await imp(root, 'src/core/trait-roll.js');
  const DR = await imp(root, 'src/core/drop-rate.js');
  const B = await imp(root, 'src/core/bands.js');
  const RNG = await imp(root, 'src/core/rng.js');
  const PL = await imp(root, 'src/core/first-rare.js');
  const { HUNT_GROUNDS } = await imp(root, 'src/data/hunt-grounds.js');
  const want = LONG_HOURS, out = [], seen = [];
  for (const id of LONG_GROUNDS) {
    const g = HUNT_GROUNDS[id], step = B.refHeldOf(id), k = DR.killsHeadHour(g);
    const tr = { luckPm: {}, pity: {}, found: [] };
    const keys = ['0', '1', '2', '3'];
    for (const key of keys) tr.pity[key] = PL.freshPity();
    const rngs = keys.map((key) => RNG.createRng(RNG.hashSeed('first-rare', id, key)));
    const sw = TR.traitSwing(tr, g, step, () => null);
    /* four heroes see every kill: 4 x k kills an hour, a hero-hour is a quarter of one */
    const kills = Math.round((LONG_HERO_HOURS / 4) * 4 * k), at = keys.map(() => []);
    for (let i = 0; i < kills; i++) keys.forEach((key, s) => { if (TR.rollKillFor(sw, key, s + 1, 4, rngs[s], undefined, undefined, undefined, undefined)) at[s].push(i / (4 * k)); });
    let gaps = 0, span = 0;
    for (const a of at) if (a.length > 1) { gaps += a.length - 1; span += a[a.length - 1] - a[0]; }
    const h = gaps ? span / gaps : Infinity;
    seen.push(`${id} ${h.toFixed(1)} h (${gaps} gaps)`);
    if (!(h >= want * (1 - LONG_TOL) && h <= want * (1 + LONG_TOL))) out.push(`FR-2: ${id} at its reference hold finds a Rare every ${h.toFixed(2)} hunted hours after the first, held to ${want} x [${1 - LONG_TOL}, ${1 + LONG_TOL}]`);
  }
  console.log('  long run (after the first find): ' + seen.join(', '));
  return out;
}

/* ── FR-3: the server's twin ── */
async function twin(root) {
  const PL = await imp(root, 'src/core/first-rare.js');
  const p = join(root, MIGRATION);
  if (!existsSync(p)) return [`FR-3: ${MIGRATION} is missing`];
  const sql = readFileSync(p, 'utf8').replace(/--[^\n]*/g, '');
  const out = [], want = PL.freshPity();
  const m = sql.match(/insert into public\.hero_pity \(user_id, slot, rarity, misses\) values \(new\.user_id, new\.slot, 'rare', (\d+)\)\s*on conflict \(user_id, slot, rarity\) do nothing;/);
  if (!m) out.push(`FR-3: ${MIGRATION} seeds no hero_pity 'rare' row ON CONFLICT DO NOTHING from the new hero`);
  else if (Number(m[1]) !== want.rare) out.push(`FR-3: the server seeds a new hero's Rare pity at ${m[1]}, freshPity() says ${want.rare}`);
  if (want.very_rare !== 0 || /'very_rare'/.test(sql.split('§3')[0] || sql)) out.push('FR-3: a new hero is seeded a Very Rare pity');
  if (!/create trigger hr_first_rare_pity after insert on public\.player_state\s+for each row execute function public\.hr_first_rare_pity\(\);/.test(sql)) out.push('FR-3: the seed is not a row trigger after insert on player_state');
  return out;
}

async function judgeAll(root, n = LIVES) {
  const r = firstOf(await lives(root, n));
  console.log(`  first Rare: ${r.perFirst.toFixed(2)} hunted hours a hero (${r.found} of ${r.heroes} found one; ${n} lives)`);
  return { r, red: [...judgeFirst(r), ...(await longRun(root)), ...(await twin(root))] };
}

const MUTANTS = [
  { line: 'FR-1', what: 'no first-Rare start (a new hero at no pity)', edits: [['src/data/first-rare.js', '{ owedPm: 350 }', '{ owedPm: 0 }']], migr: ['350000000', '0'] },
  { line: 'FR-1', what: 'a first-Rare start of two finds (the first Rare in the first hour or two)', edits: [['src/data/first-rare.js', '{ owedPm: 350 }', '{ owedPm: 2000 }']], migr: ['350000000', '2000000000'] },
  { line: 'FR-2', what: 'the Rare one in 25 hours (drop-hours.js)', edits: [['src/data/drop-hours.js', 'rare: Object.freeze({ everyHours: 15,', 'rare: Object.freeze({ everyHours: 25,']] },
  { line: 'FR-2', what: 'pity\'s base share at 600 (the long-run rate over the stated one)', edits: [['src/data/party.js', 'pityBasePm: 341,', 'pityBasePm: 600,']] },
  { line: 'FR-3', what: 'the server seeds another start than the data', edits: [[MIGRATION, "'rare', 350000000)", "'rare', 500000000)"]] },
  { line: 'FR-3', what: 'the server seed overwrites a found hero\'s pity', edits: [[MIGRATION, 'on conflict (user_id, slot, rarity) do nothing;', 'on conflict (user_id, slot, rarity) do update set misses = excluded.misses;']] },
];
const TREES = ['tools/balance-sim', 'tools/lib', 'tests/hunt-core/fixtures', 'tests/_is-main.mjs', 'supabase/functions/hr-accrue', 'src/shell', 'src/session', 'src/render', 'supabase/migrations/1243-first-rare-pity.sql'];

async function main() {
  const argv = process.argv, arg = (k) => { const i = argv.indexOf(k); return i > 0 ? argv[i + 1] : null; };
  if (argv.includes('--life')) { console.log(JSON.stringify(await oneLife(arg('--root') || ROOT, Number(arg('--life'))))); return 0; }
  if (argv.includes('--mutate')) {
    const { plant } = await import('./hunt-core/fixtures/h1.js');
    const base = await judgeAll(ROOT);
    if (base.red.length) { console.error('first-rare --mutate: the shipped game is already red:\n  ' + base.red.join('\n  ')); return 1; }
    let miss = 0;
    for (const m of MUTANTS) {
      /* a first-Rare mutant keeps the server's twin in step, so only its own line reads it */
      const edits = m.migr ? [...m.edits, [MIGRATION, "'rare', " + m.migr[0] + ')', "'rare', " + m.migr[1] + ')']] : m.edits;
      const p = plant(edits, TREES);
      let red;
      try {
        red = m.line === 'FR-1' ? judgeFirst(firstOf(await lives(p.root, 8))) : m.line === 'FR-2' ? await longRun(p.root) : await twin(p.root);
      } finally { p.done(); }
      const hit = red.filter((s) => s.startsWith(m.line + ':'));
      console.log(`  ${hit.length ? 'ok  ' : 'MISS'} ${m.line} ${m.what}${hit.length ? ' (' + hit[0] + ')' : ''}`);
      if (!hit.length) miss++;
    }
    console.log(miss ? `first-rare --mutate: ${miss} drift(s) not caught` : `first-rare --mutate: all ${MUTANTS.length} drifts caught`);
    return miss ? 1 : 0;
  }
  const { red } = await judgeAll(ROOT);
  if (red.length) { for (const r of red) console.error('✗ ' + r); return 1; }
  console.log(`first-rare: green (a new hero's first Rare inside ${FIRST_HOURS.join('-')} h x [${1 - FIRST_TOL}, ${1 + FIRST_TOL}], the long run inside ${LONG_HOURS} h x [${1 - LONG_TOL}, ${1 + LONG_TOL}], the server's seed the twin)`);
  return 0;
}

if (isMain(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error('first-rare: HARNESS — ' + (e && e.stack ? e.stack : e)); process.exit(2); });
