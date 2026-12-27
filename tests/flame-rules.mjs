#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/flame-rules.mjs — THE COMPANY FLAME'S RULES, PROVEN IN NODE (lane/flame-temper-build, 2026-11-22; 21-flame-temper-imbue-loot.md
// section 1; src/data/inner-flame.js, src/core/inner-flame.js; the SQL twins are pinned by 1063-flame-temper-catalogue.generated.sql, the
// verbs and the settle's decay are run by 1063-flame-temper.sql's §7). tests/inner-flame.mjs is the shipped Hearth's guard, not this one.
//
//   node tests/flame-rules.mjs            the rules
//   node tests/flame-rules.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: economy-selftests | Company flame rules (room, luck, decay by hunted time, the burn, the stoke rule) and their SQL catalogue
// ci-run: node tests/flame-rules.mjs
// ci-run: node tools/mutant-gate.mjs node tests/flame-rules.mjs --mutate
// ci-run: node tools/gen-flame-temper.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-flame-temper.mjs --selftest
//
// mutant-anchors: src/core/inner-flame.js src/data/inner-flame.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   FR-1  THE TABLE (21 section 1.2): Flame Level 1 / 50 / 99 burns 8 / 6 / 4% a hunted hero-hour and holds 18.75 / 25 / 37.5 points;
//         the height on own drops (one point a hero-hour) is two thirds of the room; luck there +20 / +24 / +30%, kept full +25.7 / +30 / +36%
//   FR-2  BOTH PATHS: hunted time burns the flame the same in one span as in any split into windows (the carry), and a viewed hunt and a
//         closed one are the same windows; no hunted time, no burn (town, a death); what burns is Flame XP, and the Level re-reads it
//   FR-3  THE LEVEL CURVE: rises every Level, 6,000 points at 99, each Level 1.045x the last
//   FR-4  THE BURN never passes the room, takes the most units that fit, and a far band is worth less than a near one; each Remains'
//         band is the lowest entry Level of the scale grounds that drop it, read off the grounds (FR-7's near and far read Bones' band)
//   FR-5  THE STOKE RULE: an unknown keep is refused, never guessed; the limits are held to the catalogue's
//   FR-6  THE TOP RANK reads luck under its cap (D-4)
//   FR-7  THE SETTLE'S WALK (lane/f1-inner-flame, 1074-inner-flame-luck.sql hr_flame_walk): BOTH PATHS, a company's fire walked over one
//         span equals the same span cut into windows at any instants and resumed from each stored answer (the burns, the height, the
//         Flame XP, the carry); no drop is pure decay; Keep full stops at the room, Keep 2/3 at its share, Off burns nothing and the rest
//         stays in the bag; a drop goes on after the minutes that ended by then; a far company's bones are worth less (the engine's note of
//         each drop is tests/flame-settle-db.mjs's, through the real settle)
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';

