// tests/hunt-core/tower-weapons-play.mjs — A WORN +SKILL ON THE REAL SETTLE (the Burning Tower's weapons, Tyler 2026-11-14: "+ respective
// combat skill. bronze +1, silver +2, gold +3, plat +4", "it functions like it does in tibia"; src/core/combat.js SKILL_PLUS_FIELDS,
// src/data/tower-weapons.js, src/data/chests.js towerWeaponItems). Run by run-all.mjs.
//
// as-skill-levels  every tower weapon rolls exactly as its standard twin does on a hero N skill levels higher (N = its key's +skill):
//                  accuracy and max hit against every monster of the ground, the snapshot's blow; and every one IS its twin in every
//                  other number (the design's "the same accuracy and damage as the standard weapon of its rank, plus the +skill").
// both-paths       a lone tank, a lone ranger, a lone healer and a four in tower weapons: a watched hunt (10 s settles) and a closed
//                  browser (10 min) play the same hunt, and it is not the hunt their standard twins play.
// spells-grow      a Mage's spell lands at the output of its level PLUS the wand's +skill (abilities.js powerLevel): the first spell hit
//                  of a hero in the tower wand carries the multiplier the standard wand's hero carries two Magic levels up, never its own.
// peers            the browser's copy of a party member (member.js frozenOf / frozenSide) carries the +skill, so its spells grow there too,
//                  while its frozen `lv` stays the BASE level (a rune's version and an ability's unlock read only that).
// defense          a +Defense piece raises the to-hit defence a monster swings against (the snapshot's `def`), and nothing else does.
// trait            THE TOWER'S TRAIT (the designer, lane/d-tower-chests 2026-12-10; src/data/traits.js fixedOn, docs/design/redesign/
//                  28-named-pieces.md section 7): every key's weapon carries ONE Trait, its family's (the same at every key), at the rank
//                  its key's first landing rolls (gear-steps.js maxRankAt of the floor's Level). On the real settle the Silver four,
//                  handed those Traits as the server projects them (hr_piece_fixed through hr_worn_traits_of), first parts from the same
//                  four with none on a blow one of them held on, and it lands harder. The gap over the twin is the Trait: with it gone
//                  the weapon is its twin plus a +skill that, on a scale ground, only aims (the board's 2026-12-10 measurement).
// lab-trait        THE LAB COUNTS IT (lane/tower-trait-reads 2026-12-11): the Balance Lab's runner (tools/balance-sim/cell.mjs, and its
//                  browser twin lab-core.mjs, through tools/balance-sim/worn-traits.mjs) hands a hero in a Tower weapon that weapon's
//                  Trait as the server projects it: the rows' own list, a weapon piece's Traits not worn beside it (its slot holds the
//                  named piece) while another slot's are and a plain weapon keeps its own. The Gold key's axes alone on a Steady hunt at
//                  their wear Level: the Trait holds on the hero's blows (the engine's `tr`), so the Lab measures the weapon WITH it.
//
// mutant-anchors: src/core/combat.js src/core/combat-sim.js src/core/member.js src/core/hunt/abilities.js src/data/chests.js src/data/traits.js src/data/gear-steps.js src/core/hunt/trait-rules.js tools/balance-sim/cell.mjs tools/balance-sim/worn-traits.mjs
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { makeReport, ROOT, plant } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);

const HOUR = 3600000, WARRENS = 'coppercap_warrens', L = 45;
/* spells-grow's own hunt seed (lane/a-cave-walls 2026-11-17): the Warrens' reshaped rows moved which goblin the Mage hits first, and on
   the harness's default seed its first six spells all landed where two Magic levels round to the same hit (tower = twin = twinUp), so the
   case could not tell. On this seed the +2 shows in the first six and both mutants are caught (seeds 1, 7, 42, -1 all do). */
const SPELL_SEED = '7';
/* The Silver Key's weapons (worn at 45, +2) by the role that wields them in the harness (play-ground.mjs kit: a tank holds a sword and a
   shield, a ranger a bow, a healer a staff, a mage a wand and a book) */
