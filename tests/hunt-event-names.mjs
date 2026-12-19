#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-event-names.mjs — EVERY HUNT EVENT REACHES THE SCREEN NAMED (lane/client-talent-floaters, 2026-11-23).
//
//   node tests/hunt-event-names.mjs            the guard (pure Node: the real engine plays a hunt, the real view modules read it)
//   node tests/hunt-event-names.mjs --mutate   every planted defect must turn its arm red
//
// mutant-anchors: src/hunt-view/combat-log.js src/hunt-view/scene.js src/hunt-view/death-explain.js src/render/source-names.js src/shell/widgets/bits.js src/shell/hunt-report.js
// ci-step: client-guards | Every hunt event reaches the screen named (a talents-on hunt's log lines, floats and report names, every status and piece)
// ci-run: node tests/hunt-event-names.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-event-names.mjs --mutate
//
// WHY. The engine pieces the Roads, Signatures and Traits share (lane/talent-effects) put new ids on old events: a Mending tick names its
// status, a Shield Priest heal its reaction, a Bodyguard's share and an overkill their engine piece, Frozen Ground lays Chill every
// second. With the talents switch on the log read "is affected by frozen_ground", a heal over time floated a damage number on the hero
// it healed, and Cold Iron's Chill wrote a line on every melee blow. THE PLAY: Muster Barrows at Level 60, a Steady four whose tank and
// healer carry the Roads (the switch forced on in-test: the build hunt-settle.js memberInput hands heroSetup when `talents.live`), played
// on the real settle (tests/hunt-core/fixtures/play-ground.mjs). THE UNIVERSE: every id the engine can put on an event (every status row,
// every reaction a Roads node grants, every engine piece a blow names itself in src/core/hunt), each also sent through the view.
//   EN-PLAY    the play reached the pieces it is here for (Mending laid and ticking, Frozen Ground, Chill, Sapped)
//   EN-NAME    every id is named by a row, a text row or the Roads node that grants it (src/render/source-names.js nameOf), and the
//              analyzer's attacks read the same name (src/shell/widgets/bits.js abilityName)
//   EN-LOG     every event's combat log line names its source in words (never its id), a status by what it does (a harmful one
//              affects, a helpful one is gained, a ground patch is left), a Bodyguard's share as the guard's own line; plain text
//   EN-HEAL    every heal the engine lands names what made it (a move, status, reaction or leech, a monster's spell, a food's item); its
//              log line names it too ("with Cooked Shrimp"), a party heal names each hero it lands on, its caster too, and a heal of
//              nothing is no line (QA pass 9: "Tessaly heals for 6.", "Mirelle heals for 0 with Circle of Renewal")
//   EN-HERO    a hero is named, never its role key (QA pass 15 B: "Giant Rat hits Tank"): the party's one member of that role, else "Ally"
//   EN-ONCE    the log says a status once until it ends (no refresh is news), and says nothing of a dead unit's statuses
//   EN-FLOAT   the screen's floats (src/hunt-view/scene.js): a status tick floats nothing of its own (its dmg or heal does), a heal of
//              nothing floats nothing, a heal is never a damage number, a `dot` flies no bolt, every float is words or a number in a
//              colour tokens.css holds (--world-float-<kind>)
//   EN-GROUND  EVERY PLACE THE SERVER CAN SEND, BY ITS NAME (QA pass 11 B: Character > Deaths read "Died in millrace_sewer_called"): every hunt id of the
//              catalogue (listed grounds, staged ones, called rooms, halls, training grounds, the Tower, the Catacombs' wings), fed to each surface
//              that says where (the Deaths tab, the death popup, the end card's title, a hero's assignment, Friends, the clan, a server notice), reads
//              its name and no id; a killer is named, never spelled; and no client module keeps its own id -> name map or falls back to the id
//   EN-REPORT  the hunt report's healing names each heal's source (src/shell/hunt-report.js ledgerLines)
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, mkdtempSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { harnessFail, verdict } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/* every client module's source, by its path (the rule that no surface keeps its own names) */
function clientFiles(src) {
  const out = [];
  for (const dir of ['app', 'shell', 'hunt-view', 'social', 'session', 'render']) for (const f of readdirSync(join(src, dir), { recursive: true })) {
    if (String(f).endsWith('.js')) out.push([dir + '/' + String(f).split(String.fromCharCode(92)).join('/'), readFileSync(join(src, dir, String(f)), 'utf8')]);
  }
  return out;
}

