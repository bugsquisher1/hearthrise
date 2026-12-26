// tests/hunt-core/trait-acts.mjs — THE TRAITS THAT DO SOMETHING (systems, feat/traits-eight, 2026-12-24; src/core/hunt/trait-acts.js), and the
// two whose condition is a pair of heroes or a hauled monster (trait-rules.js front_pair, hauled). Run by run-all.mjs.
//
//   rows         every `does` row names an act this file plays, carries three rising amounts (a count falls), and moves no blow's steps
//   wide         an area's outer ring takes the share of the hit, one tile and no more; no status, no leech, no crust from it... but the
//                move's own shape is untouched
//   wide-hush    a shape that lands only its status (Hush) has no hit to share: the outer ring is left alone and every health stays a number
//   linger       a wearer's bleed runs 15/20/25% longer and its cut-short tick lands its share; a plain hero's refresh never shortens it
//   give-back    a landed heal on another hero heals the caster for its share; a heal on oneself, and one that landed nothing, do not
//   brim         what a heal has past full health becomes a shield, never past the cap and never over a cast shield
//   crust        a share of a blow's damage, its thousandths kept, held to 5% of max health; a status tick and a fired shot build none
//   ward-lands   a Trait's shield never stops a healer's shield from landing on that hero (abilities.js castShield)
//   repeat       the 7th landed basic shot looses one more, on ammo of its own, and that one counts toward nothing
//   pair-haul    Shoulder to Shoulder needs a second living hero in the front row; Haul In pays on the wearer's own haul, not beside a mark
//   pull-hauls   the Chain Scythe's pull hauls what it brings in, only for a hero who wears Haul In
//   hold-hauls   a Challenge that only holds its shooter a while longer (targeting.js renewable) marks it as one that took it does
//   real-settle  BOTH PATHS (CLAUDE.md section 4): a four wearing them on the real settle: each names itself, 10-minute windows (a closed
//                hunt) and 100-second ones (a viewed one) play the same hunt, and it is not the hunt of the same four without
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { suiteH4, oneHero, supplySession, rngOf } from './fixtures/h4.js';
import { hero, mon, ROOT } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const V = sourceQuery(ROOT);
const cache = new Map();
/* the modules under test, from the tree the case was handed */
async function of(M) {
  if (!cache.has(M.root)) {
    const imp = (p) => import(pathToFileURL(join(M.root, p)).href + V);
    cache.set(M.root, { TRR: await imp('src/core/hunt/trait-rules.js'), ACT: await imp('src/core/hunt/trait-acts.js'), GS: await imp('src/data/gear-steps.js'),
      SH: await imp('src/core/hunt/shields.js'), HE: await imp('src/core/hunt/heal-rules.js') });
  }
  return cache.get(M.root);
}
const wear = (X, u, ...list) => X.TRR.syncTraits(u, { wornTraits: list.map(([id, rank]) => ({ id, rank })) });
const at = (M, over, mons) => { const x = oneHero(M, { hp: 1000, maxHp: 1000, ...over }, {}, mons || [{ x: 13, y: 3, hp: 100000, maxHp: 100000 }]); x.sc.rng = rngOf(M, 1); return x; };
const exact = (M, x, t, n, tag) => M.damage.landHit(x.inst, x.sc, x.h, t, n, null, { id: 'basic', exact: true, ...(tag || {}) }, false);
/* a caster with one spell on its bar, on the store's rune */
const caster = (M, role, id, store, mons) => {
  const x = oneHero(M, { hp: 1000, maxHp: 1000, mana: 500, maxMana: 500, role, maxHit: 100 }, { hs: supplySession(M, { purse: 100000, runes: true }), range: 7,
    bar: [{ action: { type: 'ability', id, store }, conditions: [], join: 'and' }], skills: { magic: M.XP.skillXpForLevel('magic', 20) } }, mons);
  x.sc.rng = rngOf(M, 4);
  return x;
};
const PLAYED = ['wide', 'linger', 'give_back', 'overheal', 'crust', 'repeat'];

