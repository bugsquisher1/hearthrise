#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/town-criers.mjs — THE TOWN CRIERS AND THE TIPS SWITCH (Tyler 2026-11-11), ONE TEST PER RULE.
//
//   node tests/town-criers.mjs            the rules (pure node)
//   node tests/town-criers.mjs --mutate   every planted defect must turn a rule RED
//
// mutant-anchors: src/shell/town-criers.js src/session/crier-facts.js src/social/chat-store.js src/shell/launcher-coach.js
// mutant-writes-tree: no — mutants plant into a temp copy of src/
//
// Tyler: "the 'what's next' tutorial thing should not be a mandatory thing, give an option to dismiss these tips and
// a setting in options to turn it back on", and "a 'town crier' who yells out tips in local chat periodically".
//   TC-1  THE ROWS: every crier stands at a real station, every line keys on a known fact and has its two text rows,
//         and its link opens a window the shell has
//   TC-2  A FRESH HERO HEARS A CRIER: standing in town, after the first gap, one Global line from a named crier (there is no Local tab,
//         GR-69: criers speak in Global and in the town itself), its
//         words the text home's and its link the stand's window; it counts unread while Chat is closed; it is never
//         sent (no rpc but the chat's own read)
//   TC-3  THE CLOCK: no second line inside the gap; the next line comes from ANOTHER crier; a hero with nothing left
//         undone hears pointers alone, each once (TC-10); a tip is said once while its situation stands, and a new situation (a new
//         task) is said once (QA pass 16 A)
//   TC-4  QUIET IN A VIEWED HUNT: a hunt open on the viewed hero holds every line; back in town they return
//   TC-5  THE SWITCH SILENCES THEM: "Show tips" off (the residue pick) holds every line; on again, they return; the
//         Settings row ui.tips reads and writes that pick into every open hero
//   TC-6  THE LINES SURVIVE A RE-READ: the chat's history read replaces the server's lines and keeps a crier's
//   TC-8  THE BAG LINE WAITS FOR A FILLING BAG: an empty Storage and the bag at CRIER_BAG_FULL_PM of its stacks, never at 19 of 100 (QA pass 16 B)
//   TC-9  THE SMITH calls only a hero holding the salts its first Temper rank takes, in the bag or Storage
//   TC-10 THE POINTERS (Tyler 2026-12-23: "Town crier needs to say different shit than just talking about blessings ... a bunch of them"):
//         a Level 12 hero with nothing left undone hears many tips, none twice, no faster than pointerMs, each inside its Levels and with no
//         {placeholder} left in its words; a reload carries on with the tips this device has not heard; the Blessing is one tip among them
//   TC-12 no crier's tip reaches the Game Master's account (Tyler 2026-12-27)
//   TC-11 MUTED (Tyler 2026-12-25: "Add an option to mute the town crier stuff"): the Town Crier off in Settings > Chat hides the townsfolk's tips
//         and the lines other players paid for, and counts none as unread; every other line stays, and so does a line this account paid for;
//         the setting reaches every open hero, holds after a reload, and on again the held lines are back
//   TC-7  NO TIP IS MANDATORY: every card offers Got it and Don't show tips; Got it on a card a server fact finishes
//         hides it, now and after a reload (the residue the server holds), the card it would raise waits for the next
//         visit (QA pass 16 A: a tip holds until its situation changes), and the next card then shows; Don't show
//         tips turns the switch off for every open hero, now and after a reload; the setting on brings the card back,
//         now and after a reload
// Exit: 0 green · 1 a rule red · 2 harness error.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-13, step "Town criers and the tips switch"):
//  THE TOWN CRIERS AND THE TIPS SWITCH (2026-11-11, lane/b-town-criers, Tyler: tips
//  are never mandatory; NPCs call out tips in Local chat): the rows, a fresh hero's
//  first line, the clock and its turns, quiet in a viewed hunt, the Show tips switch
//  and its Settings row, the re-read keeping a crier's line, Got it and Don't show
//  tips now and after a reload, the bag line's threshold. Pure node. --mutate plants 16.
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const UID = '11111111-2222-3333-4444-555555555555';
const SEC = 1000, MIN = 60 * SEC;

const MODULES = {
  shell: 'src/shell/town-criers.js', data: 'src/data/town-criers.js', facts: 'src/session/crier-facts.js', store: 'src/social/chat-store.js',
  stations: 'src/data/world/stations.js', windows: 'src/data/shell-windows.js', text: 'src/render/player-text.js', launcher: 'src/shell/launcher-coach.js', tutorial: 'src/data/hunt-tutorial.js', accountCoach: 'src/session/account-coach.js',
  settings: 'src/data/settings.js', model: 'src/shell/settings-model.js', tips: 'src/data/tips.js', residue: 'src/session/residue.js',
  items: 'src/data/items.js', farm: 'src/core/farm.js', bless: 'src/data/blessings.js',
};
async function load(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  const keys = Object.keys(MODULES);
  const mods = await Promise.all(keys.map((k) => import(u(MODULES[k]))));
  return Object.fromEntries(keys.map((k, i) => [k, mods[i]]));
}

/* ── A HERO AS THE SERVER PROJECTS IT ── a fresh one has done nothing: no XP, no task, an empty Storage, no Blessing,
   a Level 40 hero's weapon slot with its first Temper rank open and unbought (the server's temper_steps), its salts in the bag. `done` flips every fact. */
