// tests/hunt-core/no-kills.mjs — A HUNT THAT LANDS BLOWS BUT NEVER KILLS ENDS ITSELF (the game designer's B-08, 2026-11-29: "a hero on
// Careful far under a ground's floor swings, falls back before every kill, and spends supplies and gold for nothing"). Run by run-all.mjs.
// One engine, one end: the real settle the world tick runs (accrual.js accrueHunt, nobody watching). The viewed half (the browser's engine
// reaches the same end, every commit matching) is tests/hunt-live.mjs LV-NOKILLS; the database's proof of the end is 1096-no-kills.sql's
// own self-check (a no_kills end refused before its minutes and with a kill in its window, the honest one accepted) and
// tests/hunt-sessions-settle.mjs NO-KILLS (both clauses of the proof, refused on the real settle; a mutant on each).
//
//   far-under     the B-08 hunt: two Careful Level 1 tanks in Krell's Hold (its floor is Level 85) land blows, fall back before every
//                 kill and never die; both end no_kills exactly at the hunt start + NO_KILL_END_MIN, never no_fight, however the settles
//                 are cut (three cuts). PLAYED AS IT STALLED BEFORE NK-1 (the designer 2026-11-30, 12-targets.md section 10): since then a
//                 fall back keeps the pack's wounds and that pair kills (8 in 100 min, measured), so no ground stalls this way; the end is the
//                 net for a stall nothing else catches, and the case plays the stall on a copy with DANGER.woundsMs planted to 0 (the reset
//                 as it was: the heal at once, leash.js resetPack). Its subject is the end, never the stall.
//   party-kills   one kill by anyone keeps every member in: a tank that kills beside a bow with nothing to shoot (it lands nothing and
//                 kills nothing itself) hunts on for twice the span, and neither goes home.
//   late-joiner   a member who joins a quiet world gets its whole span, from its own hunt start (a second pair, five minutes late; the
//                 stall played as far-under plays it).
//   restart       a restarted world (a party change, a deploy) starts its own clock: a hunt older than the span walks on. And the check
//                 itself: a full span ends it, a swing short does not, no clock never does.
//   yard          a training session never ends no_kills (its dummy never dies): past the span at the yard, no end.
//   quiet-gaps    the span is well clear of a killing hunt's longest gap between kills: every open ground at its floor Level, from the
//                 start a company that held the floor gets, a lone hero and a four, each stance: no no_kills end, and the longest gap
//                 stays under GAP_SHARE of the span, in hour-long hunts (the start-bar fixture: a lone tank and the four). A gap over it
//                 raises NO_KILL_END_MIN (the designer's rule); no ground is tuned to fit. The dial's full reading, 3 h a hunt in the floor
//                 company's kit and played bars with the end off, is tools/balance-program/redesign/kill-gaps.mjs.
//   mutants       each half of the rule, planted back (tests/_mutant-batch.mjs, a batch a process).
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeReport, ROOT, plant, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';

const { loadPlay, PLAY_TREES, stageOf } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
const imp = (root, p) => import(pathToFileURL(join(root, p)).href);
/* THE STALL AS IT PLAYED BEFORE NK-1 (far-under, late-joiner): a fall back heals the pack at once (src/data/danger.js DANGER.woundsMs 0) */
const STALL = ['src/data/danger.js', '  woundsMs: 60000,', '  woundsMs: 0,'];

const T0 = Date.UTC(2026, 9, 18, 12, 0, 0);
const FOUR = ['tank', 'ranger', 'mage', 'healer'];
/* the longest gap between kills a killing hunt may show, as a share of the span: "well under" (the designer's band) */
const GAP_SHARE = 0.5;
/* a hunt's food and a bow's arrows, enough that no supply end comes first */
const fed = (role) => ({ cooked_shrimp: { loaded: 5000 }, ...(role === 'ranger' ? { bronze_arrows: { loaded: 20000 } } : {}) });
/* A bare bow: nothing worn in the ammo slot, nothing on the bar, nothing in the bag, the store shut. */
const OFF = { supplySource: 'mine', onEmpty: 'end' };

/** Who ended why and when, the kills and the blows on monsters, read off each settled window. */
function play(P, hunt, L, roles, opts) {
  const ends = {}; let kills = 0, blows = 0, deaths = 0;
  const x = P.run(hunt, L, roles, { ...opts, onWindow: (out, mems, ms) => {
    /* (the runner re-reads an ended member's stale session; its FIRST end is the one the database would close) */
    for (const m of out.members) if (m.hunt.ended && !ends[m.key]) ends[m.key] = { reason: m.hunt.ended.reason, at: Date.parse(m.hunt.ended.at) };
    for (const e of out.events || []) {
      const b = out.units && out.units[e.t];
      const mon = !!b && !!P.MONSTERS[b[0]];
      if (e.type === 'kill' && mon) kills++;
      if (e.type === 'dmg' && mon) blows++;
      if (e.type === 'death') deaths++;
    }
    if (typeof opts.onWindow === 'function') opts.onWindow(out, mems, ms);
  } });
  return { x, ends, kills, blows, deaths };
}

