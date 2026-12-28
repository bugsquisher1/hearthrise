// tests/hunt-core/effect-readers.mjs — NO DEAD EFFECT FIELDS. Run by run-all.mjs.
//
// The class (2026-10-21): data rows promised effects nothing read. Nature's Wrath
// wrote `vulnUntil` that no damage read; Hunter's Mark's `bonusPct` (+20%) was shown
// to the player and never applied; bleed's `scalesWith` named a skill no caster
// passed. This guard fails when:
//   (1) a field on an ability row, ABILITY_RULES or a status row has no reader in
//       the engine (src/core, the hr-accrue edge), comments stripped; display-only
//       fields (DISPLAY) need a reader in the client instead;
//   (2) a unit field a core module PERSISTS (world-state composes them) is written
//       but never read anywhere outside world-state.js.
// A reader is `.field` not followed by a plain `=` (a compound `-=` reads).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plant, makeReport, ROOT } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

/* Fields a player reads, not the engine. */
const DISPLAY = Object.freeze({ ability: ['n'], status: ['name'] });
/* THE SUGGESTED TRIGGER (Tyler 2026-10-23, c21): fields that never act behind a slot; abilities.js suggestedTrigger reads
   them into the conditions a role's default slot and a player's new slot start with, WRITTEN on the slot. Their reader
   is that function (the data copy under test), not the engine. */
const SUGGEST = Object.freeze({ ability: ['whenBelowPct', 'minHurt', 'trigger'], ABILITY_RULES: ['areaMin'] });
const suggestText = (root) => {
  const src = readFileSync(join(root, 'src/data/abilities.js'), 'utf8');
  const at = src.indexOf('export function suggestedTrigger(');
  return at < 0 ? '' : strip(src.slice(at, src.indexOf('\n}\n', at) + 2));
};
/* THE VERSION LADDER AND THE SKILL (Tyler 2026-10-23; lane b-spell-content): a rune spell's `versions`, and a universal row's
   `universal` and `skill`, are read by abilities.js versionOf / abilitySkill (the data copy under test), which the engine calls
   for every cast (src/core/hunt/abilities.js firstUsable, skillLevel). Their reader is those functions, and the engine must call
   each. (`lvPm` is retired by the spell rule, lane/c-spell-rule 2026-11-21: abilities.js validate refuses it.) */
const VERSIONED = Object.freeze({ ability: ['versions', 'universal', 'skill'] });
const versionText = (root) => {
  const src = readFileSync(join(root, 'src/data/abilities.js'), 'utf8');
  const at = src.indexOf('export function versionOf('), end = src.indexOf('\n}\n', at) + 2;
  const sk = src.indexOf('export const abilitySkill = ');
  /* a row's OWN skill (lane/d-fists-phase1): ownHitSkill reads `universal` and `skill` for the skill a strike's hits train (hunt-rewards.js) */
  const own = src.indexOf('export const ownHitSkill = ');
  return at < 0 || end < 2 || sk < 0 || own < 0 ? '' : strip(src.slice(at, end) + '\n' + src.slice(sk, src.indexOf('\n', sk)) + '\n' + src.slice(own, src.indexOf('\n', own)));
};
/* THE SPELL RULE'S NUMBERS (lane/c-spell-rule, Tyler 2026-11-21, 21-5 and 32-4): a heal's `healPm` (or Mend's `healHpPm`) and a shell's
   `shieldPm` are read by abilities.js castAmount (the data copy under test), which the engine calls for every heal and shell (and every
   self-shield's recast check: src/core/hunt/abilities.js effect, landsShield). Its reader is that function, and the engine must call it. */
