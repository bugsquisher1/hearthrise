#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/fallen-hero.mjs — A HERO THAT DIED OUT OF ITS PARTY IS SAID, AND HAS A WAY BACK (src/shell/fallen.js; Tyler 2026-12-19).
//
//   node tests/fallen-hero.mjs            the rules (pure node)
//   node tests/fallen-hero.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | A fallen hero - who killed it, what it does now, one press back to its party
// ci-run: node tests/fallen-hero.mjs
// ci-run: node tools/mutant-gate.mjs node tests/fallen-hero.mjs --mutate
// mutant-anchors: src/shell/fallen.js src/session/party-home.js src/shell/alerts.js src/shell/widgets/party-panel.js src/shell/death-popup.js
// mutant-writes-tree: no — mutants plant into a temp copy of src/
//
//   FH-WORDS  the line is one headline (who, to what, where) and where the hero is now; the panel adds the food the bar is out of
//   FH-LIST   seat kept or let go, in town or hunting alone, the hero is listed on its own screen and its party mates'; back in the party, or
//             with a death older than the party's hunt, it is not
//   FH-OUT    the plate in town names the hunt its party is on without it: it fell or it left, its seat kept or let go; never its own running hunt, a party
//             in town, nor one whose heroes are on their way home (hunting review H70)
//   FH-PRESS  the press is the server's own verbs in order: plan in, leave, seat, enter the party's hunt; its seat kept, only the enter;
//             the party home, only the seat; a refusal stops it
//   FH-ALERT  off screen the death is one line with Rejoin party; on screen it is System chat's alone
//   FH-BACK   a hero that went back to its hunt by itself is said, once, on screen or off it; one sent back by hand, still waiting, elsewhere or home again is not
//   FH-SEAT   a dead friend's seat names its killer off the hunt report; a run's fall never does
//   FH-CARD   under ?ui=iron the card of a fallen party hero stands while the party hunts on, and closes once their hunt is over: its report
//             tells the death, and that hero's own screen still does (review 2026-12-23: "Defeated, No death to show." stood in town and the report never opened)
//   FH-GONE   under ?ui=iron "is on the way back to the party" goes after its time; it stood beside the finished Hunt Report (review 2026-12-23)
// The server's half, the browser closed: tests/party-flow.mjs PF-FALLEN.
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, UID } from './_client-harness.mjs';

const PARTY = '00000000-0000-4000-8000-00000000000a', SEWER = 'millrace_sewer';
const sid = (n) => '5d1c0f2e-0000-4000-8000-0000000000' + String(n).padStart(2, '0');
const T = (m) => new Date(Date.UTC(2026, 11, 19, 20, m)).toISOString();

async function load(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href);
  return { F: await u('src/shell/fallen.js'), PH: await u('src/session/party-home.js'), AL: await u('src/shell/alerts.js'), PP: await u('src/shell/widgets/party-panel.js'), DP: await u('src/shell/death-popup.js'), IF: await u('src/shell/widgets/iron-fallen.js'),
    DW: await u('src/shell/windows/death.js'), text: (f) => readFileSync(join(base, f), 'utf8') };
}

/* One hero's sections as the server sends them. */
const hunt = (n, o = {}) => ({ session_id: sid(n), hunt_id: o.hunt || SEWER, ended: !!o.ended, hero: {},
  session: { phase: o.ended ? 'ended' : 'hunting', hunt_from: T(o.from ?? 0), ended_at: o.ended ? T(o.ended) : null, end_reason: o.why || null, ...(o.tally ? { tally: o.tally } : null) } });
const seat = (n, name, hunting, ended) => ({ seat: n, name, level: 9, weapon: 'shield', hunting, unit: hunting ? n + 1 : null, hp: 100, hp_max: 100, away: false, ...(ended ? { ended: { why: ended, at: T(3) } } : null) });
const party = (self, members, max = 4) => ({ id: PARTY, hunt: SEWER, max, leader_seat: 0, self_seat: self, leave_together: false, members });
const DEATH = [{ id: 1, at: T(3), hunt: SEWER, session: sid(1), monster: 'sump_slime', xp: 4478, xp_lost: { level: 4478 }, saved: null }];

