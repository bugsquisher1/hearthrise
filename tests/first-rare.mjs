#!/usr/bin/env node
// ci-step: economy-selftests | First Rare - a new hero's first Rare about 9 hunted hours in, the long-run Rare 8 h at depth 1, the server's seed the twin
// ci-run: node tests/first-rare.mjs
// ci-run: node tools/mutant-gate.mjs node tests/first-rare.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/first-rare.mjs — A NEW HERO'S FIRST RARE, AND THE LONG-RUN RARE, ON THE REAL ENGINE (lane v0311-rare-rate, 2026-12-13).
//
// The designer's call (2026-12-13): a hero's FIRST Rare comes early, about 4 hunted hours from a fresh start (8 to 10 until playtest loop 3,
// 2026-12-20), so a newcomer four usually sees one in its first hour or two; the long-run Rare is one in 8 hunted hours a hero at depth 1 (src/data/drop-hours.js rare everyHours).
// The dial is src/data/first-rare.js FIRST_RARE.owedPm: a new hero starts its Rare pity that many thousandths of a find owed
// (src/core/first-rare.js freshPity), the server seeds the same row when a hero is made (1409-first-rare-hours.sql), and the first find
// resets it to 0 like any find. MEASURED before the dial (0): a fresh hero's first Rare at 16.6 h (120 lives to Level 20), Levels 1-10
// one Rare in 80 hero-hours; at 350, about 8.5 h; at 1500, 4.1 h.
//
//   FR-1  THE FIRST RARE: the newcomer four as LEVEL_PACE.newPlayer has it (its party, recruits, Steady), on the grounds the Hunts window
//         advises (life.mjs policy rec, the server's Trait roll with each hero's pity where the server seeds a new hero: life.mjs
//         newHeroRoll), LIVES seeded lives each to HORIZON hunted hours a hero: the MEAN hunted hours a hero takes to its first Rare,
//         held to FIRST_HOURS [3.5, 5] x [0.75, 1.25].
//         HOW IT IS READ (fix/v0311-first-rare-ci, 2026-12-14): the engine plays every kill and calls the real roller
//         (src/core/trait-roll.js rollKillFor) with the kill's real chance; the life watches each hero's Rare pity row as the roller
//         writes it (the miss adds round(p0 x PITY_UNIT): the kill's p0, exactly) and keeps the row on its no-find path (a find's reset to
//         0 is replaced by the miss's step, so the stream past a find is still the stream a hero that has not found one sees). Each
//         kill then gives the real hazard pityChance(p, owed) (src/core/personal-loot.js), and a hero's survival S(t) = the product of
//         (1 - hazard) over its kills to t: the probability it has found no Rare by t. The mean is the integral of S, to HORIZON from the
//         kills played and past it by playing the last chunk's kill rate and step on (the real pityChance and pityAfter, pity growing)
//         until S < 1e-6. That is the old estimator (hours to the first find, over seeded dice) with the dice integrated out exactly
//         instead of drawn, so its only noise is the kill stream's from life to life.
//         THE STANDARD ERROR, measured 2026-12-14 on 8 lives played to Level 24 (about 27 h): a hero's first Rare has a spread of about
//         6 h (S at 8.5 h about 0.4, at 20 h about 0.07), so the old 16 lives x 4 drawn heroes read the mean to about 6/sqrt(64) = 0.75 h,
//         2.7 SE from the band's low edge (6 h) at 8.05 h. Integrated, the 8 lives read 8.45-8.74 h: a life-to-life SD of 0.09 h, so
//         LIVES = 2 reads the mean to about 0.07 h, over 30 SE inside the band on either side. The tail past HORIZON = 14 h (S(14) about
//         0.19) read by the last chunk played on was within 0.11 h of the same lives played to Level 24 (at 12 h within 0.1 h; at 10 h,
//         the first hour on a new ground, 1.9 h over: so the horizon sits clear of the Glade's first hours).
//   FR-2  THE LONG RUN: the real roller (src/core/trait-roll.js traitSwing / rollKillFor) at each newcomer ground's reference hold (depth
//         x1), four heroes at the ground's reference kills a head an hour, each starting as a new hero: the mean hunted hours between a
//         hero's finds after its first, held to LONG_HOURS (8) x [0.8, 1.2] on each ground
//   FR-3  THE SERVER'S TWIN: supabase/migrations/1409-first-rare-hours.sql seeds hero_pity 'rare' at freshPity().rare, after insert on
//         player_state, never over a row already there, and seeds no Very Rare
//
//   node tests/first-rare.mjs             the guard (LIVES lives in parallel child processes: about 40 s on 2 cores free)
//   node tests/first-rare.mjs --mutate    each planted drift turns its own line red: ONE baseline, and each mutant runs only its own arm
//                                         (an FR-1 mutant one life, in the same pool as the baseline's; FR-2 the roller; FR-3 the text)
//   --jobs N                              at most N child processes (measuring a smaller runner)
//
// mutant-anchors: src/data/first-rare.js, src/data/party.js, src/data/drop-hours.js, supabase/migrations/1409-first-rare-hours.sql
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
export const FIRST_HOURS = Object.freeze([3.5, 5]);
export const FIRST_TOL = 0.25;
export const LONG_TOL = 0.2;
/* the long-run Rare the designer holds (2026-12-12 and 2026-12-13): one in 8 hunted hours a hero at depth 1 (the drops redesign, 2026-12-20; 15 at the reference before it). A constant, not read
   from drop-hours.js, so a moved dial is red here (the FR-2 mutant) */
