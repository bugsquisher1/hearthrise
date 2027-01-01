// tests/hunt-core/free-shot.mjs — A BOW ALWAYS HAS ITS FREE ARROWS, A CROSSBOW ITS BOLTS (played 2027-01-01: a hero's free arrows were put in Storage,
// a bow put on later, and it dealt nothing until the party came home). Run by run-all.mjs. The real settle (accrual.js accrueHunt), cut at 16 s as a
// watched hunt is and at 2 minutes as a closed one. The browser's half is tests/hunt-live.mjs LV-FREE-SHOT.
//
//   stored    the free shot loaded and none in the bag, or nothing loaded at all: the hunt is, event for event, the one with a stack in the bag
//             (a hero with nothing loaded wears no arrow's stats, so that one only has to fight), and its shot abilities cast.
//   ran-out   30 Iron Arrows and a shut store: all 30 are spent, then the free ones fly, hit as free ones and are never counted as spent.
//   broke     the worn arrow's store shot with an empty purse still ends the hunt gold_out: never swapped for a free one.
//   the-pick  free arrows the bar names with none in the bag never go ahead of Iron the hero carries, and a hunt with ammunition reads no free shot.
//   mutants   each half of the rule, planted back.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeReport, ROOT, plant } from './fixtures/h1.js';
import { casesDone } from '../_mutant-batch.mjs';
import { NO_FREE_SHOT } from '../_no-free-shot.mjs';

const { loadPlay, PLAY_TREES, loopCellar } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
const CELLAR = loopCellar((await import(pathToFileURL(join(ROOT, 'src/data/hunt-grounds.js')).href)).HUNT_GROUNDS.mill_cellar);
const OFF = { supplySource: 'mine', onEmpty: 'end' };   // the store shut
const MIN = 60000;
const atk = (id) => ({ action: { type: 'attack_with_item', id }, conditions: [], join: 'and' });
const cast = (id) => ({ action: { type: 'ability', id }, conditions: [], join: 'and' });

/** One archer alone in the cellar: its blows, kills, casts, what it spent and bought, how it ended, and the hunt's events as text. */
function hunt(P, o) {
  const out = { kills: 0, blows: 0, casts: 0, spent: {}, bought: {}, end: null, text: '' };
  P.run('mill_cellar', 30, ['ranger'], { ground: CELLAR, spanMs: o.spanMs || 6 * MIN, windowMs: o.windowMs || 120000, session: { ...OFF, ...o.session }, ...(o.member ? { member: o.member } : {}),
    equipment: () => (o.ammo ? { weapon: o.weapon, ammo: o.ammo } : { weapon: o.weapon }), bag: () => JSON.parse(JSON.stringify(o.bag || {})), bar: () => JSON.parse(JSON.stringify(o.bar || [])),
    onWindow: (w) => {
      const m = w.members[0], events = w.events || [];
      for (const e of events) { if (e.type === 'kill') out.kills++; if (e.type === 'dmg') out.blows++; if (e.type === 'cast') out.casts++; }
      for (const [k, n] of Object.entries(m.hunt.uses || {})) out.spent[k] = (out.spent[k] || 0) + n;
      for (const [k, n] of Object.entries(m.hunt.buys || {})) out.bought[k] = (out.bought[k] || 0) + n;
      if (m.hunt.ended && !out.end) out.end = m.hunt.ended.reason;
      out.text += JSON.stringify(events);
    } });
  return out;
}
const WEAPONS = [['practice_bow', 'bronze_arrows', 'precision_shot'], ['practice_crossbow', 'bronze_bolts', 'siege_bolt']];

function stored(P) {
  for (const windowMs of [16000, 120000]) for (const [weapon, free, move] of WEAPONS) {
    const say = weapon + ', ' + windowMs / 1000 + ' s saves: ', bar = [cast(move)];
    const full = hunt(P, { weapon, ammo: free, bag: { [free]: { loaded: 50 } }, bar, windowMs }), none = hunt(P, { weapon, ammo: free, bar, windowMs }), bare = hunt(P, { weapon, bar, windowMs });
    if (!(full.kills > 10 && full.casts > 3)) return 'CONTROL: ' + say + 'a full stack made ' + full.kills + ' kills and ' + full.casts + ' casts';
    if (none.text !== full.text) return say + 'with the stack in Storage ' + none.kills + ' kills and ' + none.casts + ' casts, with it in the bag ' + full.kills + ' and ' + full.casts + ', or another hunt';
    if (!(bare.kills > 10 && bare.casts > 3)) return say + 'nothing loaded: ' + bare.kills + ' kills, ' + bare.casts + ' casts';
    for (const r of [full, none, bare]) if (Object.keys(r.spent).length || Object.keys(r.bought).length) return say + 'a free shot was spent or bought: ' + JSON.stringify([r.spent, r.bought]);
  }
  return null;
}