function hero(slot, name, s) {
  const sections = { name, now: T(10), state: { active_kind: 'idle' }, inventory: {}, ...s };
  const cs = { slot, status: 'open', sections, calls: [], record: { residue: {} }, read: (k) => cs.sections[k], subscribe: () => () => {}, serverNow: () => Date.parse(T(10)),
    load: async () => true, setResidue(k, v) { cs.record.residue[k] = v; return true; }, leaveAt: () => null };
  return cs;
}
/** Alma hunts on in the party; Tyler fell out of it. `o.seat`: his seat is kept; `o.solo`: he hunts alone now; `o.home`: the party came home. */
function world(o = {}) {
  const ms = [seat(0, 'Alma', !o.home), ...(o.seat ? [seat(1, 'Tyler', false, 'died')] : [])];
  const alma = hero(0, 'Alma', { party: party(0, ms, o.max), hunt: hunt(9, { from: o.late ? 5 : 0, ended: o.home ? 8 : 0, why: o.home ? 'left' : null }) });
  const tyler = hero(1, 'Tyler', { party: o.seat ? party(1, ms) : null, death_log: DEATH, hunt: o.solo ? hunt(2, { from: 6, hunt: 'mill_cellar' }) : hunt(1, { ended: 3, why: 'died' }) });
  const calls = [];
  const all = [alma, tyler];
  const server = { rpc: async (name, args) => {
    calls.push(name);
    if (o.refuse === name) return { ok: true, status: 200, body: { ok: false, error: 'party_full' } };
    if (name === 'hr_hunt_party_invite_own') {
      const h = tyler.sections.hunt;
      if (h && !h.ended) return { ok: true, status: 200, body: { ok: true, pending: true } };
      const seats = [...alma.sections.party.members, seat(1, 'Tyler', false)];
      alma.sections.party = party(0, seats); tyler.sections.party = party(1, seats);
    }
    return { ok: true, status: 200, body: { ok: true } };
  } };
  tyler.leaveHunt = async () => { calls.push('leave'); tyler.sections.hunt = hunt(2, { from: 6, ended: 9, why: 'left', hunt: 'mill_cellar' }); return { ok: true }; };
  for (const c of all) c.intents = { track: (_n, fn) => fn() };
  for (const c of all) c._ask = c.askParty = async (_n, fn) => (await fn()).body;
  const account = { userId: UID, server, viewed: 0, characters: () => all, character: (s) => all.find((c) => c.slot === s) || null, subscribe: () => () => {} };
  return { alma, tyler, account, calls };
}

