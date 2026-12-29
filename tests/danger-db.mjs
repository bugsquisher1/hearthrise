#!/usr/bin/env node
// tests/danger-db.mjs — THE DANGER SCALE IS THE SERVER'S (1056-danger-scale.sql, lane/v1-climb wave 1; CLAUDE.md §1, §4 both paths).
//
//   node tests/danger-db.mjs            the guard
//   node tests/danger-db.mjs --mutate   the proof: each SQL mutant turns it red
//
// THE MEASURE: the replayed chain (PGlite), the shipped world tick and the viewed hello (tools/settle-cost.mjs), the real engine.
//   DZ-1 BOTH PATHS: a Level 60 four on Muster Barrows whose leader's plan names Steady, each of whom last held step 20 there (it opens
//        at the ground as built and climbs): browser closed (the tick's `fire` door) and hunt viewed (index.ts's hello, the `viewed` door) from
//        one anchor. The instance froze steady at 20 - start_margin (0),
//        every window landed (no refusal), the stored world plays the scale (a stance, a step past the start a window's stored world climbed
//        to, and back at or under the start only by a fall its report names), the two doors store the same world and pay the
//        same Level XP, and every kill paid the scale's share of the hero's own Level (src/core/hunt/danger.js levelShareXp) at a step the
//        window could stand at, never its row's XP.
//   DZ-2 THE SECTION: a reload's `danger` section names the frozen stance, the start and the stored world's step (the server's numbers),
//        after the last window and after every window whose world stood off the start (control: at least one did).
//   DZ-3 THE END: the session ends with the world's stance and step stamped on its row, and the hero's held step on the ground is that step.
//   DZ-4 A FOUR: the leader's stance is the party's, and the party opens a margin under its LOWEST held step (a weaker hero sets the start).
//   DZ-5 THE DEFAULT (1057-danger-falls.sql, the Coordinator's R2 add-on; 02 package 8): the same hero whose plan names NO stance, and sends no
//        verb, plays the catalogue's default (src/data/danger.js DEFAULT_RISK, Steady) on Muster, browser closed and hunt viewed: the
//        instance froze it, every window landed, and the two doors store the same world on the scale. (A ground off the scale freezes nothing:
//        1057's §7 f, and 1056's §6 i.)
//   DZ-6 THE FALLS, BOTH PATHS (R2, 1057-danger-falls.sql): a four with no stance that last held step 760 (far past its edge) opens at 740, played
//        at Muster's band top 710 (lane/r10: no step past the top), and
//        falls back. Browser closed in twelve 90 s windows and hunt viewed in twenty-five 45 s windows (each door warms one window first: 1,170 s), to the same instant (lane/stage3-pipeline: under the amount
//        pipeline the steel four fell 11 times in the old 270 s, so report_falls_max's cap went unexercised; 360 s; lane/nk1-fallback-wounds: a fall
//        back keeps the pack's wounds, so the four fell 11 times in 450 s, and the doors ran 630 s; claude/project-thread-b3aj5x 2026-12-23: Stand Fast on the
//        shield's bar, 9 times in 630 s, so a lighter four (GEAR_FALLS) and doors that run 1,170 s): every seat's session stores the SAME
//        report `falls` and `deep` on both doors (the engine names each fall's hero by seat and its monster; the server folds them), byte for
//        byte; there are falls (control), more than report_falls_max of them made and the last report_falls_max kept (control: the first,
//        from the start, is gone), each a seat of the four and a monster of the ground, the deepest step the start; and the `hunt` section
//        names each fall's hero by the character that held the seat.
//        THE LEDGER (19-power-ledger L7, folded into 1057 while staged): the same doors store the same `heal` (the company's healing by
//        source), `took` (its damage taken by seat) and `sup` (each hero's store bill and time by step bucket), byte for byte; the first two
//        alike on every seat, every seat's time adds to the hours hunted, and the `hunt` section names each seat that took damage.
//   DZ-7 LONG WINDOWS, THEN A SHORT ONE, BOTH PATHS (lane/danger-bound-fix): a four that climbs fast (the rune kit) settles three windows
//        of the settle's longest span, then one of a single swing, browser closed (the tick) and hunt viewed (the hello; the short window at
//        a switch's collect floor): every window lands with no refusal, because each settle proves the world IT carries against ITS OWN
//        window's climb (hr_hunt_apply_instance, hr_danger_prove). Control: the last long window climbed past the short one's budget.
//   DZ-8 THE FIRST HUNT OPENS AT THE FLOOR, BOTH PATHS (1105-first-hunt-floor.sql; 12-targets.md 3.1 and C-8): a Level 60 who never held a
//        step on Muster Barrows, with no stance, opens at the band's floor (src/data/danger.js DANGER_GROUNDS floorStep), not step 0,
//        browser closed and hunt viewed: the instance froze the default stance there, every window landed, the engine played from it
//        (the report's deepest step is at least the floor) and the two doors store the same world. A four with one such hero opens at
//        the floor under the others' held starts; a four whose weakest hero saved a depth under the floor keeps it (a margin under,
//        never raised to the floor). Control: the floor is past the start margin, so it is neither step 0 nor a held start.
//   DZ-9 A HUNT OPEN AT THE DEPTH LIMIT'S APPLY (1929-depth-limit.sql) keeps the ground's top as its limit (openAtTheApply).
//   DZ-10 A HERO KEEPS THE DEPTH ITS HUNT ENDED AT, BOTH PATHS (1947-depth-at-the-end.sql): never the one the save before stored. A four falls back seconds
//        before its stamina runs out: every seat's row and held step read what the same hunt, left open, stands at in that instant. A hero that leaves alone
//        between two falls of one window keeps the step between them, not the window's end. A hero that dies on Bold while the others hunt on keeps the step it
//        died at, not the one before its last fall and not the drop the death cost the others, and its record of deaths names that death. Controls: the save
//        before stood at another step each time, and the others' hunt went on from the drop.
//   DZ-11 A FULL PARTY OPENS WHERE IT LAST STOOD TOGETHER, BOTH PATHS (1995-full-party-start.sql; owner 2026-12-24): four that held 600 when the first
//        of them died, the other three falling to 540 before they went home, open at 580 and not at 520, browser closed and hunt viewed: the
//        instance froze it, every window landed, the engine played from it and the two doors store the same world. Then one of them leaves a
//        hunt, the others end it far shallower: the section says where the four open (a margin under the step the leaver's end stamped), and the
//        leader's own Start opens them there.
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { decodeStored } from '../src/core/hunt/world-state.js';
import { DANGER, CLIMB, DEFAULT_RISK, DANGER_GROUNDS, DEPTH_LIMIT } from '../src/data/danger.js';
import { HUNT_REPORT } from '../src/data/hunt-report.js';
import { levelShareXp, deepestStep } from '../src/core/hunt/danger.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const WINDOWS = 3;
const MUSTER = 'muster_barrows';
/* the step the hero last held there: shallow enough that a Level 60 climbs inside the guard's windows (the section and the climb bound read a moved step) */
const HELD = 20;
/* Item Level 30 steel under Muster's gearLevel 60 (src/data/danger.js): the power step (lane/r9, the gear table's gear part) is live, well
   under the ground (half its slots empty), so DZ-1 to DZ-6's both-path checks hold with it in play. DZ-6 wears it too (lane/dz1-fix): at the
   band top (710, lane/r10) under the one-sided gear weight (lane/econ-levers) it falls back 19 times in its windows and never dies, where
   lane/r9's rune kit held after 9 and left report_falls_max's cap unexercised. (lane/r9 moved DZ-6 to rune because steel died in its first
   pull at 740 under the two-sided weight; DZ-6's controls name either drift.) */
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
/* DZ-6's four, one metal lower in helm and body: with each weapon type's own abilities (Stand Fast on the shield's bar, 2026-12-23) the steel four fell 9
   times in 630 s and exactly 12 in 990 s, so report_falls_max's cap went unexercised again; and with no Talents learned (1946-talent-roads.sql):
   with a Level 60 hero's own the four fall twice. With a combat skill worth 2 steps a level (2026-12-24) they fall 12 times in 1,170 s and
   the 13th comes 1,255 s in, so both doors play 1,350 s.
   Off-tanks group enemies beside the tank (2026-12-26): they fell 12 times in all of it, so the legs are iron as well.
   Each hero's own Armor Expertise (3195, 2026-12-26) spares them a fall, and with the late grounds' monster Health (LATE_HEALTH) the 13th
   comes after 1,980 s, so both doors play 2,250 s.
   With stronger Tempering and the packs round their rooms (2026-12-27) they fell 11 times in it, so the boots and the sword are iron as well: the 13th comes 1,747 s in */