export const LONG_HOURS = 8;
/* the standard-error argument for both is in the header (FR-1) */
export const LIVES = 2;
export const HORIZON = 14;
export const TO_LEVEL = 24;
/* a life also ends when every hero's survival is under this: its tail past the horizon is then under 1e-4 x the hours of one find */
const DONE_S = 1e-4;
const MIGRATION = 'supabase/migrations/1409-first-rare-hours.sql';
const LONG_GROUNDS = Object.freeze(['mill_cellar', 'meadowbrook_thicket', 'wickstead', 'mosslight_glade']);
const LONG_HERO_HOURS = 2400;

const imp = (root, p) => import(pathToFileURL(join(root, p)).href);

/* ── one life (the child process): { heroes: [{ hours, E, S, tail }] }: E the integral of the hero's survival over the hours it hunted,
   S its survival at the end, tail the integral past it (the last chunk played on) ── */
async function oneLife(root, seed) {
  const { playLife, newHeroRoll } = await imp(root, 'tools/balance-sim/life.mjs');
  const { LEVEL_PACE } = await imp(root, 'src/data/core-model.js');
  const { RECRUITS } = await imp(root, 'src/data/recruits.js');
  const { pityChance, pityAfter } = await imp(root, 'src/core/personal-loot.js');
  const { PERSONAL_LOOT, PITY_UNIT } = await imp(root, 'src/data/party.js');
  const { GEAR_STEPS } = await imp(root, 'src/data/gear-steps.js');
  /* the hazard below is pity's (rollKillFor: pityChance when the rarity's pity is on); a Rare rolled without pity is another formula */
  if (GEAR_STEPS.pity.rare !== true) throw new Error('first-rare: GEAR_STEPS.pity.rare is off, so pityChance is not the Rare\'s hazard');
  const NP = LEVEL_PACE.newPlayer, td = await newHeroRoll(root);
  /* each hero's Rare row, watched: every write the roller makes is one kill's roll ([owed before, the miss's step]); a find's reset is
     replaced by the miss's step (the last one seen: a find is one kill in thousands) so the row stays on the no-find path */
  const seeded = td.pity, kills = {}, last = {}, rows = {};
  td.pity = new Proxy({}, { get: (t, key) => {
    if (typeof key !== 'string') return t[key];
    if (!rows[key]) {
      kills[key] = [];
      rows[key] = new Proxy({ ...seeded[key] }, { set: (o, rarity, v) => {
        if (rarity !== 'rare') { o[rarity] = v; return true; }
        const before = o.rare;
        const step = v === 0 && before > 0 ? (last[key] ?? 0) : v - before;
        last[key] = step; kills[key].push([before, step]); o.rare = before + step;
        return true;
      } });
    }
    return rows[key];
  } });
  const pOf = (step) => (step / PITY_UNIT) * 1000 / PERSONAL_LOOT.pityBasePm;
  const party = [...NP.party], hours = party.map(() => 0), S = party.map(() => 1), E = party.map(() => 0), rate = party.map(() => null);
  const keyOf = (s) => Object.keys(kills).find((k) => parseInt(k, 10) === s);
  await playLife({ party, policy: 'rec', to: TO_LEVEL, maxHours: HORIZON + 4, risk: NP.risk, recruits: NP.recruits ? RECRUITS : null, seedBase: 91000 + seed * 1000, traitDrops: td,
    onChunk: ({ m, levels }) => {
      const h = m.party.hours;
      for (let s = 0; s < levels.length; s++) {
        const key = keyOf(s), ks = key ? kills[key].splice(0) : [], n = ks.length;
        /* the chunk's kills spread evenly over its hours */
        let t = 0;
        ks.forEach(([before, step], i) => { const tk = ((i + 0.5) / n) * h; E[s] += S[s] * (tk - t); t = tk; S[s] *= 1 - pityChance(pOf(step), before); });
        E[s] += S[s] * (h - t); hours[s] += h;
        rate[s] = { perH: n / h, step: n ? Math.round(ks.reduce((a, k) => a + k[1], 0) / n) : 0, owed: key ? rows[key].rare : 0 };
      }
    },
    stop: () => hours.every((x) => x >= HORIZON) || S.every((x) => x < DONE_S) });
  /* past the life: the last chunk's kill rate and step played on, pity growing, until survival is under 1e-6 */
  const tail = party.map((_, s) => {
    const r = rate[s];
    if (S[s] < 1e-6) return 0;
    if (!r || !(r.perH > 0) || !(r.step > 0)) return Infinity;
    let sv = S[s], owed = r.owed, T = 0;
    const dt = 1 / r.perH, p = pOf(r.step);
    for (let i = 0; i < 5e6 && sv >= 1e-6; i++) { T += sv * dt; sv *= 1 - pityChance(p, owed); owed = pityAfter(owed, p, false); }
    return sv >= 1e-6 ? Infinity : T;
  });
  return { heroes: party.map((_, s) => ({ hours: hours[s], E: E[s], S: S[s], tail: tail[s] })) };
}

