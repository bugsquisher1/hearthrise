#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/character-sheet-core.mjs — THE CHARACTER SHEET'S ENGINE HALF, PURE.
//
//   node tests/character-sheet-core.mjs           the rules
//   node tests/character-sheet-core.mjs --mutate  every planted defect must turn a NAMED rule RED; a throw, a copy that cannot load,
//                                                 a `fixture:` line or a line with no CS id is HARNESS, never a catch
//                                                 (tests/_mutant-verdict.mjs)
//
// mutant-anchors: src/shell/windows/hunt-log.js src/data/text/character.js src/core/progression.js src/core/hunt/amount.js supabase/functions/hr-accrue/character-sheet.js supabase/migrations/2026-10-25-character-sheet.sql supabase/migrations/2026-10-27-core-bodies.sql
//
//   CS-X1 ONE XP FORMULA: grantXp pays exactly base × (1 + all + combat on a
//         combat skill) with the parts xpMultiplierParts answers, and the sheet's
//         experience bonuses are those same parts (the lasting perks, the buff
//         layer, combat). Gear XP bonuses went with the core rebuild (no xpB).
//   CS-I1 THE SHEET READS ONLY WHAT ITS FINGERPRINT COVERS: every envelope path
//         characterSheetOf reads is a SHEET_INPUTS path, and SHEET_INPUTS names
//         exactly the parts hr_character_sheet_inputs fingerprints
//   CS-M1 THE ARMOUR LINES ARE THE FIGHT'S (ruling K7): the sheet's dodge, absorb and ward
//         are mitigation.js's profile for the worn set at the character's own Level, the
//         one the settle writes on the hero's unit
//   CS-D1 THE DEFENSE NUMBER takes a shield and no armor, and the Character window's tooltip says so
//   CS-B1 THE BESTIARY ROW counts what the Book counts (the creatures of open grounds, this hero's own kills), and every window that asked
//         while the log was on its way is drawn again with it
//   CS-H1 THE HIT CHANCE IS AGAINST A MONSTER OF THE HERO'S LEVEL (the to-hit ratio, src/data/to-hit.js): the
//         engine's own roll on a regular of its Level as the formula writes one (a foe with no evasion is the rail)
//   CS-G1 THE DAMAGE IS A HUNTING GROUND'S BLOW (2026-12-23: it read the old formula's 1 to 44 for a hero who lands 14 on average): for every
//         weapon type, in plain gear and with better armor, jewelry, Temper, a Catacombs helmet, ammo and a meal, `damage` is the least
//         and the most amount.js blowAmount lands at a monster with no armor on a ground built for the hero's Level, and every one of
//         those pieces moves it
//   CS-G2 ...AND `damage_halls` IS THE OLD CHAIN'S (the halls, the Tower, the Catacombs): the most damage.js hurt lands there off the
//         scale from the top of the hero's old roll, Temper and the helmet counted
//   CS-G3 TEMPER IS IN THE PROTECTIONS: seated ranks raise both, as a hunt reads them
//   CS-G4 THE PROTECTIONS ARE THE BLOWS' (2026-12-25: gear counted twice on a ground and the sheet's once): what armor keeps off a blow on a
//         ground, physical and elemental, is what the two lines say it keeps
//   CS-V1 THE ENGINE VERSION RIDES EVERY PUT: runSheet hands the put the
//         deployed payload hash (payload-hash.js), and the stamp the server
//         keeps is md5(inputs || ':' || engine) (hr_character_sheet_stamp)
// Mutants are planted into a temp copy of src/ and supabase/ (never the tree).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { ROOT } from './_client-harness.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';

const SHEET = 'supabase/functions/hr-accrue/character-sheet.js';
const AMOUNT = 'src/core/hunt/amount.js';
const MIG = 'supabase/migrations/2026-10-25-character-sheet.sql';
/* hr_character_sheet_inputs and hr_character_sheet_view are RESTATED by the core rebuild (Level XP replaces the
   combat style in the fingerprint): the body that runs is read, and mutated, there. */
const BODIES = 'supabase/migrations/2026-10-27-core-bodies.sql';