function ranOut(P) {
  const o = { weapon: 'practice_bow', ammo: 'iron_arrows', bag: { iron_arrows: { loaded: 30, essential: false } } }, short = hunt(P, { ...o, spanMs: 30 * MIN });
  if (JSON.stringify(short.spent) !== JSON.stringify({ iron_arrows: 30 })) return '30 Iron Arrows in the bag, spent ' + JSON.stringify(short.spent);
  /* ...and a free shot hits as a free shot, whatever paid arrow is still loaded */
  const dry = hunt(P, { weapon: 'practice_bow', ammo: 'iron_arrows' }), free = hunt(P, { weapon: 'practice_bow', ammo: 'bronze_arrows' }), iron = hunt(P, { ...o, bag: { iron_arrows: { loaded: 2000 } } });
  if (iron.text === free.text) return 'CONTROL: Iron Arrows hunt as the free ones do';
  if (dry.text !== free.text) return 'Iron Arrows loaded and none left: another hunt than on the free arrows (' + dry.kills + ' kills, ' + free.kills + '; on Iron ' + iron.kills + ')';
  return short.end === null && short.kills > 100 ? null : 'after its last Iron Arrow: ' + short.kills + ' kills in 30 minutes, ended ' + short.end;
}

function broke(P) {
  const r = hunt(P, { weapon: 'practice_bow', ammo: 'iron_arrows', session: { onEmpty: 'switch', goldFloor: 1e9 } });
  return r.end === 'gold_out' && r.blows === 0 ? null : 'a worn arrow the purse cannot buy: ended ' + r.end + ' after ' + r.blows + ' blows, want gold_out and none';
}

function thePick(P) {
  const o = { weapon: 'practice_bow', ammo: 'iron_arrows', bag: { iron_arrows: { loaded: 2000 } } };
  const plain = hunt(P, { ...o, bar: [cast('precision_shot')] }), named = hunt(P, { ...o, bar: [cast('precision_shot'), atk('bronze_arrows')] });
  if (!(plain.spent.iron_arrows > 50)) return 'CONTROL: the archer spent ' + JSON.stringify(plain.spent);
  return JSON.stringify(named.spent) === JSON.stringify(plain.spent) && named.kills === plain.kills ? null
    : 'free arrows named on the bar with none in the bag: ' + JSON.stringify([named.spent, named.kills]) + ', without the slot ' + JSON.stringify([plain.spent, plain.kills]);
}

const CASES = { stored, 'ran-out': ranOut, broke, 'the-pick': thePick };
async function play(root, names) {
  const P = await loadPlay(root), out = [];
  for (const n of names) { let w = null; try { w = CASES[n](P); } catch (e) { w = 'threw ' + (e && e.stack || e); } if (w) out.push(n + ': ' + w); }
  return out;
}

const R = makeReport('hunt-core/free-shot');
for (const w of await play(ROOT, Object.keys(CASES))) R.ok(false, w);
casesDone(R);
const A = 'src/core/hunt/abilities.js', D = 'src/core/hunt/damage.js';
const MUTANTS = [
  { name: 'a bow with none in the bag has nothing to shoot', edits: [NO_FREE_SHOT], case: 'stored' },
  { name: 'a shot ability still wants a stack', edits: [[A, '(FREE_RUNGS.includes(ammo) || int(', '(int(']], case: 'stored' },
  { name: 'the free shot is picked and never paid', edits: [[A, "const l = h && id ? pickedLine(h, id) : { why: 'none' };", "const l = h && id ? shotLine(h, id) : { why: 'none' };"]], case: 'stored' },
  { name: 'paid arrows are loosed with none left', edits: [[A, "l.why === 'none' && FREE_RUNGS.includes(id)", "l.why === 'none'"], [D, "const free = w.why !== 'gold_short' && slot.id === DEFAULT_ATTACK_ROW.rule ? freeAmmoOf(u.role, h) : null;", "const free = fits ? h.ammo : freeAmmoOf(u.role, h);"]], case: 'ran-out' },
  { name: 'an empty purse shoots for free', edits: [[D, "w.why !== 'gold_short' && ", '']], case: 'broke' },
  { name: 'free arrows the bar names go ahead of the Iron in the bag', edits: [[D, '    const l = shotLine(h, id);', '    const l = pickedLine(h, id);']], case: 'the-pick' },
];
for (const mu of MUTANTS) {
  const p = plant(mu.edits, PLAY_TREES);
  try { const w = await play(p.root, [mu.case]); R.ok(w.some((x) => !/CONTROL|threw/.test(x)), 'mutant "' + mu.name + '" was NOT caught (' + JSON.stringify(w).slice(0, 300) + ')'); } finally { p.done(); }
}
if (!R.fails.length) console.log('  ' + Object.keys(CASES).length + ' cases, ' + MUTANTS.length + ' mutants caught');
R.finish();