const GEAR_FALLS = Object.freeze({ ...GEAR, helmet: 'iron_helm', body: 'iron_platebody', pants: 'iron_platelegs', boots: 'iron_boots', weapon: 'iron_sword' });
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };

/* The plan and the held steps, through the real verb, inside prepare's fixture transaction. */
const LIMIT = 60;
const planWith = (risk, held, talents) => async ({ db, uids, asUser, one: q, idem: id }) => {
  if (!talents) {
    await db.query('update public.player_state set talent_auto = false where user_id = any($1::uuid[]) and slot = 0', [uids]);
    await db.query('delete from public.hero_talents where user_id = any($1::uuid[]) and slot = 0', [uids]);
  }
  for (const [i, uid] of uids.entries()) {
    if (held[i] !== undefined) {
      await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, $3) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER, held[i]]);
    }
  }
  if (risk) {
    await asUser(uids[0]);
    /* a hunt that can kill is one with a Depth Limit past the last safe Depth (3600-one-depth-rule.sql) */
    const r = risk === 'bold' ? await q(db, 'select public.hr_hunt_depth_limit_set(0, $1, $2::uuid)', [LIMIT, id()]) : await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', [risk, id()]);
    if (!r || r.ok !== true) throw new Error('the stance was refused: ' + JSON.stringify(r).slice(0, 200));
  }
};

async function door(db, which, o = {}) {
  /* `o.seq`: the window ends to settle after the warm one, in units of windowMs from the hunt's start (default 2..windows+1, every
     window one windowMs long), each an end or [end, the viewed hello's options for that window]; `o.warm`: the warm window's options.
     DZ-7 skips ends to settle long windows, then a short one. */
  const seq = (o.seq || Array.from({ length: o.windows || WINDOWS }, (_, i) => i + 2)).map((s) => (Array.isArray(s) ? s : [s, undefined]));
  const windows = Math.max(...seq.map(([w]) => w)) - 1;
  const run = await prepare({ heroes: o.heroes || 1, windows, ...(o.windowMs ? { windowMs: o.windowMs } : {}), hunt: MUSTER, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: o.gear || GEAR,
    beforeEnter: async (x) => { await planWith(o.risk === undefined ? 'steady' : o.risk, o.held || [HELD], o.talents !== false)(x); if (o.before) await o.before(x); } });
  if (o.entered) await o.entered(db);
  /* the step each window's stored world stands at (the server's row after the commit), so a check reads the climb, not one window's end;
     `o.each(db, world)` reads the server after each window (DZ-2's section); `o.trace` collects the same steps where a refused window
     throws before this returns (DZ-7) */
  const steps = o.trace || [];
  const stored = async () => {
    const t = await one(db, 'select world::text from public.hunt_instances where hunt_id = $1', [MUSTER]);
    const w = t ? decodeStored(JSON.parse(t)) : null;
    steps.push(w && Number.isInteger(w.danger) ? w.danger : null);
    if (o.each) await o.each(db, w);
  };
  await run.warm(o.warm);
  await stored();
  for (const [w, so] of seq) { await run.step(w, so); await stored(); }
  const row = (await db.query(`select i.id, i.risk, i.danger, i.danger_top, i.refusals, i.world::text as world, s.user_id, s.id as sid,
        t.report->'falls' as falls, t.report->'deep' as deep
      from public.hunt_instances i join public.hunt_sessions s on s.instance_id = i.id left join public.hunt_session_tally t on t.session_id = s.id
      where i.hunt_id = $1 order by s.entered_at, s.user_id limit 1`, [MUSTER])).rows[0];
  const xp = Number(await one(db, 'select level_xp - public.hr_char_xp_for_level(60) from public.player_state where user_id = $1 and slot = 0', [row.user_id]));
  const kills = Number(await one(db, `select coalesce(sum((l.meta->>'kills')::numeric), 0) from public.player_ledger l join public.hunt_sessions s on s.id = l.session_id
      where s.user_id = $1 and jsonb_typeof(l.meta->'kills') = 'number'`, [row.user_id]));
  const rowXpMax = Number(await one(db, `select max(b.xp_max) from public.hr_hunt_kill_bounds b join public.hr_hunt_ground_spawns sp on sp.monster_id = b.monster_id where sp.hunt_id = $1`, [MUSTER]));
  const headroom = Number(await one(db, `select public.hr_hunt_limit('value_headroom')`));
  return { ...row, steps, xp, kills, rowXpMax, headroom, db };
}

