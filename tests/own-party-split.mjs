#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/own-party-split.mjs — OWN HEROES OUT ON ONE GROUND, EACH ALONE, ARE TOLD ONCE, AND INVITE ALL PUTS EVERY OWN HERO IN ONE
//   PARTY (src/shell/own-party.js; playtest 2026-12-20: four heroes of one player hunted one ground in four hunts of one).
//
//   node tests/own-party-split.mjs            the rules (pure node, the real client modules)
//   node tests/own-party-split.mjs --mutate   every planted defect must turn its rule RED
//
// ci-step: client-guards | Own heroes hunting one ground apart - said once, one press makes them a party, a close is kept
// ci-run: node tests/own-party-split.mjs
// ci-run: node tools/mutant-gate.mjs node tests/own-party-split.mjs --mutate
// mutant-anchors: src/shell/own-party.js src/session/party-home.js src/shell/widgets/alerts.js src/shell/windows/hunt-detail.js
// mutant-writes-tree: no — mutants plant into a temp copy of src/
//
//   OS-WHO    two or more own heroes on the SAME ground in hunts of one; never a party, a party waiting for a friend, a hero walking home, a
//             yard, or different grounds. The highest Level leads, the lowest slot of equals
//   OS-WORDS  the line names them, the ground and why; a leader's Depth Limit is said only when it changes somebody's, and that heroes can die past the safe Depths
//   OS-PRESS  the press is the server's own verbs in order: every seat planned, every Leave, every seat taken, ONE Start by the leader; a
//             refusal stops it there; a page closed before the Leaves land has left every plan with the server
//   OS-ALERT  the alert stands while the split does, goes with it, is never saved by being shown (a reload says it again), and a second press
//             sends nothing; closed, it stays closed for those heroes after a reload and for fewer of them, until they hunt together again
//   OS-ALL    the top bar's Invite all stands while two or more own heroes are not in one party, wherever each is, and goes when they are; a hero
//             beside another player, in a boss room or on a climb is left there; a party that is out hunts on while the rest join it; heroes in
//             town only take seats; a hero whose own Depth Limit is safe is asked first
//   OS-PAGE   the ground page's party block offers the same press while the hunt runs, and goes back to Bring without a split
// The server's half (an own party outlives a night away): tests/party-flow.mjs PF-OWN-AWAY.
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, UID } from './_client-harness.mjs';

const PARTY = '00000000-0000-4000-8000-00000000000a', GLADE = 'mosslight_glade', SEWER = 'millrace_sewer';
const sid = (n) => '5d1c0f2e-0000-4000-8000-0000000000' + String(n).padStart(2, '0');
const T = (m) => new Date(Date.UTC(2026, 11, 20, 15, m)).toISOString();

async function load(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href);
  return { O: await u('src/shell/own-party.js'), AL: await u('src/shell/alerts.js'), W: await u('src/shell/widgets/alerts.js') };
}
const huntSec = (n, hunt, ended) => ({ session_id: sid(n), hunt_id: hunt, ended: !!ended, hero: {}, session: { phase: ended ? 'ended' : 'hunting', hunt_from: T(0), ended_at: ended ? T(5) : null, end_reason: ended || null } });
const partySec = (self, names, hunting, invited = []) => ({ id: PARTY, hunt: GLADE, max: 4, leader_seat: 0, self_seat: self, leave_together: true, invited,
  members: names.map((name, i) => ({ seat: i, name, level: 9, weapon: 'shield', hunting, unit: hunting ? i + 1 : null, hp: 100, hp_max: 100, away: false })) });

