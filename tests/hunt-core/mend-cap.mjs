// tests/hunt-core/mend-cap.mjs — A MONSTER HEALER SLOWS A PULL, NEVER HOLDS IT (the game designer's no-kills ruling, 2026-11-30,
// docs/design/redesign/12-targets.md section 10 NK-2; CONFLICTS.md 2026-11-30). Run by run-all.mjs. `--only a,b` runs just those cases and
// their mutants.
//
// The rule (src/data/monster-spells.js MEND_CAP, played by src/core/hunt/monster-spells.js THE MEND'S CAP): every mend of one pack's
// monsters on one pull, together, puts back at most MEND_CAP.pullPm permille of that pack's total max HP; past it the pack's menders start
// no mend until its next pull. Measured before it (lane/no-kills FINDING 2): the Pyre Priests' Mend held a Krell's Hold pull with no kill
// for up to 52 minutes, and an ordinary pull there put back more than the whole pack's health.
//
//   book-opens     a mender in the fight opens ONE book for its pack: the cap is mendCapOf of the summed max HP of the pack as the pull
//                  began (a packmate that fell in that very sub-step counts, a corpse of an earlier pull does not); another pack's mender
//                  out of the fight opens nothing; the book is a persisted pack field (it rides every settle cut)
//   book-caps      two menders share the book: their mends together put back exactly the cap, the last one only what was left, and
//                  once it is spent neither starts another mend for the rest of the pull
//   book-closes    the book stays open while any of the pack is still in the fight (a hero left: no holder, the monsters fighting on),
//                  closes when the pack is out of it (a fall back's reset), and the next pull opens a fresh one on the pack as it stands
//   krell-cuts     BROWSER CLOSED, the real settle: Krell's Hold at its floor, the start-bar four on Steady for 15 minutes, settled in
//                  ten-minute windows and in 45-second windows, mends the same to the point and kills the same (the book is persisted)
//   krell-closed   THE REGRESSION, BROWSER CLOSED: Krell's Hold at its floor (Level 85, the start a company that held it gets), the
//                  start-bar four (the play-ground fixture: ladder kit, the start bar), 3 h on Steady and on Careful: every pull ends
//                  inside 20 minutes, the kills never stop for 20 minutes, and nobody goes home. Without the cap Steady held a pull
//                  52 minutes on this seed (3140 s with no kill, then a fall back)
//   krell-viewed   THE REGRESSION, VIEWED: the four's tank and bow on Steady at the same floor for 280 s in the browser's live engine
//                  against the server's 16 s commits (tests/hunt-live.mjs's harness): a Pyre Priest's pack spends its book on the server,
//                  that pull's mends put back exactly the book and the pull is won; every commit matches the prediction, and every mend
//                  the server played is the browser's, instant and amount. (Not the four: a caster peer on the Danger scale is not
//                  predicted today, from the first commit on every ground; CONFLICTS.md 2026-11-30 lane/nk2-heal-cap)
//   mutants        each half of the rule planted back (tests/_mutant-batch.mjs, a batch a process)
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadCore, plant, makeReport, ROOT, hero, mon, world, groundRow, gridOf, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const imp = (root, p) => import(pathToFileURL(join(root, p)).href + sourceQuery(root));
const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);

async function load(root) {
  const M = await loadCore(root);
  M.MS = await imp(root, 'src/data/monster-spells.js');
  M.spells = await imp(root, 'src/core/hunt/monster-spells.js');
  M.tiers = await imp(root, 'src/core/hunt/dial.js');
  return M;
}

/* ── the unit fixtures (tests/hunt-core/monster-kinds.mjs's): a tank on the east room's edge, pack 0 pulled ── */
const H = (M, id, x, y, o) => hero(M, id, x, y, Object.assign({ kind: 'tank', role: 'tank', dist: 1, chase: true, tmode: 'nearest', stance: 'balanced',
  acc: 1000, maxHit: 6, def: 0, hp: 200, maxHp: 200, speed: 3200 }, o || {}));