const cases = {
  rows: async (M) => {
    const X = await of(M), rows = Object.entries(X.GS.TRAITS).filter(([, t]) => t.does);
    if (rows.length !== PLAYED.length || rows.some(([, t]) => !PLAYED.includes(t.does))) return 'the acts are ' + rows.map(([, t]) => t.does);
    for (const [id, t] of rows) {
      const a = t.amounts, d = t.does === 'repeat' ? -1 : 1;
      if (!(a.length === 3 && (a[1] - a[0]) * d > 0 && (a[2] - a[1]) * d > 0)) return id + ' amounts do not rise by rank: ' + a;
      const u = {};
      for (const rank of [1, 2, 3]) {
        wear(X, u, [id, rank]);
        if (X.ACT.actOf(u, t.does).n !== a[rank - 1] || X.ACT.actOf(u, t.does).id !== id) return id + ' at rank ' + rank + ' acts as ' + JSON.stringify(X.ACT.actOf(u, t.does));
        if (u.traitRules.offense.length + u.traitRules.defense.length + u.traitRules.heal.length + u.traitRules.party.length) return id + ' moves a blow as well';
      }
    }
    return X.ACT.actOf({}, 'wide').n === 0 && X.ACT.actOf(null, 'wide').n === 0 ? null : 'a hero with none acts';
  },
  wide: async (M) => {
    const X = await of(M);
    const go = (worn) => {
      /* the shape's own monster, one just outside it, one two tiles out */
      const x = caster(M, 'mage', 'fireball', 'plain_fire_rune', [13, 14, 15, 16, 17].map((px) => ({ x: px, y: 3, hp: 100000, maxHp: 100000 })));
      x.h.target = 10;
      if (worn) wear(X, x.h, ['wide_embers', 3]);
      M.abilities.castAbilities(x.inst, x.sc);
      return x.sc.events.filter((e) => e.type === 'dmg').map((e) => [e.t, e.amount, e.tr || '']);
    };
    const plain = go(false), worn = go(true);
    if (!plain.length) return 'CONTROL: the area cast hit nothing';
    const out = worn.filter((e) => e[2] === 'wide_embers'), own = worn.filter((e) => e[2] !== 'wide_embers');
    if (JSON.stringify(own) !== JSON.stringify(plain)) return 'the shape itself hit ' + JSON.stringify(own) + ', want ' + JSON.stringify(plain);
    const last = Math.max(...plain.map((e) => e[0]));
    if (out.length !== 1 || out[0][0] !== last + 1) return 'the outer ring took ' + JSON.stringify(out) + ', want one hit on ' + (last + 1);
    const top = Math.max(...plain.map((e) => e[1]));
    return out[0][1] >= 1 && out[0][1] <= Math.ceil(top * 0.35) ? null : 'the outer tile took ' + out[0][1] + ' beside hits of ' + top;
  },
  'wide-hush': async (M) => {
    const X = await of(M);
    const x = caster(M, 'mage', 'hush', null, [13, 14, 15, 16, 17].map((px) => ({ x: px, y: 3, hp: 100000, maxHp: 100000 })));
    wear(X, x.h, ['wide_embers', 3]);
    const mons = x.w.units.filter((u) => u.side === 'mon');
    M.abilities.fire(x.inst, x.h, { row: M.AD.ABILITIES.hush, target: mons[0], lines: [] }, x.sc);
    if (!mons.some((m) => (m.statuses || []).some((st) => st.s === 'hushed'))) return 'CONTROL: Hush landed on nothing';
    const hurt = mons.filter((m) => m.hp !== 100000);
    if (hurt.length) return 'Hush moved the health of ' + JSON.stringify(hurt.map((m) => [m.id, String(m.hp)]));
    return x.sc.events.some((e) => e.type === 'dmg') ? 'Hush logged a hit' : null;
  },
  linger: async (M) => {
    const X = await of(M), bleed = M.status.statusRow('bleed');
    const go = (rank, again) => {
      const x = at(M, { maxHit: 100 }), m = x.w.units.find((u) => u.id === 10);
      const h2 = hero(M, 2, 12, 4, { hp: 1000, maxHp: 1000, maxHit: 100 }); x.w.units.push(h2);
      if (rank) wear(X, x.h, ['lingering_wounds', rank]);
      M.status.applyStatus(x.inst, m, bleed, { u: 1, maxHit: 1000, runeTier: 1 }, x.sc);
      const left = m.statuses[0].left;
      /* a plain hero lands its own a moment later: a longer stack keeps its time */
      if (again) { M.status.applyStatus(x.inst, m, bleed, { u: 2, maxHit: 1000, runeTier: 1 }, x.sc); return m.statuses[0].left; }
      let n = 0; const amounts = [];
      while (m.statuses.length && n++ < 200) { x.sc.atMs += 100; const e0 = x.sc.events.length; M.status.tickStatuses(x.inst, x.sc); for (const e of x.sc.events.slice(e0)) if (e.type === 'dmg') amounts.push(e.amount); }
      return { left, ms: n * 100, ticks: amounts.length, last: amounts[amounts.length - 1], first: amounts[0] };
    };
    const p = go(0), r = [1, 2, 3].map((k) => go(k));
    if (p.left !== 6000 || p.ms !== 6000 || p.ticks !== 6) return 'CONTROL: a plain bleed ran ' + JSON.stringify(p);
    if (r.map((x) => x.left).join() !== '6900,7200,7500' || r.map((x) => x.ms).join() !== '6900,7200,7500') return 'ranks run ' + JSON.stringify(r);
    /* 6 ticks and 0.9 of one; 7 and 0.2; 7 and 0.5 */
    if (r.map((x) => x.ticks).join() !== '7,8,8') return 'ranks tick ' + r.map((x) => x.ticks);
    if (!(r[1].last < r[0].last && r[2].last < r[0].last && r[1].last < p.first / 2)) return 'the cut-short ticks landed ' + r.map((x) => x.last) + ' beside whole ones of ' + p.first;
    if (go(3, true) !== 7500) return 'a plain hero\'s bleed cut the wearer\'s to ' + go(3, true);
    return go(0, true) === 6000 ? null : 'CONTROL: a plain refresh left ' + go(0, true);
  },
  'give-back': async (M) => {
    const X = await of(M);
    const go = (worn, target, hurtBy) => {
      const x = at(M, { hp: 500 }), a = hero(M, 2, 12, 4, { hp: 1000 - hurtBy, maxHp: 1000 }); x.w.units.push(a);
      if (worn) wear(X, x.h, ['reciprocity', 3]);
      X.HE.giveBack(x.inst, x.sc, x.h, target === 'self' ? x.h : a, hurtBy);
      return x.h.hp - 500;
    };
    if (go(false, 'ally', 400) !== 0) return 'CONTROL: an unworn give-back healed';
    if (go(true, 'ally', 400) !== 24) return 'a 400 heal gave back ' + go(true, 'ally', 400) + ', want 6% (24)';
    if (go(true, 'self', 400) !== 0) return 'a heal on oneself gave back';
    if (go(true, 'ally', 0) !== 0) return 'a heal that landed nothing gave back';
    /* through the heal door itself */
    const x = at(M, { hp: 500 }), a = hero(M, 2, 12, 4, { hp: 500, maxHp: 1000 }); x.w.units.push(a);
    wear(X, x.h, ['reciprocity', 3]);
    X.HE.landHeal(x.h, a, 300, x.sc, 0, M.AD.ABILITIES.greater_mend, false, { inst: x.inst, healed: 0 });
    const back = x.sc.events.find((e) => e.type === 'heal' && e.ability === 'reciprocity');
    return a.hp > 500 && back && back.t === 1 && back.amount === Math.floor(((a.hp - 500) * 6) / 100) ? null : 'the cast heal landed ' + (a.hp - 500) + ' and gave back ' + JSON.stringify(back);
  },
  brim: async (M) => {
    const X = await of(M), x = at(M, { hp: 1000 });
    X.SH.brim(x.sc, x.h, 30);
    if (x.h.shield) return 'CONTROL: an unworn overheal shielded ' + x.h.shield;
    wear(X, x.h, ['brimful', 3]);
    X.SH.brim(x.sc, x.h, 30);
    if (x.h.shield !== 30) return 'a 30 overheal made a shield of ' + x.h.shield;
    X.SH.brim(x.sc, x.h, 200);
    if (x.h.shield !== 160 || x.h.shieldBy !== null) return 'the cap of 16% of 1,000 held ' + x.h.shield + ' by ' + x.h.shieldBy;
    X.SH.brim(x.sc, x.h, -5);
    const evs = x.sc.events.filter((e) => e.type === 'shield');
    if (evs.length !== 1 || evs[0].tr !== 'brimful') return 'it said ' + JSON.stringify(evs);
    x.h.shield = 10; x.h.shieldBy = 2;
    X.SH.brim(x.sc, x.h, 30);
    return x.h.shield === 10 && x.h.shieldBy === 2 ? null : 'an overheal wrote over a cast shield: ' + x.h.shield;
  },
  crust: async (M) => {
    const X = await of(M), x = at(M), m = x.w.units.find((u) => u.id === 10);
    exact(M, x, m, 1000);
    if (x.h.shield) return 'CONTROL: an unworn blow shielded';
    wear(X, x.h, ['crust_of_ice', 2]);
    exact(M, x, m, 1000, { id: 'bleed', dot: true });
    exact(M, x, m, 1000, { act: 'spare_bolt', extra: true });
    if (x.h.shield) return 'a status tick or a fired shot built ' + x.h.shield;
    /* 7.5% of 100: 7, then 8 with the half kept, then 7 */
    const got = [100, 100, 100].map((n) => { const was = x.h.shield || 0; exact(M, x, m, n); return x.h.shield - was; });
    if (got.join() !== '7,8,7') return 'three blows of 100 built ' + got + ', want 7,8,7';
    exact(M, x, m, 50000);
    return x.h.shield === 50 && x.h.shieldBy === null ? null : 'the cap of 5% of 1,000 held ' + x.h.shield;
  },
  'ward-lands': async (M) => {
    const X = await of(M), ward = M.AD.ABILITIES[Object.keys(M.AD.ABILITIES).find((k) => M.AD.ABILITIES[k].target === 'ally' && M.AD.ABILITIES[k].shieldPm)];
    const go = (by) => {
      const x = caster(M, 'healer', ward.id, 'plain_earth_rune', [{ x: 13, y: 3, hp: 100000, maxHp: 100000 }]);
      x.h.hp = 500; x.h.shield = 5; x.h.shieldBy = by;
      M.abilities.castAbilities(x.inst, x.sc);
      return x.sc.events.some((e) => e.type === 'cast' && e.ability === ward.id) && x.h.shield > 5;
    };
    if (go(1)) return 'CONTROL: ' + ward.id + ' was cast over a cast shield';
    return go(null) && X.SH.castShield({ shield: 5, shieldBy: null }) === false ? null : ward.id + ' waited on a Trait\'s shield of 5';
  },
  repeat: async (M) => {
    const X = await of(M);
    const x = at(M, { role: 'ranger', acc: 1000, maxHit: 50, range: 5 }), u = x.h;
    x.inst.heroes[1] = { ...x.inst.heroes[1], range: 5, ammo: 'iron_arrows' };
    const hs = x.inst.heroes[1].hs; hs.bag.iron_arrows = { loaded: 500, left: 500 };
    u.target = 10;
    wear(X, u, ['spare_bolt', 3]);
    let shots = 0, extra = 0; const gaps = [];
    for (let i = 0; i < 400 && extra < 3; i++) {
      x.sc.atMs = i * 100; const e0 = x.sc.events.length;
      u.swingLeftMs = 0;
      M.damage.resolveAttacks(x.inst, x.sc);
      const d = x.sc.events.slice(e0).filter((e) => e.type === 'dmg');
      if (d.some((e) => !e.tr)) shots++;
      if (d.some((e) => e.tr === 'spare_bolt')) { extra++; gaps.push(shots); shots = 0; }
    }
    if (!gaps.length) return 'no shot was fired again: ' + JSON.stringify(x.sc.events.slice(0, 3));
    /* (a fired shot that misses still spends the count: a gap may then be a whole count longer) */
    if (gaps.some((g) => g % 7 !== 0)) return 'it fired after ' + gaps + ' landed shots, want every 7th';
    const spent = 500 - (hs.bag.iron_arrows.left ?? 500), swings = x.sc.events.filter((e) => e.u === 1 && (e.type === 'dmg' || e.type === 'miss')).length;
    return spent === swings ? null : swings + ' shots took ' + spent + ' arrows';
  },
  'pair-haul': async (M) => {
    const X = await of(M);
    const x = at(M), t = x.h, m = x.w.units.find((u) => u.id === 10);
    t.role = 'tank';
    const f = hero(M, 2, 12, 4, { role: 'melee_dps', hp: 1000, maxHp: 1000 }), r = hero(M, 3, 11, 4, { role: 'ranger', hp: 1000, maxHp: 1000 });
    x.w.units.push(f, r);
    x.inst.atMs = 0;
    const ids = (who, ch, c) => X.TRR.withTraits([], x.inst, who, ch, c).map((e) => e.id || e.trait || e.key);
    /* (the instance reads its party-wide wearers once: a fresh read a question) */
    const n = (who, ch, c) => { delete x.inst.traitParty; return ids(who, ch, c).length; };
    wear(X, t, ['shoulder_to_shoulder', 3]);
    if (n(t, 'defense', { source: m, atMs: 0 }) !== 1) return 'two heroes in the front row do not hold the pair';
    f.alive = false;
    if (n(t, 'defense', { source: m, atMs: 0 }) !== 0) return 'the pair holds beside a fallen hero and a back-row one';
    f.alive = true;
    wear(X, t, ['haul_in', 3]);
    const blowAt = () => n(r, 'offense', { source: r, target: m, atMs: 0 });
    if (blowAt() !== 0) return 'an unhauled monster pays the party';
    M.status.applyStatus(x.inst, m, M.status.statusRow('hauled'), { u: 1, maxHit: 1, runeTier: 1 }, x.sc);
    if (blowAt() !== 1) return 'a hauled monster pays the party ' + blowAt() + ' times';
    m.markPm = 100; m.markUntil = 5000;
    if (blowAt() !== 0) return 'a mark and a haul both pay';
    m.markPm = 0; m.statuses[0].src = 2;
    if (blowAt() !== 0) return 'another hero\'s haul pays the wearer\'s Trait';
    m.statuses[0].src = 1;
    for (let i = 0; i < 40; i++) M.status.tickStatuses(x.inst, x.sc);
    return blowAt() === 0 && !m.statuses.length ? null : 'the haul outlived its 4 seconds';
  },
  'pull-hauls': async (M) => {
    const X = await of(M), { ABILITIES } = await import(pathToFileURL(join(M.root, 'src/data/abilities.js')).href + V);
    /* Reap on two archers four and five tiles off: each comes in, and is hauled only when the hero wears Haul In */
    const pull = (worn) => {
      const x = oneHero(M, { hp: 1000, maxHp: 1000, role: 'melee_dps', maxHit: 100, mana: 100, maxMana: 100 }, { range: 7, hs: supplySession(M) },
        [{ x: 16, y: 3, kind: 'shooter', hp: 50000, maxHp: 50000 }, { x: 15, y: 3, kind: 'shooter', hp: 50000, maxHp: 50000 }]);
      x.sc.rng = rngOf(M, 11);
      if (worn) wear(X, x.h, ['haul_in', 3]);
      const mons = x.w.units.filter((u) => u.side === 'mon');
      M.abilities.fire(x.inst, x.h, { row: ABILITIES.reap, target: mons[0], lines: [] }, x.sc);
      return mons.map((m) => ['pulled', 'hauled'].map((s) => ((m.statuses || []).some((st) => st.s === s && st.src === x.h.id) ? 1 : 0)).join('')).join();
    };
    if (pull(false) !== '10,10') return 'CONTROL: Reap without the Trait left ' + pull(false);
    return pull(true) === '11,11' ? null : 'Reap under Haul In left (pulled, hauled) ' + pull(true) + ', want both on both';
  },
  'hold-hauls': async (M) => {
    const X = await of(M), { ABILITIES } = await import(pathToFileURL(join(M.root, 'src/data/abilities.js')).href + V);
    const held = (holdMs, worn) => {
      const x = oneHero(M, { hp: 1000, maxHp: 1000, role: 'tank', maxHit: 100 }, { hs: supplySession(M) }, [{ x: 13, y: 3, kind: 'shooter', hp: 50000, maxHp: 50000 }]);
      if (worn) wear(X, x.h, ['haul_in', 3]);
      x.inst.monsters = { shooter: { role: 'shooter' } }; x.inst.ground = { ...x.inst.ground, tower: true };
      /* (somebody in the back row for the shooter to turn on: alone, no Challenge is needed) */
      x.w.units.push(hero(M, 2, 8, 3, { role: 'healer', hp: 1000, maxHp: 1000 }));
      const m = x.w.units.find((u) => u.side === 'mon');
      m.target = x.h.id; m.holdMs = holdMs;
      M.abilities.fire(x.inst, x.h, { row: ABILITIES.challenge, target: x.h, lines: [] }, x.sc);
      return (m.holdMs > 5000 ? 'held ' : 'left ') + ((m.statuses || []).some((st) => st.s === 'hauled' && st.src === x.h.id) ? 'hauled' : 'plain');
    };
    const got = [held(1500, true), held(1500, false), held(4000, true)].join();
    return got === 'held hauled,held plain,left plain' ? null : 'a Challenge on its own shooter at 1.5 s with Haul In, without it, and at 4 s left: ' + got;
  },
  'real-settle': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root), four = ['tank', 'ranger', 'mage', 'healer'];
    const w = (...ids) => ids.map((id) => ({ id, rank: 3 }));
    /* (a heal goes past full health on the Slake, where the healer's group heals land on heroes barely hurt; not once on Muster) */
    const KIT = [w('haul_in'), w('spare_bolt', 'crust_of_ice', 'lingering_wounds'), w('wide_embers'), w('reciprocity')], SLAKE = [w('brimful'), w('brimful'), w('brimful'), w('brimful')];
    const go = (kit, windowMs, ground = 'muster_barrows', L = 72) => {   /* (Level 72: the tank's one Challenge there takes three; at 60 a single die decided it)
       (and a secret whose healer is ever hurt while she heals another, so Reciprocity has something to give back: critical hits took a draw of their own, 2026-12-25) */
      const seen = {};
      const r = P.run(ground, L, four, { spanMs: 900000, windowMs, secret: '31', options: () => ({ risk: 'steady', danger: 630 }),
        ...(kit ? { traits: (role, i) => kit[i] } : {}),
        onWindow: (out) => { for (const e of out.events || []) if (e) for (const id of [...(typeof e.tr === 'string' ? e.tr.split(',') : []), ...(e.type === 'heal' ? [e.ability] : [])]) seen[id] = (seen[id] || 0) + 1; } });
      return { sig: JSON.stringify({ t: r.totals, x: r.heroXp, seen }), seen };
    };
    const plain = go(null, 600000), closed = go(KIT, 600000), viewed = go(KIT, 100000);
    for (const id of ['haul_in', 'spare_bolt', 'crust_of_ice', 'wide_embers', 'reciprocity']) {
      if (plain.seen[id]) return 'CONTROL: a four with none named ' + id;
      if (!closed.seen[id]) return id + ' never acted on the real settle: ' + JSON.stringify(closed.seen);
    }
    if (plain.sig === closed.sig) return 'the Traits changed nothing';
    const full = go(SLAKE, 600000, 'the_slake', 70);
    if (!full.seen.brimful) return 'brimful never acted on the real settle: ' + JSON.stringify(full.seen);
    if (full.sig !== go(SLAKE, 100000, 'the_slake', 70).sig) return 'a viewed and a closed hunt on the Slake differ';
    return closed.sig === viewed.sig ? null : 'a viewed and a closed hunt differ: ' + viewed.sig.slice(0, 300) + ' / ' + closed.sig.slice(0, 300);
  },
};
void mon;