async function bothPaths(boot) {
  const problems = [];
  const start = HELD - DANGER.startMargin;
  /* DZ-2 reads a reload's section after each window whose stored world stands OFF the start: there the world's step and the plan's differ,
     whatever window the trajectory ends on (lane/dz1-fix: a run that falls back to its start by the last window hid a section that read
     the plan's step) */
  const sections = [];
  const eachSection = async (db, w) => {
    if (!w || !Number.isInteger(w.danger) || w.danger === start) return;
    const uid = await one(db, 'select user_id from public.hunt_sessions where hunt_id = $1 order by entered_at, user_id limit 1', [MUSTER]);
    sections.push({ sec: (await one(db, 'select public.hr_state_of($1::uuid, 0)', [uid])).danger, risk: w.risk, step: w.danger });
  };
  const closed = await door((await boot()).db, 'fire', { heroes: 4, held: [HELD, HELD, HELD, HELD] });
  const viewed = await door((await boot()).db, 'viewed', { heroes: 4, held: [HELD, HELD, HELD, HELD], each: eachSection });
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
    if (r.risk !== 'steady' || r.danger !== start) problems.push('DZ-1 ' + name + ': the instance froze ' + r.risk + ' at ' + r.danger + ', want steady at ' + start);
    if (Number(r.refusals) !== 0) problems.push('DZ-1 ' + name + ': ' + r.refusals + ' window(s) refused');
    const w = r.world ? decodeStored(JSON.parse(r.world)) : null;
    /* the scale: a stance, a step past the start some window's stored world climbed to, and a world back at or under its start only by a
       fall its report names (lane/dz1-fix: an honest Steady fall back of CLIMB.fallSteps from a shallow climb lands on the start of 0,
       which one window's end alone cannot tell from a world that never climbed) */
    const falls = Array.isArray(r.falls) ? r.falls : [];
    const climbed = r.steps.every((s) => Number.isInteger(s) && s >= 0 && s <= DANGER.stepMax) && Math.max(...r.steps) > start;
    const fellBack = Number.isInteger(w && w.danger) && falls.some((f) => Number.isInteger(f.to) && f.to <= w.danger && f.from > f.to);
    if (!w || !['steady', 'careful'].includes(w.risk) || !climbed || !(Number.isInteger(w.danger) && (w.danger > start || fellBack))) {
      problems.push('DZ-1 ' + name + ': the stored world plays ' + JSON.stringify(w && { risk: w.risk, danger: w.danger }) + ' (window steps ' + JSON.stringify(r.steps)
        + ', falls ' + JSON.stringify(falls.map((f) => [f.from, f.to])) + '), not the scale');
    }
    if (!(r.xp > 0)) problems.push('DZ-1 ' + name + ': no Level XP was paid');
    /* a kill pays each hero its share over the heroes there (one to four), at a step between the deepest fall and the most it can climb */
    const g = HUNT_GROUNDS[MUSTER], lo = Math.floor(levelShareXp(60, Math.max(0, start - CLIMB.deathSteps - CLIMB.fallSteps), g) / 4);
    const hi = Math.ceil(levelShareXp(60, start + CLIMB.climbMax * r.kills, g));
    if (!(r.kills > 0) || r.xp < r.kills * lo || r.xp > r.kills * hi) problems.push('DZ-1 ' + name + ': ' + r.xp + ' Level XP over ' + r.kills + ' kills, not the scale\'s share of Level 60 a kill over one to four heroes (' + lo + '..' + hi + ')');
  }
  if (closed.world !== viewed.world) problems.push('DZ-1 the two doors stored different worlds');
  if (closed.xp !== viewed.xp) problems.push('DZ-1 browser closed pays ' + closed.xp + ' Level XP, hunt viewed ' + viewed.xp);
  /* DZ-2 the section, on the viewed door's db (its hunt still open): after the last window, and after each window that stood off the start */
  const sec = (await one(viewed.db, 'select public.hr_state_of($1::uuid, 0)', [viewed.user_id])).danger;
  const w = decodeStored(JSON.parse(viewed.world));
  const sectionWrong = (s, risk, step) => !s || s.risk !== 'steady' || !s.playing || s.playing.from !== 'steady' || s.playing.start !== start
    || s.playing.step !== step || s.playing.risk !== risk;
  if (sectionWrong(sec, w.risk, w.danger)) problems.push('DZ-2 a reload reads ' + JSON.stringify(sec) + ', the world stands at ' + w.risk + ' ' + w.danger);
  if (!sections.length) problems.push('DZ-2 CONTROL: no window\'s stored world stood off the start ' + start + ' (steps ' + JSON.stringify(viewed.steps) + '), so the section\'s step cannot tell the world from the plan');
  for (const x of sections) if (sectionWrong(x.sec, x.risk, x.step)) problems.push('DZ-2 a reload mid-hunt reads ' + JSON.stringify(x.sec) + ', the world stood at ' + x.risk + ' ' + x.step);
  /* DZ-3 the end */
  await viewed.db.query("select public.hr_hunt_close($1, 'left', now(), true)", [viewed.sid]);
  const end = (await viewed.db.query('select s.risk_end, s.danger_end, d.danger_held from public.hunt_sessions s left join public.hunt_density d on d.user_id = s.user_id and d.slot = s.slot and d.hunt_id = s.hunt_id where s.id = $1', [viewed.sid])).rows[0];
  if (!end || end.risk_end !== w.risk || end.danger_end !== w.danger || end.danger_held !== w.danger) problems.push('DZ-3 the end stamped ' + JSON.stringify(end) + ', the world stood at ' + w.risk + ' ' + w.danger);
  return problems;
}

async function aFour(boot) {
  const r = await door((await boot()).db, 'fire', { heroes: 4, held: [400, 300, 500, 450] });
  const problems = [];
  if (r.risk !== 'steady' || r.danger !== 300 - DANGER.startMargin) problems.push('DZ-4 the four froze ' + r.risk + ' at ' + r.danger + ', want steady at ' + (300 - DANGER.startMargin) + ' (its lowest held step less the margin)');
  if (Number(r.refusals) !== 0) problems.push('DZ-4 ' + r.refusals + ' window(s) refused');
  return problems;
}

async function byDefault(boot) {
  const problems = [];
  const closed = await door((await boot()).db, 'fire', { risk: null });
  const viewed = await door((await boot()).db, 'viewed', { risk: null });
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
    const w = r.world ? decodeStored(JSON.parse(r.world)) : null;
    if (r.risk !== DEFAULT_RISK || r.danger !== HELD - DANGER.startMargin) problems.push('DZ-5 ' + name + ': a plan with no stance froze ' + r.risk + ' at ' + r.danger + ', not the default ' + DEFAULT_RISK + ' at ' + (HELD - DANGER.startMargin));
    if (Number(r.refusals) !== 0) problems.push('DZ-5 ' + name + ': ' + r.refusals + ' window(s) refused');
    if (!w || !w.risk) problems.push('DZ-5 ' + name + ': the stored world plays ' + JSON.stringify(w && w.risk) + ', not the scale');
  }
  if (closed.world !== viewed.world) problems.push('DZ-5 the two doors stored different worlds');
  return problems;
}