const TOWER = Object.freeze({ tank: 'tollkeepers_sword', ranger: 'ferrymans_bow', healer: 'old_ash_rake', mage: 'chandlers_wand', melee_dps: 'quarry_maul' });
const TWIN = Object.freeze({ tank: 'mithril_sword', ranger: 'maple_bow', healer: 'maple_staff', mage: 'maple_wand', melee_dps: 'mithril_warhammer' });
const SKILLS = ['melee', 'ranged', 'magic', 'defense'];
const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x);

/** One span on the real settle: every hero in its ladder kit with `weapon(role)` in the weapon slot, skills at `lv(role)` (default L). */
function play(P, X, roles, o) {
  const ids = new Set(), events = [];
  const r = P.run(WARRENS, L, roles, { spanMs: o.spanMs || HOUR / 4, secret: o.secret || '-4611686018427387904', windowMs: o.windowMs || 600000,
    equipment: (role) => Object.assign(P.kitFor(L, role), { weapon: o.weapon(role) }),
    ...(o.lv ? { start: (role) => ({ skills: Object.fromEntries(SKILLS.map((k) => [k, X.XP.skillXpForLevel(k, o.lv(role, k))])) }) } : {}),
    ...(o.wornRarity ? { wornRarity: { weapon: o.wornRarity } } : {}),
    /* the Traits each hero wears, as the server projects them (the fixture's opts.traits), and the hunt's stance (a Trait is a step of the
       Danger scale's pipeline, amount.js stepsOn: it plays only on a hunt with one) */
    ...(o.traits ? { traits: (role) => o.traits(role) } : {}),
    ...(o.options ? { options: o.options } : {}),
    onWindow: (out) => {
      for (const p of out.members) if (p.hunt && p.hunt.unit_id) ids.add(p.hunt.unit_id);
      for (const e of out.events || []) events.push(e);
    } });
  return { r, events, ids, whole: JSON.stringify(sorted([r.totals, r.members, r.items, r.heroXp])) + JSON.stringify(events) };
}

/* A TOWER WEAPON IS ITS TWIN WORN AT THE SAME RARITY, plus its +skill (owner 2026-12-23, GEAR_STEPS.ownLevels.tower: the item Levels a Tower weapon carries by
   itself), so a twin measured against it is worn at the rarity that adds as many. */
const twinRarity = (X) => Object.keys(X.GS.GEAR_STEPS.rarityLevels).find((r) => X.GS.GEAR_STEPS.rarityLevels[r] === X.GS.GEAR_STEPS.ownLevels.tower);