const AMOUNTED = Object.freeze({ ability: ['hitPm', 'healPm', 'shieldPm', 'healHpPm', 'base'] });
const amountText = (root) => {
  const src = readFileSync(join(root, 'src/data/abilities.js'), 'utf8');
  /* hitRange (the beginner's floor of a hit) and castAmount (every number a cast lands) stand one after the other */
  /* (and blowShare, the share a hit rolls from, which hitRange calls: it reads hitPm) */
  const at = src.indexOf('export function hitRange('), ca = src.indexOf('export function castAmount('), bs = src.indexOf('export function blowShare(');
  const fns = ['export const landsBlow = ', 'export const heals = ', 'export const shells = '].map((k) => { const i = src.indexOf(k); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); });
  const body = (i) => src.slice(i, src.indexOf('\n}\n', i) + 2);
  return at < 0 || ca < 0 || bs < 0 ? '' : strip(body(at) + '\n' + body(ca) + '\n' + body(bs) + '\n' + fns.join('\n'));
};
/* THE DISCIPLINE LISTS (roadmap p15, lane b-spell-roles; each weapon type its own abilities, 2026-12-23): a row's `disciplines`, and the shared
   move it `takes` over from, are read by abilities.js moveOf and movesNamed (the data copy under test), which the engine calls for every hero's
   bar (src/core/hunt-spawn.js heroSetup). */
const LISTED = Object.freeze({ ability: ['disciplines', 'takes'] });
/* ONE OF A PAIR (the late abilities, 2026-12-23): a row's `pair` is read by abilities.js pairOf, which the engine asks for every slot of a bar
   (conditions.js placeBar: it plays the first of the two). */
const PAIRS = Object.freeze({ ability: ['pair'] });
const fnText = (src, head, end) => { const at = src.indexOf(head); return at < 0 ? '' : strip(src.slice(at, src.indexOf(end, at) + end.length)); };
const listText = (root) => {
  const src = readFileSync(join(root, 'src/data/abilities.js'), 'utf8');
  return fnText(src, 'export const movesNamed = ', '\n') + '\n' + fnText(src, 'export function moveOf(', '\n}\n');
};
/* THE COUNTERS (owner 2026-12-23): a row's `counter` is read by abilities.js countersOf, which the catalogue's own rule calls (checks/abilities.js validate:
   one Counter a weapon type, two for the Wand). The bosses' attacks name them (src/data/foe-attacks.js, with the boss work). */
const COUNTED = Object.freeze({ ability: ['counter'] });
const countText = (root) => {
  const src = strip(readFileSync(join(root, 'src/data/abilities.js'), 'utf8'));
  return strip(readFileSync(join(root, 'src/data/checks/abilities.js'), 'utf8')).includes('countersOf(d).filter(') ? fnText(src, 'export const countersOf = ', '\n') : '';
};
/* THE AREA SHAPE AND THE BLOW'S SHARE (lane/b-area-engine, Tyler 2026-11-08): a line's `len`, a ring's `r` and the 3x3's
   side (ABILITY_RULES.areaSide) are read by abilities.js areaSpec, a hitPm row's low end (hitLowPm) by blowShare (the data
   copy under test), which the engine calls for every area cast and count and every hitPm hit (src/core/hunt/abilities.js,
   conditions.js). Their reader is those functions, and the engine must call both. */
const SHAPED = Object.freeze({ ability: ['len', 'r', 'side'], ABILITY_RULES: ['areaSide', 'hitLowPm'] });
const shapeText = (root) => {
  const src = readFileSync(join(root, 'src/data/abilities.js'), 'utf8');
  const fn = (name) => { const at = src.indexOf('export function ' + name + '('); return at < 0 ? '' : strip(src.slice(at, src.indexOf('\n}\n', at) + 2)); };
  return fn('areaSpec') + '\n' + fn('blowShare');
};
/* THE PARTY RULE (lane/d-elements-6b-rulings, the designer 2026-11-20): a row's `party` (true, or the roles it binds: Brand and Reave on
   the tank) is read by abilities.js partyOnly (the data copy under test), which the engine calls for every cast it tests
   (src/core/hunt/abilities.js firstUsable) and the bar for its words. Its reader is that function, and the engine must call it. */