async function pure(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href + '?t=' + Date.now());
  const [D, C, DZ, GP] = await Promise.all([imp('src/data/inner-flame.js'), imp('src/core/inner-flame.js'), imp('src/data/danger.js'), imp('src/data/grounds/index.js')]);
  const out = [];
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  for (const p of D.validateFlame()) out.push('FR-0 ' + p);
  /* FR-1 */
  const rows = [[1, 80000, 18750, 200, 257], [50, 60000, 25000, 239, 300], [99, 40000, 37500, 300, 360]];
  for (const [fl, d, room, own, full] of rows) {
    if (C.decayPpm(fl) !== d) out.push('FR-1 Flame Level ' + fl + ' burns ' + C.decayPpm(fl) + ' ppm, want ' + d);
    if (C.roomMpts(fl) !== room) out.push('FR-1 Flame Level ' + fl + ' holds ' + C.roomMpts(fl) + ', want ' + room);
    const steady = Math.floor(1e9 / C.decayPpm(fl));
    if (!near(steady * 1.5, C.roomMpts(fl), 2)) out.push('FR-1 the own-drops height at ' + fl + ' is not two thirds of the room');
    if (C.luckPm(steady) !== own || C.luckPm(C.roomMpts(fl)) !== full) out.push('FR-1 luck at ' + fl + ' is ' + C.luckPm(steady) + ' / ' + C.luckPm(C.roomMpts(fl)) + ', want ' + own + ' / ' + full);
  }
  /* own drops reach the steady height: a point (1000 milli-points) a hero-hour against the decay */
  let f = { height: 0, points: 0, carryMs: 0 };
  for (let h = 0; h < 200; h++) { f = C.decay(f, 3600000); f.height += 1000; }
  /* the Level rises as it burns, so the steady height is 1 / decay at the Level it reached (fed once an hour: up to 4% over, the minute's compounding) */
  const want = 1e9 / C.decayPpm(C.levelOf(f.points));
  if (!(f.height >= want - 50 && f.height <= want * 1.04)) out.push('FR-1 a fire fed its own point an hour settles at ' + f.height + ', want about ' + Math.round(want));
  /* FR-2 */
  const one = C.decay({ height: 18750, points: 0, carryMs: 0 }, 4 * 3600000);
  let split = { height: 18750, points: 0, carryMs: 0 };
  for (const ms of [10000, 25000, 59999, 1, 3600000, 7000000, 4 * 3600000 - 10000 - 25000 - 59999 - 1 - 3600000 - 7000000]) split = C.decay(split, ms);
  if (one.height !== split.height || one.points !== split.points || one.carryMs !== split.carryMs) out.push('FR-2 one span and its windows burn differently: ' + JSON.stringify([one, split]));
  if (C.decay({ height: 5000, points: 7, carryMs: 0 }, 0).height !== 5000) out.push('FR-2 no hunted time burned the flame');
  if (one.burned !== one.points || one.burned <= 0 || one.height + one.burned !== 18750) out.push('FR-2 what burns is not Flame XP: ' + JSON.stringify(one));
  const lv = C.decay({ height: 37000, points: D.FLAME_LEVELS[48] - 5, carryMs: 0 }, 3600000);
  if (lv.level !== C.levelOf(lv.points) || lv.level < 49) out.push('FR-2 the Level is not re-read as it burns: ' + JSON.stringify(lv));
  /* FR-3 */
  const L = D.FLAME_LEVELS;
  if (L[0] !== 0 || L[98] !== 6000000 || C.levelOf(6000000) !== 99 || C.levelOf(5999999) !== 98 || C.levelOf(0) !== 1) out.push('FR-3 the curve does not run 0 to 6,000 points at 99');
  for (let i = 2; i < 98; i++) if (!near((L[i + 1] - L[i]) / (L[i] - L[i - 1]), 1.045, 0.002)) { out.push('FR-3 Level ' + (i + 1) + ' is not 1.045x the last'); break; }
  /* FR-4 */
  const b = C.burn(12000, 1, 100000, 55, 55);
  if (!(b.height <= C.roomMpts(1) && b.height > C.roomMpts(1) - C.fuelWorthMpts(1, 55, 55) - 1 && b.units < 100000)) out.push('FR-4 a burn of plenty did not stop at the room: ' + JSON.stringify(b));
  if (C.fuelWorthMpts(b.units + 1, 55, 55) <= C.roomMpts(1) - 12000) out.push('FR-4 the burn left a unit that would have fit');
  if (C.burn(C.roomMpts(1), 1, 10, 55, 55).units !== 0) out.push('FR-4 a full fire took fuel');
  if (C.fuelWorthMpts(1, 55, 55) !== Math.floor(1000 / D.FLAME.fuelRef) || C.fuelWorthMpts(100, 1, 400) >= C.fuelWorthMpts(100, 300, 400) || C.fuelWorthMpts(0, 55, 55) !== 0) out.push('FR-4 worth by band is wrong');
  /* a Remains good's band is the LOWEST entry Level of the scale grounds that drop it (inner-flame.js FLAME_FUEL), read off the grounds,
     never a hand number (it read >= 45 until the Ford opened at 40, lane/v0312-grounds-design; this tree's staged Bellstone Cut reads 24,
     a move of the four Ford Remains its opening owes as a world move: tests/ground-pack.mjs WORLD_MOVES), and every Remains a scale
     ground drops has its row */
  const homesOf = (item) => GP.GROUND_PACKS.filter((p) => Object.prototype.hasOwnProperty.call(DZ.DANGER_GROUNDS, p.id)
    && Object.values(p.monsters || {}).some((m) => (m.drops || []).some((d) => d.id === item))).map((p) => DZ.DANGER_GROUNDS[p.id].entryLevel);
  const dropped = new Set(D.REMAINS.filter((item) => homesOf(item).length));
  if (!D.FLAME_FUEL.length || !D.FLAME_FUEL.every((r) => dropped.has(r.item) && r.band === Math.min(...homesOf(r.item))) || D.FLAME_FUEL.length !== dropped.size) {
    out.push('FR-4 a Remains good has no scale band');
  }
  /* FR-5 */
  if (C.clampStoke({ keep: 'hot' }) !== null || C.clampStoke(null) !== null) out.push('FR-5 an unknown keep was guessed');
  const s = C.clampStoke({ keep: 'two_thirds', buy_per_day: 1e9, cap_hours_pm: -4 });
  if (!s || s.buy_per_day !== D.FLAME.stokeBuyMax || s.cap_hours_pm !== 0 || s.own_first !== true) out.push('FR-5 the limits were not clamped: ' + JSON.stringify(s));
  /* FR-8 THE SPARE BONES (burnSpare, hr_flame_spare_bones' twin): on unless turned off, 1,000 kept unless named, never under the amount, never past the mark */
  if (!s || s.burn_bones !== true || s.keep_bones !== 1000 || C.clampStoke({ keep: 'full', keep_bones: -5, burn_bones: false }).keep_bones !== 0 || C.clampStoke({ keep: 'full', burn_bones: false }).burn_bones !== false) out.push('FR-8 the rule reads ' + JSON.stringify(s));
  const bones = (rule, held, reach = held, height = 0) => C.burnSpare(height, 5, rule, held, reach, 24, 26).units;
  const spareAll = { keep: 'full', keep_bones: 500 };
  if ([bones(spareAll, 500), bones(spareAll, 700), bones(spareAll, 700, 120), bones({ ...spareAll, burn_bones: false }, 700), bones({ ...spareAll, keep: 'off' }, 700)].join() !== '0,200,120,0,0') out.push('FR-8 the spare Bones burned ' + [bones(spareAll, 500), bones(spareAll, 700), bones(spareAll, 700, 120)]);
  for (const [k, pm] of [['full', 1000], ['two_thirds', 667]]) {
    const mark = C.targetMpts(5, pm), one = C.burnSpare(0, 5, { ...spareAll, keep: k }, 1e6, 1e6, 24, 26);
    if (!(one.units > 100) || one.height > mark || one.height < mark - 100 || bones({ ...spareAll, keep: k }, 1e6, 1e6, one.height) !== 0) out.push('FR-8 ' + k + ' stopped at ' + one.height + ' of ' + mark);
  }
  /* FR-7 THE WALK */
  const bands = new Map(D.FLAME_FUEL.map((r) => [r.item, r.band]));
  const band = (i) => (bands.has(i) ? bands.get(i) : null);
  /* Bones' own band, off the data (FR-4): a company whose top is that band is NEAR (no gap), one 155 Levels over it FAR */
  const bb = band('bones');
  if (!Number.isInteger(bb) || bb < 1) out.push('FR-7 CONTROL: Bones have no fuel band: ' + JSON.stringify(bb));
  const span = (key, from, to) => ({ key, from, to });
  const sp = [span('a', 0, 3600000), span('b', 0, 3600000), span('c', 600000, 2400000)];
  const dr = [];
  for (let i = 0; i < 300; i++) dr.push({ at: i * 12000 + (i % 7) * 13, key: 'abc'[i % 3], item: ['bones', 'big_bones', 'bone_chips', 'not_fuel'][i % 4], qty: 1 + (i % 4) });
  const inSpan = dr.filter((d) => sp.find((x) => x.key === d.key && d.at >= x.from && d.at <= x.to));
  const start = { height: 9000, points: 40000, carryMs: 12345 };
  const whole = C.walk(start, sp, inSpan, 1000, band, () => 60);
  for (const cuts of [[1800000], [59999, 60000, 60001, 1234567, 3000000], Array.from({ length: 39 }, (_, i) => (i + 1) * 90000)]) {
    let st = start, burned = 0;
    const edges = [0, ...cuts, 3600000];
    for (let k = 1; k < edges.length; k++) {
      const a = edges[k - 1], z = edges[k];
      const part = sp.map((x) => span(x.key, Math.max(a, x.from), Math.min(z, x.to))).filter((x) => x.to > x.from);
      const w = C.walk(st, part, inSpan.filter((d) => d.at >= a && (d.at < z || z === 3600000)), 1000, band, () => 60);
      st = { height: w.height, points: w.points, carryMs: w.carryMs }; burned += w.units;
    }
    if (st.height !== whole.height || st.points !== whole.points || st.carryMs !== whole.carryMs || burned !== whole.units) {
      out.push('FR-7 the walk cut at ' + cuts.length + ' instants stores ' + JSON.stringify([st, burned]) + ', in one span ' + JSON.stringify([whole.height, whole.points, whole.carryMs, whole.units]));
    }
  }
  if (!(whole.units > 0 && whole.decayed > 0)) out.push('FR-7 CONTROL: the walk burned ' + whole.units + ' and decayed ' + whole.decayed);
  const bare = C.walk(start, sp, [], 1000, band, () => 60);
  const flat = C.decay(start, 2 * 3600000 + 1800000);
  if (bare.height !== flat.height || bare.points !== flat.points || bare.carryMs !== flat.carryMs || bare.units !== 0) out.push('FR-7 a walk with no drop is not pure decay: ' + JSON.stringify([bare, flat]));
  const flood = [{ at: 10, key: 'a', item: 'bones', qty: 100000 }];
  const full = C.walk({ height: 0, points: 0, carryMs: 0 }, [span('a', 0, 20)], flood, 1000, band, () => bb);
  const two = C.walk({ height: 0, points: 0, carryMs: 0 }, [span('a', 0, 20)], flood, 667, band, () => bb);
  const off = C.walk({ height: 4000, points: 0, carryMs: 0 }, [span('a', 0, 20)], flood, 0, band, () => bb);
  if (!(full.height <= C.roomMpts(1) && full.height > C.roomMpts(1) - C.fuelWorthMpts(1, bb, bb) - 1 && full.units < 100000)) out.push('FR-7 Keep Full did not stop at the room: ' + JSON.stringify(full));
  if (!(two.height <= C.targetMpts(1, 667) && two.height > C.targetMpts(1, 667) - C.fuelWorthMpts(1, bb, bb) - 1 && two.units < full.units)) out.push('FR-7 Keep 2/3 did not stop at its share: ' + JSON.stringify(two));
  if (off.units !== 0 || off.height !== 4000 || Object.keys(off.burned).length) out.push('FR-7 Off burned ' + JSON.stringify(off));
  /* a drop goes on after the minutes that ended by then: the hunted minute before it decays the old height, never the new fuel */
  const after = C.walk({ height: 1000, points: 0, carryMs: 0 }, [span('a', 0, 60000)], [{ at: 60000, key: 'a', item: 'bones', qty: 1000 }], 1000, band, () => bb);
  const before = C.walk({ height: 1000, points: 0, carryMs: 0 }, [span('a', 0, 60000)], [{ at: 0, key: 'a', item: 'bones', qty: 1000 }], 1000, band, () => bb);
  if (!(after.height === 1000 - Math.ceil((1000 * C.decayPpm(1)) / 60000000) + C.fuelWorthMpts(1000, bb, bb) && before.height < after.height)) out.push('FR-7 the minute and the drop are not ordered by the clock: ' + JSON.stringify([after.height, before.height]));
  const far = C.walk({ height: 0, points: 0, carryMs: 0 }, [span('a', 0, 20)], [{ at: 10, key: 'a', item: 'bones', qty: 100 }], 1000, band, () => bb + 155);
  const near2 = C.walk({ height: 0, points: 0, carryMs: 0 }, [span('a', 0, 20)], [{ at: 10, key: 'a', item: 'bones', qty: 100 }], 1000, band, () => bb);
  if (!(far.mpts < near2.mpts && near2.mpts === C.fuelWorthMpts(100, bb, bb))) out.push('FR-7 a far company is not worth less fuel: ' + JSON.stringify([far.mpts, near2.mpts]));
  /* FR-8 THE FIRST DAY IS FELT, THE LONG CHASE STAYS LONG (lane/levers-1208): fuelRef is the MEASURED reference (60 to 70 Remains a head an
     hour, 65.1 / 65.5 measured); a new player's first day, 4 hunted hours of the Thicket's Bones at about 25 an hour fed minute by minute,
     reads +1% to +4% Rare (15 to 40 permille); and no first day lifts the Flame past Level 2 (FR-1 holds the reference's own point an hour) */
  if (!(D.FLAME.fuelRef >= 60 && D.FLAME.fuelRef <= 70)) out.push('FR-8 fuelRef ' + D.FLAME.fuelRef + ' is off the measured 60 to 70');
  let day = { height: 0, points: 0, carryMs: 0 }, fed = 0;
  for (let m = 1; m <= 240; m++) {
    const due = Math.floor((m * 25) / 60) - fed;
    if (due > 0) { day.height += C.fuelWorthMpts(due, 45, 10); fed += due; }
    day = C.decay(day, 60000);
  }
  if (!(C.luckPm(day.height) >= 15 && C.luckPm(day.height) <= 40)) out.push('FR-8 the first day reads ' + C.luckPm(day.height) + ' permille Rare luck, want 15 to 40');
  if (C.levelOf(day.points) > 2) out.push('FR-8 a first day lifts the Flame to Level ' + C.levelOf(day.points));
  /* FR-6 */
  if (C.topRankPmOf(0) !== D.FLAME.topRankPm || C.topRankPmOf(360) !== 680 || C.topRankPmOf(100000) !== D.FLAME.topRankMaxPm) out.push('FR-6 the top rank does not read luck under its cap');
  return out;
}

