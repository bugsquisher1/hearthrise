// tests/hunt-core/supply-perks.mjs — src/core/hunt/supply-perks.js + src/data/supply-perks.js: a crafted drink, meal, arrow, bolt or whetstone does
// what the Shop's does and one thing more (Tyler 2026-12-25). Run by run-all.mjs. The same fight in the browser and on the server, swing for
// swing, with every kind in the bag: tests/hunt-live.mjs LV-PERK.
import { suiteH4, oneHero, supplySession, STORE_FOOD, STORE_DRINK } from './fixtures/h4.js';
import { hero } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const load = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const onUnit = (u) => (u.statuses || []).map((s) => s.s).sort().join();
const bar = (M, id) => M.conditions.heroSlots([{ action: { type: 'consume', id }, conditions: [], join: 'and' }], null);

/* the hero uses `id` once, off a slot naming `slot`, with `bag` */
function uses(M, slot, bag, over) {
  const x = oneHero(M, { hp: 10, mana: 10, ...over }, { hs: supplySession(M, { bag }), slots: bar(M, slot) });
  M.consumables.consume(x.inst, x.sc);
  return x;
}
/* one hero under `statuses` beside a monster of `foe`; `hit(n)` one blow of n on it, by it */
function under(M, SP, id, line, foe) {
  const x = oneHero(M, { hp: 50000, maxHp: 100000, maxHit: 100 }, {}, [{ x: 13, y: 3, hp: 100000, maxHp: 100000, ...foe }]);
  x.m = x.w.units[1];
  x.sc.rng = { int: (lo) => lo, chance: () => false };
  if (id) SP.grantMeal(x.inst, x.h, { id, source: line || 'own' }, x.sc);
  return x;
}

