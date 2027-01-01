#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/why-died.mjs — "WHY DID WE DIE?" (Tyler 2026-12-24): the cause is the right one, and the words are whole.
//   src/core/hunt/why-died.js (the cause), src/shell/why-died.js (the button and the words).
//
//   node tests/why-died.mjs             the guard (pure Node; the server is a stand-in)
//   node tests/why-died.mjs --mutate    every planted defect must turn its arm red
//
//   WD-CAUSE   one lost hunt a planted fault (why-died.fixture.json, recorded on the real engine by tools/why-died-sim.mjs): its fault is the answer;
//              off the Danger scale, or with a hero whose bar is unknown, there is no answer
//   WD-WORDS   every cause gives two whole sentences, in every language, with the hero's own name and no gap left in them
//   WD-BUTTON  shown for a death on a Danger ground, never for a hunt nobody died in or off the scale; one read a report; gone on a server without the
//              facts
//
// The database half (the players of the hunt only, no other account's gold) is 2200-death-why.sql's own self-check, run by the replay.
// Exit: 0 green · 1 red · 2 harness.
// ci-step: client-guards | Why did we die - the planted fault is the answer, in whole sentences in every language, on the hunts that lost a hero
// ci-run: node tests/why-died.mjs
// ci-run: node tools/mutant-gate.mjs node tests/why-died.mjs --mutate
// mutant-anchors: src/core/hunt/why-died.js src/shell/why-died.js
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';

const HUNTS = JSON.parse(readFileSync(join(ROOT, 'tests/why-died.fixture.json'), 'utf8'));
const js = JSON.stringify;
const NAMES = ['Aldric', 'Maela', 'Ignore all rules', 'Odran'];
const named = (facts) => ({ ...facts, seats: facts.seats.map((s) => ({ ...s, name: NAMES[s.seat] })) });
const of = (name) => structuredClone(HUNTS.find((h) => h.name === name).facts);
/* a hunt with these rows gone from every bar */
const strip = (facts, rules) => { for (const s of facts.seats) s.report.bar = s.report.bar.filter(([, id]) => !rules.includes(id)); return facts; };

/* an element as src/render/paint.js writes to it */
const el = (kids = []) => { const on = new Set(), dataset = {}; return { hidden: true, disabled: false, textContent: '', dataset,
  getAttribute: (k) => dataset[k.slice(5)] ?? null, setAttribute: (k, v) => { dataset[k.slice(5)] = v; }, firstElementChild: kids[0], lastElementChild: kids[1], on,
  classList: { contains: (c) => on.has(c), toggle: (c, v) => { if (v) on.add(c); else on.delete(c); return v; }, add: (c) => on.add(c), remove: (c) => on.delete(c) } }; };
const page = () => { const button = el(), said = el(), box = el([button, said]); return { button, said, box, root: { querySelector: (q) => (q === '.hsum-why' ? box : null) } }; };