const MUTANTS = [
  ['the burn ignores the Level', 'src/core/inner-flame.js', 'const lost = Math.floor((h * decayPpm(L) + (60 * 1000000 - 1)) / (60 * 1000000));', 'const lost = Math.floor((h * decayPpm(1) + (60 * 1000000 - 1)) / (60 * 1000000));'],
  ['the part of a minute is dropped', 'src/core/inner-flame.js', 'carryMs: total % MINUTE_MS', 'carryMs: 0'],
  ['what burns is not Flame XP', 'src/core/inner-flame.js', 'h -= lost; p += lost;', 'h -= lost;'],
  ['the room is the own-drops height', 'src/core/inner-flame.js', 'return Math.floor((FLAME.coverPm * 1000000) / decayPpm(fl));', 'return Math.floor((1000 * 1000000) / decayPpm(fl));'],
  ['luck is linear', 'src/core/inner-flame.js', 'return Math.floor((FLAME.luckMaxPm * h) / (h + FLAME.luckHalfMpts));', 'return Math.min(FLAME.luckMaxPm, Math.floor(h / 50));'],
  ['the burn passes the room', 'src/core/inner-flame.js', 'if (fuelWorthMpts(want, band, top) <= space)', 'if (true)'],
  ['every band is worth the same', 'src/core/inner-flame.js', 'const gap = Math.max(0, toInt(top) - toInt(band));', 'const gap = 0;'],
  ['an unknown keep is guessed full', 'src/core/inner-flame.js', "Object.prototype.hasOwnProperty.call(FLAME.stokeKeeps, r.keep) ? r.keep : null;", "Object.prototype.hasOwnProperty.call(FLAME.stokeKeeps, r.keep) ? r.keep : 'full';"],
  ['the spare Bones forget the amount kept', 'src/core/inner-flame.js', 'toInt(held) - r.keep_bones', 'toInt(held)'],
  ['the top rank has no cap', 'src/core/inner-flame.js', 'return Math.min(FLAME.topRankMaxPm, Math.floor((FLAME.topRankPm * (1000 + l)) / 1000));', 'return Math.floor((FLAME.topRankPm * (1000 + l)) / 1000);'],
  ['the curve is flat', 'src/data/inner-flame.js', '  curvePm: 1045,', '  curvePm: 1001,'],
  /* FR-4 reads each Remains' band off the grounds (lane/v0312-fix-grounds): the highest home in place of the lowest, and a Remains left off */
  ['a Remains takes its highest ground\'s band', 'src/data/inner-flame.js', 'band.get(d.id) > g.entryLevel)', 'band.get(d.id) < g.entryLevel)'],
  ['a Remains a scale ground drops has no fuel row', 'src/data/inner-flame.js', 'return Object.freeze([...band.entries()].sort(', 'return Object.freeze([...band.entries()].slice(1).sort('],
  ['the walk burns every drop at the window end', 'src/core/inner-flame.js', '    advance(Math.min(end, toInt(d.at)));', '    advance(end);'],
  ['the walk forgets a late joiner span', 'src/core/inner-flame.js', '    for (const s of sp) ms += Math.max(0, Math.min(t1, s.to) - Math.max(t, s.from));', '    for (const s of sp) ms += Math.max(0, t1 - t);'],
  ['the stoke target is ignored', 'src/core/inner-flame.js', 'const h = Math.max(0, toInt(height)), lift = roomMpts(fl) - targetMpts(fl, keepPm);', 'const h = Math.max(0, toInt(height)), lift = 0;'],
  ['the walk never burns down at its end', 'src/core/inner-flame.js', '  advance(end);\n  return { ...st, level: levelOf(st.points), burned, units, mpts, decayed };', '  return { ...st, level: levelOf(st.points), burned, units, mpts, decayed };'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/flame-rules.mjs', pure, mutants: MUTANTS,
  green: 'room, luck, hunted-time decay (both paths), the curve, the burn, the stoke rule, the top rank and the settle walk under any cut all hold' });
