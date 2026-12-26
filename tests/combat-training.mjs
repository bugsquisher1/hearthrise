#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/combat-training.mjs — THE TRAINING GROUND ON THE ONE ENGINE (Tyler 2026-11-08, 2026-11-14; src/data/training.js, src/core/hunt/training.js).
// The engine's half, no database: data and the real settle (accrual.js accrueHunt). tests/combat-training-db.mjs and
// tests/training-gear-db.mjs hold the server's half (the verbs, the one door, the hourly charge, the items, both doors to the end);
// tools/balance-sim/yard-table.mjs the fixed-rate gate on every skill at every point.
//
//   node tests/combat-training.mjs            the guard
//   node tests/combat-training.mjs --mutate   every planted defect must turn it red
//
// mutant-anchors: src/core/hunt/training.js src/core/hunt-rewards.js src/core/combat-sim.js src/core/hunt/damage.js src/core/hunt/abilities.js src/core/action-rules.js src/data/monsters.js src/data/training.js src/data/bestiary.js
//
//   CT-ROW     the dummy pays nothing (xp 0, gp [0, 0], no drop), has no class, never walks, is no Bestiary entry and passes the roster audit;
//              the eight training grounds (yard and house x four skills) hold one seat, one pocket and the dummy alone, stand in no ground
//              list, and are reached by hunt; the fee is the designer's table (skill 1: 56, 20: 170, 37: 272, 56: 386, 99: 644)
//   CT-PAY     THE FIXED RATE (Tyler 2026-11-14): every skill's yard on the real settle, with the server's xp carry, at Level 10, 30 and 56:
//              one settled hour pays EXACTLY that skill's rate (36,000; Defense 5,400, 15%: TRAINING_RATE_PM) and nothing else, no
//              Level XP, coin, item or kill; the hero never under the floor
//   CT-WORDS   every line that names an item's rate says the one the engine pays (300%, "triples"), in English, Portuguese and Polish
//   CT-WORTH   A YARD NIGHT OF DEFENSE IS WORTH ABOUT A NIGHT OF THE WEAPON SKILL AT THE SAME PRICE (the designer, lane/d-skill-dials
//              2026-12-10; Tyler 2026-11-18: "definitely NOT" intended): on the engine's own formulas (to-hit.js, danger.js POWER), 12 yard
//              hours of each for the reference hero (refHeroAt), each hour's fee at its skill's level then (trainingFee): Defense's danger
//              steps over the weapon skill's, the geometric mean of a yard hour and a gold piece, are 0.5 to 2.0 from Level 24 to 200 and at
//              most 3.0 at Level 10 and 15; CONTROL: at the full rate they are over 2 (3x to 7x an hour, more a gold piece)
//   CT-BOOST   an item's hours pay 300% for exactly the time they cover and only on the trained skill: an hour of item time pays 108,000,
//              half an hour 45,000, and the windows' claims (journal boost_ms) add up to the time spent
//   CT-TICK    the door's arithmetic: any run of intervals pays the floor of its exact sum (no tick floors its own slice), the swing pays
//              nothing by any blow, cast or hit, and a death is answered
//   CT-FREE    the yard spends no supply: no store bill, no own use, the bar shut (a Ranger with store arrows loaded, every skill's hero
//              taken to its floor by the dummy: no food bought)
//   CT-NOBLOW  (Tyler 2026-11-16: a yard session ended "10 minutes without landing a blow") a bow with nothing loaded and an empty bag
//              shoots the dummy past the no-fight span at the Ranged and Magic yards, browser closed (the tick's 10-minute cut) and
//              viewed (10 s settles): no end, the exact rate paid; and a quiet stretch longer than the span ends no training session
//   CT-DUMMY   damage.js: a blow that empties the dummy finds it whole and no kill; its blow at a hero on the floor lands nothing; any
//              other monster is untouched
//   CT-STAMINA a training window proposes no stamina and never ends `stamina`, on an empty pool too; a hunting ground still drains
//   CT-STOP    the yard's edge (trainingStopMs): its next unpaid hour, never past the longest session, never on the house dummy or a
//              hunting ground, never a stop the window already stands on
//   CT-LEVEL   THE PLAYER'S TARGET LEVEL (hunt_sessions.stop_level, iron-fs-server 2026-12-22): the session ends `target_level` at the first swing
//              boundary where the skill's XP reaches it, one long window (browser closed) and many short ones (viewed) alike, the XP the exact
//              rate to that instant and no more; a boosted hour gets there sooner; no target, or a target it never reaches, ends nothing
//   CT-CUT     one long window and many short ones walk the same swings: the same XP and the same world, viewed or not (TICK-1)
//   CT-PICK    a hero's tier pick never spawns a second dummy
//
// Exit: 0 green · 1 red · 2 harness.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-4, step "Combat training - one engine, one skill, the hour's fee, the items, both paths"):
//  COMBAT TRAINING (Tyler 2026-11-08, lane/c-combat-training): the yard by the hour and the house dummy, on the one engine. tests/combat-training.mjs is the
//  engine's half on the real settle; tests/combat-training-db.mjs the server's (the verbs, the one door, the hourly charge and gold_out through both doors).
//  THE TRAINING ITEMS (Tyler 2026-11-14, lane/c-training-gear): tests/training-gear-db.mjs, the Arms Master's buy, the open, the switch, the
//  Level gate, the exact rate and the item time through both doors, the next item opening itself, forged claims, bound never listed.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { ROOT as REPO, plant } from './hunt-core/fixtures/h1.js';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';

