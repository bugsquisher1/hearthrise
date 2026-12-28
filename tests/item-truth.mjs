#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/item-truth.mjs — WHAT A CARD OR A PAGE SAYS IS WHAT A REAL HUNT DOES (systems audit 2026-12-22, main cause).
//
//   node tests/item-truth.mjs            the rules
//   node tests/item-truth.mjs --mutate   each planted defect must turn its rule red
//
// The open grounds moved to a new damage formula (src/core/hunt/amount.js) and the item cards, the monster pages and three paid upgrades
// stayed on the old one: a Dawnpoint arrow hit like a free one, a "+40%" bane weapon landed 7%, Krell's Hall ignored Traits and Temper, and
// the Rat King's page said 612 Health. Every test passed, since each read one side. These rules play the real settle (play-ground.mjs) with
// and without one thing and hold the hits that landed to the number the player is shown:
//   IT-1  ammo        an arrow and a whetstone add the steps their row says, the last about 7%, each better than the one before
//   IT-2  bane        a bane weapon lands its card's percent more on its kind than the plain weapon of its numbers
//   IT-3  weakness    the right weapon lands the monster page's percent more than the wrong one of the same item Level
//   IT-4  the Hall    in Krell's Hall a damage Trait and a Tempered weapon each raise the hits
//   IT-5  page        a monster page's Health, Level XP and Max Hit are the ones a hunt at that depth plays
//   IT-6  strength    Strength adds its worth to every hit under its own kind of weapon and nothing under another, and its row says Strength
//   IT-7  critical    the hits a hunt calls critical come at the hero's chance and land half again as hard, in a hunt, the Tower's rooms alike
// A basic attack's roll is ±20%, so a mean over a thousand hits is within about half a percent; each rule allows 1.5.
//
// mutant-anchors: src/core/hunt/amount.js src/core/member.js src/core/upgrade-pick.js src/shell/ground-fight.js src/shell/monster-facts.js
// ci-step: client-guards-5 | Item truth - cards and pages against played hunts
// ci-run: node tests/item-truth.mjs
// ci-run: node tools/mutant-gate.mjs node tests/item-truth.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plant, ROOT, makeReport } from './hunt-core/fixtures/h1.js';
import { caughtBy, missWhy } from './_mutant-verdict.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';

const V = sourceQuery(ROOT);
const TREES = ['supabase/functions/hr-accrue', 'src/shell', 'src/render', 'src/session', 'src/net', 'src/utils', 'src/world', 'src/social', 'src/hunt-view', 'src/app'];
const NEAR = 0.015;

async function load(root) {
  const M = await loadAll(root);
  Object.assign(M.ITEMS, CHARMS);
  return M;
}
async function loadAll(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  const { loadPlay } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
  return { P: await loadPlay(root), ...(await imp('src/data/items.js')), ...(await imp('src/data/amount.js')), ...(await imp('src/data/monsters.js')), ...(await imp('src/data/hunt-grounds.js')),
    AM: await imp('src/core/hunt/amount.js'), CB: (await imp('src/core/combat.js')).COMBAT_BALANCE, strength: await imp('src/core/strength-part.js'), DG: await imp('src/core/hunt/danger.js'), POWER: (await imp('src/data/danger.js')).POWER, GS: await imp('src/core/gear-stats.js'), MB: await imp('src/core/member.js'), WS: await imp('src/core/hunt/world-state.js'), BM: await imp('src/shell/bag-model.js'), XP: await imp('src/core/xp.js'), MF: await imp('src/shell/monster-facts.js') };
}

const FOUR = Object.freeze(['tank', 'melee_dps', 'ranger', 'healer']);
const COMMON = Object.freeze({ holdLevel: true, windowMs: 60000, options: () => ({ stance: 'balanced' }) });

/* The mean basic hit of the hero in seat `seat` on each monster kind, { kind: { n, mean } }, over one played hunt. A blow that fells its monster is cut to
   the Health it had left, so it says nothing of the hero's strength and is left out (it read 100 Strength a point too low, 2026-12-25). */