/* DZ-6: each seat's stored report, its `falls` and `deep` and the ledger's `heal`, `took`, `sup`, on one door */
async function fallsOf(db) {
  return (await db.query(`select s.seat, s.id, t.report->'falls' as falls, t.report->'deep' as deep, t.report->'heal' as heal,
      t.report->'took' as took, t.report->'sup' as sup from public.hunt_sessions s
      join public.hunt_session_tally t on t.session_id = s.id where s.hunt_id = $1 order by s.seat`, [MUSTER])).rows;
}
async function fallsBothPaths(boot) {
  const problems = [];
  const DEEP = 760, START = DEEP - DANGER.startMargin;
  /* (lane/r10) a start held past the band's top plays AT the top (src/core/hunt/danger.js stepOn): the deepest step the four stood at */
  const PLAYED = Math.min(START, deepestStep({ id: MUSTER }, DEFAULT_RISK, null));
  const closed = await door((await boot()).db, 'fire', { heroes: 4, risk: null, held: [DEEP, DEEP, DEEP, DEEP], gear: GEAR_FALLS, talents: false, windows: 24, windowMs: 90000 });
  const viewed = await door((await boot()).db, 'viewed', { heroes: 4, risk: null, held: [DEEP, DEEP, DEEP, DEEP], gear: GEAR_FALLS, talents: false, windows: 49, windowMs: 45000 });
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) if (Number(r.refusals) !== 0) problems.push('DZ-6 ' + name + ': ' + r.refusals + ' window(s) refused');
  const a = await fallsOf(closed.db), b = await fallsOf(viewed.db);
  const canon = (rows) => JSON.stringify(rows.map((x) => [x.seat, x.falls, x.deep, x.heal, x.took, x.sup]));
  if (canon(a) !== canon(b)) problems.push('DZ-6 the browser closed stored ' + canon(a).slice(0, 300) + '\n      the hunt viewed ' + canon(b).slice(0, 300));
  const monsters = new Set((await closed.db.query('select monster_id from public.hr_hunt_ground_spawns where hunt_id = $1', [MUSTER])).rows.map((x) => x.monster_id));
  if (a.length !== 4) problems.push('DZ-6 CONTROL: ' + a.length + ' seats hold a report');
  for (const x of a) {
    const falls = Array.isArray(x.falls) ? x.falls : [];
    if (!falls.length) { problems.push('DZ-6 CONTROL: seat ' + x.seat + ' stored no fall back from step ' + START); continue; }
    if (falls.length > HUNT_REPORT.fallsMax) problems.push('DZ-6 seat ' + x.seat + ' stored ' + falls.length + ' falls, past ' + HUNT_REPORT.fallsMax);
    /* the first fall is from the step the start played at (the deepest step); the report keeps the LAST falls, so a stored fall from there
       means the four fell at most report_falls_max times and the cap was never exercised (lane/dz1-fix: lane/econ-levers' one-sided gear
       weight left the four holding after exactly 12 falls, and the cap's mutant escaped) */
    if (falls.some((f) => f.from === PLAYED)) problems.push('DZ-6 CONTROL: seat ' + x.seat + ' still stores its first fall from ' + PLAYED + ' (' + falls.length + ' stored): the four fell at most ' + HUNT_REPORT.fallsMax + ' times, so report_falls_max\'s cap is not exercised');
    if (x.deep !== PLAYED) problems.push('DZ-6 seat ' + x.seat + '\'s deepest step reads ' + x.deep + ', the start played at ' + PLAYED + ' (held ' + START + ')');
    for (const f of falls) {
      if (!(Number.isInteger(f.hero) && f.hero >= 0 && f.hero < 4) || !monsters.has(f.monster) || !(f.to < f.from) || !(f.pm < 1000)) problems.push('DZ-6 seat ' + x.seat + ' stored a fall ' + JSON.stringify(f));
    }
    if (canon([{ ...x, seat: 0, sup: null }]) !== canon([{ ...a[0], seat: 0, sup: null }])) problems.push('DZ-6 seat ' + x.seat + ' holds other falls or another ledger than seat 0: every hero carries the company\'s');
    /* THE LEDGER: healing and damage taken counted, the seats the four's, the time by step adding to the windows played */
    const heal = x.heal || {}, took = x.took || {}, sup = x.sup || {};
    if (!Object.keys(heal).length || !Object.values(heal).every((n) => Number.isInteger(n) && n > 0)) problems.push('DZ-6 seat ' + x.seat + ' stored no healing by source: ' + JSON.stringify(x.heal));
    if (!Object.keys(took).length || Object.keys(took).some((k) => !/^[0-3]$/.test(k))) problems.push('DZ-6 seat ' + x.seat + ' stored damage taken by ' + JSON.stringify(x.took));
    const ms = Object.values(sup).reduce((t, v) => t + (Array.isArray(v) ? v[1] : 0), 0);
    if (!(ms > 0) || Object.keys(sup).some((k) => Number(k) % HUNT_REPORT.supStep !== 0 || Number(k) > START)) problems.push('DZ-6 seat ' + x.seat + ' stored supplies by step ' + JSON.stringify(x.sup));
  }
  const seats = await one(closed.db, `select public.hr_hunt_view($1::uuid)->'tally'->'report'->'seats'`, [a[0].id]);
  const named = new Map((await closed.db.query('select seat, public.hr_character_name(user_id, slot) as name from public.hunt_sessions where hunt_id = $1', [MUSTER])).rows.map((x) => [String(x.seat), x.name]));
  if (!seats || !Object.keys(a[0].took || {}).every((k) => seats[k] && seats[k] === named.get(k))) problems.push('DZ-6 the hunt section names the seats ' + JSON.stringify(seats) + ', the seats ' + JSON.stringify([...named]));
  /* the `hunt` section names each fall's hero: the character that held the seat */
  const v = await one(closed.db, `select public.hr_hunt_view($1::uuid)->'tally'->'report'->'falls'`, [a[0].id]);
  const names = new Map((await closed.db.query('select seat, public.hr_character_name(user_id, slot) as name from public.hunt_sessions where hunt_id = $1', [MUSTER])).rows.map((x) => [x.seat, x.name]));
  if (!Array.isArray(v) || !v.length || v.some((f) => !f.name || f.name !== names.get(f.hero))) problems.push('DZ-6 the hunt section names ' + JSON.stringify((v || []).map((f) => [f.hero, f.name])) + ', the seats ' + JSON.stringify([...names]));
  return problems;
}

/* DZ-7 LONG WINDOWS, THEN A SHORT ONE (lane/danger-bound-fix, CONFLICTS.md 2026-11-22 "THE DANGER BOUND READS THE WORLD ONE WINDOW
   LATE"): each window's world is proved against ITS OWN window's climb budget. A Level 60 four in the rune kit on Steady from step 0
   (it climbs fast enough to show it), the warm window, LONGS windows of the settle's longest span (hunt-settle.js HUNT_SETTLE_SPAN_MS:
   an offline catch-up, or a viewed hello's slice), then one window of one swing. Browser closed: every window the world tick's. Hunt
   viewed: every window the viewed hello's, the warm and the short one at the floor a switch's collect settles at mid-hunt (an equip:
   set-activity.js collectCurrentWindow, minWindowMs 0). Every window lands, and neither the instance nor a seat counts a refusal.
   (The bug: the settle proved the PREVIOUS window's stored world against the CURRENT window's budget, so a short window after an honest
   climb was refused danger_climb, counted on each seat toward its forfeit.) CONTROL: the last long window's world climbed past the
   highest step stored before it by more than the short window may climb. */
const SWING_MS = 2000, SPAN_MS = 180000, LONGS = 3;
const RUNE = Object.freeze({ helmet: 'rune_helm', body: 'rune_platebody', pants: 'rune_platelegs', boots: 'rune_boots', gloves: 'rune_gauntlets', belt: 'rune_belt',
  weapon: 'rune_sword', shield: 'coppercap_shield' });
async function longThenShort(boot) {
  const problems = [];
  const start = HELD - DANGER.startMargin;
  const per = SPAN_MS / SWING_MS;
  const ends = Array.from({ length: LONGS }, (_, i) => 1 + (i + 1) * per);
  for (const [which, name, so] of [['fire', 'browser closed', undefined], ['viewed', 'hunt viewed', { minWindowMs: 0 }]]) {
    const { db } = await boot();
    const trace = [];
    let r = null, err = null;
    try {
      r = await door(db, which, { heroes: 4, held: [HELD, HELD, HELD, HELD], gear: RUNE, windowMs: SWING_MS, warm: so,
        seq: [...ends, [ends[LONGS - 1] + 1, so]], trace });
    } catch (e) { err = e; }
    const rule = (await db.query('select climb_max, clean_run, regroup_ms from public.hr_danger_rules where id')).rows[0];
    const climbOf = (ms) => rule.climb_max * (Math.floor(ms / (rule.clean_run * rule.regroup_ms)) + 1);
    const before = trace.slice(0, LONGS), last = trace[LONGS];
    if (!(before.every(Number.isInteger) && Number.isInteger(last) && last - Math.max(start, ...before) > climbOf(SWING_MS))) {
      problems.push('DZ-7 CONTROL ' + name + ': the windows stood at ' + JSON.stringify(trace) + ' from the start ' + start + ': the last long one never climbed past a '
        + SWING_MS + ' ms window\'s budget of ' + climbOf(SWING_MS) + (err ? ' (' + String(err.message).slice(0, 160) + ')' : ''));
      continue;
    }
    if (err) { problems.push('DZ-7 ' + name + ': the short window after the long ones was refused: ' + String(err.message).slice(0, 240)); continue; }
    const seats = Number(await one(db, 'select coalesce(sum(refusals), 0) from public.hunt_sessions where instance_id = $1', [r.id]));
    if (Number(r.refusals) !== 0 || seats !== 0) problems.push('DZ-7 ' + name + ': ' + r.refusals + ' instance and ' + seats + ' seat refusal(s)');
    if (trace.length !== LONGS + 2 || !Number.isInteger(trace[LONGS + 1])) problems.push('DZ-7 ' + name + ': the windows stored ' + JSON.stringify(trace));
  }
  return problems;
}