/* the lives: jobs [{ root, seed }], in child processes, at most `width` at once */
function lives(jobs, width) {
  const out = new Array(jobs.length);
  let next = 0;
  const run = () => {
    if (next >= jobs.length) return Promise.resolve();
    const i = next++, { root, seed } = jobs[i];
    return new Promise((res, rej) => {
      const ch = spawn(process.execPath, [SELF, '--life', String(seed), '--root', root], { stdio: ['ignore', 'pipe', 'inherit'] });
      let buf = '';
      ch.stdout.on('data', (d) => { buf += d; });
      ch.on('close', (code) => {
        if (code !== 0) return rej(new Error('life ' + seed + ' on ' + root + ' exited ' + code));
        try { out[i] = JSON.parse(buf.trim().split('\n').pop()); } catch (e) { return rej(e); }
        res();
      });
    }).then(run);
  };
  return Promise.all(Array.from({ length: Math.max(1, Math.min(width, jobs.length)) }, run)).then(() => out);
}

/** FR-1's read: { perFirst (the mean hunted hours to a hero's first Rare), found (heroes expected to have found one by the end of the
    hours played), heroes, tailShare (the share of the mean read past the hours played) }. Pure. */
export function firstOf(ls) {
  let H = 0, tail = 0, found = 0, heroes = 0;
  for (const l of ls) for (const h of l.heroes) { heroes++; found += 1 - h.S; H += h.E + h.tail; tail += h.tail; }
  return { perFirst: heroes ? H / heroes : Infinity, found, heroes, tailShare: H > 0 ? tail / H : 0 };
}
/** FR-1's verdicts. Pure. */
export function judgeFirst(r) {
  const lo = FIRST_HOURS[0] * (1 - FIRST_TOL), hi = FIRST_HOURS[1] * (1 + FIRST_TOL);
  return r.perFirst >= lo && r.perFirst <= hi ? []
    : [`FR-1: a new hero's first Rare at ${r.perFirst.toFixed(2)} hunted hours (${r.found.toFixed(1)} of ${r.heroes} heroes expected to have found one by ${HORIZON} h), held to ${lo}-${hi} h`];
}
const firstLine = (r, n) => `  first Rare: ${r.perFirst.toFixed(2)} hunted hours a hero, the mean over the roller's dice (${n} lives, ${r.heroes} heroes; ${r.found.toFixed(1)} expected to have found one by ${HORIZON} h; ${(100 * r.tailShare).toFixed(0)}% of the mean past it)`;