/* Every envelope path read through `o`, recorded as dotted paths. */
function recorder(o, seen, path = '') {
  return new Proxy(o, {
    get(t, k) {
      if (typeof k !== 'string') return t[k];
      const p = path ? path + '.' + k : k;
      if (path === '' || path === 'state') seen.add(p);
      const v = t[k];
      return v && typeof v === 'object' && path === '' && k === 'state' ? recorder(v, seen, p) : v;
    },
    has(t, k) { if (typeof k === 'string' && (path === '' || path === 'state')) seen.add(path ? path + '.' + k : k); return k in t; },
  });
}

async function rules(root) {
  const fails = [];
  const imp = (p) => import(pathToFileURL(join(root, p)).href);
  const P = await imp('src/core/progression.js');
  const S = await imp(SHEET);
  const AC = await imp('src/core/member.js');   // the bonus chain (moved from accrual.js, option B)
  const H = await imp('supabase/functions/hr-accrue/payload-hash.js');
  // CS-X1
  const cases = [{ allXP: 0, combatXP: 0 }, { allXP: 0.05, combatXP: 0.1 }, { allXP: 0.31, combatXP: 0 }, { allXP: 0, combatXP: 0.25 }];
  for (const c of cases) {
    const bonus = (k) => (k === 'allXP' ? c.allXP : k === 'combatXP' ? c.combatXP : 0);
    const parts = P.xpMultiplierParts(bonus);
    if (parts.all !== c.allXP || parts.combat !== c.combatXP) fails.push('CS-X1 xpMultiplierParts answered ' + JSON.stringify(parts) + ' for ' + JSON.stringify(c));
    for (const skill of ['melee', 'woodcutting']) {
      const st = { skills: {}, xpFrac: {} };
      const r = P.grantXp(st, skill, 1000, { bonus, authored: true });
      const want = Math.floor(1000 * (1 + parts.all + (skill === 'melee' ? parts.combat : 0)) + 1e-9);
      if (r.gain !== want) fails.push('CS-X1 grantXp paid ' + r.gain + ' ' + skill + ' XP, the parts say ' + want + ' (' + JSON.stringify(c) + ')');
    }
  }
  const perks = { ok: true, rooms: {}, plots: {}, propertyTier: 0, unlockedRecipes: {}, renownAllXp: 0.03, clanPerks: {}, castle: null };
  /* A live +10% combat-XP food buff, so the combat part is not zero (a sheet that folded it into perks shows). */
  const buffs = [{ type: 'combat_xp', magnitude: 10, from: new Date(Date.now() - 60000).toISOString(), until: new Date(Date.now() + 3600000).toISOString() }];
  /* Level 10's Level XP on the shipped curve (never a typed total: the curve is data, lane/b-level-curve) */
  const L10_XP = (await imp('src/core/xp.js')).charXpForLevel(10);
  const env = { ok: true, state: { level_xp: L10_XP }, skills: { melee: { xp: 4700, level: 20 } }, equipment: { cape: 'dawnlit_mantle' }, buffs };
  const sh = S.characterSheetOf(env, perks, Date.now());
  const lasting = P.xpMultiplierParts(AC.bonusFor(perks, null));
  if (Math.abs(sh.xp.perks - lasting.all) > 1e-4 || !(sh.xp.combat > 0.09) || sh.xp.buffs !== 0 || 'gear' in sh.xp) fails.push('CS-X1 the sheet\'s XP parts ' + JSON.stringify(sh.xp) + ' are not grantXp\'s (' + JSON.stringify(lasting) + ')');
  if (sh.level !== 10) fails.push('CS-X1 the sheet reads Level ' + sh.level + ' off ' + L10_XP + ' Level XP, not 10');
  // CS-M1
  const armoured = Object.assign({}, env, { state: { level_xp: L10_XP }, equipment: { helmet: 'bronze_helm', body: 'leather_body', belt: 'apprentice_belt' } });
  const sm = S.characterSheetOf(armoured, perks, Date.now());
  const MIT = await imp('src/core/mitigation.js');
  const { ITEMS } = await imp('src/data/items.js');
  const want = MIT.mitigationFor(armoured.equipment, ITEMS, 10);
  if (!(want.dodgePm > 0 && want.absorbPm > 0 && want.ward > 0)) fails.push('CS-M1 fixture: the mixed set ' + JSON.stringify(want) + ' does not use every line');
  if (sm.dodge_pct !== want.dodgePm / 10 || sm.absorb_pct !== want.absorbPm / 10 || sm.ward !== want.ward) {
    fails.push('CS-M1 the sheet shows dodge ' + sm.dodge_pct + '% absorb ' + sm.absorb_pct + '% ward ' + sm.ward + ', the settle fights at ' + JSON.stringify(want) + ' (Level 10)');
  }
  // CS-D1 THE DEFENSE NUMBER: a shield adds to it and armor does not, and the tooltip of the Character window says so (town review T61)
  const defOf = (equipment) => S.characterSheetOf(Object.assign({}, env, { equipment }), perks, Date.now()).defence;
  const bare = defOf({}), plate = defOf({ helmet: 'bronze_helm', body: 'mithril_platebody' }), shield = defOf({ offhand: 'ironbound_shield' });
  if (plate !== bare || !(shield > bare)) fails.push('CS-D1 Defense reads ' + bare + ' bare, ' + plate + ' in plate and ' + shield + ' with a shield: the Character window\'s tooltip says only a shield adds to it');
  const tip = (await imp('src/data/text/character.js')).CHARACTER_TEXT.tip_defense;
  if (!/shield/i.test(tip) || !/armor counts toward physical and elemental protection/i.test(tip)) fails.push('CS-D1 the Defense tooltip reads: ' + tip);
  // CS-B1 THE BESTIARY ROW: the Book's count for this hero, not the server's pair (4/104 beside the Book's 3/99, town review T71)
  {
    const { bestiaryOf } = await imp('src/shell/windows/hunt-log.js'), { LISTS } = await imp('src/shell/windows/book-iron/model.js');
    const cs = { slot: 1, read: (k) => (k === 'character_sheet' ? { bestiary: { slain: 4, total: 104 } } : null) }, drawn = [];
    const kills = { 0: { carrion_crow: 7 }, 1: { gray_wolf: 9, carrion_crow: 1, walking_vine: 0, lord_krell: 4 } };
    const ctx = { character: cs, account: { server: { rpc: async () => ({ ok: true, body: { ok: true, kills, found: {} } }) } } };
    const first = bestiaryOf(ctx, () => drawn.push('first')), pages = LISTS.bestiary().length;
    bestiaryOf(ctx, () => drawn.push('second'));
    await new Promise((r) => { setTimeout(r, 5); });
    const now = bestiaryOf(ctx, () => {});
    if (!first || first.slain !== null) fails.push('CS-B1 before the server answered the row says ' + JSON.stringify(first));
    if (!now || now.slain !== 2 || now.total !== pages) fails.push('CS-B1 the row says ' + JSON.stringify(now) + ', the Book 2 of ' + pages);
    if (drawn.join() !== 'first,second') fails.push('CS-B1 the answer drew ' + (drawn.join() || 'nobody') + ' again, both windows asked');
  }
  // CS-H1 THE HIT CHANCE IS AGAINST A MONSTER OF THE HERO'S LEVEL (the to-hit ratio, src/data/to-hit.js): the engine's own roll against a
  // regular of its Level as the formula writes one; a hero whose Melee is the reference hero's at that Level reads the formula's 85%.
  {
    const TH = await imp('src/data/to-hit.js'), { STAT_FORMULA } = await imp('src/data/balance-sheet.js'), XP = await imp('src/core/xp.js');
    const C = await imp('src/core/combat.js');
    const L = 40, ref = TH.refHeroAt(L), items = (await imp('src/data/items.js')).ITEMS;
    const career = Object.assign({}, env, { state: { level_xp: XP.charXpForLevel(L) }, skills: { melee: { xp: XP.skillXpForLevel('melee', Math.round(ref.main)) } }, equipment: {} });
    const sc = S.characterSheetOf(career, perks, Date.now());
    const want = C.playerCombatRolls({ evasion: TH.evasionFor(STAT_FORMULA.heroHit, L) }, { equipment: {}, items, skills: { melee: XP.skillXpForLevel('melee', Math.round(ref.main)) } }).accuracy;
    if (sc.accuracy_pct !== Math.round(want * 1000) / 10) fails.push('CS-H1 a Level ' + L + ' hero reads ' + sc.accuracy_pct + '% hit chance, its roll on a regular of its Level is ' + want);
    if (!(sc.accuracy_pct > 70 && sc.accuracy_pct < 90)) fails.push('CS-H1 a Level ' + L + ' hero with the career Melee and no gear reads ' + sc.accuracy_pct + '% (a same-Level regular: about 80-85%)');
  }
  // CS-G1, CS-G2, CS-G3
  {
    const A = await imp('src/core/hunt/amount.js'), DM = await imp('src/core/hunt/damage.js'), D = await imp('src/data/danger.js'), XP = await imp('src/core/xp.js'), C = await imp('src/core/combat.js');
    /* a ground built for one Level in that Level's gear: the reference sits at the hero's own Level, as the sheet's does */
    const G = Object.keys(D.DANGER_GROUNDS).find((id) => { const g = D.DANGER_GROUNDS[id]; return g.refLevel >= 120 && g.gearLevel === g.refLevel; });   // (deep enough that 2% is a whole point)
    if (!G) fails.push('CS-G1 fixture: no ground is built for its own gear\'s Level');
    const L = D.DANGER_GROUNDS[G].refLevel, skills = Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, { xp: XP.skillXpForLevel(k, L) }]));
    const instOn = (risk) => ({ world: { risk, units: [] }, ground: { id: G }, monsters: { still: {} }, tier: null });
    const mon = () => ({ side: 'mon', id: 2, kind: 'still', alive: true, hp: 1e6, statuses: [] });
    const at = (equipment, o = {}) => {
      const p = { ...perks, ...(o.temper ? { temperSteps: o.temper } : {}) }, e = { ok: true, state: { level_xp: XP.charXpForLevel(L) }, skills, equipment, buffs: o.buffs || [] };
      const lo = AC.loadoutOf(equipment, ITEMS), bonus = AC.bonusFor(p, AC.liveBuffHost(() => o.live || []));
      const snap = AC.heroSnapshot({ skills: Object.fromEntries(Object.entries(skills).map(([k, v]) => [k, v.xp])), levelXp: XP.charXpForLevel(L) }, { eq: lo.eq, equipment, items: ITEMS, bonus, setBonus: lo.setBonus, profile: lo.profile, temperSteps: o.temper || null });
      const hero = { ...snap, side: 'hero', id: 1, alive: true, heroLv: L };
      const lands = (pick) => A.blowAmount(instOn('steady'), { source: hero, target: mon(), mean: (DM.PIPE_TOP + 1) / 2, el: 1000, critMult: C.COMBAT_BALANCE.critMult, rng: { int: pick, chance: () => false } });   // (the sheet's Damage is a hit that is not critical)
      const hall = (n) => DM.hurt(instOn(''), mon(), n, hero, null, { id: 'basic' }, { chance: () => true, int: (a) => a }).dmg;
      return { s: S.characterSheetOf(e, p, Date.now()), low: lands((a) => a), high: lands((a, b) => b), hall: hall(snap.maxHit) };
    };
    /* the line's tip says "Monster armor can reduce it by up to 50%" (src/data/text/character.js about_damage) */
    const MR = await imp('src/data/monster-roles.js'), armors = Object.values(MR.MONSTER_ROLES).map((r) => r.armor || 0);
    if (Math.max(...armors) !== 0.5) fails.push('CS-G1 a monster role takes off ' + Math.max(...armors) + ' of a blow, the Damage tip says up to 50%');
    const check = (what, r) => {
      if (r.s.damage.min !== r.low || r.s.damage.max !== r.high) fails.push('CS-G1 ' + what + ' reads ' + r.s.damage.min + '-' + r.s.damage.max + ' Damage, its blows on ' + G + ' land ' + r.low + '-' + r.high);
      if (!r.s.damage_halls || r.s.damage_halls.min !== 1 || r.s.damage_halls.max !== r.hall) fails.push('CS-G2 ' + what + ' reads ' + JSON.stringify(r.s.damage_halls) + ' in the halls, its top blow there lands ' + r.hall);
      return r;
    };
    const WEAPONS = ['dawn_sword', 'dawn_warhammer', 'dawn_hatchets', 'duskwood_bow', 'duskwood_crossbow', 'duskwood_wand', 'duskwood_staff'];
    const plain = {}; for (const w of WEAPONS) plain[w] = check('a Level ' + L + ' hero with ' + w, at({ weapon: w })).s;
    if (new Set(WEAPONS.map((w) => plain[w].damage.max)).size < 4) fails.push('CS-G1 fixture: the weapon types read alike: ' + JSON.stringify(WEAPONS.map((w) => plain[w].damage)));
    /* CS-G4: a monster's blow at the hero in its gear against the same blow at it with nothing on, off the engine */
    {
      const eq = { weapon: 'dawn_sword', helmet: 'dawn_helm', body: 'dawn_platebody', pants: 'dawn_platelegs', boots: 'dawn_boots' };
      const e = { ok: true, state: { level_xp: XP.charXpForLevel(L) }, skills, equipment: eq, buffs: [] }, s = S.characterSheetOf(e, perks, Date.now());
      const heroIn = (equipment) => {
        const lo = AC.loadoutOf(equipment, ITEMS);
        const snap = AC.heroSnapshot({ skills: Object.fromEntries(Object.entries(skills).map(([k, v]) => [k, v.xp])), levelXp: XP.charXpForLevel(L) }, { eq: lo.eq, equipment, items: ITEMS, bonus: AC.bonusFor(perks, null), setBonus: lo.setBonus, profile: lo.profile, temperSteps: null });
        return { ...snap, side: 'hero', id: 1, alive: true, heroLv: L };
      };
      for (const [line, ward] of [['physical_pct', false], ['elemental_pct', true]]) {
        const taken = (hero) => A.blowAmount(instOn('steady'), { source: mon(), target: hero, mean: 1e6, el: 1000, ward, critMult: 1, rng: { int: (a, b) => (a + b) / 2, chance: () => false } });
        const want = (1 - taken(heroIn(eq)) / taken(heroIn({ weapon: 'dawn_sword' }))) * 100, bare = S.characterSheetOf({ ...e, equipment: { weapon: 'dawn_sword' } }, perks, Date.now())[line];
        /* the sheet's line is against nothing on at all: the two sheets' own ratio is the engine's */
        const says = (1 - (100 - s[line]) / (100 - bare)) * 100;
        if (!(want > 5) || Math.abs(says - want) > 0.2) fails.push('CS-G4 the sheet\'s ' + line + ' says the armor keeps ' + says.toFixed(1) + '% off, the blows on ' + G + ' land ' + want.toFixed(1) + '% lower');
      }
    }
    const helm = Object.keys(ITEMS).filter((id) => ITEMS[id].mightPm > 0 && ITEMS[id].armourClass === 'plate').pop();
    const base = { weapon: 'dawn_sword', helmet: 'dawn_helm' }, one = at(base).s, meal = { type: 'damage', magnitude: 4, from: new Date(Date.now() - 60000).toISOString(), until: new Date(Date.now() + 3600000).toISOString() };
    const B = await imp('src/core/buffs.js'), live = B.buffQueueFromServer([meal], Date.now());
    const ranks = Object.fromEntries(['weapon', 'helmet', 'body', 'pants', 'boots', 'gloves', 'shield'].map((k) => [k, 5]));
    const more = { 'a whole armor set': [{ ...base, body: 'dawn_platebody', pants: 'dawn_platelegs', boots: 'dawn_boots', gloves: 'dawn_gauntlets', belt: 'dawn_belt' }], jewelry: [{ ...base, earrings: 'dawn_earrings', necklace: 'dawn_necklace', ring1: 'dawn_ring', ring2: 'dawn_ring' }],
      Temper: [{ ...base, body: 'dawn_platebody', pants: 'dawn_platelegs' }, { temper: ranks }], 'a Catacombs helmet': [{ ...base, helmet: helm }], 'a whetstone': [{ ...base, ammo: 'dawn_whetstone' }], 'a damage meal': [base, { buffs: [meal], live }] };
    for (const [what, [eq, o]] of Object.entries(more)) {
      if (Object.values(eq).some((id) => !ITEMS[id])) { fails.push('CS-G1 fixture: no such item in ' + JSON.stringify(eq)); continue; }
      const r = check('a hero with ' + what, at(eq, o)).s, was = o && o.temper ? at(eq).s : one;
      if (!(r.damage.min + r.damage.max > was.damage.min + was.damage.max)) fails.push('CS-G1 ' + what + ' does not move the Damage: ' + JSON.stringify(was.damage) + ' to ' + JSON.stringify(r.damage));
      if (o && o.temper && !(r.physical_pct > was.physical_pct && r.elemental_pct > was.elemental_pct)) fails.push('CS-G3 Temper leaves the Protections at ' + r.physical_pct + '% and ' + r.elemental_pct + '%');
      if (o && o.temper && !(r.damage_halls.max > was.damage_halls.max)) fails.push('CS-G2 Temper leaves the halls\' damage at ' + r.damage_halls.max);
    }
  }
  // CS-I1
  const seen = new Set();
  S.characterSheetOf(recorder(JSON.parse(JSON.stringify(env)), seen), perks, Date.now());
  const allowed = new Set(Object.values(S.SHEET_INPUTS).filter(Boolean));
  for (const p of allowed) if (p.includes('.')) allowed.add(p.split('.')[0]);
  for (const p of seen) if (!allowed.has(p)) fails.push('CS-I1 characterSheetOf reads `' + p + '`, which hr_character_sheet_inputs does not fingerprint');
  const sql = readFileSync(join(root, MIG), 'utf8').replace(/\r\n/g, '\n');
  const live = readFileSync(join(root, BODIES), 'utf8').replace(/\r\n/g, '\n');
  const at = live.toLowerCase().indexOf('create or replace function public.hr_character_sheet_inputs');
  const body = live.slice(at, live.indexOf('$function$;', at));
  const parts = [...body.matchAll(/^ {4}'([a-z_]+)', /gm)].map((m) => m[1]).sort();
  if (parts.join() !== Object.keys(S.SHEET_INPUTS).sort().join()) fails.push('CS-I1 hr_character_sheet_inputs fingerprints [' + parts.join(', ') + '], SHEET_INPUTS names [' + Object.keys(S.SHEET_INPUTS).sort().join(', ') + ']');
  // CS-V1
  const calls = [];
  const exec = async (text, params) => {
    calls.push({ text, params });
    if (/hr_rate_gate/.test(text)) return [{ allowed: true, state: env, perks, fp: 'f'.repeat(32), now: new Date().toISOString() }];
    return [{ state: env }];
  };
  await S.runSheet({ exec, user: '00000000-0000-4000-8000-000000000001', slot: 0, bucket: 'accrue' });
  const put = calls.find((c) => /hr_character_sheet_put/.test(c.text));
  if (!put || put.params[3] !== H.PAYLOAD_SHA256 || put.params[2] !== 'f'.repeat(32)) fails.push('CS-V1 the put was handed ' + JSON.stringify(put && put.params.slice(0, 4)) + ', not the fingerprint and the payload hash ' + H.PAYLOAD_SHA256);
  if (!/create or replace function public\.hr_character_sheet_stamp[\s\S]*?md5\(coalesce\(p_inputs, ''\) \|\| ':' \|\| coalesce\(p_version, ''\)\)/.test(sql)
      || !/public\.hr_character_sheet_stamp\(p_inputs, p_version\)/.test(sql)
      || !/v_cs\.engine_version = v_engine/.test(live)) fails.push('CS-V1 the server stamp is not md5(inputs:engine), or the view does not hold the sheet to the latest engine');
  return fails;
}