const RULES = {
  'FH-WORDS': async (M) => {
    const a = world(), line = M.F.deathLine(a.tyler, 'Tyler', { huntId: SEWER, sessionId: sid(1) }, true);
    if (line.text !== 'Tyler was killed by Sump Slime in The Sewer. Back in town.' || line.button !== 'Rejoin Party') return JSON.stringify(line);
    /* the new UI's death card says "was slain by": its Chat line too (hunting review H100) */
    const was = globalThis.document;
    /** @type {any} */ (globalThis).document = { documentElement: { getAttribute: () => 'iron' } };
    const iron = M.F.deathLine(a.tyler, 'Tyler', { huntId: SEWER, sessionId: sid(1) }, true).text;
    if (was === undefined) delete /** @type {any} */ (globalThis).document; else globalThis.document = was;
    if (iron !== 'Tyler was slain by Sump Slime in The Sewer. Back in town.') return 'under the new UI: ' + iron;
    a.tyler.sections.hunt_settings = { preset: 0, supply_source: 'mine', on_empty: 'end', slots: [{ action: { type: 'consume', id: 'cooked_shrimp' } }, ...Array(19).fill(null)] };
    const row = M.F.fallenOf(a.account, a.tyler)[0] || {};
    if (row.how !== 'Killed by Sump Slime' || row.why !== 'Out of Cooked Shrimp') return 'the panel says ' + JSON.stringify([row.how, row.why]);
    const solo = M.F.nowWords(world({ solo: true }).tyler);
    /* a slain hero goes back by itself (3602-hero-back.sql), and the line says so; a wait it does not have, or one of a hunt it did not die in, never */
    const at = T(18), last = (done) => ({ choice: 'wait', last: { session: sid(1), choice: 'wait', done } });
    a.tyler.sections.hunt_after = last({ state: 'back', at, hunt: SEWER, from: 40, limit: 35 });
    const back = M.F.nowWords(a.tyler);
    a.tyler.sections.hunt_after = last({ state: 'waited', back: 'stayed', at, hunt: SEWER });
    if (back !== 'Returns to the hunt 15 minutes after the death' || M.F.nowWords(a.tyler) !== 'Back in town') return 'waiting to go back reads ' + back + ', and staying ' + M.F.nowWords(a.tyler);
    return /^Hunting Alone in /.test(solo) || 'hunting alone reads ' + solo;
  },
  'FH-LIST': async (M) => {
    const names = (w, c) => M.F.fallenOf(w.account, c).map((x) => x.name + (x.back ? '' : ' (full)')).join();
    const bad = [];
    for (const [n, o, want] of [['seat let go', {}, 'Tyler'], ['seat kept', { seat: true }, 'Tyler'], ['hunting alone', { solo: true }, 'Tyler'], ['the party home', { home: true }, 'Tyler'],
      ['a party full', { max: 1 }, 'Tyler (full)'], ['a later hunt of the party', { late: true }, ''], ['seated in town with it', { seat: true, home: true }, '']]) {
      const w = world(o);
      for (const c of [w.alma, w.tyler]) if (names(w, c) !== want) bad.push(n + ' on ' + c.sections.name + ' lists ' + JSON.stringify(names(w, c)));
      if (M.PP.heroIsAlone(w.tyler, w.account) === !!want && !o.seat) bad.push(n + ': the phone folds the panel over him');
    }
    const back = world({ seat: true });
    back.tyler.sections.party.members[1] = seat(1, 'Tyler', true); back.tyler.sections.hunt = hunt(3, { from: 5 });
    if (names(back, back.tyler)) bad.push('back in the hunt he is still listed');
    return !bad.length || bad.join(' | ');
  },
  'FH-OUT': async (M) => {
    const bad = [], left = (w) => { w.tyler.sections.death_log = []; w.tyler.sections.hunt = hunt(1, { ended: 3, why: 'left' }); }, home = (w) => { w.alma.leaveAt = () => 1; }, back = (w) => { w.alma.sections.hunt = hunt(9, { ended: 8, why: 'left' }); },
      trains = (w) => { left(w); w.alma.sections.hunt = hunt(9, { from: 9, hunt: 'training_yard_melee' }); w.tyler.sections.party.members[0].hunting = false; };
    for (const [n, o, want, then] of [['fell, seat let go', {}, SEWER], ['fell, seat kept', { seat: true }, SEWER], ['hunting alone', { solo: true }, null], ['the party home', { home: true }, null], ['seated in town', { seat: true, home: true }, null],
      ['left, seat kept', { seat: true }, SEWER, left], ['left, seat gone', {}, null, left], ['Alma on her way home', { seat: true }, null, home],
      ['...his seat let go', {}, null, home], ['Alma home, his own read older', { seat: true }, null, back], ['Alma training', { seat: true }, null, trains]]) {
      const w = world(o); if (then) then(w);
      const way = M.F.outOf(w.account, w.tyler);
      if ((way && way.hunt) !== want) bad.push(n + ': ' + JSON.stringify(way && way.hunt));
    }
    return !bad.length || bad.join(' | ');
  },
  'FH-PRESS': async (M) => {
    const bad = [];
    for (const [n, o, want] of [['hunting alone', { solo: true }, 'hr_hunt_party_invite_own,leave,hr_hunt_party_invite_own,enter ' + SEWER], ['in town', {}, 'hr_hunt_party_invite_own,enter ' + SEWER],
      ['seat kept', { seat: true }, 'enter ' + SEWER], ['the party home', { home: true }, 'hr_hunt_party_invite_own'], ['refused', { solo: true, refuse: 'hr_hunt_party_invite_own' }, 'hr_hunt_party_invite_own']]) {
      const w = world(o), way = M.F.wayBackOf(w.account, w.tyler);
      const r = await M.PH.backToParty(w.account, w.tyler, way.mate, async (h) => { w.calls.push('enter ' + h); return { ok: true }; }, { pause: async () => {}, tries: 2 });
      if (w.calls.join() !== want || r.ok !== !o.refuse) bad.push(n + ': ' + w.calls.join() + ' ' + JSON.stringify(r));
    }
    return !bad.length || bad.join(' | ');
  },
  /* a Bold hunt settles to Steady after a death: the warning is the open hunt's, not the fallen hero's own pick (live check 2026-12-20) */
  'FH-RISK': async (M) => {
    const bad = [];
    for (const seated of [false, true]) for (const risk of ['steady', 'bold']) {
      const w = world({ seat: seated });
      Object.assign(w.tyler.sections, { level: { xp: 300, level: 3, into: 0, need: 100 }, danger: { risk: 'bold', held: {}, playing: null } });
      w.alma.sections.danger = { risk: 'bold', held: {}, playing: { hunt: SEWER, from: 'bold', risk, start: 0, step: 0 } };
      const ask = M.F.rejoinAsk(w.account, w.tyler, M.F.wayBackOf(w.account, w.tyler));
      if (!ask || /Death: /.test(ask.words) !== (risk === 'bold')) bad.push((seated ? 'seat kept, ' : 'seat let go, ') + risk + ': ' + (ask && ask.words));
    }
    return !bad.length || bad.join(' | ');
  },
  /* the party a friend leads hunts past Depth 25 (1911-party-hunt-risk.sql `hunt_risk`): every Rejoin says so and asks once, in range too; told Steady, or led from here, it goes */
  'FH-BOLD': async (M) => {
    const bad = [], line = 'This hunt goes past Depth 25. Heroes can die.';
    for (const [n, risk, own, want] of [['a friend on Bold', 'bold', false, true], ['a friend on Steady', 'steady', false, false], ['unsaid', null, false, false], ['led by an own hero', 'bold', true, false]]) {
      const w = world({ seat: true }), p = w.tyler.sections.party;
      Object.assign(p, { leader_seat: own ? 0 : 2, hunt_risk: risk, members: [seat(0, 'Alma', false), p.members[1], seat(2, 'Rook', true)] });
      w.alma.sections.party = { ...p, self_seat: 0 }; w.alma.sections.hunt = hunt(9, { ended: 8, why: 'left' });
      Object.assign(w.tyler.sections, { level: { xp: 90000, level: 14, into: 0, need: 100 }, danger: { risk: 'steady', held: {}, playing: null } });
      const way = M.F.wayBackOf(w.account, w.tyler), asks = [M.F.rejoinAsk(w.account, w.tyler, way), M.IF.rejoinIronAsk(w.account, w.tyler, way)];
      if (!way || asks.some((a) => !!a !== want || (want && !a.words.startsWith(line))) || (want && asks[1].words !== line)) bad.push(n + ': ' + JSON.stringify([!!way, ...asks.map((a) => a && a.words)]));
      /* the press carries the Risk that line showed, and the server refuses it once the hunt plays another (1912-party-told-before-bold.sql) */
      let sent = 'nothing'; w.tyler.enterHunt = async (h, _bag, _preset, shown) => { sent = shown; return { ok: true }; };
      await M.F.rejoinPress({ account: w.account }, w.tyler);
      const say = own ? null : risk || 'none';
      if (sent !== say) bad.push(n + ': the press carries ' + JSON.stringify(sent) + ', the line showed ' + JSON.stringify(say));
    }
    return !bad.length || bad.join(' | ');
  },
  /* ...and a Risk that rose while the question stood is a new question (safety read 2026-12-23: a Level gap asked on Steady, the leader started again on Bold, the second press went) */
  'FH-ROSE': async (M) => {
    const bad = []; M.DW.renderDeath.patch = () => {};
    for (const [door, press] of [['the plate', (w, el) => M.IF.actWayBack({ account: w.account, character: w.tyler }, el, () => {})], ['the death window', (w, el) => M.DW.renderDeath.act({ account: w.account, character: w.tyler, wm: { close() {} } }, el, 'death-way', { type: 'click' })]]) {
      for (const rises of [false, true]) {
        const w = world({ seat: true }), p = w.tyler.sections.party, sent = [], el = { querySelector: () => null };
        Object.assign(p, { leader_seat: 2, hunt_risk: 'steady', members: [seat(0, 'Alma', false), p.members[1], seat(2, 'Rook', true)] });
        w.alma.sections.party = { ...p, self_seat: 0 }; w.alma.sections.hunt = hunt(9, { ended: 8, why: 'left' });
        Object.assign(w.tyler.sections, { level: { xp: 300, level: 3, into: 0, need: 100 }, danger: { risk: 'steady', held: {}, playing: null } });
        w.tyler.enterHunt = async (h, _bag, _preset, shown) => { sent.push(shown); return { ok: false, error: 'network' }; };
        const at = [], go = async () => { await press(w, el); await new Promise((r) => { setTimeout(r, 5); }); at.push(sent.join('+') || '-'); };
        await go(); if (rises) p.hunt_risk = 'bold'; await go(); if (rises) await go();
        if (at.join() !== (rises ? '-,-,bold' : '-,steady')) bad.push(door + (rises ? ', the Risk risen' : '') + ': ' + at.join());
      }
    }
    for (const [f, want] of [['src/shell/windows/death-iron.js', "{ key: 'back:' + ask.key, words: ask.words }"], ['src/shell/widgets/party-panel.js', "{ key: BACK_ASK + x.slot + ':' + ask.key, words: ask.words }"], ['src/shell/windows/party-iron.js', 'rejoinPress(ctx, x.cs, wayBackOf(ctx.account, x.cs), risk)']])
      if (!M.text(f).includes(want)) bad.push(f + ' does not hold its question to the Risk it named');
    return !bad.length || bad.join(' | ');
  },
  'FH-ALERT': async (M) => {
    for (const viewed of [0, 1]) {
      const w = world(); w.account.viewed = viewed;
      const got = M.AL.createAlertCenter(w.account).list().filter((a) => a.kind === 'death');
      if (got.length !== 1 || !!got[0].log !== (viewed === 1) || got[0].action !== 'rejoin' || !/killed by Sump Slime/.test(got[0].text)) return 'viewing ' + viewed + ': ' + JSON.stringify(got.map((a) => [a.text, a.log, a.action]));
    }
    /* the party came home (played 2026-12-24): its line stays, Rejoin Party goes, never a press that answers "This party no longer exists." */
    const w = world(), subs = []; w.tyler.subscribe = (fn) => { subs.push(fn); return () => {}; };
    const al = M.AL.createAlertCenter(w.account), death = () => al.list().find((a) => a.kind === 'death'), had = death() && death().action;
    w.alma.sections.hunt = hunt(9, { ended: 8, why: 'left' }); w.alma.sections.party = null; subs.forEach((f) => f(w.tyler, 'read'));
    if (had !== 'rejoin' || !death() || death().action || death().button) return 'the party gone: ' + JSON.stringify([had, death() && [death().action, death().button]]);
    return true;
  },
  'FH-BACK': async (M) => {
    const last = (done, on = {}) => ({ hunt: hunt(3, { from: 9, ...on }), hunt_after: { choice: 'wait', last: { session: sid(1), choice: 'wait', done } } }), at = T(18);
    const said = (viewed, sections) => { const w = world({ seat: true }); w.account.viewed = viewed; Object.assign(w.tyler.sections, sections); return M.AL.createAlertCenter(w.account).list().filter((a) => a.id === 'back:' + sid(1)).map((a) => a.text); };
    const got = [said(0, last({ state: 'returned', hunt: SEWER })), said(1, last({ state: 'returned', hunt: SEWER })), said(0, last({ state: 'returned', why: 'by_hand', hunt: SEWER })), said(0, last({ state: 'back', at, hunt: SEWER, from: 40, limit: 35 })),
      said(0, last({ state: 'returned', hunt: SEWER }, { hunt: 'mill_cellar' })), said(0, last({ state: 'returned', hunt: SEWER }, { ended: 12, why: 'left' }))];
    const line = 'Tyler returned to The Sewer.';
    return JSON.stringify(got) === JSON.stringify([[line], [line], [], [], [], []]) || 'back by itself, on screen, by hand, still waiting, elsewhere, home again: ' + JSON.stringify(got);
  },
  'FH-CARD': async (M) => {
    const w = world({ seat: true }), open = new Set(), subs = [], told = [];
    w.alma.subscribe = (fn) => { subs.push(fn); return () => {}; };
    const wm = { isOpen: (id) => open.has(id), comesBack: () => false, open: (id) => { open.add(id); told.forEach((f) => f()); }, close: (id) => { open.delete(id); told.forEach((f) => f()); }, subscribe: (f) => { told.push(f); return () => {}; } };
    const doc = { documentElement: { getAttribute: (k) => (k === 'data-ui' ? 'iron' : null) } };
    const off = M.DP.followDeaths({ character: w.alma, account: w.account, wm, doc, alerts: { list: () => [] }, peers: () => [w.alma, w.tyler] });
    const say = () => subs.forEach((f) => f());
    const at = [open.has('death')]; say(); at.push(open.has('death'));
    w.alma.sections.hunt = hunt(9, { ended: 8, why: 'left' }); w.alma.sections.party = party(0, [seat(0, 'Alma', false), seat(1, 'Tyler', false, 'died')]); w.tyler.sections.party = party(1, w.alma.sections.party.members);
    say(); at.push(open.has('death'), M.DP.deathSeen(w.tyler, sid(1))); say(); at.push(open.has('death'));
    off();
    return at.join() === 'true,true,false,false,false' || 'the card stands ' + at.join();
  },
  'FH-GONE': async (M) => {
    const keep = globalThis.document, press = async (iron) => {
      const w = world({ seat: true, home: false }), said = [];
      w.tyler.enterHunt = async () => ({ ok: true });
      globalThis.document = { documentElement: { getAttribute: (k) => (k === 'data-ui' && iron ? 'iron' : null) } };
      try { await M.F.rejoinAndSay({ account: w.account, alerts: { say: (_cs, c) => said.push(c) } }, w.tyler, M.F.wayBackOf(w.account, w.tyler)); } finally { if (keep === undefined) delete globalThis.document; else globalThis.document = keep; }
      return { w, c: said[0] };
    };
    const iron = await press(true), live = await press(false);
    if (!iron.c || !(iron.c.fadeMs >= 5000 && iron.c.fadeMs <= 20000) || !live.c || live.c.fadeMs) return 'the line lasts ' + JSON.stringify([iron.c, live.c]);
    const centre = M.AL.createAlertCenter(iron.w.account), stands = () => centre.list().filter((a) => a.id === iron.c.id).length;
    centre.say(iron.w.tyler, { ...iron.c, fadeMs: 40 });
    const at = [stands()];
    await new Promise((r) => { setTimeout(r, 120); });
    at.push(stands());
    return at.join() === '1,0' || 'the line stands ' + at.join() + ', want 1 then 0';
  },
  'FH-SEAT': async (M) => {
    const w = world(), falls = [{ at: 60, from: 5, to: 0, pm: 0, monster: 'sump_slime', name: 'Piet' }];
    w.alma.sections.hunt = hunt(9, { tally: { report: { v: 1, falls } } });
    const m = (why, name) => ({ seat: 2, name, ended: { why, hunt: SEWER } });
    const got = [m('died', 'Piet'), m('died', 'Wren'), m('left', 'Piet')].map((x) => M.F.seatKiller(w.account, w.alma, x));
    if (got.join() !== 'sump_slime,,') return 'the seats name ' + JSON.stringify(got);
    const words = M.PP.stateWords({ ended: { why: 'died', hunt: SEWER }, killer: got[0] });
    if (words !== 'Killed by Sump Slime') return 'the seat reads ' + words;
    const keep = globalThis.document;
    globalThis.document = { documentElement: { getAttribute: (k) => (k === 'data-ui' ? 'iron' : null) } };
    try { const iron = M.PP.stateWords({ ended: { why: 'died', hunt: SEWER }, killer: got[0] }); if (iron !== 'Slain by Sump Slime') return 'under the new UI the seat reads ' + iron; } finally { globalThis.document = keep; }
    /* the new UI's card says one word for it, whoever did it; a climb's fall is no death (H144) */
    const fell = [{ ended: { why: 'died', hunt: SEWER }, killer: got[0] }, m('died', 'Wren'), m('left', 'Piet'), { ended: { why: 'died', hunt: 'the_burning_tower' } }, {}].map((x) => +M.PP.fellSeat(x));
    return fell.join('') === '11000' || 'slain seats are ' + fell.join('');
  },
};