/* THE B-08 HUNT: Krell's Hold at step 0 (the start a company that never held it gets), two Careful tanks at Level 1, fed. */
const PAIR = ['tank', 'tank'];
const farUnder = (P, spanMin, windowMs, session) => play(P, 'krells_hold', 1, PAIR, { spanMs: (spanMin + 10) * 60000, windowMs, plan: { risk: 'careful', danger: 0 }, bag: fed, ...(session ? { session } : {}) });

function far(P, spanMin) {
  const want = T0 + spanMin * 60000;
  const say = {};
  for (const [label, windowMs] of [['ten-minute windows', 600000], ['90 s windows', 90000], ['seven-minute windows', 420000]]) {
    const r = farUnder(P, spanMin, windowMs);
    if (r.kills) return 'CONTROL: the Careful pair far under Krell\'s Hold (' + label + ') killed ' + r.kills;
    if (!(r.blows > 100)) return 'CONTROL: the Careful pair (' + label + ') landed only ' + r.blows + ' blows (no_fight is not the subject)';
    if (r.deaths) return 'CONTROL: the Careful pair (' + label + ') died ' + r.deaths + ' times';
    const got = PAIR.map((role, i) => r.ends[P.memberKey(role, i)]);
    if (got.some((e) => !e || e.reason !== 'no_kills')) return label + ': the pair ended ' + JSON.stringify(got) + ', not both no_kills';
    if (got.some((e) => e.at !== want)) return label + ': they ended at ' + JSON.stringify(got.map((e) => (e.at - T0) / 60000)) + ' min, not +' + spanMin + ' min';
    say[label] = got[0].at;
  }
  return Object.values(say).every((t) => t === want) ? null : 'the end moved with the cut: ' + JSON.stringify(say);
}

/* A tank that kills, beside a bare bow that lands nothing: the world's kills are the party's. */
function partyKills(P, spanMin, CELLAR) {
  const r = play(P, 'mill_cellar', [10, 10], ['tank', 'ranger'], { ground: CELLAR, spanMs: (2 * spanMin + 5) * 60000, session: OFF,
    equipment: (role, seat, L) => (role === 'ranger' ? { weapon: 'practice_bow' } : P.kitFor(L, role)),
    bag: (role) => (role === 'tank' ? { cooked_shrimp: { loaded: 500 } } : {}), bar: (role) => (role === 'ranger' ? [] : undefined) });
  if (!(r.kills > 50)) return 'CONTROL: the party killed ' + r.kills + ' in ' + (2 * spanMin + 5) + ' minutes';
  const bow = r.x.killsBy;
  return Object.keys(r.ends).length ? 'a party that kills was sent home: ' + JSON.stringify(r.ends) + ' (' + JSON.stringify(bow) + ')' : null;
}

/* Two Careful Level 1 tanks in Krell's Hold, the second walking in five minutes later: the first goes at its span, the second at its own. */
function lateJoiner(P, spanMin) {
  /* two pairs, the second walking in five minutes later (a lone Level 1 tank there kills: the late pair keeps the world a pair's
     after the first goes); every seat a Careful Level 1 tank */
  const late = 5 * 60000;
  const r = play(P, 'krells_hold', 1, [...PAIR, ...PAIR], { spanMs: (spanMin + 10) * 60000, windowMs: 90000, plan: { risk: 'careful', danger: 0 }, bag: fed,
    session: (role, seat) => (seat >= 2 ? { huntFromMs: T0 + late, nextSwingAtMs: T0 + late } : {}) });
  const got = [0, 1, 2, 3].map((i) => r.ends[P.memberKey('tank', i)]);
  if (r.kills) return 'CONTROL: the four Careful tanks killed ' + r.kills;
  if (got.some((e) => !e || e.reason !== 'no_kills')) return 'the four tanks ended ' + JSON.stringify(r.ends);
  if (got[0].at !== T0 + spanMin * 60000 || got[1].at !== got[0].at) return 'the first pair ended at ' + JSON.stringify(got.slice(0, 2).map((e) => e.at - T0)) + ' ms';
  return got.slice(2).every((e) => e.at === T0 + late + spanMin * 60000) ? null
    : 'the late pair ended at ' + JSON.stringify(got.slice(2).map((e) => e.at - T0)) + ' ms, not its own span after its +' + late + ' ms';
}