function hits(M, hunt, level, seat, o) {
  const sums = {}, on = {};
  M.P.run(hunt, level, FOUR, { ...COMMON, spanMs: 3600000, plan: { risk: 'steady', danger: o.danger || 0 }, ...o,
    onWindow: (out) => {
      const me = out.members[seat].hunt.unit_id;
      const fell = new Set(out.events.filter((e) => e.type === 'kill').map((e) => e.t + ' ' + e.atMs));
      for (const e of out.events) {
        /* (`apart`: a monster under Armor Break or Sickness is a kind of its own) */
        if (o.apart && e.type === 'status_on') (on[e.t] = on[e.t] || new Set()).add(e.status);
        else if (o.apart && e.type === 'status_off' && on[e.t]) on[e.t].delete(e.status);
        if (e.type !== 'dmg' || e.u !== me || e.ability !== 'basic' || fell.has(e.t + ' ' + e.atMs) || (o.only && !o.only(e)) || !(out.units[e.t] && M.MONSTERS[out.units[e.t][0]])) continue;
        const kind = [out.units[e.t][0]].concat([...(on[e.t] || [])].filter((x) => x === 'armor_break' || x === 'sickness').sort()).join(' ');
        const s = sums[kind] || (sums[kind] = { n: 0, sum: 0 });
        s.n += 1; s.sum += e.amount;
      }
    } });
  return Object.fromEntries(Object.entries(sums).map(([k, s]) => [k, { n: s.n, mean: s.sum / s.n }]));
}
/* How much more `b` lands than `a`, over the kinds both met often (each kind weighed by its hits), or null with too few */
function more(a, b, keep = () => true) {
  let w = 0, sum = 0;
  for (const k of Object.keys(a)) if (b[k] && keep(k)) { const n = Math.min(a[k].n, b[k].n); w += n; sum += n * (b[k].mean / a[k].mean); }
  return w >= 300 ? sum / w - 1 : null;
}
/* made-up pieces no formula sizes, in the catalogue before a ground's view of it is built */
const CHARMS = Object.freeze({ test_strB: { n: 'Test', slot: 'charm', strB: 100 }, test_magicStrB: { n: 'Test', slot: 'charm', magicStrB: 100 } });
const pct = (x) => (x === null ? 'too few hits' : (x * 100).toFixed(1) + '%');
/* the four's kit with `seat`'s pieces swapped, that hero's ammo loaded */
const kit = (M, seat, level, over) => ({
  equipment: (role, s, l) => ({ ...M.P.kitFor(l, role, true), ...(s === seat ? over : {}) }),
  bag: (role, s) => (s === seat && over.ammo ? { [over.ammo]: { loaded: 500000 } } : role === 'ranger' ? { bronze_arrows: { loaded: 1 } } : {}),
});

/* A HERO THAT CASTS NOTHING (2026-12-23: each weapon type has its own abilities, and the sword's Lunge and the hammer's Sunder Armor raise its
   plain blows too). A bar with no ability plays the weapon's own, so seat 1 holds `own`, waiting for 1% health */
const plainBar = (M, hunt, own) => (role, s) => M.P.refBar(hunt).concat(s === 1 ? [{ id: 't_never', action: { type: 'ability', id: own }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 1 }], join: 'and' }] : []);