/* DZ-8 THE FIRST HUNT OPENS AT THE FLOOR (1105-first-hunt-floor.sql): what the freeze wrote for a four with these held steps (undefined:
   that hero never held one on Muster), read straight after the fixture enters (no window is played: the freeze is the entry's). */
const FLOOR = DANGER_GROUNDS[MUSTER].floorStep;
async function frozeFor(boot, held) {
  const { db } = await boot();
  await prepare({ heroes: held.length, windows: 1, hunt: MUSTER, door: 'fire', db, level: 60, anchorMs: ANCHOR, gear: GEAR, beforeEnter: planWith('steady', held) });
  return (await db.query('select risk, danger, danger_top from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0];
}
async function firstHunt(boot) {
  const problems = [];
  const M = DANGER.startMargin;
  if (!(Number.isInteger(FLOOR) && FLOOR > M)) return ['DZ-8 CONTROL: Muster\'s floor ' + FLOOR + ' is not past the start margin ' + M + ': a first hunt there cannot tell the floor from step 0'];
  const closed = await door((await boot()).db, 'fire', { risk: null, held: [] });
  const viewed = await door((await boot()).db, 'viewed', { risk: null, held: [] });
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
    if (r.risk !== DEFAULT_RISK || r.danger !== FLOOR || r.danger_top === null || r.danger_top < FLOOR) {
      problems.push('DZ-8 ' + name + ': a first hunt froze ' + r.risk + ' at ' + r.danger + ' (top ' + r.danger_top + '), want ' + DEFAULT_RISK + ' at the floor ' + FLOOR);
    }
    if (Number(r.refusals) !== 0) problems.push('DZ-8 ' + name + ': ' + r.refusals + ' window(s) refused');
    if (!(Number.isInteger(r.deep) && r.deep >= FLOOR)) problems.push('DZ-8 ' + name + ': the engine\'s deepest step reads ' + r.deep + ', under the floor ' + FLOOR + ' it opened at');
  }
  if (closed.world !== viewed.world) problems.push('DZ-8 the two doors stored different worlds');
  /* a four: one hero never held a step there, the others far past the floor: the party opens at the floor (the lowest start) */
  const deep = FLOOR + 180;
  const mixed = await frozeFor(boot, [deep, undefined, deep, deep]);
  if (!mixed || mixed.risk !== 'steady' || mixed.danger !== FLOOR) problems.push('DZ-8 a four with one fresh hero froze ' + JSON.stringify(mixed) + ', want steady at the floor ' + FLOOR);
  /* a four whose weakest saved a depth under the floor keeps it, a margin under, never raised to the floor */
  const under = await frozeFor(boot, [FLOOR - 40, undefined, deep, deep]);
  if (!under || under.danger !== FLOOR - 40 - M) problems.push('DZ-8 a four held at ' + (FLOOR - 40) + ' froze ' + JSON.stringify(under) + ', want its saved depth less the margin, ' + (FLOOR - 40 - M));
  return problems;
}

/* DZ-11 A FULL PARTY OPENS WHERE IT LAST STOOD TOGETHER (1995-full-party-start.sql). `lostOne`: the hunt before, its first hero gone at 600 and the
   rest at 540, two and one hours before the start, as the server's own rows hold it. */
const TOGETHER = 600, LEFT = 540;
const lostOne = async ({ db, uids }) => {
  const old = crypto.randomUUID();
  await db.query("insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values ($1, $2, 'party', now(), now())", [old, MUSTER]);
  for (const [i, uid] of uids.entries()) {
    await db.query(`insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason, risk_end, danger_end, party_end)
      select $1, 0, $2, $3, $4, t.at, t.at, t.fin, t.fin, t.fin, $5, 'bold', $6, $7 from (select now() - interval '5 hours' as at, now() - make_interval(hours => $8) as fin) t`,
    [uid, MUSTER, old, i, i ? 'left' : 'died', i ? LEFT : TOGETHER, i ? 3 : 4, i ? 1 : 2]);
  }
};
async function fullParty(boot) {
  const problems = [], M = DANGER.startMargin, want = TOGETHER - M, o = { heroes: 4, held: [TOGETHER, LEFT, LEFT, LEFT], before: lostOne };
  const closed = await door((await boot()).db, 'fire', o), viewed = await door((await boot()).db, 'viewed', o);
  for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
    if (r.danger !== want) problems.push('DZ-11 ' + name + ': the four froze at ' + r.danger + ', want ' + want + ' (a margin under ' + TOGETHER + ', where they last stood together)');
    if (Number(r.refusals) !== 0) problems.push('DZ-11 ' + name + ': ' + r.refusals + ' window(s) refused');
    if (!(Number.isInteger(r.deep) && r.deep >= want)) problems.push('DZ-11 ' + name + ': the engine\'s deepest step reads ' + r.deep + ', under the ' + want + ' it opened at');
  }
  if (closed.world !== viewed.world) problems.push('DZ-11 the two doors stored different worlds');
  /* ONE LEAVES, THE REST END IT SHALLOW, THE LEADER STARTS AGAIN: every row the server's own but the depth the three fell to */
  const { db, id } = viewed, seats = (await db.query('select id, user_id from public.hunt_sessions where instance_id = $1 and ended_at is null order by seat', [id])).rows;
  if (seats.length !== 4) return problems.concat('DZ-11 CONTROL: ' + seats.length + ' heroes still hunt, want 4');
  const stood = decodeStored(JSON.parse(viewed.world)).danger, SHALLOW = 30;
  await db.query("select public.hr_hunt_close($1, 'left', now(), true)", [seats[3].id]);
  await db.query('update public.hunt_instances set world = null, danger = $2 where id = $1', [id, SHALLOW]);
  for (const s of seats.slice(0, 3)) await db.query("select public.hr_hunt_close($1, 'left', now(), true)", [s.id]);
  const lead = seats.find((s) => s.user_id === viewed.user_id) || seats[0];
  const counted = (await db.query('select party_end, danger_end from public.hunt_sessions where instance_id = $1 order by ended_at, party_end desc', [id])).rows;
  if (counted[0].party_end !== 4 || counted[0].danger_end !== stood || counted[1].party_end !== 3 || counted[1].danger_end !== SHALLOW) problems.push('DZ-11 the ends stamped ' + JSON.stringify(counted) + ', want 4 at ' + stood + ', then 3 at ' + SHALLOW);
  for (const s of seats) {
    const sec = (await one(db, 'select public.hr_state_of($1::uuid, 0)', [s.user_id])).danger, p = sec && sec.party && sec.party[MUSTER];
    if (!p || p.open !== stood - M || p.held !== stood) problems.push('DZ-11 a hero\'s section says the party opens at ' + JSON.stringify(p) + ', want ' + (stood - M) + ' under ' + stood);
  }
  await db.query('begin');
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [lead.user_id]);
  const go = await one(db, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [MUSTER, idem()]);
  await db.query('commit');
  const at = await one(db, 'select danger from public.hunt_instances where id = $1', [id]);
  if (!go || go.ok !== true || at !== stood - M) problems.push('DZ-11 the leader\'s Start (' + JSON.stringify(go).slice(0, 160) + ') opened the four at ' + at + ', want ' + (stood - M));
  return problems;
}

/* DZ-9 (S-266): a hunt open when the Depth Limit's file goes on was started under the ground's top, so it keeps the top; one that froze a limit keeps
   it, and one that ended is left alone. The file itself is applied again over an open Bold hunt with no limit, the state it finds on that day. */