const MUTANTS = [
  ['the Bestiary row counts creatures with no page', 'src/shell/windows/hunt-log.js', 'MET = MET || Object.keys(MONSTERS).filter(isMet);', 'MET = MET || Object.keys(MONSTERS);'],
  ['only the first window that asked is drawn again', 'src/shell/windows/hunt-log.js', 'if (was.tell && !was.log) was.tell.push(repaint);', ''],
  ['the Defense tooltip counts armor', 'src/data/text/character.js', 'Defense from a shield, added to the Defense skill. Armor counts toward Physical and Elemental Protection.', 'Defense from armor and a shield, added to the Defense skill.'],
  ['grantXp drops the combat part', 'src/core/progression.js', 'const combat = COMBAT_XP_SKILLS.indexOf(skillId) >= 0 ? parts.combat : 0;', 'const combat = 0;'],
  ['the sheet prices its own XP split', SHEET, "perks: round(lasting.all, 4)", "perks: round(lasting.all + now.combat, 4)"],
  ['the sheet reads a key its fingerprint misses', SHEET, "  const equipment = combatWorn(isObj(env.equipment) ? env.equipment : {}, ITEMS);", "  const equipment = combatWorn(isObj(env.equipment) ? env.equipment : {}, ITEMS); void env.enchant;"],
  ['the fingerprint stops covering the buffs', BODIES, "    'buffs', coalesce((select jsonb_agg(jsonb_build_object('type', b.v->>'type',", "    'bufs', coalesce((select jsonb_agg(jsonb_build_object('type', b.v->>'type',"],
  ['the sheet prices armour at Level 1', SHEET, "heroSnapshot({ skills, levelXp }, {", "heroSnapshot({ skills }, {"],
  ['the sheet drops the ward', SHEET, "    ward: mit.ward,", "    ward: 0,"],
  ['the hit chance is priced against a foe with no evasion (every hero reads the rail)', SHEET, "const levelFoe = Object.freeze({ evasion: evasionFor(STAT_FORMULA.heroHit, vit.level) });", "const levelFoe = Object.freeze({});"],
  ['the Damage is the old formula again', SHEET, "    damage: blow.ground,", "    damage: { min: 1, max: snap.maxHit },"],
  ['the sheet leaves Temper out', SHEET, " temperSteps: (perkState && perkState.temperSteps) || null,", ""],
  ['the Damage folds the critical chance in again', AMOUNT, ").offense + (u.ammoSt || 0) + might;", ").offense + (u.ammoSt || 0) + might + int(u.critPm) / 10;"],
  ['the Damage forgets the ammo', AMOUNT, ").offense + (u.ammoSt || 0) + might;", ").offense + might;"],
  ['the Damage forgets the meal', AMOUNT, "clampLedger(heroRows(u, 'offense', {}, null, null), L).offense + (u.ammoSt", "(u.ammoSt"],
  ['the Damage counts the gear once', AMOUNT, "const steps = (offensePm(u) - 1000 * L) / 1000 + again +", "const steps = (offensePm(u) - 1000 * L) / 1000 +"],
  ['the Protections count the gear once', AMOUNT, "wardPm: 0 }, ward)) / 1000 + again;", "wardPm: 0 }, ward)) / 1000;"],
  ['the halls\' damage forgets Temper', AMOUNT, "ratioAt((u.temperPm ? u.temperPm.offense / 1000 : 0) + might)", "ratioAt(might)"],
  ['the put is handed a fixed engine version', SHEET, "const version = o.version || PAYLOAD_SHA256;", "const version = o.version || 'unpacked0';"],
  ['the view ignores the engine', BODIES, "    v_fresh := v_cs.engine_version = v_engine\n      and", "    v_fresh := true\n      and"],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await rules(ROOT);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'character-sheet-core: ' + fails.length + ' rule(s) RED' : 'character-sheet-core: one XP formula; the sheet reads only what its fingerprint covers; its damage is the fight\'s on hunting grounds and in the halls; every put carries the engine version');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(() => rules(ROOT));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (CS-n) that measured; a copy that cannot load, a run that throws, a `fixture:` line (the rule
     never measured) or a line with no rule id is HARNESS, never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser
     2026-11-20: this loop scored ANY fail line as the catch). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'cs-core-'));
    try {
      for (const d of ['src', 'supabase/functions', 'supabase/migrations']) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
      const text = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(dir, file), text.replace(from, to));
      console.log(report(name, await judge(() => rules(dir)), counts));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(exitOf(counts) ? 'character-sheet-core --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'character-sheet-core --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main();