function sections(M, o = {}) {
  const weapon = Object.keys(M.items.ITEMS).find((id) => M.items.ITEMS[id].slot === 'weapon' && M.items.ITEMS[id].tier === 2);
  const done = o.done === true;
  return {
    gm: o.gm === true, name: 'Odalys',
    level: { xp: o.xp || (done ? 500 : 0), level: o.lv || 1, into: 0, need: 100 },
    state: { level_xp: o.xp || (done ? 500 : 0) },
    hunt: o.hunt === undefined ? null : o.hunt,
    tally: { held: o.held || (done ? [{ place: 0, task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', kills: 25, target: 25, done: true }] : []),
      paid_today: 0, per_day: 3, held_max: 2, weight: null, order: [], recent: [] },
    bank: done ? { bread: 3 } : {},
    blessings: { permille: 0, tiers: [{ tier: 1, permille: 250, price: 100, held: done }] },
    equipment: { weapon },
    temper_steps: { weapon: { rank: done ? 1 : 0, cap: 1, seated: done, item_level: 40, next_at: done ? 80 : 40, quote: done ? null : { rank: 1, fee: 1000, kits: 4, kit: 'temper_salts', kits_owed: false } } },
    inventory: { temper_salts: o.salts === undefined ? 4 : o.salts },
  };
}

/** A CharacterSession as the shell sees it: the projection, the residue, setResidue. */
function hero(M, o = {}) {
  const sec = sections(M, o);
  const subs = new Set();
  const cs = {
    slot: o.slot || 0, lv: o.lv, status: 'open', record: { residue: Object.assign({}, o.residue || {}) }, writes: [],
    read: (k) => sec[k],
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    serverNow: () => 1_800_000_000_000,
    setResidue(f, v) {
      if (!M.residue.RESIDUE_FIELDS.includes(f)) return false;
      this.writes.push([f, v]);
      this.record = { residue: Object.assign({}, this.record.residue, { [f]: M.residue.sanitizeResidueField(f, v) }) };
      return true;
    },
    set(k, v) { sec[k] = v; for (const fn of subs) fn(cs, 'envelope'); },
  };
  return cs;
}

/** A reload: a new session built from the residue the server holds (what setResidue put), nothing else. */
const reloaded = (M, cs, o = {}) => hero(M, Object.assign({ lv: cs.lv }, o, { residue: cs.record.residue }));

/** The account: its heroes, the viewed one, a server that answers the chat's reads, a real ChatStore. */
function account(M, heroes) {
  const calls = [];
  const acct = {
    userId: UID, viewed: 0, character: (s) => heroes.find((h) => h.slot === s) || null, characters: () => heroes.slice(),
    subscribe: () => () => {},
    server: { rpc: async (name, args) => { calls.push({ name, args }); return { ok: true, body: name === 'hr_chat_recent' ? { ok: true, party: null, clan: null, lines: [] } : { ok: true } }; } },
  };
  acct.social = { chat: new M.store.ChatStore({ account: acct, now: () => 1_800_000_000_000 }) };
  return { acct, calls };
}

/** The clock under test: its tick, and a now() the test moves. */
function mounted(M, acct, o = {}) {
  let now = 0;
  let hidden = false;
  const timers = { setTimer: (fn) => fn, clearTimer: () => {} };
  const m = M.shell.mountTownCriers({}, acct, { timers, now: () => now, hidden: () => hidden, rand: o.rand });
  const chat = acct.social.chat, said = new Map();
  return {
    at(ms) { now = ms; m.tick(); const on = chat.lines('global').filter((l) => l.npc); for (const l of on) said.set(l.id, l); return on; },
    /* every line ever said, also one taken back since */
    said: () => [...said.values()],
    hide(on) { hidden = on; },
    lines: () => chat.lines('global').filter((l) => l.npc),
  };
}

const tick = () => new Promise((ok) => setTimeout(ok, 0));

async function pureRules(M) {
  const fails = [];
  const fail = (m) => fails.push(m);
  const SH = M.shell;
  const { TOWN_CRIERS, CRIER_CLOCK, validateCriers } = M.data;
  const { t } = M.text;
  const stations = new Set(M.stations.STATIONS.map((s) => s.id));
  const windows = new Set(M.windows.SHELL_WINDOWS.map((w) => w.id));

  // TC-1
  {
    const bad = validateCriers(TOWN_CRIERS, stations);
    if (bad.length) fail('TC-1 ' + bad[0]);
    if (TOWN_CRIERS.length < 3) fail('TC-1 three criers to start (Tyler): ' + TOWN_CRIERS.length);
    /* TC-1b the Blessing line names the data's cut (blessings.js), never its own literal: the Shop reads the same row (play pass 11-28) */
    {
      const { BLESSING } = M.bless;
      const c = TOWN_CRIERS.find((x) => x.lines.some((l) => l.id === 'blessing'));
      const l = c && c.lines.find((x) => x.id === 'blessing');
      const words = l ? SH.cryLine({ crier: c, line: l, fact: true }, 0, 0).parts.map((x) => x.text).join('') : '';
      if (!words.includes(Math.round(BLESSING.cutPm / 10) + '%') || /quarter|half|{cut}/.test(words)) fail('TC-1b the Blessing line does not say the data cut ' + BLESSING.cutPm + 'pm: ' + JSON.stringify(words));
    }
    /* TC-1c no crier line reassures or narrates in the second person (copy-tonight QA #5: "You don't have to watch", guide §2 rule 6) */
    for (const [k, w] of Object.entries((await import('../src/data/text/criers.js')).CRIERS_TEXT)) if (/\byou don.t have to\b/i.test(w)) fail('TC-1c crier line ' + k + ' reassures: ' + JSON.stringify(w));
    /* every fact a line may key on is one the projection reader answers, and nothing else */
    const read = Object.keys(M.facts.crierFactsOf(hero(M)) || {}).sort().join(','), named = M.data.CRIER_FACTS.slice().sort().join(',');
    if (read !== named) fail('TC-1 CRIER_FACTS [' + named + '] and crierFactsOf [' + read + '] disagree');
    for (const c of TOWN_CRIERS) {
      for (const l of c.lines) {
        for (const k of ['say_', 'go_']) if (!M.text.hasText('criers.' + k + l.id)) fail('TC-1 crier ' + c.id + ' line ' + l.id + ' has no criers.' + k + l.id + ' row');
        const target = SH.crierTarget(c, l, { hunt: 'mill_cellar' });
        if (!target || !windows.has(target.win)) fail('TC-1 crier ' + c.id + ' line ' + l.id + ' links to no window the shell has: ' + JSON.stringify(target));
      }
    }
    /* the three Tyler named: the crier at the gate (Hunts), the smith (Temper on steps), Tamsin at her board */
    const by = Object.fromEntries(TOWN_CRIERS.map((c) => [c.id, c]));
    if (!by.crier || SH.crierTarget(by.crier, by.crier.lines[0], null).win !== 'hunts') fail('TC-1 the Town Crier\'s first line does not open Hunts');
    if (!by.smith || !by.smith.lines.some((l) => l.when === 'untempered' && SH.crierTarget(by.smith, l, null).tab === 'services')) fail('TC-1 the smith has no tempering line that opens the Services tab');
    if (!by.tamsin || by.tamsin.stand !== 'tally' || SH.crierTarget(by.tamsin, by.tamsin.lines[0], null).win !== 'tally') fail('TC-1 Tamsin does not stand at her board');
  }

  // TC-2
  {
    const cs = hero(M);
    const { acct, calls } = account(M, [cs]);
    acct.social.chat.start();
    await tick();
    const m = mounted(M, acct);
    if (m.at(0).length || m.at(CRIER_CLOCK.firstMs - SEC).length) fail('TC-2 a line came before the first gap');
    const got = m.at(CRIER_CLOCK.firstMs);
    if (got.length !== 1) fail('TC-2 after the first gap a fresh hero in town hears ' + got.length + ' lines, not one');
    const l = got[0];
    const crier = l && TOWN_CRIERS.find((c) => c.name === l.name);
    if (!crier) fail('TC-2 the line is not from a named crier: ' + JSON.stringify(l && l.name));
    else {
      const line = crier.lines.find((x) => l.id.startsWith('crier:' + crier.id + ':' + x.id + ':'));
      const words = l.parts.map((p) => p.text).join('');
      if (!line || !words.startsWith(t('criers.say_' + line.id, SH.NUMBERS))) fail('TC-2 the words are not the text home\'s row: ' + JSON.stringify(words));
      const link = l.parts.find((p) => p.goto);
      const want = line && SH.crierTarget(crier, line, null);
      if (!link || !want || link.goto.win !== want.win || link.text !== t('criers.go_' + line.id)) fail('TC-2 the line carries no link to the stand\'s window: ' + JSON.stringify(link));
      if (l.npc !== true || l.system || l.fromId || l.level !== null) fail('TC-2 a crier line reads as a player\'s or the server\'s: ' + JSON.stringify({ npc: l.npc, system: l.system, fromId: l.fromId, level: l.level }));
    }
    if (acct.social.chat.unread('global') !== 1) fail('TC-2 a crier line while Chat is closed counts unread: ' + acct.social.chat.unread('global'));
    if (calls.some((c) => c.name !== 'hr_chat_recent')) fail('TC-2 a crier sent something to the server: ' + calls.map((c) => c.name).join(','));
  }

  // TC-3
  {
    const cs = hero(M);
    const { acct } = account(M, [cs]);
    acct.social.chat.start();
    await tick();
    const m = mounted(M, acct);
    m.at(0);   // the clock first sees the hero in town
    const first = m.at(CRIER_CLOCK.firstMs);
    if (first.length !== 1) fail('TC-3 no first line');
    if (m.at(CRIER_CLOCK.firstMs + 10 * SEC).length !== 1) fail('TC-3 a second line came inside the gap');
    let now = CRIER_CLOCK.firstMs;
    const names = [first[0] && first[0].name];
    for (let i = 0; i < 2; i++) {
      now += CRIER_CLOCK.everyMs;
      const lines = m.at(now);
      if (lines.length !== i + 2) { fail('TC-3 at ' + (now / SEC) + ' s expected ' + (i + 2) + ' lines, got ' + lines.length); break; }
      names.push(lines[lines.length - 1].name);
    }
    for (let i = 1; i < names.length; i++) if (names[i] === names[i - 1]) fail('TC-3 two lines in a row from ' + names[i] + ': ' + names.join(' > '));
    if (new Set(names).size < 3) fail('TC-3 three lines did not go round all three criers: ' + names.join(' > '));
    /* A TIP IS SAID ONCE WHILE ITS SITUATION STANDS (QA pass 16 A: "Dying costs you XP. Each Blessing cuts..." three times in one sitting):
       an hour in town says each of the hero's five tips once, then nothing; a new task of Tamsin's is a new situation, and she says it */
    for (let s = now; s <= now + 60 * MIN; s += CRIER_CLOCK.everyMs) m.at(s);
    const ids = m.lines().map((l) => l.id.split(':').slice(1, 3).join('/'));
    /* EVERY TIP WHOSE SITUATION HOLDS, ONCE (QA pass 16 A and B, 12-targets 24.3): the hero's own facts name the tips, so a fresh hero with an
       empty bag hears no "Bag getting full?" (its bag_filling is false), and every other tip it has is said exactly once */
    const holds = (f) => { const x = M.facts.crierFactsOf(cs) || {}; return !!x[f]; };
    const want = TOWN_CRIERS.flatMap((c) => c.lines.filter((l) => holds(l.when) && SH.lineFact(l, M.facts.crierFactsOf(cs))).map((l) => c.id + '/' + l.id)).sort();
    if (want.length < 4) fail('TC-3 CONTROL: the fresh hero holds only ' + want.length + ' tips, so the hour proves nothing');
    if (ids.length !== want.length || ids.slice().sort().join() !== want.join()) fail('TC-3 an hour in town says a tip more than once, or not every tip: ' + ids.join(' > ') + ' (its tips: ' + want.join(', ') + ')');
    if (ids.includes('crier/storage')) fail('TC-3 an empty bag hears "Bag getting full?"');
    /* ...and a bag at 85 of 100 with Storage empty hears it, once in the hour */
    {
      const full = hero(M);
      const inv = Object.fromEntries(Array.from({ length: 85 }, (_, i) => ['stack_' + i, 1]));
      const read0 = full.read;
      full.read = (k) => (k === 'inventory' ? inv : k === 'state' ? Object.assign({}, read0('state'), { bank_cap: 100 }) : read0(k));
      const a2 = account(M, [full]).acct;
      a2.social.chat.start();
      await tick();
      const m2 = mounted(M, a2);
      for (let s = 0; s <= 70 * MIN; s += CRIER_CLOCK.everyMs) m2.at(s);
      const bag = m2.said().filter((l) => l.id.startsWith('crier:crier:storage:'));
      if (bag.length !== 1) fail('TC-3 a filling bag hears "Bag getting full?" ' + bag.length + ' times in an hour, want once');
    }
    cs.set('tally', Object.assign({}, cs.read('tally'), { held: [{ place: 0, task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', kills: 3, target: 25, done: false }] }));
    for (let s = now + 61 * MIN; s <= now + 80 * MIN; s += CRIER_CLOCK.everyMs) m.at(s);
    const owe = m.said().filter((l) => l.id.startsWith('crier:tamsin:owe:'));
    if (owe.length !== 1) fail('TC-3 a new task of Tamsin\'s is said ' + owe.length + ' times, want once');
    /* a Blessing bought, then run out: the situation came back, so its tip is said once more */
    const bless = (held) => cs.set('blessings', { permille: 0, tiers: [{ tier: 1, permille: 250, price: 100, held }] });
    bless(true);
    /* A LINE GOES WITH WHAT IT SPOKE OF (playtest loop 2026-12-20): the Blessing bought, the task paid: neither line stands over the chat any longer */
    if (!m.lines().some((l) => l.id.startsWith('crier:tamsin:owe:'))) fail('TC-3 CONTROL: Tamsin\'s open task is not in the chat');
    cs.set('tally', Object.assign({}, cs.read('tally'), { held: [] }));
    const after = m.at(now + 82 * MIN).map((l) => l.id);
    if (after.some((id) => /^crier:(tamsin:owe|crier:bless_free):/.test(id))) fail('TC-3 a line still stands after its task was paid or its Blessing bought: ' + after.join(', '));
    bless(false);
    for (let s = now + 84 * MIN; s <= now + 110 * MIN; s += CRIER_CLOCK.everyMs) m.at(s);
    const told = m.said().filter((l) => l.id.startsWith('crier:crier:bless_free:'));
    if (told.length !== 2) fail('TC-3 a Blessing that ran out is told ' + told.length + ' times in all, want 2 (once, and once on its return)');
    /* the pure pick, where only the turn rule tells: A spoke last and has a line never said, B's line was said once; B speaks */
    const A = { id: 'a', name: 'A', stand: 'tally', everyMs: CRIER_CLOCK.everyMs, lines: [{ id: 'x', when: 'no_task' }, { id: 'y', when: 'no_task' }] };
    const B = { id: 'b', name: 'B', stand: 'tally', everyMs: CRIER_CLOCK.everyMs, lines: [{ id: 'z', when: 'no_task' }] };
    const turn = SH.pickCry([A, B], { no_task: true }, { lastCrier: 'a', lastAt: 0, saidAt: {}, said: { 'a/x': 1, 'b/z': 1 }, started: 0 }, 10 * MIN);
    if (!turn || turn.crier.id !== 'b') fail('TC-3 the crier who spoke last speaks again while another has a line: ' + JSON.stringify(turn && [turn.crier.id, turn.line.id]));
  }

  // TC-10
  {
    const HEAR = 6 * 60 * MIN, kept = new Map(), had = globalThis.HearthriseStorage;
    globalThis.HearthriseStorage = { getJSON: (k, d) => (kept.has(k) ? JSON.parse(kept.get(k)) : d), setJSON: (k, v) => { kept.set(k, JSON.stringify(v)); return true; } };
    try {
      const keyOf = (l) => l.id.split(':').slice(1, 3).join('/');
      /* one page's life in town, `ms` long: the lines said, in order, and when */
      const visit = async (o, ms, rand) => {
        const cs = hero(M, o), { acct } = account(M, [cs]);
        acct.social.chat.start();
        await tick();
        const m = mounted(M, acct, { rand }), seen = new Set(), out = [];
        for (let at = 0; at <= ms; at += 20 * SEC) { m.at(at); for (const l of m.said()) if (!seen.has(l.id)) { seen.add(l.id); out.push({ key: keyOf(l), at, words: l.parts.map((p) => p.text).join('') }); } }
        return { out, facts: M.facts.crierFactsOf(cs) };
      };
      const { out, facts } = await visit({ done: true, lv: 12 }, HEAR);
      const fits = TOWN_CRIERS.flatMap((c) => c.lines.filter((l) => SH.lineFact(l, facts)).map((l) => c.id + '/' + l.id));
      if (fits.length < 25) fail('TC-10 a Level 12 hero has only ' + fits.length + ' tips to hear');
      if (out.map((x) => x.key).sort().join() !== fits.slice().sort().join()) fail('TC-10 a long stay does not say every tip once: ' + out.map((x) => x.key).join(' > '));
      for (let i = 1; i < out.length; i++) if (out[i].at - out[i - 1].at < CRIER_CLOCK.pointerMs) { fail('TC-10 two pointers ' + (out[i].at - out[i - 1].at) / SEC + ' s apart'); break; }
      for (const x of out) if (/[{}]|undefined|NaN/.test(x.words)) fail('TC-10 a line says a raw placeholder: ' + x.words);
      if (SH.NUMBERS.hours !== M.farm.WATER_WINDOW_H) fail('TC-10 the crop tip says ' + SH.NUMBERS.hours + ' h of watering, the Farm gives ' + M.farm.WATER_WINDOW_H);
      /* the Levels: a tip is quiet under its `from` and from its `below` on */
      for (const c of TOWN_CRIERS) for (const l of c.lines) {
        const at = (level) => SH.lineFact(l, { level, [l.when]: true });
        if (l.from > 1 && (at(l.from - 1) || !at(l.from))) fail('TC-10 ' + l.id + ' does not start at Level ' + l.from);
        if (l.below && (at(l.below) || !at(l.below - 1))) fail('TC-10 ' + l.id + ' does not stop at Level ' + l.below);
      }
      /* A RELOAD CARRIES ON: short visits, a page each, hear a new tip every time until all are heard (the Blessing tip came first on every load) */
      kept.clear();
      const loads = [];
      /* the lot pinned to the first tip: a page that forgot what it said repeats it every time, not only when the draw falls that way */
      for (let i = 0; i < 12; i++) loads.push((await visit({ done: true, lv: 12 }, CRIER_CLOCK.firstMs, () => 0)).out.map((x) => x.key).join());
      if (new Set(loads).size !== loads.length || loads.includes('')) fail('TC-10 twelve page loads repeat a tip: ' + loads.join(' > '));
      /* ...and with no Blessing held too, where the Blessing line is one among them */
      kept.clear();
      const bare = [];
      for (let i = 0; i < 12; i++) bare.push((await visit({ lv: 12, xp: 500, salts: 0, held: [{ place: 0, task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', kills: 25, target: 25, done: true }] }, CRIER_CLOCK.firstMs)).out.map((x) => x.key).join());
      if (bare.filter((k) => /bless/.test(k)).length > 1) fail('TC-10 the Blessing line comes on more than one of twelve loads: ' + bare.join(' > '));
      /* a line that can't wait goes ahead of every pointer */
      const urgent = SH.pickCry(TOWN_CRIERS, { level: 12, hunted: true, bag_filling: true }, { lastCrier: null, lastAt: null, saidAt: {}, said: { 'crier/storage': 9 }, told: {}, started: 0 }, CRIER_CLOCK.firstMs);
      if (!urgent || urgent.line.id !== 'storage') fail('TC-10 a filling bag waits behind a pointer: ' + JSON.stringify(urgent && urgent.line.id));
    } finally { globalThis.HearthriseStorage = had; }
  }

  // TC-4
  {
    const cs = hero(M, { hunt: { session_id: 's-1', hunt_id: 'mill_cellar', ended: false, session: {}, hero: {}, pose: { units: [] } } });
    const { acct } = account(M, [cs]);
    acct.social.chat.start();
    await tick();
    const m = mounted(M, acct);
    m.at(0);
    if (m.at(CRIER_CLOCK.firstMs).length || m.at(20 * MIN).length) fail('TC-4 a crier spoke while a hunt was viewed');
    cs.set('hunt', { session_id: 's-1', hunt_id: 'mill_cellar', ended: true, session: {}, hero: {}, pose: { units: [] } });
    if (m.at(20 * MIN + SEC).length) fail('TC-4 a line came the instant the hunt ended, before the first gap');
    if (m.at(20 * MIN + SEC + CRIER_CLOCK.firstMs).length !== 1) fail('TC-4 back in town, no crier line after the first gap');
  }

  // TC-5
  {
    const cs = hero(M, { residue: { tips: { on: false, at: 5 } } });
    const { acct } = account(M, [cs]);
    acct.social.chat.start();
    await tick();
    const m = mounted(M, acct);
    m.at(0);
    if (m.at(CRIER_CLOCK.firstMs).length || m.at(20 * MIN).length) fail('TC-5 a crier spoke with Show tips off');
    /* the Settings row, written through the model as the window does */
    const row = M.settings.SETTINGS.find((r) => r.id === 'ui.tips');
    const other = hero(M, { slot: 1 });
    const ctx = { character: cs, peers: () => [cs, other], hud: {} };
    if (!row || row.category !== 'interface' || row.type !== 'toggle' || row.bind.store !== 'switch' || row.bind.field !== M.tips.TIPS.field) fail('TC-5 no Show tips toggle in Settings > Interface bound to the tips switch: ' + JSON.stringify(row && row.bind));
    if (row && M.model.read(ctx, row) !== false) fail('TC-5 the row reads on while the pick says off');
    if (row && !M.model.write(ctx, row, true)) fail('TC-5 the row could not be written');
    if (!(cs.record.residue.tips && cs.record.residue.tips.on === true) || !(other.record.residue.tips && other.record.residue.tips.on === true)) fail('TC-5 the pick did not reach every open hero: ' + JSON.stringify([cs.record.residue.tips, other.record.residue.tips]));
    m.at(20 * MIN + SEC);   // the clock sees the hero again
    if (m.at(20 * MIN + SEC + CRIER_CLOCK.firstMs).length !== 1) fail('TC-5 Show tips on again, and no crier line came back');
  }

  // TC-12
  {
    const { acct } = account(M, [hero(M, { gm: true })]);
    acct.social.chat.start();
    await tick();
    const m = mounted(M, acct);
    m.at(0);
    if (m.at(CRIER_CLOCK.firstMs).length || m.at(20 * MIN).length) fail('TC-12 a crier spoke to the Game Master');
  }
  // TC-11
  {
    const row = (n, more) => Object.assign({ id: UID.slice(0, -1) + n, channel: 'global', from_id: UID.replace(/^1/, '2'), from_name: 'Maela', from_slot: 0, from_level: 12, body: 'line ' + n, created_at: '2027-01-15T08:00:0' + n + 'Z' }, more);
    const cs = hero(M), other = hero(M, { slot: 1 });
    const { acct } = account(M, [cs, other]), chat = acct.social.chat;
    chat.start();
    await tick();
    const m = mounted(M, acct);
    m.at(0);
    m.at(CRIER_CLOCK.firstMs);
    chat._take(row(1, { crier: true }), true);
    if (chat.lines('global').length !== 2 || chat.unread('global') !== 2) fail('TC-11 CONTROL: a tip and a paid line should both show and count: ' + chat.lines('global').length + ', ' + chat.unread('global'));
    const set = M.settings.SETTINGS.find((r) => r.id === 'chat.crier'), ctx = { character: cs, peers: () => [cs, other], hud: {} };
    if (!set || set.category !== 'chat_social' || M.model.read(ctx, set) !== true || !M.model.write(ctx, set, false)) fail('TC-11 no Town Crier setting under Chat & Social, on by default');
    if (M.model.read({ character: other, peers: () => [other], hud: {} }, set) !== false) fail('TC-11 the mute did not reach every open hero');
    chat._take(row(2, { crier: true }), true);
    chat._take(row(3), true);
    chat._take(row(4, { crier: true, from_id: UID }), true);
    const shown = chat.lines('global').map((l) => l.id.slice(-1)).join();
    if (shown !== '3,4') fail('TC-11 muted, Global shows ' + shown + ', want the player\'s line and this account\'s own paid one');
    if (chat.unread('global') !== 4) fail('TC-11 a muted line counts as unread: ' + chat.unread('global'));
    m.at(60 * MIN);
    m.at(60 * MIN + CRIER_CLOCK.firstMs);
    const again = account(M, [reloaded(M, cs)]).acct;
    again.social.chat._take(row(5, { crier: true }), true);
    if (again.social.chat.lines('global').length) fail('TC-11 the mute did not hold after a reload');
    M.model.write(ctx, set, true);
    if (chat.lines('global').length !== 5) fail('TC-11 on again, Global shows ' + chat.lines('global').length + ' lines, want the 5 held (a tip was said while muted, or a line was lost)');
  }

  // TC-6
  {
    const cs = hero(M);
    const { acct } = account(M, [cs]);
    acct.social.chat.start();
    await tick();
    const m = mounted(M, acct);
    m.at(0);
    m.at(CRIER_CLOCK.firstMs);
    if (m.lines().length !== 1) fail('TC-6 no line to keep');
    await acct.social.chat.refresh();
    if (m.lines().length !== 1) fail('TC-6 the chat\'s re-read dropped the crier\'s line');
  }

  // TC-7
  {
    const L = M.launcher;
    /* the cards read are the ACCOUNT's (src/session/account-coach.js, 1039): every hero of it, and every reload, holds the same coach */
    const coach = {};
    const taught = new M.accountCoach.AccountCoach(null, { read: ['sewer_task'] });
    const ctxOf = (cs, peers) => { if (!cs.accountCoach) cs.accountCoach = taught; for (const x of peers || []) if (!x.accountCoach) x.accountCoach = taught;
      return { character: cs, account: { characters: () => peers || [cs] }, wm: { openIds: () => [], rows: () => [], isOpen: () => false }, now: () => 1000 }; };
    /* (a bow and arrows in the bag, none loaded: No Ammunition, a card a server fact finishes. At Level 26, past the tutorial and the first three days
       (src/shell/coach-rest.js firstTownOf: before that a Got it in town quiets nothing), a Talent Point is the tip and the next goal the one after it) */
    const geared = (h) => { h.set('inventory', { bronze_arrows: 50 }); h.set('equipment', { weapon: 'shortbow' }); h.set('hunt_settings', { preset: 1, role: 'ranger', discipline: 'ranged', slots: [], store: [] });
      h.set('hunt_bests', { min_ms: 600000, grounds: { mill_cellar: {}, millrace_sewer: {} }, latest: null }); return h; };
    const pointed = (h) => { h.set('talents', { live: true, level: 26 }); return h; };
    const cs = geared(hero(M, { residue: { coach }, lv: 5 }));
    const card = L.heldCard(ctxOf(cs));
    if (!card || card.gotIt) { fail('TC-7 the fresh hero past the two Got it cards holds no card a server fact finishes: ' + JSON.stringify(card && card.id)); }
    else {
      const html = L.coachHtml(cs, card, false, false);
      if (!html.includes('data-hs-act="coach-got"') || !html.includes('data-hs-act="coach-off"')) fail('TC-7 the card offers no Got it or no Don\'t show tips: ' + html.slice(0, 200));
      /* Got it on it: hidden now, and after a reload; the chain is untouched (a reload with the server's next fact shows the next card) */
      const on = { closest: () => ({ getAttribute: () => card.id }) };
      L.actCoach(ctxOf(cs), {}, 'coach-got', { type: 'click', target: on });
      const hid = cs.record.residue.coach && cs.record.residue.coach.hid;
      if (!Array.isArray(hid) || !hid.includes(card.id)) fail('TC-7 Got it did not record the card hidden: ' + JSON.stringify(cs.record.residue.coach));
      /* ...and passed by, not held: the next card whose conditions hold shows, or none (2026-11-18: a hidden card held every later one) */
      const after = L.heldCard(ctxOf(cs));
      if (after && after.id === card.id) fail('TC-7 the card is still held after Got it');
      /* A TIP HOLDS UNTIL ITS SITUATION CHANGES (QA pass 16 A: each Got it raised the next tip at once, three in a minute): what the press would
         raise waits for this visit (it is there: the same reads without the quiet mark show it), and through a reload */
      const read = new M.accountCoach.AccountCoach(null, { read: ['sewer_task'] }), own = (h) => { h.accountCoach = read; return ctxOf(h); };
      const late = pointed(hero(M, { residue: { coach }, lv: 26 })), tip = L.heldCard(own(late));
      if (!tip || tip.id !== 'talent_point') fail('TC-7 CONTROL: a Level 26 hero with a Talent Point holds ' + JSON.stringify(tip && tip.id));
      L.actCoach(own(late), {}, 'coach-got', { type: 'click', target: { closest: () => ({ getAttribute: () => 'talent_point' }) } });
      const c0 = late.record.residue.coach || {}, raised = L.heldCard(own(pointed(hero(M, { residue: { coach: {} }, lv: 26 }))));
      if (!raised || raised.id === 'talent_point' || !c0.quiet) fail('TC-7 Got it kept no card quiet: ' + JSON.stringify([c0, raised && raised.id]));
      if (L.heldCard(own(late))) fail('TC-7 Got it raised the next tip at once: ' + JSON.stringify(L.heldCard(own(late)).id));
      if (L.heldCard(own(pointed(reloaded(M, late))))) fail('TC-7 the quiet card shows after a reload on the same visit');
      const again = geared(reloaded(M, cs));
      const back = L.heldCard(ctxOf(again));
      if (back && back.id === card.id) fail('TC-7 the card came back after a reload');
      /* the server's chain moved on: the next card shows */
      const next = reloaded(M, cs, { lv: 5, hunt: { session_id: 's-1', hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'left' }, hero: {}, pose: { units: [] } } });
      const nc = L.heldCard(ctxOf(next));
      if (!nc || nc.id === card.id) fail('TC-7 after the server\'s fact the next card does not show: ' + JSON.stringify(nc && nc.id));
      /* Don't show tips: the switch off for every open hero, now and after a reload; the setting brings the card back, now and after a reload */
      const fresh = hero(M, { residue: { coach } }), peer = hero(M, { slot: 1 });
      if (!L.heldCard(ctxOf(fresh, [fresh, peer]))) fail('TC-7 a second fresh hero holds no card');
      L.actCoach(ctxOf(fresh, [fresh, peer]), {}, 'coach-off', { type: 'click', target: on });
      if (!(fresh.record.residue.tips && fresh.record.residue.tips.on === false) || !(peer.record.residue.tips && peer.record.residue.tips.on === false)) fail('TC-7 Don\'t show tips did not turn the switch off for every open hero: ' + JSON.stringify([fresh.record.residue.tips, peer.record.residue.tips]));
      /* (the tutorial's own way on stays: a door the hunt waits at, the page and button that start it. A hero past it holds nothing, 2026-12-25) */
      const quiet = (c) => c === null || !!(c.door || c.start || c.page), old = pointed(hero(M, { residue: { coach: {} }, lv: 26 }));
      if (!L.heldCard(ctxOf(old))) fail('TC-7 CONTROL: the hero past the tutorial holds no card with tips on');
      L.actCoach(ctxOf(old), {}, 'coach-off', { type: 'click', target: on });
      if (L.heldCard(ctxOf(old)) !== null) fail('TC-7 a hero past the tutorial holds a card with tips off');
      if (!quiet(L.heldCard(ctxOf(fresh, [fresh, peer])))) fail('TC-7 a card is held with tips off');
      const r1 = reloaded(M, fresh), r2 = reloaded(M, peer, { slot: 1 });
      if (!quiet(L.heldCard(ctxOf(r1, [r1, r2])))) fail('TC-7 tips came back after a reload');
      const row = M.settings.SETTINGS.find((r) => r.id === 'ui.tips');
      M.model.write({ character: r1, peers: () => [r1, r2], hud: {} }, row, true);
      if (!L.heldCard(ctxOf(r1, [r1, r2]))) fail('TC-7 the setting on did not bring the card back');
      const r3 = reloaded(M, r1), r4 = reloaded(M, r2, { slot: 1 });
      if (!L.heldCard(ctxOf(r3, [r3, r4]))) fail('TC-7 the setting on did not survive a reload');
    }
  }

  // TC-8 THE BAG LINE WAITS FOR A FILLING BAG (QA pass 16 B, 12-targets 24.3: "Bag getting full?" at 19 of 100 spaces). With an empty
  // Storage, the line keys on the bag only from CRIER_BAG_FULL_PM of the server's bank_cap: never at 19 of 100, always at 80; a Storage in use
  // or a bag the server has not sent says nothing.
  {
    const bagOf = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['stack_' + i, 1]));
    const filling = (n, o = {}) => {
      const cs = hero(M);
      const sec = sections(M);
      cs.read = (k) => (k === 'inventory' ? (o.noBag ? undefined : bagOf(n)) : k === 'state' ? Object.assign({}, sec.state, { bank_cap: 100 }) : k === 'bank' && o.bank ? o.bank : sec[k]);
      return (M.facts.crierFactsOf(cs) || {}).bag_filling;
    };
    const at = M.data.CRIER_BAG_FULL_PM / 10;
    if (filling(19) !== false) fail('TC-8 an empty Storage and 19 of 100 stacks says "Bag getting full?"');
    if (filling(at - 1) !== false) fail('TC-8 ' + (at - 1) + ' of 100 stacks counts as filling');
    if (filling(at) !== true) fail('TC-8 ' + at + ' of 100 stacks and an empty Storage is not a filling bag');
    if (filling(95, { bank: { bread: 3 } }) !== false) fail('TC-8 a bag past the line with Storage in use still says it');
    if (filling(95, { noBag: true }) !== false) fail('TC-8 no bag from the server reads as filling');
  }
  // TC-9: the smith calls a hero who can press Temper: the salts its first rank takes are in the bag or Storage
  {
    const calls = (salts, stored) => { const cs = hero(M, { salts }), read = cs.read; cs.read = (k) => (k === 'bank' ? { temper_salts: stored } : read(k)); return M.facts.crierFactsOf(cs).untempered; };
    if (calls(0, 0) !== false || calls(3, 0) !== false) fail('TC-9 the smith calls a hero short of the salts');
    if (calls(4, 0) !== true || calls(1, 3) !== true) fail('TC-9 the smith is quiet to a hero holding the salts');
  }
  return fails;
}

/* ── THE MUTANTS: each must turn a rule red. ── */
const MUTANTS = [
  ['TC-12 the criers call the Game Master', 'src/shell/town-criers.js', ' || gmOf(cs) || hidden()', ' || hidden()'],
  ['the smith calls a hero with no salts (new-player test 2026-12-22)', 'src/session/crier-facts.js', "\n      && heldOf(bag, r.quote.kit) + heldOf(bank, r.quote.kit) >= r.quote.kits)", ')'],
  ['the smith never sees salts in Storage', 'src/session/crier-facts.js', ' + heldOf(bank, r.quote.kit)', ''],
  ['a line stands after its task is paid', 'src/shell/town-criers.js', '    takeBack(cs);\n', ''],
  ['a re-read drops the crier\'s lines', 'src/social/chat-store.js', "(tab === 'system' && l.system) || l.npc === true", "tab === 'system' && l.system"],
  ['the same crier twice in a row', 'src/shell/town-criers.js', 'const pool = others.length ? others : fits;', 'const pool = fits;'],
  ['a tip said is said again', 'src/shell/town-criers.js', 'if (fact && !(clock.told && clock.told[key] === factMark(fact))) fits.push(', 'if (fact) fits.push('],
  ['a new task is never said', 'src/shell/town-criers.js', 'if (!lineFact(l, facts)) delete clock.told[', 'if (false) delete clock.told['],
  ['a reload starts the tips over (Tyler 2026-12-23)', 'src/shell/town-criers.js', 'said: heard(), told', 'said: {}, told'],
  ['the pointers come as fast as the calls', 'src/shell/town-criers.js', 'now - clock.lastAt < CRIER_CLOCK.pointerMs) continue;', 'false) continue;'],
  ['a tip ignores its Levels', 'src/shell/town-criers.js', '!(facts.level < line.from) && !(facts.level >= line.below) && ', ''],
  ['a full bag waits its turn', 'src/shell/town-criers.js', 'urgent.length ? urgent : pool', 'pool'],
  ['no gap between lines', 'src/shell/town-criers.js', "const gap = clock.lastAt === null ? CRIER_CLOCK.firstMs : CRIER_CLOCK.everyMs;", 'const gap = clock.lastAt === null ? CRIER_CLOCK.firstMs : 0;'],
  ['the criers talk over a viewed hunt', 'src/shell/town-criers.js', '|| (h && !h.ended) ||', '|| false ||'],
  ['a muted crier still speaks', 'src/shell/town-criers.js', ' || !switchOn(account.characters(), CRIER_SHOWN)', ''],
  ['a muted line shows', 'src/social/chat-store.js', '&& !this._crierOn() ? all.filter(', '&& false ? all.filter('],
  ['a muted line counts as unread', 'src/social/chat-store.js', ' && !this._muted(l)) this', ') this'],
  ['the mute hides a line its own player paid for', 'src/social/chat-store.js', '(l.crier === true && l.fromId !== this._account.userId)', 'l.crier === true'],
  ['the criers ignore Show tips', 'src/shell/town-criers.js', '|| !switchOn(account.characters(), TIPS)', '|| false'],
  ['the line loses its link', 'src/shell/town-criers.js', 'if (target) parts.push(', 'if (false) parts.push('],
  ['a hero who has hunted is told the gate', 'src/session/crier-facts.js', 'unhunted: lv.xp === 0,', 'unhunted: true,'],
  ['Got it raises the next tip at once', 'src/shell/launcher-coach.js', '    if (!firstHourOf(cs) && !firstTownOf(cs) && (!live || live.id === card.id)) markCoachQuiet(cs, ctx.account);', ''],
  ['the coach ignores its quiet card', 'src/shell/launcher-coach.js', 'if (card && quietOn(cs, card)) { HELD.delete(cs); return pacedBehind(cs, card, without); }', ''],
  ['the coach ignores a hidden card','src/shell/launcher-coach.js', '    hid: coachHidOf(cs),\n', ''],
  ['the bag line comes at any bag (QA pass 16 B: 19 of 100)', 'src/session/crier-facts.js', '&& bag.length * 1000 >= cap * CRIER_BAG_FULL_PM,', '&& bag.length >= 0,'],
  ['the coach ignores Show tips', 'src/shell/launcher-coach.js', 'if (cs && !tipsOn(ctx)) {', 'if (false) {'],
  ['Got it records nothing on a server-fact card', 'src/shell/launcher-coach.js', 'if (card.gotIt || readable(card)) markCoachRead(cs, card); else markCoachHid(cs, card);', 'if (card.gotIt || readable(card)) markCoachRead(cs, card);'],
  ['Don\'t show tips presses nothing', 'src/shell/launcher-coach.js', "if (action === 'coach-off') { setSwitch(heroesOf(ctx), TIPS, false, serverNowOf(cs)); return true; }", "if (action === 'coach-off') return true;"],
];

function copySrc() {
  const tmp = mkdtempSync(join(tmpdir(), 'hr-criers-'));
  cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true, filter: (p) => !/[\\/]vendor([\\/]|$)/.test(p.slice(ROOT.length)) });
  return tmp;
}

const loadAt = load;

async function main() {
  if (process.argv.includes('--mutate')) {
    let bad = 0;
    for (const [name, file, from, to] of MUTANTS) {
      const tmp = copySrc();
      try {
        const text = readFileSync(join(tmp, file), 'utf8');
        if (!text.includes(from)) { console.log('  ✗ ' + name + ' — anchor not found in ' + file); bad++; continue; }
        writeFileSync(join(tmp, file), text.replace(from, to));
        let fails;
        try { fails = await pureRules(await loadAt(tmp)); } catch (e) { fails = ['HARNESS threw: ' + e.message]; }
        const named = fails.filter((f) => /^TC-\d/.test(f));
        if (named.length) console.log('  ✓ ' + name + ' — caught (' + named[0].split(' ')[0] + ')');
        else { console.log('  ✗ ' + name + ' — NOT caught' + (fails.length ? ' (' + fails[0].slice(0, 120) + ')' : '')); bad++; }
      } finally { rmSync(tmp, { recursive: true, force: true }); }
    }
    console.log(bad ? 'town-criers --mutate: ' + bad + ' escaped' : 'town-criers --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught');
    process.exit(bad ? 1 : 0);
  }
  let fails;
  try { fails = await pureRules(await loadAt(ROOT)); } catch (e) { console.error('town-criers: harness error', e); process.exit(2); }
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? 'town-criers: ' + fails.length + ' RED' : 'town-criers: the rows, a fresh hero\'s first line, the clock, a viewed hunt, the switch, the re-read, and no tip is mandatory');
  process.exit(fails.length ? 1 : 0);
}

if (isMain(import.meta.url)) main();