const MUTANTS = [
  ['FH-CARD', 'src/shell/death-popup.js', "if (showing && !d && showing.cs !== cs", 'if (false'],
  ['FH-WORDS', 'src/shell/fallen.js', 'if (heroBackOf(cs)) return', 'if (false) return'],
  ['FH-WORDS', 'src/session/hunt-after-sections.js', "d.state === 'back' && d.atMs", 'd.atMs'],
  ['FH-WORDS', 'src/shell/fallen.js', "monster ? t(byWord()", "false ? t(byWord()"],
  ['FH-WORDS', 'src/shell/fallen.js', "uiIron(document) ? 'death.slain_by'", "uiIron(document) ? 'death.title_by'"],
  ['FH-LIST', 'src/shell/fallen.js', '!(k.huntFromMs <= row.atMs)', 'false'],
  ['FH-LIST', 'src/shell/fallen.js', "h.ended && h.sessionId === row.session && ", ''],
  ['FH-LIST', 'src/shell/widgets/party-panel.js', ' && !fallenOf(account, cs).length', ''],
  ['FH-OUT', 'src/shell/fallen.js', ' && o.leaveAt() === null', ''],
  ['FH-OUT', 'src/shell/fallen.js', 'return o ? out(o) : s.hunting;', 'return s.hunting;'],
  ['FH-OUT', 'src/shell/fallen.js', ' && !trainingOf(k.huntId)', ''],
  ['FH-OUT', 'src/shell/fallen.js', ': way && !out(way.mate)', ': false'],
  ['FH-PRESS', 'src/session/party-home.js', '    if (out(cs)) {\n      const home', '    if (false) {\n      const home'],
  ['FH-PRESS', 'src/session/party-home.js', "    if (!r || !r.ok) return r || { ok: false, error: 'refused' };\n    if (out(cs))", '    if (out(cs))'],
  ['FH-RISK', 'src/shell/go-ask.js', 'risk = how.risk || riskOn(cs, hunt)', 'risk = riskOn(cs, hunt)'],
  ['FH-BOLD', 'src/shell/fallen.js', ', bold: boldJoin(account, way.mate || cs, way.hunt) }', ' }'],
  ['FH-BOLD', 'src/shell/widgets/iron-fallen.js', "boldJoin(account, way.mate || cs, way.hunt) ? t('hunts.join_bold') : ''", "''"],
  ['FH-BOLD', 'src/session/party-sections.js', 'STANCE_IDS.includes(p.hunt_risk) ? p.hunt_risk : null', 'null'],
  ['FH-BOLD', 'src/shell/fallen.js', 's ? s.preset : 0, risk));', 's ? s.preset : 0));'],
  ['FH-BOLD', 'src/shell/fallen.js', '(way && way.hunt ? friendRisk(account, way.mate || cs, way.hunt) : null)', 'null'],
  ['FH-ROSE', 'src/shell/widgets/iron-fallen.js', 'if (asksFirst(sc, ask))', "if (asksFirst(sc, ask && { key: 'back', words: ask.words }))"],
  ['FH-ROSE', 'src/shell/windows/death.js', "{ key: 'back:' + ask.key, words: ask.words }", "{ key: 'back:', words: ask.words }"],
  ['FH-ALERT', 'src/shell/alerts.js', 'own: true, log, ...deathLine', 'own: true, ...deathLine'],
  ['FH-BACK', 'src/shell/alerts.js', 'if (returned) out.push(returned);', ''],
  ['FH-BACK', 'src/session/hunt-after-sections.js', " && d.why !== 'by_hand'", ''],
  ['FH-BACK', 'src/shell/fallen.js', 'r.hunt === h.huntId', 'true'],
  ['FH-GONE', 'src/shell/fallen.js', '{ fadeMs: BACK_FADE_MS }', 'null'],
  ['FH-GONE', 'src/shell/alerts.js', 'c.stays ? 0 : c.fadeMs || kind.fadeMs', 'c.stays ? 0 : kind.fadeMs'],
  ['FH-SEAT', 'src/shell/fallen.js', "m.ended.why !== 'died'", 'false'],
  ['FH-SEAT', 'src/shell/widgets/party-panel.js', "!!m.killer || (!!m.ended && m.ended.why === 'died'", "!!m.killer || (!!m.ended && m.ended.why === 'left'"],
  ['FH-SEAT', 'src/shell/widgets/bits.js', "'death.slain_short' : key", 'key : key'],
];