const E = (M, id, pocket, x, y, target, o) => mon(M, id, pocket, x, y, Object.assign({ target }, o || {}));
const fight = (M, units) => Object.assign({ world: world(M, units, { phase: 'fight', leader: 1,
  packs: [{ aggro: true, holder: 1 }, { aggro: false, holder: null }, { aggro: false, holder: null }] }), ground: groundRow(), grid: gridOf(M), occ: null },
{ makeUnit: M.worldstate.makeUnit });
const sc = (M, seed) => {
  const events = [];
  return { atMs: 0, dtMs: 100, swing: 0, rng: M.rng.createRng(M.rng.hashSeed('mend-cap', seed || 1)), events, emit: (e) => events.push(e), track: () => {} };
};
/* the casts alone, sub-step by sub-step from `from` (nobody swings: the book is the subject) */
function casts(M, inst, t, from, n) {
  for (let i = from; i < from + n; i++) {
    t.atMs = i * 100;
    M.movement.occupancy(inst);
    M.spells.castSpells(inst, t);
    M.spells.dropCasts(inst, t);
  }
}
/* the test mend: three tiles, the shortest warning and cooldown the bounds allow, four times the caster's biggest hit */
const MEND = Object.freeze({ id: 't_capmend', n: 'Test Mend', shape: 'mend', range: 3, windupMs: 1200, cdMs: 2000, hitPm: 4000, element: null });
/** The test mend on the slime row, the switch on and the first-cast wait off, for `fn`; all put back. */
function withMend(M, fn) {
  const T = M.MS.MONSTER_SPELLS, row = M.MONSTERS.slime;
  const was = M.MS.SPELL_SWITCH.live, span = M.MS.SPELL_STAGGER.spanPm;
  const had = Object.prototype.hasOwnProperty.call(row, 'spells'), list = row.spells;
  const { id, ...spell } = MEND;
  M.MS.SPELL_SWITCH.live = true; M.MS.SPELL_STAGGER.spanPm = 0; T[id] = spell; row.spells = [id];
  try { return fn(); } finally {
    M.MS.SPELL_SWITCH.live = was; M.MS.SPELL_STAGGER.spanPm = span; delete T[id];
    if (had) row.spells = list; else delete row.spells;
  }
}
const capOf = (M, hp) => Math.floor((hp * M.MS.MEND_CAP.pullPm) / 1000);
const of = (t, type) => t.events.filter((e) => e.type === type);

/* ── the real ground: Krell's Hold at its floor, the start-bar four (tests/hunt-core/no-kills.mjs quiet-gaps' company) ── */
const FOUR = ['tank', 'ranger', 'mage', 'healer'];
const KRELL = 'krells_hold';
/* a hunt's food and a bow's arrows, enough that no supply end comes first */
const fed = (role) => ({ cooked_shrimp: { loaded: 50000 }, ...(role === 'ranger' ? { bronze_arrows: { loaded: 200000 } } : {}) });
const LIMIT_MS = 20 * 60000;
/* THE VIEWED HALF'S COMPANY (krell-viewed): the four's tank and bow. A caster peer on the Danger scale is not predicted today (CONFLICTS.md
   2026-11-30, lane/nk2-heal-cap: its basic magic shot rolls otherwise in the browser, from the first commit, on every ground), so the four
   cannot be viewed; the pair meets the same Pyre Priests in the same pulls */
const PAIR = ['tank', 'ranger'];
/* (the pull that spends the book runs from 308 to 516 s since a pack comes from all round its room, 2026-12-27) */
const VIEW_MS = 600000;
/* the seed whose Steady hunt the Mend held 52 minutes before the cap (measured, lane/nk2-heal-cap) */
const STALL_SEED = '-4611686018427387903';