const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(REPO, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
const V = sourceQuery(REPO);
const MINUTE = 60000;
const HOUR = 3600000;
const SKILLS = Object.freeze([['melee', 'melee_dps'], ['ranged', 'ranger'], ['magic', 'mage'], ['defense', 'tank']]);
const POINTS = Object.freeze([10, 30, 56]);

async function loadAll(root) {
  const u = (p) => pathToFileURL(join(root, p)).href;
  return { root, play: await loadPlay(root),
    T: await import(u('src/data/training.js')),
    G: { ...await import(u('src/data/hunt-grounds.js')), ...await import(u('src/data/checks/hunt-grounds.js')) },
    S: await import(u('src/data/hunt-sessions.js')),
    H: await import(u('src/data/hunts.js')),
    M: await import(u('src/data/monsters.js')),
    MA: await import(u('src/data/monster-audit.js')),
    BE: await import(u('src/data/bestiary.js')),
    /* CT-WORTH's formulas: the to-hit contest, the skill clock and the danger scale's step */
    TH: await import(u('src/data/to-hit.js')),
    XP: await import(u('src/core/xp.js')),
    DG: await import(u('src/data/danger.js')),
    CB: await import(u('src/core/combat.js')),
    /* the engine's own instances (src/core imports with ?v=) */
    ET: await import(u('src/data/training.js') + V),
    EM: (await import(u('src/data/monsters.js') + V)).MONSTERS,
    D: await import(u('src/core/hunt/damage.js') + V),
    TR: await import(u('src/core/hunt/training.js') + V),
    HT: await import(u('src/core/hunt-track.js') + V),
  };
}

/* One yard run on the real settle with the server's xp carry: `skill` trained by a hero of `role` at Level L, cut into `windowMs` windows. */
function yard(X, skill, role, o = {}) {
  const id = X.T.trainingHuntId(o.place || 'yard', skill);
  const windows = [];
  const res = X.play.run(id, o.L || 20, [role], { ground: X.G.TRAINING_GROUNDS[id], spanMs: o.spanMs || 20 * MINUTE, windowMs: o.windowMs || 60000, xpFrac: true,
    ...(o.start ? { start: o.start } : {}), ...(o.session ? { session: o.session } : {}), ...(o.bag ? { bag: o.bag } : {}), ...(o.equipment ? { equipment: o.equipment } : {}),
    ...(Number.isInteger(o.density) ? { density: o.density } : {}),
    onWindow: (w, mems) => { windows.push(w); if (o.onWindow) o.onWindow(w, mems); } });
  return { res, windows, members: windows.flatMap((w) => w.members) };
}

async function guard(X) {
  const bad = [];
  const { T, G, H, M, MA, BE } = X;
  const rate = T.TRAINING_RULES.xpPerHour, item = T.trainingXpPerHour(true);

  /* CT-ROW */
  const dummies = Object.entries(M.MONSTERS).filter(([, m]) => m.dummy === true);
  if (dummies.length !== 1) bad.push('CT-ROW ' + dummies.length + ' dummy rows, want exactly one');
  const [dId, d] = dummies[0] || [null, {}];
  if (!(d.xp === 0 && Array.isArray(d.gp) && d.gp[0] === 0 && d.gp[1] === 0 && Array.isArray(d.drops) && d.drops.length === 0 && d.dropBonus === undefined)) bad.push('CT-ROW the dummy pays: ' + JSON.stringify({ xp: d.xp, gp: d.gp, drops: d.drops }));
  if (d.cls || d.weaponWeak || (d.weaponResist && d.weaponResist.length) || (d.elements && Object.keys(d.elements).length)) bad.push('CT-ROW the dummy has a class or a weak spot: ' + JSON.stringify({ cls: d.cls, weak: d.weaponWeak }));
  if (M.monsterSpeedOf(d) !== 0) bad.push('CT-ROW the dummy walks at ' + M.monsterSpeedOf(d));
  if (BE.buildBestiary(M.MONSTERS)[dId]) bad.push('CT-ROW the Bestiary lists the dummy');
  const audit = MA.auditRoster(M.MONSTERS).filter((p) => p.startsWith(String(dId)));
  if (audit.length) bad.push('CT-ROW the roster audit says ' + audit.join('; '));
  const want = Object.keys(T.TRAINING_PLACES).flatMap((p) => T.TRAINING_SKILLS.map((s) => T.trainingHuntId(p, s)));
  if (JSON.stringify(Object.keys(G.TRAINING_GROUNDS).sort()) !== JSON.stringify([...want].sort())) bad.push('CT-ROW the training grounds are ' + Object.keys(G.TRAINING_GROUNDS).join(','));
  for (const id of want) {
    const g = G.TRAINING_GROUNDS[id];
    const t = T.trainingOf(id);
    if (!g || !t || !g.train || g.train.place !== t.place || g.train.skill !== t.skill) { bad.push('CT-ROW ' + id + ' does not train what its id says'); continue; }
    const mons = g.pockets.flatMap((p) => (p.pack || []).concat(p.spawns, p.adds || [])).map((s) => s.monster);
    if (g.start.length !== 1 || g.pockets.length !== 1 || mons.length !== 1 || mons[0] !== dId) bad.push('CT-ROW ' + id + ' is not one seat, one pocket and the dummy alone');
    if (G.groundOfHunt(id) !== g || !H.HUNT_INDEX[id] || H.HUNTS.some((h) => h.id === id) || G.HUNT_GROUNDS[id] || G.OPEN_GROUNDS[id]) bad.push('CT-ROW ' + id + ' is listed with the hunting grounds, or unreachable by hunt');
  }
  if (G.validate().length) bad.push('CT-ROW the ground table: ' + G.validate().slice(0, 2).join('; '));
  for (const g of Object.values(G.HUNT_GROUNDS)) if (g.pockets.some((p) => (p.pack || []).concat(p.spawns).some((s) => s.monster === dId))) bad.push('CT-ROW the hunting ground ' + g.id + ' fields the dummy');
  const fees = [[1, 400], [20, 2300], [37, 4000], [56, 5900], [99, 10200]].filter(([lv, f]) => T.trainingFee(lv) !== f);
  if (fees.length) bad.push('CT-ROW the fee table moved: ' + fees.map(([lv, f]) => 'skill ' + lv + ' ' + T.trainingFee(lv) + ' (want ' + f + ')').join(', '));
  if (rate !== 36000 || item !== 108000 || T.TRAINING_RULES.minLevel !== 10) bad.push('CT-ROW the rate is ' + rate + ' an hour, the item\'s ' + item + ', from Level ' + T.TRAINING_RULES.minLevel + ' (Tyler 2026-12-20, faster: 36,000; 2026-12-26, an item triples it: 108,000; Level 10)');
  /* each skill's share (the designer, 2026-12-10): the weapon skills the full rate, Defense 15%, at the yard, the house and on an item */
  const RATE_PM = { melee: 1000, ranged: 1000, magic: 1000, defense: 150 };
  if (JSON.stringify(T.TRAINING_RATE_PM) !== JSON.stringify(RATE_PM)) bad.push('CT-ROW the skills\' shares are ' + JSON.stringify(T.TRAINING_RATE_PM) + ', want ' + JSON.stringify(RATE_PM));
  if (T.trainingXpPerHour(false, 'defense') !== 5400 || T.trainingXpPerHour(true, 'defense') !== 16200 || T.trainingXpPerHour(false, 'melee') !== rate) bad.push('CT-ROW Defense trains at ' + T.trainingXpPerHour(false, 'defense') + ' an hour, ' + T.trainingXpPerHour(true, 'defense') + ' on an item (want 5,400 and 16,200)');

  /* CT-PAY: each skill's yard pays exactly the rate an hour, that skill alone, at every point */
  const floorPm = T.TRAINING_RULES.hpFloorPm;
  for (const [skill, role] of SKILLS) {
    for (const L of POINTS) {
      const { res, members } = yard(X, skill, role, { L, spanMs: HOUR, windowMs: 10 * MINUTE });
      const xp = res.heroXp[X.play.memberKey(role, 0)] || {};
      const own = T.trainingXpPerHour(false, skill);
      if (xp[skill] !== own || res.playedMs !== HOUR) bad.push(`CT-PAY the ${skill} yard at Level ${L} paid ${xp[skill]} ${skill} in ${res.playedMs} ms (want exactly ${own} an hour)`);
      for (const k of Object.keys(xp)) if (k !== skill && xp[k] > 0) bad.push('CT-PAY the ' + skill + ' yard paid ' + k + ' ' + xp[k]);
      if (res.levelXp || res.coin || Object.keys(res.items).length || res.kills || res.falls) bad.push('CT-PAY the ' + skill + ' yard paid ' + JSON.stringify({ levelXp: res.levelXp, coin: res.coin, items: res.items, kills: res.kills, falls: res.falls }));
      for (const p of members) {
        if (p.delta.level_xp || p.delta.gold || p.delta.items || p.delta.hearthfind || p.delta.deaths || (p.delta.progress && p.delta.progress.length)) bad.push('CT-PAY a ' + skill + ' window carries ' + JSON.stringify(Object.keys(p.delta)));
        if (p.delta.journal.meta.kills !== 0 || p.delta.journal.meta.km || p.delta.journal.meta.boost_ms) bad.push('CT-PAY a ' + skill + ' window journals kills or item time');
        if (!Number.isFinite(p.maxHp)) bad.push('CT-PAY harness: a window carries no maxHp');
        else if (p.delta.hp < Math.ceil(p.maxHp * floorPm / 1000) && !p.hunt.ended) bad.push('CT-PAY the ' + skill + ' hero stood at ' + p.delta.hp + ' of ' + p.maxHp + ', under the floor');
      }
    }
  }

  /* CT-BOOST: the item's hours pay 300% for the time they cover, on the trained skill only */
  for (const [skill, role] of [['melee', 'melee_dps'], ['magic', 'mage'], ['defense', 'tank']]) {
    const plain = T.trainingXpPerHour(false, skill), boosted = T.trainingXpPerHour(true, skill);
    /* half an hour and thirty seconds: the item time runs out inside a window (2-minute cuts), not on its edge; the whole XP (Defense's
       5,400 an hour and the item's share pay whole, the carry holds any part) */
    for (const [boost, want] of [[HOUR, boosted], [HOUR / 2 + 30000, Math.floor(plain + (boosted - plain) * (HOUR / 2 + 30000) / HOUR)], [0, plain]]) {
      const { res, members } = yard(X, skill, role, { L: 30, spanMs: HOUR, windowMs: 2 * MINUTE, session: { trainBoostMs: boost } });
      const xp = res.heroXp[X.play.memberKey(role, 0)] || {};
      const claimed = members.reduce((n, p) => n + (p.delta.journal.meta.boost_ms || 0), 0);
      if (xp[skill] !== want || claimed !== boost || Object.keys(xp).some((k) => k !== skill && xp[k] > 0)) bad.push(`CT-BOOST ${skill} with ${boost} ms of item time paid ${JSON.stringify(xp)} and claimed ${claimed} ms (want ${want}, ${boost})`);
    }
  }

  /* CT-WORDS: every line that says what an item does says the rate the engine pays, in all three languages: the percent in the four text files
     that name one, and "triple" (never the old "double") in the Training window's and the guide's */
  {
    const pct = T.TRAINING_GEAR.boostPermille / 10 + '%', times = T.TRAINING_GEAR.boostPermille === 3000 ? /tripl|potr[aó]j/i : null;
    for (const lang of ['', 'pt-BR/', 'pl-PL/']) {
      const linesOf = (file) => readFileSync(join(X.root, 'src/data/text', lang + file + '.js'), 'utf8').split('\n');
      for (const [file, keys] of [['training', ['gear_use_left', 'xp_item', 'an_xp_h_item']], ['item', ['train_open']], ['sinks', ['gear_card']]]) {
        for (const k of keys) { const line = linesOf(file).find((l) => l.trim().startsWith(k + ':')) || ''; if (!line.includes(pct)) bad.push('CT-WORDS ' + lang + file + ' ' + k + ' does not say ' + pct + ': ' + line.trim()); }
      }
      for (const [file, keys] of [['yard', ['xp_h_boosted', 'items_note', 'tip_xp_items', 'boost_then', 'boost_all']], ['setguide', ['top_training_3']]]) {
        for (const k of keys) { const line = linesOf(file).find((l) => l.trim().startsWith(k + ':')) || ''; if (!times || !times.test(line)) bad.push('CT-WORDS ' + lang + file + ' ' + k + ' does not say the item triples XP: ' + line.trim()); }
      }
    }
  }

  /* CT-WORTH: what a yard night (12 hours) of Defense and of the weapon skill buy the reference hero, in the danger scale's steps (Defense
     through the monster's landed chance and what it lands, the weapon skill through the hero's landed chance and what it lands: each rating's skill
     part, member.js skillOffPm and skillDefPm, POWER.weightSkillPm a level),
     and what each night's fee asks (each hour at its skill's level then): the price of a night is its hours and its gold */
  {
    const { TH, XP, DG } = X;
    const lnS = Math.log(1 + DG.DANGER.powerStep);
    const night = (skill, from, perHour) => {
      let xp = XP.skillXpForLevel(skill, from), gold = 0;
      const lvOf = (x) => { let lv = from; while (XP.skillXpForLevel(skill, lv + 1) <= x) lv++; return lv; };
      for (let h = 0; h < 12; h++) { gold += T.trainingFee(lvOf(xp)); xp += perHour; }
      const lv = lvOf(xp), a = XP.skillXpForLevel(skill, lv), b = XP.skillXpForLevel(skill, lv + 1);
      return { gain: lv + (xp - a) / (b - a) - from, gold };
    };
    /* Defense's worth over the weapon skill's, a yard hour and a gold piece, and their geometric mean */
    const worth = (L, defRate) => {
      const r = TH.refHeroAt(L), m0 = Math.round(r.main), d0 = Math.round(r.defense);
      const aim = TH.aimFor(0.7, L), ev = TH.evasionFor(0.85, L);
      const mon = (d) => TH.heldToHit(TH.toHitRatio(aim, TH.TO_HIT.base + d)), hero = (m) => TH.heldToHit(TH.toHitRatio(TH.TO_HIT.base + m + r.accuracy, ev));
      const D = night('defense', d0, defRate), M = night('melee', m0, T.trainingXpPerHour(false, 'melee'));
      const wd = Math.log(mon(d0) / mon(d0 + D.gain)) / lnS + D.gain * DG.POWER.weightSkillPm / 1000, wm = Math.log(hero(m0 + M.gain) / hero(m0)) / lnS + M.gain * DG.POWER.weightSkillPm / 1000;
      const hour = wd / wm, coin = (wd / D.gold) / (wm / M.gold);
      return { hour, coin, both: Math.sqrt(hour * coin) };
    };
    const at = (L, rate) => worth(L, rate).both;
    const off = [];
    for (const L of [24, 40, 60, 100, 150, 200]) { const v = at(L, T.trainingXpPerHour(false, 'defense')); if (!(v >= 0.5 && v <= 2.0)) off.push('Level ' + L + ' ' + v.toFixed(2)); }
    for (const L of [10, 15]) { const v = at(L, T.trainingXpPerHour(false, 'defense')); if (!(v > 0 && v <= 3.0)) off.push('Level ' + L + ' ' + v.toFixed(2)); }
    if (off.length) bad.push('CT-WORTH a yard night of Defense is worth ' + off.join(', ') + ' nights of the weapon skill at the same price (want 0.5 to 2.0 from Level 24, at most 3.0 at 10 and 15)');
    const full = [24, 40, 60, 100].map((L) => worth(L, T.TRAINING_RULES.xpPerHour));
    if (!full.every((w) => w.hour > 2 && w.both > 2)) bad.push('CT-WORTH CONTROL: at the full rate Defense reads ' + full.map((w) => w.hour.toFixed(2) + '/' + w.both.toFixed(2)).join(', ') + ', not the 3x to 7x measured: the measure moved');
  }

  /* CT-TICK: the door's arithmetic, on a member stub */
  {
    const got = {};
    const mk = (boostMs) => ({ hs: { swingIndex: 0, trainBoostMs: boostMs, tally: { boostMs: 0 } }, fx: { addFixedXp: (k, n) => { got[k] = (got[k] || 0) + n; } } });
    const run = (n, boostMs, tick) => { for (const k of Object.keys(got)) delete got[k]; const m = mk(boostMs); for (let i = 0; i < n; i++) { m.hs.swingIndex += 1; X.TR.trainingTick(m, { place: 'yard', skill: 'ranged' }, tick); } return m; };
    const units = (v) => Math.round((v || 0) * 1e6);
    /* 3 intervals of 100 ms at 36,000 an hour are 3 XP exactly, 7 are 7; a whole hour is 36,000 */
    for (const [n, tick, wantUnits] of [[3, 100, 3e6], [7, 100, 7e6], [36000, 100, 36000e6], [1, 2000, Math.floor(36000 * 2000 * 1e6 / HOUR)]]) {
      run(n, 0, tick);
      if (units(got.ranged) !== wantUnits || Object.keys(got).some((k) => k !== 'ranged')) bad.push(`CT-TICK ${n} intervals of ${tick} ms paid ${units(got.ranged)} units (want ${wantUnits})`);
    }
    const m = run(5, 250, 100);
    if (units(got.ranged) !== 5e6 + 4e6 || m.hs.trainBoostMs !== 50 || m.hs.tally.boostMs !== 200) bad.push(`CT-TICK 250 ms of item time over five intervals paid ${units(got.ranged)} units, left ${m.hs.trainBoostMs}, claimed ${m.hs.tally.boostMs}`);
    const units9 = { 1: { id: 1, side: 'hero' }, 9: { id: 9, side: 'mon', kind: dId } };
    const deaths = X.TR.trainingSwing(new Map([[1, mk(0)]]), [{ type: 'dmg', u: 1, t: 9, amount: 100 }, { type: 'cast', u: 1, mana: 20, magicXpMult: 1600 }, { type: 'dmg', u: 9, t: 1, amount: 3 },
      { type: 'kill', u: 9, t: 1, atMs: 5 }, { type: 'kill', u: 1, t: 9, atMs: 6 }], (id) => units9[id] || null);
    if (deaths.length !== 1 || deaths[0].unit !== 1 || deaths[0].monster !== dId) bad.push('CT-TICK a swing\'s deaths answered ' + JSON.stringify(deaths));
  }

  /* CT-FREE: the yard spends nothing; a Ranger with Iron Arrows loaded (a shot each: five carried, then the store's) shoots for free;
     the dummy's blows buy no food */
  for (const [skill, role] of SKILLS) {
    const o = { L: 30, spanMs: 20 * MINUTE, windowMs: 2 * MINUTE,
      ...(role === 'ranger' ? { bag: () => ({ iron_arrows: { loaded: 5 } }), equipment: (r, i, L) => ({ ...X.play.kitFor(L, r), ammo: 'iron_arrows' }) } : {}) };
    const { res, members } = yard(X, skill, role, o);
    const uses = members.reduce((n, p) => n + Object.values(p.hunt.uses || {}).reduce((a, b) => a + b, 0), 0);
    const buys = members.reduce((n, p) => n + Object.values(p.hunt.buys || {}).reduce((a, b) => a + b, 0), 0);
    if (res.store || uses || buys) bad.push(`CT-FREE the ${skill} yard spent: store ${res.store}, own uses ${uses}, buys ${buys}`);
  }

  /* CT-NOBLOW (Tyler 2026-11-16: a yard session ended "10 minutes without landing a blow"): a bow with nothing loaded and an empty bag
     shoots the dummy for free at the Ranged and the Magic yard, past the no-fight span, cut as the tick cuts it (browser closed) and
     as a viewer's settles do; and a quiet stretch longer than the span (the stored world's last blow an hour before the hunt) ends
     no training session */
  {
    const span = (X.S.NO_FIGHT_END_MIN + 4) * MINUTE, quietMs = X.S.NO_FIGHT_END_MIN * MINUTE;
    const bare = { bag: () => ({}), equipment: (r, i, L) => { const k = { ...X.play.kitFor(L, r) }; delete k.ammo; return k; } };
    /* a window's hero blows on the dummy (the units book names each unit's kind) */
    const onDummy = (w) => (w.events || []).filter((e) => e.type === 'dmg' && w.units && w.units[e.t] && w.units[e.t][0] === dId);
    /* THE QUIET CLOCK (damage.js landHit, the stored world's fightAt): the one integer of the world row equal to the window's last blow
       on a monster, moved an hour before the hunt; true when it was found exactly once */
    const fightAtBack = (w, t0) => {
      const last = Math.max(...onDummy(w).map((e) => e.atMs));
      const o = JSON.parse(w.world);
      const at = o.w.flatMap((v, i) => (v === last ? [i] : []));
      if (at.length !== 1) return false;
      o.w[at[0]] = t0 - HOUR;
      w.world = JSON.stringify(o);
      return true;
    };
    for (const skill of ['ranged', 'magic']) {
      for (const [cut, windowMs] of [['closed', 10 * MINUTE], ['viewed', 10000]]) {
        let late = 0;
        const { res, members } = yard(X, skill, 'ranger', { L: 30, spanMs: span, windowMs, ...bare,
          onWindow: (w, mems) => { late += onDummy(w).filter((e) => e.atMs > mems[0].huntSession.huntFromMs + quietMs).length; } });
        const xp = (res.heroXp[X.play.memberKey('ranger', 0)] || {})[skill];
        const ends = members.filter((p) => p.hunt.ended).map((p) => p.hunt.ended.reason);
        if (ends.length || res.playedMs !== span || xp !== rate * span / HOUR) bad.push(`CT-NOBLOW ${cut}: a bow with no arrows at the ${skill} yard ended ${JSON.stringify(ends)} after ${res.playedMs} ms, paid ${xp} (want no end, ${span} ms, ${rate * span / HOUR})`);
        if (!(late > 0)) bad.push(`CT-NOBLOW ${cut}: a bow with no arrows landed no blow on the dummy past the no-fight span at the ${skill} yard`);
      }
    }
    let quiet = false;
    const { res, members } = yard(X, 'melee', 'melee_dps', { L: 30, spanMs: span, windowMs: 2 * MINUTE,
      onWindow: (w, mems) => { const t0 = mems[0].huntSession.huntFromMs; if (!quiet && w.settledTo - t0 >= quietMs + 2 * MINUTE) quiet = fightAtBack(w, t0); } });
    const ends = members.filter((p) => p.hunt.ended).map((p) => p.hunt.ended.reason);
    if (!quiet) bad.push('CT-NOBLOW harness: the stored world\'s last-blow instant was not found');
    if (ends.length || res.playedMs !== span) bad.push(`CT-NOBLOW a training session ${X.S.NO_FIGHT_END_MIN}+ quiet minutes in ended ${JSON.stringify(ends)} after ${res.playedMs} ms`);
  }

  /* CT-DUMMY: damage.js on the dummy and from it */
  {
    const row = X.EM[dId];
    const dummy = { id: 9, side: 'mon', kind: dId, alive: true, hp: 5, maxHp: row.hp, statuses: [] };
    const hero = { id: 1, side: 'hero', alive: true, hp: 60, maxHp: 100, statuses: [] };
    const inst = { world: { units: [hero, dummy], packs: [{}] }, ground: G.TRAINING_GROUNDS.training_yard_melee, heroes: {} };
    const r = X.D.hurt(inst, dummy, 50000, hero, null, null, null);
    if (r.killed || dummy.hp !== dummy.maxHp || r.dmg !== 5) bad.push('CT-DUMMY a blow that empties the dummy answered ' + JSON.stringify({ r, hp: dummy.hp }));
    const atFloor = { id: 1, side: 'hero', alive: true, hp: Math.ceil(100 * floorPm / 1000), maxHp: 100, statuses: [] };
    const r2 = X.D.hurt(inst, atFloor, 50, dummy, null, null, { int: () => 0, next: () => 0, chance: () => false });
    if (r2.dmg !== 0 || atFloor.hp !== Math.ceil(100 * floorPm / 1000)) bad.push('CT-DUMMY the dummy took a hero on the floor to ' + atFloor.hp);
    const rat = { id: 7, side: 'mon', kind: 'rat', alive: true, hp: 5, maxHp: 5, statuses: [] };
    const r3 = X.D.hurt({ ...inst, world: { units: [hero, rat], packs: [{}] } }, rat, 50000, hero, null, null, null);
    if (!r3.killed || rat.hp !== 0) bad.push('CT-DUMMY a rat stood again: ' + JSON.stringify({ r3, hp: rat.hp }));
  }

  /* CT-STAMINA */
  {
    const { members } = yard(X, 'melee', 'melee_dps', { spanMs: 3 * MINUTE, session: { staminaMs: 0 } });
    if (!members.length || members.some((p) => p.hunt.stamina !== null) || members.some((p) => p.hunt.ended && p.hunt.ended.reason === 'stamina')) bad.push('CT-STAMINA a yard window proposed ' + JSON.stringify(members.map((p) => [p.hunt.stamina, p.hunt.ended])).slice(0, 160));
    if (!members.some((p) => p.delta.xp && p.delta.xp.melee > 0)) bad.push('CT-STAMINA an empty pool trained nothing');
    const hunt = X.play.run('mill_cellar', 4, ['tank'], { spanMs: 3 * MINUTE, windowMs: 60000, onWindow: (w) => { for (const p of w.members) if (p.hunt.stamina === null) bad.push('CT-STAMINA a hunting ground stopped proposing stamina'); } });
    if (!hunt) bad.push('CT-STAMINA no hunt ran');
  }

  /* CT-STOP */
  {
    /* NO LAST HOUR (Tyler 2026-12-21, "I don't want there to be a limit on how long a person can train"): the yard cuts at every paid
       hour however many it has paid, and the house (hours_limit null) is never cut */
    const S = X.TR.trainingStopMs, H0 = 1000000, hr = T.TRAINING_RULES.hourMs;
    if (T.TRAINING_RULES.maxHours !== null) bad.push('CT-STOP a longest training session is back: ' + T.TRAINING_RULES.maxHours);
    const cases = [
      ['the yard, hour 1', G.TRAINING_GROUNDS.training_yard_melee, { hunt_from_ms: H0, hours_limit: 1 }, H0, H0 + hr],
      ['the yard, hour 5', G.TRAINING_GROUNDS.training_yard_magic, { hunt_from_ms: H0, hours_limit: 5 }, H0 + 4 * hr, H0 + 5 * hr],
      ['the yard, hour 12 (once its last)', G.TRAINING_GROUNDS.training_yard_melee, { hunt_from_ms: H0, hours_limit: 12 }, H0 + 11 * hr, H0 + 12 * hr],
      ['the yard, hour 30', G.TRAINING_GROUNDS.training_yard_ranged, { hunt_from_ms: H0, hours_limit: 30 }, H0 + 29 * hr, H0 + 30 * hr],
      ['a stop the window stands on', G.TRAINING_GROUNDS.training_yard_melee, { hunt_from_ms: H0, hours_limit: 1 }, H0 + hr, Infinity],
      ['the house', G.TRAINING_GROUNDS.training_house_melee, { hunt_from_ms: H0, hours_limit: null }, H0, Infinity],
      ['a hunting ground', G.HUNT_GROUNDS.mill_cellar, { hunt_from_ms: H0, hours_limit: 1 }, H0, Infinity],
    ];
    for (const [name, g, s, from, want] of cases) if (S(g, s, from) !== want) bad.push('CT-STOP ' + name + ': ' + S(g, s, from) + ', want ' + want);
  }

  /* CT-LEVEL: the target level ends the session at the boundary that reaches it, whatever the cut; the instant worked out here from the rate */
  {
    const swing = X.CB.COMBAT_BALANCE.tickMs;
    const seen = (r, role) => ({ ended: r.res.members[0].ended && { reason: r.res.members[0].ended.reason, at: Date.parse(r.res.members[0].ended.at) }, xp: (r.res.heroXp[X.play.memberKey(role, 0)] || {}) });
    for (const [name, skill, role, short, boost] of [['mid-window', 'melee', 'melee_dps', 1437, 0], ['on a window\'s edge', 'ranged', 'ranger', 1200, 0], ['Defense', 'defense', 'tank', 201, 0], ['an item\'s hours', 'melee', 'melee_dps', 1437, HOUR]]) {
      const perHour = T.trainingXpPerHour(boost > 0, skill), after = Math.ceil(short * HOUR / (perHour * swing)) * swing, pays = Math.floor(perHour * after / HOUR);
      const start = () => ({ skills: Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, X.XP.skillXpForLevel(k, k === skill ? 31 : 30) - (k === skill ? short : 0)])) });
      const run = (windowMs, stopLevel) => { let t0 = null; const r = yard(X, skill, role, { L: 30, spanMs: 6 * MINUTE, windowMs, start, session: { stopLevel, ...(boost ? { trainBoostMs: boost } : {}) }, onWindow: (w, mems) => { t0 = mems[0].huntSession.huntFromMs; } }); return { ...seen(r, role), t0 }; };
      for (const [cut, windowMs] of [['closed', 6 * MINUTE], ['the tick', MINUTE], ['viewed', 9000]]) {
        const got = run(windowMs, 31);
        if (!got.ended || got.ended.reason !== 'target_level' || got.ended.at - got.t0 !== after || got.xp[skill] !== pays || Object.keys(got.xp).some((k) => k !== skill && got.xp[k] > 0)) bad.push(`CT-LEVEL ${name}, ${cut}: ended ${JSON.stringify(got.ended && { reason: got.ended.reason, after: got.ended.at - got.t0 })} with ${JSON.stringify(got.xp)} (want target_level after ${after} ms with ${pays})`);
      }
      for (const [what, stopLevel] of [['no target', null], ['a session from before targets', undefined], ['a target far off', 60]]) {
        const got = run(MINUTE, stopLevel);
        if (got.ended) bad.push(`CT-LEVEL ${name}, ${what}: ended ${got.ended.reason}`);
      }
    }
    /* a hunt reads no target, whatever its row holds */
    const hunt = X.play.run('mill_cellar', 4, ['tank'], { spanMs: 2 * MINUTE, windowMs: MINUTE, session: { stopLevel: 1 } });
    if (hunt.members[0].ended) bad.push('CT-LEVEL a hunt ended ' + hunt.members[0].ended.reason);
  }

  /* CT-CUT: one long window and many short ones (the tick's and a viewer's) walk the same swings and pay the same, item time too */
  {
    const a = yard(X, 'melee', 'melee_dps', { spanMs: 6 * MINUTE, windowMs: 6 * MINUTE, session: { trainBoostMs: 150000 } });
    const b = yard(X, 'melee', 'melee_dps', { spanMs: 6 * MINUTE, windowMs: 10000, session: { trainBoostMs: 150000 } });
    const xa = a.res.heroXp[X.play.memberKey('melee_dps', 0)] || {}, xb = b.res.heroXp[X.play.memberKey('melee_dps', 0)] || {};
    const wa = X.HT.worldHash(a.windows[a.windows.length - 1].world), wb = X.HT.worldHash(b.windows[b.windows.length - 1].world);
    if (JSON.stringify(a.res.members) !== JSON.stringify(b.res.members) || wa !== wb || xa.melee !== xb.melee) bad.push('CT-CUT one window ' + JSON.stringify(xa) + ' ' + wa + ' vs many ' + JSON.stringify(xb) + ' ' + wb);
  }

  /* CT-PICK: a tier pick never spawns a second dummy */
  {
    const { windows } = yard(X, 'melee', 'melee_dps', { spanMs: 2 * MINUTE, density: 8 });
    const last = windows[windows.length - 1];
    const standing = last && last.world ? JSON.parse(last.world).u.filter((u) => u.includes(dId)).length : 0;
    if (standing !== 1) bad.push('CT-PICK a pick of 8 stood ' + standing + ' dummies');
  }
  return bad;
}