async function load(root) {
  const u = (p) => import(pathToFileURL(join(root, p)).href);
  return { L: await u('src/hunt-view/combat-log.js'), S: await u('src/hunt-view/scene.js'), B: await u('src/shell/widgets/bits.js'),
    W: await u('src/shell/hunt-report.js'), ST: await u('src/data/statuses.js'), TD: await u('src/data/talents.js'),
    MR: await u('src/data/monster-roles.js'), DE: await u('src/hunt-view/death-explain.js'),
    LOG: (await u('src/data/text/log.js')).LOG_TEXT, AB: (await u('src/data/abilities.js')).ABILITIES,
    D: await u('src/data/hunts.js'), G: await u('src/data/hunt-grounds.js'), DT: await u('src/shell/windows/character/deaths.js'), DP: await u('src/shell/death-popup.js'),
    SM: await u('src/hunt-view/summary-model.js'), PS: await u('src/session/party-sections.js'), FR: await u('src/shell/windows/friends.js'), CL: await u('src/shell/windows/clan.js'),
    CH: await u('src/social/chat-lines.js'), MON: (await u('src/data/monsters.js')).MONSTERS, client: clientFiles(join(root, 'src')),
    /* the resolver this lane added: absent on an older tree, which reads red (EN-NAME), not a harness */
    SN: await u('src/render/source-names.js').catch(() => null),
    tokens: readFileSync(join(root, 'src/styles/tokens.css'), 'utf8'),
    core: readdirSync(join(root, 'src/core/hunt')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(root, 'src/core/hunt', f), 'utf8')) };
}

/* ── THE PLAY (once, on this tree's engine: the mutants plant only the view) ── */
const ORDER = ['r1', 'r2', 'r3', 'x1', 'w1', 'r4', 'r5', 'x2', 'w2'];
/* a road walked to its picks: stones, crossroads I and II, the waystones */
function road(move, x1, x2) {
  const b = {};
  for (const s of ORDER) b[move + '.' + s] = s === 'x1' ? x1 : s === 'x2' ? x2 : true;
  return b;
}
const TANK = { ...road('challenge', 'long_hold', 'mended'), ...road('frost_slam', 'long_frost', 'cold_ground'), ...road('shelter', 'steady_shelter', 'ready_shelter'),
  ...road('greater_mend', 'split_mending', 'thrifty_mending'), 'border.shield_restoration.town': 'use_greater_mend', 'border.shield_restoration.x': 'taunting_guard',
  'border.shield_restoration.vow': true, 'vow.cold_iron': true, 'vow.bodyguard': true };
const HEAL = { ...road('mend', 'steady_mend', 'light_mend'), ...road('greater_mend', 'split_mending', 'lingering_mending'), ...road('circle_of_renewal', 'lasting_circle', 'mana_circle'),
  ...road('spring_tide', 'high_tide', 'clearing_tide'), ...road('green_sickness', 'draining_sickness', 'weakening_sickness'), 'vow.lifeline': true };
const slot = (id) => ({ action: { type: 'ability', id }, conditions: [], join: 'and' });
/* the tank's bar holds no Challenge, so the pack's blows reach the back row and the Bodyguard's share lands */
const BARS = { tank: ['frost_slam', 'shelter'], healer: ['greater_mend', 'circle_of_renewal', 'spring_tide', 'green_sickness', 'mend'] };

async function play() {
  const { loadPlay } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
  const P = await loadPlay(ROOT);
  const events = [], heroes = new Map();
  const ground = 'muster_barrows';
  P.run(ground, 60, ['tank', 'ranger', 'mage', 'healer'], { spanMs: 900000, windowMs: 600000, secret: '-4611686018427387904',
    options: () => ({ risk: 'steady', danger: 570 }), roads: (role, i) => (i === 0 ? TANK : i === 3 ? HEAL : null),
    bar: (role) => [...(BARS[role] || []).map(slot), ...P.refBar(ground)],
    onWindow: (out) => {
      for (const p of out.members || []) if (p.hunt && Number.isInteger(p.hunt.unit_id)) heroes.set(p.hunt.unit_id, { role: String(p.key).split(':')[1], name: 'Hero ' + p.hunt.unit_id });
      for (const e of out.events || []) if (e && typeof e === 'object') events.push(Object.freeze({ ...e, key: 'p' + events.length }));
    } });
  return { events, heroes };
}

/* ── the words ── */
const plain = (s) => typeof s === 'string' && s.length > 0 && !/[;—–_]|undefined|null|NaN/.test(s);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* a raw id written as it is ("frozen_ground", "chill" as a word, never "Chill" or "bleeding") */
const rawIn = (text, id) => typeof id === 'string' && /[a-z]/.test(id) && new RegExp('(^|[^A-Za-z])' + esc(id) + '([^A-Za-z]|$)').test(text);
const fill = (row, vars) => row.replace(/\{([a-zA-Z]+)\}/g, (_, k) => String(vars[k]));
/* the ids an event names its source by */
const idsOf = (ev) => [ev.status, ev.ability, ev.spell].filter((x) => typeof x === 'string' && x && x !== 'basic');
const srcOf = (ev) => (ev.type === 'heal' ? ev.ability || ev.spell || null : ev.type === 'dmg' && ev.ability !== 'basic' ? ev.ability : null);

/* every id the engine can put on an event: the status rows, every reaction a Roads node grants, every piece a blow names itself, and
   the spell each monster role casts on a formula ground (monster-roles.js roleSpellId: `mf_brute`) */