const LIMIT_FILE = '1929-depth-limit.sql';
async function openAtTheApply(boot) {
  const problems = [];
  const { db } = await boot();
  await prepare({ heroes: 1, windows: 1, hunt: MUSTER, door: 'fire', db, level: 60, anchorMs: ANCHOR, gear: GEAR, beforeEnter: planWith('bold', [HELD]) });
  const limit = () => one(db, 'select depth_limit from public.hunt_instances where hunt_id = $1', [MUSTER]);
  const apply = async (sql) => { if (sql) await db.query(sql); 
    /* (its own check was written when the deepest limit was the one a hero starts with, 25; 2865 lets a hero set 35, so the file is read on that day's bounds; and
       a plan's Risk was the player's own pick then, where 3600-one-depth-rule.sql makes it follow the limit) */
    const max = await one(db, 'select depth_limit_max from public.hr_danger_rules where id');
    await db.exec('update public.hr_danger_rules set depth_limit_max = depth_limit_start where id');
    await db.exec('alter table public.hero_plans disable trigger hr_plan_risk_follows');
    await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', LIMIT_FILE), 'utf8'));
    await db.exec('alter table public.hero_plans enable trigger hr_plan_risk_follows');
    await db.query('update public.hr_danger_rules set depth_limit_max = $1 where id', [max]);
    return limit(); };
  const froze = await limit(), kept = await apply(), old = await apply('update public.hunt_instances set depth_limit = null');
  if (froze !== LIMIT || kept !== froze) problems.push('DZ-9 a Bold hunt froze a limit of ' + froze + ' and the file left it at ' + kept + ', want ' + LIMIT + ' both times');
  if (old !== DEPTH_LIMIT.min) problems.push('DZ-9 a hunt open at the apply plays a limit of ' + old + ', want the top, ' + DEPTH_LIMIT.min);
  await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where ended_at is null");
  const over = await apply('update public.hunt_instances set depth_limit = null');
  if (over !== null) problems.push('DZ-9 a hunt that had ended was given a limit of ' + over);
  return problems;
}

/* DZ-10 A HERO KEEPS THE DEPTH ITS HUNT ENDED AT (1947-depth-at-the-end.sql, S-276). The windows are counted in single swings (`seq`, as DZ-7), so each case
   puts its save where it needs one: the dice are the hunt's own and do not move with the cut. */
const at = (s) => s * 1000 / SWING_MS - 1;   // the window end `s` seconds in, in the door's own count
const runsOut = (s) => (db) => db.query(`update public.player_state p set stamina_ms = $1, stamina_at = to_timestamp($2) from public.hunt_sessions h
    where h.hunt_id = $3 and h.ended_at is null and p.user_id = h.user_id and p.slot = h.slot`, [s * 1000, ANCHOR / 1000, MUSTER]);
const leaves = (seat, s) => (db) => db.query('update public.hunt_sessions set leave_at = to_timestamp($1) where hunt_id = $2 and seat = $3', [ANCHOR / 1000 + s, MUSTER, seat]);
const seatsOf = async (db) => (await db.query(`select s.seat, s.end_reason as why, s.risk_end, s.danger_end, d.danger_held as held, d.deepest_held as record, d.died_step, extract(epoch from d.died_at) * 1000 as died_ms,
      extract(epoch from s.ended_at) * 1000 as ended_ms, t.report->'falls' as falls, t.report->'held' as held_report, t.report->'died' as died
    from public.hunt_sessions s left join public.hunt_density d on d.user_id = s.user_id and d.slot = s.slot and d.hunt_id = s.hunt_id
      left join public.hunt_session_tally t on t.session_id = s.id where s.hunt_id = $1 order by s.seat`, [MUSTER])).rows;
async function depthAtTheEnd(boot) {
  const problems = [];
  const four = (n) => [n, n, n, n];
  const so = { minWindowMs: 0, quiet: true };   // (the viewed hello's: a window of one swing, and no early ask of a hunt whose end is due)
  const play = async (which, o) => { const r = await door((await boot()).db, which, { heroes: 4, windowMs: SWING_MS, warm: so, ...o, seq: o.seq.map((w) => [w, so]) }); return { ...r, seats: await seatsOf(r.db), w: r.world ? decodeStored(JSON.parse(r.world)) : null }; };
  const kept = (name, x, risk, step, saved) => {
    if (step === saved) problems.push('DZ-10 CONTROL ' + name + ': the save before the end stood at ' + saved + ' too: it cannot tell the two apart');
    if (x.held !== step || x.danger_end !== step || x.risk_end !== risk) {
      problems.push('DZ-10 ' + name + ': seat ' + x.seat + ' (' + x.why + ') ended at ' + x.risk_end + ' ' + x.danger_end + ' and keeps ' + x.held + ', the hunt stood at ' + risk + ' ' + step + ' (the save before: ' + saved + ')'); }
    if (x.record !== x.held_report) problems.push('DZ-10 ' + name + ': seat ' + x.seat + '\'s deepest step held is recorded as ' + x.record + ', its hunt held ' + x.held_report);
  };
  /* the whole four ends on its stamina 240 s in, after a fall back in the window that ends it (no Talents learned: with a Level 60 hero's own it never falls;
     from 740 since the packs stand round their rooms, 2026-12-27: falls 202 and 231 s in, none between 116 and 347 from 760) */
  const END = 240, A = { held: four(740), talents: false, seq: [at(180), at(END)] };
  const open = await play('fire', A);
  /* No armor on anyone and no Talents learned: with a Level 60 hero's own nobody falls back or dies here (2026-12-24, the new Talents and the heavier plate
     beside a shield). With a combat skill worth 2 steps a level (2026-12-24)
     and no soft cap over the usual one (2026-12-25; this four holds every skill at 60, Defense 39 over with no shield) it falls back 11 s in, and the
     first hero, whose hunt is viewed, dies in the same window: the save before is 5 s in, ahead of both. With gear counted twice (2026-12-25) that is a fall 25 s in and the death at 44 from
     a start at 690, and the three left fall again at 63, so the window ends at 55. With each hero's own Armor Expertise (3195, 2026-12-26) the start is
     780: with the late grounds' monster Health the four falls back 24, 41 and 59 s in and the first hero dies at 85, with no other fall by 110, so the window ends at 95. The leaver's four falls back 12, 26 and 47 s in, so its
     save is at 10. With a Tempering rank at 4 item Levels and the packs round their rooms (2026-12-27) the start is 800: falls 10 and 24 s in, the first hero dead at 37, the
     next fall at 57, so the window ends at 55. With the Cairn Wights hitting harder on Bold (src/data/ground-danger.js, 2026-12-28)
     the hunt opens lower and falls 8, 33, 49 and 78 s in, the first hero dies at 99 and the next fall is at 110, so the window ends at 105. With the one Depth rule (2026-12-29)
     nobody dies to Depth 25, so the hunt opens past it, under a Depth Limit of LIMIT: falls 6 and 19 s in, the first hero dead at 31, the next fall at 41: the window ends at 36. */
  const BARE = { weapon: 'practice_sword' }, OURS = [{ weapon: 'iron_sword' }, { ...BARE, shield: GEAR.shield }, BARE, BARE];
  const LEAVE = 40, DIES = { risk: 'bold', held: four(930), talents: false, gear: (i) => OURS[i], seq: [at(5), at(36)] };
  for (const [which, name] of [['fire', 'browser closed'], ['viewed', 'hunt viewed']]) {
    await closeReplays();   // (a path's three replays at a time: ~450 MB each, below)
    const a = await play(which, { ...A, seq: [at(180), at(END + 10)], entered: runsOut(END) });
    const last = (a.seats[0].falls || []).at(-1);
    if (!open.w || !last || last.to !== open.w.danger || !(last.at > ANCHOR + 180e3 && last.at < ANCHOR + END * 1000)) problems.push('DZ-10 CONTROL ' + name + ': the last fall ' + JSON.stringify(last) + ' is not one in the last window down to ' + (open.w && open.w.danger));
    for (const x of a.seats) { if (x.why !== 'stamina') problems.push('DZ-10 CONTROL ' + name + ': seat ' + x.seat + ' ended ' + x.why); kept(name + ', a fall right before the end', x, open.w.risk, open.w.danger, a.steps.at(-2)); }
    /* seat 3 leaves alone between two falls of one window (a longer one: the three who stay fall later) */
    const b = await play(which, { ...A, seq: [at(10), at(240)], entered: leaves(3, LEAVE) });
    const x = b.seats[3], before = (b.seats[0].falls || []).filter((f) => f.at < ANCHOR + LEAVE * 1000).at(-1);
    if (x.why !== 'left' || b.seats.slice(0, 3).some((s) => s.why)) problems.push('DZ-10 CONTROL ' + name + ': seat 3 was to leave alone, the four ended ' + JSON.stringify(b.seats.map((s) => s.why)));
    else {
      if (before.to === b.w.danger) problems.push('DZ-10 CONTROL ' + name + ': the hunt stood at ' + b.w.danger + ' at the leave and at the window\'s end alike');
      kept(name + ', a hero leaves between two falls', x, 'steady', before.to, b.steps.at(-2));
    }
    /* a hero dies past the last safe Depth, after a fall in the same window, and the others hunt on: the stance stays (3602-hero-back.sql lowers the limit instead) */
    const c = await play(which, DIES);
    const dead = c.seats.filter((s) => s.why === 'died'), blow = dead.length ? (dead[0].falls || []).at(-1) : null;
    if (dead.length !== 1 || c.seats.some((s) => s.why && s.why !== 'died') || !blow || blow.pm !== 0 || !c.w || c.w.danger !== blow.to || c.w.risk !== 'bold') {
      problems.push('DZ-10 CONTROL ' + name + ': one hero was to die and the others hunt on from the drop: ' + JSON.stringify([c.seats.map((s) => s.why), blow, c.w && [c.w.risk, c.w.danger]])); continue; }
    kept(name + ', a death', dead[0], 'bold', blow.from, c.steps.at(-2));
    if (dead[0].died_step !== blow.from || Number(dead[0].died_ms) !== blow.at) problems.push('DZ-10 ' + name + ': the death at step ' + blow.from + ', ' + blow.at + ', is recorded as ' + dead[0].died_step + ', ' + dead[0].died_ms);
  }
  return problems;
}

