#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/qa7-ui.mjs — QA PASS 7'S UI FINDINGS, ONE ARM EACH, ON THE REAL CLIENT MODULES (no browser, no DB).
//
//   node tests/qa7-ui.mjs             the arms
//   node tests/qa7-ui.mjs --selftest  every planted defect must turn its arm red
//
// ci-step: client-guards | QA pass 7 - Bless all blesses every hero, a tank unit is drawn, the leader in the party ask, /w whispers, phone hunt bar, max health in the compare
// ci-run: node tests/qa7-ui.mjs
// ci-run: node tools/mutant-gate.mjs node tests/qa7-ui.mjs --selftest
//
// mutant-anchors: src/shell/bless-all.js src/hunt-view/scene.js src/shell/windows/hunts.js src/shell/go-ask.js src/shell/hunt-list.js src/social/chat-commands.js src/shell/windows/chat.js src/shell/bag-model.js src/styles/hunt.css src/shell/windows/hunt-after-pane.js src/shell/windows/inventory/doll.js
//
// ARMS
//   Q7-1  Bless all over the account: a blessed viewed hero and an unblessed other one buys the other's Blessing; the button's why
//         speaks while it is off with one tier missing on another hero
//   Q7-3  a hero unit named only by the live unit book ("tank") is drawn as a hero, never "no sprite for unit N (tank)"
//   Q7-4  the party's Enter ask names the leader too, each seat "Brennick (5)"; Bold's floor line the same
//   Q7-5  "/w Name msg" is a whisper to a known player, never a Global line; an unknown name or a bare "/w" is refused with a hint
//   Q7-6  the phone hunt bar keeps its depth mark whole; the after line has a stop between its labels; a slot's count sits over the
//         cooling veil and the phone's seconds sit clear of it
//   Q7-8  a heavy body swapped for a medium one says the max health it loses, in the tooltip and in the doll's list of fits (QA pass 9 F2)
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { HARNESS, harnessFail, ruleOf, judgePlanted, report, exitOf, cleanControl } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SELFTEST = process.argv.includes('--selftest');