async function run(M, only) {
  const bad = [];
  for (const [n, fn] of Object.entries(RULES)) {
    if (only && n !== only) continue;
    let r; try { r = await fn(M); } catch (e) { r = 'threw ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' '); }
    if (r !== true) bad.push(n + ': ' + r);
  }
  return bad;
}
if (process.argv.includes('--mutate')) {
  let missed = 0;
  for (const [rule, file, find, repl] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'hr-fallen-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
      const f = join(dir, file), s = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
      if (s.split(find).length !== 2) { console.error('✗ stale anchor in ' + file + ': ' + find); missed++; continue; }
      writeFileSync(f, s.replace(find, () => repl));
      const bad = await run(await load(dir), rule);
      if (bad.length && !/threw/.test(bad[0])) console.log('✓ ' + rule + ' catches: ' + repl.trim().slice(0, 50) + ' in ' + file);
      else { console.error('✗ ' + rule + ' MISSED ' + find + ' ' + bad.join()); missed++; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(missed ? 'fallen-hero --mutate: ' + missed + ' missed' : 'fallen-hero --mutate: all ' + MUTANTS.length + ' caught');
  process.exit(missed ? 1 : 0);
}
const bad = await run(await load(ROOT));
for (const b of bad) console.error('✗ ' + b);
console.log(bad.length ? 'fallen-hero: ' + bad.length + ' rule(s) RED' : '✓ fallen-hero: ' + Object.keys(RULES).length + ' rules');
process.exit(bad.length ? 1 : 0);