/** Four own heroes; `rows`: [name, level, ground | null, extra sections]. `o.refuse`: the rpc that says no; `o.walk`: reads until home. */
function world(rows, o = {}) {
  const calls = [], subs = new Map(), accSubs = new Set(), planned = new Set();
  let acct;
  const all = rows.map(([name, level, hunt, extra = {}], slot) => {
    const cs = { slot, status: 'open', record: { residue: {} }, leaving: null,
      sections: { name, now: T(10), state: { active_kind: 'idle' }, inventory: {}, level: { xp: 9000, level, into: 0, need: 100 }, hunt: hunt ? huntSec(slot + 1, hunt) : null, party: null, ...extra },
      read: (k) => cs.sections[k], serverNow: () => Date.parse(T(10)), leaveAt: () => cs.leaving,
      subscribe: (fn) => { if (!subs.has(slot)) subs.set(slot, new Set()); subs.get(slot).add(fn); return () => subs.get(slot).delete(fn); },
      setResidue: (k, v) => { cs.record.residue[k] = v; cs.tell('residue'); return true; },
      tell: (why) => { for (const fn of Array.from(subs.get(slot) || [])) fn(cs, why); },
      enterHunt: async (g) => { calls.push('enter ' + slot + ' ' + g); cs.sections.hunt = huntSec(20, g); return { ok: true }; },
      leaveHunt: async () => { calls.push('leave ' + slot); cs.leaving = 1; cs.tell('loaded'); return { ok: true }; },
      load: async () => { if (cs.leaving) { cs.leaving = null; cs.sections.hunt = huntSec(slot + 1, cs.sections.hunt.hunt_id, 'left'); } cs.tell('loaded'); return true; } };
    cs.intents = { track: (_n, fn) => fn() };
    cs.askParty = cs._ask = async (_n, fn) => (await fn()).body;
    return cs;
  });
  const out = (cs) => cs.sections.hunt && !cs.sections.hunt.ended;
  const reseat = (slots, hunting) => slots.forEach((s, i) => { all[s].sections.party = partySec(i, slots.map((x) => rows[x][0]), hunting); });
  let seats = (o.seats || []).slice();
  if (seats.length) reseat(seats, seats.some((s) => out(all[s])));
  const server = { rpc: async (name, args) => {
    const short = name.replace('hr_hunt_party_', '');
    calls.push(short + ' ' + args.p_slot + (args.p_other_slot === undefined ? '' : '+' + args.p_other_slot));
    if (o.refuse === short) return { ok: true, status: 200, body: { ok: false, error: o.error || 'hunts_paused' } };
    if (short === 'invite_own') {
      if (out(all[args.p_other_slot]) || (!seats.length && out(all[args.p_slot]))) { planned.add(args.p_other_slot); return { ok: true, status: 200, body: { ok: true, pending: true } }; }
      if (!seats.length) seats = [args.p_slot];
      seats.push(args.p_other_slot); reseat(seats, seats.some((s) => out(all[s])));
    }
    if (short === 'start') { for (const s of seats) all[s].sections.hunt = huntSec(20, args.p_hunt); reseat(seats, true); }
    return { ok: true, status: 200, body: { ok: true } };
  } };
  acct = { userId: UID, server, viewed: 0, characters: () => all, character: (s) => all.find((c) => c.slot === s) || null, subscribe: (fn) => { accSubs.add(fn); return () => accSubs.delete(fn); } };
  return { all, account: acct, calls, planned, tell: () => all.forEach((c) => c.tell('loaded')) };
}
const FOUR = () => [['Pat', 20, GLADE], ['Kutz', 22, GLADE], ['Jones', 22, GLADE], ['Wren', 18, GLADE]];
const danger = (limit) => ({ danger: { risk: limit > 25 ? 'bold' : 'steady', limit, held: { [GLADE]: 30 }, playing: null } });   // it hunts there: a ground it never hunted would start at the safe Depth
const FAST = { pause: async () => {}, tries: 3 };
const splitLines = (c) => c.list().filter((a) => a.kind === 'split');

