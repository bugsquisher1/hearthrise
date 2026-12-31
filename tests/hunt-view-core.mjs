#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-view-core.mjs — THE HUNT SCREEN'S PURE RULES, IN NODE.
//
//   node tests/hunt-view-core.mjs           the rules
//   node tests/hunt-view-core.mjs --mutate  every planted defect must turn a NAMED rule RED; a copy that cannot load, a throw or a
//                                           line with no rule id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//
// mutant-anchors: src/hunt-view/ src/session/hunt-sections.js src/session/character-session.js src/session/envelope.js src/session/residue.js src/data/combat-text.js src/shell/hud-predict.js src/session/carry-intents.js src/render/source-names.js
// mutant-writes-tree: no — mutants are planted into a temp copy of src/
//
// Snapshot vs timeline (Tyler, 2026-10-17): the envelope's sections are the
// numbers and are REPLACED; the settle response's track and events are a
// timeline played smoothly, never restarted by a new envelope.
//   TL-1  an event id is delivered once, however many batches restate it
//   TL-2  A NEW ENVELOPE DOES NOT RESTART A RUNNING ANIMATION: a unit mid-step
//         stands where it stood a moment ago after a new envelope (same track
//         restated, a later server clock, a pose that agrees)
//   TL-3  a window gap holds the last pose: no newer step, no movement
//   TL-4  a pose that disagrees walks the unit there after its last step (no teleport)
//   TL-5  the timeline keys never enter the character's record
//   SEC-1 sections read null when absent or malformed; the next envelope without
//         `hunt_analyzer` leaves no analyzer behind (null replaces)
//   SEC-2 a party member's role comes from its weapon, never its outfit
//   SEC-4 an open hunt's carried supplies are its server hunt bag (left), none once it ended
//   SEC-3 the session clock runs on the server's clock from the settle its hunt_ms
//         was taken at: it never steps back between settles
//   FP-1  float defaults: the bleed badge off over regular monsters, on over
//         bosses; a saved toggle wins; a forged residue is bounded
//   INT-1 a settings change is ONE intent (hr_action_set_options with slot,
//         preset, options); ok re-reads the character; a refusal says why and re-reads it once (A20);
//         a dropped network or a rate limit reads nothing and leaves the record the very one it was (never written by the intent)
//   LOG-1 the combat log writes each event once, in plain words, by type
//   LOG-10 a hero's fall in a climb or a descent reads as the run says it ("was spat out", "was carried up"), never a death; a hunt's still does
//   LOG-6 a monster's spell winding up is named in the log (the screen marks it), and its hits read with the spell's own name
//   HUD-1 THE HUD BETWEEN SAVES (lane/c-settle-flush): the live ledger answers what the prediction played after a saved point, none
//         past its last swing, all of it before its first
//   HUD-2 the HUD shows the SAVED figures plus that, recomputed on every read: a save that credits less than the prediction ran
//         (it ran ahead) REPLACES it, the XP ring never shows a whole Level the save has not, and no prediction shows without one
//         LOOT IS NEVER PREDICTED: the Unsold loot value is the save's, as the list under it is (QA pass 11: 2 gp over "Nothing yet", 311 over 309)
//   HUD-3 display only: only the HUD's widgets and the Hunt Report's running totals read src/shell/hud-predict.js, and it asks the server nothing
//   HUD-5 between saves the hub reads the instant shown (hud-ledger.js playedAt): mana and uses inside a swing by its own events, none of what a
//         save already holds, and no pool over its max
//   HUD-4 on the Danger scale the gold line between saves reads the swing's coin multiple (the dial's coinPm, as payKill pays), not the
//         row's bare roll: the least a kill at coinPm 6400 can pay is 6.4 x its coin's floor, so a save only ever raises Gold Collected (2026-12-28)
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-5, step "Hunt view core"):
//  The hunt screen's pure rules: the visual timeline (events once, a new
//  envelope never restarts an animation, gaps hold, poses are walked to),
//  sections replace, roles from weapons, float defaults, intents only.
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = sourceQuery(ROOT);
const FIXTURE = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

async function load(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href + V);
  await (await u('src/hunt-view/marks-door.js')).loadMarks();   // the pictures that load after the town, in before the first frame
  return {
    T: await u('src/hunt-view/timeline.js'),
    P: await u('src/hunt-view/pulls.js'),
    RM: await u('src/render/reap-marks.js'),
    ST: await u('src/data/statuses.js'), RO: await u('src/data/roads.js'), BM: await u('src/hunt-view/big-moves.js'), LA: await u('src/hunt-view/lasting-ultimates-fx.js'), PK: await u('src/hunt-view/pack-ultimates-fx.js'),
    STATUSES: (await u('src/data/statuses.js')).STATUSES,
    BR: await u('src/render/big-move-marks.js'),
    MO: await u('src/data/world/motion.js'),
    FX: await u('src/hunt-view/scene-fx.js'),
    C: await u('src/session/character-session.js'),
    H: await u('src/session/hunt-sections.js'),
    F: await u('src/hunt-view/float-prefs.js'),
    R: await u('src/session/residue.js'),
    L: await u('src/hunt-view/combat-log.js'),
    CT: await u('src/data/combat-text.js'),
    CFG: await u('src/session/config.js'),
    HP: await u('src/shell/hud-predict.js'),
    HL: await u('src/hunt-view/hud-ledger.js'), MON: (await u('src/data/monsters.js')).MONSTERS,
    G: await u('src/data/hunt-grounds.js'),
    D: await u('src/core/hunt/danger.js'),
    base,
  };
}

/** A CharacterSession over a scripted server (no network, no timers that fire). */
function session(M, answers, clock) {
  const calls = [];
  const server = {
    rpc: async (name, args) => { calls.push({ name, args }); const a = answers[name]; return typeof a === 'function' ? a(args) : a || { ok: true, body: { ok: true } }; },
    accrue: async (body) => { calls.push({ name: 'hr-accrue', args: body }); const a = answers['hr-accrue']; return typeof a === 'function' ? a(body) : a; },
  };
  const cs = new M.C.CharacterSession({ slot: 0, uid: '11111111-2222-3333-4444-555555555555', server, setTimer: () => 0, clearTimer: () => {}, now: () => clock.t });
  return { cs, calls };
}