const MUTANTS = [
  { name: 'the engine has no door: a training swing pays like a hunt\'s', edits: [['src/core/hunt-rewards.js', '  if (ctx.train) return trainingSwing(members, events, unitOf);\n', '']], want: /CT-PAY/ },
  { name: 'the sim forgets to hand the rewards the ground', edits: [['src/core/combat-sim.js', '...(train ? { train } : {}), emit:', 'emit:']], want: /CT-PAY/ },
  { name: 'the time is never paid', edits: [['src/core/combat-sim.js', '      if (train) trainingTick(m, train, tick);\n', '']], want: /CT-PAY/ },
  /* at 36,000 an hour every slice is whole units and flooring loses nothing, so this one runs at a rate whose slices are not (CT-PAY reads the rate off the data) */
  { name: 'each interval floors its own slice', edits: [['src/data/training.js', '  xpPerHour: 36000,', '  xpPerHour: 35000,'], ['src/core/hunt/training.js', '  return (i) => K(i) - K(i - 1);', '  return () => Math.floor(num / den);']], want: /CT-PAY/ },
  { name: 'the rate moves', edits: [['src/data/training.js', '  xpPerHour: 36000,', '  xpPerHour: 37000,']], want: /CT-PAY|CT-ROW/ },
  { name: 'the item doubles again under words that say triple', edits: [['src/data/training.js', '  boostPermille: 3000,', '  boostPermille: 2000,']], want: /CT-WORDS/ },
  { name: 'the item pays the plain rate', edits: [['src/core/hunt/training.js', '    units += sliceOf(rate * (TRAINING_GEAR.boostPermille - 1000) / 1000, tickMs)(i);\n', '']], want: /CT-BOOST/ },
  /* the designer's 2026-12-10 Defense dial: the yard pays Defense the full rate again, or the engine forgets the skill's share */
  { name: 'Defense trains at the full rate', edits: [['src/data/training.js', 'defense: 150 });', 'defense: 1000 });']], want: /CT-WORTH|CT-ROW|CT-PAY/ },
  { name: 'the engine pays every skill the full rate', edits: [['src/core/hunt/training.js', '  const rate = trainingXpPerHour(false, train.skill);', '  const rate = TRAINING_RULES.xpPerHour;']], want: /CT-PAY|CT-BOOST/ },
  { name: 'the item time never runs out', edits: [['src/core/hunt/training.js', '    hs.trainBoostMs -= tickMs;\n', '']], want: /CT-BOOST/ },
  { name: 'the item time is never claimed', edits: [['src/core/hunt/training.js', '    hs.tally.boostMs = (Number(hs.tally.boostMs) || 0) + tickMs;\n', '']], want: /CT-BOOST|CT-TICK/ },
  { name: 'the yard\'s bar stays open', edits: [['src/core/combat-sim.js', 'slots: train ? TRAINING_SLOTS : m.hero.slots', 'slots: m.hero.slots']], want: /CT-FREE/ },
  { name: 'the yard\'s basic is the bar\'s: a bow waits for arrows and pays for a shot', edits: [['src/core/hunt/damage.js', '      if (yard) return yard;\n', '']], want: /CT-FREE|CT-NOBLOW/ },
  { name: 'a training session ends after ten quiet minutes', edits: [['src/core/hunt/training.js', '    m.hs.fightAtMs = null;\n', '']], want: /CT-NOBLOW/ },
  { name: 'the dummy falls', edits: [['src/core/hunt/damage.js', "  if (isMonster(target)) dummyStands(rowOf(inst, target.kind), target);\n", '']], want: /CT-DUMMY/ },
  { name: 'the dummy\'s blow has no floor', edits: [['src/core/hunt/damage.js', "dummyBlow(isMonster(source) ? rowOf(inst, source.kind) : null, target, Math.min(target.hp, n - absorbed))", 'Math.min(target.hp, n - absorbed)']], want: /CT-DUMMY/ },
  { name: 'a training session drains stamina', edits: [['src/core/combat-sim.js', '  if (train) for (const m of members) m.hs.staminaMs = null;\n', '']], want: /CT-STAMINA/ },
  { name: 'a pick fills the yard', edits: [['src/core/combat-sim.js', 'const pickOf = (ms) => (train || tw ? 0 : picker(ms));', 'const pickOf = (ms) => (tw ? 0 : picker(ms));']], want: /CT-PICK/ },
  { name: 'the dummy walks', edits: [['src/data/monsters.js', '  if (row && row.dummy === true) return 0;   // a training', '  // a training']], want: /CT-ROW/ },
  { name: 'the Bestiary counts the dummy', edits: [['src/data/bestiary.js', '    if (m.dummy === true) continue;\n', '']], want: /CT-ROW/ },
  { name: 'the yard stops at 12 hours again', edits: [['src/core/hunt/training.js', '(last !== null && hours >= last)', 'hours >= 12']], want: /CT-STOP/ },
  { name: 'the target level is never read', edits: [['src/core/combat-sim.js', '    if (train) trainingReads(members, train);\n', '']], want: /CT-LEVEL|CT-NOBLOW/ },
  { name: 'the target level is another skill\'s', edits: [['src/core/hunt/training.js', 'm.state.skills[train.skill]) || 0) >=', 'm.state.skills.magic) || 0) >=']], want: /CT-LEVEL/ },
  { name: 'the target level is passed before it stops', edits: [['src/core/hunt/training.js', '|| 0) >= skillXpForLevel(', '|| 0) > skillXpForLevel(']], want: /CT-LEVEL/ },
  { name: 'no target reads as Level 0', edits: [['src/core/hunt/training.js', 'Number.isInteger(m.hs.stopLevel) && ', '']], want: /CT-LEVEL|CT-PAY/ },
  { name: 'the end check forgets the target', edits: [['src/core/action-rules.js', 'target_level: (hs) => hs.levelMet === true', 'target_level: () => false']], want: /CT-LEVEL/ },
  { name: 'the yard never stops', edits: [['src/core/hunt/training.js', '  return stop > Math.floor(Number(fromMs)) ? stop : Infinity;', '  return Infinity;']], want: /CT-STOP/ },
  { name: 'coin planted on the dummy', edits: [['src/data/monsters.js', 'hp: 1000, atk: 2, aim: 22, evasion: 21, def: 0, xp: 0, gp: [0, 0], drops: [] },', 'hp: 1000, atk: 2, aim: 22, evasion: 21, def: 0, xp: 0, gp: [1, 5], drops: [] },']], want: /CT-ROW/ },
  { name: 'the fee table moves', edits: [['src/data/training.js', 'const FEE_HOURS_PM = Object.freeze({ base: 23, perLevel: 8 });', 'const FEE_HOURS_PM = Object.freeze({ base: 23, perLevel: 7 });']], want: /CT-ROW/ },
];

async function main() {
  if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) {
    if (process.env.HR_MUTANT_CONTROL) {
      const bad = await guard(await loadAll(REPO));
      console.log('combat-training --mutate: control ran the clean tree: ' + (bad.length ? bad.join('; ') : 'green'));
      process.exit(0);
    }
    let escaped = 0;
    for (const m of MUTANTS) {
      const { root, done } = plant(m.edits, PLAY_TREES);
      let got = [];
      try { got = await guard(await loadAll(root)); } catch (e) { got = ['THREW ' + String(e && e.message).slice(0, 160)]; }
      finally { done(); }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + String(got[0] || 'every check held').slice(0, 120));
    }
    console.log(escaped ? 'combat-training --mutate: ' + escaped + ' ESCAPED' : 'combat-training --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exit(escaped ? 1 : 0);
  }
  const bad = await guard(await loadAll(REPO));
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? 'combat-training: ' + bad.length + ' FAILED' : 'combat-training: green (the dummy, the eight grounds, the fixed rate, the item\'s hours, free swings, the floor, no stamina, the hour\'s edge, the target level, every cut)');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