const RULES = {
  'OS-WHO': async (M) => {
    const of = (rows, f) => { const w = world(rows); if (f) f(w); const s = M.O.splitOf(w.account); return s ? s.heroes.map((h) => h.slot).join('') + ' led by ' + s.lead.slot + ' on ' + s.hunt : 'none'; };
    const bad = [], want = (n, got, w) => { if (got !== w) bad.push(n + ': ' + got); };
    want('four alone', of(FOUR()), '0123 led by 1 on ' + GLADE);
    want('two of three', of([['A', 5, GLADE], ['B', 5, SEWER], ['C', 9, GLADE]]), '02 led by 2 on ' + GLADE);
    want('each its own ground', of([['A', 5, GLADE], ['B', 5, SEWER]]), 'none');
    want('one out, three in town', of([['A', 5, GLADE], ['B', 5, null], ['C', 5, null]]), 'none');
    want('training', of([['A', 5, 'training_yard_melee'], ['B', 5, 'training_yard_melee']]), 'none');
    want('one party', of([['A', 5, GLADE], ['B', 5, GLADE]], (w) => w.all.forEach((c, i) => { c.sections.party = partySec(i, ['A', 'B'], true); })), 'none');
    want('waiting for a friend', of([['A', 5, GLADE], ['B', 5, GLADE]], (w) => { w.all[0].sections.party = partySec(0, ['A'], true, ['Friend']); }), 'none');
    want('a party of one', of([['A', 5, GLADE], ['B', 5, GLADE]], (w) => { w.all[0].sections.party = partySec(0, ['A'], true); }), '01 led by 0 on ' + GLADE);
    want('one walking home', of([['A', 5, GLADE], ['B', 5, GLADE]], (w) => { w.all[0].leaving = 1; }), 'none');
    return !bad.length || bad.join(' | ');
  },
  'OS-WORDS': async (M) => {
    const line = (a, b) => M.O.splitWords(M.O.splitOf(world([['Pat', 20, GLADE, danger(a)], ['Kutz', 22, GLADE, danger(b)]]).account));
    const base = 'Pat and Kutz are each hunting Mosslight Glade alone. In one party they hunt deeper, and each of them gets more XP and gold.';
    const bad = [];
    for (const [a, b, want] of [[25, 25, base], [35, 35, base], [35, 25, base + ' Kutz will lead, so everyone hunts to Depth Limit 25.'],
      [25, 35, base + ' Kutz will lead, so everyone hunts to Depth Limit 35. Heroes can die past Depth 25.']]) if (line(a, b) !== want) bad.push(a + '/' + b + ': ' + line(a, b));
    const why = M.O.splitWhy(M.O.splitOf(world([['Pat', 20, GLADE, { role: { id: 'tank', weapon: 'shield' } }], ['Kutz', 22, GLADE, { role: { id: 'healer', weapon: 'staff' } }]]).account));
    /* each hero's job in the party's own words (party.split_tank, split_healer; reworded 2026-12-22 by the wording review) */
    if (!why.includes('Pat holds enemy attention.') || !why.includes('Kutz heals the whole party.')) bad.push('the page says ' + why);
    return !bad.length || bad.join(' | ');
  },
  'OS-PRESS': async (M) => {
    const bad = [];
    const w = world(FOUR()), r = await M.O.inviteAll(w.account, FAST);
    const want = 'invite_own 1+0,invite_own 1+2,invite_own 1+3,leave 1,leave 0,leave 2,leave 3,invite_own 1+0,invite_own 1+2,invite_own 1+3,start 1';
    if (!r.ok || w.calls.join() !== want) bad.push(w.calls.join() + ' ' + JSON.stringify(r));
    if (M.O.splitOf(w.account)) bad.push('still split after the press');
    const no = world(FOUR(), { refuse: 'start' }), rn = await M.O.inviteAll(no.account, FAST);
    if (rn.ok || !/Your heroes are all in town/.test(M.O.groupedWords(rn.c, rn))) bad.push('a refused Start says ' + JSON.stringify(M.O.groupedWords(rn.c, rn)));
    const first = world(FOUR(), { refuse: 'invite_own' }), rf = await M.O.inviteAll(first.account, FAST);
    if (rf.ok || first.calls.join() !== 'invite_own 1+0') bad.push('a refused seat went on: ' + first.calls.join());
    const shut = world(FOUR());   // the page closes as the Leaves go: the server holds every plan
    for (const c of shut.all) c.leaveHunt = async () => ({ ok: false, error: 'network' });
    await M.O.inviteAll(shut.account, FAST);
    if ([...shut.planned].sort().join('') !== '023') bad.push('a closed page left the plans ' + [...shut.planned].join());
    return !bad.length || bad.join(' | ');
  },
  'OS-ALERT': async (M) => {
    const bad = [], mount = (w) => { const c = M.AL.createAlertCenter(w.account); return [c, M.O.mountSplitWatch(w.account, c)]; };
    const w = world(FOUR());
    let [c, watch] = mount(w);
    w.tell(); w.tell();
    if (splitLines(c).length !== 1) bad.push(splitLines(c).length + ' lines for one split');
    if (w.all.some((h) => ((h.record.residue.alerts || {}).seen || []).some((id) => id.startsWith('split:')))) bad.push('showing the line saved it as told');
    const gone = w.all[3].sections.hunt; w.all[3].sections.hunt = huntSec(4, GLADE, 'stamina'); w.tell();
    if (splitLines(c).length !== 1 || /Wren/.test(splitLines(c)[0].text)) bad.push('one home, the line reads ' + JSON.stringify(splitLines(c).map((a) => a.text)));
    for (const h of w.all.slice(1, 3)) h.sections.hunt = huntSec(h.slot + 1, GLADE, 'stamina');
    w.tell();
    if (splitLines(c).length) bad.push('the line outlived the split');
    w.all.forEach((h, i) => { h.sections.hunt = i === 3 ? gone : huntSec(i + 1, GLADE); }); w.tell();
    /* closed by its own button, as the widget closes it */
    const a = splitLines(c)[0];
    const el = { querySelector: () => null, getAttribute: () => null };
    const btn = { getAttribute: () => a && a.key };
    const patch = M.W.renderAlerts.patch; M.W.renderAlerts.patch = () => {};
    const ctx = { account: w.account, alerts: c, peers: () => w.all, character: w.all[0], wm: null };
    await M.W.renderAlerts.act(ctx, el, 'alert-x', { type: 'click' }, btn);
    w.tell();
    if (splitLines(c).length) bad.push('a closed line came back');
    watch.destroy(); c.destroy(); [c, watch] = mount(w);
    if (splitLines(c).length) bad.push('a closed line came back after a reload');
    w.all[3].sections.hunt = huntSec(4, GLADE, 'stamina'); w.tell();
    if (splitLines(c).length) bad.push('one hero coming home raised a closed line again');
    w.all.forEach((h, i) => { h.sections.party = partySec(i, ['Pat', 'Kutz', 'Jones', 'Wren'], true); }); w.tell();
    w.all.forEach((h, i) => { h.sections.party = null; h.sections.hunt = huntSec(i + 1, GLADE); }); w.tell();
    if (splitLines(c).length !== 1) bad.push('split again after a hunt together, nothing is said');
    /* the press from the line: up and off while they walk, then gone, one line for what came of it, and one press is one press */
    const line = splitLines(c)[0];
    if (line) {
      const real = globalThis.setTimeout; globalThis.setTimeout = (fn) => real(fn, 0);
      try {
        const b2 = { getAttribute: () => line.key };
        const leave = w.all[3].leaveHunt;
        w.all[3].leaveHunt = async () => { const r = await leave(), mid = splitLines(c)[0]; if (!mid || !mid.pending || !/Returning to town/.test(mid.text)) bad.push('the line left before the press was done'); return r; };
        const p1 = M.W.renderAlerts.act(ctx2(c, w), el, 'alert-do', { type: 'click' }, b2);
        const p2 = M.W.renderAlerts.act(ctx2(c, w), el, 'alert-do', { type: 'click' }, b2);
        await Promise.all([p1, p2]);
      } finally { globalThis.setTimeout = real; }
      if (w.calls.filter((x) => x.startsWith('start')).length !== 1) bad.push('two presses sent ' + w.calls.join());
      const said = c.list().filter((x) => x.kind === 'party').map((x) => x.text);
      if (splitLines(c).length || !said.includes('Pat, Kutz, Jones and Wren are now hunting Mosslight Glade as one party.')) bad.push('after the press: ' + JSON.stringify(c.list().map((x) => x.text)));
    }
    M.W.renderAlerts.patch = patch; watch.destroy(); c.destroy();
    return !bad.length || bad.join(' | ');
  },
  'OS-ALL': async (M) => {
    const bad = [], T1 = 'millrace_sewer', OTHER = '00000000-0000-4000-8000-0000000000ff';
    const who = (w) => { const c = M.O.companyOf(w.account); return c ? c.heroes.map((h) => h.slot).join('') + '+' + c.opens.join('') + ' led by ' + c.lead.slot + ' to ' + c.hunt + (c.stay ? ' joining' : '') : 'none'; };
    const want = (n, w, x) => { if (who(w) !== x) bad.push(n + ': ' + who(w)); };
    want('one hero', world([['A', 5, GLADE]]), 'none');
    want('all in town', world([['A', 5, null], ['B', 9, null]]), '01+ led by 1 to null');
    want('one out, two in town', world([['A', 5, GLADE], ['B', 9, null], ['C', 5, null]]), '012+ led by 0 to ' + GLADE);
    want('different grounds', world([['A', 5, GLADE], ['B', 9, T1], ['C', 6, GLADE]]), '012+ led by 2 to ' + GLADE);
    want('all in one party', world([['A', 5, null], ['B', 9, null]], { seats: [0, 1] }), 'none');
    want('two in a party out, one alone', world([['A', 5, GLADE], ['B', 9, GLADE], ['C', 30, T1]], { seats: [0, 1] }), '012+ led by 0 to ' + GLADE + ' joining');
    const friend = world([['A', 5, null], ['B', 9, null], ['C', 9, null]]);
    friend.all[0].sections.party = partySec(0, ['A', 'Friend'], false); friend.all[0].sections.party_people = [{ seat: 0, user: UID, slot: 0, name: 'A' }, { seat: 1, user: OTHER, slot: 0, name: 'Friend' }];
    want('one beside a friend', friend, '12+ led by 1 to null');
    const shut = world([['A', 5, null]]); let opened = 0;
    Object.assign(shut.account, { notOpen: () => (opened ? [] : [{ slot: 1, name: 'B' }]), limit: () => 4, open: async () => { opened++; return { ok: true }; } });
    want('one not open here', shut, '0+1 led by 0 to null');
    await M.O.inviteAll(shut.account, FAST);
    if (!opened) bad.push('the press left a hero that is not open here');
    shut.all[0].sections.party = partySec(0, ['A', 'B'], false); shut.all[0].sections.party_people = [{ seat: 0, user: UID, slot: 0, name: 'A' }, { seat: 1, user: UID, slot: 1, name: 'B' }]; opened = 0;
    want('one not open here, already in the party', shut, 'none');
    const town = world([['A', 5, null], ['B', 9, null], ['C', 7, null]]), rt = await M.O.inviteAll(town.account, FAST);
    if (!rt.ok || town.calls.join() !== 'invite_own 1+2,invite_own 1+0' && town.calls.join() !== 'invite_own 1+0,invite_own 1+2') bad.push('in town the press sent ' + town.calls.join());
    if (!/Start Hunt/.test(M.O.groupedWords(rt.c, rt))) bad.push('in town it says ' + M.O.groupedWords(rt.c, rt));
    if (who(town) !== 'none') bad.push('the press stands after everyone is in');
    const join = world([['A', 5, GLADE], ['B', 9, GLADE], ['C', 30, T1], ['D', 8, null]], { seats: [0, 1] }), rj = await M.O.inviteAll(join.account, FAST);
    if (!rj.ok || join.calls.some((x) => /leave [01]|start/.test(x)) || !join.calls.includes('enter 2 ' + GLADE) || !join.calls.includes('enter 3 ' + GLADE)) bad.push('joining a party that is out sent ' + join.calls.join() + ' ' + JSON.stringify(rj.error));
    const ask = (a, b) => M.O.inviteAsk(M.O.companyOf(world([['A', 5, GLADE, danger(a)], ['B', 9, GLADE, danger(b)]]).account));
    if (!/can die/.test(ask(25, 35)) || ask(35, 35) || ask(35, 25)) bad.push('the ask before a deeper Depth Limit: ' + [ask(25, 35), ask(35, 35), ask(35, 25)].join(' / '));
    /* a hero in paid training is asked about first (played 2026-12-23: Invite all ended it without a word), in town or beside a hunt */
    const yard = [GLADE, null].map((g) => M.O.inviteAsk(M.O.companyOf(world([['A', 9, g], ['B', 5, 'training_yard_melee']]).account)));
    if (yard.some((x) => x !== 'B: Stops training. Press Invite All again to confirm.') || M.O.inviteAsk(M.O.companyOf(world([['A', 9, GLADE], ['B', 5, null]]).account))) bad.push('the training ask: ' + yard.join(' / '));
    return !bad.length || bad.join(' | ');
  },
  'OS-PAGE': async (M) => {
    const w = world(FOUR()), bad = [];
    if (!M.O.splitHere(w.account, w.all[0], GLADE)) bad.push('the ground they hunt offers no press');
    if (M.O.splitHere(w.account, w.all[0], SEWER)) bad.push('another ground offers the press');
    const going = M.O.inviteAll(w.account, FAST);
    if (M.O.splitHere(w.account, w.all[0], GLADE)) bad.push('the press is offered while one is on its way');
    await going;
    return !bad.length || bad.join(' | ');
  },
};
const ctx2 = (c, w) => ({ account: w.account, alerts: c, peers: () => w.all, character: w.all[0], wm: null });