/* ── FR-2: the long run on the real roller ── */
async function longRun(root) {
  const TR = await imp(root, 'src/core/trait-roll.js');
  const DR = await imp(root, 'src/core/drop-rate.js');
  const D = await imp(root, 'src/data/danger.js');
  const RNG = await imp(root, 'src/core/rng.js');
  const PL = await imp(root, 'src/core/first-rare.js');
  const { HUNT_GROUNDS } = await imp(root, 'src/data/hunt-grounds.js');
  const want = LONG_HOURS, out = [], seen = [];
  for (const id of LONG_GROUNDS) {
    const g = HUNT_GROUNDS[id], step = D.DANGER_GROUNDS[id].floorStep, k = DR.killsHeadHour(g);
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
    if (!(h >= want * (1 - LONG_TOL) && h <= want * (1 + LONG_TOL))) out.push(`FR-2: ${id} at depth 1 finds a Rare every ${h.toFixed(2)} hunted hours after the first, held to ${want} x [${1 - LONG_TOL}, ${1 + LONG_TOL}]`);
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

const MUTANTS = [
  { line: 'FR-1', what: 'no first-Rare start (a new hero at no pity)', edits: [['src/data/first-rare.js', '{ owedPm: 350 }', '{ owedPm: 0 }']], migr: ['350000000', '0'] },
  { line: 'FR-1', what: 'a first-Rare start of eight finds (the first Rare in the first hour)', edits: [['src/data/first-rare.js', '{ owedPm: 350 }', '{ owedPm: 8000 }']], migr: ['350000000', '8000000000'] },
  { line: 'FR-2', what: 'the Rare one in 14 hours (drop-hours.js)', edits: [['src/data/drop-hours.js', 'rare: Object.freeze({ everyHours: 8,', 'rare: Object.freeze({ everyHours: 14,']] },
  { line: 'FR-2', what: 'pity\'s base share at 600 (the long-run rate over the stated one)', edits: [['src/data/party.js', 'pityBasePm: 341,', 'pityBasePm: 600,']] },
  { line: 'FR-3', what: 'the server seeds another start than the data', edits: [[MIGRATION, "'rare', 350000000)", "'rare', 500000000)"]] },
  { line: 'FR-3', what: 'the server seed overwrites a found hero\'s pity', edits: [[MIGRATION, 'on conflict (user_id, slot, rarity) do nothing;', 'on conflict (user_id, slot, rarity) do update set misses = excluded.misses;']] },
];
/* an FR-1 mutant's lives: one is enough, the drifts read under 2 h and 16 h against a band of 2.6-6.25 h and a life-to-life SD of 0.09 h */
const MUTANT_LIVES = 1;
const TREES = ['tools/balance-sim', 'tools/lib', 'tests/hunt-core/fixtures', 'tests/_is-main.mjs', 'supabase/functions/hr-accrue', 'src/shell', 'src/session', 'src/render', 'supabase/migrations/1409-first-rare-hours.sql'];

async function main() {
  const argv = process.argv, arg = (k) => { const i = argv.indexOf(k); return i > 0 ? argv[i + 1] : null; };
  if (argv.includes('--life')) { console.log(JSON.stringify(await oneLife(arg('--root') || ROOT, Number(arg('--life'))))); return 0; }
  const width = Math.max(1, Number(arg('--jobs')) || cpus().length);
  const seeds = (root, n) => Array.from({ length: n }, (_, seed) => ({ root, seed }));
  if (argv.includes('--mutate')) {
    const { plant } = await import('./hunt-core/fixtures/h1.js');
    /* the FR-1 mutants' lives go in one pool with the baseline's; FR-2 and FR-3 run here meanwhile */
    const one = MUTANTS.map((m) => {
      /* a first-Rare mutant keeps the server's twin in step, so only its own line reads it */
      const edits = m.migr ? [...m.edits, [MIGRATION, "'rare', " + m.migr[0] + ')', "'rare', " + m.migr[1] + ')']] : m.edits;
      return { m, edits, p: m.line === 'FR-1' ? plant(edits, TREES) : null };
    });
    try {
      const jobs = [...seeds(ROOT, LIVES), ...one.filter((x) => x.p).flatMap((x) => seeds(x.p.root, MUTANT_LIVES))];
      const pool = lives(jobs, width);
      pool.catch(() => {});
      const baseRed = [...(await longRun(ROOT)), ...(await twin(ROOT))];
      for (const x of one) {
        if (x.p) continue;
        const p = plant(x.edits, TREES);
        try { x.red = x.m.line === 'FR-2' ? await longRun(p.root) : await twin(p.root); } finally { p.done(); }
      }
      const ls = await pool;
      const base = firstOf(ls.slice(0, LIVES));
      console.log(firstLine(base, LIVES));
      baseRed.unshift(...judgeFirst(base));
      if (baseRed.length) { console.error('first-rare --mutate: the shipped game is already red:\n  ' + baseRed.join('\n  ')); return 1; }
      let at = LIVES;
      for (const x of one) if (x.p) { x.red = judgeFirst(firstOf(ls.slice(at, at + MUTANT_LIVES))); at += MUTANT_LIVES; }
      let miss = 0;
      for (const { m, red } of one) {
        const hit = red.filter((s) => s.startsWith(m.line + ':'));
        console.log(`  ${hit.length ? 'ok  ' : 'MISS'} ${m.line} ${m.what}${hit.length ? ' (' + hit[0] + ')' : ''}`);
        if (!hit.length) miss++;
      }
      console.log(miss ? `first-rare --mutate: ${miss} drift(s) not caught` : `first-rare --mutate: all ${MUTANTS.length} drifts caught`);
      return miss ? 1 : 0;
    } finally { for (const x of one) if (x.p) x.p.done(); }
  }
  const pool = lives(seeds(ROOT, LIVES), width);
  pool.catch(() => {});
  const red = [...(await longRun(ROOT)), ...(await twin(ROOT))];
  const r = firstOf(await pool);
  console.log(firstLine(r, LIVES));
  red.unshift(...judgeFirst(r));
  if (red.length) { for (const x of red) console.error('✗ ' + x); return 1; }
  console.log(`first-rare: green (a new hero's first Rare inside ${FIRST_HOURS.join('-')} h x [${1 - FIRST_TOL}, ${1 + FIRST_TOL}], the long run inside ${LONG_HOURS} h x [${1 - LONG_TOL}, ${1 + LONG_TOL}], the server's seed the twin)`);
  return 0;
}

if (isMain(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error('first-rare: HARNESS — ' + (e && e.stack ? e.stack : e)); process.exit(2); });