function universe(X) {
  const reacts = new Set();
  for (const n of X.TD.TALENT_NODES) for (const e of [...(n.effects || []), ...(n.options || []).flatMap((o) => o.effects || [])]) if (e.kind === 'react') reacts.add(e.id);
  const pieces = new Set();
  for (const src of X.core) for (const m of src.matchAll(/\{\s*id:\s*'([a-z_]+)',\s*dot:\s*true/g)) pieces.add(m[1]);
  const derived = [], sid = typeof X.MR.roleSpellId === 'function' ? X.MR.roleSpellId : null;
  for (const [role, R] of Object.entries(sid ? X.MR.MONSTER_ROLES : {})) {
    if (R.windup) derived.push(sid(role));
    if (R.mend) derived.push(sid(role, true));
  }
  return { statuses: Object.keys(X.ST.STATUSES), reacts: [...reacts], pieces: [...pieces], derived };
}

/* events made for every id of the universe, beside the played ones: a status on and off a hero and a monster, a heal from every
   reaction and status, a blow from every piece (from a monster at a hero, and from the ranger at a monster) */
function madeEvents(U, P) {
  const hero = [...P.heroes.keys()][0], ranger = [...P.heroes].find(([, h]) => h.role === 'ranger'), mon = 999;
  const out = [];
  const add = (e) => out.push(Object.freeze({ atMs: 1000, key: 'm' + out.length, ...e }));
  for (const s of U.statuses) for (const t of [hero, mon]) { add({ type: 'status_on', t, status: s, stacks: 1 }); add({ type: 'status_off', t, status: s }); }
  for (const id of [...U.reacts, ...U.statuses]) add({ type: 'heal', u: hero, t: hero, amount: 12, ability: id });
  for (const id of U.pieces) { add({ type: 'dmg', u: mon, t: hero, amount: 9, ability: id, element: null, dot: true }); add({ type: 'dmg', u: ranger ? ranger[0] : hero, t: mon, amount: 9, ability: id, element: null, dot: true }); }
  for (const id of U.derived) add({ type: 'dmg', u: mon, t: hero, amount: 30, ability: id, element: null });
  add({ type: 'status_tick', t: hero, status: 'mending', amount: 7, heals: true });
  add({ type: 'heal', u: hero, t: hero, amount: 0 });
  return out;
}

function namerOf(P) {
  return { name: (u) => (P.heroes.has(u) ? P.heroes.get(u).name : Number.isInteger(u) ? 'Wight' : 'Someone'), isHero: (u) => P.heroes.has(u),
    shoots: () => false, guarded: () => false, wave: null };
}

const ARMS = {
  'EN-GROUND': (X) => {
    const out = [];
    const ids = Object.keys(X.D.HUNT_INDEX);
    for (const g of [X.G.HUNT_GROUNDS, X.G.CALLED_GROUNDS, X.G.HALL_GROUNDS, X.G.TRAINING_GROUNDS, X.G.TOWER_GROUNDS].flatMap((m) => Object.values(m || {}))) {
      if (g.hunt && !X.D.HUNT_INDEX[g.hunt]) out.push('ground ' + g.id + ' plays on a hunt with no name: ' + g.hunt);
    }
    for (const kind of ['millrace_sewer_called', 'the_burning_tower', 'mill_cellar']) if (!ids.includes(kind)) out.push('CONTROL: the catalogue holds no ' + kind);
    if (!ids.some((i) => /_hall$/.test(i)) || !ids.some((i) => X.D.HUNT_INDEX[i].train) || !ids.some((i) => /^unmarked_/.test(i))) out.push('CONTROL: the catalogue holds no hall, no training ground or no wing');
    const cs = (hunt) => ({ read: (k) => (k === 'name' ? 'Ulla' : k === 'state' ? { active_kind: 'combat', active_id: hunt } : null), record: { residue: {} } });
    const SAYS = {
      'the Deaths tab': (id) => X.DT.whereWords({ hunt: id }),
      'the death popup': (id) => X.DP.deathWords(cs(id), { session: 's', row: { hunt: id, monster: null, xp: null, xpLost: {}, saved: undefined, levelFrom: null, levelTo: null } }).title,
      'the end card': (id) => X.SM.groundTitle({ hunt: id }),
      'a hero\'s assignment': (id) => X.PS.assignmentOf(cs(id)).text,
      'Friends': (id) => X.FR.doingWords({ online: true, doing: { kind: 'hunting', hunt: id } }),
      'the clan': (id) => X.CL.memberLine({ level: 5, role: 'member', online: true, doing: { kind: 'hunting', hunt: id } }),
      'a server notice': (id) => X.CH.partsOf('x [[hunt:' + id + ']]', true).map((p) => p.text || '').join(''),
    };
    for (const id of ids) for (const [where, say] of Object.entries(SAYS)) {
      const words = say(id), row = X.D.HUNT_INDEX[id];
      const named = words.toLowerCase().includes(row.name.toLowerCase()) || (row.train && /^Training /.test(words));
      if (!named || /_|undefined|null/.test(words) || rawIn(words, id)) out.push(where + ' names ' + id + ' ' + JSON.stringify(words));
    }
    /* a killer the last seconds saw no blow of is named too */
    for (const id of ['rat_king_called', 'rat']) {
      const ex = X.DE.explainDeaths([{ type: 'death', key: 'd1', u: 1, atMs: 1000, monster: id }], { whoOf: () => ({ name: 'Ulla' }) });
      const l = ex.deaths[0].lines.join(' ');
      if (!l.includes('came from a ' + X.MON[id].name + '.')) out.push('the death card names its killer ' + JSON.stringify(l));
    }
    /* the class, at its source: one home for the name (party-sections.js huntName, HUNT_INDEX) */
    for (const [f, src] of X.client) {
      if (/new Map\(\s*HUNTS\b/.test(src)) out.push(f + ' keeps its own names for the listed hunts');
      const m = /\.name\)?\s*\|\|\s*([A-Za-z.]*\bhunt(?:Id)?)\b(?!\w|\()/.exec(src);
      if (m) out.push(f + ' falls back to the id: ' + m[0]);
    }
    return out;
  },

  'EN-PLAY': (X, P) => {
    const out = [];
    const has = (f, what) => { if (!P.events.some(f)) out.push('the play never reached ' + what + ': the pieces this guard reads are not played'); };
    has((e) => e.type === 'status_on' && e.status === 'mending', 'a heal laid over time (Steady Mend, Lasting Circle)');
    has((e) => e.type === 'status_tick' && e.status === 'mending' && e.heals === true, 'a Mending tick');
    has((e) => e.type === 'heal' && e.ability === 'mending', 'a heal naming its status');
    has((e) => e.type === 'status_on' && e.status === 'frozen_ground', 'Cold Ground\'s patch');
    has((e) => e.type === 'status_on' && e.status === 'chill', 'Chill');
    has((e) => e.type === 'status_on' && e.status === 'sapped', 'Weakening Sickness\'s Sapped');
    return out;
  },
  'EN-NAME': (X, P) => {
    if (!X.SN) return ['no resolver names a hunt event\'s source (src/render/source-names.js)'];
    const out = [];
    const U = universe(X);
    if (!U.pieces.includes('bodyguard') || !U.pieces.includes('carry')) out.push('the piece scan found ' + JSON.stringify(U.pieces) + ': it reads the wrong tree');
    if (!U.derived.length) out.push('no monster role casts a derived spell: the role scan reads the wrong tree');
    const ids = new Set([...U.statuses, ...U.reacts, ...U.pieces, ...U.derived, ...P.events.flatMap(idsOf)]);
    for (const id of ids) {
      const n = X.SN.nameOf(id);
      if (!plain(n) || rawIn(n, id)) out.push(id + ' is named ' + JSON.stringify(n));
      else if (X.B.abilityName(id) !== n) out.push('the analyzer calls ' + id + ' ' + JSON.stringify(X.B.abilityName(id)) + ', not ' + n);
    }
    /* a reaction named like a move or a status would be called that instead */
    for (const id of U.reacts) if (U.statuses.includes(id) || U.pieces.includes(id) || X.SN.nameOf(id) !== reactNode(X, id)) out.push('reaction ' + id + ' is not named by the node that grants it');
    /* one reaction id, one name: two nodes granting one id under two names would both read as the first */
    const names = new Map();
    for (const n of X.TD.TALENT_NODES) for (const [list, name] of [[n.effects, n.n], ...(n.options || []).map((o) => [o.effects, o.n])]) {
      for (const e of list || []) if (e.kind === 'react') names.set(e.id, (names.get(e.id) || new Set()).add(name));
    }
    for (const [id, s] of names) if (s.size > 1) out.push('reaction ' + id + ' is granted under ' + s.size + ' names (' + [...s].join(', ') + '): give each its own id');
    return out;
  },
  'EN-LOG': (X, P) => {
    const out = [];
    const n = namerOf(P), U = universe(X);
    for (const ev of [...P.events, ...madeEvents(U, P)]) {
      const l = X.L.lineOf(ev, n);
      if ((ev.type === 'status_on' || ev.type === 'status_off') && !l) { out.push(ev.type + ' ' + ev.status + ' writes no line'); continue; }
      if (!l) continue;
      const tag = ev.type + ' ' + idsOf(ev).join('/') + ': ' + JSON.stringify(l.text);
      if (!plain(l.text)) { out.push('not plain words: ' + tag); continue; }
      const raw = idsOf(ev).find((id) => rawIn(l.text, id));
      if (raw) { out.push('the line writes the id ' + raw + ': ' + tag); continue; }
      if (ev.type === 'status_on' || ev.type === 'status_off') {
        const want = statusLine(X, ev, n.name(ev.t));
        if (l.text !== want) out.push('a status reads ' + JSON.stringify(l.text) + ', not ' + JSON.stringify(want));
        continue;
      }
      if (ev.type === 'dmg' && ev.ability === 'bodyguard') {
        if (!l.text.startsWith(n.name(ev.t)) || l.type !== 'taken') out.push('a Bodyguard\'s share reads as the monster\'s blow: ' + tag);
        continue;
      }
      const src = srcOf(ev);
      const name = src && X.SN ? X.SN.nameOf(src) : null;
      if (src && !(name && l.text.includes(name))) out.push('the line does not name its source ' + src + ' (' + name + '): ' + tag);
    }
    /* the death card's killing blow (death-explain.js) names a formula monster's spell as it names a catalogue one */
    for (const id of U.derived) {
      const evs = [{ id: 'b', type: 'dmg', u: 999, t: 1, amount: 40, ability: id, an: 'Wight', atMs: 900 }, { id: 'd', type: 'death', u: 1, monster: 'wight', atMs: 1000 }];
      const said = X.DE.explainDeaths(evs, { whoOf: () => ({ name: 'Bran', others: [] }) }).deaths[0];
      const name = X.SN ? X.SN.nameOf(id) : null;
      if (!said || !name || !said.lines.some((x) => x.includes('’s ' + name))) out.push('the death card does not name ' + id + ' (' + name + '): ' + JSON.stringify(said && said.lines));
    }
    return dedupe(out);
  },
  /* QA pass 9: "Tessaly heals for 6." (a food's tick, its `item` unread) and "Mirelle heals for 0 with Circle of Renewal" (a party heal on
     its caster at full health: no target, and nothing healed) */
  'EN-HEAL': (X, P) => {
    const out = [];
    const n = namerOf(P), heroes = [...P.heroes.keys()], healer = [...P.heroes].find(([, h]) => h.role === 'healer');
    const caster = healer ? healer[0] : heroes[0];
    const made = [
      { type: 'heal', u: heroes[0], t: heroes[0], amount: 6, item: 'cooked_shrimp' },
      { type: 'heal', u: caster, t: caster, amount: 12, ability: 'circle_of_renewal' },
      { type: 'heal', u: caster, t: heroes[0], amount: 9, ability: 'circle_of_renewal' },
      { type: 'heal', u: caster, t: caster, amount: 0, ability: 'circle_of_renewal' },
    ].map((e, i) => Object.freeze({ atMs: 1000, key: 'q' + i, ...e }));
    const played = P.events.filter((e) => e.type === 'heal');
    /* the engine names what made every heal it lands (so the log can): a move, a status, a reaction or a leech, a monster's spell, a food */
    for (const ev of played) if (ev.amount > 0 && !ev.ability && !ev.spell && !ev.item) out.push('the engine lands a heal that names nothing: ' + JSON.stringify(ev));
    let food = 0, party = 0, zero = 0;
    for (const ev of [...played, ...made]) {
      const l = X.L.lineOf(ev, n);
      if (!(ev.amount > 0)) { zero++; if (l) out.push('a heal of nothing is a line: ' + JSON.stringify(l.text)); continue; }
      if (!l) { out.push('a heal of ' + ev.amount + ' writes no line: ' + JSON.stringify(ev)); continue; }
      const id = ev.ability || ev.spell || null, name = id ? X.SN.nameOf(id) : ev.item ? X.B.itemName(ev.item) : null;
      if (!id && ev.item) food++;
      if (!name || !l.text.includes(name)) out.push('a heal does not name what made it (' + (id || ev.item) + ', ' + name + '): ' + JSON.stringify(l.text));
      const row = ev.ability && Object.hasOwn(X.AB, ev.ability) ? X.AB[ev.ability] : null;
      if (row && row.target === 'party') {
        party++;
        const want = fill(X.LOG.heal_party, { who: n.name(ev.u), source: X.SN.nameOf(ev.ability), target: n.name(ev.t), n: ev.amount });
        if (l.text !== want) out.push('a party heal reads ' + JSON.stringify(l.text) + ', not ' + JSON.stringify(want) + ' (each hero it lands on named, its caster too)');
      }
    }
    if (!food || !party || !zero) out.push(food + ' food heals, ' + party + ' party heals and ' + zero + ' heals of nothing read: the arm read nothing');
    return dedupe(out);
  },
  /* QA pass 15 B: "Giant Rat hits Tank", "Melee dps hits...": a hero unit's kind is its role key, so a party member the sections had not tied to
     its unit was spelled from it. The party's one member of that role is that hero; two of a role untied read "Ally", never the role. */
  'EN-HERO': (X) => {
    const out = [];
    const subs = [];
    const members = [{ seat: 0, unit: 1, name: 'Rhosyn', weapon: 'bow' }, { seat: 1, unit: null, name: 'Pellam', weapon: 'shield' },
      { seat: 2, unit: null, name: 'Quillon', weapon: 'sword' }, { seat: 3, unit: null, name: 'Bram', weapon: 'sword' }];
    const sections = {
      hunt: { session_id: '5d1c0f2e-0000-4000-8000-0000000000e1', hunt_id: 'mill_cellar', ended: false, hero: { unit: 1, name: 'Rhosyn' },
        pose: { units: [{ u: 1, kind: 'ranger', side: 'hero' }, { u: 2, kind: 'tank', side: 'hero' }, { u: 3, kind: 'melee_dps', side: 'hero' }, { u: 9, kind: 'rat', side: 'monster' }] } },
      party: { self: 1, self_seat: 0, leader_seat: 0, members },
    };
    const cs = { read: (k) => sections[k] || null, live: null, timeline: { subscribe: (fn) => { subs.push(fn); return () => {}; }, kindOf: () => null } };
    const log = X.L.logFor(cs);
    const said = () => log.lines().map((l) => l.text);
    for (const fn of subs) fn({ id: 1, key: 'e1', type: 'dmg', u: 9, t: 2, amount: 30, atMs: 1000 });
    for (const fn of subs) fn({ id: 2, key: 'e2', type: 'dmg', u: 3, t: 9, amount: 12, atMs: 1100 });
    const got = said();
    if (got[0] !== 'Giant Rat hits Pellam for 30.') out.push('the party\'s one tank reads ' + JSON.stringify(got[0]));
    if (got[1] !== 'Ally hits Giant Rat for 12.') out.push('two Melee heroes, neither tied to its unit, read ' + JSON.stringify(got[1]) + ' (want Ally, never the role)');
    if (got.some((s) => /\b(Tank|Melee dps|Ranger)\b/.test(s))) out.push('a hero read as its role: ' + JSON.stringify(got));
    return out;
  },
  'EN-ONCE': (X, P) => {
    const out = [];
    const subs = [];
    const cs = { read: () => null, live: null, timeline: { subscribe: (fn) => { subs.push(fn); return () => {}; }, kindOf: () => null } };
    const log = X.L.logFor(cs);
    const said = new Map(), dead = new Set(), carried = new Set();
    let v = log.version(), statusLines = 0, refreshes = 0;
    for (const ev of P.events) {
      /* the stream's own refreshes (a status landing on a unit that carries it): what the log must not say again */
      if (ev.type === 'status_on') { if (carried.has(ev.t + ':' + ev.status)) refreshes++; carried.add(ev.t + ':' + ev.status); }
      if (ev.type === 'status_off') carried.delete(ev.t + ':' + ev.status);
      for (const fn of subs) fn(ev);
      if (ev.type === 'kill') dead.add(ev.t);
      if (log.version() === v) continue;
      v = log.version();
      if (ev.type !== 'status_on' && ev.type !== 'status_off') continue;
      statusLines++;
      const k = ev.t + ':' + ev.status;
      if (ev.type === 'status_off' && dead.has(ev.t)) out.push('the log says ' + k + ' ended on a unit it saw die');
      else if (ev.type === 'status_on' && said.get(k)) out.push('the log says ' + k + ' again before it ended (a refresh is no news)');
      else if (ev.type === 'status_off' && !said.get(k)) out.push('the log says ' + k + ' ended, never having said it');
      said.set(k, ev.type === 'status_on');
    }
    if (!statusLines || !refreshes) out.push(statusLines + ' status lines and ' + refreshes + ' refreshes played: the arm read nothing');
    return dedupe(out);
  },
  'EN-FLOAT': (X, P) => {
    const out = [];
    const kinds = new Set([...X.tokens.matchAll(/--world-float-([a-z]+)\s*:/g)].map((m) => m[1]));
    const seen = new Set();
    const shape = (e) => [e.type, e.status, e.ability, e.dot, e.heals, e.amount === 0, P.heroes.has(e.u), P.heroes.has(e.t), e.crit].join('|');
    const tl = { clientAt: (ms) => ms, positionAt: (u) => ({ x: (u | 0) % 40, y: ((u | 0) >> 3) % 9, moving: false, d: 0, hx: 0, hy: 1 }), units: () => [],
      hpAt: () => null, forget: () => false, kindOf: () => null };
    const book = { sprite: () => ({ anims: {} }), frames: () => 1, facing: (i, a, d) => d };
    const monsters = new Map(P.events.filter((e) => Number.isInteger(e.t) && !P.heroes.has(e.t)).map((e) => [e.t, { kind: 'wight', side: 'monster', boss: false }]));
    const read = () => ({ units: monsters, heroes: P.heroes, people: new Map(), viewed: [...P.heroes.keys()][0], viewedShield: 0, poseAtMs: null, entrance: null,
      huntName: null, huntId: null, fx: null, huntFromMs: null, self: null, look: null, dye: null, level: null, title: null, shown: () => true, names: false, tower: null });
    for (const ev of [...P.events, ...madeEvents(universe(X), P)]) {
      const k = shape(ev);
      if (seen.has(k)) continue;
      seen.add(k);
      const scene = X.S.createHuntScene({ timeline: tl, book, read });
      scene.onEvent(ev, ev.atMs);
      const flying = scene.frame(ev.atMs + 50).fx.filter((f) => f.angle !== undefined);
      const floats = scene.frame(ev.atMs + 300).floats;
      const tag = ev.type + ' ' + idsOf(ev).join('/') + (ev.dot ? ' dot' : '') + (ev.heals ? ' heals' : '');
      if (ev.dot && flying.length) out.push('a ' + tag + ' flies a bolt from its dealer (' + flying.map((f) => f.id).join() + ')');
      if (ev.type === 'status_tick' && floats.length) out.push('a ' + tag + ' floats its own ' + JSON.stringify(floats.map((f) => [f.text, f.kind])) + ' beside its dmg or heal');
      if (ev.type === 'heal' && ev.amount === 0 && floats.length) out.push('a heal of nothing floats ' + JSON.stringify(floats.map((f) => f.text)));
      for (const f of floats) {
        if (!kinds.has(f.kind)) out.push('a ' + tag + ' floats in ' + f.kind + ', a colour tokens.css does not hold');
        if (!plain(f.text) || idsOf(ev).some((id) => rawIn(f.text, id))) out.push('a ' + tag + ' floats ' + JSON.stringify(f.text));
        if ((ev.type === 'heal' || ev.heals) && f.kind !== 'heal') out.push('a ' + tag + ' floats a ' + f.kind + ' number ' + JSON.stringify(f.text));
      }
    }
    return dedupe(out);
  },
  'EN-REPORT': (X, P) => {
    const out = [];
    const sources = new Set(P.events.filter((e) => e.type === 'heal' && P.heroes.has(e.u)).map((e) => e.ability || e.spell).filter(Boolean));
    for (const id of [...sources, ...universe(X).reacts]) {
      const line = (X.W.ledgerLines({ heal: [[id, 500]] }) || [])[0] || '';
      const name = X.SN ? X.SN.nameOf(id) : null;
      if (!name || !line.includes(name) || rawIn(line, id)) out.push('the report\'s healing reads ' + JSON.stringify(line) + ' for ' + id);
    }
    return out;
  },
};

/* the name of the Roads node or option that grants reaction `id` (the first one) */
function reactNode(X, id) {
  for (const n of X.TD.TALENT_NODES) {
    if ((n.effects || []).some((e) => e.kind === 'react' && e.id === id)) return n.n;
    for (const o of n.options || []) if ((o.effects || []).some((e) => e.kind === 'react' && e.id === id)) return o.n;
  }
  return null;
}

/* THE STATUS LINE AS THE TEXT TABLE WRITES IT (src/data/text/log.js): its own pair, else a ground patch left, a helpful one gained, a
   harmful one affecting; the status by its row's name */
function statusLine(X, ev, who) {
  const on = ev.type === 'status_on' ? 'on' : 'off';
  const row = X.ST.STATUSES[ev.status];
  const own = X.LOG['status_' + on + '_' + ev.status];
  const kind = row.ground ? '_ground' : X.ST.harmful(row) ? '' : '_good';
  const words = own || X.LOG['status_' + on + kind];
  return typeof words === 'string' ? fill(words, { who, status: row.name }) : '(no row log.status_' + on + kind + ')';
}

const dedupe = (l) => [...new Set(l)].slice(0, 12);

async function runAll(X, P, only) {
  const fails = [];
  for (const [id, arm] of Object.entries(ARMS)) {
    if (only && id !== only) continue;
    let got;
    /* a throw is HARNESS, never its arm's red (tests/_mutant-verdict.mjs): a crash cannot score a mutant */
    try { got = await arm(X, P); } catch (e) { fails.push(harnessFail(id, e)); continue; }
    for (const g of got) fails.push(id + ' ' + g);
  }
  return fails;
}

const MUTANTS = [
  /* QA pass 15 B: a hero read as its role key */
  ['a hero reads as its role', 'EN-HERO', 'src/hunt-view/combat-log.js', '      if (kind && Object.hasOwn(HUNT_ROLES, kind)) {', '      if (false) {'],
  /* QA pass 11 B: a death in a called room, by its id */
  ['the Deaths tab keeps its own names', 'EN-GROUND', 'src/shell/windows/character/deaths.js', "t('sheet.died_in', { hunt: huntName(row.hunt) })", "t('sheet.died_in', { hunt: String(row.hunt).endsWith('_called') ? row.hunt : huntName(row.hunt) })"],
  ['a surface falls back to the id', 'EN-GROUND', 'src/shell/presence-strip.js', 'const ground = huntName(hunt);', 'const ground = (HUNT_INDEX[hunt] && HUNT_INDEX[hunt].name) || hunt;'],
  ['the catalogue leaves out the called rooms', 'EN-GROUND', 'src/data/hunts.js', '[...HUNTS, ...CALLED_HUNTS, ...HALL_HUNTS,', '[...HUNTS, ...HALL_HUNTS,'],
  ['the death card spells its killer', 'EN-GROUND', 'src/hunt-view/death-explain.js', '(Object.hasOwn(MONSTERS, fall.monster) ? MONSTERS[fall.monster].name : spell(fall.monster))', 'spell(fall.monster)'],
  ['the log writes a status by its id', 'EN-LOG', 'src/hunt-view/combat-log.js', '{ who, status: sourceName(ev.status) }', '{ who, status: ev.status }'],
  ['a helpful status reads as an affliction', 'EN-LOG', 'src/hunt-view/combat-log.js', ": harmful(row) ? '' : '_good';", ": '';"],
  ['a heal names no source', 'EN-HEAL', 'src/hunt-view/combat-log.js', "      const src = id ? sourceName(id) : typeof ev.item === 'string' && ev.item ? itemName(ev.item) : null;\n", '      const src = null;\n'],
  /* QA pass 9: the three heal lines it read */
  ['a food heal names no source (QA pass 9)', 'EN-HEAL', 'src/hunt-view/combat-log.js',
    "      const src = id ? sourceName(id) : typeof ev.item === 'string' && ev.item ? itemName(ev.item) : null;\n      if (!src) return null;\n",
    "      const src = id ? sourceName(id) : null;\n      if (!src) return line('heal', ev.u === ev.t ? a + ' heals for ' + ev.amount + '.' : a + ' heals ' + b + ' for ' + ev.amount + '.');\n"],
  ['a heal of nothing is a line (QA pass 9)', 'EN-HEAL', 'src/hunt-view/combat-log.js', '      if (!(Number.isInteger(ev.amount) && ev.amount > 0)) return null;\n', ''],
  ['a party heal on its caster names no target (QA pass 9)', 'EN-HEAL', 'src/hunt-view/combat-log.js',
    "      if (id && Object.hasOwn(ABILITIES, id) && ABILITIES[id].target === 'party') return line(", '      if (false) return line('],
  ['a Bodyguard\'s share reads as the monster\'s blow', 'EN-LOG', 'src/hunt-view/combat-log.js',
    "      if (ev.ability === 'bodyguard') return line('taken', t('log.guard', { target: b, n: ev.amount }));\n", ''],
  ['a status is said at every refresh', 'EN-ONCE', 'src/hunt-view/combat-log.js', '    if (said && said.has(ev.status)) return false;\n', ''],
  ['a dead unit\'s statuses end in the log', 'EN-ONCE', 'src/hunt-view/combat-log.js', "    if (ev.type === 'kill') { held.delete(ev.t); return true; }", "    if (ev.type === 'kill') return true;"],
  ['a status tick floats its own number', 'EN-FLOAT', 'src/hunt-view/scene.js', "      case 'miss': glance(ev, start); break;\n",
    "      case 'status_tick': if (Number.isFinite(ev.amount)) num(ev.t, ev.amount, start); break;\n      case 'miss': glance(ev, start); break;\n"],
  ['a dot flies its dealer\'s bolt', 'EN-FLOAT', 'src/hunt-view/scene.js', 'const flies = !!bolt && !ev.dot;', 'const flies = !!bolt;'],
  ['a heal of nothing floats +0', 'EN-FLOAT', 'src/hunt-view/scene.js', "if (ev.amount > 0) addFloat(ev.t, 'heal',", "if (true) addFloat(ev.t, 'heal',"],
  ['a status is not named by its row', 'EN-NAME', 'src/render/source-names.js', '  if (Object.hasOwn(STATUSES, id)) return STATUSES[id].name;\n', ''],
  ['an engine piece is not named', 'EN-NAME', 'src/render/source-names.js', "  if (hasText('fight.piece_' + id)) return t('fight.piece_' + id);\n", ''],
  ['a reaction is not named by its node', 'EN-NAME', 'src/render/source-names.js', '  return reactName(id);\n', '  return null;\n'],
  ['a formula monster\'s spell is not named', 'EN-NAME', 'src/render/source-names.js', '  if (derived) return derived.n;\n', ''],
  ['the death card drops a formula monster\'s spell', 'EN-LOG', 'src/hunt-view/death-explain.js', '  const said = cast || (killingBlow && roleSpellRow(killingBlow.ability));', '  const said = cast;'],
  ['the analyzer spells an id', 'EN-NAME', 'src/shell/widgets/bits.js', ": sourceName(id); }", ': String(id); }'],
  ['the report\'s healing reads a source as an item', 'EN-REPORT', 'src/shell/hunt-report.js', '(nameOf(uses) ? sourceName(uses) : itemName(uses))', 'itemName(uses)'],
];

async function main() {
  const P = await play();
  if (!process.argv.includes('--mutate')) {
    const fails = await runAll(await load(ROOT), P);
    for (const f of fails) console.log('✗ ' + f);
    console.log(fails.length ? `hunt-event-names: ${fails.length} RED` : `hunt-event-names: green (${Object.keys(ARMS).join(', ')}; ${P.events.length} played events)`);
    process.exit(fails.length ? (fails.some((f) => f.startsWith('HARNESS')) ? 2 : 1) : 0);
  }
  const clean = await runAll(await load(ROOT), P);
  if (clean.length) { console.error('hunt-event-names --mutate: the clean tree is red: ' + clean.join(' | ')); process.exit(2); }
  let escaped = 0, harness = 0;
  for (const [name, arm, file, find, repl] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'hr-names-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true, filter: (s) => !/\.(png|webp|jpg|ogg|mp3)$/.test(s) });
      const f = join(dir, file);
      const src = readFileSync(f, 'utf8').split(String.fromCharCode(13)).join('');
      if (src.split(find).length !== 2) { console.error(`HARNESS: ${file} has no single ${JSON.stringify(find.slice(0, 60))}`); process.exit(2); }
      writeFileSync(f, src.replace(find, () => repl));
      /* caught only by a line its arm named; a throw is HARNESS (exit 2), nothing at all an escape */
      const v = verdict(await runAll(await load(dir), P, arm));
      if (v.kind === 'caught') console.log(`  caught  ${name} (${v.rule}): ${v.line.slice(0, 140)}`);
      else if (v.kind === 'harness') { console.log(`  HARNESS ${name} (${arm}): ${v.why.slice(0, 140)}`); harness++; }
      else { console.log(`  ESCAPED ${name} (${arm})`); escaped++; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(escaped || harness ? `hunt-event-names --mutate: ${escaped} ESCAPED, ${harness} HARNESS`
    : `hunt-event-names --mutate: ${MUTANTS.length}/${MUTANTS.length} caught, each by its named arm`);
  process.exit(escaped ? 1 : harness ? 2 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