async function floorOf(root) {
  const D = await imp(root, 'src/data/danger.js'), HU = await imp(root, 'src/data/hunts.js');
  const row = D.DANGER_GROUNDS[KRELL];
  return { L: HU.HUNT_INDEX[KRELL].band[0], start: Math.max(0, ((row && row.floorStep) || 0) - D.DANGER.startMargin) };
}

/** One Krell's Hold hunt on the real settle: its pulls (start, end, why), its kills, mends and ends. */
function playKrell(P, F, risk, spanMs, windowMs, secret) {
  const T0 = Date.UTC(2026, 9, 18, 12, 0, 0);
  const pulls = [], kills = [], mends = [];
  let cur = null;
  const x = P.run(KRELL, F.L, FOUR, { spanMs, windowMs, plan: { risk, danger: F.start }, bag: fed, ...(secret ? { secret } : {}),
    onWindow: (w) => {
      for (const e of w.events || []) {
        const b = w.units && w.units[e.t];
        if (e.type === 'kill' && b && P.MONSTERS[b[0]]) kills.push(e.atMs);
        if (e.type === 'heal' && e.spell) mends.push(e.atMs + ':' + e.u + '>' + e.t + ':' + e.amount);
        if (e.type === 'pull') cur = { at: e.atMs };
        if (e.type === 'danger' && cur) { pulls.push({ ...cur, end: e.atMs, why: e.why }); cur = null; }
      }
    } });
  if (cur) pulls.push({ ...cur, end: T0 + spanMs, why: 'open' });
  let last = T0, gap = 0;
  for (const k of kills) { gap = Math.max(gap, k - last); last = k; }
  gap = Math.max(gap, T0 + spanMs - last);
  const longest = pulls.reduce((a, p) => Math.max(a, p.end - p.at), 0);
  return { pulls, kills: kills.length, mends, gap, longest, ended: x.ended };
}