const cases = {
  /* every supply a hero can make past the free rung has an effect of its own; the Shop's and the runes have none */
  'who-has-one': async (M) => {
    const P = await load(M, 'src/data/supply-perks.js');
    const want = Object.values(M.CD.CONSUMABLES).filter((c) => c.source === 'own').map((c) => c.id), miss = want.filter((id) => !P.perkOf(id));
    if (miss.length) return 'a crafted food or drink with no effect: ' + miss.join(', ');
    const odd = [...M.SB.BASIC_SUPPLIES.map((b) => b.id), 'bronze_arrows', 'bronze_bolts', 'coarse_whetstone', ...Object.keys(M.ITEMS).filter((id) => /_rune$/.test(id))].filter((id) => P.perkOf(id));
    if (odd.length) return 'a Shop supply, a rune or the free rung with one: ' + odd.join(', ');
    const shots = Object.values(M.SB.BASIC_SUPPLIES).filter((b) => b.kind === 'ammo' && !/_rune$/.test(b.id)).map((b) => b.partner).filter((id) => !P.perkOf(id));
    if (shots.length) return 'a crafted shot the Shop sells a plain one of, with no effect: ' + shots.join(', ');
    const kinds = Object.values(P.MEAL_PERKS).map((p) => p.status);
    if (new Set(kinds).size !== kinds.length) return 'two foods or drinks share one effect';
    const bad = [...Object.values(P.MEAL_PERKS), ...Object.values(P.CHARGE_PERKS)].filter((p) => !M.ST.STATUSES[p.status]);
    return bad.length ? 'an effect no status row holds: ' + bad.map((p) => p.status).join(', ') : null;
  },
  /* the hero's own gives it, on a slot that names the Shop's too; the Shop's gives nothing */
  'own-gives-shop-does-not': (M) => {
    for (const [shop, own, status] of [[STORE_DRINK, 'turnip_juice', 'quick_step'], [STORE_FOOD, 'cooked_shrimp', 'well_fed']]) {
      const a = uses(M, shop, { [own]: { loaded: 1 } }), b = uses(M, shop, {});
      if (onUnit(a.h) !== status) return own + ' left "' + onUnit(a.h) + '", want ' + status;
      if (!b.sc.events.some((e) => e.item === shop)) return 'the control never used ' + shop;
      if (onUnit(b.h)) return shop + ' left ' + onUnit(b.h);
      const s = a.h.statuses[0];
      if (s.left !== M.ST.STATUSES[status].durationMs) return status + ' lasts ' + s.left + ' ms';
    }
    return null;
  },
  /* one meal and one drink a hero: another's takes its place, and the two kinds stand together */
  'one-of-a-kind': async (M) => {
    const SP = await load(M, 'src/core/hunt/supply-perks.js');
    const x = oneHero(M, {}, {}), eat = (id) => SP.grantMeal(x.inst, x.h, { id, source: 'own' }, x.sc);
    eat('carrot_juice'); eat('cooked_shark');
    if (onUnit(x.h) !== 'blood_up,limber') return 'a drink and a meal stand as "' + onUnit(x.h) + '"';
    eat('tomato_juice');
    if (onUnit(x.h) !== 'blood_up,high_color') return 'a second drink stands as "' + onUnit(x.h) + '"';
    if (!x.sc.events.some((e) => e.type === 'status_off' && e.status === 'limber')) return 'the first drink\'s effect left without an event';
    x.h.statuses[0].left = 5; x.h.statuses[1].left = 5;
    eat('cooked_shark');
    if (x.h.statuses.length !== 2) return 'the same meal twice stands ' + x.h.statuses.length + ' times';
    return x.h.statuses.find((s) => s.s === 'blood_up').left === 60000 ? null : 'the same meal did not start its minute again';
  },
  /* Turnip Juice is the party's; the rest are their drinker's */
  'party-drink': async (M) => {
    const SP = await load(M, 'src/core/hunt/supply-perks.js');
    const x = oneHero(M, {}, {}), h2 = hero(M, 2, 11, 3, {}), down = hero(M, 3, 10, 3, { alive: false, hp: 0 });
    x.w.units.push(h2, down);
    SP.grantMeal(x.inst, x.h, { id: 'turnip_juice', source: 'own' }, x.sc);
    if (onUnit(x.h) !== 'quick_step' || onUnit(h2) !== 'quick_step' || onUnit(down)) return 'Turnip Juice reached ' + [x.h, h2, down].map(onUnit).join(' / ');
    SP.grantMeal(x.inst, x.h, { id: 'carrot_juice', source: 'own' }, x.sc);
    return onUnit(h2) === 'quick_step' ? null : 'Carrot Juice reached the hero beside its drinker, or took its speed: ' + onUnit(h2);
  },
  /* WHAT EACH DOES, off its row */
  'walks-swings-and-cools': async (M) => {
    const SP = await load(M, 'src/core/hunt/supply-perks.js'), SE = await load(M, 'src/core/hunt/status-effects.js');
    const T = under(M, SP, 'turnip_juice'), S = M.ST.STATUSES;
    if (SE.paceOf(T.h) !== Math.floor(3200 * (1 + S.quick_step.speedPm / 1000))) return 'Quick Step walks at ' + SE.paceOf(T.h);
    const G = under(M, SP, 'goldenroot_tea');
    if (SE.coolOf(G.h, 8000) !== 8000 - (8000 * S.quick_wits.coolPm) / 1000) return 'Quick Wits cools 8 s in ' + SE.coolOf(G.h, 8000);
    if (SE.coolOf(T.h, 8000) !== 8000 || SE.paceOf(G.h) !== 3200) return 'an effect that is not worn moved a clock';
    const C = under(M, SP, 'carrot_juice');
    M.damage.restart(C.h, C.inst); M.damage.restart(T.h, T.inst);
    return C.h.swingLeftMs === 1800 && T.h.swingLeftMs === 2000 ? null : 'Limber swings every ' + C.h.swingLeftMs + ' ms, a hero without it every ' + T.h.swingLeftMs;
  },
  'hits-harder-takes-less': async (M) => {
    const SP = await load(M, 'src/core/hunt/supply-perks.js'), S = M.ST.STATUSES;
    const deal = (id) => { const x = under(M, SP, id); return M.damage.landHit(x.inst, x.sc, x.h, x.m, 1000, null, null, false).dmg; };
    const take = (id, el) => { const x = under(M, SP, id); return M.damage.landHit(x.inst, x.sc, x.m, x.h, 1000, el, null, false).dmg; };
    const share = (a, b) => Math.round((a / b - 1) * 1000), near = (a, b) => Math.abs(a - b) <= 2;
    for (const [id, st] of [['tomato_juice', 'high_color'], ['cooked_swordfish', 'sword_arm']]) if (!near(share(deal(id), deal(null)), S[st].dealtPm)) return id + ' deals ' + share(deal(id), deal(null)) + ' permille more';
    for (const [id, st] of [['bear_steak', 'thick_set'], ['cooked_lobster', 'hard_shelled']]) if (!near(share(take(id, null), take(null, null)), S[st].takenPm)) return id + ' takes ' + share(take(id, null), take(null, null)) + ' permille';
    if (!near(share(take('cooked_moonfish', 'ember'), take(null, 'ember')), S.moonlit.wardPm)) return 'Moonlit takes ' + share(take('cooked_moonfish', 'ember'), take(null, 'ember')) + ' permille of a fire blow';
    return take('cooked_moonfish', null) === take(null, null) ? null : 'Moonlit takes less from a plain blow';
  },
  'what-its-hits-leave': async (M) => {
    const SP = await load(M, 'src/core/hunt/supply-perks.js');
    for (const [id, left] of [['emberfruit_cordial', 'cordial_burn'], ['roast_wolf', 'wolf_bite'], ['cooked_frostfin', 'frostfin_chill']]) {
      const x = under(M, SP, id);
      M.damage.landHit(x.inst, x.sc, x.h, x.m, 100, null, null, false);
      if (onUnit(x.m) !== left) return id + ' leaves "' + onUnit(x.m) + '" on what it hits, want ' + left;
      const y = under(M, SP, id);
      M.damage.landHit(y.inst, y.sc, y.h, y.m, 100, null, { id: 'bleed', dot: true }, false);
      if (onUnit(y.m)) return id + ' left ' + onUnit(y.m) + ' on a tick, not a hit';
    }
    const s = under(M, SP, 'cooked_shark'), was = s.h.hp;
    const r = M.damage.landHit(s.inst, s.sc, s.h, s.m, 1000, null, null, false);
    return s.h.hp - was === Math.floor((r.dmg * M.ST.STATUSES.blood_up.leechPm) / 1000) ? null : 'Blood Up gave ' + (s.h.hp - was) + ' back of ' + r.dmg;
  },
  'heals-and-mana': async (M) => {
    const SP = await load(M, 'src/core/hunt/supply-perks.js'), HR = await load(M, 'src/core/hunt/heal-rules.js'), A = await load(M, 'src/core/hunt/amount.js');
    const heal = (id, by) => {
      const x = under(M, SP, null), h2 = hero(M, 2, 11, 3, { hp: 1000, maxHp: 90000 });
      x.w.units.push(h2);
      SP.grantMeal(x.inst, by ? x.h : h2, { id, source: 'own' }, x.sc);
      HR.landHeal(x.h, h2, 1000, x.sc, false, null, false, { inst: x.inst, fx: null });
      return h2.hp - 1000;
    };
    if (heal('pumpkin_cider', true) !== 1000 + M.ST.STATUSES.good_cheer.healPm || heal('pumpkin_cider', false) !== 1000) return 'Good Cheer heals ' + heal('pumpkin_cider', true) + ' by its drinker, ' + heal('pumpkin_cider', false) + ' on it, for 1000';
    if (heal('cooked_shrimp', false) !== 1000 + M.ST.STATUSES.well_fed.gainPm || heal('cooked_shrimp', true) !== 1000) return 'Well Fed takes ' + heal('cooked_shrimp', false) + ' of a heal of 1000';
    const mana = (id) => { const x = under(M, SP, id); return A.manaOn(x.inst, x.h, 100, undefined); };
    return mana('cooked_goldgill') * 1000 === mana(null) * (1000 + M.ST.STATUSES.clear_broth.costPm) ? null : 'Clear Broth costs ' + mana('cooked_goldgill') + ' of ' + mana(null);
  },
  /* the metals: what a landed shot leaves, on the monster or on its hero, only from the hero's own */
  'charges': async (M) => {
    const SP = await load(M, 'src/core/hunt/supply-perks.js'), P = await load(M, 'src/data/supply-perks.js');
    for (const [id, p] of Object.entries(P.CHARGE_PERKS)) {
      const x = under(M, SP, null), was = x.h.hp;
      SP.grantShot(x.inst, x.h, x.m, { id, source: 'store' }, 100, x.sc);
      if (onUnit(x.m) || onUnit(x.h) || x.h.hp !== was) return id + ' the Shop paid left something';
      SP.grantShot(x.inst, x.h, x.m, { id, source: 'own' }, 100, x.sc);
      const row = M.ST.STATUSES[p.status];
      if (row.mendsPm) { if (x.h.hp - was !== (x.h.maxHp * row.mendsPm) / 1000) return id + ' gave ' + (x.h.hp - was) + ' back'; } else if (onUnit(p.on === 'self' ? x.h : x.m) !== p.status || onUnit(p.on === 'self' ? x.m : x.h)) return id + ' left "' + onUnit(x.m) + '" on the monster, "' + onUnit(x.h) + '" on its hero';
    }
    return null;
  },
  /* A WEAPON THAT FEEDS ON MEALS (data/tuning-spork.js `fed.times`, on the unit as fedTimes): every meal does three times its own number, past the
     ceiling one source of damage is held to; a drink and another hero's meal do theirs */
  'three-times': async (M) => {
    const SP = await load(M, 'src/core/hunt/supply-perks.js'), SE = await load(M, 'src/core/hunt/status-effects.js'), P = await load(M, 'src/data/supply-perks.js'), A = await load(M, 'src/core/hunt/amount.js');
    const S = M.ST.STATUSES, FIELDS = ['gainPm', 'speedPm', 'quickPm', 'takenPm', 'costPm', 'dealtPm', 'wardPm', 'healPm', 'coolPm'], most = A.SOURCE_MOST_PM;
    const fed = (id, f) => { const x = under(M, SP, null); if (f) x.h.fedTimes = 3; SP.grantMeal(x.inst, x.h, { id, source: 'own' }, x.sc); return x; };
    for (const [id, p] of Object.entries(P.MEAL_PERKS)) {
      const row = S[p.status], times = row.supply === 'meal' ? 3 : 1, a = fed(id), b = fed(id, true);
      let told = 0;
      for (const f of FIELDS) if (row[f]) {
        told++;
        const [one, three] = [a, b].map((x) => SE.effectPm(x.h, f, null, undefined, most));
        if (three !== one * times) return id + ' ' + f + ' is ' + three + ', its own ' + one + ', want x' + times;
      }
      if (row.thorns) { told++; const [one, three] = [a, b].map((x) => M.status.thornsOf(x.h)[0].amount); if (Math.abs(three - 3 * one) > 1e-9) return id + ' answers a blow with ' + three + ', its own ' + one; }
      if (row.leechPm) { told++; const [one, three] = [a, b].map((x) => { const was = x.h.hp; SP.strikes(x.inst, x.sc, x.h, x.m, 1000, 100); return x.h.hp - was; }); if (three !== 3 * one) return id + ' gives back ' + three + ', its own ' + one; }
      if (row.onHit) {
        told++;
        const left = S[row.onHit], [one, three] = [a, b].map((x) => { SP.strikes(x.inst, x.sc, x.h, x.m, 1000, 1000); const s = x.m.statuses[0];
          if (!left.slowPm) return s.scale; const pm = SE.effectPm(x.m, 'slowPm', null, undefined, most); return 1 - 1000 / (1000 + pm); });
        if (Math.abs(three / one - times) > 0.02) return id + ' leaves ' + three + ' on what it hits, its own ' + one + ', want x' + times;
      }
      if (!told) return id + ' has an effect this test reads no number of';
    }
    const guest = under(M, SP, 'cooked_lobster'); guest.h.fedTimes = 3; guest.h.statuses[0].src = 99;
    if (SE.effectPm(guest.h, 'takenPm') !== S.hard_shelled.takenPm) return 'another hero\'s meal was tripled';
    return SE.isFed(fed('cooked_lobster').h) && !SE.isFed(fed('carrot_juice').h) && !SE.isFed(guest.h) ? null : 'a drink or another hero\'s meal counts as eaten, or a meal does not';
  },
  /* a whetstone works while the hunt carries one: the worn one's name outlives the last (member.js unhone) */
  'whetstone-while-carried': async (M) => {
    const SP = await load(M, 'src/core/hunt/supply-perks.js');
    const h = { ammo: 'steel_whetstone', hs: { bag: { steel_whetstone: { loaded: 1, left: 1 } } } };
    if (!SP.honeLine(h)) return 'a carried whetstone pays for no swing';
    h.hs.bag.steel_whetstone.left = 0;
    if (SP.honeLine(h)) return 'a used-up whetstone still leaves its effect';
    return SP.honeLine({ ammo: 'steel_arrows', hs: { bag: { steel_arrows: { left: 5 } } } }) ? 'arrows hone a blade' : null;
  },
};