/* SQL mutants, patched into the booted replay: the body as it landed, one change. */
const MUTANTS = [
  { name: 'the freeze ignores the margin', fn: 'public.hr_danger_freeze()', find: "- coalesce(v_margin, 0)", repl: '- 0', want: /^DZ-1 .*froze/ },
  { name: 'the engine never reads the frozen stance', fn: 'public.hr_hunt_instance_read(uuid,integer)', find: "jsonb_build_object('risk', coalesce(v_i.risk, v_i.room_risk), 'danger', v_i.danger)", repl: "jsonb_build_object('risk', null, 'danger', null)", want: /^DZ-1 .*(not the scale|refused|THREW)/ },
  { name: 'the climb bound admits no honest climb', fn: 'public.hr_danger_prove(uuid,text,bigint)', find: 'if v_step > v_top + v_climb then', repl: 'if v_step > v_top then', want: /^(DZ-1 .*refused|THREW)/ },
  /* lane/danger-bound-fix: the settle proves the world stored BEFORE the window (the previous one's) against this window's climb */
  { name: 'the settle proves the stored world, a window late', fn: 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', find: 'public.hr_danger_prove(p_instance, v_world, v_win)', repl: 'public.hr_danger_prove(p_instance, v_i.world, v_win)', want: /^DZ-7 (browser closed|hunt viewed): the short window/, late: true },
  { name: 'the end never stamps the held step', fn: 'public.hr_danger_end_stamp()', find: 'do update set danger_held = excluded.danger_held,', repl: 'do update set danger_held = d.danger_held,', want: /^DZ-3/ },
  { name: 'the section reads the plan for the hunt', fn: 'public.hr_danger_view(uuid,integer)', find: "'step', coalesce(case when jsonb_typeof(v_w->'step') = 'number' then (v_w->>'step')::int end, v_i.danger),", repl: "'step', v_i.danger,", want: /^DZ-2/ },
  { name: 'a party starts at its leader\'s held step', fn: 'public.hr_danger_freeze()', find: 'select m.user_id, m.slot from public.hunt_party_members m where m.party_id = new.instance_id\n          union ', repl: '', want: /^DZ-4/, four: true },
  { name: 'a plan with no stance plays the tier on a scale ground', fn: 'public.hr_danger_freeze()', find: '    select r.default_risk into v_risk from public.hr_danger_rules r where r.id;\n', repl: '', want: /^DZ-5/, off: true },
  /* 1105-first-hunt-floor.sql: a hero who never held a step opens at the floor; a saved depth is kept */
  { name: 'a first hunt opens at step 0', fn: 'public.hr_danger_freeze()', find: 'then coalesce(v_floor, 0)', repl: 'then 0', want: /^DZ-8/, first: true },
  { name: 'a saved depth under the floor is raised to it', fn: 'public.hr_danger_freeze()', find: 'else d.danger_held - coalesce(v_margin, 0) end', repl: 'else greatest(coalesce(v_floor, 0), d.danger_held - coalesce(v_margin, 0)) end', want: /^DZ-8/, first: true },
  /* 1995-full-party-start.sql */
  { name: 'the last seat in never moves the start', fn: 'public.hr_danger_freeze()', find: 'if v_start > v_i.danger then', repl: 'if false then', want: /^DZ-11 browser closed: the four froze/, whole: true },
  { name: 'a full party opens at the very step it lost a hero', fn: 'public.hr_danger_freeze()', find: 'w.step - coalesce((select r.start_margin from public.hr_danger_rules r where r.id), 0)', repl: 'w.step', want: /^DZ-11 browser closed: the four froze/, whole: true },
  { name: 'the end never counts who stood there', fn: 'public.hr_danger_end_stamp()', find: 'new.party_end := 1 + (', repl: 'new.party_end := 1 + 0 * (', want: /^DZ-11 the ends stamped/, whole: true },
  { name: 'the section says the lowest hero\'s start', fn: 'public.hr_danger_opens(uuid,integer,uuid,text)', find: 'greatest(b.low, w.step - coalesce(v_margin, 0))', repl: 'b.low', want: /^DZ-11 a hero's section/, whole: true },
  /* 1947-depth-at-the-end.sql: the depth a hero keeps is the one its hunt ended at, and the window that ends it is on its records */
  { name: 'the end reads the world the save before stored', fn: 'public.hr_danger_end_stamp()', find: "if v_p->>'instance' = new.instance_id::text then", repl: 'if false then', want: /^DZ-10 .*keeps/, end: true },
  { name: 'the settle never says how a hero left', fn: 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', find: "then jsonb_build_object('ends', public.hr_danger_ends(p_members))", repl: "then '{}'::jsonb", want: /^DZ-10 .*keeps/, end: true },
  { name: 'the records miss the window that ends the hunt', fn: 'public.hr_danger_end_stamp()', find: "v_rep := public.hr_hunt_report_add(v_rep, v_e->'report');", repl: 'null;', want: /^DZ-10 .*the death at step/, end: true },
  /* R2: the falls (1057-danger-falls.sql) */
  { name: 'the fold keeps the stored falls only', fn: 'public.hr_hunt_report_add(jsonb,jsonb)', find: "then b->'falls' else '[]'::jsonb end)) u", repl: "then '[]'::jsonb else '[]'::jsonb end)) u", want: /^DZ-6/, falls: true },
  { name: 'the fold keeps every fall', fn: 'public.hr_hunt_report_add(jsonb,jsonb)', find: 'order by d.at desc limit v_max) k;', repl: 'order by d.at desc) k;', want: /^DZ-6/, falls: true },
  { name: 'the shape refuses every fall', fn: 'public.hr_hunt_report_ok(jsonb)', find: "        if jsonb_typeof(v_v) <> 'array' then return false; end if;\n        if jsonb_array_length(v_v) < 1", repl: "        return false;\n        if jsonb_array_length(v_v) < 1", want: /^(DZ-6|THREW)/, falls: true },
  /* THE LEDGER (19-power-ledger L7) */
  { name: 'the fold forgets the supplies', fn: 'public.hr_hunt_report_add(jsonb,jsonb)', find: "'heal', v_heal, 'took', v_took, 'sup', v_sup,", repl: "'heal', v_heal, 'took', v_took,", want: /^DZ-6/, falls: true },
  { name: 'the section names no seat', fn: 'public.hr_hunt_view(uuid)', find: "jsonb_build_object('seats', (", repl: "jsonb_build_object('seatz', (", want: /^DZ-6/, falls: true },
  { name: 'the shape refuses the healing', fn: 'public.hr_hunt_report_ok(jsonb)', find: "      when 'heal', 'took', 'attacks', 'countered', 'tr' then", repl: "      when 'heal', 'took', 'attacks', 'countered', 'tr' then\n        return false;", want: /^(DZ-6|THREW)/, falls: true },
  { name: 'the section names nobody', fn: 'public.hr_hunt_view(uuid)', find: 'select public.hr_character_name(o.user_id, o.slot) from public.hunt_sessions o\n                                           where o.instance_id = s.instance_id and o.seat', repl: 'select null::text from public.hunt_sessions o\n                                           where o.instance_id = s.instance_id and o.seat', want: /^DZ-6/, falls: true },
];

/* ONE CHECK'S REPLAYS AT A TIME (lane/full-sweep-budget). A replay is ~450 MB and is never collected until it is closed (tests/schema-replay.mjs
   closeReplays). The plain run booted 12 and closed none (6.5 GB peak on the dev machine); --mutate booted 37 (one to four a mutant),
   growing ~1.3 GB a mutant to 7.8 GB by its eighth of 17 when a 7.5 GB cap stopped it, about 17 GB at the end: past a GitHub runner's
   16 GB. On a full sweep db-replay-8's "Danger scale" step then swapped for 48 minutes until "The hosted runner lost communication"
   (47485177151, 47486391292; the same sweep took 3.5 min in 47475933443, just under the line). So every check closes what it booted, and
   the loop holds the line three ways: the registry must have seen the mutant's boots, past the first WARM mutants the process may grow
   at most RSS_GROWTH_MB over the largest it was during them, and a mutant still running at MUTANT_DEADLINE_MS is red (a hung mutant proves
   nothing: neither caught nor escaped), the process ended there. Measured with the close (dev machine): 17/17 in 119 s, 3-11 s a mutant
   (5-21 s on GitHub), peak 2.6 GB; after each close 0.9-2.6 GB, the first hunt's four replays the most, 0.8 GB over the first three
   mutants' largest. Unclosed, a mutant adds ~1.3 GB, so the line is red by the second past WARM. */
const RSS_GROWTH_MB = 2048, WARM = 3, MUTANT_DEADLINE_MS = 180000;
const mb = (b) => Math.round(b / 1048576);
/* A closed replay's memory goes back only when the collector next runs, so the line read whatever it had not got to yet (v0.3.47's run: 2,172 MB on game
   files that read 1,956 the run before). It is collected before it is measured; a replay left open is still held by the registry, and still counts. */
setFlagsFromString('--expose-gc');
const collect = runInNewContext('gc');
async function settledRss() {
  for (let i = 0; i < 3; i++) { collect(); await new Promise((r) => setTimeout(r, 20)); }
  return process.memoryUsage().rss;
}

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0, base = 0;
    for (const [i, m] of MUTANTS.entries()) {
      const boot = async () => {
        const b = await bootReplay();
        const def = await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn]);
        if (!def.replace(/\r/g, '').includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
        await b.db.exec(def.replace(/\r/g, '').replace(m.find, () => m.repl));
        return b;
      };
      const hung = setTimeout(() => {
        console.log('danger-db --mutate: RED: "' + m.name + '" still ran at ' + MUTANT_DEADLINE_MS / 1000 + ' s (a mutant takes 3-21 s): a hung mutant proves nothing');
        process.exit(1);
      }, MUTANT_DEADLINE_MS);
      let got = [];
      try { got = m.four ? await aFour(boot) : m.off ? await byDefault(boot) : m.falls ? await fallsBothPaths(boot) : m.late ? await longThenShort(boot) : m.first ? await firstHunt(boot) : m.end ? await depthAtTheEnd(boot) : m.whole ? await fullParty(boot) : await bothPaths(boot); } catch (e) { got = ['THREW ' + String(e && e.message).slice(0, 200)]; }
      clearTimeout(hung);
      const booted = await closeReplays();
      const rss = await settledRss();
      if (i < WARM) base = Math.max(base, rss);
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got[0] || 'every check held').slice(0, 160) + '  [rss ' + mb(rss) + ' MB]');
      if (!booted) { console.log('danger-db --mutate: HARNESS: closeReplays saw no replay for "' + m.name + '": the registry is not seeing the boots it must close'); process.exitCode = 2; return; }
      if (i >= WARM && mb(rss - base) > RSS_GROWTH_MB) {
        console.log('danger-db --mutate: RED: the process grew ' + mb(rss - base) + ' MB past its first ' + WARM + ' mutants (' + mb(base) + ' -> ' + mb(rss) + ' MB, the line is ' + RSS_GROWTH_MB + '): a replay is not being closed');
        process.exitCode = 1;
        return;
      }
    }
    console.log(escaped ? 'danger-db --mutate: ' + escaped + ' ESCAPED' : 'danger-db --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const boot = () => bootReplay();
  const problems = [];
  /* --only NAME: that check alone, while it is being worked on (never the record run) */
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  for (const c of [bothPaths, aFour, byDefault, fallsBothPaths, longThenShort, firstHunt, openAtTheApply, depthAtTheEnd, fullParty].filter((f) => !only || f.name === only)) { problems.push(...await c(boot)); await closeReplays(); }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'danger-db: ' + problems.length + ' FAILED' : 'danger-db: green (both paths, the section, the end stamp, a four from its lowest held step, the default stance, the falls both paths, a long window then a short one both paths, a first hunt at the floor both paths, a hunt open at the Depth Limit\'s apply, the depth a hunt ended at both paths, a full party from where it last stood together both paths)');
  process.exitCode = problems.length ? 1 : 0;
}

/* The verdict is printed, then the process EXITS (as the other replay guards do): on GitHub something left open after the last line kept
   it alive until db-replay-8's 62-minute limit, twice in four runs on set/v0.2.144 (45961730452 after "--mutate: 15/15 caught",
   45974870746 after "danger-db: green"), while the step takes under 3 minutes when it ends. */
if (isMain(import.meta.url)) main().then(() => process.exit(process.exitCode ?? 0), (e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