const OP = 'src/shell/own-party.js';
const MUTANTS = [
  ['OS-WHO', OP, 'level(b) - level(a) || a.slot - b.slot', 'a.slot - b.slot', 'the lowest slot leads, whatever its Level'],
  ['OS-WHO', OP, '(p.seats.length > 1 || (p.invited || []).length)', '(p.seats.length > 1)', 'a hero waiting for a friend is called alone'],
  ['OS-WHO', OP, 'trainingOf(h.huntId) || ', '', 'heroes in training are told to hunt'],
  ['OS-WORDS', OP, '!limit || c.heroes.every((o) => limitOn(o, c.hunt) === limit)', 'true', 'the press changes a Depth Limit and nothing says so'],
  ['OS-WORDS', OP, "limit > SAFE_DEPTH ? 'party.split_bold' : ", '', 'a deeper Depth Limit does not say it can kill'],
  ['OS-PRESS', 'src/session/party-home.js', 'for (const step of [() => seat(true), () => leaveAll', 'for (const step of [() => leaveAll', 'nothing is planned before they leave: a closed page splits them for good'],
  ['OS-PRESS', 'src/session/party-home.js', 'others], o), () => seat(false)])', 'others], o)])', 'home, nobody takes a seat'],
  ['OS-ALERT', OP, "if (up && !(s && up.split === s.id && up.text === words)) alerts.dismiss(up.key);", 'if (false) {}', 'the line outlives the split'],
  ['OS-ALERT', OP, 's.heroes.every((o) => slotsIn(id).includes(o.slot))', 'id === s.id', 'one hero coming home raises a closed line again'],
  ['OS-ALERT', OP, 'if (p && p.seats.length > 1 && p.anyHunting && cs.record', 'if (false && cs.record', 'a close is for ever'],
  ['OS-ALERT', 'src/shell/widgets/alerts.js', 'if (a.split) closeSplit(ctx.account, a.split); ', '', 'the close is forgotten on a reload'],
  ['OS-ALERT', OP, '      if (PRESSED.has(account)) return;\n', '', 'the line leaves while they walk home'],
  ['OS-ALL', OP, '(p && out.length === free.length && !opens.length)', 'false', 'Invite All stands with everyone in one party'],
  ['OS-ALL', OP, '!!p && !p.seats.every(ours)', 'false', 'a hero is pulled from a friend\'s party'],
  ['OS-ALL', OP, "    for (const slot of c.opens) await account.open(slot);\n", '', 'a hero not open here is left out'],
  ['OS-ALL', OP, 'shut.filter((s) => !sitting.has(s))', 'shut', 'a seated hero not open here keeps the press up'],
  ['OS-ALL', OP, 'const stay = !!p && p.at.anyHunting;', 'const stay = false;', 'the party that is out is brought home for the rest'],
  ['OS-ALL', OP, "limitChange(c) > SAFE_DEPTH ?", 'false ?', 'a hero goes past the safe Depths unasked'],
  ['OS-ALL', OP, '[yardWords(c ? c.heroes : []), ', "['', ", 'a hero\'s paid training ends unasked'],
  ['OS-PAGE', OP, 'PRESSED.has(account) ? null : splitOf(account)', 'splitOf(account)', 'the page offers the press twice'],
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
  for (const [rule, file, find, repl, why] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'hr-split-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
      const f = join(dir, file), s = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
      if (s.split(find).length !== 2) { console.error('✗ stale anchor in ' + file + ': ' + find); missed++; continue; }
      writeFileSync(f, s.replace(find, () => repl));
      const bad = await run(await load(dir), rule);
      if (bad.length && !/threw/.test(bad[0])) console.log('✓ ' + rule + ' catches: ' + why);
      else { console.error('✗ ' + rule + ' MISSED: ' + why + ' ' + bad.join()); missed++; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(missed ? 'own-party-split --mutate: ' + missed + ' missed' : 'own-party-split --mutate: all ' + MUTANTS.length + ' caught');
  process.exit(missed ? 1 : 0);
}
const bad = await run(await load(ROOT));
for (const b of bad) console.error('✗ ' + b);
console.log(bad.length ? 'own-party-split: ' + bad.length + ' rule(s) RED' : '✓ own-party-split: ' + Object.keys(RULES).length + ' rules');
process.exit(bad.length ? 1 : 0);