/* A hunt older than the span whose world restarted: the instance's stored world is gone, its clock is not. */
async function restart(root, P, spanMin) {
  const AR = await imp(root, 'src/core/action-rules.js');
  const r = play(P, 'krells_hold', 1, PAIR, { spanMs: 5 * 60000, windowMs: 90000, plan: { risk: 'careful', danger: 0 }, bag: fed,
    session: { huntFromMs: T0 - 2 * spanMin * 60000 } });
  if (Object.keys(r.ends).length) return 'a hunt older than the span, in a fresh world, ended ' + JSON.stringify(r.ends);
  /* The check itself: a clock older than the span trips, one a swing younger does not, none at all never does. */
  const hs = (killAtMs) => ({ tally: {}, bag: {}, huntFromMs: T0, fightAtMs: null, killAtMs });
  const span = spanMin * 60000;
  if (AR.endReasonAt(hs(T0), T0 + span) !== 'no_kills') return 'a full span with no kill did not end the hunt';
  if (AR.endReasonAt(hs(T0), T0 + span - 2000) !== null) return 'a swing short of the span ended the hunt';
  if (AR.endReasonAt(hs(null), T0 + 100 * span) !== null) return 'a hero not in a world (no clock) ended no_kills';
  return null;
}

/* The melee yard past the span: its dummy never dies, and the session pays the time. */
function yard(P, spanMin, G) {
  const id = 'training_yard_melee';
  const r = play(P, id, 20, ['melee_dps'], { ground: G.TRAINING_GROUNDS[id], spanMs: (spanMin + 3) * 60000, windowMs: 60000, xpFrac: true, bag: () => ({}) });
  if (!(r.blows > 100)) return 'CONTROL: the yard took ' + r.blows + ' blows';
  return Object.keys(r.ends).length ? 'a yard session ended ' + JSON.stringify(r.ends) : null;
}

/* THE GAPS: every open ground at its floor Level, from the start a company that held its floor before is given (the floor step less
   DANGER.startMargin, src/data/danger.js), a lone tank and the four, each stance. The longest gap between two kills (or from the hunt's
   start to the first) of a hunt that is killing. */
function quietGaps(P, spanMin, D, grounds, spanMs) {
  const out = []; const bad = [];
  let worst = { s: 0, at: '' };
  for (const g of grounds) {
    for (const roles of [['tank'], FOUR]) {
      for (const risk of Object.keys(D.RISKS)) {
        let last = T0, longest = 0;
        const r = play(P, g.id, g.L, roles, { spanMs, windowMs: 600000, plan: { risk, danger: g.start }, bag: fed,
          onWindow: (w) => { for (const e of w.events || []) { const b = w.units && w.units[e.t]; if (e.type === 'kill' && b && P.MONSTERS[b[0]]) { longest = Math.max(longest, e.atMs - last); last = e.atMs; } } } });
        const tag = g.id + ' L' + g.L + ' ' + (roles.length === 1 ? 'alone' : 'four') + ' ' + risk;
        const nk = Object.values(r.ends).filter((e) => e.reason === 'no_kills');
        out.push(tag + ' ' + Math.round(longest / 1000) + ' s');
        if (longest > worst.s * 1000) worst = { s: Math.round(longest / 1000), at: tag };
        if (nk.length) bad.push(tag + ' ended no_kills');
        if (longest > GAP_SHARE * spanMin * 60000) bad.push(tag + ': a gap of ' + Math.round(longest / 1000) + ' s between kills');
        if (!r.kills) bad.push('CONTROL: ' + tag + ' killed nothing (' + JSON.stringify(Object.values(r.ends).map((e) => e.reason)) + ')');
      }
    }
  }
  console.log('  quiet-gaps (longest gap between kills, ' + spanMs / 60000 + ' min hunts): worst ' + worst.s + ' s (' + worst.at + ') of a ' + spanMin * 60 + ' s span | ' + out.join(' | '));
  return bad.length ? bad.join(' | ') : null;
}

const R = makeReport('hunt-core/no-kills');
const H = await imp(ROOT, 'src/data/hunt-sessions.js');
const SPAN = H.NO_KILL_END_MIN;

/** The cases named in `only` (all of them when absent), each answer prefixed with its name; a mutant runs only the cases its arm names.
    `stall`: the runner on the planted stall (STALL) far-under and late-joiner play; the others play `p`. */