async function run(base) {
  const red = [];
  const ok = (id, cond, msg) => { if (!cond) red.push(id + ': ' + msg); };
  const imp = (p) => import(pathToFileURL(join(base, p)).href + '?t=' + Math.random());
  const read = (p) => readFileSync(join(base, p), 'utf8').replace(/\r\n/g, '\n');

  /* Q7-1 */
  const BA = await imp('src/shell/bless-all.js');
  const hero = (name, held) => {
    const h = { name, bought: [], blessings: { permille: 100, tiers: [{ tier: 1, permille: 100, price: 50, held }] } };
    h.read = (k) => (k === 'blessings' ? h.blessings : undefined);
    h.buyBlessing = async (tier, price) => { h.bought.push([tier, price]); h.blessings = { permille: 100, tiers: [{ tier: 1, permille: 100, price: 50, held: true }] }; return { ok: true }; };
    return h;
  };
  const viewed = hero('Brennick', true), torva = hero('Torva', false);
  const want = BA.heroesToBless([viewed, torva], viewed);
  ok('Q7-1', want.length === 1 && want[0].cs === torva, 'the heroes to bless are ' + JSON.stringify(want.map((w) => w.cs.name)));
  const r = await BA.blessEveryHero([viewed, torva], viewed);
  ok('Q7-1', r.ok === true && r.heroes === 1 && torva.bought.length === 1 && viewed.bought.length === 0, 'Bless all with this hero blessed answered ' + JSON.stringify(r) + ', Torva bought ' + JSON.stringify(torva.bought));
  const SV = await imp('src/shell/windows/services.js');
  ok('Q7-1', SV.blessAllWhy({ tiers: [{ tier: 1 }] }, 1, { msg: '', pending: false }, true, true) !== '', 'Bless all off for gold with one hero to bless says no why');

  /* Q7-3 */
  const SC = await imp('src/hunt-view/scene.js');
  const warned = [];
  const was = console.warn;
  console.warn = (m) => warned.push(String(m));
  let drawn = null;
  try {
    const sprite = { anims: { idle: { fps: 4, frames: 1 }, walk: { fps: 8, frames: 4 } } };
    const book = { sprite: (id) => (/^outfit_/.test(id) ? sprite : null), clip: () => null, clipOf: () => null, frames: () => 1, has: () => false };
    const tl = { units: () => [44], positionAt: () => ({ x: 3, y: 3, hx: 0, hy: 1, moving: false, d: 0, since: 0 }), kindOf: (u) => (u === 44 ? 'tank' : null),
      clientAt: () => 0, tileMs: 400, hpAt: () => null };
    const readFn = () => ({ units: new Map(), heroes: new Map(), people: new Map(), viewed: 7, look: null, fx: null, shown: () => true, names: false, tower: null, level: null });
    const scene = SC.createHuntScene({ timeline: tl, book, read: readFn });
    const f = scene.frame(1000);
    drawn = (f.units || []).find((x) => x.unit === 44) || null;
  } catch (e) { red.push(harnessFail('Q7-3 the scene', e)); } finally { console.warn = was; }   // a crash is never Q7-3's catch
  ok('Q7-3', !!drawn && /^outfit_/.test(drawn.id) && !warned.some((w) => /no sprite for unit 44/.test(w)), 'unit 44 (tank) drew ' + JSON.stringify(drawn && drawn.id) + ', warned ' + JSON.stringify(warned));

  /* Q7-4 */
  const HL = await imp('src/shell/hunt-list.js');
  const party = { me: 0, seats: [{ seat: 0, name: 'Brennick', level: 5 }, { seat: 1, name: 'Torva', level: 5 }] };
  const row = { hunt: 'x', band: [8, 20] };
  const under = HL.seatsUnder(row, party, 5).under;
  const words = HL.underWords(row, under);
  ok('Q7-4', /: Brennick \(5\), Torva \(5\)$/.test(words), 'the under line reads ' + JSON.stringify(words));
  const HW = await imp('src/shell/windows/hunts.js');
  const bold = HW.boldFloorWords({ band: [5, 20] }, 'bold', party, 5);
  ok('Q7-4', /Brennick \(5\), Torva \(5\)/.test(bold), 'Bold\'s line reads ' + JSON.stringify(bold));
  const asked = (await imp('src/shell/go-ask.js')).enterAskOf({ r: row, party: Object.assign({ isLeader: true }, party), level: 5, risk: null, free: [], rejoining: false });
  ok('Q7-4', !!asked && /: Brennick \(5\), Torva \(5\)\. /.test(asked.words), 'the party\'s Enter ask leaves the leader out: ' + JSON.stringify(asked));

  /* Q7-5 */
  const CC = await imp('src/social/chat-commands.js');
  const known = [{ id: '11111111-1111-4111-8111-111111111111', name: 'Wren' }];
  const w = CC.chatCommand('/w wren hello there', known);
  ok('Q7-5', w && w.kind === 'whisper' && w.id === known[0].id && w.body === 'hello there', '"/w wren hello there" read as ' + JSON.stringify(w));
  /* a two-word name (systems audit item 21): the longest known name the line starts with, or a name in quotes; never its first word alone */
  const two = known.concat({ id: '22222222-2222-4222-8222-222222222222', name: 'Bren' }, { id: '33333333-3333-4333-8333-333333333333', name: 'Bren Ashby' });
  const ash = CC.chatCommand('/w bren ashby hi there', two), bren = CC.chatCommand('/w Bren ashbys are here', two), far = CC.chatCommand('/w "Tess Vale" hi', two);
  ok('Q7-5', ash && ash.id === two[2].id && ash.body === 'hi there' && bren && bren.id === two[1].id && bren.body === 'ashbys are here' && far && far.id === null && far.name === 'Tess Vale' && far.body === 'hi',
    'a two-word name was read as ' + JSON.stringify([ash, bren, far]));
  /* ...one nobody here knows is read as two words too, asked first (played 2026-12-23: "/w Hester Quill thanks" went to "Hester") */
  const pair = CC.chatCommand('/w Hester Quill thanks for the coal', two), short = CC.chatCommand('/w Hester thanks', two);
  ok('Q7-5', pair && pair.two && pair.two.name === 'Hester Quill' && pair.two.body === 'thanks for the coal' && pair.name === 'Hester' && ash && !ash.two && far && !far.two && short && !short.two,
    'an unknown two-word name was read as ' + JSON.stringify([pair, short]));
  ok('Q7-5', CC.chatCommand('hello', known) === null, 'a plain line read as a command');
  const no = CC.chatCommand('/w Nobody hi', known), bare = CC.chatCommand('/w', known);
  /* QA pass 14: a name no conversation or friend holds goes to the server as a name (it finds the hero), never refused here */
  ok('Q7-5', no && no.kind === 'whisper' && no.id === null && no.name === 'Nobody' && no.body === 'hi' && bare && bare.kind === 'refuse', 'an unknown name was not sent as a name, or a bare /w was not refused: ' + JSON.stringify([no, bare]));
  ok('Q7-5', read('src/shell/windows/chat.js').includes('const cmd = chatCommand(textNow'), 'the chat field sends a "/" line without reading it as a command');

  /* Q7-6 */
  const css = read('src/styles/hunt.css');
  const phone = css.slice(css.indexOf('@media (max-width: 540px), (max-height: 540px) and (max-width: 1024px)'));
  /* the mark's own rule, read by its declarations: flex: none and nowrap keep it whole (QA pass 8 gave it a margin beside the name) */
  const mark = (/\n  \.ht-ground \.ht-mark \{([^}]*)\}/.exec(phone) || [])[1] || '';
  const says = (decl) => new RegExp('(?:^|;)\\s*' + decl + '\\s*(?:;|$)').test(mark);
  ok('Q7-6', says('flex: none') && says('white-space: nowrap') && !/\n  \.ht-ground \{[^}]*text-overflow: ellipsis/.test(phone), 'the phone hunt bar cuts the whole ground line, depth mark and all (the mark reads {' + mark + '})');
  /* the two are sentences now, each closed by its own full stop, with a space between */
  const awayText = read('src/data/text/away.js');
  ok('Q7-6', read('src/shell/windows/hunt-after-pane.js').includes("t('away.after_hunting')].filter(Boolean).join(' ')")
    && /\n  after_hunting: '[^'\n]*\.',/.test(awayText) && (awayText.match(/\n  then_\w+: '[^'\n]*',/g) || []).length === 6 && (awayText.match(/\n  then_\w+: '[^'\n]*\.',/g) || []).length === 6, 'the after line runs its two labels together');
  ok('Q7-6', /\.hb-count \{ z-index: 2;/.test(css) && /\n  \.hb-cd-s \{ place-items: start end;/.test(phone), 'a cooling slot\'s seconds cover its count');

  /* Q7-8 */
  const BM = await imp('src/shell/bag-model.js');
  const d = BM.compare('studded_body', 'iron_platebody', { level: 20, equipment: { body: 'iron_platebody' } });
  const weights = d.filter((x) => / Armor$/.test(x.label)).length;
  const hp = d.find((x) => x.label === 'Max health');
  ok('Q7-8', weights === 2 && !!hp && hp.delta < 0, 'Studded vs a worn Iron Platebody reads ' + JSON.stringify(d));
  ok('Q7-8', read('src/shell/windows/item-tip.js').includes('{ level: opt.level, equipment: opt.equipment }'), 'the tooltip does not hand the compare the hero');
  /* QA pass 9 F2: the doll's list compared with no hero, so it said nothing of Max health or Max mana */
  const DL = await imp('src/shell/windows/inventory/doll.js');
  const bag = [{ id: 'studded_body', qty: 1 }, { id: 'adept_body', qty: 1 }], wore = { body: 'iron_platebody' };
  const row8 = (level) => { const f = DL.fitsFor('body', bag, wore, level); return Object.fromEntries(f.map((x) => [x.id, x.delta.map((v) => v.label)])); };
  const listed = row8(20), blind = DL.fitsFor('body', bag, wore, null);
  ok('Q7-8', (listed.studded_body || []).includes('Max health') && (listed.adept_body || []).includes('Max mana'), 'the doll lists ' + JSON.stringify(listed));
  ok('Q7-8', DL.fitsFor('body', bag, wore, 20).map((x) => x.id).join() === blind.map((x) => x.id).join(), 'the vitals reorder the doll\'s list');
  ok('Q7-8', read('src/shell/windows/inventory/doll.js').includes('fitsFor(sc.slot, bagOf(st.cs) || [], eq, lv ? lv.level : null, wornPieceOf(st.cs, sc.slot))'), 'the doll does not hand its list the hero\'s Level and the Rare worn in the slot');
  return red;
}

const MUTANTS = [
  ['Q7-8 the doll\'s list compares with no hero (QA9 F2)', 'src/shell/windows/inventory/doll.js', 'delta: compare(f.id, eq[slot] || null, hero, { worn: on }) }));', 'delta: compare(f.id, eq[slot] || null, null, { worn: on }) }));'],
  ['Q7-8 the doll is handed no Level (QA9 F2)', 'src/shell/windows/inventory/doll.js', 'bagOf(st.cs) || [], eq, lv ? lv.level : null, wornPieceOf', 'bagOf(st.cs) || [], eq, null, wornPieceOf'],
  ['Q7-1 Bless all blesses only the viewed hero', 'src/shell/bless-all.js', '  const list = (Array.isArray(heroes) ? heroes : []).filter((h) => h && h !== viewed);', '  const list = [];'],
  ['Q7-3 a role-named unit is not a hero', 'src/hunt-view/scene.js', "|| (read.units.get(u) || {}).side === 'hero' || roleKind(u) !== null;", "|| (read.units.get(u) || {}).side === 'hero';"],
  ['Q7-4 the party ask drops the leader', 'src/shell/go-ask.js', 'lead ? seatsUnder(r, lead, level).under', 'lead ? seatsUnder(r, lead).under'],
  ['Q7-4 the under line reads "Name, Level N"', 'src/data/text/hunts.js', "  seat_lv: '{name} ({level})',", "  seat_lv: '{name}, Level {level}',"],
  ['Q7-5 a two-word name is its first word', 'src/social/chat-commands.js', 'const n = best ? best.name.length', 'const n = false ? 0'],
  ['Q7-5 any line is chat', 'src/social/chat-commands.js', "  if (!s.startsWith('/')) return null;", '  return null;'],
  ['Q7-6 the stop goes', 'src/shell/windows/hunt-after-pane.js', ".filter(Boolean).join(' ')", ".filter(Boolean).join('')"],
  ['Q7-6 the phone depth mark shrinks with the name', 'src/styles/hunt.css', '\n  .ht-ground .ht-mark { flex: none; ', '\n  .ht-ground .ht-mark { '],
  ['Q7-6 the phone depth mark wraps', 'src/styles/hunt.css', '\n  .ht-ground .ht-mark { flex: none; white-space: nowrap; ', '\n  .ht-ground .ht-mark { flex: none; '],
  ['Q7-8 no max health line', 'src/shell/bag-model.js', '  return out.concat(perkSwaps(a, b), vitalsSwap(id, worn, hero));', '  return out;'],
];

if (!SELFTEST) {
  const red = await run(ROOT);
  for (const r of red) console.log('  RED  ' + r);
  console.log(red.length ? 'qa7-ui: RED, ' + red.length : 'qa7-ui: green (Q7-1, Q7-3, Q7-4, Q7-5, Q7-6, Q7-8)');
  process.exit(red.length ? 1 : 0);
}
/* A mutant is caught only by ITS OWN named rule (Q7-n). A throw out of the run, a HARNESS line or a plant that does not parse is
   HARNESS, never a catch (tests/_mutant-verdict.mjs: this loop once filed a throw into the list it scored). */
const clean = await cleanControl(() => run(ROOT));
console.log(clean.line);
if (clean.code) process.exit(clean.code);
const counts = { caught: 0, harness: 0, escaped: 0 };
for (const [name, file, from, to] of MUTANTS) {
  const id = name.split(' ')[0];
  const text = readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
  if (text.split(from).length !== 2) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found once in ' + file); counts.harness++; continue; }
  const tmp = mkdtempSync(join(tmpdir(), 'qa7-'));
  try {
    cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
    const plant = { [file]: text.replace(from, to) };
    writeFileSync(join(tmp, file), plant[file]);
    /* judged on this mutant's own rule: another rule's red is not its catch (a HARNESS line still reads as HARNESS) */
    const v = await judgePlanted(plant, async () => (await run(tmp)).filter((r) => ruleOf(r) === id || String(r).startsWith(HARNESS)));
    console.log(report(name, v, counts));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(exitOf(counts) ? 'qa7-ui --selftest: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
  : 'qa7-ui --selftest: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by its own named rule');
process.exit(exitOf(counts));