const RULES = {
  /* (four hours: one read 17.7%, two 18.2% and four 19.1% of a worth of 19.5%, the dice of a few hundred hits)
     STRENGTH (Tyler 2026-12-25; it moved no blow on an open ground, tests of 2026-12-22 to 24): a bare 100 on a made-up piece no formula sizes */
  'IT-6': (M) => {
    const bad = [], rows = Object.keys(M.ITEMS).filter((id) => M.ITEMS[id].slot === 'weapon').flatMap((id) => M.BM.statLines(id).filter((s) => ['strB', 'rangeStrB', 'magicStrB'].includes(s.key)).map((s) => [id, s.label]));
    for (const [id, label] of rows) if (!/Strength$/.test(label)) bad.push(id + ' says "' + label + '"');
    if (rows.length < 20) bad.push('CONTROL: only ' + rows.length + ' damage rows');
    const L = 100, S = M.strength, at = (key) => hits(M, 'muster_barrows', L, 1, { ...kit(M, 1, L, key ? { charm: 'test_' + key } : {}), spanMs: 4 * 3600000 });
    /* (the hero's own Level counts gear under it for POWER.weightGearBelowPm; the ground counts all of it once more, groundGearPm) */
    const add = 100 * S.strengthPointPm(L), short = Math.max(0, 1000 * L - M.DG.gearPartPm(M.P.kitFor(L, 'melee_dps', true), M.ITEMS)), under = Math.min(add, short);
    const steps = (under * M.POWER.weightGearBelowPm + (add - under) * M.POWER.weightGearPm + add * (M.POWER.groundGearPm - 1000)) / 1e6;
    const bare = at(null), want = M.AM.ratioOf(steps) - 1, got = more(bare, at('strB')), other = more(bare, at('magicStrB'));
    if (!(want > 0.04)) bad.push('CONTROL: 100 Strength is worth ' + pct(want));
    if (got === null || Math.abs(got - want) > NEAR) bad.push('100 Strength adds ' + pct(got) + ' a hit, its worth is ' + pct(want));
    if (other === null || Math.abs(other) > NEAR) bad.push('100 Magic Strength moves a sword by ' + pct(other));
    return bad.slice(0, 3).join('; ') || null;
  },
  /* A CRITICAL HIT (Tyler 2026-12-25): the hits a hunt marks critical come as often as its hero's chance says and land the game's own multiple */
  'IT-7': (M) => {
    const L = 100, G = 'muster_barrows', worn = M.P.kitFor(L, 'ranger', true), view = M.GS.scaleItems(M.ITEMS, { id: G }), lo = M.MB.loadoutOf(worn, view);
    const chance = M.MB.heroSnapshot({ skills: {}, levelXp: 0 }, { eq: lo.eq, equipment: worn, items: view, bonus: () => 0, setBonus: lo.setBonus, profile: lo.profile }).critPm / 1000;
    const read = (crit) => hits(M, G, L, 2, { ...kit(M, 2, L, {}), only: (e) => crit === undefined || (e.crit === true) === crit });
    const all = read(), yes = read(true), no = read(false), n = (o) => Object.values(o).reduce((a, x) => a + x.n, 0);
    const rate = n(yes) / n(all), kinds = Object.keys(yes).filter((k) => no[k]), mean = kinds.reduce((a, k) => a + (yes[k].n * yes[k].mean) / no[k].mean, 0) / kinds.reduce((a, k) => a + yes[k].n, 0);
    if (!(chance > 0.05) || n(all) < 1000 || n(yes) < 40) return 'CONTROL: a chance of ' + chance + ' over ' + n(all) + ' hits';
    if (Math.abs(rate - chance) > 0.02) return pct(rate) + ' of the hits are critical, the hero\'s chance is ' + pct(chance);
    /* (a killing blow counts the Health that was left, so the mean stands a little under the full multiple) */
    return mean > M.CB.critMult - 0.15 && mean < M.CB.critMult + 0.05 ? null : 'a critical hit lands x' + mean.toFixed(2) + ', not x' + M.CB.critMult;
  },
  'IT-1': (M) => {
    /* (hits are compared on monsters in the same state: Mithril Arrows shoot faster, so more shots land inside an Armor Break; each one is as big as the
       card says, 11.37 against 11.30 without the speed. 2026-12-27) */
    const S = M.AMOUNT.ammoSteps, bad = [];
    for (const [seat, free, list] of [[2, 'bronze_arrows', ['iron_arrows', 'mithril_arrows', 'dawnpoint_arrows']], [1, undefined, ['iron_whetstone', 'dawn_whetstone']]]) {
      const base = hits(M, 'muster_barrows', 130, seat, { ...kit(M, seat, 130, { ammo: free }), danger: 200, apart: true });
      let last = 0;
      for (const id of list) {
        const got = more(base, hits(M, 'muster_barrows', 130, seat, { ...kit(M, seat, 130, { ammo: id }), danger: 200, apart: true })), want = M.AM.ratioOf(S[id]) - 1;
        /* the card's Critical Chance row is worth its share too: a Dawnpoint Arrow's 3% makes its 7.2% an 8.8% a hit (8 played hours: 8.8%) */
        const whole = (1 + want) * (1 + (M.ITEMS[id].critB || 0) * (M.CB.critMult - 1)) - 1;
        if (!(S[id] > 0) || got === null || Math.abs(got - whole) > NEAR || !(want > last)) bad.push(id + ' adds ' + pct(got) + ' a hit, its rows say ' + pct(whole));
        last = want;
      }
      if (Math.abs(last - 0.072) > 0.002) bad.push('the best ammo is worth ' + pct(last) + ', not one gear tier');
    }
    return bad.join('; ') || null;
  },
  'IT-2': (M) => {
    const line = M.BM.statLines('bramble_blade').find((s) => s.key === 'bane.plant');
    const at = (weapon) => hits(M, 'mosslight_glade', 25, 1, { ...kit(M, 1, 25, { weapon }), bar: plainBar(M, 'mosslight_glade', 'reprisal'), spanMs: 10800000 });
    const plain = at('iron_sword'), bane = at('bramble_blade'), plant = (k) => M.MONSTERS[k].class === 'plant' || M.MONSTERS[k].family === 'plant' || /vine/.test(k);
    const on = more(plain, bane, plant), off = more(plain, bane, (k) => !plant(k));
    if (!line || on === null || off === null) return 'CONTROL: no bane line, or too few hits on plants (' + pct(on) + ') and on others (' + pct(off) + ')';
    if (Math.abs(off) > NEAR) return 'the Bramble Blade lands ' + pct(off) + ' more than the Iron Sword on a monster that is no plant';
    return Math.abs(on - off - line.value) > NEAR ? 'the Bramble Blade\'s card says ' + line.text + ' and it lands ' + pct(on - off) + ' more on a plant' : null;
  },
  'IT-3': (M) => {
    const hunt = 'mosslight_glade';
    const at = (weapon, own) => hits(M, hunt, 25, 1, { ...kit(M, 1, 25, { weapon }), bar: plainBar(M, hunt, own), spanMs: 10800000 });
    const sword = at('iron_sword', 'reprisal'), hammer = at('iron_warhammer', 'dig_in'), axe = at('iron_hatchets', 'red_harvest'), said = (k) => M.MF.monsterFactsOf(k, hunt).weak;
    const bad = [];
    let read = 0;
    for (const [weapon, lo, hi] of [['hammer', sword, hammer], ['sword', hammer, sword], ['axe', sword, axe]]) {
      const same = more(lo, hi, (k) => { const w = said(k); return !w || (w.weapon !== 'sword' && w.weapon !== 'hammer' && w.weapon !== 'axe'); });
      const kinds = Object.keys(lo).filter((k) => said(k) && said(k).weapon === weapon);
      const lands = more(lo, hi, (k) => kinds.includes(k));
      if (lands === null || same === null) continue;
      read += 1;
      /* against what the same two weapons do to a monster weak to neither (the two weapon types' plain blows are not the same size), over three
         hours: a hit rolls from 1 to its top, so 7% needs the count, and 5% is what is left of the dice */
      const got = (1 + lands) / (1 + same) - 1, want = said(kinds[0]).damagePct / 100;
      if (Math.abs(got - want) > NEAR + 0.05) bad.push('the page says ' + weapon + 's land ' + pct(want) + ' more, they land ' + pct(got));
    }
    return bad.join('; ') || (read ? null : 'CONTROL: no monster here is weak to a sword, a hammer or an axe');
  },
  'IT-4': (M) => {
    /* a basic hit there rolls 1 to its top, so a mean needs too many: the same 700 fights with and without the thing, every hero wearing it, and
       only a fight whose first landed blow is a hero's (the same draws until then, so a worn thing can only raise that hit) */
    const firsts = (o) => {
      const at = {};
      for (let k = 0; k < 700; k++) M.P.run('krells_hold_hall', 97, FOUR, { ...COMMON, spanMs: 10000, windowMs: 10000, secret: String(-4611686018427387904n + BigInt(k) * 7919n), ground: M.HALL_GROUNDS.krells_hold_hall, plan: { risk: 'steady', danger: 0 }, ...o,
        onWindow: (out) => { for (const e of out.events) if (e.type === 'dmg' && !(k in at)) at[k] = out.units[e.t] && M.MONSTERS[out.units[e.t][0]] ? e.amount : 0; } });
      return at;
    };
    const bare = firsts({}), bad = [];
    for (const [name, o, want] of [['a rank 3 Trait', { traits: () => [{ id: 'clear_head', rank: 3 }] }, 0.015], ['a weapon at Temper 5', { temperSteps: { weapon: 5 } }, 0.001]]) {
      const worn = firsts(o), both = Object.keys(bare).filter((k) => bare[k] && worn[k]), sum = (x) => both.reduce((n, k) => n + x[k], 0);
      if (both.length < 80) return 'CONTROL: only ' + both.length + ' first hits';
      const got = sum(worn) / sum(bare) - 1;
      if (process.env.HR_SHOW) console.log(name, pct(got), both.length, both.filter((k) => worn[k] < bare[k]).length);
      const less = both.filter((k) => worn[k] < bare[k]).length;
      if (less) return 'CONTROL: ' + less + ' first hits fell, so the two fights drew apart before them';
      if (!(got > want)) bad.push(name + ' adds ' + pct(got) + ' a hit in Krell\'s Hall');
    }
    return bad.join('; ') || null;
  },
  'IT-5': (M) => {
    const bad = [];
    /* `lag`: how far under its Level the four's Defense skill stands (the last hunt: 40, so a page that forgets the skill says too little) */
    for (const [hunt, level, danger, lag = 0] of [['meadowbrook_thicket', 10, 0], ['muster_barrows', 90, 200], ['muster_barrows', 90, 200, 40]]) {
      const seen = { hp: 0, xp: 0 }, top = {}, kinds = new Set();
      let low = danger, high = danger;
      const kitOf = (role) => M.P.kitFor(level, role, true);
      const pages = {};
      const page = (k, step, role = 'melee_dps') => pages[k + step + role] || (pages[k + step + role] = M.MF.monsterFactsOf(k, hunt, kitOf(role), () => ({ step, level, size: 4, defense: level - lag })));   // (the played heroes carry every other combat skill at their Level)
      const steps = () => { const out = []; for (let s = low; s <= high; s++) out.push(s); return out; };
      const start = (role, seat, L) => ({ skills: Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, M.XP.skillXpForLevel(k, k === 'defense' ? L - lag : L)])) });
      M.P.run(hunt, level, FOUR, { ...COMMON, spanMs: 1200000, plan: { risk: 'steady', danger }, equipment: kitOf, start,
        onWindow: (out) => {
          const w = M.WS.decodeStored(typeof out.world === 'string' ? JSON.parse(out.world) : out.world);
          low = Math.min(low, w.danger); high = Math.max(high, w.danger);
          for (const u of w.units) if (u.kind && M.MONSTERS[u.kind]) { kinds.add(u.kind); seen.hp += 1; if (!steps().some((s) => page(u.kind, s).hp === u.maxHp)) bad.push(hunt + ' ' + u.kind + ' has ' + u.maxHp + ' Health, its page says ' + page(u.kind, high).hp); }
          /* (a walking boss pays by its Health, so a kill's XP is held to the pages of the kinds this hunt has met, not to one page for them all) */
          for (const e of out.events) {
            if (e.type === 'xp' && kinds.size) { seen.xp += 1; if (![...kinds].some((k) => steps().some((s) => page(k, s).xp === e.amount))) bad.push(hunt + ' a kill pays ' + e.amount + ' Level XP, no page of ' + [...kinds].join(', ') + ' says so'); }
            const seat = e.type === 'dmg' && e.ability === 'basic' && out.units[e.u] ? out.members.findIndex((m) => m.hunt.unit_id === e.t) : -1;
            if (seat >= 0) { const k = out.units[e.u][0], x = top[k] || (top[k] = { n: 0, over: null, part: 0 });
              /* (the hunt climbs as it plays: each hit is held to the page at its own window's depth, in the gear of the hero it struck; a Brute's
                 splash is a part of the blow, so a kind's hardest hit is read over the whole party; a boss under his rage line hits over his page by his own Rage row) */
              const say = page(k, w.danger, FOUR[seat]).maxHit;
              x.n += 1; x.part = Math.max(x.part, e.amount / say);
              const most = Math.max(...steps().map((st) => page(k, st, FOUR[seat]).maxHit));
              if (e.amount > most + 1 && !M.MONSTERS[k].phases) x.over = [e.amount, most];
            }
          }
        } });
      let judged = 0;
      for (const [k, x] of Object.entries(top)) {
        if (x.over) bad.push(hunt + ' ' + k + ' hit for ' + x.over[0] + ', its page says ' + x.over[1] + ' at most');
        if (x.n >= 40) { judged += 1; if (x.part < 0.88) bad.push(hunt + ' ' + k + ' never hit for more than ' + Math.round(x.part * 100) + '% of its page\'s Max Hit'); }
      }
      if (!seen.hp || !seen.xp || !judged) bad.push('CONTROL: ' + hunt + ' read ' + JSON.stringify({ ...seen, judged }));
    }
    return [...new Set(bad)].slice(0, 4).join('; ') || null;
  },
};