async function allCases(root, p, only, stall = p) {
  const G = await imp(root, 'src/data/hunt-grounds.js');
  /* THE CELLAR'S QUIET ROOM AS A STAGE (play-ground.mjs stageOf): Level 10 heroes past its Level 5 exit; the subject is the no-kill end */
  const CELLAR = stageOf(G.HUNT_GROUNDS.mill_cellar);
  const out = [];
  for (const [name, f] of [['far-under', () => far(stall, SPAN)], ['party-kills', () => partyKills(p, SPAN, CELLAR)], ['late-joiner', () => lateJoiner(stall, SPAN)],
    ['restart', () => restart(root, p, SPAN)], ['yard', () => yard(p, SPAN, G)]]) {
    if (only && !only.includes(name)) continue;
    let w = null;
    try { w = await f(); } catch (e) { w = 'threw ' + (e && e.stack || e); }
    if (w) out.push(name + ': ' + w);
  }
  return out;
}

if (!inMutantBatch()) {
  const P = await loadPlay(ROOT);
  const st = plant([STALL], PLAY_TREES);
  try { for (const w of await allCases(ROOT, P, null, await loadPlay(st.root))) R.ok(false, w); } finally { st.done(); }
  const G = await imp(ROOT, 'src/data/hunt-grounds.js');
  const D = await imp(ROOT, 'src/data/danger.js');
  const HUNTS = await imp(ROOT, 'src/data/hunts.js');
  const grounds = Object.keys(G.OPEN_GROUNDS).map((id) => ({ id, L: HUNTS.HUNT_INDEX[id].band[0],
    start: Math.max(0, ((D.DANGER_GROUNDS[id] && D.DANGER_GROUNDS[id].floorStep) || 0) - D.DANGER.startMargin) }));
  let gaps = null;
  try { gaps = quietGaps(P, SPAN, D, grounds, 3600000); } catch (e) { gaps = 'threw ' + (e && e.stack || e); }
  R.ok(!gaps, 'quiet-gaps: ' + gaps);
}

const MUTANTS = [
  { name: 'the end never fires', edits: [['src/core/action-rules.js', '  no_kills: (hs, t) => Number.isInteger(hs.killAtMs) && t - Math.max(hs.killAtMs, Number(hs.huntFromMs) || 0) >= NO_KILL_END_MIN * 60000,', '  no_kills: () => false,']], cases: ['far-under'] },
  { name: 'a kill never resets the clock (a party that kills goes home)', edits: [['src/core/hunt/pull-cycle.js', '    inst.world.killAt = sc.atMs;\n', '']], cases: ['party-kills'] },
  { name: 'a blow counts as a kill', edits: [['src/core/hunt/damage.js', '  if (isMonster(target)) inst.world.fightAt = sc.atMs;\n', '  if (isMonster(target)) { inst.world.fightAt = sc.atMs; inst.world.killAt = sc.atMs; }\n']], cases: ['far-under'] },
  { name: 'the clock does not survive a settle cut', edits: [['src/core/hunt/pull-cycle.js', "    ['density', 'int'], ['killAt', 'int']]),", "    ['density', 'int']]),"]], cases: ['far-under', 'party-kills'] },
  { name: 'a fresh world keeps no clock of its own', edits: [['src/core/combat-sim.js', '          world.fightAt = world.killAt = atMs;\n', '          world.fightAt = atMs;\n']], cases: ['restart', 'far-under'] },
  { name: 'a late joiner reads the world\'s clock alone', edits: [['src/core/action-rules.js', 't - Math.max(hs.killAtMs, Number(hs.huntFromMs) || 0) >= NO_KILL_END_MIN * 60000', 't - hs.killAtMs >= NO_KILL_END_MIN * 60000']], cases: ['late-joiner'] },
  { name: 'a training session ends after the quiet span', edits: [['src/core/combat-sim.js', ' && !train ? world.killAt : null;', ' ? world.killAt : null;']], cases: ['yard'] },
  { name: 'a hero with no clock ends at once', edits: [['src/core/combat-sim.js', '    for (const m of members) m.hs.killAtMs = world && m.unitId !== null && !train ? world.killAt : null;\n', '    for (const m of members) m.hs.killAtMs = 0;\n']], cases: ['restart', 'party-kills', 'far-under'] },
];
/* four mutants a process (tests/_mutant-batch.mjs): each loads a planted copy of src and the edge settle, with the stall (every case it
   names plays as well there: a tank that kills still kills, and the end, the clock and the yard never read the reset) */
const WHYS = await judgeMutants(MUTANTS, async (mu) => {
  const p = plant([...mu.edits, STALL], PLAY_TREES);
  try {
    const w = await allCases(p.root, await loadPlay(p.root), mu.cases);
    return w.find((x) => mu.cases.some((c) => x.startsWith(c + ': '))) || null;
  } finally { p.done(); }
}, { per: 4 });
MUTANTS.forEach((mu, i) => R.ok(caughtBy(WHYS[i]), 'mutant "' + mu.name + '" was NOT caught' + missWhy(WHYS[i])));
if (!R.fails.length) console.log('  6 cases, ' + MUTANTS.length + ' mutants caught');
R.finish();