const S = 'src/core/hunt/';
const mutants = [
  { name: 'a Challenge that holds on hauls nothing', case: 'hold-hauls', edits: [['src/core/hunt/abilities.js', '[...challengeable(inst, u), ...renewable(inst, u)] : [];', 'challengeable(inst, u) : [];']] },
  { name: 'a pull hauls nothing', case: 'pull-hauls', edits: [['src/core/hunt/abilities.js', "if (hauls(u)) applyStatus(inst, m, statusRow('hauled')", "if (false) applyStatus(inst, m, statusRow('hauled')"]] },
  { name: 'the outer ring reaches two tiles', case: 'wide', edits: [[S + 'trait-acts.js', 'for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)', 'for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)']] },
  { name: 'Hush shares a hit it never lands', case: 'wide-hush', edits: [[S + 'abilities.js', "const wide = landsBlow(row) && reached.length", 'const wide = reached.length']] },
  { name: 'a longer bleed drops its cut-short tick', case: 'linger', edits: [[S + 'status.js', '      const cut = st.lg && st.left <= 0 && st.next > 0 ?', '      const cut = st.lg && st.left < -1e9 && st.next > 0 ?']] },
  { name: 'a plain bleed cuts a longer one short', case: 'linger', edits: [[S + 'status.js', 'st.left = st.lg ? Math.max(st.left, runs) : runs;', 'st.left = runs;']] },
  { name: 'a heal on oneself gives back', case: 'give-back', edits: [[S + 'heal-rules.js', 'if (a.n && t !== u && u.alive', 'if (a.n && u.alive']] },
  { name: 'the shield has no cap', case: 'brim', edits: [[S + 'shields.js', 'next = Math.min(int(cap), was + int(n));', 'next = was + int(n);']] },
  { name: 'a Trait shield writes over a cast one', case: 'brim', edits: [[S + 'shields.js', 't.alive !== true || castShield(t) ||', 't.alive !== true ||']] },
  { name: 'a status tick builds a crust', case: 'crust', edits: [[S + 'damage.js', 'const plain = !(ability && (ability.dot || ability.extra));', 'const plain = !(ability && ability.extra);']] },
  { name: 'a Trait shield counts as a cast one', case: 'ward-lands', edits: [[S + 'shields.js', 'int(t.shield) > 0 && t.shieldBy !== null;', 'int(t.shield) > 0;']] },
  { name: 'the fired shot is free', case: 'repeat', edits: [[S + 'damage.js', '  const paid = payBasic(inst, u, { ammo: pick.ammo }, sc);\n  if (!paid) return;\n  countOff', '  const paid = true;\n  countOff']] },
  { name: 'a mark and a haul both pay', case: 'pair-haul', edits: [[S + 'trait-rules.js', ' && !(m.markPm > 0 && m.markUntil > cx.bar.atMs) : null, w);', ' : null, w);']] },
  { name: 'a fallen hero still holds the row', case: 'pair-haul', edits: [[S + 'trait-rules.js', 'isHero(h) && h.alive === true && isAlly(h, cx.u)', 'isHero(h) && isAlly(h, cx.u)']] },
];
await suiteH4('trait-acts', cases, process.argv.includes('--no-mutants') ? [] : mutants);