const cases = {
  'book-opens': (M) => withMend(M, () => {
    if (!M.worldstate.FIELDS.pack.some(([n]) => n === 'mendCap') || !M.worldstate.FIELDS.pack.some(([n]) => n === 'mended')) return 'the book is not a persisted pack field';
    const c = E(M, 10, 0, 14, 3, 1, { kind: 'slime', hp: 20, maxHp: 20 });
    const b = E(M, 11, 0, 15, 3, 1, { hp: 1, maxHp: 40 });
    const fell = E(M, 12, 0, 15, 2, null, { alive: false, hp: 0, maxHp: 100, deadMs: 0 });      // fell in this very sub-step: of the pull
    const old = E(M, 13, 0, 16, 2, null, { alive: false, hp: 0, maxHp: 1000, deadMs: 500 });   // a corpse of an earlier pull: not
    const away = E(M, 14, 1, 4, 3, null, { kind: 'slime', hp: 20, maxHp: 20 });               // another pack's mender, out of the fight
    const hurt = E(M, 15, 1, 5, 3, null, { hp: 1, maxHp: 77 });
    const inst = fight(M, [H(M, 1, 13, 3), c, b, fell, old, away, hurt]);
    const t = sc(M, 1);
    casts(M, inst, t, 0, 1);
    const [pk, other] = inst.world.packs;
    const want = capOf(M, 20 + 40 + 100);
    if (pk.mendCap !== want || pk.mended !== 0) return 'the pulled pack\'s book reads ' + pk.mendCap + ' (' + pk.mended + ' mended), want ' + want + ' (the pack as the pull began: 20 + 40 + 100)';
    if (M.MS.mendCapOf(160) !== want) return 'mendCapOf(160) is ' + M.MS.mendCapOf(160) + ', not floor(160 x ' + M.MS.MEND_CAP.pullPm + ' / 1000)';
    if (other.mendCap !== null || other.mended !== 0) return 'a pack out of the fight opened a book: ' + JSON.stringify(other);
    const sp = of(t, 'spell');
    if (sp.length !== 1 || sp[0].t !== 11) return 'the pulled mender did not start its mend on the hurt packmate: ' + JSON.stringify(sp);
    /* the book rides a settle cut: the persisted world keeps it */
    const back = M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(inst.world))));
    return back.packs[0].mendCap === want && back.packs[0].mended === 0 && back.packs[1].mendCap === null ? null : 'the stored world lost the book: ' + JSON.stringify(back.packs);
  }),

  'book-caps': (M) => withMend(M, () => {
    const [lo, top] = M.MS.spellHit(M.C.monsterMaxHit(M.tiers.atTier(M.MONSTERS.slime, null)), MEND);
    /* a packmate big enough that the book, about four rolls, is spent long before its missing health */
    const big = Math.ceil((4 * top * 1000) / M.MS.MEND_CAP.pullPm) + 100;
    const c1 = E(M, 10, 0, 14, 3, 1, { kind: 'slime', hp: 20, maxHp: 20 });
    const c2 = E(M, 11, 0, 14, 4, 1, { kind: 'slime', hp: 20, maxHp: 20 });
    const b = E(M, 12, 0, 15, 3, 1, { hp: 1, maxHp: big });
    const inst = fight(M, [H(M, 1, 13, 3), c1, c2, b]);
    const t = sc(M, 2);
    casts(M, inst, t, 0, 400);
    const cap = capOf(M, 40 + big);
    const heals = of(t, 'heal');
    const sum = heals.reduce((a, e) => a + e.amount, 0);
    if (!(cap >= 4 * lo)) return 'CONTROL: the book (' + cap + ') is not several rolls of [' + lo + ', ' + top + ']';
    if (sum !== cap || inst.world.packs[0].mended !== cap) return 'the pack\'s mends put back ' + sum + ' (book ' + inst.world.packs[0].mended + '), want exactly the cap ' + cap;
    if (b.hp !== 1 + cap) return 'the packmate stands at ' + b.hp + ', not 1 + ' + cap;
    if (!heals.some((e) => e.u === 10) || !heals.some((e) => e.u === 11)) return 'CONTROL: both menders did not mend (' + heals.map((e) => e.u) + ')';
    if (heals.some((e) => e.amount > top || e.amount < 1)) return 'a mend landed outside one roll of [' + lo + ', ' + top + ']: ' + heals.map((e) => e.amount);
    const spent = heals[heals.length - 1].atMs;
    const after = of(t, 'spell').filter((e) => e.atMs > spent);
    return after.length ? 'with the book spent at ' + spent + ' ms the menders still started ' + after.length + ' mends: ' + after.map((e) => e.u + '@' + e.atMs) : null;
  }),

  'book-closes': (M) => withMend(M, () => {
    const c = E(M, 10, 0, 14, 3, 1, { kind: 'slime', hp: 20, maxHp: 20 });
    const b = E(M, 11, 0, 15, 3, 1, { hp: 1, maxHp: 40 });
    const d = E(M, 12, 0, 15, 4, 1, { hp: 60, maxHp: 60 });
    const inst = fight(M, [H(M, 1, 13, 3), c, b, d]);
    const t = sc(M, 3);
    const pk = inst.world.packs[0];
    casts(M, inst, t, 0, 20);
    const first = capOf(M, 120);
    if (pk.mendCap !== first || !(pk.mended > 0)) return 'CONTROL: the first pull\'s book reads ' + pk.mendCap + ' with ' + pk.mended + ' mended (want ' + first + ', some mended)';
    const was = pk.mended;
    /* a hero left: the pack has no holder, but its monsters fight on: still the pull */
    pk.aggro = false; pk.holder = null;
    casts(M, inst, t, 20, 1);
    if (pk.mendCap !== first || pk.mended < was) return 'the book closed while the pack still fought: ' + JSON.stringify(pk);
    /* a fall back: the pack is reset, out of the fight, and its book closes */
    M.leash.resetPack(inst, 0, t);
    casts(M, inst, t, 21, 1);
    if (pk.mendCap !== null || pk.mended !== 0) return 'a pack out of the fight kept its book: ' + JSON.stringify(pk);
    /* the next pull, one packmate down since (an earlier corpse): a fresh book on the pack as it stands */
    d.alive = false; d.hp = 0; d.deadMs = 3000;
    b.hp = 1;
    pk.aggro = true; pk.holder = 1; c.target = 1; b.target = 1;
    casts(M, inst, t, 22, 1);
    return pk.mendCap === capOf(M, 60) && pk.mended === 0 ? null : 'the next pull\'s book reads ' + JSON.stringify(pk) + ', want ' + capOf(M, 60) + ' and none mended';
  }),

  'krell-cuts': async (M, root) => {
    const P = await loadPlay(root), F = await floorOf(root);
    const a = playKrell(P, F, 'steady', 15 * 60000, 600000);
    const b = playKrell(P, F, 'steady', 15 * 60000, 45000);
    if (!(a.mends.length > 3 && a.kills > 10)) return 'CONTROL: 15 min of Krell\'s Hold mended ' + a.mends.length + ' times and killed ' + a.kills;
    if (a.kills !== b.kills || a.mends.join('|') !== b.mends.join('|')) {
      const i = a.mends.findIndex((m, k) => m !== b.mends[k]);
      return 'a settle cut moved the pull\'s mends: ten-minute windows ' + a.mends.length + ' mends, ' + a.kills + ' kills; 45 s windows ' + b.mends.length + ', ' + b.kills
        + ' (first apart: ' + a.mends[i] + ' vs ' + b.mends[i] + ')';
    }
    return null;
  },

  'krell-closed': async (M, root) => {
    const P = await loadPlay(root), F = await floorOf(root);
    const out = [];
    for (const [risk, secret] of [['steady', STALL_SEED], ['careful', null]]) {
      const r = playKrell(P, F, risk, 3 * 3600000, 600000, secret);
      const say = risk + ' (Level ' + F.L + ', step ' + F.start + ', 3 h): ' + r.pulls.length + ' pulls, the longest ' + Math.round(r.longest / 1000) + ' s; '
        + r.kills + ' kills, the longest wait ' + Math.round(r.gap / 1000) + ' s; ' + r.mends.length + ' mends';
      if (process.env.MEND_CAP_LOG) console.log('  krell-closed ' + say);
      if (!(r.kills > 100 && r.pulls.length > 20)) return 'CONTROL: ' + say;
      if (r.longest >= LIMIT_MS) return 'a pull held ' + Math.round(r.longest / 60000) + ' min: ' + say;
      if (r.gap >= LIMIT_MS) return 'the kills stopped for ' + Math.round(r.gap / 60000) + ' min: ' + say;
      if (r.ended.length) return 'the four went home (' + r.ended.join(', ') + '): ' + say;
      out.push(say);
    }
    console.log('  krell-closed: ' + out.join(' | '));
    return null;
  },

  'krell-viewed': async (M, root) => {
    const { HARNESS: HL } = await import(pathToFileURL(join(root, 'tests/hunt-live.mjs')).href);
    const HM = await HL.load(root);
    const P = await loadPlay(root), F = await floorOf(root);
    const mis = PAIR.map((role, i) => {
      const mi = HL.memberOf(HM, 'k' + i, i, role, F.L);
      const equipment = P.kitFor(F.L, role);
      mi.huntId = KRELL; mi.gold = 1e9; mi.equipment = equipment;
      mi.skills = { ...mi.skills, ...Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, HM.XP.skillXpForLevel(k, F.L)])) };
      mi.huntSession = Object.assign({}, mi.huntSession, { bag: Object.fromEntries(Object.entries(fed(role)).map(([k, v]) => [k, { loaded: v.loaded, left: v.loaded }])) });
      mi.hero = Object.assign(HM.SPAWN.heroSetup({ weaponType: HM.HR.wornRoleKey(equipment, HM.ITEMS), options: {}, bar: P.refBar(KRELL), partyRoles: PAIR }),
        { lead: i === 0, risk: 'steady', danger: F.start });
      return mi;
    });
    /* the first book the server's commits show spent: its pocket and cap */
    let spent = null;
    const v = HL.run(HM, mis, VIEW_MS, { server: { hunt: KRELL }, onCommit: ({ t, srv }) => {
      if (spent || !srv.inst.world) return;
      const w = HM.WS.decode(JSON.parse(srv.inst.world));
      const p = w.packs.findIndex((pk) => Number.isInteger(pk.mendCap) && pk.mendCap > 0 && pk.mended === pk.mendCap);
      if (p >= 0) spent = { t, pocket: p, cap: w.packs[p].mendCap };
    } });
    const server = v.verdicts.flatMap((x) => x.tl.hunt_events);
    const mends = server.filter((e) => e.type === 'heal' && e.spell);
    const off = v.verdicts.filter((x) => x.v !== 'match');
    const last = v.verdicts.length ? v.verdicts[v.verdicts.length - 1].t : 0;
    const key = (e) => e.type + ':' + e.atMs + ':' + e.u + '>' + e.t + ':' + e.amount;
    const fedKeys = new Set(v.fed.events.map(key));
    const missing = mends.filter((e) => e.atMs < last && !fedKeys.has(key(e)));
    /* the spent book's pull: its start, its end and how it ended; what every mend in it put back */
    const pull = spent ? server.filter((e) => e.type === 'pull' && e.pocket === spent.pocket && e.atMs <= spent.t).pop() : null;
    const end = pull ? server.find((e) => e.type === 'danger' && e.atMs > pull.atMs) : null;
    const inPull = pull ? mends.filter((e) => e.atMs >= pull.atMs && (!end || e.atMs <= end.atMs)).reduce((a, e) => a + e.amount, 0) : 0;
    console.log('  krell-viewed (the pair, Steady): ' + v.verdicts.length + ' commits (' + off.length + ' off), ' + mends.length + ' mends; the book spent: '
      + JSON.stringify(spent) + ', its pull ' + (pull ? Math.round((pull.atMs - HL.T0) / 1000) : '?') + ' s to ' + (end ? Math.round((end.atMs - HL.T0) / 1000) + ' s (' + end.why + ')' : 'open') + ', mended ' + inPull);
    if (!spent || !pull) return 'browser closed: no Pyre Priest\'s pack spent its book in ' + VIEW_MS / 1000 + ' s (' + mends.length + ' mends)';
    if (inPull !== spent.cap) return 'browser closed: the spent pull\'s mends put back ' + inPull + ', not its book ' + spent.cap;
    if (!end || !['hold', 'climb'].includes(end.why)) return 'browser closed: the pull with the spent book was not won in the run: ' + JSON.stringify(end);
    if (!(v.verdicts.length >= 15) || off.length) return 'viewed: ' + off.length + ' of ' + v.verdicts.length + ' commits did not match the prediction (' + off.slice(0, 3).map((x) => x.t + ':' + x.v).join(', ') + ')';
    return mends.length && !missing.length ? null : 'viewed: ' + missing.length + ' of the server\'s ' + mends.length + ' mends were not the browser\'s';
  },
};
const MS = 'src/core/hunt/monster-spells.js';
const MUTANTS = [
  { name: 'the cap never binds', cases: ['book-caps', 'krell-closed'], edits: [[MS,
    'const mendLeft = (inst, u) => { const pk = packOf(inst, u); return bookOpen(pk) ? Math.max(0, pk.mendCap - (Number.isInteger(pk.mended) ? pk.mended : 0)) : 0; };',
    'const mendLeft = () => Infinity;']] },
  { name: 'a spent book still starts a mend', cases: ['book-caps'], edits: [[MS, '  if (mendLeft(inst, u) <= 0) return null;\n', '']] },
  { name: 'a landing ignores what the book has left', cases: ['book-caps'], edits: [[MS, 'healTaken(t, sc.rng.int(lo, top)), left);', 'healTaken(t, sc.rng.int(lo, top)));']] },
  { name: 'the book re-opens every sub-step (a pull\'s mends are never summed)', cases: ['book-caps'], edits: [[MS, '  if (!pk || bookOpen(pk)) return;\n', '  if (!pk) return;\n']] },
  { name: 'the book never closes', cases: ['book-closes'], edits: [[MS, '    pk.mendCap = null;\n    pk.mended = 0;\n', '']] },
  { name: 'the book closes when the holder goes, the pack still fighting', cases: ['book-closes'], edits: [[MS,
    "    if (inst.world.units.some((m) => isMonster(m) && m.alive && m.pocket === p && Number.isInteger(m.target))) continue;\n", '']] },
  { name: 'the book counts only the living (a packmate that fell as the pull began)', cases: ['book-opens'], edits: [[MS, '(m.alive || m.deadMs === 0)', 'm.alive']] },
  { name: 'the book counts an earlier pull\'s corpses', cases: ['book-opens'], edits: [[MS, '(m.alive || m.deadMs === 0)', '(m.alive || m.deadMs >= 0)']] },
  { name: 'the book is not persisted (a settle cut forgets it)', cases: ['book-opens', 'krell-cuts'], edits: [[MS,
    "  pack: Object.freeze([['mendCap', 'int?'], ['mended', 'int']]),", '  pack: Object.freeze([]),']] },
  { name: 'the cap is the whole pack\'s health', cases: ['book-opens'], edits: [['src/data/monster-spells.js',
    'export const mendCapOf = (packMaxHp) => Math.floor((Math.max(0, Math.floor(Number(packMaxHp) || 0)) * MEND_CAP.pullPm) / 1000);',
    'export const mendCapOf = (packMaxHp) => Math.max(0, Math.floor(Number(packMaxHp) || 0));']] },
];