const cases = {
  'as-skill-levels': (P, X) => {
    const { CH, C, MB, ITEMS, MONSTERS, GT } = X;
    const foes = [{}, ...[...new Set(X.G.HUNT_GROUNDS[WARRENS].pockets.flatMap((p) => p.spawns.map((s) => s.monster)))].map((k) => MONSTERS[k])];
    let n = 0;
    for (const k of CH.CHEST_KEYS) for (const [fam, id] of Object.entries(k.weapons)) {
      const it = ITEMS[id], twinId = GT.WEAPON_FAMILIES.find((f) => f.key === fam).ids[k.weaponTier - 1], twin = ITEMS[twinId];
      const profile = MB.deriveProfile(it.weaponType);
      const skill = profile.accuracySkill;
      /* the same row in every number but its name, its +skill and its lock */
      const { n: _a, iL: _d, reqLv: _e, towerKey, [C.SKILL_PLUS_FIELDS[skill]]: plus, ...rest } = it;
      /* (`iL` is the piece's item Level: the twin's can be a scale ground's mark, src/data/danger.js scaleItemLevels, and a Tower weapon drops on none) */
      /* (and its wear, which follows the item Level, 12-targets 8.3: a Tower weapon is worn from its own tier's Level, the twin's may be a ground's stamp) */
      const { n: _b, iL: _c, reqLv: _f, ...twinRest } = twin;
      if (it.reqLv !== (GT.MATERIAL_TIERS[it.tier - 1] || {}).level) return id + ' is worn from ' + it.reqLv + ', not the Level its tier is worn from, ' + (GT.MATERIAL_TIERS[it.tier - 1] || {}).level;
      if (JSON.stringify(sorted(rest)) !== JSON.stringify(sorted(twinRest))) return id + ' is not ' + twinId + ' in its other numbers';
      if (plus !== k.skillPlus || towerKey !== k.id) return id + ' gives +' + plus + ' ' + skill + ' from ' + towerKey + ', the key says +' + k.skillPlus;
      let better = false;
      for (const S of [1, 30, 45, 88]) {
        const at = (lv) => Object.fromEntries(SKILLS.map((s) => [s, X.XP.skillXpForLevel(s, lv)]));
        const mine = { weapon: id }, theirs = { weapon: twinId };
        for (const m of foes) {
          const a = C.playerCombatRolls(m, { equipment: mine, items: ITEMS, skills: at(S), profile });
          const b = C.playerCombatRolls(m, { equipment: theirs, items: ITEMS, skills: { ...at(S), [skill]: X.XP.skillXpForLevel(skill, S + k.skillPlus) }, profile });
          if (a.accuracy !== b.accuracy || a.maxHit !== b.maxHit) return `${id} at ${skill} ${S} rolls ${a.accuracy}/${a.maxHit}, ${twinId} at ${S + k.skillPlus} rolls ${b.accuracy}/${b.maxHit}`;
          n++;
        }
        /* against the ground's monsters (a foe with no evasion is the to-hit rail for both, src/data/to-hit.js): a skill level moves the max hit
           in whole steps (combat.js: 0.35 a level) and the to-hit by the ratio, so +N shows at some levels and not others */
        for (const m of foes) {
          const plain = C.playerCombatRolls(m, { equipment: theirs, items: ITEMS, skills: at(S), profile });
          const tower = C.playerCombatRolls(m, { equipment: mine, items: ITEMS, skills: at(S), profile });
          if (tower.maxHit > plain.maxHit || tower.accuracy > plain.accuracy) better = true;
          if (tower.maxHit < plain.maxHit || tower.accuracy < plain.accuracy) return `${id} rolls worse than ${twinId} at ${skill} ${S}`;
        }
      }
      if (!better) return `${id} rolls no better than ${twinId} at any sampled ${skill} level`;
    }
    return n > 0 ? null : 'no tower weapon was rolled';
  },
  'both-paths': (P, X) => {
    for (const roles of [['tank'], ['ranger'], ['healer'], ['tank', 'healer', 'ranger', 'mage']]) {
      const viewed = play(P, X, roles, { windowMs: 10000, weapon: (r) => TOWER[r] });
      const closed = play(P, X, roles, { windowMs: 600000, weapon: (r) => TOWER[r] });
      if (viewed.whole !== closed.whole) return roles.join('+') + ': a watched hunt and a closed browser disagree';
      const twin = play(P, X, roles, { windowMs: 600000, weapon: (r) => TWIN[r], wornRarity: twinRarity(X) });
      if (twin.whole === closed.whole) return roles.join('+') + ': the +skill changed nothing on this hunt';
    }
    return null;
  },
  'spells-grow': (P, X) => {
    /* the Mage's first spell hits (ability, amount), on one seed: a hero whose every roll and every spell's output is the same draws
       the same dice, so the tower wand at Magic L lands the plain wand's hits at Magic L+2 (until a skill level-up parts them) */
    const first = (o) => {
      const p = play(P, X, ['mage'], { spanMs: HOUR / 12, secret: SPELL_SEED, ...o });
      return p.events.filter((x) => x.type === 'dmg' && p.ids.has(x.u) && x.ability && x.ability !== 'basic').slice(0, 6)
        .map((x) => x.ability + ':' + x.amount).join(' ');
    };
    const tower = first({ weapon: () => TOWER.mage });
    const wornRarity = twinRarity(X);
    if (!wornRarity) return 'CONTROL: no rarity adds what a Tower weapon carries';
    const twin = first({ weapon: () => TWIN.mage, wornRarity });
    const twinUp = first({ weapon: () => TWIN.mage, wornRarity, lv: (role, k) => (k === 'magic' ? L + 2 : L) });
    if (tower.split(' ').length < 6) return 'the Mage landed under six spell hits: ' + tower;
    if (tower !== twinUp) return 'the tower wand\'s spells landed ' + tower + ', the plain wand\'s two Magic levels up ' + twinUp;
    if (tower === twin) return 'the tower wand\'s spells landed as the plain wand\'s at the same level: ' + tower;
    return null;
  },
  'peers': (P, X) => {
    const { MB, ITEMS, MONSTERS } = X;
    const mi = (weapon) => ({ key: 'a', seat: 0, equipment: { weapon }, skills: Object.fromEntries(SKILLS.map((s) => [s, X.XP.skillXpForLevel(s, L)])),
      levelXp: X.XP.charXpForLevel(L), hp: 1000, gold: 0, hero: { role: 'mage', slots: [{ slot: { action: { type: 'ability', id: 'fireball' } } }] } });
    const side = MB.memberSide(mi(TOWER.mage), { items: ITEMS });
    if (JSON.stringify(side.member.skillPlus) !== JSON.stringify({ magic: 2 })) return 'the member carries ' + JSON.stringify(side.member.skillPlus);
    const fr = MB.frozenOf(side, [], 0, MONSTERS);
    if (JSON.stringify(fr.snap.skillPlus) !== JSON.stringify({ magic: 2 })) return 'the frozen row carries ' + JSON.stringify(fr.snap.skillPlus);
    for (const [k, lv] of Object.entries(fr.lv)) if (lv !== L) return 'the frozen ' + k + ' level is ' + lv + ', the base is ' + L;
    const peer = MB.frozenSide({ key: 'a', seat: 0, unitId: 1, frozen: fr }).member;
    if (JSON.stringify(peer.skillPlus) !== JSON.stringify({ magic: 2 })) return 'the browser\'s peer carries ' + JSON.stringify(peer.skillPlus);
    const plain = MB.memberSide(mi(TWIN.mage), { items: ITEMS });
    if (plain.member.skillPlus !== null || MB.frozenOf(plain, [], 0, MONSTERS).snap.skillPlus !== undefined) return 'a plain wand carries a +skill';
    if (X.C.equipmentStats({ weapon: TWIN.mage }, ITEMS).skillPlus !== undefined) return 'a plain wand\'s stats name a +skill';
    return null;
  },
  'defense': (P, X) => {
    const { MB, ITEMS } = X;
    /* a test-only shield: the Coppercap's row with +3 Defense (no shipped item gives Defense yet) */
    const items = { ...ITEMS, test_guard: { ...ITEMS.coppercap_shield, n: 'Test Guard', defensePlus: 3 } };
    const snap = (shield) => {
      const s = MB.memberSide({ key: 'a', equipment: { weapon: 'mithril_sword', shield }, skills: Object.fromEntries(SKILLS.map((k) => [k, X.XP.skillXpForLevel(k, L)])),
        levelXp: X.XP.charXpForLevel(L), hp: 1000, hero: { role: 'tank' } }, { items });
      return s.member.snapshot(s.state);
    };
    const a = snap('coppercap_shield'), b = snap('test_guard');
    if (b.def !== a.def + 3) return 'a +3 Defense shield moved the defence from ' + a.def + ' to ' + b.def;
    if (b.acc !== a.acc || b.maxHit !== a.maxHit) return 'a +Defense piece moved the blow';
    return null;
  },
  'trait': (P, X) => {
    const { CH, GS, TW } = X;
    const famTrait = {};
    let n = 0;
    for (const k of CH.CHEST_KEYS) {
      const rank = GS.maxRankAt(TW.towerLevelAt(k.from));
      if (!(rank >= 1)) return k.id + '\'s first landing, floor ' + k.from + ', rolls no Trait rank';
      for (const [fam, id] of Object.entries(k.weapons)) {
        const fx = GS.fixedTraitsOf(id);
        if (fx.length !== 1) return id + ' carries ' + fx.length + ' Traits, not one';
        const [{ id: tid, rank: r }] = fx;
        if (!GS.TRAITS[tid] || GS.TRAITS[tid].slot !== 'weapon') return id + '\'s ' + tid + ' is no weapon Trait';
        if ((famTrait[fam] ||= tid) !== tid) return id + ' carries ' + tid + ', the other ' + fam + ' weapons ' + famTrait[fam];
        if (r !== rank) return id + ' carries ' + tid + ' at rank ' + r + ', its key\'s first landing rolls rank ' + rank;
        n++;
      }
    }
    if (n !== 44) return n + ' tower weapons carry a Trait, not 44';
    /* the settle: the same four, the same dice, with and without the Traits; the events agree (a Trait's own mark `tr` aside) until a blow
       a worn Trait held on, which lands harder */
    const roles = ['tank', 'ranger', 'healer', 'mage'];
    const fixed = (role) => GS.fixedTraitsOf(TOWER[role]);
    const worn = new Set(roles.flatMap((r) => fixed(r).map((t) => t.id)));
    /* Steady, from the held start (the Lab's own: the ground's reference step less the start margin) */
    const stance = () => ({ risk: 'steady', danger: Math.max(0, X.DG.DANGER_GROUNDS[WARRENS].refStep - X.DG.DANGER.startMargin) });
    const a = play(P, X, roles, { weapon: (r) => TOWER[r], traits: fixed, options: stance });
    const b = play(P, X, roles, { weapon: (r) => TOWER[r], options: stance });
    const bare = (e) => { const { tr, ...rest } = e || {}; void tr; return JSON.stringify(rest); };
    const i = a.events.findIndex((e, j) => bare(e) !== bare(b.events[j]));
    if (i < 0) return 'the Silver four\'s Traits never moved a blow on the Warrens';
    const ea = a.events[i], eb = b.events[i] || {};
    const held = typeof ea.tr === 'string' && ea.tr ? ea.tr.split(',') : [];
    if (ea.type !== 'dmg' || !held.some((t) => worn.has(t)) || !(ea.amount > eb.amount)) return 'the four first parted on ' + JSON.stringify([ea, eb]);
    return null;
  },
  'lab-trait': async (P, X) => {
    const { CH, GS, GT, DG, ITEMS } = X;
    const imp = (p) => import(pathToFileURL(join(X.root, p)).href);
    const { seatTraitsOf } = await imp('tools/balance-sim/worn-traits.mjs');
    const gold = CH.CHEST_KEYS.find((k) => k.id === 'gold'), axe = gold && gold.weapons.hatchets;
    if (!axe || !ITEMS[axe]) return 'fixture: no Gold key axes in src/data/chests.js';
    const fixed = GS.fixedTraitsOf(axe);
    if (fixed.length !== 1) return 'the Gold key\'s axes ' + axe + ' carry ' + fixed.length + ' Traits, not one';
    const tid = fixed[0].id, said = (x) => JSON.stringify((x || []).map((t) => t.id + ' ' + t.rank));
    /* the projection: the rows' own list; a weapon piece's Trait is not worn beside the named weapon, a ring piece's is; a plain weapon keeps its own */
    const other = (slot) => Object.keys(GS.TRAITS).find((id) => GS.TRAITS[id].slot === slot && GS.TRAITS[id].key !== GS.TRAITS[tid].key);
    const wp = { id: other('weapon'), rank: 2 }, rp = { id: other('ring'), rank: 2 };
    if (!wp.id || !rp.id) return 'fixture: no weapon or ring Trait to hand beside the axes';
    const twin = GT.WEAPON_FAMILIES.find((f) => f.key === 'hatchets').ids[gold.weaponTier - 1];
    const alone = seatTraitsOf({ weapon: axe }, null, GS);
    if (said(alone) !== said(fixed)) return 'the Lab hands the Gold axes ' + said(alone) + ', the server projects ' + said(fixed);
    const beside = seatTraitsOf({ weapon: axe, ring1: 'r', ring2: 'r' }, [wp, rp], GS);
    if (said(beside) !== said([...fixed, rp])) return 'beside the Gold axes the Lab wears ' + said(beside) + ', not ' + said([...fixed, rp]) + ' (a weapon piece\'s Trait is never worn with a named weapon)';
    const own = seatTraitsOf({ weapon: twin }, [wp], GS);
    if (said(own) !== said([wp])) return 'the plain ' + twin + ' wears ' + said(own) + ', not its piece\'s ' + said([wp]);
    /* the Lab's own run: the axes alone on a Steady hunt at their wear Level (a Trait plays on a hunt with a stance, amount.js stepsOn) */
    const { loadCellRunner } = await imp('tools/balance-sim/cell.mjs');
    const R = await loadCellRunner(X.root);
    const g = 'pyre_field', row = DG.DANGER_GROUNDS[g];
    if (!row) return 'fixture: no Danger row for ' + g;
    let held = 0, marked = 0;
    const cell = { id: 'tw:lab-trait', ground: g, party: ['axes'], level: ITEMS[axe].reqLv, hours: 0.25, seeds: 1, gear: { also: { weapon: axe } },
      options: { risk: 'steady', danger: Math.max(0, row.refStep - DG.DANGER.startMargin) },
      tap: (e) => { if (typeof e.tr === 'string' && e.tr) { marked++; if (e.tr.split(',').includes(tid)) held++; } } };
    const res = R.runCell(cell);
    if (res.heroes[0].kit.weapon !== axe) return 'fixture: the Lab hero wore ' + res.heroes[0].kit.weapon + ', not ' + axe;
    if (!(held > 0)) return 'the Lab\'s hero in the Gold axes never played ' + tid + ' (' + marked + ' events held a Trait): the Lab measured the weapon without its Trait';
    /* a Lab kit of Trait pieces beside it (cell.traitsBySeat, the Rare kits): the same list reaches the engine, and the summary says so */
    const kitted = R.runCell({ ...cell, id: 'tw:lab-trait-kit', hours: 0.05, traitsBySeat: [[wp]], tap: undefined });
    const worn = kitted.heroes[0].traits && kitted.heroes[0].traits.worn;
    if (said(worn) !== said(fixed)) return 'a Rare kit beside the Gold axes wore ' + said(worn) + ', not ' + said(fixed);
    return null;
  },
};
/* the Lab's runner and the trees it reads, planted for a mutant of its own (tools/balance-sim/cell.mjs reads the engine from the root it is handed) */
const LAB_TREES = ['tools/balance-sim', 'tools/lib', 'tests/_is-main.mjs'];