const PARTIED = Object.freeze({ ability: ['party'] });
const partyText = (root) => {
  const src = readFileSync(join(root, 'src/data/abilities.js'), 'utf8');
  const at = src.indexOf('export const partyOnly = ');
  return at < 0 ? '' : strip(src.slice(at, src.indexOf('\n', at)));
};
/* A FLAG READ BY ITS NAME (Slip Away's `unseen`): status-effects.js hasEffect(unit, '<flag>') is its reader, called in the engine (monster-roles.js reachPick, targeting.js peel). */
const FLAGGED = Object.freeze({ status: ['unseen'] });
const flagRead = (text, k) => new RegExp("\\bhasEffect\\(\\w+, '" + k + "'\\)").test(text);
const ENGINE_DIRS = ['src/core', 'supabase/functions/hr-accrue'];
const CLIENT_DIRS = ['src/shell', 'src/hunt-view', 'src/session'];
/* THE BAR'S VOCABULARY (lane/e2-e3-statuses): a status's `hidden` keeps it out of the effects a player may name and the server's
   catalogue (1061-bar-metrics). Its reader is src/data/condition-metrics.js (EFFECT_IDS, the stacks subjects), the copy under test,
   which the bar editor imports: the engine reads a hidden row like any other. */
const CATALOGUED = Object.freeze({ status: ['hidden'] });
const catalogueText = (root) => strip(readFileSync(join(root, 'src/data/condition-metrics.js'), 'utf8'));

const walk = (root, d) => {
  const out = [];
  let names = [];
  try { names = readdirSync(join(root, d)); } catch { return out; }
  for (const n of names) {
    const p = join(root, d, n);
    if (statSync(p).isDirectory()) out.push(...walk(root, join(d, n)));
    else if (/\.(js|mjs|ts)$/.test(n)) out.push(p);
  }
  return out;
};
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const textOf = (root, dirs, skip) => dirs.flatMap((d) => walk(root, d))
  .filter((p) => !(skip && skip.test(relative(root, p).replace(/\\/g, '/'))))
  .map((p) => strip(readFileSync(p, 'utf8'))).join('\n');
const reads = (text, key) => new RegExp('\\.' + key + '\\b(?!\\s*=[^=])').test(text);

async function load(root) {
  const v = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + v);
  const M = { root, AD: await imp('src/data/abilities.js'), ST: await imp('src/data/statuses.js'), mods: [] };
  for (const n of ['movement', 'targeting', 'roles', 'pull-cycle', 'damage', 'monster-spells', 'abilities', 'status', 'consumables', 'xp-share', 'conditions']) {
    M.mods.push([n, await imp('src/core/hunt/' + n + '.js')]);
  }
  return M;
}