async function rules(M) {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + ': ' + msg); };

  { // TL-1, TL-3, TL-4 on the bare timeline
    const tl = M.T.createTimeline({ delayMs: 0, tileMs: 300 });
    const got = [];
    tl.subscribe((e) => got.push(e.key));
    const batch = { serverNowMs: 10000, track: [{ u: 1, x: 0, y: 0, atMs: 9000 }, { u: 1, x: 1, y: 0, atMs: 10000 }],
      events: [{ id: 'a', type: 'dmg', atMs: 9500, u: 1, t: 2, amount: 3 }, { id: 'b', type: 'xp', atMs: 9900, u: 1, amount: 1 }] };
    tl.ingest(batch, 50000);
    tl.ingest(clone(batch), 50100);
    tl.advance(50100);
    tl.ingest(clone(batch), 50200);
    tl.advance(50300);
    ok('TL-1', got.join(',') === 'i:a,i:b', 'each event once, got ' + got.join(','));
    const far = tl.positionAt(1, 90000);
    ok('TL-3', far && far.x === 1 && far.y === 0 && far.moving === false, 'a window gap must hold the last tile, got ' + JSON.stringify(far));
    tl.reconcile({ at_ms: 10100, units: [{ u: 1, x: 3, y: 0 }] });
    const at = tl.positionAt(1, 50000 + 400);   // server 10400: the walk toward the pose has begun, not jumped
    const done = tl.positionAt(1, 50000 + 2000);
    ok('TL-4', at && at.x > 1 && at.x < 3 && done && done.x === 3, 'a disagreeing pose must be walked to, got ' + JSON.stringify(at) + ' then ' + JSON.stringify(done));
  }

  { // TL-17 A PULL (the Chain Scythe): the monster slides to the hero over its own short time, whole path seen; a step on its own feet in the
    // same instant gives way to it, and an ordinary step stays as it was. The chain follows the hook's hit, the sweep a full circle.
    const track = [{ u: 2, x: 0, y: 0, atMs: 9000 }, { u: 2, x: 1, y: 0, atMs: 10000 }, { u: 2, x: 5, y: 0, atMs: 10000 }, { u: 3, x: 4, y: 4, atMs: 10000 }];
    M.P.markPulls(track, [{ type: 'status_on', atMs: 10000, t: 2, status: 'pulled' }, { type: 'status_on', atMs: 10000, t: 3, status: 'bleed' }]);
    ok('TL-17', track.length === 3 && track[1].x === 5 && track[1].pull === true && track[2].pull === undefined, 'a pull must take the place of a walk in the same instant, got ' + JSON.stringify(track));
    /* A HOOK moves the hero: the cast's own instant and the tiles between; a step on foot in a cast that did not move it stays a walk */
    const leap = [{ u: 1, x: 1, y: 0, atMs: 500 }, { u: 1, x: 5, y: 0, atMs: 500 }, { u: 1, x: 6, y: 0, atMs: 900 }], cast = (atMs) => ({ type: 'cast', atMs, u: 1, ability: 'far_hook' });
    M.P.markPulls(leap, [cast(500), cast(900)], new Map([[1, { x: 0, y: 0 }]]));
    ok('TL-17', leap.map((s) => s.x + ':' + (s.pull === true)).join() === '5:true,6:false', 'a hook slides the hero and only then, got ' + JSON.stringify(leap));
    const tl = M.T.createTimeline({ delayMs: 0, tileMs: 300 });
    tl.ingest({ serverNowMs: 10000, track }, 50000);
    const ms = M.RM.REAP_LOOK.slideMs, p = (k) => tl.positionAt(2, 50000 + ms * k);
    const [q, h, end] = [p(0.25), p(0.5), p(1)];
    ok('TL-17', q && h && end && q.x > 0 && q.x < 1.2 && Math.abs(h.x - 2.5) < 0.1 && end.x === 5 && !end.moving && h.fade === undefined, 'a pull must be a quick eased slide, got ' + JSON.stringify([q, h, end]));
    /* CAUGHT MID-STEP, AND WALKING ON BEFORE IT HAS LANDED (Tyler 2026-12-25, "a bit janky at times"): no frame jumps, on any refresh rate */
    for (const [why, rows] of [['caught halfway through a step', [[0, 0, 9000, 300], [1, 0, 9850, 300], [5, 0, 10000, ms, true]]],
      ['walking on 0.1 s after it is caught', [[0, 0, 9000, 300], [4, 0, 10000, ms, true], [5, 0, 10100, 300], [6, 0, 10400, 300]]]]) {
      for (const fps of [30, 60, 144]) {
        const live = M.T.createTimeline({ delayMs: 0, tileMs: 300 });
        live.ingest({ serverNowMs: 10000, track: rows.map(([x, y, atMs, dur, pull]) => ({ u: 1, x, y, atMs, dur, pull })) }, 50000);
        let most = 0, was = null;
        for (let t = 49800; t <= 50800; t += 1000 / fps) { const at = live.positionAt(1, t); if (was) most = Math.max(most, Math.hypot(at.x - was.x, at.y - was.y)); was = at; }
        /* five tiles over the slide, at the eased middle's 1.5 x its mean pace, and a walk's own pace on top */
        const cap = (5 * 1.5 / ms + 1 / 300) * (1000 / fps);
        ok('TL-17', most <= cap && was.x === rows[rows.length - 1][0], `${why}, ${fps} fps: a frame moved it ${most.toFixed(2)} tiles (want ${cap.toFixed(2)} at most), and it stands at ${was.x}`);
      }
    }
    const near = [{ u: 1, x: 1, y: 0, atMs: 500 }];
    M.P.markPulls(near, [{ ...cast(500), t: 2 }], new Map([[1, { x: 0, y: 0 }], [2, { x: 2, y: 0 }]]));
    ok('TL-17', near[0].pull === true, 'a hook of one tile is a slide too, got ' + JSON.stringify(near));
    const kinds = (ev) => M.FX.reapFx({ atMs: 1, u: 1, t: 2, ...ev }, 0).map((e) => (e.sweep ? 'sweep' : 'chain')).join();
    ok('TL-17', kinds({ type: 'dmg', ability: 'reap' }) === 'chain' && kinds({ type: 'cast', ability: 'full_circle' }) === 'sweep' && kinds({ type: 'dmg', ability: 'long_cut' }) === '' && kinds({ type: 'cast', ability: 'reap' }) === '', 'the chain is the hook\'s, the sweep the circle\'s');
    const away = (list) => Math.max(...list.map((c) => c.x)), L = M.RM.REAP_LOOK;
    ok('TL-17', away(M.RM.chainPixels(0, 0, 90, 0, 10, 1)) >= 90 && !M.RM.chainPixels(0, 0, 90, 0, L.chainMs, 1).length && !M.RM.chainPixels(0, 0, 90, 0, 10, 0).length && away(M.RM.sweepPixels(0, 0, L.sweepMs / 2, 1)) >= L.sweepR && !M.RM.sweepPixels(0, 0, L.sweepMs, 1).length, 'the chain reaches the monster, both end, and a slider at 0 draws neither');
  }

  { // TL-18 A HELD BLOW (big-moves.js HM-1, HM-2): a leap's or a gather's blow lands on screen when the body or the fire does; until then the bar is
    // full and the monster stands, even across a save that already has it dead; another hero's blow in the same instant is not held
    const boom = M.MO.GATHER_MOTION.boomMs, land = 520, at = 10000;
    const events = [{ type: 'dmg', atMs: at, u: 9, t: 2, amount: 5, ability: 'basic' }, { type: 'cast', atMs: at, u: 1, t: 2, ability: 'fireball', gather: { x: 4, y: 0 } },
      { type: 'status_on', atMs: at, u: 1, t: 2, status: 'pulled' }, { type: 'dmg', atMs: at, u: 1, t: 2, amount: 95, ability: 'fireball' }, { type: 'kill', atMs: at, u: 1, t: 2 }, { type: 'status_on', atMs: at, u: 1, t: 2, status: 'stunned' },
      { type: 'dmg', atMs: at, u: 9, t: 3, amount: 7, ability: 'basic' }].map((e, i) => ({ id: at + '.' + i, ...e }));
    const track = [{ u: 2, x: 0, y: 0, atMs: 9000 }, { u: 2, x: 4, y: 0, atMs: at }];
    M.P.markPulls(track, events);
    ok('TL-18', events.map((e) => e.atMs - at).join() === [0, 0, boom, boom, boom, boom, 0].join() && events[3].hitMs === at && events[3].burst === true, 'only what the gather did waits for the blast, got ' + JSON.stringify(events));
    const tl = M.T.createTimeline({ delayMs: 0, tileMs: 300 }), c = 50000;
    tl.ingest({ serverNowMs: at, track, events, units: { 2: ['rat', 100, 100] }, fromMs: 9000, endUnits: { 2: ['rat', 100, 0] }, toMs: at + 200 }, c);
    const hp = (ms) => tl.hpAt(2, c + ms).hp, x = (ms) => tl.positionAt(2, c + ms).x;
    ok('TL-18', hp(-1) === 100 && hp(100) >= 90 && hp(boom - 1) >= 90 && hp(boom + 1) === 0 && tl.heldAt(2, c + 100) && !tl.heldAt(2, c + boom + 1), 'the bar must hold until the blast, got ' + [hp(-1), hp(100), hp(boom - 1), hp(boom + 1)]);
    ok('TL-18', x(M.MO.GATHER_MOTION.flyMs) === 0 && x(M.MO.GATHER_MOTION.flyMs + 260) > 1 && x(boom - 1) === 4, 'a gathered monster waits for the fire, then slides in before it goes off, got ' + [x(M.MO.GATHER_MOTION.flyMs), x(710), x(boom - 1)]);
    { // HM-2: a held monster is drawn up and round the fire wherever it stood, two never on one spot, and is back on its own tile once thrown out
      const G = M.MO.GATHER_MOTION, by = { x: 4, y: 0 }, ev = { type: 'cast', atMs: 0, u: 1, ability: 'fireball', gather: by, lifts: [2, 3] }, foes = { 2: { x: 4, y: 0 }, 3: { x: 4, y: 1 } };
      const hop = new Map(M.BM.hopsOf(ev, 0, (u) => foes[u])), pose = (u, ms) => ({ ...M.BM.heldAt(hop.get(u), ms, foes[u].x, foes[u].y), up: M.BM.hopOf(hop.get(u), ms) }), mid = G.flyMs + G.riseMs + 50, past = G.boomMs + G.outMs;
      const a = pose(2, mid), b = pose(3, mid);
      ok('TL-18', a.up === G.up && b.up === G.up && Math.hypot(a.x - 4, a.y) > 0.5 && Math.hypot(a.x - b.x, a.y - b.y) > 0.9, 'the fire must carry both round it off the ground, got ' + JSON.stringify([a, b]));
      ok('TL-18', [G.flyMs, past].every((ms) => pose(3, ms).up === 0 && pose(3, ms).x === 4 && pose(3, ms).y === 1), 'before the fire is there and once thrown out it stands on its tile, got ' + JSON.stringify([pose(3, G.flyMs), pose(3, past)]));
      const casts = [{ id: 'c', type: 'cast', atMs: 0, u: 1, t: 2, ability: 'fireball', gather: by }, { id: 's', type: 'status_on', atMs: 0, u: 1, t: 2, status: 'stunned' }]; M.P.markPulls([], casts);
      ok('TL-18', String(casts[0].lifts) === '2', 'the cast names whom it lifts, got ' + casts[0].lifts);
      const calm = [{ id: 'c', type: 'cast', atMs: 0, u: 1, t: 2, ability: 'fireball', gather: by }, { id: 'p', type: 'status_on', atMs: 0, u: 1, t: 2, status: 'pulled' }, { id: 'd', type: 'dmg', atMs: 0, u: 1, t: 2, amount: 9, ability: 'fireball' }]; M.P.markPulls([], calm); M.P.markPulls([], casts); M.P.markPulls([], casts);
      ok('TL-18', calm[2].atMs === 0 && !calm[2].burst && M.BM.bigSteps(calm).size === 0 && M.BM.bigFx(calm[0], 0, () => by).length === 0 && !casts[0].plain, 'a gather that lifts nobody is the ordinary Fireball, at once, got ' + JSON.stringify(calm));
    }
    { // HM-6: a wave strikes the near before the far, lifts only whom it carries off and leaves the heal alone
      const at = 5000, feet = { 1: { x: 0, y: 0 }, 2: { x: 2, y: 0 }, 3: { x: 5, y: 0 } }, stood = () => new Map(Object.entries(feet).map(([k, v]) => [Number(k), v])), spot = (u) => feet[u];
      const hit = (t, ability) => ({ type: 'dmg', atMs: at, u: 1, t, amount: 9, ability }), when = (evs, t) => evs.filter((e) => e.type === 'dmg' && e.t === t).map((e) => e.atMs - at), named = (evs) => evs.map((e, i) => ({ id: 'w' + i, ...e }));
      const wave = named([{ type: 'cast', atMs: at, u: 1, t: 1, ability: 'circle_of_renewal', wave: 700 }, { type: 'heal', atMs: at, u: 1, t: 1, amount: 50 }, hit(2), hit(3), { type: 'status_on', atMs: at, u: 1, t: 3, status: 'stunned' }]), carried = [{ u: 3, x: 8, y: 0, atMs: at }]; M.P.markPulls(carried, wave, stood());
      const thrown = M.BM.hopsOf(wave[0], 0, spot), hop = (thrown[0] || [0, {}])[1], still = M.BM.heldAt(hop, hop.at + 200, 5, 0), up = M.BM.hopOf(hop, hop.at + 200), [ride] = carried;
      ok('TL-18', wave[1].atMs === at && when(wave, 2)[0] > 0 && when(wave, 3)[0] > when(wave, 2)[0] && when(wave, 3)[0] <= 700 && wave[4].atMs === wave[3].atMs, 'the heal lands at once and the wave reaches the near foe first, got ' + JSON.stringify(wave.map((e) => e.atMs - at)));
      ok('TL-18', thrown.length === 1 && thrown[0][0] === 3 && still.x === 5 && up > 10 && ride.pull === true && ride.wait === when(wave, 3)[0] && ride.wait === hop.at && ride.dur >= hop.ms, 'only what the wave carries off is lifted, from where it stood, as the wave gets there, and it slides to where it was left, got ' + JSON.stringify([thrown, still, up, ride]));
      ok('TL-18', ((M.BM.bigFx(wave[0], 0, spot)[0] || { paint: () => [] }).paint([0, 0], 300, 1, (x, y) => [x * 32, y * 32])).length > 100, 'the wave is drawn');
    }
    { // PK-1, PK-2, HM-9, HM-10: a launched pack hangs in the air and comes down where it stood; a pinned one lies there until the javelins go home; a run passes each foe on its number and ends on the hero's tile; pages fly from the fallen
      const at = 5000, feet = { 1: { x: 0, y: 0 }, 2: { x: 2, y: 0 }, 3: { x: 3, y: 1 } }, stood = () => new Map(Object.entries(feet).map(([k, v]) => [Number(k), v])), spot = (u) => feet[u], mid = (x, y) => [x * 32, y * 32];
      const move = (how, loop, more = []) => { const evs = [{ type: 'cast', atMs: at, u: 1, t: 2, ability: 'x', loop, how }, ...[2, 3, 2, 3].map((t) => ({ type: 'dmg', atMs: at, u: 1, t, amount: 9, ability: 'x' })), ...more].map((e, i) => ({ id: how + i, ...e })); M.P.markPulls([], evs, stood()); return evs; };
      const when = (evs, t) => evs.filter((e) => e.type === 'dmg' && e.t === t).map((e) => e.atMs - at), inked = (ev, t) => M.BM.bigFx(ev, 0, spot).filter((f) => t >= f.start && t < f.start + f.life).reduce((n, f) => n + f.paint(mid(f.x || 0, f.y || 0), t - f.start, 1, mid).length, 0);
      const held = (how, status) => move(how, 420, [2, 3].map((t) => ({ type: 'status_on', atMs: at, u: 1, t, status }))), fly = held('loft', 'aloft'), hops = new Map(M.BM.hopsOf(fly[0], 0, spot)), [out] = when(fly, 2), AIR = M.ST.STATUSES.aloft.durationMs, PIN = M.ST.STATUSES.pinned.tornMs;
      const seen = (ev, t) => M.PK.packFx(ev, 0, spot).filter((f) => t >= f.start && t < f.start + f.life).reduce((n, f) => n + f.paint(mid(f.x || 0, f.y || 0), t - f.start, 1, mid).length, 0), up = (t, ms) => { const h = hops.get(t); return h ? M.BM.hopOf(h, h.at + ms) : -1; };
      ok('TL-18', hops.size === 2 && when(fly, 3)[0] > out && [2, 3].every((t) => up(t, AIR / 2) > 60 && up(t, AIR) === 0) && up(2, AIR / 2) !== up(3, AIR / 2) && M.BM.heldAt(hops.get(2), out + AIR, 2, 0).x === 2 && seen(fly[0], out + 100) > 300 && seen(fly[0], out + AIR + 60) > 60, 'the pack hangs high for its whole time, each at its own height, and comes down where it stood, got ' + JSON.stringify([hops.size, out, up(2, AIR / 2), up(3, AIR / 2), up(2, AIR), seen(fly[0], out + 100), seen(fly[0], out + AIR + 60)]));
      const pin = held('pin', 'pinned'), lies = M.BM.hopsOf(pin[0], 0, spot);
      ok('TL-18', lies.length === 2 && lies.every(([, h]) => h.lies === true && h.ms === PIN) && when(pin, 3)[0] > when(pin, 2)[0] && [when(pin, 2)[0] + 50, PIN / 2, when(pin, 2)[0] + PIN + 200].every((ms) => seen(pin[0], ms) > 20), 'a pinned pack lies there, and its javelins are drawn out, standing and home, got ' + JSON.stringify(lies));
      const late = [{ type: 'cast', atMs: at, u: 1, t: 2, ability: 'x', loop: 420, how: 'loft' }, { type: 'dmg', atMs: at, u: 1, t: 2, amount: 9, ability: 'x' }]; M.P.markPulls([{ u: 1, x: 30, y: 0, atMs: at + 4000 }], late, stood());
      ok('TL-18', late[1].atMs - at === out, 'a cast is timed from where the hero stood, not from where it walks later, got ' + (late[1].atMs - at));
      const run = move('dash', 1500), [, path] = M.BM.hopsOf(run[0], 0, spot)[0] || [0, { at: 0, ms: 1 }], pass = [2, 3].flatMap((t) => when(run, t).map((ms) => { const p = M.BM.heldAt(path, ms, 0, 0); return Math.hypot(p.x - feet[t].x, p.y - feet[t].y); })), steps = Array.from({ length: 95 }, (_, i) => M.BM.heldAt(path, i * 16, 0, 0));
      ok('TL-18', pass.every((d) => d < 0.05) && Math.hypot(steps[94].x, steps[94].y) < 0.1 && steps.every((p, i) => !i || Math.hypot(p.x - steps[i - 1].x, p.y - steps[i - 1].y) < 0.4) && inked(run[0], 500) > 60, 'the runner is on each foe as it strikes it, never jumps, and ends on its own tile, got ' + JSON.stringify(pass));
      ok('TL-18', inked({ type: 'status_on', atMs: at, u: 1, t: 3, from: 2, status: 'slow_rot' }, 400) > 100 && inked({ type: 'status_on', atMs: at, u: 1, t: 3, status: 'slow_rot' }, 400) === 0, 'pages fly from the fallen foe, and only then');
      // HM-12, HM-13: one javelin goes through a line, each foe struck as the point reaches it; an answer is thrown from the hand to the attacker; a Last Page on many sends few pages to each
      const spit = move('spit', 420).filter((e, i) => i !== 3 && i !== 4), [near, far] = [when(spit, 2)[0], when(spit, 3)[0]], back = M.BM.hopsOf(spit[0], 0, spot);
      ok('TL-18', near > 60 && far > near + 40 && far <= 420 && back.length === 2 && back[0][1].push.x > 0.2 && M.BM.heldAt(back[0][1], back[0][1].at + back[0][1].ms, 2, 0).x === 2 && inked(spit[0], near) > 20 && M.BM.bigFx(spit[0], 0, spot)[0].life > far, 'the javelin strikes the near foe first and flies on past the last, got ' + JSON.stringify([near, far, back]));
      // HM-18: a Signature's fire and a run go by their own name, every ability by the ability's (an Ultimate has a name of its own)
      const named = [{ leap: 1 }, { wave: 1 }, { gather: 1 }, ...['dash', 'toss', 'spit'].map((how) => ({ loop: 1, how })), {}, { leap: 1, plain: true }].map((e) => M.BM.bigName(e)).join('|');
      ok('TL-18', named === `||Updraft|${M.RO.ALWAYS_ON.crosswind ? 'Through the Ranks' : ''}||||`, 'a big move with no ability of its own stands under its own name, got ' + named);
      const threw = (ability, t) => inked({ type: 'dmg', atMs: at, u: 1, t: 2, amount: 4, ability }, t); ok('TL-18', threw('gatekeepers_answer', 150) > 20 && threw('gatekeepers_answer', 230) === 0 && threw('basic', 150) === 0, 'the answer is a javelin in flight, and a basic attack is not');
      // HM-19: a tank knocked down falls, lies there and gets up the way it fell, on its own tile, for as long as the status holds it
      const downMs = M.STATUSES.knocked_down.durationMs, [, floor] = M.BM.hopsOf({ type: 'status_on', atMs: at, u: 2, t: 1, status: 'knocked_down' }, 0, spot)[0] || [0, null], lay = [100, downMs / 2, downMs - 100, downMs].map((ms) => M.BM.layAt(floor, ms));
      ok('TL-18', JSON.stringify(lay) === JSON.stringify([100, downMs / 2, 100, null]) && M.BM.hopOf(floor, downMs / 2) === 0 && M.BM.heldAt(floor, downMs / 2, 5, 0).x === 5 && M.BM.layAt({ at: 0, ms: 900 }, 100) === null, 'a knocked down tank falls, lies and gets up, got ' + JSON.stringify(lay));
      ok('TL-18', threw('burst', 120) > 60, 'a bursting body shows on whom it strikes');
      const pages = (status) => inked({ type: 'status_on', atMs: at, u: 1, t: 3, from: 2, status }, 420); ok('TL-18', pages('last_page') > 60 && pages('last_page') < pages('slow_rot') * 0.6, 'a Last Page that falls on many leaves them in view, got ' + pages('last_page') + ' of ' + pages('slow_rot'));
    }
    { // LA-1 to LA-4, HM-15: the ground a leap breaks lies broken as long as it slows; two axes circle the hero across from each other and come home; a fuse stands in its enemy and goes off
      // where that enemy is by then; the mage burns for its whole time; a toppled brute strikes the ones it falls on after itself
      const S = M.STATUSES, feet = { 1: { x: 0, y: 0 }, 2: { x: 2, y: 0 }, 3: { x: 3, y: 0 } }, spot = (u) => feet[u], mid = (x, y) => [x * 32, y * 32], drawn = (fx, t) => (fx || []).filter((f) => t >= f.start && t < f.start + f.life).reduce((n, f) => n + f.paint(mid(f.x || 0, f.y || 0), t - f.start, 1, mid).length, 0);
      const lands = M.BM.bigFx({ type: 'cast', u: 1, t: 2, ability: 'hammerfall', leap: 520 }, 0, spot), slow = S.broken_ground.durationMs, plain = M.BM.bigFx({ type: 'cast', u: 1, t: 2, ability: 'overhead_smash', leap: 520 }, 0, spot);
      ok('TL-18', drawn(lands, slow - 1500) > 200 && lands.filter((f) => f.low).length === 1 && drawn(lands, slow + 1) === 0 && drawn(plain, slow - 1500) === 0, 'the ground lies broken for as long as it slows, and only under Hammerfall');
      const ms = S.axes_aloft.durationMs, at = (side, t) => M.LA.circleAt(feet[1], side, t, ms), away = (p) => Math.hypot(p.x, p.y), turns = Array.from({ length: 40 }, (_, i) => 400 + i * 180);
      ok('TL-18', away(at(0, 0)) < 0.01 && away(at(1, ms)) < 0.01 && turns.every((t) => { const [a, b] = [at(0, t), at(1, t)]; return Math.abs(a.x + b.x) < 0.01 && Math.abs(a.y + b.y) < 0.01 && away(a) > 1 && away(a) < 1.8; }), 'both axes circle the hero across from each other, and leave and end in the hands');
      const fly = M.LA.lastingFx({ type: 'status_on', status: 'axes_aloft', u: 1, t: 1 }, 0, spot); ok('TL-18', fly.length === 2 && fly.every((f) => f.follow === 1 && f.ends === 1) && drawn(fly, 1000) > 40, 'the axes are drawn round whoever threw them');
      const lit = M.LA.lastingFx({ type: 'status_on', status: 'fused', u: 1, t: 2 }, 0, spot); feet[2] = { x: 6, y: 0 }; const [boom] = M.LA.lastingFx({ type: 'status_off', status: 'fused', t: 2 }, 3000, spot);
      ok('TL-18', drawn(lit, 100) === 0 && drawn(lit, 2900) > 20 && lit[0].follow === 2 && lit[0].start + lit[0].life === S.fused.burstsMs && boom.x === 6 && drawn([boom], 3080) > 60, 'the arrow that struck stands lit in its enemy and goes off where that enemy ran');
      const burn = M.LA.lastingFx({ type: 'status_on', status: 'ablaze', u: 1, t: 1 }, 0, spot); ok('TL-18', drawn(burn, S.ablaze.durationMs - 700) > 60 && burn.some((f) => f.follow === 1), 'the mage burns for as long as its spells spread fire');
      const fell = [{ type: 'cast', atMs: 0, u: 1, t: 2, ability: 'topple', loop: 380, how: 'maul' }, ...[2, 3].map((t) => ({ type: 'dmg', atMs: 0, u: 1, t, amount: 9, ability: 'topple' }))].map((e, i) => ({ id: 'm' + i, ...e })); M.P.markPulls([], fell, new Map([[1, { x: 0, y: 0 }], [2, { x: 1, y: 0 }], [3, { x: 2, y: 0 }]]));
      ok('TL-18', fell[1].atMs === 380 && fell[2].atMs > 480, 'the brute is struck first, then what it falls on, got ' + JSON.stringify(fell.map((e) => e.atMs)));
      ok('TL-18', M.LA.lastingFx({ type: 'status_on', status: 'bleed', u: 1, t: 2 }, 0, spot) === null, 'anything else is not theirs');
    }
    let played = []; tl.subscribe((e) => played.push(e.type)); tl.advance(c + boom - 1); const early = played.join(); tl.advance(c + boom + 1);
    ok('TL-18', early === 'dmg,cast,dmg' && played.join() === 'dmg,cast,dmg,status_on,dmg,kill,status_on', 'the blow plays at the blast, once: ' + early + ' then ' + played);
    const back = M.T.createTimeline({ delayMs: 0, tileMs: 300 });
    back.ingest({ serverNowMs: at, track, events, units: { 2: ['rat', 100, 100] }, fromMs: 9000 }, c); back.rebase(at + 100, new Map());
    played = []; back.subscribe((e) => played.push(e.type)); back.advance(c + boom + 1);
    ok('TL-18', played.includes('kill'), 'a correction after the blow was settled must not lose it, got ' + played);
    back.ingest({ serverNowMs: at + 5000, events: [{ id: 'z.1', type: 'kill', atMs: at + 6000 + boom, hitMs: at + 6000, u: 1, t: 2 }] }, c + 5000); back.rebase(at + 5900, new Map());
    played = []; back.advance(c + 9000); ok('TL-18', played.length === 0, 'a blow settled after the correction goes with it, got ' + played);
    const hop = [{ u: 1, x: 5, y: 0, atMs: at }], down = [{ type: 'cast', atMs: at, u: 1, t: 2, ability: 'anvil_drop', leap: land }, { type: 'dmg', atMs: at, u: 1, t: 2, amount: 9, ability: 'anvil_drop' }];
    M.P.markPulls(hop, down, new Map([[1, { x: 0, y: 0 }]]));
    ok('TL-18', hop[0].pull === true && hop[0].dur === land && down[1].atMs === at + land && !down[1].burst, 'a leap flies its whole time and its blow lands with it, got ' + JSON.stringify([hop, down]));
    ok('TL-18', M.BM.hopOf({ at: 0, ms: land }, land / 2) > 20 && M.BM.hopOf({ at: 0, ms: land }, 0) === 0 && M.BM.hopOf({ at: 0, ms: land }, land) === 0 && M.BM.hopOf(undefined, 5) === 0, 'a leap goes up and comes down');
    { // several heroes' same burst on one spot is drawn once, at the strongest opacity; one begun later, or elsewhere, is drawn too
      const fx = [[0, 1, 4], [40, 2, 4], [500, 1, 4], [0, 1, 6]].map(([start, by, x]) => ({ id: 'vfx_burst', start, life: 900, lift: 0, by, x, y: 0 }));
      const got = M.FX.effectsAt(fx, 600, { first: [], drawn: new Map(), tl: null, alphaOf: (by) => by / 2 });
      ok('TL-18', got.length === 3 && got[0].alpha === 1, 'one burst from two heroes must not add up to a flash, got ' + JSON.stringify(got));
    }
    /* EASY ON THE EYES (Tyler 2026-12-25): each mark stays round its spot, starts small, and is gone at its end */
    const K = M.BR, wide = (l) => Math.max(0, ...l.map((q) => Math.hypot(q.x, q.y)));
    const marks = [(t) => K.slamPixels(0, 0, t, 1), (t) => K.blastPixels(0, 0, t, K.FIRE, 1)], ends = [K.BIG_MOVE_LOOK.slamMs, K.BIG_MOVE_LOOK.blastMs];
    marks.forEach((m, i) => { ok('TL-18', wide(m(16)) < 32 && m(16).length > 0 && [0.25, 0.5, 0.75].every((k) => wide(m(ends[i] * k)) < 90) && !m(ends[i]).length, 'mark ' + i + ' fills the screen or stays: ' + [16, ends[i] / 2].map((t) => wide(m(t)))); });
    ok('TL-18', !K.blastPixels(0, 0, 50, K.FIRE, 0).length && K.orbPixels(-90, 0, 0, 0, 700, 450, 610, K.FIRE, 1).length > 50 && !K.orbPixels(-90, 0, 0, 0, 1060, 450, 610, K.FIRE, 1).length, 'the owner\'s Effects slider off draws nothing, and the hanging fire ends as it goes off');
  }

  { // THE THROWN AXE (Tyler, 2026-12-28: "the floating axes look dumb"): in each of its eight turns, both ways round, a little over half a hero's height (38 art px), lit, shaded and
    // with its outline closed, and the streak behind it, never ahead of its edge
    const K = M.BR, T = K.BIG_MOVE_LOOK.axeTurnMs, still = [[0, 0]], moving = Array.from({ length: 14 }, (_, i) => [-4 * i, 0]);
    for (const side of [0, 1]) for (let n = 0; n < 8; n++) {
      const axe = K.axePixels(still, n * T, side, 1), at = new Map(axe.map((q) => [q.x + ',' + q.y, q.tone])), span = (k) => Math.max(...axe.map((q) => q[k])) - Math.min(...axe.map((q) => q[k])) + 1, long = Math.max(span('x'), span('y'));
      ok('TL-18', long >= 15 && long <= 22, 'axe ' + side + ' at turn ' + n + ' is ' + long + ' art px long');
      ok('TL-18', ['steel-white', 'steel-lit', 'steel', 'steel-dark', 'wood-lit', 'wood-dark'].every((t) => [...at.values()].includes(t)), 'axe ' + side + ' at turn ' + n + ' is flat: ' + [...new Set(at.values())]);
      ok('TL-18', axe.every((q) => q.tone === 'steel-edge' || [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([u, v]) => at.has((q.x + u) + ',' + (q.y + v)))), 'the outline of axe ' + side + ' is open at turn ' + n);
    }
    const flown = K.axePixels(moving, 8 * T, 0, 1), xs = flown.map((q) => q.x);
    ok('TL-18', Math.min(...xs) < -30 && Math.max(...xs) < 12, 'the streak runs behind the axe, got ' + [Math.min(...xs), Math.max(...xs)]);
  }

  { // TL-7 A CLOCK THAT STOOD (timeline.js T3c, QA pass 11): the client's clock stops while the server's runs on 10 minutes (a laptop asleep).
    // The first answer after it puts the view on the server's clock; a late answer, and a small drift either way, still ease.
    const tl = M.T.createTimeline({ delayMs: 0, tileMs: 300 });
    tl.ingest({ serverNowMs: 1000000 }, 50000);
    tl.ingest({ serverNowMs: 1016000 }, 50000 + 16000 + 4000);   // 4 s late
    ok('TL-7', Math.abs(tl.serverNowAt(70000) - 1019600) < 1, 'a late answer must ease in a tenth of the way, the server clock reads ' + tl.serverNowAt(70000));
    tl.ingest({ serverNowMs: 1032000 }, 82000 - 1500);           // 1.5 s early: skew
    ok('TL-7', Math.abs(tl.serverNowAt(80500) - 1030290) < 1, 'a small early answer must ease in a tenth of the way, the server clock reads ' + tl.serverNowAt(80500));
    tl.ingest({ serverNowMs: 1032000 + 600000 }, 80600);
    ok('TL-7', tl.serverNowAt(80600) === 1632000, 'after the client\'s clock stood 10 min the view reads ' + (1632000 - tl.serverNowAt(80600)) + ' ms behind the server');
  }

  { // TL-2, TL-5 through a real CharacterSession: a new envelope mid-animation
    const clock = { t: 100000 };
    const first = clone(FIXTURE);
    first.hunt_server_now_ms = 2000000;
    first.hunt_track = [{ u: 7, x: 4, y: 4, atMs: 1999000 }, { u: 7, x: 5, y: 4, atMs: 2000000 }];
    first.hunt.pose = { at_ms: 2000000, units: [{ u: 7, side: 'hero', x: 5, y: 4 }] };
    first.hunt_events = [{ id: 'e1', type: 'dmg', atMs: 1999900, u: 7, t: 101, amount: 2 }];
    let next = first;
    const { cs } = session(M, { hr_load: () => ({ ok: true, body: clone(next) }) }, clock);
    await cs.load();
    ok('TL-5', cs.read('hunt_track') === undefined && cs.read('hunt_events') === undefined && cs.read('hunt_server_now_ms') === undefined,
      'the timeline keys must stay out of the record');
    const delay = M.CFG.SESSION_CONFIG.huntPlaybackDelayMs;   // the session's playback delay (src/session/config.js)
    clock.t = 100000 + delay + 150;              // mid-step: server 2000150 of a 312 ms roll
    const before = cs.timeline.positionAt(7, clock.t);
    ok('TL-2', before && before.moving && before.x > 4 && before.x < 5, 'the fixture must be mid-step, got ' + JSON.stringify(before));
    const delivered = [];
    cs.timeline.subscribe((e) => delivered.push(e.key));
    cs.timeline.advance(clock.t);
    /* The next envelope a moment later: the same track and events restated, a later server clock that has drifted 40 ms. */
    next = clone(first);
    next.version = first.version + 1;
    next.hunt_server_now_ms = 2000000 + (clock.t - 100000) - 40;
    await cs.load();
    const after = cs.timeline.positionAt(7, clock.t);
    ok('TL-2', after && Math.abs(after.x - before.x) < 0.05 && after.moving, 'a new envelope moved a running animation from ' + JSON.stringify(before) + ' to ' + JSON.stringify(after));
    cs.timeline.advance(clock.t + 1000);
    ok('TL-2', delivered.filter((k) => k === 'i:e1').length === 1, 'a new envelope re-played an event: ' + delivered.join(','));
  }

  { // TL-9 THE AWAY STAMP'S CLOCK IS THE LATEST ANSWER'S (play gate 0e9ad42 F5: a page open across a day skip stamped "now" from the eased
    // playback offset, a day behind, beside that answer's numbers, and the return said "Away 23 h 38 min" over 11 kills; away-recap.js reads serverClockOf)
    const clock = { t: 100000 };
    const first = clone(FIXTURE);
    first.hunt_server_now_ms = 2000000;
    let next = first;
    const { cs } = session(M, { hr_load: () => ({ ok: true, body: clone(next) }) }, clock);
    await cs.load();
    const DAY = 24 * 3600000;
    /* (the device's clock a day AHEAD: the eased offset lags it still; a server clock moved on is taken whole, TL-7) */
    next = clone(FIXTURE); next.hunt_server_now_ms = 2000000 + 1000;
    clock.t = 101000 + DAY;
    await cs.load();
    const truth = 2000000 + 1000, got = M.H.serverClockOf(cs), eased = M.H.serverNowOf(cs);
    ok('TL-9', Number.isFinite(got) && Math.abs(got - truth) < 1000 && Math.abs(eased - truth) > 3600000,
      'after a day jump the stamp clock must be the answer clock (' + truth + '), got ' + got + ' (eased playback clock ' + eased + ')');
  }

  { // SEC-3 THE SESSION CLOCK NEVER STEPS BACK (live v0.2.23, Andy: "the analyser seems to have slowed down"):
    // hunt_ms is hunted time up to the settle (`session.settled_to`); answers between settles restate it, later.
    // Read from each answer's arrival the clock fell back by the settle lag on every one of them (up to 10 s).
    const clock = { t: 100000 };
    const T = Date.parse(FIXTURE.now);
    let body = null;
    const at = (serverMs, settledMs) => {
      body = clone(FIXTURE); body.version = FIXTURE.version + Math.round(serverMs / 1000); body.now = new Date(T + serverMs).toISOString(); body.hunt_server_now_ms = T + serverMs;
      body.hunt_analyzer.session = Object.assign({}, body.hunt_analyzer.session, { settled_to: new Date(T + settledMs).toISOString() });
      body.hunt_analyzer.hunt_ms = 600000 + settledMs;
    };
    const { cs } = session(M, { hr_load: () => ({ ok: true, body: clone(body) }) }, clock);
    const shown = [];
    /* the server settles every 10 s; the browser's answers land every 3 s (start points, not settles) */
    for (let s = 0; s <= 30000; s += 250) {
      clock.t = 100000 + s;
      if (s % 3000 === 0) { at(s, s - (s % 10000)); await cs.load(); }
      shown.push([s, M.H.sessionClockMs(M.H.analyzerOf(cs), M.H.serverNowOf(cs))]);
    }
    const back = shown.filter(([, v], i) => i && v < shown[i - 1][1]);
    const off = shown.filter(([s, v]) => Math.abs(v - (600000 + s)) > 1000);
    ok('SEC-3', !back.length && !off.length, `the session clock stepped back ${back.length}x and was more than 1 s off the hunted time ${off.length}x (first ${JSON.stringify(back[0] || off[0])})`);
    body.hunt_analyzer.session.ended_at = body.now; body.version += 1;
    await cs.load();
    clock.t += 5000;
    ok('SEC-3', M.H.sessionClockMs(M.H.analyzerOf(cs), M.H.serverNowOf(cs)) === body.hunt_analyzer.hunt_ms, 'an ended hunt must read hunt_ms as sent');
  }

  { // SEC-1, SEC-2
    const clock = { t: 0 };
    let body = clone(FIXTURE);
    const { cs } = session(M, { hr_load: () => ({ ok: true, body: clone(body) }) }, clock);
    ok('SEC-1', M.H.analyzerOf(cs) === null && M.H.partyOf(cs) === null && M.H.settingsOf(cs) === null, 'an unloaded character has no sections');
    await cs.load();
    const a = M.H.analyzerOf(cs);
    ok('SEC-1', a && a.hero.kills === FIXTURE.hunt_analyzer.hero.kills && a.hero.perHour.levelXp === FIXTURE.hunt_analyzer.hero.per_hour.xp, 'the analyzer must read the section as sent');
    /* Tyler 2026-10-22: Level XP and training XP are never one number. The section's xp map carries the Level
       under `level` and each skill under its id: Level XP is the one key, training is the rest, by skill. */
    {
      const fx = FIXTURE.hunt_analyzer.hero;
      const train = Object.entries(fx.xp).filter(([k]) => k !== 'level');
      ok('SEC-1', a.hero.levelXp === fx.xp.level && a.hero.rawLevelXp === fx.raw_xp.level && train.length >= 2
        && a.hero.trainingXp === train.reduce((t, [, n]) => t + n, 0) && a.hero.perHour.trainingXp === fx.per_hour.training_xp,
        'Level XP must be the level key alone and training the skills: ' + JSON.stringify({ level: a.hero.levelXp, training: a.hero.trainingXp }));
      ok('SEC-1', JSON.stringify(a.hero.training) === JSON.stringify(train.sort((x, y) => y[1] - x[1]).map(([skill, n]) => ({ skill, xp: n, perHour: fx.skills[skill] ? fx.skills[skill].per_hour : null,
          nextMs: fx.skills[skill] && fx.skills[skill].eta_h > 0 ? Math.round(fx.skills[skill].eta_h * 3600000) : null }))),
        'the training rows must be each skill, most first, with the server\'s own rate: ' + JSON.stringify(a.hero.training));
      ok('SEC-1', a.party.training.every((r) => r.perHour === null && r.nextMs === null) && a.party.levelXp === FIXTURE.hunt_analyzer.party.xp.level,
        'the party view: its Level XP alone, per-skill rates unknown (the server sends none): ' + JSON.stringify(a.party.training));
    }
    /* GOLD IS COIN RECEIVED (Brannoc 10-22: the analyzer and summary counted unsold loot at its shop price as gold,
       5,386 gp shown for 2,443 gp credited): gold reads the server's coins, the loot's value is its own figure. */
    {
      const fx = FIXTURE.hunt_analyzer.hero;
      ok('SEC-1', a.hero.gold === fx.coins && a.hero.gold !== fx.gold && a.hero.lootValue === fx.loot_value && a.hero.perHour.goldAndLoot === fx.per_hour.gold,
        'gold must be the coins received and loot value its own line: ' + JSON.stringify({ gold: a.hero.gold, lootValue: a.hero.lootValue, coins: fx.coins, serverGold: fx.gold }));
    }
    /* Tracker r44: Next level in read 00:00:00 forever. It is the Level's eta (hero.level.eta_h), never a skill's: the fixture's maxed Melee carries eta_h 0. */
    ok('SEC-1', a.nextLevelMs === Math.round(FIXTURE.hunt_analyzer.hero.level.eta_h * 3600000) && a.nextLevelMs > 0 && FIXTURE.hunt_analyzer.hero.skills.melee.eta_h === 0, 'Next level in must be the Level eta, not a maxed skill 0 (got ' + a.nextLevelMs + ')');
    for (const [i, bad] of [null, 0, 'soon'].entries()) {
      body = clone(FIXTURE); body.version += 1 + i; body.hunt_analyzer.hero.level = { xp: 0, per_hour: 0, eta_h: bad };
      await cs.load();
      ok('SEC-1', M.H.analyzerOf(cs).nextLevelMs === null, 'a ' + JSON.stringify(bad) + ' Level eta must read unknown (null, shown as the dash), got ' + M.H.analyzerOf(cs).nextLevelMs);
    }
    /* SEC-5 A LINE'S GOLD (blind playtest 2026-10-31: every loot and supply row read "–" over a total that was a number):
       the count at the server's own price, the shop's bid and the store's; no price sent reads null (the row's dash). */
    body = clone(FIXTURE); body.version += 7;
    body.shop = { offers: [], bids: { rat_tail: 6 } };
    body.hunt_analyzer.hero.supplies.store = { salted_shrimp: 3, nothing_sold_here: 2 };
    body.hunt_analyzer.hero.supplies.store_gold = 999;
    await cs.load();
    {
      const v = M.H.analyzerOf(cs).hero;
      const line = (l, k) => l.find((x) => x.item === k);
      ok('SEC-5', line(v.loot, 'rat_tail').value === 6 * FIXTURE.hunt_analyzer.hero.loot.rat_tail, 'a loot row at the shop\'s bid reads ' + JSON.stringify(line(v.loot, 'rat_tail')));
      ok('SEC-5', line(v.loot, 'slime_gel').value === null, 'a loot row with no bid reads ' + JSON.stringify(line(v.loot, 'slime_gel')));
      /* the store's lines say gold only where they come to what was paid (QA pass 10 F10); else none, and the whole is one row */
      ok('SEC-5', line(v.supplies, 'salted_shrimp').gold === null && line(v.supplies, 'nothing_sold_here').gold === null && v.storePaid === 999,
        'store rows that do not come to the 999 paid read ' + JSON.stringify([v.supplies, v.storePaid]));
    }
    {
      const an = clone(FIXTURE.hunt_analyzer);
      Object.assign(an.hero.supplies, { store: { salted_shrimp: 3 }, store_gold: 3 * 14 });
      const v = M.H.analyzerFrom(cs, an).hero, row = v.supplies.find((x) => x.item === 'salted_shrimp');
      ok('SEC-5', row.gold === 3 * 14 && v.storePaid === null, 'a store row at the store price, what was paid, reads ' + JSON.stringify([row, v.storePaid]));
    }
    /* The party's kills: a monster dies once (blind playtest 2026-10-31: 1,710 for 855), though every hero present is credited it. */
    body = clone(FIXTURE); body.version += 8;
    body.hunt_analyzer.party.kills = 2 * FIXTURE.hunt_analyzer.hero.kills;
    await cs.load();
    ok('SEC-5', M.H.analyzerOf(cs).party.kills === FIXTURE.hunt_analyzer.hero.kills, 'the party\'s kills read ' + M.H.analyzerOf(cs).party.kills);
    /* SEC-4 THE HUNT BAG (Brannoc 10-22: "Food ×0" with 20 Cooked Shrimp in it): an open hunt's carried supplies are
       the server's hunt.session.bag `left`, largest first; an empty line drops; an ended hunt carries none (null). */
    body = clone(FIXTURE); body.version += 9;
    body.hunt.session = { bag: [{ item: 'cooked_shrimp', left: 20, loaded: 20 }, { item: 'chalked_fire_rune', left: 50, loaded: 50 }, { item: 'coarse_whetstone', left: 0, loaded: 10 }] };
    await cs.load();
    const hb = M.H.huntBagOf(cs);
    ok('SEC-4', JSON.stringify(hb) === JSON.stringify([{ id: 'chalked_fire_rune', qty: 50 }, { id: 'cooked_shrimp', qty: 20 }]), 'the hunt bag reads ' + JSON.stringify(hb));
    body = clone(body); body.version += 1; body.hunt.ended = true;
    await cs.load();
    ok('SEC-4', M.H.huntBagOf(cs) === null, 'an ended hunt still carries ' + JSON.stringify(M.H.huntBagOf(cs)));
    body = clone(FIXTURE); body.version += 11; delete body.hunt_analyzer;
    body.party.members[0].hp = 'lots';
    await cs.load();
    ok('SEC-1', M.H.analyzerOf(cs) === null, 'an envelope without hunt_analyzer must leave no analyzer behind');
    const p = M.H.partyOf(cs);
    ok('SEC-1', p && p.members[0].hp === null, 'a malformed number must read null, not a guess (' + (p && p.members[0].hp) + ')');
    ok('SEC-2', p && p.members[0].role === 'tank' && p.members[1].role === 'ranger', 'roles must come from the weapons (shield, bow): ' + (p && p.members.map((m) => m.role)));
    body = clone(FIXTURE); body.version += 12; body.party.members[0].weapon = undefined; body.party.members[0].outfit = 'knight';
    await cs.load();
    ok('SEC-2', M.H.partyOf(cs).members[0].role === null, 'an outfit must never give a role');
  }

  { // FP-1
    const cs = { record: { residue: {} } };
    ok('FP-1', M.F.floatShown(cs, 'bleed_badge', 'regular') === false && M.F.floatShown(cs, 'bleed_badge', 'boss') === true, 'bleed badge defaults must be off for monsters, on for bosses');
    ok('FP-1', M.F.floatShown(cs, 'dealt', 'regular') === true && M.F.floatShown(cs, 'nope', 'boss') === false, 'other types default on; an unknown type never shows');
    cs.record.residue.combatText = M.R.sanitizeResidueField('combatText', M.F.withFloat(cs, 'bleed_badge', 'regular', true));
    ok('FP-1', M.F.floatShown(cs, 'bleed_badge', 'regular') === true && M.F.floatShown(cs, 'bleed_badge', 'boss') === true, 'a saved toggle must win over the default');
    const forged = M.R.sanitizeResidueField('combatText', { bleed_badge: { regular: 'yes', boss: false, gold: 9 }, 'Bad Key!': { boss: true } });
    ok('FP-1', JSON.stringify(forged) === '{"bleed_badge":{"boss":false}}', 'a forged combatText must be bounded: ' + JSON.stringify(forged));
  }

  { // INT-1
    const clock = { t: 0 };
    let loads = 0;
    const answers = {
      hr_load: () => { loads++; return { ok: true, body: Object.assign(clone(FIXTURE), { version: FIXTURE.version + loads }) }; },
      hr_action_set_options: { ok: true, body: { ok: true, preset: 0 } },
    };
    const { cs, calls } = session(M, answers, clock);
    await cs.load();
    const v = cs.record.version;
    const r = await cs.setHuntOptions(0, { stance: 'offensive' });
    const sent = calls.filter((c) => c.name === 'hr_action_set_options');
    ok('INT-1', r.ok && sent.length === 1 && sent[0].args.p_slot === 0 && sent[0].args.p_preset === 0
      && JSON.stringify(sent[0].args.p_opts) === '{"stance":"offensive"}' && typeof sent[0].args.p_idem === 'string', 'one intent with slot, preset, options and an idempotency key: ' + JSON.stringify(sent));
    ok('INT-1', loads === 2 && cs.record.version > v, 'an ok must re-read the character (loads ' + loads + ')');
    answers.hr_action_set_options = { ok: true, body: { ok: false, error: 'bad_option' } };
    const before = cs.record;
    const r2 = await cs.setHuntOptions(0, { stance: 'defensive' });
    /* a refusal the server answered re-reads the hero ONCE, so the screen is the server's again (the full-game sweep's A20): it
       says why, and nothing of the press survives (the record is the read's, never the one the refused press was sent from) */
    ok('INT-1', !r2.ok && r2.error === 'bad_option' && loads === 3 && cs.record !== before && cs.record.version === FIXTURE.version + 3,
      'a refusal must say why and re-read the hero once: ' + JSON.stringify(r2) + ' (loads ' + loads + ')');
    /* NO NEWS: a dropped network and a rate limit read nothing, so the record is the very one the last read left. The intent never
       writes the record itself: only a server answer replaces it (a refusal's re-read above would hide such a write) */
    for (const a of [{ ok: false, status: 0, error: 'network' }, { ok: true, body: { ok: false, error: 'rate_limited' } }]) {
      answers.hr_action_set_options = a;
      const held = cs.record;
      const r3 = await cs.setHuntOptions(0, { stance: 'defensive' });
      ok('INT-1', !r3.ok && loads === 3 && cs.record === held,
        'a ' + (a.error || a.body.error) + ' answer must leave the record untouched and read nothing: ' + JSON.stringify(r3) + ' (loads ' + loads + ', record ' + (cs.record === held ? 'kept' : 'rewritten') + ')');
    }
  }

  { // LOG-1
    const clock = { t: 500000 };
    const body = clone(FIXTURE);
    const { cs } = session(M, { hr_load: () => ({ ok: true, body: clone(body) }) }, clock);
    const log = M.L.logFor(cs);
    await cs.load();
    await cs.load();
    cs.timeline.advance(clock.t + 60000);
    const lines = log.lines();
    const byKey = Object.fromEntries(lines.map((l) => [l.key, l]));
    ok('LOG-1', lines.length === FIXTURE.hunt_events.length, 'each event once: ' + lines.map((l) => l.key).join(','));
    ok('LOG-1', byKey['i:s1:1'] && byKey['i:s1:1'].type === 'dealt' && byKey['i:s1:1'].text === 'Tyler hits Giant Rat for 12.', 'a hero hit reads "Tyler hits Giant Rat for 12.": ' + JSON.stringify(byKey['i:s1:1']));
    ok('LOG-1', byKey['i:s1:2'] && byKey['i:s1:2'].type === 'taken', 'a monster hit is damage taken');
    ok('LOG-1', byKey['i:s1:4'] && byKey['i:s1:4'].type === 'loot' && /Slime Gel/.test(byKey['i:s1:4'].text), 'a kill with loot names the loot: ' + JSON.stringify(byKey['i:s1:4']));
  }

  for (const [hunt, kill, death] of [['the_burning_tower', 'Tyler was knocked out.', 'Tyler was knocked out.'], ['unmarked_bone_wing', 'Tyler was carried up.', 'Tyler was carried up.'], ['mill_cellar', 'Tyler dies.', 'Tyler was killed by Giant Rat.']]) {
    // LOG-10 (QA pass 11): a climb or a descent kills nobody, and the log says so as every other line about it does (summary-model.js runFallWords)
    const body = clone(FIXTURE), hit = FIXTURE.hunt_events.find((e) => e.type === 'dmg' && e.u === 1);
    body.hunt.hunt_id = hunt;
    body.hunt_events = [Object.assign({}, hit, { id: 's1:91', type: 'kill', u: hit.t, t: 1 }), Object.assign({}, hit, { id: 's1:92', type: 'death', u: 1, monster: 'rat' })];
    const { cs } = session(M, { hr_load: () => ({ ok: true, body: clone(body) }) }, { t: 500000 });
    const log = M.L.logFor(cs);
    await cs.load();
    cs.timeline.advance(560000);
    const said = log.lines().map((l) => l.text);
    ok('LOG-10', JSON.stringify(said) === JSON.stringify([kill, death]), 'a fall in ' + hunt + ' reads ' + JSON.stringify(said));
    if (hunt !== 'mill_cellar') continue;
    /* the new UI's one word for a death, its card's (hunting review H100) */
    const was = globalThis.document;
    /** @type {any} */ (globalThis).document = { documentElement: { getAttribute: () => 'iron' } };
    const { cs: again } = session(M, { hr_load: () => ({ ok: true, body: clone(body) }) }, { t: 500000 }), log2 = M.L.logFor(again);
    await again.load();
    again.timeline.advance(560000);
    const iron = log2.lines().map((l) => l.text).pop();
    if (was === undefined) delete /** @type {any} */ (globalThis).document; else globalThis.document = was;
    ok('LOG-10', iron === 'Tyler was slain by Giant Rat.', 'under the new UI a death reads ' + iron);
  }

  { // LOG-2: the party's rare roll (Tyler L8) reads in plain words: each roll, a tie's re-roll, the winner.
    const n = { name: (u) => ({ 1: 'Tyler', 2: 'Andy' })[u] || 'Someone', isHero: () => true };
    const roll = M.L.lineOf({ key: 'k1', type: 'rare_roll', atMs: 1, u: 1, item: 'crown_shard', rolls: { 1: 87, 2: 40 } }, n);
    ok('LOG-2', roll && roll.type === 'loot' && roll.text === 'Rare roll for the Grate-Iron Sliver: Tyler 87, Andy 40. Tyler wins it.', 'a rare roll reads ' + JSON.stringify(roll));
    const tie = M.L.lineOf({ key: 'k2', type: 'rare_roll', atMs: 1, u: 2, item: 'crown_shard', rolls: { 1: 50, 2: 50 }, reroll: { 1: 12, 2: 61 } }, n);
    ok('LOG-2', tie && tie.text === 'Rare roll for the Grate-Iron Sliver: Tyler 50, Andy 50. Tie, so they roll again: Tyler 12, Andy 61. Andy wins it.', 'a tie reads ' + JSON.stringify(tie));
    const turn = M.L.lineOf({ key: 'k3', type: 'rare_roll', atMs: 1, u: 2, item: 'crown_shard', rolls: {} }, n);
    ok('LOG-2', turn && /^Andy gets the Grate-Iron Sliver\. Everyone else in the party has won a Rare/.test(turn.text), 'the rotation\'s turn reads ' + JSON.stringify(turn));
  }

  { // LOG-4: a miss has no word on the screen any more, only a spark (hunt-vfx.js GLANCE_FX), so the log is where it says so (Tyler 2026-11-04).
    const n = { name: (u) => ({ 1: 'Tyler', 101: 'Giant Rat' })[u] || 'Someone', isHero: (u) => u === 1 };
    const at = M.L.lineOf({ key: 'm1', type: 'miss', atMs: 1, u: 101, t: 1 }, n);
    ok('LOG-4', at && at.type === 'taken' && at.text === 'Giant Rat misses Tyler.' && at.quiet === true, 'a monster\'s miss reads quietly: ' + JSON.stringify(at));
    const out = M.L.lineOf({ key: 'm2', type: 'miss', atMs: 1, u: 1, t: 101 }, n);
    ok('LOG-4', out && out.type === 'dealt' && out.text === 'Tyler misses Giant Rat.', 'a hero\'s miss reads ' + JSON.stringify(out));
    const dodged = M.L.lineOf({ key: 'm3', type: 'miss', atMs: 1, u: 101, t: 1, dodge: true }, n);
    ok('LOG-4', dodged && dodged.type === 'taken' && dodged.text === 'Tyler dodges Giant Rat’s blow.', 'a dodge reads ' + JSON.stringify(dodged));
    ok('LOG-4', ['dealt', 'taken'].every((id) => M.CT.LOG_TYPES.find((r) => r.id === id).events.includes('miss')), 'the Dealt and Taken filters must read a miss');
    // LOG-9 (lane/d-march-balance): a monster that shoots (monsters.js `range`, Hask's Lookout) reads as a shot, not a hit at arm's length
    const s = { ...n, shoots: (u) => u === 101 };
    const shotHit = M.L.lineOf({ key: 'r1', type: 'dmg', atMs: 1, u: 101, t: 1, amount: 30 }, s);
    const shotMiss = M.L.lineOf({ key: 'r2', type: 'miss', atMs: 1, u: 101, t: 1 }, s);
    const shotDodge = M.L.lineOf({ key: 'r3', type: 'miss', atMs: 1, u: 101, t: 1, dodge: true }, s);
    const heroHit = M.L.lineOf({ key: 'r4', type: 'dmg', atMs: 1, u: 1, t: 101, amount: 9 }, s);
    ok('LOG-9', shotHit && shotHit.type === 'taken' && shotHit.text === 'Giant Rat shoots Tyler for 30.', 'a shooter\'s blow reads ' + JSON.stringify(shotHit));
    ok('LOG-9', shotMiss && shotMiss.quiet === true && shotMiss.text === 'Giant Rat shoots at Tyler and misses.', 'a shooter\'s miss reads ' + JSON.stringify(shotMiss));
    ok('LOG-9', shotDodge && shotDodge.text === 'Tyler dodges Giant Rat’s shot.', 'a dodged shot reads ' + JSON.stringify(shotDodge));
    ok('LOG-9', heroHit && heroHit.text === 'Tyler hits Giant Rat for 9.', 'a hero\'s blow on a shooter still reads as a hit: ' + JSON.stringify(heroHit));
  }

  { // LOG-6: a monster's spell (lane/b-area-client): the screen marks its windup (spell-marks.js), the log names it under Effects,
    // a group spell says it reaches the whole party, and a hit it lands names the spell (monster-spells.js rows), never its id.
    const n = { name: (u) => ({ 1: 'Tyler', 101: 'Barn Spider', 102: 'Turncoat' })[u] || 'Someone', isHero: (u) => u === 1 };
    const marked = M.L.lineOf({ key: 's1', type: 'spell', atMs: 1, u: 101, t: 1, spell: 'venom_spray', shape: 'ring', x: 4, y: 4, ms: 1600 }, n);
    const group = M.L.lineOf({ key: 's2', type: 'spell', atMs: 1, u: 102, t: 1, spell: 'smoke_pot', shape: 'group', x: 4, y: 4, ms: 2000 }, n);
    const hit = M.L.lineOf({ key: 's3', type: 'dmg', atMs: 1, u: 101, t: 1, amount: 30, ability: 'venom_spray' }, n);
    ok('LOG-6', marked && marked.type === 'status' && marked.text === 'Barn Spider is casting Venom Spray.', 'a marked spell reads ' + JSON.stringify(marked));
    const firm = M.L.lineOf({ key: 's4', type: 'spell', atMs: 1, u: 101, t: 1, spell: 'venom_spray', shape: 'ring', x: 4, y: 4, ms: 1600, firm: true }, n);
    ok('LOG-6', firm && firm.text === "Barn Spider is casting Venom Spray. It can't be interrupted.", 'a wind-up no interrupt ends reads ' + JSON.stringify(firm));
    ok('LOG-6', group && group.text === 'Turncoat is casting Smoke Pot on the whole party.', 'a group spell reads ' + JSON.stringify(group));
    ok('LOG-6', hit && hit.text === 'Barn Spider hits Tyler for 30 with Venom Spray.', 'a spell\'s hit reads ' + JSON.stringify(hit));
    ok('LOG-6', M.CT.LOG_TYPES.find((r) => r.id === 'status').events.includes('spell'), 'the Effects filter must read a spell');
    // LOG-7 (lane/d-area-playtest): the skill level that unlocks an area move says so, or nobody finds it. Two moves may unlock at one level, so the line lists them all.
    /* (Gash's unlock read off its row; Sweeping Blow is known from the start since the first adventure, 2026-12-25) */
    const tcAt = (await import('../src/data/abilities.js')).ABILITIES.gash.unlock;
    const cut = M.L.lineOf({ key: 'l1', type: 'level', atMs: 1, u: 1, skill: 'melee', level: tcAt }, n);
    const plain = M.L.lineOf({ key: 'l2', type: 'level', atMs: 1, u: 1, skill: 'melee', level: 11 }, n);
    ok('LOG-7', cut && new RegExp('^Tyler reaches Melee level ' + tcAt + '\\. Unlocked: (.+, )?Gash(, .+)?$').test(cut.text), 'an unlock level reads ' + JSON.stringify(cut));
    // LOG-8 (lane/d-area-playtest): the Hunts page names a caster's area spells before the hunt, so the tier wall is seen from town.
    const { residentsOf } = await import('../src/shell/hunt-ground-facts.js');
    /* (the ground's own rows: on the Sewer the slime winds up a Heavy Blow and the Sewer Kobold casts nothing, played 2026-12-22) */
    const slime = residentsOf('millrace_sewer').find((m) => m.id === 'sump_slime');
    const rat = residentsOf('millrace_sewer').find((m) => m.id === 'drain_rat');
    ok('LOG-8', slime && slime.casts.join() === 'Heavy Blow' && rat && rat.casts.length === 0, 'the Sewer\'s casters read ' + JSON.stringify([slime, rat]));
    ok('LOG-7', plain &&plain.text === 'Tyler reaches Melee level 11.', 'a plain level reads ' + JSON.stringify(plain));
  }

  { // LOG-5: a unit newer than the last pose has a name ("Someone misses Someone" filled the first seconds of a hunt):
    // a monster the timeline walked but the pose does not list yet, a hero only the live view knows.
    const clock = { t: 500000 };
    const { cs } = session(M, { hr_load: () => ({ ok: true, body: clone(FIXTURE) }) }, clock);
    const log = M.L.logFor(cs);
    await cs.load();
    const me = M.H.partyOf(cs).members[0];
    cs.live = { heroUnits: () => [{ unit: 950, seat: me.seat, role: me.role, self: true }] };
    const at = FIXTURE.hunt_server_now_ms + 100;
    cs.timeline.ingest({ units: { 901: ['rat', 30, 30] }, fromMs: at, events: [
      { id: 'new.1', type: 'miss', atMs: at, u: 901, t: 950 }, { id: 'new.2', type: 'miss', atMs: at, u: 950, t: 901 }] }, clock.t);
    cs.timeline.advance(clock.t + 60000);
    const said = log.lines().slice(-2);
    ok('LOG-5', said[0] && said[0].type === 'taken' && said[0].text === 'Giant Rat misses ' + me.name + '.', 'a new monster and a live hero read ' + JSON.stringify(said[0]));
    ok('LOG-5', said[1] && said[1].type === 'dealt' && said[1].text === me.name + ' misses Giant Rat.', 'a live hero\'s own swing is filed under Dealt, by name: ' + JSON.stringify(said[1]));
  }

  { // LOG-3: while the live prediction runs, a server answer's rare roll still reaches the log (the prediction
    // cannot draw it, live-engine.js), and nothing else of that answer does (one position source).
    const clock = { t: 500000 };
    const { cs } = session(M, { hr_load: () => ({ ok: true, body: clone(FIXTURE) }) }, clock);
    const log = M.L.logFor(cs);
    await cs.load();
    cs.live = { running: () => true, stalled: () => false };
    cs.liveLink = { from() {}, off() {} };
    const at = FIXTURE.hunt_server_now_ms - 200;
    cs._play(Object.assign(clone(FIXTURE), { hunt_track: [], hunt_events: [
      { id: at + '.0', type: 'dmg', atMs: at, u: 1, t: 101, amount: 77 },
      { id: at + '.1', type: 'rare_roll', atMs: at, u: 1, item: 'crown_shard', rolls: { 1: 87 } }] }));
    cs.timeline.advance(clock.t + 60000);
    const texts = log.lines().map((l) => l.text);
    ok('LOG-3', texts.some((x) => /^Rare roll for the Grate-Iron Sliver: Tyler 87\./.test(x)), 'a live viewer never sees the server\'s rare roll: ' + JSON.stringify(texts.slice(-3)));
    ok('LOG-3', !texts.some((x) => / for 77\./.test(x)), 'a live viewer was fed the server\'s own dmg over the prediction');
  }
  { // HUD-1, HUD-2, HUD-3 THE HUNT HUD BETWEEN SAVES (the flush saves a watched hunt about every 90 s; ../src/shell/hud-predict.js)
    const T = Date.parse(FIXTURE.now);
    const led = [{ at: T, lx: 0, kills: {}, share: {} }, { at: T + 2000, lx: 30, kills: { rat: 1 }, share: { rat: 1 } },
      { at: T + 4000, lx: 70, kills: { rat: 2 }, share: { rat: 2 } }];
    const g1 = M.HL.hudGainsSince(led, T + 2000);
    ok('HUD-1', g1 && g1.lx === 40 && g1.kills.rat === 1 && g1.share.rat === 1, 'after a save at the second swing the ledger answers ' + JSON.stringify(g1));
    ok('HUD-1', M.HL.hudGainsSince(led, T + 9000).lx === 0 && M.HL.hudGainsSince(led, T - 5000).lx === 70, 'a save past the last swing leaves nothing and one before the first counts it all');
    const clock = { t: 0 };
    const body = clone(FIXTURE);
    const saved = (ms, lx, kills) => { body.version += 1; body.hunt_analyzer.session = Object.assign({}, body.hunt_analyzer.session, { settled_to: new Date(ms).toISOString() });
      body.hunt_analyzer.hero.xp = Object.assign({}, body.hunt_analyzer.hero.xp, { level: lx }); body.hunt_analyzer.hero.kills = kills; };
    saved(T, 5400, 164);
    const { cs } = session(M, { hr_load: () => ({ ok: true, body: clone(body) }) }, clock);
    await cs.load();
    const shown = () => M.HP.heroNow(cs, M.H.analyzerOf(cs).hero);
    ok('HUD-2', M.HP.huntGains(cs) === null && shown().levelXp === 5400, 'with no prediction running the HUD shows the save alone, ' + shown().levelXp);
    cs.liveLink.engine = { running: () => true, gainsSince: (at) => M.HL.hudGainsSince(led, at) };
    cs.liveLink.failure = null;
    const a = shown();
    ok('HUD-2', a.levelXp === 5470 && a.kills === 166 && a.gold === M.H.analyzerOf(cs).hero.gold + 2, 'between saves the HUD reads ' + JSON.stringify([a.levelXp, a.kills, a.gold]) + ', want the save plus 70 Level XP, 2 kills, 2 coin');
    const held = M.H.analyzerOf(cs).hero;
    /* the party's rise with it (H32: "0 kills" for 80 s under the Party press): its own XP and whole coin, the monsters once */
    const crewLed = led.map((r, i) => ({ ...r, crew: { lx: r.lx * 4, coin: { rat: i * 4 }, used: i ? { cooked_shrimp: 3 * i } : {}, bought: {} } }));
    cs.liveLink.engine.gainsSince = (at) => M.HL.hudGainsSince(crewLed, at);
    const pw = M.H.analyzerOf(cs).party, pn = M.HP.partyNow(cs, pw), ate = (v) => v.supplies.filter((r) => r.item === 'cooked_shrimp' && r.source === 'own').reduce((n, r) => n + r.count, 0);
    ok('HUD-2', pw && pn.levelXp === pw.levelXp + 280 && pn.kills === pw.kills + 2 && pn.gold === pw.gold + 8 && ate(pn) === ate(pw) + 6, 'between saves the party reads ' + JSON.stringify([pn.levelXp, pn.kills, pn.gold, ate(pn)]) + ' over a save of ' + JSON.stringify([pw && pw.levelXp, pw && pw.kills, pw && pw.gold, pw && ate(pw)]) + ', want 280 Level XP, 2 kills, 8 coin and 6 shrimp more');
    cs.liveLink.engine.gainsSince = (at) => M.HL.hudGainsSince(led, at);
    ok('HUD-2', M.HP.partyNow(cs, pw) === pw, 'a ledger with no party record moved the party\'s figures');
    ok('HUD-2', a.lootValue === held.lootValue && a.balance === held.balance + 2, 'between saves the loot reads ' + JSON.stringify([a.lootValue, a.balance]) + ' over a list of ' + held.lootValue + ', want the save\'s ' + JSON.stringify([held.lootValue, held.balance + 2]));
    /* A RUNNING CLIMB (2960-climb-gold-live.sql): what its first floors paid is in the gold, the profit and their rates, never in the card's own coins */
    {
      const v = { ...held, climbGold: 10400, climbGoldH: 20800, perHour: { ...held.perHour, goldAndLoot: 100, balance: 40 } };
      for (const [what, x] of [['hero', M.HP.heroNow(cs, v)], ['mate', M.HP.mateNow(cs, v)], ['party', M.HP.partyNow(cs, v)]]) {
        const rose = what === 'party' ? 0 : 2;
        ok('HUD-2', x.gold === held.gold + rose + 10400 && x.balance === held.balance + rose + 10400 && x.perHour.goldAndLoot === 20900 && x.perHour.balance === 20840, 'the ' + what + ' of a climb paid 10,400 reads ' + JSON.stringify([x.gold, x.balance, x.perHour]) + ' over ' + held.gold);
      }
      const sent = clone(body); Object.assign(sent.hunt_analyzer.hero, { first_gold: 10400, first_gold_h: null });
      const read = M.H.analyzerFrom(cs, sent.hunt_analyzer).hero;
      ok('HUD-2', read.climbGold === 10400 && read.climbGoldH === null && read.gold === held.gold && held.climbGold === null, 'the server\'s climb gold is read as ' + JSON.stringify([read.climbGold, read.climbGoldH, read.gold]));
    }
    /* THE PREDICTION RAN AHEAD: the save at the last swing credits 20 where it showed 70: the HUD falls to the save, nothing kept */
    saved(T + 4000, 5420, 165);
    await cs.load();
    const b = shown();
    ok('HUD-2', b.levelXp === 5420 && b.kills === 165, 'a save below what the prediction ran must replace it, the HUD reads ' + JSON.stringify([b.levelXp, b.kills]));
    const ringOf = (lx) => M.HL.gainsFigures({ lx }).ring({ level: 5, into: 100, need: 1000, xpPct: 0.1 });
    const ring = ringOf(950), part = ringOf(50);
    ok('HUD-2', ring.xpPct < 1 && Math.abs(part.xpPct - 0.15) < 1e-9, 'the XP ring reads ' + ring.xpPct + ' past the Level and ' + part.xpPct + ' (want under 1, and 0.15)');
    ok('HUD-2', ring.due === true && part.due === false, 'a Level the prediction reached is said as due: ' + ring.due + ', and one it has not: ' + part.due);
    const users = [];
    const walk = (d) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const f = join(d, e.name);
        if (e.isDirectory()) walk(f);
        else if (/\.js$/.test(e.name) && /\bfrom\s+['"][^'"]*hud-predict\.js/.test(readFileSync(f, 'utf8'))) users.push(f.slice(M.base.length + 1).split('\\').join('/'));
      }
    };
    walk(join(M.base, 'src'));
    /* iron-analyzer (the party's XP per hour), iron-bar, iron-feed and iron-tasks (the held task's count, the hunt bar's under ?ui=iron) are the new HUD's halves of the same */
    const allowed = ['src/shell/widgets/action-bar.js', 'src/shell/widgets/analyzer.js', 'src/shell/widgets/hunt-topbar.js', 'src/shell/widgets/iron-analyzer.js', 'src/shell/widgets/iron-bar.js', 'src/shell/widgets/iron-feed.js', 'src/shell/widgets/iron-tasks.js', 'src/shell/widgets/phone-hud.js', 'src/shell/widgets/phone-strip.js', 'src/shell/widgets/vitals-hub.js', 'src/shell/windows/report-live.js'];   // report-live: the Hunt Report's totals while the hunt runs, the analyzer's own (H32)
    ok('HUD-3', users.sort().join() === allowed.join(), 'the prediction is read by ' + users.join(', ') + ' (only the HUD widgets may)');
    /* ...and the readers of what the screen plays between saves (hunt-sections.js) are the readouts' alone, never an intent's or a gate's */
    const readers = [];
    const look = (d) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const f = join(d, e.name);
        if (e.isDirectory()) look(f);
        else if (/\.js$/.test(e.name) && /import \{[^}]*\b(liveHeroOf|playedSince)\b[^}]*\} from/.test(readFileSync(f, 'utf8'))) readers.push(f.slice(M.base.length + 1).split('\\').join('/'));
      }
    };
    look(join(M.base, 'src'));
    const readouts = ['src/hunt-view/scene-read.js', 'src/hunt-view/summary-recorder.js', 'src/session/character-sections.js', 'src/shell/hud-predict.js', 'src/shell/widgets/iron-effects.js', 'src/shell/widgets/iron-target.js', 'src/shell/widgets/party-panel.js'];   // iron-effects: a shield's points left, on its icon; iron-target: whom the hero has turned to, the target frame under ?ui=iron
    ok('HUD-3', readers.sort().join() === readouts.join(), 'what plays between saves is read by ' + readers.join(', ') + ' (only the readouts may)');
    const own = readFileSync(join(M.base, 'src/shell/hud-predict.js'), 'utf8');
    ok('HUD-3', !/\b(rpc|accrue|edgeIntent)\(|intents\.js/.test(own), 'the prediction module asks the server something');
  }
  { // HUD-4 THE GOLD LINE BETWEEN SAVES FOLLOWS THE SCALE'S COIN MULTIPLE (src/hunt-view/hud-ledger.js noteGains coinPm)
    const st = (coinPm) => {
      const s = { sides: [{ mi: { self: true }, member: { unitId: 1 }, levelGained: () => 0 }], gains: [{ at: 0, lx: 0, kills: {}, share: {} }], next: 2000,
        world: { units: [{ side: 'hero', alive: true }, { side: 'hero', alive: true }] } };
      M.HL.noteGains(s, { events: [{ type: 'kill', t: 0 }], units: [['cellar_rat']] }, { cellar_rat: {} }, coinPm);
      return M.HL.gainsFigures(M.HL.hudGainsSince(s.gains, -1));
    };
    const off = st(undefined), on = st(6400);
    /* a small Rat rolls 1 coin; two heroes there: off the scale half a coin each, at coinPm 6400 3.2 (floored 0 and 3) */
    /* the party's record: every hero's XP and supplies, and the kill's whole coin (hud-ledger.js crewOf) */
    /* ...a mate is a frozen row here (core/member.js frozenSide) that counts no XP of its own: the swing's `xp` events are its part (H85) */
    const four = (credited, start = {}) => { const s = { sides: [0, 1].map((i) => ({ mi: { self: i === 0 }, member: { unitId: i + 1, hs: { tally: { supplies: { cooked_shrimp: i + 1 } } } }, ...(i === 0 ? { levelGained: () => credited } : null) })), gains: [{ at: 0, lx: 0, kills: {}, share: {}, ...start }], next: 2000,
      world: { units: [{ side: 'hero', alive: true }, { side: 'hero', alive: true }] } };
    M.HL.noteGains(s, { events: [{ type: 'kill', t: 0 }, { type: 'xp', u: 1, amount: 40 }, { type: 'xp', u: 2, amount: 10 }, { type: 'xp', u: 3, amount: 0 }], units: [['cellar_rat']] }, { cellar_rat: {} }, 6400);
    return s.gains[1].crew; };
    /* THE GOLD LINE NEVER RUNS AHEAD OF THE SAVE (reviewers 2026-12-28: Gold Collected fell from 745 to 694 as a hunt was saved): however low the rolls and their
       rounding, what the kills paid is no less than what the line rose by. A drain rat rolls 1 to 3 */
    const low = (coinPm) => { const s = { sides: [], gains: [{ at: 0, lx: 0, kills: {}, share: {} }], next: 2000, world: { units: [1, 2, 3, 4].map((id) => ({ id, side: 'hero', alive: true })) } };
      s.sides = [{ mi: { self: true }, member: { unitId: 1 } }];
      M.HL.noteGains(s, { events: Array.from({ length: 20 }, () => ({ type: 'kill', t: 0 })), units: [[LOW]] }, { [LOW]: {} }, coinPm); return M.HL.gainsFigures(M.HL.hudGainsSince(s.gains, -1)); };
    const LOW = Object.keys(M.MON).find((id) => { const gp = M.MON[id].gp; return gp && gp[0] === 1 && gp[1] === 3; }), worst = (pm) => 20 * Math.round(pm / 1000);
    ok('HUD-4', [undefined, 1400, 1600, 6400].every((pm) => { const f = low(pm), w = worst(pm || 1000); return f.crew.gold <= w && f.gold <= w / 4 && f.crew.gold > 0; }), 'twenty kills at their lowest roll read ' + JSON.stringify([1000, 1400, 1600, 6400].map((pm) => [low(pm).crew.gold, low(pm).gold, worst(pm)])) + ' (party, hero, what they paid)');
    const fc = four(40.5), on2 = four(70.5, { lx: 30, crew: { lx: 100, coin: {}, used: {}, bought: {} } }).lx, room = four(0).lx;
    ok('HUD-4', fc.lx === 50 && fc.coin.cellar_rat === 6 && fc.used.cooked_shrimp === 3, 'the party\'s record reads ' + JSON.stringify(fc) + ', want 50 Level XP, a kill\'s least whole coin, 6, and 3 shrimp');
    ok('HUD-4', on2 === 150 && room === 0, 'the party\'s XP goes from 100 to ' + on2 + ' (want 150), and a place that pays none reads ' + room);
    /* ...and nothing where the hunt's mode pays no coin (town review 2026-12-23 T98: 194 gp in the Catacombs, taken back at the save) */
    const pm = (sessionMode) => M.HL.viewerCoinPm({ sessionMode, sides: [], world: null, where: {} }), dry = st(pm('catacomb'));
    ok('HUD-4', pm('catacomb') === 0 && pm('tower') === 0 && pm('hunt') === undefined && pm(undefined) === undefined && dry.gold === 0 && dry.kills === 1, 'a kill in the Catacombs is counted at ' + pm('catacomb') + ' coin, in a hunt at ' + pm('hunt'));
    ok('HUD-4', off.gold === 0 && on.gold === 3 && on.kills === 1, 'a small Rat\'s kill between two heroes reads gold ' + off.gold + ' off the scale and ' + on.gold + ' at coinPm 6400 (want 0 and 3)');
    /* ...and the multiple is the viewer's own, by its Level (27 F-1b, hunt-rewards.js payKill): a Level 75 beside a Level 60 on the Barrows */
    const at = (lv, risk = 'steady') => M.HL.viewerCoinPm({ sides: [{ mi: {}, member: { unitId: 1 } }, { mi: { self: true }, member: { unitId: 2 } }], where: { ground: M.G.HUNT_GROUNDS.muster_barrows },
      world: { risk, danger: 610, units: [{ id: 1, side: 'hero', heroLv: 60 }, { id: 2, side: 'hero', heroLv: lv }] } });
    const g = M.G.HUNT_GROUNDS.muster_barrows, plain = M.D.dangerDial(g, 610).coinPm;
    ok('HUD-4', at(60) === plain && Math.abs(at(75) / (plain * M.D.coinLevelRatio(g, 610, 75)) - 1) < 1e-12 && at(75) < 0.9 * plain && at(60, '') === undefined,
      'the gold line at the reference reads ' + at(60) + ' for a Level 60 and ' + at(75) + ' for a Level 75 of the dial\'s ' + plain + ', ' + at(60, '') + ' off the scale');
  }

  { // HUD-5 BETWEEN SAVES AT THE INSTANT SHOWN (QA pass 11 B; hud-ledger.js playedAt): inside a swing mana is its start, what the events moved by then
    // and the rest spread; uses count from the saved point, the swing in progress by its own events; a save past the instant shown leaves nothing;
    // and no pool reads over its max (a death's Level drop: 604/591).
    const hero = (mana) => ({ 1: { mana, manaMax: 100, shield: 0, eating: false, drinking: false, aggro: false } });
    const led = [{ at: 0, lx: 0, kills: {}, share: {} },
      { at: 2000, lx: 0, kills: {}, share: {}, heroes: hero(80), moves: [{ at: 500, u: 1, mana: -20, item: null }, { at: 900, u: 1, mana: 0, item: 'cooked_shrimp' }], used: { cooked_shrimp: 1 }, bought: {} },
      { at: 4000, lx: 0, kills: {}, share: {}, heroes: hero(64), moves: [{ at: 3000, u: 1, mana: -20, item: null }, { at: 3500, u: 1, mana: 0, item: 'cooked_shrimp' }], used: { cooked_shrimp: 2 }, bought: { salted_shrimp: 3 } }];
    const at = (saved, t) => M.HL.hudGainsSince(led, saved).playedAt(t);
    const mana = [0, 499, 500, 1999, 2000, 2999, 3000, 4000, 9000].map((t) => at(0, t).heroes[1].mana);
    ok('HUD-5', mana.join() === '100,100,80,80,80,82,62,64,64', 'mana through two swings reads ' + mana.join() + ', want 100,100,80,80,80,82,62,64,64');
    const uses = [0, 899, 900, 2000, 3499, 3500, 4000].map((t) => at(0, t).used.cooked_shrimp || 0);
    ok('HUD-5', uses.join() === '0,0,1,1,1,2,2', 'the uses shown read ' + uses.join() + ', want 0,0,1,1,1,2,2');
    ok('HUD-5', !at(2000, 3000).used.cooked_shrimp && at(2000, 3500).used.cooked_shrimp === 1 && !at(4000, 3600).used.cooked_shrimp && at(2000, 4000).bought.salted_shrimp === 3,
      'a save at the second swing counts ' + JSON.stringify([at(2000, 3000).used, at(2000, 3500).used, at(4000, 3600).used, at(2000, 4000).bought]));
    /* a rune version that costs 9 over its row's 20: nothing before the cast, all of it at the cast */
    const rune = [led[0], { ...led[1], heroes: hero(100), moves: [] }, { ...led[2], heroes: hero(71), moves: [{ at: 3000, u: 1, mana: -20, item: null }] }];
    const dips = [2000, 2999, 3000, 4000].map((t) => M.HL.hudGainsSince(rune, 0).playedAt(t).heroes[1].mana);
    ok('HUD-5', dips.join() === '100,100,71,71', 'mana round a dearer cast reads ' + dips.join() + ', want 100,100,71,71');
    ok('HUD-5', M.HL.hudGainsSince([{ at: 0, lx: 0, kills: {}, share: {} }], 0).playedAt(100) === null, 'before the first swing the ledger names heroes');
    const body = clone(FIXTURE);
    body.version += 5;
    body.party.members = body.party.members.map((m) => Object.assign({}, m, { hp: 604, hp_max: 591 }));
    const { cs } = session(M, { hr_load: () => ({ ok: true, body: clone(body) }) }, { t: 0 });
    await cs.load();
    ok('HUD-5', M.H.partyOf(cs).members.every((m) => m.hp === 591), 'a seat reads HP over its max: ' + M.H.partyOf(cs).members.map((m) => m.hp) + ', want 591');
  }

  return fails;
}