const A = 'src/core/hunt/amount.js';
const MUTANTS = [
  { name: 'the damage row names no place', rule: 'IT-6', edits: [['src/data/text/bag.js', "iv_strength: 'Strength'", "iv_strength: 'Melee Damage'"]] },
  { name: 'no hit is critical', rule: 'IT-7', edits: [[A, '  c.crit = (chance > 0 && c.rng.chance(chance / 1000)) || (isFoe(target) && isHero(source) && sureCrit(source, target, c.tag));', '  c.crit = false;']] },
  { name: 'Strength moves nothing again', rule: 'IT-6', edits: [['src/core/member.js', 'const gearPm = itemsPm + strengthPartPm(c.equipment, c.items, level);', 'const gearPm = itemsPm;']] },
  { name: 'the scale reads no ammo again', rule: 'IT-1', edits: [[A, '+ (Number.isFinite(c.ammoSt) ? c.ammoSt : source.ammoSt || 0) + mightSteps(source);', '+ mightSteps(source);']] },
  { name: 'the card says the old bane', rule: 'IT-2', edits: [['src/core/upgrade-pick.js', 'export const banePctOf = (mult) => heldMorePct(Math.round((mult - 1) * 1000));', 'export const banePctOf = (mult) => Math.round((mult - 1) * 100);']] },
  { name: 'bane adds nothing', rule: 'IT-2', edits: [[A, 'held(stepsOf(int(c.banePm || 1000) / 1000))', '0']] },
  { name: 'the page says three times the weakness', rule: 'IT-3', edits: [['src/shell/monster-facts.js', 'damagePct: pctOf(WEAKNESS_BONUS.damage)', 'damagePct: 3 * pctOf(WEAKNESS_BONUS.damage)']] },
  /* (the Hall's hits are on the grounds' scale since v0.3.49: blowAmount reads a Trait, and the gear part a Temper) */
  { name: 'the Hall reads no Trait', rule: 'IT-4', edits: [[A, "withTraits(heroRows(source, 'offense', c, inst, target).concat(auraRowsOn(inst, source)), inst, source, 'offense', c)", "heroRows(source, 'offense', c, inst, target).concat(auraRowsOn(inst, source))"]] },
  { name: 'the Hall reads no Temper', rule: 'IT-4', edits: [['src/core/member.js', 'const itemsPm = gearPartPm(c.equipment, c.items, c.temperSteps, c.wornRarity);', 'const itemsPm = gearPartPm(c.equipment, c.items, null, c.wornRarity);']] },
  { name: 'the page reads the catalogue\'s Health', rule: 'IT-5', edits: [['src/shell/ground-fight.js', 'return { hp: Math.max(1, fights.hp || 1), maxHit: topHit(g, fights, a),', 'return { hp: MONSTERS[id].hp, maxHit: topHit(g, fights, a),']] },
  { name: 'Max Hit forgets the hero\'s Level', rule: 'IT-5', edits: [['src/shell/ground-fight.js', '(refHealth(level) / refHealth(scaleRow(g).refLevel))', '1']] },
  { name: 'Max Hit forgets the hero\'s Defense skill', rule: 'IT-5', edits: [['src/shell/ground-fight.js', 'const defensePart = (a) => (a.defense === null', 'const defensePart = (a) => (true']] },
];

const R = makeReport('item-truth');
const only = process.argv.indexOf('--rule') > 0 ? process.argv[process.argv.indexOf('--rule') + 1] : null;
const mutate = process.argv.includes('--mutate');
const some = MUTANTS.filter((m) => !only || m.rule === only);
if (!mutate) {
  const M = await load(ROOT);
  for (const [id, fn] of Object.entries(RULES)) {
    if (only && only !== id) continue;
    const why = fn(M);
    R.ok(!why, id + ' ' + why);
  }
} else {
  for (const m of some) {
    const p = plant(m.edits, TREES);
    let why = null;
    try { why = RULES[m.rule](await load(p.root)); } catch (e) { why = 'threw ' + (e && e.stack || e); } finally { p.done(); }
    R.ok(caughtBy(why), 'mutant "' + m.name + '" was NOT caught by ' + m.rule + missWhy(why));
    if (caughtBy(why)) console.log('  ✓ ' + m.name + ': ' + why.slice(0, 160));
  }
}
R.finish();