const cases = {
  'every-row-field-has-a-reader': (M) => {
    /* The engine copy under test (a planted root has src/core + src/data; the edge is read from the repo). */
    const engine = textOf(M.root, ['src/core'], null) + '\n' + textOf(ROOT, ['supabase/functions/hr-accrue'], null);
    const client = textOf(ROOT, CLIENT_DIRS, null);
    /* A condition that asks whether a monster holds a boost (conditions.js enemy_raised) is no reader of the boost: something must apply it.
       Nor are Boss Trials' two files, whose boards carry a `blowPm` of their own (data/trials.js) */
    const applied = textOf(M.root, ['src/core'], /src\/core\/(hunt\/(conditions|trial-rows)|arena\/trial)\.js$/) + '\n' + textOf(ROOT, ['supabase/functions/hr-accrue'], null);
    const suggest = suggestText(M.root);
    const versioned = versionText(M.root);
    const calls = /\bversionOf\(/.test(engine) && /\babilitySkill\(/.test(engine) && /\bownHitSkill\(/.test(engine);
    const amounted = amountText(M.root), amounts = /\bcastAmount\(/.test(engine) && /\bhitRange\(blow, row\)/.test(engine);
    const listed = listText(M.root), lists = /\bmoveOf\(discipline\b/.test(strip(readFileSync(join(M.root, 'src/core/hunt-spawn.js'), 'utf8')));
    const counted = countText(M.root), paired = fnText(readFileSync(join(M.root, 'src/data/abilities.js'), 'utf8'), 'export const pairOf = ', '\n');
    /* (the engine rolls every hit through hitRange(blow, row): another caller, the sentry turret or the big arrow's aim, is no hit, which calls blowShare: the share's reader) */
    const shaped = shapeText(M.root), shapes = /\bareaSpec\(/.test(engine) && /\bhitRange\(blow, row\)/.test(engine);
    const partied = partyText(M.root), parties = /\bpartyOnly\(/.test(engine);
    const dead = [];
    const check = (kind, keys, display, suggested) => {
      for (const k of keys) {
        if (k === 'id') continue;
        const ok = display.includes(k) ? reads(client, k) : (suggested || []).includes(k) ? reads(suggest, k)
          : (CATALOGUED[kind] || []).includes(k) ? reads(catalogueText(M.root), k)
          : (VERSIONED[kind] || []).includes(k) ? reads(versioned, k) && calls
            : (LISTED[kind] || []).includes(k) ? reads(listed, k) && lists
            : (COUNTED[kind] || []).includes(k) ? reads(counted, k)
            : (FLAGGED[kind] || []).includes(k) ? flagRead(engine, k)
            : (PAIRS[kind] || []).includes(k) ? reads(paired, k) && /\bpairOf\(/.test(engine)
              : (SHAPED[kind] || []).includes(k) ? reads(shaped, k) && shapes
                : (PARTIED[kind] || []).includes(k) ? reads(partied, k) && parties
                  : (AMOUNTED[kind] || []).includes(k) ? reads(amounted, k) && amounts : reads(kind === 'status' ? applied : engine, k);
        if (!ok) dead.push(kind + '.' + k);
      }
    };
    check('ability', [...new Set(Object.values(M.AD.ABILITIES).flatMap((r) => Object.keys(r)))], DISPLAY.ability, SUGGEST.ability);
    check('ABILITY_RULES', Object.keys(M.AD.ABILITY_RULES), [], SUGGEST.ABILITY_RULES);
    check('status', [...new Set(Object.values(M.ST.STATUSES).flatMap((r) => Object.keys(r)))], DISPLAY.status);
    return dead.length ? 'written, never read: ' + dead.join(', ') : null;
  },
  'every-persisted-unit-field-is-read': (M) => {
    /* The PERSISTED declarations themselves are not readers; a field named by a string key
       (consumables.js OT_KEY: u[OT_KEY[stat]]) is. */
    const all = (textOf(M.root, ['src/core'], /src\/core\/hunt\/world-state\.js$/) + '\n'
      + textOf(ROOT, ['supabase/functions/hr-accrue', 'src/hunt-view', 'src/shell'], null))
      .replace(/export const PERSISTED = Object\.freeze\(\{[\s\S]*?\n\}\);/g, '');
    const keyed = (f) => new RegExp('[\'"]' + f + '[\'"]').test(all);
    const dead = [];
    for (const [n, mod] of M.mods) for (const [field] of (mod.PERSISTED && mod.PERSISTED.unit) || []) if (!reads(all, field) && !keyed(field)) dead.push(n + ':' + field);
    return dead.length ? 'persisted, never read: ' + dead.join(', ') : null;
  },
};

const mutants = [
  { name: '[spell-roles] heroSetup stops reading the discipline lists', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt-spawn.js', '(id) => learnedMove(moveOf(discipline, id), steps)', '(id) => id']] },
  { name: '[weapon abilities] no rule counts the Counters', case: 'every-row-field-has-a-reader',
    edits: [['src/data/checks/abilities.js', '&& countersOf(d).filter((id) => !rows[id].pair).length !==', '&& 0 !==']] },
  { name: '[late abilities] a bar plays both of a pair (nothing asks pairOf)', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt/conditions.js', "const p = s.action.type === 'ability' ? pairOf(s.action.id) : null;", 'const p = null;']] },
  { name: '[late abilities] no blow reads that a tick goes through armor', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt/status.js', '...(row.pierces ? { pierces: true } : {})', '...{}'], ['src/core/hunt/ultimates.js', '...(STATUSES[id].pierces ? { pierces: true } : {})', '...{}'], ['src/core/hunt/damage.js', 'ability.pierces === true', 'false']] },
  { name: '[late abilities] no monster reads that a hero slipped away', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt/monster-roles.js', "hasEffect(h, 'unseen')", 'false'], ['src/core/hunt/targeting.js', " || hasEffect(hero, 'unseen')", '']] },
  { name: 'a row promises a field nothing reads', case: 'every-row-field-has-a-reader',
    edits: [['src/data/abilities.js', "target: 'mark',\n    bonusPct: 20, durMs: 8000 }),", "target: 'mark',\n    bonusPct: 20, durMs: 8000, slowPct: 30 }),"]] },
  { name: 'the mark bonus is never applied', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt/abilities.js', 't.markPm = row.bonusPct * 10;', 't.markPm = 200;']] },
  /* the bleed's share of the caster's blow (statuses.js blowPm, the spell rule) is read by status.js stackScale, and by the blade that lays it again (damage.js edgeOf) */
  { name: 'bleed stops reading its share of the blow', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt/status.js', '  return Math.max(row.tierPermille[tier - 1], Math.floor((hit * row.blowPm * row.tierPermille[tier - 1]) / 1000));', '  return Math.max(row.tierPermille[tier - 1], Math.floor((hit * 33 * row.tierPermille[tier - 1]) / 1000));'],
      ['src/core/hunt/damage.js', 'top * row.blowPm * pm - st.scale', 'top * 33 * pm - st.scale'], ['src/core/hunt/damage.js', 'top * row.blowPm * row.tierPermille[best]', 'top * 33 * row.tierPermille[best]']] },
  { name: '[spell rule] the engine stops asking castAmount (a heal row promises a share the engine never lands)', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt/abilities.js', '    const a = /** @type {{ hit?: number[], heal?: number, shield?: number }} */ (castAmount(row, blow, u.maxHp, pm) || {});', '    const a = /** @type {{ hit?: number[], heal?: number, shield?: number }} */ ({ heal: 10, shield: 10 });'],
      ['src/core/hunt/abilities.js', "const landsShield = (u, row, pm, inst) => {\n  const a = castAmount(row, unitOf(inst, u), u && u.maxHp, pm);", "const landsShield = () => 10;\nconst unusedShield = (u, row, pm, inst) => {\n  const a = null && unitOf(inst, u);"]] },
  { name: '[spell rule] castAmount stops reading healPm', case: 'every-row-field-has-a-reader',
    edits: [['src/data/abilities.js', '  if (Number.isInteger(row.healPm)) return { heal: at(floored(of(maxHit, row.healPm))) };', '  if (row.target === \'ally\' || row.target === \'party\') return { heal: at(floored(of(maxHit, 3000))) };'],
      /* (and the heal predicate beside it: a row's healPm is dead only when neither reads it) */
      ['src/data/abilities.js', 'export const heals = (row) => !!row && (Number.isInteger(row.healPm) || Number.isInteger(row.healHpPm));', 'export const heals = (row) => !!row && (row.target === \'ally\' || Number.isInteger(row.healHpPm));']] },
  { name: 'the suggested trigger stops reading the heal thresholds (a row promises a trigger no slot starts with)', case: 'every-row-field-has-a-reader',
    edits: [['src/data/abilities.js', "  if (row.target === 'self') return [{ metric: 'self_hp_pct', op: 'lt', value: row.whenBelowPct }];\n", ''],
      ['src/data/abilities.js', "  if (row.target === 'ally') return [{ metric: 'ally_hp_pct', op: 'lt', value: row.whenBelowPct, subject: 'lowest' }];\n", ''],
      ['src/data/abilities.js', "  if (row.target === 'party') return [{ metric: 'allies_below', op: 'gte', value: row.minHurt, subject: 'under_' + row.whenBelowPct }];\n", '']] },
  { name: 'the area minimum is read by nothing', case: 'every-row-field-has-a-reader',
    edits: [['src/data/abilities.js', "  if (AREA_TARGETS.includes(row.target)) return [{ metric: 'enemies_in_aoe', op: 'gte', value: ABILITY_RULES.areaMin }];\n", '']] },
  { name: '[spell rule] the engine stops reading the version (versionOf)', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt/abilities.js', '    const v = versionOf(row, s.version);', '    const v = { mana: row.mana, outPm: 1000 };'],
      ['src/core/hunt/abilities.js', '(versionOf(row, version).outPm * (s.why', '(1000 * (s.why']] },
  { name: '[area-engine] the 3x3 side is read by nothing', case: 'every-row-field-has-a-reader',
    edits: [['src/data/abilities.js', "  if (row.target === 'area') return { shape: 'square', n: Math.min(SHAPE_BOUNDS.n[1], ABILITY_RULES.areaSide + (row.side || 0) + (row.fx && Number.isInteger(row.fx.side) ? row.fx.side : 0)) };", "  if (row.target === 'area') return { shape: 'square', n: 3 };"]] },
  { name: '[area-engine] the engine stops sharing a hitPm blow (blowShare)', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt/abilities.js', '  const dmg = () => { const r = hitRange(blow, row); return piped ? (r[0] + r[1]) / 2 : roll(sc, r); };', '  const dmg = () => { const r = [1, 2]; return piped ? (r[0] + r[1]) / 2 : roll(sc, r); };']] },
  { name: '[spell rule] versionOf stops reading the versions', case: 'every-row-field-has-a-reader',
    edits: [['src/data/abilities.js', '  const mana = row && Array.isArray(row.versions) ? row.versions[n - 1] : undefined;', '  const mana = undefined;']] },
  { name: '[party rule] the engine stops asking partyOnly (a row promises Party only and the engine casts it alone)', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt/abilities.js', '    && (!solo || !partyOnly(ABILITIES[r.slot.action.id], hero.role))\n', '']] },
  { name: '[party rule] partyOnly stops reading the row', case: 'every-row-field-has-a-reader',
    edits: [['src/data/abilities.js', 'export const partyOnly = (row, role) => !!row && (row.party === true || (Array.isArray(row.party) && row.party.includes(role)));', 'export const partyOnly = (row, role) => !!row && role === \'tank\';']] },
  { name: '[e2] the bar\'s vocabulary stops reading hidden (a hidden status reaches the picker and the server)', case: 'every-row-field-has-a-reader',
    edits: [['src/data/condition-metrics.js', '.filter((s) => s.maxStacks > 1 && !s.hidden && !s.ground));', '.filter((s) => s.maxStacks > 1 && !s.ground));'],
      ['src/data/condition-metrics.js', '.filter((s) => !s.hidden && !s.ground).map((s) => s.id));', '.filter((s) => !s.ground).map((s) => s.id));']] },
  { name: '[e2] the status reader stops reading dealtPm by its field', case: 'every-row-field-has-a-reader',
    edits: [['src/core/hunt/status-effects.js', '  dealtPm: (u, row) => n(row.dealtPm),', "  dealtPm: (u, row) => n(row['dealt' + 'Pm']),"], ['src/core/hunt/pack-state.js', 'r.dealtPm < 0', "r['dealt' + 'Pm'] < 0"]] },
  { name: 'a persisted unit field nothing reads', case: 'every-persisted-unit-field-is-read',
    edits: [['src/core/hunt/abilities.js', "['markUntil', 'int'], ['lastMove', 'json'], ['openOn', 'int?'], ['openPm', 'int']]),", "['markUntil', 'int'], ['lastMove', 'json'], ['openOn', 'int?'], ['openPm', 'int'], ['slowUntil', 'int']]),"]] },
];

const R = makeReport('hunt-core/effect-readers');
const M = await load(ROOT);
for (const [cn, fn] of Object.entries(cases)) {
  let why = null;
  try { why = fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
casesDone(R);
for (const mu of mutants) {
  const p = plant(mu.edits);
  try {
    let why = null;
    try { why = cases[mu.case](await load(p.root)); } catch (e) { why = 'threw ' + e.message; }
    if (process.env.H2_WHY) console.log('  mutant "' + mu.name + '" -> ' + why);
    R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
  } finally { p.done(); }
}
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + mutants.length + ' mutants caught');
R.finish();
