#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/signature-words.mjs — A SIGNATURE'S EFFECT IS TOLD TO THE HERO WHO WOULD WEAR IT (Tyler 2026-12-26, on Pikeman's Gauntlets, whose one line
// named eight abilities of two weapons: "What????"; src/shell/item-lore.js signatureRuleOf, the sentences in src/data/signatures.js).
//
//   SW-1  Pikeman's Gauntlets on each weapon that starts them: the ability on the bar, else both of its pair; a sentence a weapon with no hero
//   SW-2  every Signature on every weapon that starts its rule names no other weapon's ability, and says a whole sentence, in three languages
//   SW-3  an ability the bar holds is one the engine's own rule answers to: what the words say starts it does, and what they say resets does
//   SW-4  no sentence in the data types the abilities of two weapons
//   SW-5  a weapon type with its own sentence reads that one, and a rule every hero plays keeps its first
//   SW-7  a Signature players can find works beside every Ultimate its hero can learn, and its sentence names that Ultimate or says what it does with it (Tyler, 2026-12-30)
//   SW-6  every screen that knows its hero hands it over
//
//   node tests/signature-words.mjs            the rules
//   node tests/signature-words.mjs --mutate   every planted defect must turn a rule RED
// ci-step: client-guards | A Signature's effect names the wearer's own abilities
// ci-run: node tests/signature-words.mjs
// ci-run: node tools/mutant-gate.mjs node tests/signature-words.mjs --mutate
// mutant-anchors: src/shell/item-lore.js src/data/signatures.js src/shell/windows/report-stage.js
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { swordAlone } from './hunt-core/fixtures/h4.js';

const HAND = { shield: { weapon: 'mithril_sword', shield: 'practice_shield' }, spirit_blades: { weapon: 'mithril_spirit_blades' }, dual_axe: { weapon: 'practice_hatchets' }, club: { weapon: 'mithril_warhammer' },
  ranged: { weapon: 'maple_bow' }, crossbow: { weapon: 'maple_crossbow' }, javelin: { weapon: 'practice_javelin', shield: 'practice_shield' }, scythe: { weapon: 'practice_scythe' },
  grimoire: { weapon: 'practice_grimoire' }, destruction: { weapon: 'maple_wand' }, restoration: { weapon: 'maple_staff' } };
/* the screens that hold a hero, and how each hands it to the words */
const HANDS = [['item-tip.js', 'signatureRuleOf(id, opt.piece, hero)'], ['inventory/iron-item.js', 'signatureRuleOf(id, piece, hero)'], ['report-stage.js', "signatureRuleOf('', p, playOf(cs))"], ['report-stage.js', 'heroes.find((o) => o.slot === st.hero) || cs)'],
  ['shop-iron/sell.js', 'rulesOf(p, st.cs)'], ['market/iron-rares.js', 'signatureRuleOf(p.base, p, playOf(cs))'], ['character/iron-facts.js', 'playOf(cs)'], ['hunt-loot.js', 'playOf(v.ctx.character)'], ['tower-iron/chest-tips.js', 'playOf(m.cs)'],
  ['hunt-summary-lines.js', 'ruleWords(x.p, ctx.character)'], ['away.js', 'ruleWords(p, own(a))'], ['inventory/doll.js', 'ruleWords(p, st.cs)']];