const mutants = [
  { name: 'a worn +skill never reaches a blow', case: 'as-skill-levels', edits: [['src/core/combat.js',
    'const accLvl = levelOf(skills, profile.accuracySkill) + skillPlusOf(eq, profile.accuracySkill);', 'const accLvl = levelOf(skills, profile.accuracySkill);'],
  ['src/core/combat.js', 'const dmgLvl = levelOf(skills, profile.damageSkill) + skillPlusOf(eq, profile.damageSkill);', 'const dmgLvl = levelOf(skills, profile.damageSkill);']] },
  { name: 'the worn set never sums its +skill', case: 'both-paths', edits: [['src/core/combat.js', '  if (plus) Object.assign(s, { skillPlus: plus });', '']] },
  { name: 'a tower weapon hits harder than its twin', case: 'as-skill-levels', edits: [['src/data/chests.js', 'out[w.id] = { ...base, n: w.name,', 'out[w.id] = { ...base, strB: (base.strB || 0) + 1, n: w.name,']] },
  /* THE SPELL RULE (lane/c-spell-rule): a spell is a share of its caster's blow, so the +skill reaches it through the blow alone */
  { name: 'a spell reads the base level only (the +skill never reaches the blow)', case: 'spells-grow', edits: [['src/core/combat.js',
    '  const dmgLvl = levelOf(skills, profile.damageSkill) + skillPlusOf(eq, profile.damageSkill);', '  const dmgLvl = levelOf(skills, profile.damageSkill);']] },
  { name: 'a peer\'s frozen row drops the +skill', case: 'peers', edits: [['src/core/worn-effects.js', 'WORN_EFFECTS.map((r) => [r.name, snap', "WORN_EFFECTS.filter((r) => r.name !== 'skillPlus').map((r) => [r.name, snap"]] },
  { name: 'the frozen level reads the +skill', case: 'peers', edits: [['src/core/member.js',
    'for (const k of engineSkillsOf(m.hero.slots)) lv[k] = levelOf(m.state.skills, k);', 'for (const k of engineSkillsOf(m.hero.slots)) lv[k] = levelOf(m.state.skills, k) + ((m.skillPlus || {})[k] || 0);']] },
  { name: 'a +Defense piece never reaches the to-hit roll', case: 'defense', edits: [['src/core/member.js',
    "(Number(levels.defense) || 1) + skillPlusOf(c.eq, 'defense') + (Number(c.eq.guardB) || 0)", '(Number(levels.defense) || 1) + (Number(c.eq.guardB) || 0)']] },
  /* THE TOWER'S TRAIT drifting back: a weapon that lost its Trait, a rank that slipped, a family split, the projection that reads none */
  { name: 'a Tower weapon is its twin again (no Trait)', case: 'trait', edits: [['src/data/traits.js', 'lamplighters_wand: 2, chandlers_wand: 2, ', 'lamplighters_wand: 2, ']] },
  { name: 'a Gold weapon\'s Trait slips a rank', case: 'trait', edits: [['src/data/traits.js', 'sextons_wand: 3', 'sextons_wand: 2']] },
  /* (lane/v0312-grounds-design: rank 2 starts at Level 40, gear-steps.js rankFrom, so the Bronze key's first landing rolls rank 2) */
  { name: 'a Bronze weapon\'s Trait slips back to rank 1', case: 'trait', edits: [['src/data/traits.js', 'palisade_sword: 2,', 'palisade_sword: 1,']] },
  { name: 'a family carries two Traits', case: 'trait', edits: [['src/data/traits.js', 'vigil_bow: 3, steeplejacks_bow: 3', 'vigil_bow: 3'],
    ['src/data/traits.js', 'westwood_hatchets: 2,', 'westwood_hatchets: 2, steeplejacks_bow: 3,']] },
  { name: 'the server\'s projection drops a named piece\'s Trait', case: 'trait', edits: [['src/data/gear-steps.js',
    "(typeof itemId === 'string' && FIXED.has(itemId) ? FIXED.get(itemId) : NO_TRAITS)", 'NO_TRAITS']] },
  { name: 'the settle never plays a worn Trait', case: 'trait', edits: [['src/core/hunt/trait-rules.js',
    '  if (r && (r.offense.length || r.defense.length || r.heal.length || r.party.length || r.acts)) u.traitRules = r;', '  if (false) u.traitRules = r;']] },
  /* THE LAB COUNTING IT drifting back: the runner handing the piece kits alone (the Tower weapon measured bare), a weapon piece worn beside it */
  { name: 'the Lab hands a hero its pieces\' Traits only', case: 'lab-trait', also: LAB_TREES, edits: [['tools/balance-sim/cell.mjs',
    '        if (worn.some(Boolean)) opts.traits = (role, i) => worn[i];', '        if (Array.isArray(cell.traitsBySeat)) opts.traits = (role, i) => cell.traitsBySeat[i] || null;']] },
  { name: 'the Lab wears a weapon piece\'s Traits beside a named weapon', case: 'lab-trait', also: LAB_TREES, edits: [['tools/balance-sim/worn-traits.mjs',
    'room[slot] = equips.filter((e) => !named.has(e)).length * perPiece;', 'room[slot] = equips.length * perPiece;']] },
];