const R = makeReport('hunt-core/mend-cap');
const at = process.argv.indexOf('--only');
const only = at > 0 ? new Set(String(process.argv[at + 1] || '').split(',')) : null;

async function allCases(root, names) {
  const M = await load(root);
  const out = [];
  for (const [name, f] of Object.entries(cases)) {
    if (names && !names.includes(name)) continue;
    let w = null;
    try { w = await f(M, root); } catch (e) { w = 'threw ' + (e && e.stack || e); }
    if (w) out.push(name + ': ' + w);
  }
  return out;
}

if (!inMutantBatch()) {
  for (const w of await allCases(ROOT, only ? [...only] : null)) R.ok(false, w);
}
casesDone(R);
const picked = MUTANTS.filter((mu) => !only || mu.cases.some((c) => only.has(c)));
const WHYS = await judgeMutants(picked, async (mu) => {
  /* the real settle and the live harness read beyond src/core and src/data: play-ground.mjs PLAY_TREES */
  const p = plant(mu.edits, PLAY_TREES);
  try {
    const w = await allCases(p.root, mu.cases);
    return w.find((x) => mu.cases.some((c) => x.startsWith(c + ': '))) || null;
  } finally { p.done(); }
}, { per: 4 });
if (process.env.MEND_CAP_WHY) picked.forEach((mu, i) => console.log('  mutant "' + mu.name + '" -> ' + String(WHYS[i]).slice(0, 300)));
picked.forEach((mu, i) => R.ok(caughtBy(WHYS[i]), 'mutant "' + mu.name + '" was NOT caught' + missWhy(WHYS[i])));
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + picked.length + ' mutants caught');
R.finish();