async function pure(base) {
  const fails = [], ok = (rule, yes, why) => { if (!yes) fails.push(rule + ' ' + why); };
  const imp = (p) => import(pathToFileURL(join(base, p)).href + sourceQuery(base));
  const L = await imp('src/shell/item-lore.js'), { SIGNATURES, SIGNATURE_DROPS } = await imp('src/data/signatures.js'), { ABILITIES, isMove } = await imp('src/data/abilities.js'), { STATUSES } = await imp('src/data/statuses.js');
  const { disciplineOf, wornRoleKey } = await imp('src/data/hunt-roles.js'), { ITEMS } = await imp('src/data/items.js');
  const says = (id, d, bar = null) => L.signatureRuleOf(id, null, d ? { equipment: HAND[d], bar } : null);
  const played = (d) => Object.values(ABILITIES).filter((a) => a.active !== false && a.disciplines.includes(d));
  /* the abilities a sentence names, the longest name first so "Frost Lance" is never read out of a longer one */
  const NAMES = Object.values(ABILITIES).filter((a) => a.active !== false).sort((a, b) => b.n.length - a.n.length);
  const namedIn = (text) => { const out = []; let rest = text; for (const a of NAMES) if (rest.includes(a.n)) { out.push(a); rest = rest.split(a.n).join('·'); } return out; };

  /* SW-1 */
  const PIKE = 'pikemans_gauntlets', want = (what, got, w) => ok('SW-1', got === w, what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(w));
  want('a sword and shield with Flame Strike', says(PIKE, 'shield', ['challenge', 'flame_strike', 'power_strike']), 'When Flame Strike hits, the cooldown of Power Strike resets and its next use deals double damage');
  /* (two weapon types start it only with the sword used alone, archived with src/data/spirit-blades.js: read on the copy that opens it) */
  const O = await swordAlone({ root: base }, (root) => import(pathToFileURL(join(root, 'src/shell/item-lore.js')).href + sourceQuery(base)));
  const SWORD = { equipment: { weapon: 'mithril_sword' } }, old = (hero) => O.signatureRuleOf(PIKE, null, hero);
  want('a sword with the late halves', old({ ...SWORD, bar: ['rimed_edge', 'press_on'] }), 'When Rimed Edge hits, the cooldown of Press On resets and its next use deals double damage');
  want('a sword before the server said the bar', old({ ...SWORD, bar: null }), 'When Kindled Edge or Rimed Edge hits, the cooldown of Lunge or Press On resets and its next use deals double damage');
  const one = 'When Flame Strike or Rime Strike hits, the cooldown of Power Strike or Shield Bash resets and its next use deals double damage';
  const both = 'Sword and Shield: ' + one + '. Sword: When Kindled Edge or Rimed Edge hits, the cooldown of Lunge or Press On resets and its next use deals double damage';
  want('no hero, two weapon types', old(null), both); want('a staff, two weapon types', old({ equipment: HAND.restoration, bar: ['greater_mend'] }), both);
  want('no hero', says(PIKE, null), one); want('blades, which can\'t start it', says(PIKE, 'spirit_blades', ['frozen_blades', 'stuck_fast']), one);
  ok('SW-1', L.signatureRuleOf('iron_sword', { base: 'iron_sword', traits: [] }, null) === '', 'a plain piece has a Signature\'s words');

  /* SW-2, SW-3 */
  let told = 0;
  for (const [id, s] of Object.entries(SIGNATURES)) {
    ok('SW-2', /^[A-Z]/.test(says(id, null)) && !/[{}]|undefined|  | ,/.test(says(id, null)), id + ' reads ' + JSON.stringify(says(id, null)));
    for (const d of Object.keys(HAND)) {
      const text = says(id, d), able = !s.move || played(d).some((a) => L.startsRule(s, a));
      /* (a weapon's words are for the hero with it in hand: a scythe hero takes up the Blade as a sword) */
      if (!able || (s.slot === 'weapon' && SIGNATURE_DROPS[id] && disciplineOf(wornRoleKey({ ...HAND[d], weapon: SIGNATURE_DROPS[id].base }, ITEMS)) !== d)) continue;
      const other = namedIn(text).filter((a) => !a.disciplines.includes(d));
      ok('SW-2', !s.move || other.length === 0, id + ' on a ' + d + ' names ' + other.map((a) => a.n).join(', ') + ': ' + text);
      for (const a of s.tip.includes('{by}') ? played(d).filter((x) => L.startsRule(s, x)) : []) {
        const line = says(id, d, [a.id]);
        told++;
        ok('SW-3', line.includes(a.n), id + ' with ' + a.n + ' on the bar never names it: ' + line);
        /* what the words say is reset or raised is what the rule's own rows name (reactions.js onMove, status.js raises) */
        for (const r of s.reacts) for (const m of r.do === 'ready' || r.do === 'reset' ? [r.move] : (r.do === 'boon' && STATUSES[r.status].castOf) || []) {
          const mine = played(d).filter((x) => isMove(x.id, m));
          ok('SW-3', mine.every((x) => says(id, d, [a.id, x.id]).includes(x.n)), id + ' on a ' + d + ' never names what it readies: ' + mine.map((x) => x.n).join(', '));
        }
      }
    }
    /* SW-4 */
    for (const tip of [s.tip, ...Object.values(s.tipFor || {})]) {
      const typed = namedIn(tip), one = Object.keys(HAND).some((d) => typed.every((a) => a.disciplines.includes(d)));
      ok('SW-4', one, id + ' types the abilities of two weapons: ' + tip);
    }
  }
  ok('SW-3', told > 40, 'CONTROL: ' + told + ' abilities read (want over 40)');
  ok('SW-4', namedIn('Flame Strike or Burning Blades').length === 2, 'CONTROL: two abilities of two weapons were not found in a line');

  /* SW-5 */
  ok('SW-5', says('ledgehide_breeches', 'javelin', ['shield_brace']) === 'When you use Shield Brace, heal for 8% of your max health', 'a javelin\'s Breeches read ' + says('ledgehide_breeches', 'javelin', ['shield_brace']));
  ok('SW-5', !says('ledgehide_breeches', 'spirit_blades').includes('Shield Brace') && says('ledgehide_breeches', null).includes('Shield Brace'), 'the Breeches read ' + says('ledgehide_breeches', null));
  ok('SW-5', /^When you are hit.*\. When you use Reap,/.test(says('quarry_chain', 'scythe')) && !says('quarry_chain', 'shield').includes('Reap'), 'the Chain reads ' + says('quarry_chain', 'scythe'));

  /* SW-7 */
  const { rivalsOf, isUltimate } = await imp('src/data/abilities.js');
  let kept = 0;
  for (const id of Object.keys(SIGNATURE_DROPS)) {
    const s = SIGNATURES[id], base = s.slot === 'weapon' ? SIGNATURE_DROPS[id].base : null, piece = base ? { base, signature: id, traits: [] } : null;
    for (const d of Object.keys(HAND)) {
      const eq = base ? { ...HAND[d], weapon: base } : HAND[d];
      if (base && disciplineOf(wornRoleKey(eq, ITEMS)) !== d) continue;
      const moves = played(d), plain = moves.filter((a) => !isUltimate(a.id)), starts = plain.filter((a) => (s.move || s.needs) && L.startsRule(s, a));
      const pays = plain.filter((a) => s.reacts.some((r) => (r.do === 'ready' || r.do === 'reset') && isMove(a.id, r.move)));
      for (const u of moves.filter((a) => isUltimate(a.id))) {
        const gone = (l) => l.length > 0 && l.every((a) => rivalsOf(u.id).includes(a.id)), off = gone(starts);
        if (!off && !(starts.length && gone(pays))) continue;
        kept++;
        ok('SW-7', L.worksWith(s, u.id), s.name + ' goes quiet beside ' + u.n);
        const line = L.signatureRuleOf(id, piece, { equipment: eq, bar: [u.id, ...plain.filter((a) => !rivalsOf(u.id).includes(a.id)).map((a) => a.id)] });
        ok('SW-7', line.includes(u.n) || (off && s.tip.includes('a recovery ability')), s.name + ' beside ' + u.n + ' reads: ' + line);
        ok('SW-7', !off || !L.signatureNeedOf(id, piece, { equipment: eq, bar: [u.id] }).short || gone(pays), s.name + ' says it needs another ability beside ' + u.n);
        ok('SW-7', !/[{}]|undefined/.test(line), s.name + ' beside ' + u.n + ' reads: ' + line);
        if (process.env.SAY) console.log(s.name + ' + ' + u.n + ': ' + line);
      }
    }
  }
  ok('SW-7', kept >= 18, 'CONTROL: ' + kept + ' pairs read (want 18 or more)');
  /* (Stoker's Ring starts from any Ice rune spell, and Give It Back blocks the one Fire rune spell a sword and shield has) */
  ok('SW-7', says('stokers_ring', 'shield', ['give_it_back', 'frost_slam']).includes('Give It Back') && !L.signatureNeedOf('stokers_ring', null, { equipment: HAND.shield, bar: ['give_it_back', 'frost_slam'] }).short, 'the Ring reads ' + says('stokers_ring', 'shield', ['give_it_back', 'frost_slam']));
  ok('SW-7', !says('pikemans_gauntlets', 'shield').includes('Give It Back'), 'an Ultimate is named to a hero without it');

  /* SW-6 */
  for (const [f, call] of HANDS) ok('SW-6', readFileSync(join(base, 'src/shell/windows', f), 'utf8').includes(call), f + ' tells a Signature to nobody (' + call + ')');

  /* the same in the other two languages: every hole filled */
  for (const lang of ['pt-BR', 'pl-PL']) {
    const { SIGNATURES: T } = await imp('src/data/text/' + lang + '/data/signatures.js');
    for (const s of Object.values(SIGNATURES)) for (const tip of [s.tip, ...Object.values(s.tipFor || {}), ...Object.values(s.ultimates || {}).map((o) => o.tip)]) {
      const row = T[tip.replace(/\d+(?:\.\d+)?/g, '#')], holes = (x) => (String(x).match(/\{[a-z]+\}/g) || []).sort().join();
      ok('SW-2', holes(row) === holes(tip), s.id + ' in ' + lang + ' lost a name: ' + row);
    }
  }
  return fails;
}