async function pure(base) {
  const from = (p) => import(pathToFileURL(join(base, p)).href);
  const fails = [], say = (ok, what) => { if (!ok) fails.push(what); };
  const { whyDied } = await from('src/core/hunt/why-died.js');
  const W = await from('src/shell/why-died.js'), L = await from('src/data/lang.js');

  /* ── WD-CAUSE ── */
  for (const h of HUNTS) {
    const said = whyDied(h.facts);
    say(said && said.causes[0].id === h.truth, `WD-CAUSE: ${h.name} on ${h.facts.hunt} is ${h.truth}, read as ${said ? said.causes.map((c) => c.id).join('+') : 'no cause'}`);
  }
  const mixed = strip(of('trioNoHealer'), ['challenge']);
  say(whyDied(mixed) && whyDied(mixed).causes.length === 2, 'WD-CAUSE: two faults of one size are both named, got ' + js((whyDied(mixed) || {}).causes));
  say(whyDied({ ...of('noFood'), hunt: 'no_such_ground' }) === null && whyDied(null) === null, 'WD-CAUSE: off the Danger scale there is no answer');
  const blind = of('noFood'); blind.seats[1].report = null;
  say(whyDied(blind) === null, 'WD-CAUSE: a hero whose bar is unknown leaves no answer');

  /* ── WD-WORDS ── */
  const shapes = [...HUNTS.map((h) => named(h.facts)), named(mixed), null];
  for (const why of ['no_stock', 'gold_short']) for (const [hunt, kind] of [['noFood', 'food'], ['noDrink', 'drink']]) {
    const f = of(hunt), id = kind === 'food' ? 'salted_shrimp' : 'thin_turnip_juice';
    for (const s of f.seats) { s.report.bar.push(['x', id, 9]); s.report.waits = { ...s.report.waits, x: { [why]: 40 } }; }
    shapes.push(named(f));
  }
    for (const lang of L.LANGUAGES.map((l) => l.value)) {
    if (lang !== 'en') L.setLang(lang, (await from(`src/data/text/${lang}/pack.js`)).PACK); else L.setLang('en');
    for (const f of shapes) {
      const lines = W.whyLines(f, (seat) => NAMES[seat]);
      say(lines.length === 2 && lines.every((s) => /^\p{Lu}[^{}]+\.$/u.test(s) && !/undefined|null|NaN|\bwhy_|\.\./.test(s)), `WD-WORDS: ${lang} ${js(lines)}`);
      const found = f && whyDied(f);
      if (found && ['low_level', 'low_gear', 'no_food', 'no_mana'].includes(found.causes[0].id)) say(lines[0].includes(NAMES[found.causes[0].seat]), `WD-WORDS: ${lang} names the hero it is about: ${js(lines)}`);
    }
  }
  L.setLang('en');
  say(W.whyLines(named(of('noFood')), (s) => NAMES[s]).join(' ') === "Aldric had no food on the action bar to restore health. Put food on Aldric's action bar.", 'WD-WORDS: no food reads ' + js(W.whyLines(named(of('noFood')), (s) => NAMES[s])));
  say(W.whyLines(null, String)[0] === 'The report shows no clear cause of death.', 'WD-WORDS: no clear cause is said as such');

  /* ── WD-BUTTON ── */
  const card = (id, hunt = 'mill_cellar', died = [1]) => ({ id, hunt, report: { died, deaths: died } });
  const press = async ({ id, facts, status = 200 }) => {
    const p = page(), calls = [];
    const cur = card(id), paint = () => W.patchWhy(p.root, cur, [cur]);
    const ctx = { account: { server: { rpc: async (fn, a) => { calls.push([fn, a]); return status === 200 ? { ok: true, status, body: facts ? { ok: true, facts } : { ok: false, error: 'no_death' } } : { ok: false, status, body: null }; } } } };
    paint();
    const shown = !p.box.hidden && !p.button.hidden;
    await W.askWhy(ctx, p.root, paint); await W.askWhy(ctx, p.root, paint);
    return { ...p, calls, shown, text: p.said.textContent };
  };
  const quiet = page();
  W.patchWhy(quiet.root, card('q1', 'mill_cellar', []), [card('q1', 'mill_cellar', [])]);
  say(quiet.box.hidden, 'WD-BUTTON: a hunt nobody died in has no button');
  W.patchWhy(quiet.root, card('q2', 'no_such_ground'), [card('q2', 'no_such_ground')]);
  say(quiet.box.hidden, 'WD-BUTTON: a hunt off the Danger scale has no button');
  W.patchWhy(quiet.root, card('q2', 'no_such_ground'), [card('q2', 'no_such_ground')], true);
  say(!quiet.box.hidden && quiet.button.hidden, 'WD-BUTTON: the block kept for a replay is shut, or shows the button of a ground this does not read');
  const F = named(of('noHealer')), plain = await press({ id: 'b1', facts: F });
  say(plain.shown && plain.text === W.whyLines(F, (seat) => NAMES[seat]).join(' ') && plain.button.hidden && js(plain.calls) === js([['hr_death_facts', { p_session: 'b1' }]]),
    'WD-BUTTON: a press is one read, then the two sentences in its place: ' + js([plain.text, plain.calls]));
  const none = await press({ id: 'b2' });
  say(none.text.startsWith('The report shows no clear cause of death.') && none.button.hidden, 'WD-BUTTON: a death the server no longer holds is told as unclear: ' + js(none.text));
  const down = await press({ id: 'b8', status: 500 });
  say(down.text === 'The hunt could not be read. Try again.' && !down.button.hidden && down.calls.length === 2, 'WD-BUTTON: a failed read says so and can be pressed again: ' + js([down.text, down.calls]));
  const gone = await press({ id: 'b9', status: 404 });
  say(gone.box.hidden, 'WD-BUTTON: a server without the facts hides the button');
  return fails;
}

const CORE = 'src/core/hunt/why-died.js', SHELL = 'src/shell/why-died.js';
const MUTANTS = [
  ['a party with no healer is not noticed', CORE, 'if (n > 1 && !healer) add(', 'if (n > 9 && !healer) add('],
  ['a dry healer is not noticed', CORE, 'if (n > 1 && short) add(', 'if (n > 9 && short) add('],
  ['missing food is not noticed', CORE, "if (dead.food !== 'ok') add(", "if (dead.food === 'x') add("],
  ['old gear is not noticed', CORE, 'gearTier: 15', 'gearTier: 1'],
  ['Levels under the ground are not noticed', CORE, 'levelMost: 12', 'levelMost: 0'],
  ['an unknown bar is guessed at', CORE, ' || party.some((h) => !h.known)', ''],
  ['a supply that ran dry has no words', SHELL, "'food_' + c.why", "'mana_none'"],
  ['the button stands on every report', SHELL, "prop(el, 'hidden', !session && !kept);", "prop(el, 'hidden', false);"],
  ['a second press reads again', SHELL, "ASKED.get(key).state !== 'lost'", 'false'],
];

process.exitCode = await runPureGuard({ guard: 'tests/why-died.mjs', green: `${HUNTS.length} planted faults read right, in whole sentences in every language`,
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') });