const E = 'src/core/hunt/supply-perks.js';
const mutants = [
  { name: 'the Shop\'s supply gives the effect too', case: 'own-gives-shop-does-not', edits: [[E, "line.source === 'own' && own(MEAL_PERKS, line.id) ?", "own(MEAL_PERKS, line.id === 'thin_turnip_juice' ? 'turnip_juice' : line.id) ?"], [E, 'MEAL_PERKS[line.id] : null;', "MEAL_PERKS[line.id === 'thin_turnip_juice' ? 'turnip_juice' : line.id] : null;"]] },
  { name: 'using one grants nothing', case: 'own-gives-shop-does-not', edits: [['src/core/hunt/consumables.js', '  grantMeal(inst, u, line, sc);', '']] },
  { name: 'drinks pile up', case: 'one-of-a-kind', edits: [[E, 'STATUSES[s.s].supply === row.supply);', 'false);']] },
  { name: 'a meal puts out the drink', case: 'one-of-a-kind', edits: [[E, 'STATUSES[s.s].supply === row.supply);', '!!STATUSES[s.s].supply);']] },
  { name: 'Turnip Juice is its drinker\'s alone', case: 'party-drink', edits: [[E, 'of p.party ?', 'of false ?']] },
  { name: 'nobody walks faster', case: 'walks-swings-and-cools', edits: [['src/core/hunt/status-effects.js', '  speedPm: (u, row) => n(row.speedPm),', '  speedPm: () => 0,']] },
  { name: 'no cooldown is cut', case: 'walks-swings-and-cools', edits: [['src/core/hunt/status-effects.js', '  coolPm: (u, row) => n(row.coolPm),', '  coolPm: () => 0,']] },
  { name: 'the ward takes from every blow', case: 'hits-harder-takes-less', edits: [['src/core/hunt/damage.js', "(element && element !== 'physical' && isHero(t) ?", '(isHero(t) ?']] },
  { name: 'the ward takes from none', case: 'hits-harder-takes-less', edits: [['src/core/hunt/damage.js', 'const markPm = wardPmOf(target, element) + ', 'const markPm = ']] },
  { name: 'a hit leaves nothing', case: 'what-its-hits-leave', edits: [[E, 'if (row.onHit && m.alive === true)', 'if (false)']] },
  { name: 'a tick leaves it too', case: 'what-its-hits-leave', edits: [['src/core/hunt/damage.js', '  if (plain && r.dmg > 0 && isMonster(target) && isHero(source) && !inst.reacting', '  if (r.dmg > 0 && isMonster(target) && isHero(source) && !inst.reacting']] },
  { name: 'Blood Up gives nothing back', case: 'what-its-hits-leave', edits: [[E, 'if (row.leechPm > 0 && u.alive === true)', 'if (false)']] },
  { name: 'Good Cheer heals no more', case: 'heals-and-mana', edits: [['src/core/hunt/heal-rules.js', " + effectPm(u, 'healPm');", ';']] },
  { name: 'Well Fed receives no more', case: 'heals-and-mana', edits: [['src/core/hunt/heal-cut.js', " + effectPm(u, 'gainPm') : 0;", ' : 0;']] },
  { name: 'Clear Broth saves nothing', case: 'heals-and-mana', edits: [['src/core/hunt/amount.js', " * (1 + effectPm(u, 'costPm') / 1000);", ';']] },
  { name: 'a Shop shot leaves the metal\'s effect', case: 'charges', edits: [[E, "line && line.source === 'own' && own(CHARGE_PERKS", 'line && own(CHARGE_PERKS']] },
  { name: 'First Light heals nobody', case: 'charges', edits: [[E, '  if (t) heal(u, t,', '  if (false) heal(u, t,']] },
  { name: 'the ceiling holds the three as one', case: 'three-times', edits: [['src/core/hunt/status-effects.js', 'stackValue(u, row, st, field)) * mealTimes(u, st);', 'stackValue(u, row, st, field) * mealTimes(u, st));']] },
  { name: 'fish bones answer with their own number', case: 'three-times', edits: [['src/core/hunt/status.js', '(s.scale * mealTimes(unit, s)) / 1000', 's.scale / 1000']] },
  { name: 'a bite is one bite', case: 'three-times', edits: [[E, 'from(u, top * x)', 'from(u, top)']] },
  { name: 'cold hands are held to the ceiling', case: 'three-times', edits: [['src/core/hunt/status-effects.js', 'row.tunes && st.pw > 1000', 'false']] },
  { name: 'a drink is a meal', case: 'three-times', edits: [['src/core/hunt/status-effects.js', "r.supply === 'meal' && st.src", '!!r.supply && st.src']] },
  { name: 'anyone\'s meal feeds it', case: 'three-times', edits: [['src/core/hunt/status-effects.js', "r.supply === 'meal' && st.src === u.id", "r.supply === 'meal'"]] },
  { name: 'a used-up whetstone still works', case: 'whetstone-while-carried', edits: [[E, 'line && line.left > 0 ?', 'line ?']] },
];
await suiteH4('hunt-core/supply-perks', cases, mutants);