const MUTANTS = [
  ['a leap\'s and a gather\'s blow lands as it is cast (TL-18)', 'src/hunt-view/pulls.js', '  holdBlows(events, at0); ', '  '],
  ['a thrown axe loses its light (TL-18)', 'src/render/big-move-marks.js', '? 0 : !is(x, y + 1, m)', '? 1 : !is(x, y + 1, m)'],
  ['a thrown axe loses its outline (TL-18)', 'src/render/big-move-marks.js', "put(px + x + u, py + y + v, 'steel-edge')", '0'],
  ['another hero\'s blow waits for the fire too (TL-18)', 'src/hunt-view/big-moves.js', "&& e.u !== c.u)) break;", '&& false)) break;'],
  ['the bar drops before the blast (TL-18)', 'src/hunt-view/timeline.js', 'for (const h of held) hp += h[2];', ''],
  ['a save with the monster dead lays it down before the blast (TL-18)', 'src/hunt-view/timeline.js', 'held.length > 0 || (', '('],
  ['a correction loses a blow already settled (TL-18)', 'src/hunt-view/timeline.js', '(queue[i].hitMs ?? queue[i].atMs) > atMs', 'queue[i].atMs > atMs'],
  ['a throw strikes everything as it leaves the hand (TL-18)', 'src/hunt-view/big-moves.js', 'atMs: e.atMs + wait, hitMs: e.atMs }, e.u === c.u', 'hitMs: e.atMs }, e.u === c.u'],
  ['the wave strikes everything at once (TL-18)', 'src/hunt-view/big-moves.js', 'const out = washMs({ wave: ms }, by, f.p)', 'const out = 0'],
  ['the wave lifts whom it never carried off (TL-18)', 'src/hunt-view/big-moves.js', '(ev.passes || []).filter((p) => p.shoved)', '(ev.passes || []).filter(() => true)'],
  ['the wave carries a monster off before it gets there (TL-18)', 'src/hunt-view/pulls.js', '{ wait: washMs(rides, by, was) }', '{ wait: 0 }'],
  ['the javelin strikes the whole line at once (TL-18)', 'src/hunt-view/big-moves.js', 'Math.round(d * SPIT.eachMs)', 'Math.round(1 * SPIT.eachMs)'],
  ['the broken ground is never drawn (TL-18)', 'src/hunt-view/big-moves.js', '...brokenGround(ev, start + wait, land)', ''],
  ['both axes fly side by side (TL-18)', 'src/hunt-view/lasting-ultimates-fx.js', 'side * Math.PI', '0'],
  ['a fuse goes off where it was lit (TL-18)', 'src/hunt-view/lasting-ultimates-fx.js', "if (ev.type === 'status_off' && ev.status === 'fused') {\n    const at = spot(ev.t, start)", "if (ev.type === 'status_off' && ev.status === 'fused') {\n    const at = { x: 2, y: 0 }"],
  ['a brute strikes what it falls on at once (TL-18)', 'src/hunt-view/big-moves.js', 'lagMs: 170', 'lagMs: 0'],
  ['a burst is never drawn (TL-18)', 'src/hunt-view/big-moves.js', "ev.ability === 'burst'", 'false'],
  ['the answer is never drawn (TL-18)', 'src/hunt-view/big-moves.js', "ev.ability === 'gatekeepers_answer'", 'false'],
  ['a tugged foe never comes back (TL-18)', 'src/hunt-view/big-moves.js', '  if (t <= 0 || t >= hop.ms) return 0;', '  if (t <= 0) return 0; if (t >= hop.ms) return 1;'],
  ['a launched foe never leaves the ground (TL-18)', 'src/hunt-view/pack-ultimates-fx.js', 'up: 84, more: 36', 'up: 0, more: 0'],
  ['a cast is timed from a later step (TL-18)', 'src/hunt-view/pulls.js', ' || track[j].atMs > atMs)', ')'],
  ['a pinned foe stands up at once (TL-18)', 'src/hunt-view/pack-ultimates-fx.js', 'ms: PIN_MS, lies: true', 'ms: PIN_MS, lies: false'],
  ['the runner is drawn off its foe (TL-18)', 'src/hunt-view/big-moves.js', '[p.out, p.p.x, p.p.y]', '[p.out, p.p.x + 1, p.p.y]'],
  ['a held monster stays on its own tile (TL-18)', 'src/hunt-view/big-moves.js', 'if (!k) return { x, y };', 'if (k < 9) return { x, y };'],
  ['a gathered monster slides before the fire is there (TL-18)', 'src/hunt-view/timeline.js', '- s.atMs - s.wait) / s.dur', '- s.atMs) / s.dur'],
  ['two heroes\' one burst is drawn twice (TL-18)', 'src/hunt-view/scene-fx.js', 'const SAME_MS = 120', 'const SAME_MS = 0'],
  ['a fire turns over a pack nobody lifted (TL-18)', 'src/hunt-view/big-moves.js', 'if (c.gather && !lifts.length', 'if (false && !lifts.length'],
  ['a leap is over in a pull\'s time (TL-18)', 'src/hunt-view/pulls.js', '{ pull: true, dur: PULL_SLIDE_MS }, how,', '{ pull: true, dur: PULL_SLIDE_MS }, null,'],
  ['a running climb\'s gold is not in the hero\'s (HUD-2)', 'src/shell/hud-predict.js', 'h = climbed(hero && f ? f.gained(hero) : hero);', 'h = hero && f ? f.gained(hero) : hero;'],
  ['a pull is a walk of many tiles (TL-17)', 'src/hunt-view/pulls.js', '{ pull: true, dur: PULL_SLIDE_MS }, how', '{ dur: PULL_SLIDE_MS }, how'],
  ['a walk in the same instant hides the pull (TL-17)', 'src/hunt-view/pulls.js', 'track.splice(i, 1);', ';'],
  ['a pull starts with a jerk (TL-17)', 'src/hunt-view/timeline.js', 'f = k * k * (3 - 2 * k);', 'f = k;'],
  ['a pull starts from the tile, not from where the unit is drawn (TL-17)', 'src/hunt-view/timeline.js', 'from = placeAt(a, s.atMs, j - 1)', 'from = a[j - 1]'],
  ['the next step cuts a pull short (TL-17)', 'src/hunt-view/timeline.js', 'let j = i;', 'let j = a[i].pull ? i : 0;'],
  ['a hook of one tile is walked (TL-17)', 'src/hunt-view/pulls.js', 'off(was, foe) > 1 && off(s, foe) <= 1', 'false'],
  ['the chain is thrown by every blow (TL-17)', 'src/hunt-view/scene-fx.js', 'HOOKS.has(ev.ability) &&', ''],
  ['mana reads the swing\'s end from its start (HUD-5)', 'src/hunt-view/hud-ledger.js', 'const played = (next ? next.moves : []).filter((m) => m.at <= t);', 'const played = next ? next.moves : [];'],
  ['a save past the instant shown still counts uses (HUD-5)', 'src/hunt-view/hud-ledger.js', 'if (base.at <= from.at) for (const m of played)', 'for (const m of played)'],
  ['HP reads over its max after a death (HUD-5)', 'src/session/hunt-sections.js', '(max !== null && v > max ? max : v);', 'v;'],
  ['a store line says its own sum over what was paid (SEC-5)', 'src/session/hunt-sections.js', 'gold: exact ? b.at :', 'gold: b.at !== null ? b.at :'],
  ['the away stamp reads the eased playback clock (TL-9)', 'src/hunt-view/timeline.js', '    lastM = m;\n', ''],
  ['the log keeps the old word for a death under the new UI (LOG-10)', 'src/hunt-view/combat-log.js', "ironPage() ? t('summary.rp_slain'", "false ? t('summary.rp_slain'"],
  ['the log kills a hero in the Tower (LOG-10)', 'src/hunt-view/combat-log.js', "    fall: h ? runFallWords(h.huntId) : null,\n", ''],
  ['the log names no spell (LOG-6)', 'src/hunt-view/combat-log.js', "    case 'spell': return line(", "    case 'spell_x': return line("],
  ['a shooter\'s blow reads as a hit (LOG-9)', 'src/hunt-view/combat-log.js', "      if (!how && !n.isHero(ev.u) && shot(n, ev.u)) return line('taken', t('log.shot',", "      if (false) return line('taken', t('log.shot',"],
  ['a spell hit reads its id (LOG-6)', 'src/render/source-names.js', '  const spell = spellRow(id);\n', '  const spell = null;\n'],
  ['an event is delivered twice', 'src/hunt-view/timeline.js', '      if (seen.has(k)) continue;\n', ''],
  ['a client clock that stood is eased in like skew (TL-7)', 'src/hunt-view/timeline.js', '    if (offset !== null && m <= offset - CLOCK_STOOD_MS) offset = null;', ''],
  ['the clock offset jumps to each batch', 'src/hunt-view/timeline.js', 'offset = offset === null ? m : offset + (m - offset) * cfg.skew;', 'offset = m;'],
  ['a new envelope clears the timeline', 'src/session/character-session.js', '  _play(body, asked) {\n', '  _play(body, asked) {\n    this.timeline = createTimeline();\n'],
  ['a gap invents motion', 'src/hunt-view/timeline.js', 'const k = Math.min(1, (t - cur.atMs) / roll), f', 'const k = (t - cur.atMs) / roll, f'],
  ['a pose teleports', 'src/hunt-view/timeline.js', 'const at = last ? Math.max(pose.at_ms, last.atMs + cfg.tileMs) : pose.at_ms;', 'if (a) a.length = 0;\n      const at = pose.at_ms;'],
  ['the timeline lands in the record', 'src/session/envelope.js', '!TIMELINE_KEYS.includes(k) && ', ''],
  ['the analyzer is merged, not replaced', 'src/session/hunt-sections.js', "  const a = section(cs, 'hunt_analyzer');\n", "  const a = section(cs, 'hunt_analyzer') || globalThis.__lastA;\n  globalThis.__lastA = a;\n"],
  ['Level XP summed with training XP (the 10-22 report)', 'src/session/hunt-sections.js', 'levelXp: levelOf(v.xp),', 'levelXp: total(v.xp),'],
  ['gold counts unsold loot at its shop price (SEC-1, Brannoc 10-22)', 'src/session/hunt-sections.js', 'gold: num(v.coins),', 'gold: num(v.gold),'],
  ['the hunt bag reads what was loaded, not what is left (SEC-4)', 'src/session/hunt-sections.js', 'int(l.left) !== null && l.left > 0 ? { id: l.item, qty: l.left }', 'int(l.loaded) !== null && l.loaded > 0 ? { id: l.item, qty: l.loaded }'],
  ['a training row reads Level XP', 'src/session/hunt-sections.js', "Object.entries(m).filter(([k]) => k !== 'level')", 'Object.entries(m)'],
  ['the session clock runs from each answer (SEC-3, live v0.2.23)', 'src/session/hunt-clock.js', 'return ms + Math.max(0, serverNowMs - a.settledMs);', 'return a.sessionMs;'],
  ['a role read off the outfit', 'src/session/hunt-sections.js', 'role: roleForWeapon(str(m.weapon), str(m.role_pick)),', "role: roleForWeapon(str(m.weapon) || (m.outfit ? 'shield' : null), str(m.role_pick)),"],
  ['the bleed badge defaults on for monsters', 'src/data/combat-text.js', "label: 'Bleed stack count', on: on(false, true)", "label: 'Bleed stack count', on: on(true, true)"],
  ['a forged toggle passes', 'src/session/residue.js', "for (const k of ['regular', 'boss']) if (typeof r[k] === 'boolean') e[k] = r[k];", 'Object.assign(e, r);'],
  ['the intent writes the record itself', 'src/session/character-session.js', "    if (ans.ok && ans.body && ans.body.ok === true) { if (!(carries && this._take(ans.body, 'load')) && !(await this.load())) await this.resync(); return { ok: true }; }", "    this._record = Object.freeze(Object.assign({}, this._record));\n    if (ans.ok && ans.body && ans.body.ok === true) { if (!(carries && this._take(ans.body, 'load')) && !(await this.load())) await this.resync(); return { ok: true }; }"],
  ['an ok is not re-read', 'src/session/character-session.js', "{ if (!(carries && this._take(ans.body, 'load')) && !(await this.load())) await this.resync(); return { ok: true }; }", '{ return { ok: true }; }'],
  ['a live viewer never sees the server\'s rare roll', 'src/session/character-session.js', 'body.hunt_events.filter((e) => e && SERVER_ONLY_EVENTS.includes(e.type)) : []', '[] : []'],
  ['a monster hit reads as dealt', 'src/hunt-view/combat-log.js', "return line(n.isHero(ev.u) ? 'dealt' : 'taken',", "return line('dealt',"],
  ['the log says nothing of a miss (LOG-4)', 'src/hunt-view/combat-log.js', "    case 'miss': if (", "    case 'miss_': if ("],
  ['a shooter\'s miss reads as a plain miss (LOG-9)', 'src/hunt-view/combat-log.js', "    case 'miss': if (!n.isHero(ev.u) && shot(n, ev.u)) return", "    case 'miss': if (false) return"],
  ['a monster\'s miss reads as dealt (LOG-4)', 'src/hunt-view/combat-log.js', ": line(n.isHero(ev.u) ? 'dealt' : 'taken', t('battle.misses', { a, b })", ": line('dealt', t('battle.misses', { a, b })"],
  ['a dodge reads as a plain miss (LOG-4)', 'src/hunt-view/combat-log.js', "Object.assign(ev.dodge === true ? line('taken',", "Object.assign(false ? line('taken',"],
  ['a miss wears the red of damage taken (LOG-4)', 'src/hunt-view/combat-log.js', "t('battle.misses', { a, b })), { quiet: true });", "t('battle.misses', { a, b })), {});"],
  /* HUD-1..3 (lane/c-settle-flush): the HUD between saves */
  ['the ledger ignores the save (gains since the prediction began)', 'src/hunt-view/hud-ledger.js', '{ if (r.at <= atMs) base = r; else break; }', '{ break; }'],
  ['the HUD keeps what the prediction ran past a lower save', 'src/shell/hud-predict.js', 'analyzerOf(cs)?.settledMs ?? h.poseAtMs ?? h.huntFromMs;', '0;'],
  ['the loot value is predicted over the saved list', 'src/hunt-view/hud-ledger.js', '    balance: add(hero.balance, f.gold) });', '    lootValue: add(hero.lootValue, 2), balance: add(hero.balance, f.gold + 2) });'],
  ['a Level the fight reached reads 99% XP until the save', 'src/hunt-view/hud-ledger.js', 'due: v.into + f.levelXp >= v.need', 'due: false'],
  ['the XP ring fills a Level the save has not', 'src/hunt-view/hud-ledger.js', 'Math.min(0.999, (v.into + f.levelXp) / v.need)', '(v.into + f.levelXp) / v.need'],
  ['an intent reads the prediction', 'src/session/carry-intents.js', '// Refused settle_first', "import { huntGains } from '../shell/hud-predict.js';\n// Refused settle_first"],
  ['an intent reads the mana the screen plays (HUD-3)', 'src/session/carry-intents.js', '// Refused settle_first', "import { liveHeroOf } from './hunt-sections.js';\n// Refused settle_first"],
  ['the Party press stands on the last save (HUD-2)', 'src/shell/hud-predict.js', 'climbed(party && g?.crew ?', 'climbed(party && g?.nobody ?'],
  ['the party\'s record is the viewer\'s alone (HUD-4)', 'src/hunt-view/hud-ledger.js', 'for (const x of s.sides) {', 'for (const x of s.sides.filter((y) => y.mi && y.mi.self)) {'],
  ['the gold line rises by the average roll (HUD-4)', 'src/hunt-view/hud-ledger.js', 'Math.floor((Number(gp[0]) || 0) * k + 1e-9)', '(Number(gp[0]) + Number(gp[1])) / 2 * k'],
  ['the gold line keeps what the roll rounds away (HUD-4)', 'src/hunt-view/hud-ledger.js', 'Math.floor((Number(gp[0]) || 0) * k + 1e-9)', '(Number(gp[0]) || 0) * k'],
  ['the party\'s XP is one hero\'s share (HUD-4)', 'src/hunt-view/hud-ledger.js', 'else mates += ev.amount;', 'else mates += 0;'],
  ['the party\'s XP forgets the kills before (HUD-4)', 'src/hunt-view/hud-ledger.js', 'const mates = last.crew ? last.crew.lx - last.lx : 0;', 'const mates = 0;'],
  ['a place that pays no XP pays the party (HUD-4)', 'src/hunt-view/hud-ledger.js', 'return own > 0 && !(mine > 0) ? 0 : mates;', 'return mates;'],
  ['a climb\'s kills pay gold until the save (HUD-4)', 'src/hunt-view/hud-ledger.js', 'if (s.sessionMode && !sessionPayOf(s.sessionMode).coin) return 0;', ''],
  ['the gold line reads no Level (HUD-4)', 'src/hunt-view/hud-ledger.js', 'dangerDial(ground, step, heroCount(s.world)).coinPm * coinLevelRatio(ground, step, u ? u.heroLv : null)', 'dangerDial(ground, step, heroCount(s.world)).coinPm'],
  ['the gold line reads a mate\'s Level (HUD-4)', 'src/hunt-view/hud-ledger.js', 's.sides.find((x) => x.mi && x.mi.self === true), id = me', 's.sides.find((x) => x.mi), id = me'],
  ['a dearer cast drains mana before it plays (HUD-5)', 'src/hunt-view/hud-ledger.js', 'const cast = rest < 0 ?', 'const cast = false ?'],
  ['a monster newer than the pose reads Someone (LOG-5)', 'src/hunt-view/combat-log.js', 'const kind = x.kind || cs.timeline.kindOf(u);', 'const kind = x.kind;'],
  ['a hero only the live view knows reads Someone (LOG-5)', 'src/hunt-view/combat-log.js', '    if (m) heroes.set(x.unit, m.name);\n', ''],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await rules(await load(ROOT));
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'hunt-view-core: ' + fails.length + ' rule(s) RED' : 'hunt-view-core: timeline plays once and smoothly, sections replace, roles from weapons, float defaults, intents only, log once');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(async () => rules(await load(ROOT)));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule; a copy that cannot load, a run that throws, or a line with no rule id is HARNESS, never a
     catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: this loop scored ANY fail line as the catch). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const tmp = mkdtempSync(join(tmpdir(), 'hr-huntview-'));
    try {
      cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
      const text = readFileSync(join(tmp, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      console.log(report(name, await judge(async () => rules(await load(tmp))), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log(exitOf(counts) ? 'hunt-view-core --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'hunt-view-core --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}
main();