const R = makeReport('hunt-core/tower-weapons-play');
const load = async (root) => {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  return { P: await loadPlay(root), X: { root, C: await imp('src/core/combat.js'), MB: await imp('src/core/member.js'), XP: await imp('src/core/xp.js'),
    CH: await imp('src/data/chests.js'), GT: await imp('src/data/gear-tiers.js'), G: await imp('src/data/hunt-grounds.js'),
    GS: await imp('src/data/gear-steps.js'), TW: await imp('src/data/tower.js'), DG: await imp('src/data/danger.js'),
    ITEMS: (await imp('src/data/items.js')).ITEMS, MONSTERS: (await imp('src/data/monsters.js')).MONSTERS } };
};
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
const home = await load(ROOT);
for (const [cn, fn] of Object.entries(cases).filter(([k]) => !ONLY || ONLY.includes(k))) {
  let why = null;
  try { why = await fn(home.P, home.X); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
casesDone(R);
const PICKED = mutants.filter((m) => !ONLY || ONLY.includes(m.case));
for (const mu of PICKED) {
  const p = plant(mu.edits, [...PLAY_TREES, 'tests/hunt-core/fixtures', ...(mu.also || [])]);
  try {
    let why = null;
    try { const m = await load(p.root); why = await cases[mu.case](m.P, m.X); } catch (e) { why = 'threw ' + e.message; }
    R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
    if (why && process.argv.includes('--verbose')) console.log('  caught: ' + mu.name + ' -> ' + why);
  } finally { p.done(); }
}
if (!R.fails.length) console.log('  ' + (ONLY ? ONLY.length : Object.keys(cases).length) + ' cases, ' + PICKED.length + ' mutants caught');
R.finish();