const LORE = 'src/shell/item-lore.js';
const MUTANTS = [
  ['SW-1 the bar is not read', LORE, 'on = all.filter((a) => bar.includes(a.id))', 'on = all.filter(() => false)'],
  ['SW-1 two weapons in one sentence', LORE, "(ds.length > 1 && tip.includes('{by}')", "(ds.length > 99 && tip.includes('{by}')"],
  ['SW-2 every weapon is named to every hero', LORE, 'const mine = seats.includes(then) ? then : null', 'const mine = null'],
  ['SW-3 what a Signature raises is not named', LORE, "(r.do === 'boon' && STATUSES[r.status].castOf) || []", '[]'],
  ['SW-4 a line types two weapons\' abilities', 'src/data/signatures.js', "tip: 'When you use {by}, the target\\'s next attack deals half damage'", "tip: 'When you use Flame Strike or Burning Blades, the target\\'s next attack deals half damage'"],
  ['SW-5 a weapon\'s own sentence is dropped', 'src/data/signatures.js', "    tipFor: { javelin: 'When you use {by}, heal for 8% of your max health' },\n", ''],
  ['SW-7 a Signature goes quiet', 'src/data/abilities.js', 'isMove(id, name) || isMove(over, name)', 'isMove(id, name)'],
  ['SW-7 the Ultimate\'s own sentence is not said', LORE, 'if (big) return', 'if (false) return'],
  ['SW-6 the Hunt Report tells it to nobody', 'src/shell/windows/report-stage.js', "signatureRuleOf('', p, playOf(cs))", "signatureRuleOf('', p)"],
];

const mutate = process.argv.includes('--mutate');
process.exitCode = await runPureGuard({ guard: 'tests/signature-words.mjs', green: 'every Signature\'s effect names the abilities of the hero it is told to', pure, mutants: MUTANTS, mutate });
