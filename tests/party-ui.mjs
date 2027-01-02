#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/party-ui.mjs — THE PARTY, THE CHARACTER STRIP AND THE ALERTS, ONE TEST PER RULE.
//
//   node tests/party-ui.mjs                the rules (pure node, then a real Chromium)
//   node tests/party-ui.mjs --pure         the pure rules only (no browser)
//   node tests/party-ui.mjs --mutate       every planted defect must turn a rule RED
//   node tests/party-ui.mjs --shots <dir>  also write the visual-gate screenshots (1440x900, 922x423)
//
// mutant-anchors: src/shell/party-end-lines.js src/shell/windows/party-roster.js src/shell/context-menu.js src/session/residue.js src/hunt-view/live-engine.js src/shell/widgets/party-leave.js src/shell/windows/hunt-after-pane.js src/hunt-view/summary-model.js src/shell/widgets/party-panel.js src/shell/widgets/party-hold.js src/data/refusal-words.js src/shell/alerts.js src/shell/hunt-list.js src/session/party-sections.js src/session/character-session.js src/shell/windows/party.js src/app/character-strip.js src/shell/widgets/alerts.js src/session/party-intents.js src/shell/intent-words.js src/shell/windows/hunts.js src/shell/armed-ask.js src/shell/windows/inventory/bury.js src/styles/hunt.css src/shell/go-ask.js src/shell/widgets/settings-intent.js src/session/town-poll.js src/data/alerts.js src/shell/tally-asks.js src/session/tally-party.js src/shell/windows/hunt-detail.js
// mutant-writes-tree: no — pure mutants plant into a temp copy of src/, page mutants into served overrides
//
// The fixture is tests/fixtures/party-envelope.json (S1's `party` shape plus this lane's asks).
// (The 4-character limit and "a switch disturbs nobody" are session rules: tests/session-core.mjs ACC-4, VIEW-2.)
//   AL-1  ONE ALERT PER EVENT ID: a rare drop and a death alert (the hunt ending `died`, for a character not
//         on screen: the one on screen gets the death popup instead, tests/death-popup.mjs) once each; a re-read,
//         a re-sent event, a reload (the ids come back in the residue) add none; a NEW
//         event id adds exactly one; a kind switched off adds none
//   AL-3  THE SHAREABLE CARD: the own rare alert carries Share and the card's facts (item, hero, hunt,
//         date); the card's icon is an integer scale of its 32 px art, every coordinate an integer,
//         every colour a token; a party member's rare raises no line (so no Share); no other kind has a card
//   SH-1  [page] the rare line shows Share (the invite line does not); a press makes ONE PNG card at
//         CARD.px times its size, puts it on the clipboard and says so on the line
//   UI-PRESENCE (friends playthrough F20) a friend's seat reads Offline while the friends list says its player is
//   UI-LEAVE-ASK (friends playthrough F9) Leave party asks first, as Disband and Remove do: the second press sends
//   UI-LEAVE-OWN (newcomer audit v0.3.10) one press on the party board, armed then sent, leaves every own hero out in the party (never a friend's)
//   AL-BOLD (friends playthrough F5) a friend's Bold pick is said on the member's own screen, with Blessings while it holds none
//   AL-QA11 (QA pass 11) an own hero's end that brings its party home is one line, and a hero home has a summary to open, never a hunt to see
//   AL-QA12 (QA pass 12) a boss room's end for everyone (a fall back, a win, the limit) is one line: the hero on screen's summary, else the first own hero's
//   AL-MERGE (QA pass 16) a kind that merges (titles) is ONE line for every hero it names: its close closes all, its press opens the hero on screen's Titles
//   AL-MERGE-FADE (town review 2026-12-23 T125) in the new interface the lines shown as one leave together, with the newest
//   UI-NAMES (QA pass 16) a reader hears one "Party leader", the leader's seat, and no "Not in a party" beside the seats
//   UI-BADGE (Tyler 2026-12-20: "1 alert" said nothing) a hero's alert number says each waiting line in its own words and where a click goes;
//         the click shows that hero and opens where the newest line's own button leads, and never sends a line's intent from the strip
//   UI-RECRUIT (critic 2026-12-13 C1-F27) while the server says the recruits are ready, the strip has its own Recruit press beside All characters
//   AL-PARTY (QA pass 10) the party's line opens the party on the hero on screen when it sits in it (F17: "Open your party" on Alma's line
//         showed Agnes), else on the hero that heard; "Start again" on a hero in a party sends no restart (the server refuses a seat's
//         always, F12): its button is the Hunt summary; a lone hero's is the restart still
//   AL-RUN (qa-mid-1211 c) a run's end line (Tower, Catacombs: no session to restart) is that hero's Hunt summary, on, alone or in a party
//   FOLLOW (QA pass 10 F17) the one who walks in front follows nobody: the leader's bar reads Nearest and offers no Follow, in town and in a
//         hunt (the server's pull leader there); every other seat's reads Follow with the name of the one it follows
//   UI-LEAD (fit bar C7) the leader reads Lead on every other seat in town, a friend's too; the press hands the lead to that seat
//   UI-ASK-CANCEL (1706-party-invite-cancel.sql, town review 2026-12-23) an invitation this account may take back stands in the Party window with its
//         own press: ONE rpc naming the slot, the invitation and a key, then the re-read; one it may not take back, or an older server, shows none
//   UI-FRIEND-HOME a Join on a hero out hunting brings it and ONE party mate home (the rest hunt on), then joins: ONE intent, the server
//         finishes it (1268-leave-then.sql), the page reads the plan; an Invite from a hunt the same; the stepped-out pair's notices stand
//         as one line that opens the pair leader's Hunts
//   UI-FRIEND (1238-party-join-with.sql, the friends flow) a full company invites a friend (never "Party full"; "Party out hunting" while it
//         hunts) and says who steps out; the friend's Join is ONE hr_hunt_party_join_with naming the invite and the account's other heroes,
//         the healer first; Leave party from a friend's party takes this account's heroes there out together and keeps them grouped;
//         Bring offers the company's own pair left behind, never a hero seated with a friend or in a hunting party
//   PI-1  PARTY CONTROLS ARE INTENT-ONLY: each party verb is ONE rpc naming only the slot,
//         ids, a seat or a name (never a user id, never a number of the server's); the record
//         moves only from the re-read; a refusal re-reads at most once (A20); a malformed one sends nothing
//   PR-1  THE ROLE IS THE WEAPON'S: seats read roleForWeapon (a pick only where the weapon
//         allows it); no client module keeps its own weapon-to-role table
//   PR-AWAY AN AWAY SEAT IS LIVE (QA pass 16 A): its keep counts down on the server's clock, and the viewed hero's party is read
//         again every townPollMs while a seat is away, so a member's return shows (never two reads at once, none with no seat away)
//   PR-5  WHO HOLDS THE PACK (bug #59, Andy 10-22): with two tanks each tank's row says when it holds
//         ("Holding this lap" / "Holds next lap" / "Too weak to hold") from the live engine's world (the
//         engine's own holderTank), the footer explains the turns; non-tanks say nothing; the lines go in
//         town and come back in the next hunt
//   PR-6  THE LEADER'S CHOICE (Tyler 2026-10-22): "Take turns | One tank holds" for the leader only, ONE
//         hr_party_hold_set per press (the pull leader's tank by default), off in flight, the server's answer
//         shown (and after a reload), a refusal in words; every other seat read-only
//   PR-7  ONE TANK HOLDS ON THE ROWS: "Holds every lap" / "Guards the party", a pick made mid-lap waits for
//         the lap, a weak pick warns by name; the lines go in town and come back
//   PR-8  THE PARTY'S ONE RULE (1093-party-rule.sql): "Out of stamina or supplies", the leader's switch from the server (read-only
//         on every other seat, who picks it named; none when the section does not say), ONE hr_party_leave_together_set
//         (slot, yes/no, key), off in flight, every own seat re-read, a reload shows it, a refusal in words; under The rest
//         hunt on a member's own end leaves this hero hunting, its row says how and the rest are told once; under All come
//         home this hero comes home naming the member; start again, the rule as set; invites out are waited for (R-27)
//   UI-1  the strip shows one tab per character with its name, what it is doing and its alert
//         badge; a tab press shows that character and asks only IT one settle (never a full read, never another)
//   UI-2  the alert lines show each alert once, survive a re-read without repeating, and go
//         when dismissed
//   PI-2  THE ONE-WAY FLOW'S VERBS (src/session/party-intents.js, PARTY_SPEC 2026-10-19): Start
//         names the picked hunt, Disband and an own invite by slot are each ONE rpc (slot, hunt,
//         own slot only); a refusal re-reads the asking hero once and nobody else (A20) and `not_ready` names each seat in words;
//         an ok re-reads every own character the verb touched; a malformed one sends nothing
//   UI-3  the Hunts window is where a party starts: the leader's Enter reads "Enter with party"
//         and is ONE hr_hunt_party_start naming the picked hunt, off until the server
//         answered, and a refusal names who was not ready; a member's Enter stays off under another player's leader (under the account's own, the leader's). The
//         Party window is Your party + Invites (no finder: 1059-no-party-finder.sql): Invites opens
//         with no party, Join is ONE hr_hunt_party_join_with (1238: it brings the joiner's share)
//   UI-AWAY (QA pass 15 B, 1127-party-start-leaves-away.sql) a seat the server says is away is asked about first: "Mira is
//         away", the button Go without Mira, Wait beside it; Wait sends nothing and takes the ask down; Go without Mira is ONE
//         hr_hunt_party_start and its answer's `left` reads "Mira: away, seat kept"
//   UI-5  the PICKED ground's note on its Hunts line says no player count (one kind of hunt, Tyler 2026-12-12)
//   UI-6  an invite reaches the player as an alert line with Join / Decline; Join is ONE
//         hr_hunt_party_join_with for that character, off until the server answered
//   UI-7  a character tab's right-click: Invite to party for an own character in no party (ONE
//         hr_hunt_party_invite_own naming the viewed slot and that slot), Leave party for one
//         that sits in a party, nothing party-wise otherwise
//   UI-SEAT A SEAT IS A PLAYER (audit 2026-11-29 P-10: no right-click on Party names): every other seat of the Party
//         window's roster and of the hunt's Party panel names the server's person (`party_people`: account id and hero
//         slot) for the one player menu, your own seat nothing; a seated player is offered no Invite to party, an own
//         hero's seat Leave party
//   UI-8  the leader's Party window has no finder: no Find tab, no listing switch, no finder control
//   AL-2  no out-of-stock warning while the store pays; none for a resource the hero does not use; the
//         hunt bag's supplies are stock mid-hunt (Brannoc 10-22)
//   AL-3  a new hunt retires the last one's ended / death / low lines (Brannoc 10-22)
//   UI-9  IN TOWN in a party of two (Tyler live v0.2.53, "the party screen is not working"): the Party window
//         opens on Your party with both seats, the leader's crown, the next step and a Leave party that is ONE
//         hr_hunt_party_leave, off from the press
//   UI-FALLEN (Tyler 2026-12-19) a hero that died out of its party stands in the party panel of its own screen and of its party mate's: who killed it, that
//         it hunts alone, and Rejoin party, whose press plans it in; its death off screen is one line with the same press
//   UI-4  the command centre lists every open character; zero console errors throughout
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-13, step "Party UI (play.html)"):
//  THE PARTY UI (2026-10-18, week plan 16 + QoL 3/7): the character strip,
//  the command centre, the Party window and the alert lines on the party
//  fixture. One alert per event id (a re-read or a reload repeats none);
//  every party control one intent naming slot, ids or a seat, off until
//  the server answered; roles from the weapon. --mutate plants eleven.
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { register } from 'node:module';
import { ROOT, UID, serve, SDK_STUB, waitWin, openFar } from './_client-harness.mjs';
import { harnessFail, judge, report, exitOf, cleanControl, stopAtFirstRed, FIRST_RED } from './_mutant-verdict.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { pressAccount } from './_bar.mjs';

const FIXTURE = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/party-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
/* UI-5 ONE KIND OF HUNT (Tyler 2026-12-12): no ground's page says how many players it wants; the picked ground's note holds only what it is measured to
   ask for (hunt-list.js healerNote), never a player count. The old per-ground label (a pocket's forParty: "Recommended: 4+ players") is retired with it. */
const PLAYER_COUNT = /Recommended: \d+\+ players|players/i;
const { HUNT_GROUNDS } = await import(pathToFileURL(join(ROOT, 'src/data/hunt-grounds.js')).href);
const PARTY_RPCS = ['hr_hunt_party_leave', 'hr_hunt_party_kick', 'hr_hunt_party_invite',
  'hr_hunt_party_accept', 'hr_hunt_party_join_with', 'hr_hunt_party_decline', 'hr_hunt_party_start', 'hr_hunt_restart', 'hr_hunt_party_invite_own', 'hr_hunt_party_disband', 'hr_hunt_party_warn'];

/* ── PURE ── */

/** A fake server over the fixture: versions rise, the residue a put stores comes back (like hr_state_of's client_state). */
function fakeServer(o = {}) {
  const st = { calls: [], env: clone(FIXTURE.characters), version: 1, residue: o.residue || { 0: {}, 1: {} }, reply: { ok: true } };
  const next = (slot) => Object.assign(clone(st.env[slot]), { version: ++st.version, client_state: clone(st.residue[slot] || {}) });
  st.rpc = async (name, args) => {
    st.calls.push([name, args]);
    if (st.onRpc) st.onRpc(name, args);
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return { ok: true, status: 200, body: bootAnswer(args, (slot) => (st.env[slot] ? next(slot) : { ok: false, error: 'no_character' })), closed: false };
    if (name === 'hr_load') return { ok: true, status: 200, body: st.env[args.p_slot] ? next(args.p_slot) : { ok: false, error: 'no_character' }, closed: false };
    if (name === 'hr_put_client_states') { for (const [slot, p] of Object.entries(args.p_puts || {})) st.residue[slot] = Object.assign(st.residue[slot] || {}, p); return { ok: true, status: 200, body: { ok: true } }; }
    return { ok: true, status: 200, body: clone(st.reply) };
  };
  st.accrue = async (body) => { st.calls.push(['accrue', body]); return { ok: true, status: 200, body: Object.assign({ accrued: true }, next(body.slot)) }; };
  return st;
}
const timers = { setTimer: () => 0, clearTimer: () => {} };
const memTab = () => { const m = new Map(); return { get: (k) => m.get(k) || null, set: (k, v) => m.set(k, v), remove: (k) => m.delete(k) }; };

/** The modules under test from `base`; `gen` > 0 imports a FRESH graph of the one mutant copy (see GENERATIONS). */
async function load(base, gen = 0) {
  const u = (p) => pathToFileURL(join(base, p)).href + (gen ? '?gen=' + gen : '');
  return {
    U: u,
    A: await import(u('src/session/account-session.js')),
    C: await import(u('src/session/character-session.js')),
    AL: await import(u('src/shell/alerts.js')),
    FW: await import(u('src/session/find-worth.js')),
    PS: await import(u('src/session/party-sections.js')),
    HS: await import(u('src/session/hunt-sections.js')),
    HUD: await import(u('src/data/hunt-hud.js')),
    ROLES: await import(u('src/data/hunt-roles.js')),
    PI: await import(u('src/session/party-intents.js')),
    PP: await import(u('src/shell/widgets/party-panel.js')),
    HAP: await import(u('src/shell/windows/hunt-after-pane.js')),
    SI: await import(u('src/shell/widgets/settings-intent.js')),
    WA: await import(u('src/shell/widgets/alerts.js')),
    TA: await import(u('src/shell/tally-asks.js')),
    PRO: await import(u('src/shell/windows/party-roster.js')),
    IW: await import(u('src/shell/intent-words.js')),
    BURY: await import(u('src/shell/windows/inventory/bury.js')),
    SC: await import(u('src/shell/share-card.js')),
    BITS: await import(u('src/shell/widgets/bits.js')),
    LE: await import(u('src/hunt-view/live-engine.js')),
    WS: await import(u('src/core/hunt/world-state.js')),
    SM: await import(u('src/hunt-view/summary-model.js')),
    PD: await import(u('src/data/party.js')),
    FR: await import(u('src/shell/windows/friends.js')),
    CM: await import(u('src/shell/context-menu.js')),
    MP: await import(u('src/shell/menu-providers.js')),
    PW: await import(u('src/data/party-words.js')),
    HGO: await import(u('src/shell/hunt-go.js')),
    PL: await import(u('src/shell/widgets/party-leave.js')),
    TB: await import(u('src/shell/widgets/hunt-topbar.js')),
    PEL: await import(u('src/shell/party-end-lines.js')),
    PH: await import(u('src/session/party-home.js')),
    HPB: await import(u('src/shell/windows/hunt-prep/builder.js')),
    PT: await import(u('src/render/player-text.js')),
    STRIP: await import(u('src/app/character-strip.js')),
    AG: await import(u('src/shell/alert-goes.js')),
    TP: await import(u('src/session/town-poll.js')),
    CFG: await import(u('src/session/config.js')),
  };
}

function account(M, srv) {
  const auth = { userId: () => UID, token: () => 'jwt', signOut: async () => {} };
  return new M.A.AccountSession({ auth, server: srv, tab: memTab(), channel: null, timers });
}

/* ── WHO HOLDS THE PACK (PR-5..7): Andy's party as live 10-22 (bug #59): Eddie L39 sword (seat 0, leader, unit 1,
   616 HP), Hank L27 hammer, Apollo L28 wand, Fremulon L38 sword (seat 3, unit 20, 604 HP). ── */
/* (a seat's weapon is the server's ROLE KEY: a sword and a shield is 'shield', Tyler 2026-10-23) */
const ANDY_SEATS = [[0, 1, 'Eddie', 39, 'shield', 616, 'tank'], [1, 7, 'Hank', 27, 'hammer', 420, 'melee_dps'],
  [2, 13, 'Apollo', 28, 'wand', 390, 'mage'], [3, 20, 'Fremulon', 38, 'shield', 604, 'tank']];
const TURNS_NOTE = 'Tanks take turns, one lap each';
/** The party section the server projects (hunting or in town; `self` the viewer's seat, `hold` the hold seat, `frem` Fremulon's max HP). */
function andyParty(o) {
  const { hunting = false, self = 0, hold = null, frem = 604 } = o || {};
  const unitOf = (u) => (hunting ? u : null);
  return { id: '11111111-0000-4000-8000-00000000000d', hunt: 'coppercap_warrens', max: 4, open: false,
    self: unitOf(ANDY_SEATS[self][1]), leader: unitOf(1), self_seat: self, leader_seat: 0, hold_seat: hold,
    members: ANDY_SEATS.map(([seat, unit, name, level, weapon, hp]) => {
      const h = seat === 3 ? frem : hp;
      return { seat, unit: unitOf(unit), hunting, name, level, weapon, hp: h, hp_max: h, away: false };
    }) };
}
/** Seed a live engine with the server's start point (hunt_live) of that party's world: lap `runs`, the pick `hold` / `holdNext`. */
function andySeed(M, engine, o) {
  const { runs = 0, frem = 604, hold = null, holdNext = null } = o || {};
  return engine.seed({ v: 1, instance: { id: 'i59', hunt: 'coppercap_warrens', next_swing_at_ms: 0, world_swing: 0, world_hash: 'h',
    world: JSON.stringify(M.WS.encode(M.WS.makeWorld({ ground: 'coppercap_warrens', leader: 1, runs, hold, holdNext,
      units: ANDY_SEATS.map(([, id, , , , hp, role]) => ({ id, side: 'hero', kind: role, alive: true, role, hp, maxHp: id === 20 ? frem : hp })) }))) },
    seeds: { from: 0, list: [] }, members: [] });
}
/** The panel on a small fake DOM: keyed rows (paint.js rows) under their hosts, one node per selector. */
function fakeDom() {
  const fake = () => ({ textContent: '', a: {}, kids: [], subs: new Map(), up: null,
    style: { p: {}, getPropertyValue(k) { return this.p[k] || ''; }, setProperty(k, v) { this.p[k] = v; }, removeProperty(k) { delete this.p[k]; } },
    classList: { s: new Set(), contains(c) { return this.s.has(c); }, toggle(c, on) { if (on) this.s.add(c); else this.s.delete(c); } },
    getAttribute(k) { return k in this.a ? this.a[k] : null; }, setAttribute(k, v) { this.a[k] = String(v); }, hasAttribute(k) { return k in this.a; }, removeAttribute(k) { delete this.a[k]; },
    querySelector(sel) { if (!this.subs.has(sel)) this.subs.set(sel, fake()); return this.subs.get(sel); },
    querySelectorAll() { return []; },
    get firstElementChild() { return this.kids[0] || this.querySelector(':first'); }, get lastElementChild() { return this.querySelector(':last'); },
    get nextElementSibling() { return this.up ? this.up.kids[this.up.kids.indexOf(this) + 1] || null : null; },
    insertBefore(el, ref) { el.remove(); const i = this.kids.indexOf(ref); this.kids.splice(i < 0 ? this.kids.length : i, 0, el); el.up = this; },
    remove() { if (this.up) this.up.kids.splice(this.up.kids.indexOf(this), 1); this.up = null; } });
  return { el: fake(), doc: { createElement: () => ({ content: { firstElementChild: fake() } }) } };
}
/** Patch the panel and read it: each row's name:turn, the holding rows, the note and the warning. */
function panelShown(M, dom, ctx) {
  M.PP.renderPartyPanel.patch(dom.el, ctx);
  const rowsOf = dom.el.querySelector('.hp-members').kids;
  const t = (r, sel) => r.querySelector(sel).textContent;
  return { rows: rowsOf.map((r) => t(r, '.hp-name') + ':' + t(r, '.hp-turn')).join('|'),
    holding: rowsOf.filter((r) => r.querySelector('.hp-turn').classList.contains('is-holding')).map((r) => t(r, '.hp-name')).join(),
    note: dom.el.querySelector('.hp-tanks').textContent, warn: dom.el.querySelector('.hp-hold-warn').textContent };
}

async function pureRules(M, base) {
  const fails = [];
  const t = async (id, fn) => { try { const r = await fn(); if (r !== true) fails.push(id + ': ' + r); } catch (e) { fails.push(harnessFail(id, e)); } };

  /* PI-TOWN (live v0.2.11, Andy: "no Stop line"): every town pointer the server holds (a training session: the Great Hearth's fuel
     runs, the last artisan pointer, retired with the old Inner Flame skill, lane/cloud-retire-flame-skill, and 1162 idles any) is named
     on the Inventory's Stop line and in the Characters window; nothing runs unseen. */
  await t('PI-TOWN', async () => {
    const at = (st) => ({ read: (k) => (k === 'state' ? st : null) });
    for (const [st, want] of [[{ active_kind: 'training', active_id: 'dummy' }, 'training']]) {
      const line = M.BURY.buryLine(at(st));
      if (!line || !/^[A-Z]/.test(line) || !line.toLowerCase().includes(want.toLowerCase())) return 'the Stop line for ' + JSON.stringify(st) + ' reads ' + JSON.stringify(line);
      const doing = M.PS.assignmentOf(at(st)).text;
      if (!doing.startsWith('In town, ' + want)) return 'Characters reads ' + JSON.stringify(doing) + ' for ' + JSON.stringify(st);
    }
    if (M.BURY.buryLine(at({ active_kind: 'idle', active_id: null }))) return 'an idle hero gets a Stop line';
    /* board 2026-10-25 #10: a hero back from a hunt that has since cooked or chopped and stopped is idle, not "the
       hunt is over" (the strip said so long after); the hunt's end is its summary's to say */
    const after = { read: (k) => (k === 'state' ? { active_kind: 'idle', active_id: null } : k === 'hunt' ? { session_id: 's', hunt_id: 'mill_cellar', ended: true } : null) };
    if (M.PS.assignmentOf(after).text !== 'Idle in Havora') return 'an idle hero after a hunt reads ' + JSON.stringify(M.PS.assignmentOf(after).text);
    return true;
  });

  await t('AL-1', async () => {
    const srv = fakeServer();
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const cs = (await acc.open(0)).session;
    if (!cs) return 'the fixture character did not open';
    const kinds = () => centre.list().map((a) => a.kind).sort().join(',');
    if (kinds() !== 'rare') return 'the first read raised [' + kinds() + '], want [rare]';
    await cs.load(); await cs.hello(); await cs.load();
    if (centre.list().length !== 1) return 'a re-read repeated an alert: ' + kinds();
    cs.timeline.ingest({ events: srv.env[0].hunt_events, serverNowMs: srv.env[0].hunt_server_now_ms }, 0);
    if (centre.list().length !== 1) return 'a re-sent event raised an alert again';
    await cs.flushResidue();
    /* A reload: a new account session over the same server, whose envelope carries the stored ids. */
    const acc2 = account(M, srv);
    const centre2 = M.AL.createAlertCenter(acc2);
    const cs2 = (await acc2.open(0)).session;
    if (centre2.list().length) return 'a reload repeated ' + centre2.list().map((a) => a.id).join(', ');
    /* The hero dies: the hunt ends `died` (CORE_MODEL.md §6). On screen, the death POPUP is its (death-popup.js,
       Tyler 2026-10-19), so no side line; off screen (another character viewed), ONE death alert says where. */
    srv.env[0].hunt.ended = true;
    srv.env[0].hunt.session = Object.assign({}, srv.env[0].hunt.session, { end_reason: 'died', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
    await cs2.load(); await cs2.load();
    /* (its System chat line alone, `log`: Tyler 2026-12-19, tests/fallen-hero.mjs) */
    if (centre2.list().some((a) => !a.log)) return 'the on-screen hero’s death also raised a side line: ' + JSON.stringify(centre2.list().map((a) => [a.kind, a.text]));
    for (const a of centre2.list()) centre2.dismiss(a.key);
    const told = cs2.record.residue.alerts.seen.filter((id) => id.startsWith('death:'));
    if (told.length !== 1) return 'the on-screen death was told as ' + JSON.stringify(told) + ', want its one id';
    srv.env[0].hunt.session_id = srv.env[0].hunt.session_id.replace(/.$/, (c) => (c === 'e' ? 'f' : 'e'));   // another hunt's death
    acc2.viewed = 1;   // another hero on screen
    await cs2.load(); await cs2.load();
    if (centre2.list().length !== 1 || centre2.list()[0].kind !== 'death' || !/^Tyler (died|was killed by .+) in The Sewer\. Back in town\.$/.test(centre2.list()[0].text)) return 'a death raised ' + JSON.stringify(centre2.list().map((a) => [a.kind, a.text]));
    srv.env[0].hunt.ended = false;
    srv.env[0].hunt.session = Object.assign({}, srv.env[0].hunt.session, { end_reason: null, ended_at: null, phase: 'hunting' });
    M.AL.setAlertShown(cs2, 'rare', false);
    cs2.timeline.ingest({ events: [{ id: 's1:99', type: 'rare_drop', atMs: 1760702399900, u: 1, item: 'cache_mosslight_glade' }] }, 0);
    if (centre2.list().length !== 1) return 'a kind switched off still raised an alert';
    M.AL.setAlertShown(cs2, 'rare', true);
    cs2.timeline.ingest({ events: [{ id: 's1:100', type: 'rare_drop', atMs: 1760702399950, u: 1, item: 'cache_mosslight_glade' }] }, 0);
    if (centre2.list().length !== 2) return 'a new rare drop id raised ' + (centre2.list().length - 1) + ' alert(s)';
    /* A Rare's own event raises no second line (piece-words.js tells it, and takes it back once opened), and an upgrade's line goes once no hero would put it on (outside play 2027-01-02). */
    cs2.timeline.ingest({ events: [{ id: 's1:110', type: 'rare_drop', atMs: 1760702399951, u: 1, item: 'steel_helm', piece: '00000000-0000-4000-8000-0000000000bb' }, { id: 's1:111', type: 'rare_drop', atMs: 1760702399952, u: 1, item: 'steel_helm' }] }, 0);
    if (centre2.list().length !== 2) return 'a Rare\'s own event, or plain gear nobody needs, raised a line';
    M.FW.judgeWith((id) => (id === 'steel_helm' ? { slot: 0, name: 'Tyler' } : null));
    cs2.timeline.ingest({ events: [{ id: 's1:112', type: 'rare_drop', atMs: 1760702399953, u: 1, item: 'steel_helm' }] }, 0);
    const up = centre2.list().length; M.FW.judgeWith(() => null); await cs2.load();
    if (up !== 3 || centre2.list().length !== 2) return 'an upgrade\'s line stood ' + up + ' while it was one, ' + centre2.list().length + ' once it was worn: want 3, 2';
    /* A party member's rare (the settle's rare_drop names its owner, u 2) is theirs: no alert for this hero. */
    cs2.timeline.ingest({ events: [{ id: 's1:101', type: 'rare_drop', atMs: 1760702399960, u: 2, item: 'cache_mosslight_glade' }] }, 0);
    if (centre2.list().length !== 2) return "a party member's rare drop raised an alert for this hero";
    /* A hero set to end its hunt on empty, out of the bread its bar eats (no restock targets: the Shop sells no supplies). */
    srv.env[0].hunt_settings = Object.assign({}, srv.env[0].hunt_settings, { on_empty: 'end', supply_source: 'mine',
      slots: [{ action: { type: 'consume', id: 'wheat_bread' } }].concat(Array(19).fill(null)) });
    delete srv.env[0].inventory.wheat_bread;
    await cs2.load(); await cs2.load();
    const low = centre2.list().filter((a) => a.kind === 'low');
    return (low.length === 1 && low[0].item === 'wheat_bread') || 'low supplies raised ' + low.length + ' alert(s)';
  });

  /* AL-3 THE SHAREABLE CARD (Tyler's super-rare drop moments): the hero's OWN rare alert carries Share and the
     card's facts; the card is the item (its icon at an integer scale), the hero, the hunt and the date, every
     colour a token; a party member's rare raises no line, so no Share for this hero; no other kind has a card. */
  await t('AL-3', async () => {
    const srv = fakeServer();
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const cs = (await acc.open(0)).session;
    const a = centre.list().find((x) => x.kind === 'rare');
    if (!a || a.share !== 'Share' || a.hero !== 'Tyler' || a.place !== M.PS.huntName('millrace_sewer') || a.at !== 1760702399800)
      return 'the own rare alert reads ' + JSON.stringify(a && { share: a.share, hero: a.hero, place: a.place, at: a.at });
    const f = M.SC.cardFacts(a);
    if (!f || f.name !== M.BITS.itemName('cache_mosslight_glade') || f.hero !== 'Tyler' || f.place !== a.place || f.date !== M.SC.cardDate(a.at) || !/\d{4}$/.test(f.date))
      return 'the card facts are ' + JSON.stringify(f);
    const lay = M.SC.cardLayout(f);
    const said = lay.steps.filter((s) => s.op === 'text').map((s) => s.text);
    for (const w of [f.name, 'Found by Tyler', 'in ' + f.place, f.date]) if (!said.includes(w)) return 'the card does not say ' + JSON.stringify(w) + ': ' + JSON.stringify(said);
    const icon = lay.steps.find((s) => s.op === 'icon');
    if (f.icon && (!icon || icon.size % M.SC.CARD.icon !== 0 || icon.size < M.SC.CARD.icon)) return 'the icon is drawn at ' + (icon && icon.size) + ' px, not an integer scale of ' + M.SC.CARD.icon;
    const nums = lay.steps.flatMap((s) => ['x', 'y', 'w', 'h', 'size'].filter((k) => k in s).map((k) => s[k]));
    if (nums.some((n) => !Number.isInteger(n))) return 'a card coordinate is not an integer: ' + JSON.stringify(nums);
    const colours = lay.steps.flatMap((s) => ['fill', 'stroke', 'family'].filter((k) => k in s).map((k) => s[k]));
    if (colours.some((c) => !/^--[a-z0-9-]+$/.test(c))) return 'the card names a colour that is not a token: ' + JSON.stringify(colours);
    if (M.SC.cardFacts(Object.assign({}, a, { kind: 'invite' })) || M.SC.cardFacts(Object.assign({}, a, { item: null }))) return 'a non-rare line has a card';
    const n = centre.list().length;
    cs.timeline.ingest({ events: [{ id: 's1:300', type: 'rare_drop', atMs: 1760702399990, u: 2, item: 'cache_mosslight_glade' }] }, 0);
    if (centre.list().length !== n || centre.list().some((x) => x.item === 'crown_shard')) return "a party member's rare raised a line (and its Share) for this hero";
    /* THE KILL THAT ENDS A PARTY HUNT (March play-through 2026-11-14: "Rare drop for Tankard: Duskwood Staff!", the staff Mender's):
       the ended hunt's section names no hero, so its unit is the one an earlier read of the same session named. A member's rare
       still raises nothing; the hero's own still raises its line. */
    srv.env[0].hunt.ended = true;
    srv.env[0].hunt.session = Object.assign({}, srv.env[0].hunt.session, { end_reason: 'boss_killed', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
    delete srv.env[0].hunt.hero;
    await cs.load();
    if (!cs.read('hunt') || cs.read('hunt').ended !== true || cs.read('hunt').hero) return 'the fixture did not end the hunt without a hero';
    cs.timeline.ingest({ events: [{ id: 's1:301', type: 'rare_drop', atMs: 1760702399995, u: 2, item: 'cache_mosslight_glade' }] }, 0);
    if (centre.list().some((x) => x.kind === 'rare' && x.item === 'crown_shard')) return "after the hunt ended, a party member's rare raised \"" + centre.list().find((x) => x.item === 'crown_shard').text + '" for this hero';
    cs.timeline.ingest({ events: [{ id: 's1:302', type: 'rare_drop', atMs: 1760702399996, u: 1, item: 'cache_mosslight_glade' }] }, 0);
    if (!centre.list().some((x) => x.kind === 'rare' && x.id.endsWith(':s1:302'))) return "after the hunt ended, the hero's own rare raised no line: " + JSON.stringify(centre.list().map((x) => x.id));
    /* A page whose first read is the ended hunt never learned the hero's unit: an owner it cannot prove raises nothing. */
    const acc2 = account(M, srv);
    const centre2 = M.AL.createAlertCenter(acc2);
    const cs2 = (await acc2.open(0)).session;
    const before = centre2.list().length;
    cs2.timeline.ingest({ events: [{ id: 's1:303', type: 'rare_drop', atMs: 1760702399997, u: 2, item: 'cache_mosslight_glade' }] }, 0);
    if (centre2.list().length !== before) return 'a page that never saw the hero\'s unit raised "' + centre2.list()[0].text + '" for a rare it cannot prove is this hero\'s';
    return true;
  });

  /* AL-3 (Tyler 2026-10-21): the use that empties the hero's own stack raises ONE line naming the slot that
     takes over, from the engine's `slot_dry` event in the server's timeline; another hero's event raises none. */
  await t('AL-3', async () => {
    const srv = fakeServer();
    srv.env[0].hunt_events = [];
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const cs = (await acc.open(0)).session;
    if (!cs) return 'the fixture character did not open';
    const me = M.HS.huntOf(cs).hero.unit;
    const base = centre.list().length;
    cs.timeline.ingest({ events: [{ id: 's1:301', type: 'slot_dry', atMs: 1760702399960, u: me + 1, item: 'cooked_shrimp', next: 'salted_shrimp', slot: 2 }] }, 0);
    if (centre.list().length !== base) return 'another hero\'s run-out raised an alert';
    cs.timeline.ingest({ events: [{ id: 's1:302', type: 'slot_dry', atMs: 1760702399970, u: me, item: 'cooked_shrimp', next: 'salted_shrimp', slot: 2 }] }, 0);
    const out = centre.list().filter((a) => a.id.startsWith('out:'));
    if (out.length !== 1 || !/’s Cooked Shrimp ran out: slot 2 \(Salted Shrimp\) takes over\.$/.test(out[0].text)) return 'the run-out alert read ' + JSON.stringify(out.map((a) => a.text));
    /* the new action bar numbers no slot (?ui=iron; hunting review H123) */
    const was = globalThis.document;
    /** @type {any} */ (globalThis).document = { documentElement: { getAttribute: () => 'iron' } };
    const iron = M.AL.runOutOf(cs, { type: 'slot_dry', key: 'k', u: me, item: 'cooked_shrimp', next: 'salted_shrimp', slot: 2 });
    if (was === undefined) delete /** @type {any} */ (globalThis).document; else globalThis.document = was;
    if (!iron || !/’s Cooked Shrimp ran out\. Salted Shrimp is used next\.$/.test(iron.text)) return 'on the new action bar the run-out reads ' + JSON.stringify(iron);
    cs.timeline.ingest({ events: [{ id: 's1:303', type: 'slot_dry', atMs: 1760702399980, u: me, item: 'thin_turnip_juice', next: null, slot: null }] }, 0);
    const none = M.AL.runOutOf(cs, { type: 'slot_dry', key: 'k', u: me, item: 'cooked_trout', next: null, slot: null });
    return (none && /Cooked Trout ran out, and no slot takes over/.test(none.text)) || 'with no takeover the line read ' + JSON.stringify(none);
  });

  /* AL-2 (Tyler 10-18, "Tester is out of Drink · Buy supplies" for a hero with no mana): a bar slot names
     ONE item (Tyler 2026-10-21); a hero with no mana pool is never warned about drinks; while the store pays
     per use there is no out-of-stock warning at all (HUNT_SCREEN_SPEC §3.4 rule 7). */
  await t('AL-2', async () => {
    const lows = async (edit) => {
      const srv = fakeServer();
      const e = srv.env[0];
      e.hunt.hero.falls = 0;
      e.hunt_events = [];
      edit(e);
      const acc = account(M, srv);
      const centre = M.AL.createAlertCenter(acc);
      if (!(await acc.open(0)).session) return null;
      return centre.list().filter((a) => a.kind === 'low').map((a) => a.text);
    };
    const kinds = (e, mode, food, drink) => {
      e.hunt_settings.on_empty = mode;
      e.hunt_settings.supply_source = 'mine';
      e.hunt_settings.slots = [{ action: { type: 'consume', id: 'cooked_shrimp' } }, { action: { type: 'consume', id: 'goldenroot_tea' } }].concat(Array(18).fill(null));
      for (const id of ['wheat_bread', 'cooked_shrimp']) if (!food) delete e.inventory[id];
      if (!drink) delete e.inventory.goldenroot_tea;
    };
    const a = await lows((e) => { kinds(e, 'switch', false, false); });
    if (!a || a.length) return 'with the store paying per use, an out-of-stock warning still fired: ' + JSON.stringify(a);
    const b = await lows((e) => { kinds(e, 'end', true, false); e.hunt.hero.mana_max = 0; e.hunt.hero.mana = 0; });
    if (!b || b.length) return 'a hero with no mana pool was warned about drinks: ' + JSON.stringify(b);
    const c = await lows((e) => kinds(e, 'end', true, true));
    if (!c || c.length) return 'a slot whose item is in the bag still read as out of stock: ' + JSON.stringify(c);
    const d = await lows((e) => kinds(e, 'end', false, true));
    if (!(d && d.length === 1 && / is out of Cooked Shrimp\.$/.test(d[0]))) return 'own stock with "end the hunt" and no food must warn once, in words: ' + JSON.stringify(d);
    /* Brannoc 10-22: Enter moves the food into the HUNT BAG, so the bag has none mid-hunt; the hunt bag's food is stock. */
    const h = await lows((e) => { kinds(e, 'end', false, true); e.hunt.session = { bag: [{ item: 'cooked_shrimp', left: 20, loaded: 20 }, { item: 'goldenroot_tea', left: 5, loaded: 5 }] }; });
    return (h && h.length === 0) || 'food in the hunt bag (none in the bag) still warned out of food: ' + JSON.stringify(h);
  });

  /* AL-3 AN END ALREADY SEEN IS OVER (party panel 2026-11-03): a death off screen raises a line, which goes once its popup was dismissed on the hero
     (the came-home line and its closed summary: death-popup.mjs DP-7, on a real page). */
  await t('AL-3', async () => {
    const srv2 = fakeServer();
    const d = srv2.env[0];
    d.hunt_events = [];
    d.hunt.ended = true;
    d.hunt.session = { end_reason: 'died', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' };
    const acc2 = account(M, srv2);
    acc2.viewed = 1;
    const centre2 = M.AL.createAlertCenter(acc2);
    const cs2 = (await acc2.open(0)).session;
    if (!cs2) return 'the second fixture character did not open';
    const died = () => centre2.list().filter((a) => a.kind === 'death').length;
    if (died() !== 1) return 'a death off screen raised ' + died() + ' line(s), want 1';
    const seen = (cs2.record.residue.alerts && cs2.record.residue.alerts.seen) || [];
    cs2.setResidue('alerts', { off: [], seen: seen.concat('died:' + d.hunt.session_id) });
    return died() === 0 || 'a dismissed death still stands in the alert lines';
  });

  /* AL-3 A NEW HUNT RETIRES THE LAST ONE'S END LINE (Brannoc 10-22: "has ended · Start again" stayed up into the next
     hunt): the ended line shows while the hunt is over, and goes once the server says another session is open. */
  await t('AL-3', async () => {
    const srv = fakeServer();
    const e = srv.env[0];
    e.hunt_events = [];
    e.hunt.ended = true;
    e.hunt.session = { end_reason: 'stamina', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' };
    /* the hero ON SCREEN gets its hunt summary instead, the one notice of a return (designer walk 2026-10-25 #5): no line */
    const accV = account(M, srv);
    accV.viewed = 0;   // the hero on screen
    const centreV = M.AL.createAlertCenter(accV);
    if (!(await accV.open(0)).session) return 'the fixture character did not open (viewed)';
    if (centreV.list().some((a) => a.kind === 'ended')) return 'the hero on screen raised an ended line over its own hunt summary';
    /* A RELOAD (QA2's Pellow 10-25): the first character opens before anything is viewed (viewed null); it becomes
       the hero on screen, so its unread ended line must stay quiet too. */
    const accR = account(M, srv);
    const centreR = M.AL.createAlertCenter(accR);
    if (!(await accR.open(0)).session) return 'the fixture character did not open (reload)';
    if (centreR.list().some((a) => a.kind === 'ended')) return 'after a reload the hero on screen raised an ended line over its own hunt summary';
    const acc = account(M, srv);
    acc.viewed = 1;   // another hero is on screen: this one is played unviewed
    const centre = M.AL.createAlertCenter(acc);
    const cs = (await acc.open(0)).session;
    if (!cs) return 'the fixture character did not open';
    const ended = () => centre.list().filter((a) => a.kind === 'ended').length;
    if (ended() !== 1) return 'the ended hunt raised ' + ended() + ' ended line(s), want 1';
    await cs.load();
    if (ended() !== 1) return 'a re-read of the same ended hunt dropped its line';
    e.hunt.ended = false;
    e.hunt.session_id = '5d1c0f2e-0000-4000-8000-000000000099';
    e.hunt.session = { end_reason: null, ended_at: null, phase: 'hunting' };
    await cs.load();
    return ended() === 0 || 'the last hunt\'s "Start again" line stayed up in the next hunt';
  });

  await t('AL-PARTY', async () => {
    const X = '11111111-0000-4000-8000-0000000000a7', SID = '22222222-0000-4000-8000-0000000000a7';
    const at = (slot, id) => ({ slot, status: 'ready', restarts: [], read: (k) => (k === 'party' && id ? { id, hunt: 'mill_cellar', max: 4, leader_seat: 0, self_seat: slot,
      members: [0, 1, 2].map((seat) => ({ seat, name: 'H' + seat, weapon: 'sword', hunting: false })) } : undefined),
    restartHunt(session) { this.restarts.push(session); return Promise.resolve({ ok: true }); } });
    const press = async (heroes, viewed, alert) => {
      const went = [], gone = [];
      const ctx = { character: heroes[viewed], account: { characters: () => heroes, character: (s) => heroes.find((h) => h.slot === s) }, peers: () => heroes, goTo: (slot, win) => went.push(slot + ':' + win),
        alerts: { list: () => [alert], dismiss: (k) => gone.push(k), mark: () => {} } };
      const keep = M.WA.renderAlerts.patch;
      M.WA.renderAlerts.patch = () => {};   // the press's own repaint (this fake has no page)
      try { await M.WA.renderAlerts.act(ctx, {}, 'alert-do', { type: 'click' }, { getAttribute: () => alert.key }); } finally { M.WA.renderAlerts.patch = keep; }
      return [went.join(), gone.length, heroes.map((h) => h.restarts.length).join('')].join(' | ');
    };
    const line = { key: 'k', kind: 'party', action: 'party', slot: 1, session: null }, ended = { key: 'k', kind: 'ended', action: 'restart', slot: 1, session: SID };
    const got = [await press([at(0, X), at(1, X), at(2, null)], 0, line), await press([at(0, X), at(1, X), at(2, null)], 2, line),
      await press([at(0, X), at(1, X), at(2, null)], 0, ended), await press([at(0, X), at(1, null), at(2, null)], 0, ended)];
    const want = ['0:hunt-party | 1 | 000', '1:hunt-party | 1 | 000', '1:hunt-summary | 1 | 000', ' | 1 | 010'];
    return JSON.stringify(got) === JSON.stringify(want) || 'the presses did ' + JSON.stringify(got) + ', want ' + JSON.stringify(want);
  });

  /* AL-RUN (qa-mid-1211 c: four knocked-out heroes off screen each showed an off "Hunt summary" and no reason). A run's end line (the Tower's,
     the Catacombs': alerts.js gives it no session to restart) is that hero's Hunt Summary, on, alone or in a party, and its press opens it;
     a hunt's own end line for a lone hero is still Start again. Off only while a press is in flight. */
  await t('AL-RUN', async () => {
    const X = '11111111-0000-4000-8000-0000000000b7', SID = '22222222-0000-4000-8000-0000000000b7';
    const at = (slot, id) => ({ slot, status: 'ready', restarts: [], read: (k) => (k === 'party' && id ? { id, hunt: 'the_burning_tower', max: 4, leader_seat: 0, self_seat: slot,
      members: [0, 1].map((seat) => ({ seat, name: 'H' + seat, weapon: 'sword', hunting: false })) } : undefined),
    restartHunt(session) { this.restarts.push(session); return Promise.resolve({ ok: true }); } });
    const run = { key: 'k', kind: 'ended', action: 'restart', button: 'Start again', slot: 1, session: null, text: 'H1: knocked out in the Burning Tower' };
    const own = Object.assign({}, run, { session: SID, text: 'H1: hunt ended' });
    const door = (heroes, a) => { const d = M.WA.alertDoor({ peers: () => heroes }, a, false); return d.words + (d.off ? ' (off)' : ''); };
    const press = async (heroes, alert) => {
      const went = [];
      const ctx = { character: heroes[0], account: { characters: () => heroes, character: (s) => heroes.find((h) => h.slot === s) }, peers: () => heroes, goTo: (slot, win) => went.push(slot + ':' + win),
        alerts: { list: () => [alert], dismiss: () => {}, mark: () => {} } };
      const keep = M.WA.renderAlerts.patch;
      M.WA.renderAlerts.patch = () => {};
      try { await M.WA.renderAlerts.act(ctx, {}, 'alert-do', { type: 'click' }, { getAttribute: () => alert.key }); } finally { M.WA.renderAlerts.patch = keep; }
      return went.join() + ' | ' + heroes.map((h) => h.restarts.length).join('');
    };
    const party = () => [at(0, X), at(1, X)], alone = () => [at(0, null), at(1, null)];
    const got = [door(party(), run), door(alone(), run), door(alone(), own), door(party(), Object.assign({}, run, { pending: true })),
      await press(party(), run), await press(alone(), run)];
    const want = ['Hunt Summary', 'Hunt Summary', 'Start again', 'Sending… (off)', '1:hunt-summary | 00', '1:hunt-summary | 00'];
    return JSON.stringify(got) === JSON.stringify(want) || 'a run\'s end line reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want);
  });

  /* AL-MERGE (QA pass 16: four heroes earning the Warden at once stood four title lines over the fight). A kind that merges (data/alerts.js `merge`)
     stands as ONE line for every hero it names: its close closes all of them, its press opens the hero on screen's Titles when it is one of them,
     and another kind's line beside it stays its own. */
  await t('AL-MERGE', async () => {
    const heroes = [0, 1, 2, 3].map((slot) => ({ slot, read: () => undefined }));
    const titles = heroes.map((h) => ({ key: 'title:warden:' + h.slot, kind: 'title', action: 'titles', button: 'Open Titles', slot: h.slot, session: null, text: 'New title for H' + h.slot }));
    const other = { key: 'k-other', kind: 'work', action: 'bag', button: 'Open Inventory', slot: 1, session: null, text: 'Job done' };
    const press = async (act, viewed) => {
      const gone = [], tabs = [], went = [];
      const ctx = { character: heroes[viewed], account: { characters: () => heroes, character: (s) => heroes.find((h) => h.slot === s) }, peers: () => heroes, goTo: (slot, win) => went.push(slot + ':' + win),
        wm: { openTab: (w, tab) => tabs.push(w + ':' + tab) }, alerts: { list: () => titles.concat(other), dismiss: (k) => gone.push(k), mark: () => {} } };
      const keep = M.WA.renderAlerts.patch;
      M.WA.renderAlerts.patch = () => {};
      try { await M.WA.renderAlerts.act(ctx, {}, act, { type: 'click' }, { getAttribute: () => titles[0].key }); } finally { M.WA.renderAlerts.patch = keep; }
      return [gone.length, tabs.join(), went.join()].join(' | ');
    };
    const got = [await press('alert-x', 0), await press('alert-do', 2)];
    const want = ['4 |  | ', '4 | character:titles | '];
    if (M.PT.t('heroes.title_ready_heroes', { count: 4 }) !== '4 heroes earned new titles.') return 'the merged line reads ' + M.PT.t('heroes.title_ready_heroes', { count: 4 });
    return JSON.stringify(got) === JSON.stringify(want) || 'the merged title line did ' + JSON.stringify(got) + ', want ' + JSON.stringify(want);
  });

  /* AL-MERGE-FADE (town review 2026-12-23 T125: "Tamsin paid 18,800 gp to 4 heroes" read "9,400 gp to 2 heroes" half a minute later). In the new
     interface the lines shown as one leave with the newest of them; today's leave one by one. */
  await t('AL-MERGE-FADE', async () => {
    const doc = globalThis.document, later = globalThis.setTimeout, play = async (iron) => {
      const heroes = [0, 1].map((slot) => ({ slot, status: 'open', read: () => undefined, record: { residue: {} }, subscribe: () => () => {}, setResidue: () => true }));
      const centre = M.AL.createAlertCenter({ viewed: 0, characters: () => heroes, character: (n) => heroes[n], subscribe: () => () => {} }), due = [], left = () => centre.list().length;
      globalThis.document = /** @type {any} */ ({ documentElement: { getAttribute: (k) => (k === 'data-ui' && iron ? 'iron' : null) } });
      try {
        for (const cs of heroes) {
          globalThis.setTimeout = /** @type {any} */ ((fn) => { due.push(fn); return null; });
          try { centre.say(cs, { id: 'tally:' + cs.slot, kind: 'tally', session: null, transient: true, gold: 4700, text: 'Tamsin paid H' + cs.slot }); } finally { globalThis.setTimeout = later; }
          await new Promise((r) => { later(r, 5); });
        }
        const at = [left()];
        for (const fn of due) { fn(); at.push(left()); }
        return at.join('');
      } finally { if (doc === undefined) delete globalThis.document; else globalThis.document = doc; }
    };
    const got = [await play(true), await play(false)].join();
    return got === '220,210' || 'two merged lines left as ' + got + ', want 220 (together) and today\'s 210';
  });

  /* AL-TALLY-ONE (live audit 2026-12-07): the party's tally card for three own recruits stood as three stacked toasts, each its own Take.
     It is ONE line, and its Take answers each hero's card. */
  await t('AL-TALLY-ONE', async () => {
    const heroes = [0, 1, 2].map((slot) => ({ slot, read: () => undefined }));
    const asks = heroes.map((h, i) => ({ key: 'tallyask:a' + i, kind: 'tallyask', action: 'tallytake', button: 'Take', slot: h.slot, session: null, ask: '00000000-0000-4000-8000-00000000000' + i, take: 'sewer_rat_king|Bram', hero: 'Hero ' + i, why: '', words: { who: 'Bram', task: 'the Rat King' }, text: 'Bram took the Rat King' }));
    const marked = new Set();
    const ctx = { character: heroes[0], account: { characters: () => heroes }, peers: () => heroes, wm: {},
      alerts: { list: () => asks, dismiss: () => {}, mark: (k, on) => { if (on) marked.add(k); } } };
    const keep = M.WA.renderAlerts.patch;
    M.WA.renderAlerts.patch = () => {};
    try { await M.WA.renderAlerts.act(ctx, {}, 'alert-do', { type: 'click' }, { getAttribute: () => asks[0].key }); } finally { M.WA.renderAlerts.patch = keep; }
    return marked.size === 3 || 'the one Take answered ' + marked.size + ' of 3 heroes\' cards';
  });

  /* AL-TALLY-NAMES (live audit 2026-12-07): "Bram Oakley took the Rat King in The Sewer. Take it too? (Pick an armor weight first)" on each
     recruit's toast, no hero named. One take's cards are ONE line listing the heroes, a reason names its hero once; a card for ANOTHER take
     stays its own line (its Take is another choice). The reason here is a full tally: since 1203-tally-own-take.sql the server picks the
     armor weight, so a card no longer says to pick one. */
  await t('AL-TALLY-NAMES', async () => {
    const id = (n) => '00000000-0000-4000-8000-00000000010' + n;
    const card = (n, task, reason) => ({ id: id(n), task, hunt: null, from: 'Bram Oakley', reason, at: null });
    const hero = (slot, name, asks) => { const sec = { follow: false, asks }; return { slot, read: (k) => (k === 'name' ? name : k === 'tally_party' ? sec : undefined) }; };
    const heroes = [hero(0, 'Alma', [card(0, 'sewer_rat_king')]), hero(1, 'Cole', [card(1, 'sewer_rat_king', 'tally_full'), card(2, 'cellar_giant_rats', 'tally_full')])];
    const lines = heroes.flatMap((cs) => M.TA.tallyAskLines(cs).map((l) => ({ ...l, key: l.id, slot: cs.slot, action: 'tallytake', button: 'Take' })));
    const ctx = { character: heroes[0], account: { characters: () => heroes }, peers: () => heroes, wm: {}, alerts: { list: () => lines } };
    const shown = M.WA.shownAlerts(ctx).filter((a) => a.kind === 'tallyask');
    const one = shown.find((a) => (a.keys || []).length === 2), why = M.IW.refusalWords('tally_full');
    if (shown.length !== 2 || !one) return 'one take\'s cards and another take\'s should be 2 lines, got ' + JSON.stringify(shown.map((a) => a.text));
    const n = one.text.split(why).length - 1;
    return (one.text.includes('Alma') && one.text.includes('Cole can\'t accept it yet. ' + why) && n === 1) || 'the merged line said ' + JSON.stringify(one.text);
  });

  /* AL-TALLY-WEIGHT (QA mid 12-11; game-designer 2026-12-11, 1203-tally-own-take.sql): three recruits who never met Tamsin had no armor weight,
     and the party's card read "Take it too? Brask, Tobin, Mirela (Brask, Tobin, Mirela: Pick an armor weight first)". THE SERVER PICKS THE
     WEIGHT a take goes in (the one worn most, else the role's) and keeps it, so a card carries no weight reason and its Take sends the answer
     alone: one hr_tally_ask_answer a hero, never hr_tally_set. A reason that holds back every hero listed names none of them again, and a
     refusal the line already says is not said twice. */
  await t('AL-TALLY-WEIGHT', async () => {
    const id = (n) => '00000000-0000-4000-8000-00000000030' + n;
    const hero = (slot, name, reason) => {
      const sec = { follow: false, asks: [{ id: id(slot), task: 'sewer_rat_king', hunt: null, from: 'Corwen', reason: reason || null, at: null }] };
      const tally = { per_day: 6, held_max: 3, paid_today: 0, held: [], weight: null, order: [], recent: [] };
      return { slot, read: (k) => (k === 'name' ? name : k === 'tally_party' ? sec : k === 'tally' ? tally : k === 'equipment' ? {} : undefined) };
    };
    const why = M.IW.refusalWords('tally_full');
    /* the alert centre's own order (src/shell/alerts.js fire): the kind's defaults, then the line's fields over them */
    const lineOf = (heroes) => {
      const lines = heroes.flatMap((cs) => M.TA.tallyAskLines(cs).map((l) => ({ key: l.id, slot: cs.slot, action: 'tallytake', button: 'Take', ...l })));
      return { lines, shown: M.WA.shownAlerts({ character: heroes[0], peers: () => heroes, wm: {}, alerts: { list: () => lines } }).filter((a) => a.kind === 'tallyask') };
    };
    const party = [hero(0, 'Brask'), hero(1, 'Tobin'), hero(2, 'Mirela'), hero(3, 'Wren', 'tally_full')];
    const { lines, shown } = lineOf(party);
    const one = shown.length === 1 ? shown[0] : null;
    if (!one) return 'one take\'s cards should be one line, got ' + JSON.stringify(shown.map((a) => a.text));
    const said = (name) => one.text.split(name).length - 1;
    if (said('Brask') !== 1 || said('Tobin') !== 1 || said('Mirela') !== 1 || said('Wren') !== 2 || !one.text.includes('Wren can\'t accept it yet. ' + why)
        || said(why) !== 1 || one.text.includes(M.IW.refusalWords('weight_needed'))) return 'the line said ' + JSON.stringify(one.text) + ' (want the full tally\'s reason for Wren alone, and no weight)';
    const both = lineOf([hero(5, 'Vale', 'tally_full'), hero(6, 'Wren', 'tally_full')]).shown[0];
    if (!both || both.text.split('Wren').length - 1 !== 1 || !both.text.endsWith('(' + why + ')')) return 'a reason for every hero listed said ' + JSON.stringify(both && both.text);
    if (M.IW.withNote(one.text, why) !== one.text || M.IW.withNote('A', 'B') !== 'A B' || M.IW.withNote('A', '') !== 'A') return 'a refusal the line already says is said again: ' + M.IW.withNote(one.text, why);
    const calls = [];
    const account = { server: { rpc: async (name, args) => { calls.push(name.replace('hr_tally_', '') + ':' + args.p_slot + (name === 'hr_tally_set' ? ':' + args.p_weight : '')); return { ok: true, body: { ok: true } }; } }, characters: () => party };
    const ctx = { character: party[0], account, peers: () => party, wm: {}, alerts: { list: () => lines, dismiss: () => {}, mark: () => {} } };
    const keep = M.WA.renderAlerts.patch;
    M.WA.renderAlerts.patch = () => {};
    try { await M.WA.renderAlerts.act(ctx, {}, 'alert-do', { type: 'click' }, { getAttribute: () => one.key }); } finally { M.WA.renderAlerts.patch = keep; }
    /* Wren's full tally holds her card (AL-TALLY-HELD): the Take answers the three free to take it, and hers stays, saying why */
    const want = 'ask_answer:0,ask_answer:1,ask_answer:2';
    return calls.join() === want || 'the card\'s Take sent ' + calls.join() + ', want ' + want + ' (the answer alone: the server picks the weight; never Wren\'s, held)';
  });

  /* AL-TALLY-HELD (QA phone 2026-12-11, lane/qa-phone-1211): a party of four hunted The Sewer; the leader left and took Gray Wolf Pups at
     Tamsin's board, and the card for the three still hunting read "... Should Fenn, Liss and Tobin take it too? (Tamsin's board is in town)"
     and still offered Take: a press was refused tally_in_town, and the line already said those words, so nothing changed. A card's reason is
     the server's NOW (1203 hr_tally_party_view): while it holds back every hero the line lists, the Take is HELD (off) and a press sends
     nothing (No thanks still answers each); a Take answers only the heroes free to take it; a card follows the server back to town; and a
     refusal of any hero on the line is said on it. */
  await t('AL-TALLY-HELD', async () => {
    const id = (n) => '00000000-0000-4000-8000-00000000050' + n;
    const card = (n, reason) => ({ id: id(n), task: 'sewer_rat_king', hunt: null, from: 'Wrenna', reason, at: null, own: false });
    const hero = (slot, name, reason) => { const sec = { follow: false, asks: [card(slot, reason)] }; return { slot, read: (k) => (k === 'name' ? name : k === 'tally_party' ? sec : undefined) }; };
    const why = M.IW.refusalWords('tally_in_town'), full = M.IW.refusalWords('tally_full');
    const calls = [];
    let answer = { ok: true, status: 200, body: { ok: true } };
    /* the alert centre's own order (src/shell/alerts.js fire): the kind's defaults, then the line's fields over them */
    const ctxOf = (heroes) => {
      const lines = heroes.flatMap((cs) => M.TA.tallyAskLines(cs).map((l) => ({ key: l.id, slot: cs.slot, action: 'tallytake', button: 'Take', decline: 'No thanks', msg: '', pending: false, ...l })));
      const dom = fakeDom();
      const account = { server: { rpc: async (name, args) => { calls.push(name.replace('hr_tally_', '') + ':' + args.p_slot + ':' + args.p_take); return answer; } }, characters: () => heroes };
      return { character: heroes[0], account, peers: () => heroes, wm: {}, doc: dom.doc, glyphs: {}, dom,
        alerts: { list: () => lines, dismiss: () => {}, mark: (k, p, m) => { const a = lines.find((x) => x.key === k); if (a) { a.pending = p; a.msg = m || ''; } } } };
    };
    const lineOf = (ctx) => M.WA.shownAlerts(ctx).filter((a) => a.kind === 'tallyask');
    /* the line as painted: its words (with a refusal's note) and its Take */
    const painted = (ctx) => {
      M.WA.renderAlerts.patch(ctx.dom.el, ctx);
      const li = ctx.dom.el.querySelector('.hw-alert-list').kids[0];
      const go = li && li.querySelector('.hw-alert-do');
      return li ? { text: li.querySelector('.hw-alert-text').textContent, take: go.textContent, off: go.disabled === true, hidden: go.hidden === true } : null;
    };
    const press = async (ctx, act, a) => {
      const from = calls.length;
      await M.WA.renderAlerts.act(ctx, ctx.dom.el, act, { type: 'click' }, { getAttribute: () => a.key });
      return calls.slice(from).join();
    };
    /* the QA's three, hunting: one line, held, saying why once; a press of Take sends nothing; No thanks answers each */
    const hunting = ctxOf([hero(1, 'Fenn', 'tally_in_town'), hero(2, 'Liss', 'tally_in_town'), hero(3, 'Tobin', 'tally_in_town')]);
    const [three] = lineOf(hunting), seen = painted(hunting);
    if (!three || lineOf(hunting).length !== 1 || !three.held || three.text.split(why).length !== 2 || !three.text.includes('Fenn, Liss and Tobin')) return 'the hunting heroes\' line reads ' + JSON.stringify(three);
    if (!seen || !seen.off || seen.hidden || seen.take !== 'Take' || seen.text !== three.text) return 'the held line is painted ' + JSON.stringify(seen) + ' (want Take shown and off, the line saying why)';
    const did = await press(hunting, 'alert-do', three);
    if (did) return 'a press of a held Take sent ' + did;
    const no = await press(hunting, 'alert-no', three);
    if (no !== 'ask_answer:1:false,ask_answer:2:false,ask_answer:3:false') return 'the held line\'s No thanks sent ' + no;
    /* one hunting, one in town: the line's Take is on, and answers only the hero free to take it; the hunting hero's card stays */
    const mixed = ctxOf([hero(1, 'Fenn', 'tally_in_town'), hero(4, 'Ada', null)]);
    const [both] = lineOf(mixed), shown = painted(mixed);
    if (!both || both.held || !shown || shown.off) return 'a line with a hero free to take it is held: ' + JSON.stringify({ held: both && both.held, shown });
    const go = await press(mixed, 'alert-do', both);
    if (go !== 'ask_answer:4:true') return 'the Take of Fenn (hunting) and Ada (in town) sent ' + go + ', want Ada\'s alone';
    /* a refusal the read did not see (Ada's tally filled since) is said on the one line, whichever hero it was */
    answer = { ok: true, status: 200, body: { ok: false, error: 'tally_full' } };
    const raced = ctxOf([hero(1, 'Fenn', 'tally_in_town'), hero(4, 'Ada', null)]);
    await press(raced, 'alert-do', lineOf(raced)[0]);
    const said = painted(raced);
    if (!said || !said.text.endsWith(' ' + full)) return 'Ada\'s refusal is silent on the line: ' + JSON.stringify(said);
    /* ...and the QA's own press, a lone card the read had no reason for, refused tally_in_town, says why */
    answer = { ok: true, status: 200, body: { ok: false, error: 'tally_in_town' } };
    const lone = ctxOf([hero(5, 'Liss', null)]);
    const before = lineOf(lone)[0].text;
    await press(lone, 'alert-do', lineOf(lone)[0]);
    const after = painted(lone);
    if (!after || after.text !== before + ' ' + why) return 'a refused Take reads ' + JSON.stringify(after && after.text) + ', want the line and why';
    answer = { ok: true, status: 200, body: { ok: true } };
    /* the alert centre follows the server: held while hunting, free once the read says the hero is back in town */
    const srv = fakeServer();
    srv.env[0].tally_party = { follow: false, asks: [card(0, 'tally_in_town')] };
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const cs = (await acc.open(0)).session;
    if (!cs) return 'the fixture character did not open';
    const live = () => centre.list().find((a) => a.kind === 'tallyask');
    if (!live() || !live().held || !live().text.includes(why)) return 'the hunting hero\'s card reads ' + JSON.stringify(live() && { held: live().held, text: live().text });
    srv.env[0].tally_party = { follow: false, asks: [card(0, null)] };
    await cs.load();
    return (live() && !live().held && !live().text.includes(why)) || 'back in town the card still reads ' + JSON.stringify(live() && { held: live().held, text: live().text });
  });

  /* AL-TALLY-OWN (game-designer 2026-12-11, 1203-tally-own-take.sql): one of the player's own heroes took the task, and these heroes could not
     take it yet. That is no card but a STANDING TAKE: the line says when it lands ("Corwen took the Rat King. Mirela and Brask on
     the next hunt.", "... Tobin will get it when a task slot is free."), ONE line for the heroes it waits for in the same words, with No thanks only:
     no Take (the server lands it by itself, so a press of the line sends nothing) and no "Auto-accept the party leader's choices" box. Its No
     thanks answers each hero's row. Another account's card for the same task stays its own line, with its Take and its box. */
  await t('AL-TALLY-OWN', async () => {
    const id = (n) => '00000000-0000-4000-8000-00000000040' + n;
    const row = (n, reason, own) => ({ id: id(n), task: 'sewer_rat_king', hunt: null, from: 'Corwen', reason, at: null, own });
    const hero = (slot, name, asks) => { const sec = { follow: false, asks }; return { slot, read: (k) => (k === 'name' ? name : k === 'tally_party' ? sec : undefined) }; };
    const heroes = [hero(1, 'Mirela', [row(1, 'tally_in_town', true)]), hero(2, 'Brask', [row(2, null, true)]), hero(3, 'Tobin', [row(3, 'tally_full', true)]),
      hero(4, 'Ada', [row(4, null, false)])];
    const lines = heroes.flatMap((cs) => M.TA.tallyAskLines(cs).map((l) => ({ key: l.id, slot: cs.slot, action: 'tallytake', button: 'Take', ...l })));
    const calls = [];
    const account = { server: { rpc: async (name, args) => { calls.push(name.replace('hr_tally_', '') + ':' + args.p_slot + ':' + args.p_take); return { ok: true, body: { ok: true } }; } }, characters: () => heroes };
    const ctx = { character: heroes[0], account, peers: () => heroes, wm: {}, alerts: { list: () => lines, dismiss: () => {}, mark: () => {} } };
    const shown = M.WA.shownAlerts(ctx).filter((a) => a.kind === 'tallyask');
    const task = lines[0] && lines[0].words ? lines[0].words.task : '';
    const wait = shown.find((a) => a.text === M.PT.t('tally.own_wait', { who: 'Corwen', task, heroes: 'Mirela and Brask' }));
    const full = shown.find((a) => a.text === M.PT.t('tally.own_full', { who: 'Corwen', task, heroes: 'Tobin' }));
    const card = shown.find((a) => a.slot === 4);
    if (shown.length !== 3 || !wait || !full || !card) return 'want a waiting line for Mirela and Brask, a full one for Tobin and Ada\'s card, got ' + JSON.stringify(shown.map((a) => a.text));
    if (!wait.text.endsWith('. Mirela and Brask will get it on the next hunt.') || !full.text.endsWith('. Tobin will get it when a task slot is free.') || !wait.text.startsWith('Corwen accepted '))
      return 'the standing takes read ' + JSON.stringify([wait.text, full.text]);
    if (wait.button !== '' || full.button !== '' || card.button !== 'Take') return 'the Take reads ' + JSON.stringify([wait.button, full.button, card.button]) + ' (want none on a standing take, Take on the card)';
    if (M.WA.followBox(ctx, wait).shown || M.WA.followBox(ctx, full).shown || !M.WA.followBox(ctx, card).shown) return 'the auto-accept box stands on a standing take, or not on the card';
    const press = async (act, a) => {
      const from = calls.length, keep = M.WA.renderAlerts.patch;
      M.WA.renderAlerts.patch = () => {};
      try { await M.WA.renderAlerts.act(ctx, {}, act, { type: 'click' }, { getAttribute: () => a.key }); } finally { M.WA.renderAlerts.patch = keep; }
      return calls.slice(from).join();
    };
    const did = await press('alert-do', wait);
    if (did) return 'a press of a standing take sent ' + did;
    const no = await press('alert-no', wait);
    return no === 'ask_answer:1:false,ask_answer:2:false' || 'a standing take\'s No thanks sent ' + no + ', want ask_answer:1:false,ask_answer:2:false';
  });

  /* UI-NAMES (QA pass 16: a reader heard every seat as "Party leader", and "Not in a party" beside them): the crown is the leader's seat's alone to a
     reader as to the eye (the others carry `hidden`, not a style alone), and the empty line is hidden while seats stand. */
  await t('UI-NAMES', async () => {
    const srv = fakeServer();
    srv.env[0].party = andyParty({ hunting: false });
    const acc = account(M, srv);
    const cs = (await acc.open(0)).session;
    if (!cs) return 'the fixture character did not open';
    const dom = fakeDom();
    M.PP.renderPartyPanel.patch(dom.el, { character: cs, account: acc, doc: dom.doc, glyphs: {} });
    const rows = dom.el.querySelector('.hp-members').kids;
    if (rows.length < 2) return 'CONTROL: the panel holds ' + rows.length + ' seats';
    const crowns = rows.filter((r) => !r.querySelector('.hp-lead').hidden).length;
    const empty = dom.el.querySelector('.hp-party .hh-empty');
    return (crowns === 1 && empty.hidden === true) || 'with ' + rows.length + ' seats a reader finds ' + crowns + ' crowns and "Not in a party" ' + (empty.hidden ? 'hidden' : 'said');
  });

  await t('PI-1', async () => {
    const srv = fakeServer();
    const cs = new M.C.CharacterSession({ slot: 1, uid: UID, server: srv, ...timers });
    await cs.load();
    const P = '11111111-0000-4000-8000-00000000000a';
    const ALLOWED = new Set(['p_slot', 'p_hunt', 'p_seat', 'p_name', 'p_invite', 'p_session', 'p_idem']);
    const verbs = [['leaveParty', []], ['kickSeat', [2]], ['inviteByName', ['Mira']],
      ['answerInvite', [P, true]], ['answerInvite', [P, false]], ['restartHunt', [P]]];
    /* createParty and the 2-arg startPartyHunt are gone (2026-10-29-party-create-retired.sql): a party is made by an invite. */
    if (typeof cs.createParty === 'function' || typeof cs.startPartyHunt === 'function') return 'CharacterSession still carries createParty / startPartyHunt';
    /* THE RECORD AS THE ASK LEAVES (v0.2.141 run 44476966121: A20's one re-read after a refusal replaces the record, so the record after the
       answer can no longer tell a record the verb wrote BEFORE the server from the re-read's): the record is read the moment the party rpc
       goes, and must still be the one the verb was pressed on. */
    let atAsk = null;
    srv.onRpc = (name) => { if (atAsk === null && PARTY_RPCS.includes(name)) atAsk = cs.record; };
    for (const [verb, args] of verbs) {
      srv.calls.length = 0;
      srv.reply = { ok: false, error: 'not_leader' };
      const rec = cs.record;
      atAsk = null;
      const r = await cs[verb](...args);
      if (atAsk !== rec) return verb + ' changed the record before the server answered';
      if (r.ok || r.error !== 'not_leader') return verb + ' did not pass the refusal through: ' + JSON.stringify(r);
      /* the one rpc, then at most ONE re-read: a refusal means the screen was behind (the full-game sweep's A20), bounded by read-gate.js */
      const names = srv.calls.map((c) => c[0]);
      if (!PARTY_RPCS.includes(names[0]) || names.length > 2 || names.slice(1).some((n) => n !== 'hr_load')) return verb + ' sent ' + JSON.stringify(names);
      const extra = Object.keys(srv.calls[0][1]).filter((k) => !ALLOWED.has(k));
      if (extra.length) return verb + ' sent field(s) ' + extra.join(', ');
      if (srv.calls[0][1].p_slot !== 1) return verb + ' named slot ' + srv.calls[0][1].p_slot;
      if (cs.record.version < rec.version) return verb + ' rolled the record back on a refusal';
      srv.calls.length = 0;
      srv.reply = { ok: true, party: { id: P, seats: [] } };
      const v = cs.record.version, pressed = cs.record;
      atAsk = null;
      await cs[verb](...args);
      if (atAsk !== pressed) return verb + ' changed the record before the server said ok';
      if (srv.calls.map((c) => c[0]).join() !== srv.calls[0][0] + ',hr_load') return verb + ' answered ok without the one re-read: ' + srv.calls.map((c) => c[0]).join();
      if (!(cs.record.version > v)) return verb + ' left the record unread';
    }
    srv.calls.length = 0;
    const bad = [await cs.kickSeat(-1), await cs.inviteByName(' '), await cs.restartHunt(null)];
    if (bad.some((r) => r.ok) || srv.calls.length) return 'a malformed party intent was sent: ' + JSON.stringify(srv.calls);
    /* No party finder (1059-no-party-finder.sql): the session has no finder read and no Join by id. */
    return (typeof cs.findParties === 'undefined' && typeof cs.joinParty === 'undefined') || 'the session still carries a finder verb';
  });

  /* PR-3 (Tyler 10-19): a party in TOWN (no instance: every unit null) is still listed, by seat, with
     who leads and who this is: the Party panel shows the party wherever it is, never "Not in a hunt." */
  await t('PR-3', async () => {
    const party = { id: '11111111-0000-4000-8000-00000000000b', hunt: 'mill_cellar', max: 2, open: true, self: null, leader: null, self_seat: 1, leader_seat: 0,
      members: [{ seat: 0, unit: null, name: 'Tyler', level: 5, weapon: 'sword', hp: 190, hp_max: 190, mana: null, mana_max: 140 },
                { seat: 1, unit: null, name: 'Tyler II', level: 3, weapon: 'staff', hp: 170, hp_max: 170, mana: null, mana_max: 120 }] };
    const p = M.HS.partyOf({ read: (k) => (k === 'party' ? party : undefined) });
    if (!p || p.members.length !== 2) return 'a party in town lists ' + (p ? p.members.length : 'no') + ' member(s), want 2';
    if (p.selfSeat !== 1 || p.leaderSeat !== 0 || p.members.some((m) => m.unit !== null)) return 'the town party lost its seats: ' + JSON.stringify(p);
    return true;
  });

  await t('PI-2', async () => {
    const srv = fakeServer();
    const acc = account(M, srv);
    const c0 = (await acc.open(0)).session;
    const c1 = (await acc.open(1)).session;
    if (!c0 || !c1) return 'the fixture characters did not open';
    const ALLOWED = new Set(['p_slot', 'p_hunt', 'p_other_slot', 'p_idem']);
    srv.calls.length = 0;
    const bad = [await M.PI.startPartyHunt(acc, c0, 'Bad Hunt!'), await M.PI.inviteOwn(acc, c0, 0), await M.PI.inviteOwn(acc, c0, 9), await M.PI.inviteOwn(acc, c0, 1.5)];
    if (bad.some((r) => r.ok) || srv.calls.length) return 'a malformed party intent was sent: ' + JSON.stringify(srv.calls);
    /* Start waits for everyone: the refusal names the seat, in words, and re-reads the asking hero ONCE, nobody else (A20). */
    srv.reply = { ok: false, error: 'not_ready', seats: [{ seat: 1, name: 'Mira', error: 'away' }] };
    const rec = c0.record;
    const r = await M.PI.startPartyHunt(acc, c0, 'millrace_sewer');
    const reread = srv.calls.slice(1).map((c) => c[0] + ':' + c[1].p_slot).join();
    if (r.ok || r.error !== 'not_ready' || reread !== 'hr_load:0' || c0.record.version < rec.version) return 'a refused start answered ' + JSON.stringify(r) + ' after ' + JSON.stringify(srv.calls.map((c) => c[0] + ':' + c[1].p_slot));
    const a = srv.calls[0][1];
    if (srv.calls[0][0] !== 'hr_hunt_party_start' || Object.keys(a).sort().join() !== 'p_hunt,p_idem,p_slot' || a.p_slot !== 0 || a.p_hunt !== 'millrace_sewer') return 'the start sent ' + JSON.stringify(srv.calls[0]);
    if (M.IW.refusalText(r) !== 'Hunt not started. Mira is away.') return 'the not-ready words are ' + JSON.stringify(M.IW.refusalText(r));
    /* THE FAR PICK'S WARNING, REFUSED OR LOST: its words say the party was not warned and why, a burst how long to wait; a burst re-reads nobody (A20). */
    const rpc = srv.rpc;
    for (const [answer, want] of [[{ ok: true, status: 200, body: { ok: false, error: 'rate_limited' }, closed: false }, 'Party not warned. Too many changes at once. Try again in a minute.'],
      [{ ok: false, status: 0, error: 'network', closed: false }, 'Couldn\'t connect. Try again.']]) {
      srv.calls.length = 0;
      srv.rpc = async (n, args) => (n === 'hr_hunt_party_warn' ? (srv.calls.push([n, args]), answer) : rpc(n, args));
      const w = await M.PI.warnPartyGround(acc, c0, 'krells_hold');
      if (w.ok || M.IW.refusalText(w) !== want || srv.calls.map((c) => c[0]).join() !== 'hr_hunt_party_warn') return 'a warning that did not land reads ' + JSON.stringify([w, M.IW.refusalText(w), srv.calls.map((c) => c[0])]);
    }
    srv.rpc = rpc;
    srv.calls.length = 0;
    srv.reply = { ok: true };
    if (!(await M.PI.warnPartyGround(acc, c0, 'krells_hold')).ok) return 'CONTROL: a warning the server took is refused';
    /* Live v0.2.11 "busy in town": an own character still training in town is settled through the engine first
       (set_activity idle collects before it switches), then the party starts (the fuel run this read before left with its skill). */
    srv.env[0].state = Object.assign({}, srv.env[0].state, { active_kind: 'training', active_id: 'dummy' });
    await c0.load();
    srv.calls.length = 0;
    srv.reply = { ok: true };
    await M.PI.startPartyHunt(acc, c0, 'millrace_sewer');
    const order = srv.calls.map((c) => (c[0] === 'accrue' ? 'accrue:' + JSON.stringify(c[1].activity || c[1].verb || '') : c[0])).filter((x) => x !== 'hr_load');
    if (!/^accrue:.*idle/.test(order[0] || '') || !order.includes('hr_hunt_party_start')) return 'a training own character was not settled before the start: ' + JSON.stringify(order);
    srv.env[0].state = Object.assign({}, srv.env[0].state, { active_kind: 'idle', active_id: null });
    await c0.load();
    /* An ok re-reads every own character the verb touched: the party's, and the one that joined. */
    for (const [fn, args, want, reads] of [['startPartyHunt', ['millrace_sewer'], 'hr_hunt_party_start', '0'], ['disbandParty', [], 'hr_hunt_party_disband', '0'],
      ['inviteOwn', [1], 'hr_hunt_party_invite_own', '0,1']]) {
      srv.calls.length = 0;
      srv.reply = { ok: true };
      const ok = await M.PI[fn](acc, c0, ...args);
      const sentArgs = srv.calls[0] ? srv.calls[0][1] : {};
      const extra = Object.keys(sentArgs).filter((k) => !ALLOWED.has(k));
      const loads = srv.calls.filter((c) => c[0] === 'hr_load').map((c) => c[1].p_slot).sort().join();
      if (!ok.ok || !srv.calls[0] || srv.calls[0][0] !== want || extra.length || sentArgs.p_slot !== 0) return fn + ' sent ' + JSON.stringify(srv.calls);
      if (loads !== reads) return fn + ' re-read slots [' + loads + '], want [' + reads + ']';
    }
    /* BRING ALL, ONE PRESS (lane/ux-party-moment, 02-architecture 8b.1 finding 2): one own invite a hero, in order, by the same verb; the first
       refusal stops it and says what was seated before it */
    srv.calls.length = 0;
    srv.reply = { ok: true };
    const invites = () => srv.calls.filter((c) => c[0] === 'hr_hunt_party_invite_own').map((c) => c[1].p_other_slot).join();
    const all = await M.PI.bringOwnHeroes(acc, c0, [1, 2, 3]);
    if (!all.ok || all.joined.join() !== '1,2,3' || invites() !== '1,2,3') return 'Bring all sent ' + invites() + ' and answered ' + JSON.stringify(all);
    /* and one read a hero, after the last seat: one after each seat was most of what a new player's first Start cost the database (launch crowd test) */
    const read = srv.calls.map((c) => (c[0] === 'hr_load' ? c[1].p_slot : 'seat')).join();
    if (read !== 'seat,seat,seat,0,1') return 'Bring all read the heroes between its seats: ' + read;
    /* a seat refused after another was taken: the answer is the refusal, and who did join is read */
    srv.calls.length = 0;
    { const was = srv.rpc;
      srv.rpc = async (n, args) => (args && args.p_other_slot === 2 ? (srv.calls.push([n, args]), { ok: true, body: { ok: false, error: 'party_full' } }) : was(n, args));
      const half = await M.PI.bringOwnHeroes(acc, c0, [1, 2, 3]);
      srv.rpc = was;
      if (half.ok || half.error !== 'party_full' || half.joined.join() !== '1' || invites() !== '1,2' || !srv.calls.some((c) => c[0] === 'hr_load' && c[1].p_slot === 1)) return 'a Bring all refused on its second seat answered ' + JSON.stringify([half, srv.calls]);
    }
    srv.calls.length = 0;
    srv.reply = { ok: false, error: 'party_full' };
    const stop = await M.PI.bringOwnHeroes(acc, c0, [1, 2, 3]);
    if (stop.ok || stop.joined.length || invites() !== '1') return 'a refused Bring all went on: ' + invites() + ' ' + JSON.stringify(stop);
    srv.reply = { ok: true };
    /* QA pass 2: while either hero hunts the server seats nobody and answers ok + pending (1051 hr_party_seat_own); the answer must say so,
       and the menu must not toast "joined the party" over a party that does not exist. */
    srv.reply = { ok: true, pending: true, joins: 'Cade' };
    const later = await M.PI.inviteOwn(acc, c0, 1);
    if (!later.ok || later.pending !== true) return 'a pending own invite answered ' + JSON.stringify(later);
    const mp = readFileSync(join(ROOT, 'src/shell/menu-providers.js'), 'utf8');
    if (!mp.includes("r.pending ? t('party.joins_later'")) return 'the party menu toasts "joined" over a pending seat';
    return true;
  });

  /* PR-AWAY (QA pass 16 A: a member who came back still read "Away, seat kept 2 min", frozen for 3 min on both screens): an away seat's keep
     counts down on the server's clock from the answer's own instant, and while the viewed hero's party holds an away seat the hero is read
     again (one hr_load) at most every townPollMs since its last ask or answer, never two at once, never once no seat is away. */
  await t('PR-AWAY', async () => {
    const P = '11111111-0000-4000-8000-00000000000d';
    const at = Date.parse('2026-12-04T20:00:00Z');
    const party = (away) => ({ id: P, hunt: 'millrace_sewer', max: 4, open: true, self: null, leader: null, self_seat: 0, leader_seat: 0,
      members: [{ seat: 0, unit: null, hunting: false, name: 'Brannoc', level: 7, weapon: 'club', hp: 190, hp_max: 190, away: false, seat_ms: null },
                { seat: 1, unit: null, hunting: false, name: 'Tavish', level: 7, weapon: 'bow', hp: 150, hp_max: 150, away, seat_ms: away ? 150000 : null }] });
    let sec = party(true), clock = at, loads = 0, mono = 0;
    const cs = { read: (k) => (k === 'party' ? sec : k === 'now' ? new Date(at).toISOString() : undefined), serverNow: () => clock, now: () => mono, receivedAt: 0,
      load: async () => { loads++; return true; } };
    const said = () => M.PP.stateWords(M.PP.rosterOf(cs).members.find((m) => m.seat === 1));
    if (said() !== 'Away, spot held 3m') return 'at the answer the seat reads ' + said();
    clock = at + 61000;
    if (said() !== 'Away, spot held 2m') return 'a minute on, the keep still reads ' + said() + ' (frozen)';
    clock = at + 10 * 60000;
    if (said() !== 'Away, spot held 1m' || M.PS.partyMembershipOf(cs).seats[1].seatMs !== 0) return 'past its keep the seat reads ' + said() + ', ' + M.PS.partyMembershipOf(cs).seats[1].seatMs;
    /* A FRIEND'S SPOT IS HELD TWO DAYS (1587-friends-stay-grouped.sql): over an hour it says so with no count */
    clock = at; sec = party(true); sec.members[1].seat_ms = 47.5 * 3600000;
    if (said() !== 'Away, spot held') return 'a friend\'s spot, 47 h 30 min of it left, reads ' + said();
    clock = at + 10 * 60000; sec = party(true);
    /* no server clock yet: the answer's own figure, never a guess */
    const bare = Object.assign({}, cs, { serverNow: () => null });
    if (M.PS.partyMembershipOf(bare).seats[1].seatMs !== 150000) return 'with no server clock the keep reads ' + M.PS.partyMembershipOf(bare).seats[1].seatMs;
    /* THE READER'S OWN HEROES ARE NEVER AWAY (played 2026-12-23: the first read of a morning is older than the page's first presence stamp, and
       Enter asked to go without the player's own three): by the seats' account; a friend's seat in the same party still is */
    const ids = ['22222222-0000-4000-8000-00000000000a', '22222222-0000-4000-8000-00000000000a', '22222222-0000-4000-8000-00000000000b'];
    const four = party(true);
    four.members[0].away = true;
    four.members.push(Object.assign({}, four.members[1], { seat: 2, name: 'Mira' }));
    const mixed = (people) => ({ read: (k) => (k === 'party' ? four : k === 'party_people' ? people : undefined) });
    const awayIn = (people) => M.PS.partyMembershipOf(mixed(people)).seats.filter((x) => x.away || x.seatMs !== null).map((x) => x.name).join();
    if (awayIn(ids.map((user, seat) => ({ seat, slot: 0, user, name: 'x' }))) !== 'Mira') return 'the reader\'s own heroes read away: ' + awayIn(ids.map((user, seat) => ({ seat, slot: 0, user, name: 'x' })));
    if (awayIn(undefined) !== 'Tavish,Mira') return 'with no accounts named, the away seats are ' + awayIn(undefined);
    /* the re-read: due at once (no answer since 0 for townPollMs), then not again until townPollMs after the ask */
    const POLL = M.CFG.SESSION_CONFIG.townPollMs;
    const settled = () => new Promise((r) => setTimeout(r, 0));
    mono = POLL;
    const first = M.TP.settleAwaySeat(cs);
    await settled();
    if (!first || loads !== 1) return 'an away seat on the viewed party asked no read (' + loads + ')';
    mono = POLL + POLL - 1;
    const early = M.TP.settleAwaySeat(cs);
    await settled();
    if (early || loads !== 1) return 'an away seat asked again inside townPollMs (' + loads + ')';
    mono = POLL + POLL;
    const due = M.TP.settleAwaySeat(cs);
    await settled();
    if (!due || loads !== 2) return 'an away seat was not read again after townPollMs (' + loads + ')';
    /* back: the answer says no seat is away, and nothing is asked any more */
    sec = party(false);
    mono += 10 * POLL;
    if (M.TP.settleAwaySeat(cs) || loads !== 2) return 'a party with no away seat was read again (' + loads + ')';
    /* F21 (friends playthrough 2026-12-13: a friend came home and the leader's Hunts kept "still hunting" until reopened): a friend's seat hunting while
       this hero is in town is read again too; this hero hunting (its answers flow) is not */
    const hunts = (self) => { const x = party(false); x.members[1].hunting = true; x.members[0].hunting = self; return x; };
    sec = hunts(false);
    mono += 10 * POLL;
    const town = M.TP.settleAwaySeat(cs);
    await settled();
    if (!town || loads !== 3) return 'a friend hunting while this hero stood in town asked no read (' + loads + ')';
    sec = hunts(true);
    mono += 10 * POLL;
    if (M.TP.settleAwaySeat(cs) || loads !== 3) return 'a hero hunting with its party was read again (' + loads + ')';
    /* a hero open but not on screen, its friend out hunting: once a minute, for the top bar (town review T129) */
    sec = hunts(false);
    mono += 100 * POLL; const aside = M.TP.settleAwaySeat(cs, true);
    await settled();
    mono += 59000; const soon = M.TP.settleAwaySeat(cs, true);
    await settled();
    mono += 1000; const later = M.TP.settleAwaySeat(cs, true);
    await settled();
    if (!aside || soon || !later || loads !== 5) return 'a hero not on screen was read ' + JSON.stringify([aside, soon, later, loads]) + ', not once a minute';
    if (!/for \(const p of ctx\.peers\(\)\) \{[^\n]*if \(p === ctx\.character \|\| ironNow\) settleAwaySeat\(p, p !== ctx\.character\); \}/.test(readFileSync(join(base, 'src/shell/shell.js'), 'utf8'))) return 'the display does not read an open hero that is not on screen';
    return true;
  });

  /* PR-4 (v0.2.11, PARTY_SPEC §2): the Party panel is the only roster. Its rows are the MEMBERSHIP (in town too,
     with away / seat kept), overlaid by seat with the hunt's numbers; "DPS and HPS" only while somebody hunts;
     Leave / Disband / Kick are party-intents verbs that re-read every own seat. */
  await t('PR-4', async () => {
    const P = '11111111-0000-4000-8000-00000000000c';
    const town = { id: P, hunt: 'mill_cellar', max: 3, open: true, self: null, leader: null, self_seat: 0, leader_seat: 0,
      members: [{ seat: 0, unit: null, hunting: false, name: 'Tyler', level: 5, weapon: 'sword', hp: 190, hp_max: 190, away: false, seat_ms: null },
                { seat: 2, unit: null, hunting: false, name: 'Mira', level: 4, weapon: 'bow', hp: 150, hp_max: 150, away: true, seat_ms: 420000 }] };
    const r = M.PP.rosterOf({ read: (k) => (k === 'party' ? town : undefined) });
    if (r.members.length !== 2 || !r.inParty || !r.isLeader || r.anyHunting) return 'the town roster read ' + JSON.stringify(r);
    const mira = r.members.find((m) => m.seat === 2);
    if (!mira || !mira.away || mira.seatMs !== 420000 || mira.level !== 4) return 'the away seat lost its clock: ' + JSON.stringify(mira);
    /* the row's words: an away seat says so with its clock, a seat in town says In town */
    const words = r.members.map((m) => M.PP.stateWords(m));
    if (words[0] !== 'In town' || words[1] !== 'Away, spot held 7m') return 'the town roster reads ' + JSON.stringify(words);
    const hunt = { id: P, hunt: 'mill_cellar', max: 3, open: true, self: 7, leader: 7, self_seat: 0, leader_seat: 0,
      members: [{ seat: 0, unit: 7, hunting: true, name: 'Tyler', level: 5, weapon: 'sword', hp: 120, hp_max: 190, mana: 30, mana_max: 140, dps: 12.5, dealt: 900 },
                { seat: 2, unit: null, hunting: false, name: 'Mira', level: 4, weapon: 'bow', hp: 150, hp_max: 150, away: false }] };
    const h = M.PP.rosterOf({ read: (k) => (k === 'party' ? hunt : undefined) });
    const me = h.members.find((m) => m.seat === 0);
    if (!h.anyHunting || !me || me.hp !== 120 || me.mana !== 30 || me.dps !== 12.5) return 'the hunt numbers were not overlaid by seat: ' + JSON.stringify(me);
    if (h.members.find((m) => m.seat === 2).dps !== null) return 'a member in town carried hunt numbers';
    /* The panel's own wiring: words, the hidden DPS toggle, and Kick through afterLeave (every own seat re-read). */
    const nodes = new Map();
    const node = (sel) => { if (!nodes.has(sel)) nodes.set(sel, { hidden: false, disabled: false, textContent: '', a: {}, classList: { s: new Set(), contains(n) { return this.s.has(n); }, toggle(n, on) { if (on) this.s.add(n); else this.s.delete(n); } },
      getAttribute(n) { return n in this.a ? this.a[n] : null; }, setAttribute(n, v) { this.a[n] = String(v); }, hasAttribute(n) { return n in this.a; }, removeAttribute(n) { delete this.a[n]; } }); return nodes.get(sel); };
    const el = { querySelector: (sel) => (sel === '.hp-members' ? null : node(sel)) };
    const srv = fakeServer();
    const acc = account(M, srv);
    const cs = (await acc.open(0)).session;
    if (!cs) return 'the fixture character did not open';
    const view = { character: { read: (k) => (k === 'party' ? town : undefined), leaveParty: () => cs.leaveParty(), kickSeat: (s) => cs.kickSeat(s) }, account: acc, doc: null, glyphs: {} };
    M.PP.renderPartyPanel.patch(el, view);
    if (!node('[data-hs-act="expand"]').hidden) return '"DPS and HPS" shows while nobody hunts';
    if (node('[data-hs-act="leave"]').hidden || node('[data-hs-act="disband"]').hidden) return 'the leader in town has no Leave / Disband';
    /* QA pass 6: Disband's Confirm reset before a player could read it; it stands as long as the other confirms (10 s) */
    if (!(M.PP.DISBAND_ARMED_MS >= 10000)) return 'Disband Confirm resets after ' + M.PP.DISBAND_ARMED_MS + ' ms';
    /* QA pass 6: after a disband a lone hero's Target stayed on Follow the leader; alone it reads Nearest and Follow is off */
    const none = { read: () => undefined };
    const duo = { read: (k) => (k === 'party' ? { id: '00000000-0000-4000-8000-000000000001', self_seat: 0, leader_seat: 0, members: [{ seat: 0, name: 'A' }, { seat: 1, name: 'B' }] } : undefined) };
    if (M.SI.soloOf(none, null) !== true || M.SI.soloOf(duo, null) !== false) return 'soloOf reads ' + [M.SI.soloOf(none, null), M.SI.soloOf(duo, null)];
    /* FOLLOW: what one hero's bar shows of a stored "follow" */
    const bar = (party) => {
      const opt = { hidden: null, textContent: '' };
      let tip = null;   // the select's tooltip: the pick in full (a closed select cuts a long name)
      const sel = { tagName: 'SELECT', value: '', disabled: null, getAttribute: (n) => (n === 'data-opt' ? 'target_mode' : n === 'title' ? tip : null), hasAttribute: () => tip !== null, setAttribute: (n, v) => { if (n === 'title') tip = v; }, removeAttribute: () => { tip = null; }, querySelector: () => opt };
      const on = new Set();
      const root = { hasAttribute: () => false, querySelector: () => sel, querySelectorAll: (q) => (q === '[data-opt]' ? [sel] : []),
        classList: { contains: (n) => on.has(n), toggle: (n, v) => { if (v) on.add(n); else on.delete(n); } } };
      const one = { read: (k) => (k === 'party' ? party : k === 'hunt_settings' ? { preset: 0, target_mode: 'follow' } : undefined) };
      M.SI.patchControls(root, one);
      const said = sel.value + (opt.hidden ? '' : ' / ' + opt.textContent);
      /* HUNT PREP'S TARGET, THE SAME (QA pass 11: it still said Follow the leader): the copy of that stored "follow", through its own control */
      Object.assign(opt, { hidden: null, textContent: '' });
      Object.assign(sel, { value: '', disabled: null });
      M.HPB.patchDraftTarget(sel, { targetMode: 'follow' }, false, one);
      const prep = sel.value + (opt.hidden ? '' : ' / ' + opt.textContent);
      if (tip !== (opt.hidden ? 'Nearest' : opt.textContent)) return 'the tooltip says ' + tip + ' for ' + prep;
      return prep === said && sel.disabled === false ? said : 'the bar ' + said + ', Hunt prep ' + prep + (sel.disabled ? ' (off)' : '');
    };
    const trio = (o) => Object.assign({ id: '00000000-0000-4000-8000-000000000001', hunt: null, max: 4, leader_seat: 0, leader: null, self: null,
      members: [['Ann', 11], ['Bo', 12], ['Cy', 13]].map(([name, unit], seat) => ({ seat, name, weapon: 'sword', unit: o.units && o.units.includes(seat) ? unit : null, hunting: !!o.units && o.units.includes(seat) })) }, o);
    const bars = [bar(trio({ self_seat: 0 })), bar(trio({ self_seat: 1 })), bar(trio({ self_seat: 0, leader: 11, self: 11, units: [0, 1, 2] })),
      bar(trio({ self_seat: 2, leader: 11, self: 13, units: [0, 1, 2] })), bar(trio({ self_seat: 1, leader: 12, self: 12, units: [1, 2] })), bar(trio({ self_seat: 2, leader: 12, self: 13, units: [1, 2] }))];
    if (JSON.stringify(bars) !== JSON.stringify(['nearest', 'follow / Follow Ann', 'nearest', 'follow / Follow Ann', 'nearest', 'follow / Follow Bo'])) {
      return 'FOLLOW: in town the leader and a member, in a hunt the leader and a member, then the two left once the leader went home read ' + JSON.stringify(bars); }
    srv.calls.length = 0;
    srv.reply = { ok: false, error: 'not_leader' };
    const btn = { getAttribute: (n) => (n === 'data-seat' ? '2' : null) };
    M.PP.renderPartyPanel.act(view, el, 'kick', { type: 'click' }, btn);
    /* QA pass 12: Remove asks first, on the party's own line */
    if (srv.calls.length || node('.hp-msg').textContent !== 'Remove Mira from the party?') return 'the first Remove sent ' + JSON.stringify(srv.calls) + ' and said ' + node('.hp-msg').textContent;
    M.PP.renderPartyPanel.act(view, el, 'kick', { type: 'click' }, btn);
    for (let i = 0; i < 20 && node('.hp-msg').textContent === 'Removing…'; i++) await new Promise((res) => setTimeout(res, 5));
    const k = srv.calls.find((c) => c[0] === 'hr_hunt_party_kick');
    if (!k || k[1].p_seat !== 2 || Object.keys(k[1]).sort().join() !== 'p_idem,p_seat,p_slot') return 'Kick sent ' + JSON.stringify(srv.calls);
    if (!node('.hp-msg').textContent || node('.hp-msg').textContent === 'Removing…') return 'the refused kick has no words: ' + JSON.stringify(node('.hp-msg').textContent);
    return true;
  });

  /* PR-5 (bug #59, Andy 10-22 at the Warrens: "the lead tank doesn't hold aggro, no Challenge"): his party has TWO
     tanks, so one holds a lap and the holder moves on each lap (targeting.js holderTank). Each tank's row says when
     it holds, read from the live engine's world (the server's start point), never guessed; the note says why; a
     non-tank row says nothing; a tank far weaker than the strongest says so; in town the lines go (the note stays,
     beside the switch), and the next hunt brings them back. Andy's party as live (ANDY_SEATS). */
  /* UI-SEAT (audit 2026-11-29 P-10, the party persona: right-click on a Party name opened nothing). Andy's party in town, the viewer
     Eddie (seat 0); Hank's seat is this account's other hero (slot 1), Apollo and Fremulon other accounts. */
  await t('UI-SEAT', async () => {
    const other = (n) => '000000c0-0000-4000-8000-00000000d0' + String(n).padStart(2, '0');
    const people = [{ seat: 0, user: UID, slot: 0, name: 'Eddie' }, { seat: 1, user: UID, slot: 1, name: 'Hank' },
      { seat: 2, user: other(2), slot: 3, name: 'Apollo' }, { seat: 3, user: other(3), slot: 0, name: 'Fremulon' }];
    const sec = { party: andyParty({ hunting: false }), party_people: people };
    const cs = { slot: 0, read: (k) => sec[k], inviteByName: async () => ({ ok: true }) };
    const hank = { slot: 1, read: (k) => (k === 'party' ? Object.assign({}, sec.party, { self_seat: 1 }) : k === 'party_people' ? people : undefined) };
    const want = { 1: [UID, '1'], 2: [other(2), '3'], 3: [other(3), '0'] };
    const marks = (kids) => kids.map((r) => [r.getAttribute('data-hs-player'), r.getAttribute('data-hs-player-id'), r.getAttribute('data-hs-player-slot')]);
    const wrong = (got) => got.length !== 4 || got[0][0] !== null || [1, 2, 3].some((s) => got[s][0] !== '' || got[s][1] !== want[s][0] || got[s][2] !== want[s][1]);
    const panel = fakeDom();
    M.PP.renderPartyPanel.patch(panel.el, { character: cs, account: null, doc: panel.doc, glyphs: {} });
    const onPanel = marks(panel.el.querySelector('.hp-members').kids);
    if (wrong(onPanel)) return 'the Party panel\'s seats name ' + JSON.stringify(onPanel) + ' (want the server\'s id and slot on every other seat, none on your own)';
    const win = fakeDom();
    win.el.querySelectorAll = () => [];
    M.PRO.patchRoster(win.el, { character: cs, account: null, doc: win.doc, glyphs: {} }, { pending: false }, M.PS.partyMembershipOf(cs));
    const onWindow = marks(win.el.querySelector('.hw-seats').kids);
    if (wrong(onWindow)) return 'the Party window\'s seats name ' + JSON.stringify(onWindow) + ' (want the server\'s id and slot on every other seat, none on your own)';
    /* the one menu on those targets: a seated player is never offered Invite to party; this account's own seated hero offers Leave party */
    const ctx = { account: { userId: UID, social: null }, character: cs, peers: () => [cs, hank] };
    const entries = (s) => M.CM.entriesFor({ kind: 'player', id: want[s][0], name: people[s].name, slot: Number(want[s][1]) }, M.MP.menuProvidersOf(ctx)).map((e) => e.id);
    if (entries(2).includes('party-invite') || entries(3).includes('party-invite')) return 'a seated player is offered Invite to party: ' + JSON.stringify([entries(2), entries(3)]);
    if (!entries(1).includes('party-leave') || entries(1).includes('party-invite')) return 'the own hero\'s seat offers ' + JSON.stringify(entries(1));
    return true;
  });

  /* UI-LEAD (fast-forward round 3 pass I; Steam EA fit bar C7: "no way to hand the lead to a friend"). Andy's party in town, four
     accounts' heroes. Its leader Eddie (seat 0) reads "Lead" on every other seat, each the hand-over to THAT seat (hr_party_lead_give,
     one rpc naming the slot, the seat and a key, then the re-read); a seat that does not lead reads none; a hunting party reads none. */
  await t('UI-LEAD', async () => {
    const shown = (party) => {
      const cs = { slot: 0, read: (k) => (k === 'party' ? party : undefined) };
      const win = fakeDom();
      M.PRO.patchRoster(win.el, { character: cs, account: null, doc: win.doc, glyphs: {} }, { pending: false }, M.PS.partyMembershipOf(cs));
      return win.el.querySelector('.hw-seats').kids.map((li) => { const b = li.querySelector('.hw-seat-leadpin'); return b.hidden ? '-' : b.getAttribute('data-hs-act') + ':' + b.getAttribute('data-seat'); }).join('|');
    };
    const lead = shown(andyParty({ hunting: false }));
    if (lead !== '-|lead-give:1|lead-give:2|lead-give:3') return 'the leader in town reads ' + lead + ' (want Lead on seats 1, 2 and 3)';
    const seat = shown(andyParty({ hunting: false, self: 2 }));
    if (seat !== '-|-|-|-') return 'a seat that does not lead reads ' + seat;
    const out = shown(andyParty({ hunting: true }));
    if (out !== '-|-|-|-') return 'a hunting party reads ' + out;
    /* the press: one rpc, then the re-read */
    const calls = [];
    const party = andyParty({ hunting: false });
    const cs = { slot: 0, status: 'open', read: (k) => (k === 'party' ? party : undefined), load: async () => { calls.push(['load']); return true; } };
    const account = { server: { rpc: async (n, a) => { calls.push([n, a]); return { ok: true, body: { ok: true, leader_seat: a.p_seat } }; } }, characters: () => [cs] };
    const btn = { getAttribute: (k) => (k === 'data-seat' ? '2' : null) };
    let painted = 0;
    if (M.PRO.actRoster({ account, character: cs, wm: null }, 'lead-give', () => { painted++; }, { pending: false }, btn) !== true) return 'the press is not the roster\'s';
    for (let i = 0; i < 20 && calls.length < 2; i++) await new Promise((r) => setTimeout(r, 5));
    const [rpc, args] = calls[0] || [];
    if (rpc !== 'hr_party_lead_give' || args.p_slot !== 0 || args.p_seat !== 2 || typeof args.p_idem !== 'string' || Object.keys(args).length !== 3) return 'the press sent ' + JSON.stringify(calls);
    return (calls.length === 2 && calls[1][0] === 'load') || 'the answer was not re-read: ' + JSON.stringify(calls);
  });

  await t('UI-ASK-CANCEL', async () => {
    const [mine, theirs] = ['33333333-0000-4000-8000-00000000000a', '33333333-0000-4000-8000-00000000000b'];
    const shown = (invites) => {
      const party = Object.assign(andyParty({ hunting: false }), invites ? { invites } : {});
      const cs = { slot: 0, read: (k) => (k === 'party' ? party : undefined) }, win = fakeDom();
      M.PRO.patchRoster(win.el, { character: cs, account: null, doc: win.doc, glyphs: {} }, { pending: false }, M.PS.partyMembershipOf(cs));
      const ul = win.el.querySelector('.hw-asked');
      return ul.hidden + ' ' + ul.kids.map((li) => li.querySelector('b').textContent + ':' + li.querySelector('button').getAttribute('data-invite')).join('|');
    };
    const rowsNow = shown([{ id: mine, name: 'Mira', can: true }, { id: theirs, name: 'Joss', can: false }, { id: 'junk', name: 'Bad', can: true }]);
    if (rowsNow !== 'false Mira:' + mine) return 'the invitations read ' + rowsNow;
    if (shown(null) !== 'true ' || shown([]) !== 'true ') return 'a party with none out reads ' + shown(null) + ' / ' + shown([]);
    const calls = [], sc = { pending: false };
    const cs = { slot: 0, status: 'open', read: () => undefined, load: async () => { calls.push(['load']); return true; } };
    const account = { server: { rpc: async (n, a) => { calls.push([n, a]); return { ok: true, body: { ok: true, canceled: 'Mira' } }; } }, characters: () => [cs] };
    if (M.PRO.actRoster({ account, character: cs, wm: null }, 'ask-cancel', () => {}, sc, { getAttribute: (k) => (k === 'data-invite' ? mine : null) }) !== true) return 'the press is not the roster\'s';
    for (let i = 0; i < 20 && calls.length < 2; i++) await new Promise((r) => setTimeout(r, 5));
    const [rpc, args] = calls[0] || [];
    if (rpc !== 'hr_hunt_party_invite_cancel' || args.p_slot !== 0 || args.p_invite !== mine || typeof args.p_idem !== 'string' || Object.keys(args).length !== 3) return 'the press sent ' + JSON.stringify(calls);
    if (calls.length !== 2 || calls[1][0] !== 'load') return 'the answer was not re-read: ' + JSON.stringify(calls);
    const bad = await M.PI.cancelInvite(account, cs, 'junk');
    return (bad.error === 'bad_intent' && calls.length === 2) || 'a malformed one was sent';
  });

  /* UI-FRIEND (1238-party-join-with.sql; the owner's "group up with my friends"; played on set/v0.3.10: from Level 5 a company is a full
     four, so the friend's Invite read "Party Full" and the Join "Already in a party"). Eddie's account (UID) holds a full company of four. */
  await t('UI-FRIEND', async () => {
    const F = '000000c0-0000-4000-8000-00000000f00d';
    const seat = (n, name, weapon, hunting = false) => ({ seat: n, unit: null, hunting, name, level: 8, weapon, hp: 200, hp_max: 200, away: false });
    const company = (hunting, self = 0, id = '22222222-0000-4000-8000-00000000000c') => ({ id, hunt: null, max: 4, open: false, self: null, leader: null,
      self_seat: self, leader_seat: 0, hold_seat: null,
      members: [seat(0, 'Eddie', 'hammer', hunting), seat(1, 'Hank', 'shield', hunting), seat(2, 'Pell', 'staff', hunting), seat(3, 'Ivo', 'bow', hunting)] });
    const people = [0, 1, 2, 3].map((n) => ({ seat: n, user: UID, slot: n, name: ['Eddie', 'Hank', 'Pell', 'Ivo'][n] }));
    const heroOf = (slot, party, ppl = people, role = null) => ({ slot, status: 'open', read: (k) => (k === 'party' ? Object.assign({}, party, { self_seat: slot }) : k === 'party_people' ? ppl : k === 'role' ? role : undefined),
      inviteByName: async () => ({ ok: true }), load: async () => true });
    const offOf = (party) => {
      const cs = heroOf(0, party);
      const ctx = { account: { userId: UID, social: null }, character: cs, peers: () => [cs] };
      const e = M.CM.entriesFor({ kind: 'player', id: F, name: 'Bryn', slot: 0 }, M.MP.menuProvidersOf(ctx)).find((x) => x.id === 'party-invite');
      return e ? (e.off ? e.label : '') : 'no entry';
    };
    if (offOf(company(false)) !== '') return 'a full company in town reads ' + JSON.stringify(offOf(company(false))) + ' on a friend\'s Invite (want it on)';
    if (offOf(company(true)) !== 'Party out hunting') return 'a full company out hunting reads ' + JSON.stringify(offOf(company(true)));
    const room = M.PS.friendRoomOf({ userId: UID }, heroOf(0, company(false)));
    const hankRoom = M.PS.friendRoomOf({ userId: UID }, heroOf(1, company(false)));
    if (hankRoom.steppable !== 2 || hankRoom.names.join() !== 'Ivo,Pell') return 'a seat that does not lead offers the leader to step out: ' + JSON.stringify(hankRoom);
    if (room.names.join() !== 'Ivo,Pell') return 'the friend\'s share steps out ' + JSON.stringify(room) + ' (want the two newest seats, never the leader or the inviter)';
    /* the party's only tank steps out last and its only healer next to last (audit 83; the server's 3263-friend-joins.sql) */
    const tankLast = { ...company(false), members: [seat(0, 'Eddie', 'bow'), seat(1, 'Hank', 'hammer'), seat(2, 'Pell', 'staff'), seat(3, 'Ivo', 'shield')] };
    if (M.PS.friendRoomOf({ userId: UID }, heroOf(0, tankLast)).names.join() !== 'Hank,Pell') return 'a friend\'s share steps out the only tank: ' + JSON.stringify(M.PS.friendRoomOf({ userId: UID }, heroOf(0, tankLast)));
    /* the friend's Join: one rpc, the invite and the account's others in the join order (the healer first, the invited hero's own job last) */
    const calls = [];
    const role = (weapon) => ({ weapon });
    const bryn = { slot: 0, status: 'open', read: (k) => (k === 'role' ? role('bow') : undefined), load: async () => { calls.push(['load', 0]); return true; } };
    const others = [[1, 'bow'], [2, 'shield'], [3, 'staff']].map(([slot, w]) => ({ slot, status: 'open', read: (k) => (k === 'role' ? role(w) : undefined), load: async () => { calls.push(['load', slot]); return true; } }));
    const acct = { server: { rpc: async (n, a) => { calls.push([n, a]); return { ok: true, body: { ok: true, joined: ['Bryn', 'Kip'], passed: [{ name: 'Isa', error: 'hunt_open' }], stepped_out: ['Ivo', 'Pell'] } }; } },
      characters: () => [bryn].concat(others) };
    const r = await M.PI.joinWith(acct, bryn, '33333333-0000-4000-8000-000000000001');
    const [rpc, args] = calls[0] || [];
    if (rpc !== 'hr_hunt_party_join_with' || args.p_slot !== 0 || args.p_invite !== '33333333-0000-4000-8000-000000000001' || typeof args.p_idem !== 'string'
        || JSON.stringify(args.p_bring) !== '[3,2,1]' || Object.keys(args).length !== 4) return 'the Join sent ' + JSON.stringify(calls[0]);
    if (calls.filter((c) => c[0] === 'load').length !== 4) return 'the Join did not re-read every hero of the account: ' + JSON.stringify(calls);
    if (M.PW.joinedWords(r) !== 'Bryn and Kip joined the party. Isa is out hunting and stays behind.') return 'the Join reads ' + JSON.stringify(M.PW.joinedWords(r));
    /* Leave party from a friend's party: this account's heroes there leave together, then stay grouped (the first leads) */
    const mixedPeople = [{ seat: 0, user: F, slot: 0, name: 'Bryn' }, { seat: 1, user: F, slot: 2, name: 'Kip' }, { seat: 2, user: UID, slot: 0, name: 'Eddie' }, { seat: 3, user: UID, slot: 1, name: 'Hank' }];
    const mixed = Object.assign(company(false, 0, '55555555-0000-4000-8000-00000000000f'), { members: [seat(0, 'Bryn', 'bow'), seat(1, 'Kip', 'staff'), seat(2, 'Eddie', 'hammer'), seat(3, 'Hank', 'shield')] });
    const lc = [];
    const own = [2, 3].map((st, i) => Object.assign(heroOf(i, mixed, mixedPeople), { read: (k) => (k === 'party' ? Object.assign({}, mixed, { self_seat: st }) : k === 'party_people' ? mixedPeople : undefined),
      leaveParty: async () => { lc.push('leave:' + i); return { ok: true }; }, load: async () => { lc.push('load:' + i); return true; } }));
    const acct2 = { server: { rpc: async (n, a) => { lc.push(n + ':' + a.p_slot + '>' + a.p_other_slot); return { ok: true, body: { ok: true } }; } }, characters: () => own };
    const lr = await M.PI.leaveParty(acct2, own[0]);
    if (!lr.ok || lc.slice(0, 3).join() !== 'leave:0,leave:1,hr_hunt_party_invite_own:0>1') return 'Leave party from a friend\'s party ran ' + JSON.stringify(lc);
    /* Bring: the company's own pair (a party of this account's heroes only, in town) is offered; a hero beside a friend, or in a hunting pair, is not */
    const pairId = '44444444-0000-4000-8000-00000000000e';
    const pair = (hunting) => ({ id: pairId, hunt: null, max: 4, open: false, self: null, leader: null, self_seat: 0, leader_seat: 0, hold_seat: null,
      members: [seat(0, 'Pell', 'staff', hunting), seat(1, 'Ivo', 'bow', hunting)] });
    const pairPeople = [{ seat: 0, user: UID, slot: 2, name: 'Pell' }, { seat: 1, user: UID, slot: 3, name: 'Ivo' }];
    const viewer = heroOf(0, Object.assign(company(false), { members: [seat(0, 'Eddie', 'hammer'), seat(1, 'Hank', 'shield')] }), people.slice(0, 2));
    const pell = Object.assign(heroOf(2, pair(false), pairPeople), { read: (k) => (k === 'party' ? pair(false) : k === 'party_people' ? pairPeople : k === 'name' ? 'Pell' : undefined) });
    const huntingPell = Object.assign(heroOf(2, pair(true), pairPeople), { read: (k) => (k === 'party' ? pair(true) : k === 'party_people' ? pairPeople : undefined) });
    const kip = Object.assign(heroOf(1, mixed, mixedPeople), { read: (k) => (k === 'party' ? Object.assign({}, mixed, { self_seat: 3 }) : k === 'party_people' ? mixedPeople : undefined) });
    if (!M.PS.bringable(pell, viewer)) return 'Bring does not offer the company\'s own pair in town';
    if (M.PS.bringable(huntingPell, viewer)) return 'Bring offers a hero out of a hunting pair';
    if (M.PS.bringable(kip, viewer)) return 'Bring offers a hero seated with a friend';
    if (M.HGO.freeHeroes(viewer, [viewer, pell]).map((x) => x.slot).join() !== '2') return 'Bring all lists ' + JSON.stringify(M.HGO.freeHeroes(viewer, [viewer, pell]));
    return true;
  });

  /* AL-FELL-HOME (week audit 2026-12-27, 96): "14m of stamina left, then Kett comes home too", with Kett's death card open: a hero that is not hunting is home already */
  await t('AL-FELL-HOME', async () => {
    const E = await import(M.U('src/shell/party-end-lines.js')), st = (seat, name, hunting, low = null) => ({ seat, name, hunting, staminaLowMs: low });
    const says = (kett) => E.staminaLines({ id: 'p', me: 0, leaveTogether: true, seats: [st(0, 'Bento', true), st(1, 'Ivo', true, 840000), st(2, 'Kett', kett)] }, 's', 'Bento', () => true).map((x) => x.text).join();
    const got = [says(true), says(false)];
    return got[0] === 'Ivo: 14m of stamina left, then Bento and Kett come home too' && got[1] === 'Ivo: 14m of stamina left, then Bento comes home too' || 'the notice reads ' + JSON.stringify(got);
  });

  /* UI-FULL (first-hour audit 2026-12-18: the Party window's Invite by name said "Invite sent" from a full four and no more): a full party says
     before the invite that its own newest heroes make room, or that it can't now; the sent line names who steps out, as the menu's does. */
  await t('UI-FULL', async () => {
    const W = await import(M.U('src/shell/windows/party.js'));
    const hero = (n, hunting, uid = UID) => ({ slot: 0, read: (k) => (k === 'party' ? { id: '77777777-0000-4000-8000-000000000001', hunt: null, max: 4, open: false, self_seat: 0, leader_seat: 0, hold_seat: null,
      members: Array.from({ length: n }, (_, i) => ({ seat: i, unit: null, hunting, name: 'H' + i, level: 8, weapon: 'club', hp: 1, hp_max: 1, away: false })) }
      : k === 'party_people' ? Array.from({ length: n }, (_, i) => ({ seat: i, user: i ? uid : UID, slot: i, name: 'H' + i })) : undefined) });
    const acct = { userId: UID }, FRIEND = '99999999-0000-4000-8000-000000000041';
    const got = [W.fullWords(acct, hero(3, false)), W.fullWords(acct, hero(4, false)), W.fullWords(acct, hero(4, true)), W.fullWords(acct, hero(4, false, FRIEND)),
      W.invitedWords(acct, hero(4, false), 'Mira', false), W.invitedWords(acct, hero(2, false), 'Mira', false),
      W.invitedWords(acct, hero(3, false), 'Mira', false)];
    const want = ['', 'Party full. One or two of your heroes leave when a friend joins.', 'The party is hunting. Invite after it returns to town.', 'Party full',
      'Invite sent to Mira. H3 will leave the party when Mira joins. H2 may also leave.', 'Invite sent to Mira.', 'Invite sent to Mira. H2 may leave the party when Mira joins.'];
    return JSON.stringify(got) === JSON.stringify(want) || 'the Party window reads ' + JSON.stringify(got);
  });

  /* UI-INVITE-OVER (the friends play, 2026-12-27: "H3 will leave when Wren joins" stood after Wren had joined): the line about an invitation goes once it
     is answered or taken back, and stays while it stands, while one goes out, and when another is sent beside it. */
  await t('UI-INVITE-OVER', async () => {
    const { inviteOver } = await import(M.U('src/session/party-sections.js'));
    const sc = {}, look = (invited, pending = false) => { sc.pending = pending; return inviteOver(sc, { invited }); };
    const got = [look([]), look(['Wren'], true), look(['Wren']), look(['Wren', 'Bram']), look(['Bram']), look(['Bram']), look([])];
    const want = [false, false, false, false, true, false, true];
    return JSON.stringify(got) === JSON.stringify(want) || 'an invitation reads as over ' + JSON.stringify(got) + ', want ' + JSON.stringify(want);
  });

  /* AL-JOIN-SAID (first-hour audit 2026-12-18: a Join the server refused made the toast vanish with no word, its invite gone with the refusal's own
     re-read): the reason stands on a line of its own, every time; a Join that worked says who joined, one still walking home says so. */
  await t('AL-JOIN-SAID', async () => {
    const INV = '33333333-0000-4000-8000-0000000000d1';
    const cs = { slot: 0, status: 'open', read: () => undefined, load: async () => true };
    const press = async (body, gone) => {
      const said = [], marks = [];
      const alert = { key: 'k', kind: 'invite', action: 'join', slot: 0, invite: INV, text: 'Mira invites Wren to their party.' };
      const ctx = { character: cs, account: { userId: UID, characters: () => [cs], server: { rpc: async () => ({ ok: true, body }) } }, peers: () => [cs],
        alerts: { list: () => [alert], dismiss: () => true, mark: (k, pending, msg) => { if (!pending) marks.push(msg); return pending || !gone; }, say: (c, a) => said.push(a.text) } };
      const keep = M.WA.renderAlerts.patch;
      M.WA.renderAlerts.patch = () => {};
      try { await M.WA.renderAlerts.act(ctx, {}, 'alert-do', { type: 'click' }, { getAttribute: () => 'k' }); } finally { M.WA.renderAlerts.patch = keep; }
      return marks.join() + '|' + said.join();
    };
    const got = [await press({ ok: false, error: 'invite_expired' }, true), await press({ ok: false, error: 'party_full' }, false), await press({ ok: true, joined: ['Wren'] }, true)];
    const want = ['Invitation expired|Mira invites Wren to their party. Invitation expired', 'Party full|', '|Wren joined the party.'];
    return JSON.stringify(got) === JSON.stringify(want) || 'the toast\'s Join reads ' + JSON.stringify(got);
  });

  /* UI-PRESENCE (friends playthrough 2026-12-13 F20: no online or offline mark for a friend): a friend's seat reads Offline while the friends list
     says its player is (the server's presence, already on the client); online, an own seat and a player who is no friend read as before. */
  await t('UI-PRESENCE', async () => {
    const PID = '66666666-0000-4000-8000-000000000031', FRIEND = '99999999-0000-4000-8000-000000000031';
    const people = [{ seat: 0, user: UID, slot: 0, name: 'Bramwell' }, { seat: 1, user: FRIEND, slot: 0, name: 'Annika' }];
    const hero = { slot: 0, status: 'open', read: (k) => (k === 'party' ? { id: PID, hunt: 'millrace_sewer', max: 4, open: false, self_seat: 0, leader_seat: 0, hold_seat: null,
      members: [0, 1].map((n) => ({ seat: n, hunting: true, name: people[n].name, level: 8, weapon: 'club', hp: 1, hp_max: 1, away: false })) }
      : k === 'party_people' ? people : k === 'name' ? 'Bramwell' : undefined) };
    const board = (online) => {
      const dom = fakeDom();
      const social = online === null ? null : { friends: { friends: () => [{ id: FRIEND, name: 'Annika', online }] } };
      M.PP.renderPartyPanel.patch(dom.el, { character: hero, account: { userId: UID, characters: () => [hero], social }, doc: dom.doc, glyphs: {} });
      return dom.el.querySelector('.hp-members').kids.map((li) => li.querySelector('.hp-state').textContent).join('|');
    };
    const got = [board(false), board(true), board(null)];
    if (JSON.stringify(got) !== JSON.stringify(['|Offline', '|', '|'])) return 'the board reads offline, online, no friends list as ' + JSON.stringify(got);
    return M.PP.seatWords({ away: true, seatMs: 60000 }, true) === 'Away, spot held 1m' || 'an away seat reads ' + M.PP.seatWords({ away: true, seatMs: 60000 }, true);
  });

  /* UI-LEAVE-ASK (friends playthrough 2026-12-13 F9: "Leave party" was one press with no question, as Disband and Remove are not): the first press
     asks ("Leave the party?", the button reads Confirm) and sends nothing; the second sends ONE hr_hunt_party_leave for this slot. */
  await t('UI-LEAVE-ASK', async () => {
    const srv = fakeServer();
    const acc = account(M, srv), cs = (await acc.open(0)).session;
    const sc = { pending: false, msg: '' };
    const leaves = () => srv.calls.filter((c) => c[0] === 'hr_hunt_party_leave').length;
    const before = leaves();
    M.PP.leaveOrDisband({ account: acc }, cs, sc, () => {}, 'leave');
    await new Promise((r) => setTimeout(r, 20));
    if (leaves() !== before || sc.msg !== 'Leave the party?' || M.PP.leaveWord(sc) !== 'Confirm') return 'the first press reads ' + JSON.stringify([leaves() - before, sc.msg, M.PP.leaveWord(sc)]);
    M.PP.leaveOrDisband({ account: acc }, cs, sc, () => {}, 'leave');
    for (let i = 0; i < 50 && sc.pending !== false; i++) await new Promise((r) => setTimeout(r, 10));
    await new Promise((r) => setTimeout(r, 20));
    const sent = srv.calls.filter((c) => c[0] === 'hr_hunt_party_leave').slice(before);
    return (sent.length === 1 && sent[0][1].p_slot === 0 && M.PP.leaveWord(sc) === 'Leave Party') || 'the second press sent ' + JSON.stringify(sent.map((c) => c[1])) + ', the button reads ' + M.PP.leaveWord(sc);
  });

  /* UI-LEAVE-OWN (newcomer audit v0.3.10: "the leader's Leave brought only the leader home, the other three kept hunting"; PRIORITY_BOARD
     2026-12-11 item 4 Part A). A top-bar Leave still ends only its own hero (12-08, LEAVES_ALONE); the party board carries ONE press for the
     account's own heroes out in the party: "Leave, all four" / "all three" / "both", on any seat; none for one own hero (a friend's party);
     the first press arms it ("Press again to confirm") and sends nothing, the second sends each own hero's own Leave, never a friend's seat. */
  await t('UI-LEAVE-OWN', async () => {
    const PID = '66666666-0000-4000-8000-000000000020', FRIEND = '99999999-0000-4000-8000-000000000021';
    const log = [];
    const mk = (slot, out, people, together = true) => {
      const h = { slot, status: 'open', out };
      h.read = (k) => (k === 'party' ? { id: PID, hunt: 'millrace_sewer', max: 4, open: false, self_seat: slot, leader_seat: 0, hold_seat: null, leave_together: together,
        members: [0, 1, 2, 3].map((n) => ({ seat: n, hunting: true, name: 'H' + n, level: 8, weapon: 'club', hp: 1, hp_max: 1, away: false })) }
        : k === 'party_people' ? people : k === 'hunt' ? { session_id: 's' + slot, hunt_id: 'millrace_sewer', ended: !h.out } : k === 'name' ? 'H' + slot : undefined);
      h.leaveAt = () => null;
      h.leaveCountdown = () => null;
      h.leaveHunt = async () => { log.push('leave:' + slot); h.out = false; return { ok: true }; };
      h.load = async () => true;
      return h;
    };
    const own = [0, 1, 2, 3].map((n) => ({ seat: n, user: UID, slot: n, name: 'H' + n }));
    const shown = (acct, cs, sc = {}) => {
      const dom = fakeDom();
      M.PL.patchLeaveOwn(dom.el, M.PL.leaveOwnView(acct, cs), sc);
      const b = dom.el.querySelector('[data-hs-act="leave-own"]');
      return b.hidden ? '-' : b.textContent;
    };
    const four = [0, 1, 2, 3].map((n) => mk(n, true, own));
    const acct = { userId: UID, characters: () => four };
    const words = [0, 3].map((i) => shown(acct, four[i]));
    if (words.join('|') !== 'Leave Hunt (All 4)|Leave Hunt (All 4)') return 'an own four reads ' + JSON.stringify(words) + ' on the leader and a seat';
    /* ...on the party board itself only where the hunt bar's Leave Hunt does not already take them all (iron play-test P2-17: printed twice):
       on "All come home" the bar says it, on "The rest hunt on" the board's press is the only one */
    const boardOf = (heroes) => { const board = fakeDom(); M.PP.renderPartyPanel.patch(board.el, { character: heroes[0], account: { userId: UID, characters: () => heroes }, doc: board.doc, glyphs: {} });
      const bb = board.el.querySelector('[data-hs-act="leave-own"]'); return bb.hidden ? '-' : bb.textContent; };
    if (boardOf(four) !== '-') return 'the party board prints the hunt bar\'s press again: ' + JSON.stringify(boardOf(four));
    const restFour = [0, 1, 2, 3].map((n) => mk(n, true, own, false));
    if (boardOf(restFour) !== 'Leave Hunt (All 4)') return 'on The rest hunt on the party board draws ' + JSON.stringify(boardOf(restFour));
    const pair = [mk(0, true, own), mk(1, true, own), mk(2, false, own), mk(3, false, own)];
    if (shown({ userId: UID, characters: () => pair }, pair[1]) !== 'Leave Hunt (Both)') return 'two of four out reads ' + shown({ userId: UID, characters: () => pair }, pair[1]);
    const lone = [mk(0, true, own), mk(1, false, own), mk(2, false, own), mk(3, false, own)];
    if (shown({ userId: UID, characters: () => lone }, lone[0]) !== '-') return 'one own hero out still shows the press';
    /* a friend's party: two own seats out and two of the friend's, "Leave, both", and the press never asks for the friend's seats */
    const mixed = [{ seat: 0, user: UID, slot: 0, name: 'H0' }, { seat: 1, user: UID, slot: 1, name: 'H1' }, { seat: 2, user: FRIEND, slot: 0, name: 'F0' }, { seat: 3, user: FRIEND, slot: 1, name: 'F1' }];
    const mine = [mk(0, true, mixed), mk(1, true, mixed)];
    const macct = { userId: UID, characters: () => mine };
    const sc = {};
    if (shown(macct, mine[0], sc) !== 'Leave Hunt (Your Heroes)') return 'two own heroes beside a friend read ' + shown(macct, mine[0], sc);
    /* the first press arms and sends nothing; the second sends each own Leave once */
    let paints = 0;
    const repaint = () => { paints++; };
    if (M.PL.leaveOwnAct({ account: macct }, mine[0], sc, repaint, 'leave-own') !== true || log.length || sc.leaveOwnArmed !== true) return 'the first press sent ' + JSON.stringify(log);
    if (shown(macct, mine[0], sc) !== 'Press again to confirm') return 'armed, the press reads ' + shown(macct, mine[0], sc);
    M.PL.leaveOwnAct({ account: macct }, mine[0], sc, repaint, 'leave-own');
    for (let i = 0; i < 50 && sc.pending !== false; i++) await new Promise((res) => setTimeout(res, 5));
    if (log.join() !== 'leave:0,leave:1') return 'the second press sent ' + JSON.stringify(log);
    if (M.PL.leaveOwnAct({ account: macct }, mine[0], sc, repaint, 'rule-all-home') !== false) return 'the press answers for another control';
    /* THE HUNT BAR'S LEAVE (beta audit 2026-12-18: it took one of four home, the rest hunted on unsaid): all of an own party, by its word, on the
       second press; beside a friend's seats every own hero, never the friend's (the second sense audit 2026-12-27: they hunted on without their tank) */
    const bar = async (account, cs) => {
      log.length = 0;
      const dom = fakeDom(), btn = dom.el.querySelector('.is-leave'), ctx = { character: cs, account, now: () => 0, wm: { openIds: () => [], isOpen: () => false, rows: () => [] } };
      M.TB.renderHuntTopbar.patch(dom.el, ctx);
      const own = btn.querySelector('.ht-leave-own'), word = own.hidden ? '-' : own.textContent;
      await M.TB.renderHuntTopbar.act(ctx, dom.el, 'leave', { type: 'click' }, btn);
      const first = log.length;
      await M.TB.renderHuntTopbar.act(ctx, dom.el, 'leave', { type: 'click' }, btn);
      return word + '|' + first + '|' + log.join();
    };
    const again = [0, 1, 2, 3].map((n) => mk(n, true, own));
    const mineAgain = [mk(0, true, mixed), mk(1, true, mixed)];
    const bars = [await bar({ userId: UID, characters: () => again }, again[2]), await bar({ userId: UID, characters: () => mineAgain }, mineAgain[0])];
    /* ...and on the line "The rest hunt on" it takes its one hero, as the coach's "Send one to cook" teaches */
    const rest = [0, 1, 2, 3].map((n) => mk(n, true, own, false));
    bars.push(await bar({ userId: UID, characters: () => rest }, rest[0]));
    if (bars[0] !== 'Leave Hunt (All 4)|0|leave:2,leave:0,leave:1,leave:3' || bars[1] !== 'Leave Hunt (Your Heroes)|0|leave:0,leave:1' || bars[2] !== '-|0|leave:0') return 'the hunt bar\'s Leave in an own four, then beside a friend: ' + JSON.stringify(bars);
    return true;
  });

  /* UI-FRIEND-HOME (friends flow follow-ups 2026-12-13, played on two accounts): a Join on a hero out hunting read "Leave the hunt, then
     Join"; the two heroes that stepped out read two lines and nothing sent them hunting. The Join brings home the joiner and ONE party mate (a
     four's share with one friend is two, the rest hunt on) and joins asking for that mate first. Since 1268-leave-then.sql (critic audit
     2026-12-13 "still open, needs a server lane" 1) the press is ONE intent: the SERVER sends them home and joins once they are, page open or
     closed; the page sends no Leave and no second Join, and only reads the plan the envelope carries. Same for an Invite from a hunt. The
     stepped-out pair's notices stand as ONE line whose press opens the pair leader's Hunts. */
  await t('UI-FRIEND-HOME', async () => {
    const PID = '66666666-0000-4000-8000-000000000010', INV = '33333333-0000-4000-8000-000000000002', PLAN = '99999999-0000-4000-8000-000000000013';
    const F = '22222222-0000-4000-8000-000000000003';
    const log = [];
    let plan = null;   // the server's plan, as every envelope of a hero it names carries it (hr_leave_then_view)
    const mk = (slot, weapon, out, party = PID) => {
      const h = { slot, status: 'open', out };
      h.read = (k) => (k === 'party' ? (party ? { id: party, hunt: null, max: 4, open: false, self_seat: slot, leader_seat: 0, hold_seat: null,
        members: [0, 1, 2, 3].map((n) => ({ seat: n, hunting: out, name: 'H' + n, level: 8, weapon: 'club', hp: 1, hp_max: 1, away: false })) } : undefined)
        : k === 'party_people' ? [0, 1, 2, 3].map((n) => ({ seat: n, user: UID, slot: n, name: 'H' + n }))
        : k === 'hunt' ? { session_id: 's' + slot, hunt_id: 'millrace_sewer', ended: !h.out }
        : k === 'leave_then' ? { plan }
        : k === 'role' ? { weapon } : k === 'name' ? 'H' + slot : undefined);
      h.leaveAt = () => null;
      h.leaveHunt = async () => { log.push('leave:' + slot); return { ok: true }; };
      h.load = async () => { log.push('load:' + slot); return true; };
      h.inviteByName = async (n) => { log.push('byname:' + n); return { ok: true }; };
      return h;
    };
    const waiting = (kind, actor, heroes) => ({ id: PLAN, kind, state: 'waiting', actor, heroes, name: 'Bryn', why: null, result: null });
    /* the server: a Join or Invite from a hunt answers pending with the plan; any other verb answers at once */
    const server = (answer) => ({ rpc: async (n, a) => { log.push(n + ':' + JSON.stringify(a)); return { ok: true, body: answer(n, a) }; } });
    const four = [mk(0, 'club', true), mk(1, 'shield', true), mk(2, 'bow', true), mk(3, 'staff', true)];
    const acct = { userId: UID, characters: () => four, server: server((n, a) => {
      if (n !== 'hr_hunt_leave_join') return { ok: true, joined: ['H0'] };
      plan = waiting('join', a.p_slot, [a.p_slot].concat(a.p_leave));
      return { ok: true, pending: true, leave_then: { plan } };
    }) };
    const home = M.PH.joinHomeOf(acct, four[0]).map((h) => h.slot).join();
    if (home !== '0,3') return 'a hunting four brings home ' + JSON.stringify(home) + ' to join (want the joiner and its healer, the rest hunt on)';
    /* the sweep finishes the plan on the server between two reads: the page only reads how it ended */
    let reads = 0;
    const finish = (p) => async () => { if (++reads === 2) { log.push('sweep'); plan = Object.assign({}, plan, p); } };
    const r = await M.PH.homeThenJoin(acct, four[0], INV, { pause: finish({ state: 'done', result: { joined: ['H0', 'H3'], stepped_out: ['Ivo'], passed: [] } }), tries: 5 });
    const sent = log.filter((x) => x.startsWith('hr_'));
    if (sent.length !== 1 || log.some((x) => x.startsWith('leave:'))) return 'the Join from a hunt was more than ONE intent, or the page sent a Leave: ' + JSON.stringify(log);
    const args = JSON.parse(sent[0].slice(sent[0].indexOf(':') + 1));
    if (!sent[0].startsWith('hr_hunt_leave_join:') || args.p_slot !== 0 || args.p_invite !== INV || JSON.stringify(args.p_bring) !== '[3,1,2]'
        || JSON.stringify(args.p_leave) !== '[3]' || typeof args.p_idem !== 'string' || Object.keys(args).length !== 5) return 'the Join from a hunt sent ' + sent[0] + ' (want the invite, the bring list healer first, and the mate that comes home)';
    if (!r.ok || r.cameHome !== true || r.joined.join() !== 'H0,H3' || r.pending) return 'the Join from a hunt read ' + JSON.stringify(r);
    if (M.PW.joinedWords(r) !== 'H0 and H3 joined the party.') return 'the Join from a hunt reads ' + JSON.stringify(M.PW.joinedWords(r));
    if (!['load:1', 'load:2'].every((x) => log.slice(log.indexOf('sweep')).includes(x))) return 'the company left hunting was not read when the plan finished: ' + JSON.stringify(log);
    /* still walking home when the page stops reading: pending (the server joins when they are home), nothing more sent */
    log.length = 0; plan = null; reads = 0;
    const slow = await M.PH.homeThenJoin(acct, four[0], INV, { pause: async () => {}, tries: 2 });
    if (!slow.ok || slow.pending !== true || log.filter((x) => x.startsWith('hr_')).length !== 1) return 'a plan still waiting read ' + JSON.stringify([slow, log]);
    /* a plan the server dropped answers its reason and names the hero; a refusal at the press names it too */
    plan = null; reads = 0;
    const gone = await M.PH.homeThenJoin(acct, four[0], INV, { pause: finish({ state: 'dropped', why: 'invite_expired' }), tries: 5 });
    if (gone.ok !== false || gone.error !== 'invite_expired' || gone.name !== 'H0' || gone.cameHome !== true) return 'a dropped plan read ' + JSON.stringify(gone);
    const no = { userId: UID, characters: () => four, server: server(() => ({ ok: false, error: 'hunt_leaving' })) };
    const nr = await M.PH.homeThenJoin(no, four[0], INV, { pause: async () => {}, tries: 2 });
    if (nr.ok !== false || nr.error !== 'hunt_leaving' || nr.name !== 'H0') return 'a refused Join from a hunt read ' + JSON.stringify(nr);
    /* a hero waiting in town comes instead of a hunter: only the joiner leaves (p_leave empty) */
    const town = [mk(0, 'club', true), mk(1, 'shield', true), mk(2, 'staff', false, null)];
    if (M.PH.joinHomeOf({ userId: UID, characters: () => town }, town[0]).map((h) => h.slot).join() !== '0') return 'a hunter was brought home while a hero waited in town';
    log.length = 0; plan = null;
    await M.PH.homeThenJoin({ userId: UID, characters: () => town, server: acct.server }, town[0], INV, { pause: async () => {}, tries: 1 });
    const tl = log.find((x) => x.startsWith('hr_hunt_leave_join:'));
    if (!tl || JSON.stringify(JSON.parse(tl.slice(tl.indexOf(':') + 1)).p_leave) !== '[]') return 'a hero waiting in town still sent a hunter home: ' + JSON.stringify(log);
    /* a hero in town joins at once, the plain Join */
    if (M.PH.joinHomeOf(acct, mk(0, 'club', false)).length !== 0) return 'a hero in town leaves a hunt to join';
    log.length = 0;
    const inTownJoin = await M.PH.homeThenJoin(acct, mk(0, 'club', false), INV, { pause: async () => {}, tries: 1 });
    if (!inTownJoin.ok || log.filter((x) => x.startsWith('hr_')).map((x) => x.slice(0, x.indexOf(':'))).join() !== 'hr_hunt_party_join_with') return 'a Join in town sent ' + JSON.stringify(log);
    /* AN INVITE FROM A HUNT IS ONE PRESS (blind playthrough 2026-12-13: "Leave your hunt to invite", then four more presses), now ONE intent:
       the server brings the hero home when the invite needs it and invites once it is; the page sends no Leave and no second invite */
    const lone = mk(0, 'club', true, null);
    const ia = { userId: UID, characters: () => [lone], server: server((n, a) => {
      if (n !== 'hr_hunt_leave_invite') return { ok: true, seats: [] };
      plan = waiting('invite', a.p_slot, [a.p_slot]);
      return { ok: true, pending: true, leave_then: { plan } };
    }) };
    log.length = 0; plan = null; reads = 0;
    const ir = await M.PH.homeThenInvite(ia, lone, { id: F, slot: 1 }, { pause: finish({ state: 'done', result: { invited: 'Bryn' } }), tries: 5 });
    const isent = log.filter((x) => x.startsWith('hr_'));
    const iargs = isent.length ? JSON.parse(isent[0].slice(isent[0].indexOf(':') + 1)) : {};
    if (isent.length !== 1 || !isent[0].startsWith('hr_hunt_leave_invite:') || iargs.p_target !== F || iargs.p_target_slot !== 1 || iargs.p_name !== null
        || log.some((x) => x.startsWith('leave:'))) return 'an invite from a hunt ran ' + JSON.stringify(log);
    if (!ir.ok || ir.cameHome !== true || ir.invited !== 'Bryn') return 'an invite from a hunt read ' + JSON.stringify(ir);
    /* by name (a friend row with no account id the menu holds) */
    log.length = 0; plan = null;
    await M.PH.homeThenInvite(ia, lone, { name: 'Bryn' }, { pause: async () => {}, tries: 1 });
    const nargs = JSON.parse(log[0].slice(log[0].indexOf(':') + 1));
    if (!log[0].startsWith('hr_hunt_leave_invite:') || nargs.p_name !== 'Bryn' || nargs.p_target !== null) return 'an invite by name from a hunt sent ' + JSON.stringify(log);
    /* an invite the server sent at once (the hero already in a party) reads now, no plan waited on */
    const nowA = { userId: UID, characters: () => [lone], server: server(() => ({ ok: true, now: true, invited: 'Bryn' })) };
    log.length = 0; plan = null;
    const nowR = await M.PH.homeThenInvite(nowA, lone, { id: F, slot: null }, { pause: async () => { log.push('pause'); }, tries: 3 });
    if (!nowR.ok || nowR.now !== true || nowR.invited !== 'Bryn' || nowR.pending || log.includes('pause')) return 'an invite sent at once read ' + JSON.stringify([nowR, log]);
    /* in town: the plain invite (by id, or by name), never the plan verb */
    log.length = 0;
    const home0 = mk(0, 'club', false, null);
    await M.PH.homeThenInvite({ userId: UID, characters: () => [home0], server: ia.server }, home0, { id: F, slot: 2 }, { pause: async () => {}, tries: 1 });
    await M.PH.homeThenInvite({ userId: UID, characters: () => [home0], server: ia.server }, home0, { name: 'Bryn' }, { pause: async () => {}, tries: 1 });
    if (log.filter((x) => !x.startsWith('load:')).map((x) => x.slice(0, x.indexOf(':'))).join() !== 'hr_hunt_party_invite_player,byname') return 'an invite in town sent ' + JSON.stringify(log);
    /* a hero that hides is no player by id (1653-hidden-hero-doors.sql): the name the menu holds is asked next, once, in town and from a hunt */
    const hides = { userId: UID, characters: () => [home0], server: server((n, a) => (a.p_target ? { ok: false, error: 'no_player' } : { ok: true, now: true, invited: 'Bryn' })) };
    const sentBy = () => log.filter((x) => !x.startsWith('load:')).map((x) => x.slice(0, x.indexOf(':'))).join();
    log.length = 0;
    await M.PH.homeThenInvite(hides, home0, { id: F, slot: 2, name: 'Bryn' }, { pause: async () => {}, tries: 1 });
    if (sentBy() !== 'hr_hunt_party_invite_player,byname') return 'a hidden hero with a name, in town, sent ' + JSON.stringify(log);
    log.length = 0;
    const hr = await M.PH.homeThenInvite({ ...hides, characters: () => [lone] }, lone, { id: F, slot: 2, name: 'Bryn' }, { pause: async () => {}, tries: 1 });
    if (sentBy() !== 'hr_hunt_leave_invite,hr_hunt_leave_invite' || hr.invited !== 'Bryn') return 'a hidden hero with a name, from a hunt, sent ' + JSON.stringify(log);
    log.length = 0;
    const none = await M.PH.homeThenInvite(hides, home0, { id: F, slot: 2 }, { pause: async () => {}, tries: 1 });
    if (sentBy() !== 'hr_hunt_party_invite_player' || none.error !== 'no_player') return 'a hidden hero with no name sent ' + JSON.stringify(log);
    /* the stepped-out pair: one line in both names, opening the leader's Hunts */
    const PAIR = '77777777-0000-4000-8000-000000000011';
    const note = { id: '88888888-0000-4000-8000-000000000012', kind: 'room', who: 'Bryn', hunt: null, risk: null };
    const pairOf = (slot, self) => ({ slot, status: 'open', read: (k) => (k === 'party' ? { id: PAIR, hunt: null, max: 4, open: false, self_seat: self, leader_seat: 0, hold_seat: null,
      members: [{ seat: 0, hunting: false, name: 'Ivo' }, { seat: 1, hunting: false, name: 'Fay' }] } : k === 'party_notices' ? [note]
      : k === 'party_people' ? [{ seat: 0, user: UID, slot: 3, name: 'Ivo' }, { seat: 1, user: UID, slot: 2, name: 'Fay' }] : undefined) });
    const ivo = pairOf(3, 0), fay = pairOf(2, 1);
    const pa = { characters: () => [fay, ivo] };
    const who = (o) => (o === ivo ? 'Ivo' : 'Fay');
    const w1 = M.PEL.warnedOf(pa, fay, note, who), w2 = M.PEL.warnedOf(pa, ivo, note, who);
    if (!w1 || w1.names !== 'Fay and Ivo' || w1.go !== 3 || w2.go !== 3 || !w2 || w1.seat !== w2.seat || w1.party !== PAIR) return 'the stepped-out pair reads ' + JSON.stringify([w1, w2]);
    if (M.PW.noticeWords(note, { name: w1.names }) !== 'Bryn joined, so Fay and Ivo stepped out to make room') return 'the line reads ' + JSON.stringify(M.PW.noticeWords(note, { name: w1.names }));
    if (!/button: t\('party\.room_hunt', \{ names: w\.names \}\), go: w\.go/.test(readFileSync(new URL('../src/shell/alerts.js', import.meta.url), 'utf8'))) return 'the press names nobody: it opens the hunts of the pair, not of the friend';
    return true;
  });

  await t('PR-5', async () => {
    const engine = M.LE.createLiveEngine({ items: {}, monsters: {} });
    let section = andyParty({ hunting: true });
    const cs = { read: (k) => (k === 'party' ? section : undefined), live: engine };
    const dom = fakeDom();
    const ctx = { character: cs, account: null, doc: dom.doc, glyphs: {} };
    const want = (v, rows, holding, note, what) => (v.rows === rows && v.holding === holding && v.note === note) || what + ' reads ' + JSON.stringify(v);
    if (!andySeed(M, engine, { runs: 0 })) return 'the live engine did not take the start point';
    const lap0 = want(panelShown(M, dom, ctx), 'Eddie:Holding this lap|Hank:|Apollo:|Fremulon:Holds next lap', 'Eddie', TURNS_NOTE, "lap 0 (the leader's tank holds first)");
    if (lap0 !== true) return lap0;
    andySeed(M, engine, { runs: 1 });
    const lap1 = want(panelShown(M, dom, ctx), 'Eddie:Holds next lap|Hank:|Apollo:|Fremulon:Holding this lap', 'Fremulon', TURNS_NOTE, 'lap 1 (the turn moved on)');
    if (lap1 !== true) return lap1;
    /* back in town: the party is listed, its tanks say nothing (the engine may still hold the last world) */
    section = andyParty({ hunting: false });
    const town = want(panelShown(M, dom, ctx), 'Eddie:|Hank:|Apollo:|Fremulon:', '', TURNS_NOTE, 'in town');
    if (town !== true) return town;
    /* the next hunt: the lines come back, from ITS start point (Fremulon now far weaker: 500 < 90% of 616) */
    section = andyParty({ hunting: true });
    engine.stop();
    const none = want(panelShown(M, dom, ctx), 'Eddie:|Hank:|Apollo:|Fremulon:', '', TURNS_NOTE, 'a hunt with no engine running');
    if (none !== true) return none;
    andySeed(M, engine, { runs: 0, frem: 500 });
    return want(panelShown(M, dom, ctx), 'Eddie:Holds every lap|Hank:|Apollo:|Fremulon:Too weak to hold', 'Eddie',
      'The strongest tank holds every lap. A tank under 90% of max health is skipped.', 'the next hunt, a weak second tank');
  });

  /* PR-6 WHO HOLDS THE PACK, THE LEADER'S CHOICE (Tyler 2026-10-22): with two or more tanks the LEADER sees
     "Take turns | One tank holds"; "One tank holds" is ONE hr_party_hold_set naming the pull leader's tank (only
     the slot, the seat and a key), the switch is off while it is in flight, and it shows only what the server
     answered (hold_seat). The pick lists the party's tanks; a press on another names its seat; a refusal reads in
     words and changes nothing; a press on what the server holds sends nothing. A reload shows the pick still set.
     Every other seat sees the switch read-only and cannot send. */
  await t('PR-6', async () => {
    const srv = fakeServer();
    srv.env[0].party = andyParty({ hunting: false });
    srv.env[1].party = andyParty({ hunting: false, self: 3 });
    const base = srv.rpc;
    srv.rpc = async (name, args) => {
      if (name !== 'hr_party_hold_set') return base(name, args);
      srv.calls.push([name, args]);
      if (srv.reply.ok === false) return { ok: true, status: 200, body: clone(srv.reply) };
      for (const e of Object.values(srv.env)) if (e.party) e.party.hold_seat = args.p_seat;
      return { ok: true, status: 200, body: { ok: true } };
    };
    const acc = account(M, srv);
    const cs = (await acc.open(0)).session;
    if (!cs) return 'the fixture character did not open';
    const dom = fakeDom();
    const ctx = { character: cs, account: acc, doc: dom.doc, glyphs: {} };
    const btn = (act) => dom.el.querySelector('[data-hs-act="' + act + '"]');
    const tanksShown = () => dom.el.querySelector('.hp-hold-tanks').kids.map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(',');
    const press = async (act, b) => {
      M.PP.renderPartyPanel.act(ctx, dom.el, act, { type: 'click' }, b || btn(act));
      const inFlight = btn('hold-turns').disabled === true && btn('hold-one').disabled === true;
      for (let i = 0; i < 40 && dom.el.querySelector('.hp-msg').textContent === 'Saving…'; i++) await new Promise((res) => setTimeout(res, 5));
      return inFlight;
    };
    let v = panelShown(M, dom, ctx);
    if (dom.el.querySelector('.hp-hold').hidden || dom.el.querySelector('.hp-hold').classList.contains('is-read')) return 'the leader of a two-tank party has no switch';
    if (btn('hold-turns').getAttribute('aria-pressed') !== 'true' || btn('hold-one').getAttribute('aria-pressed') !== 'false' || btn('hold-one').disabled) return 'the switch does not show the server’s "Take turns"';
    if (!dom.el.querySelector('.hp-hold-tanks').hidden || v.note !== TURNS_NOTE) return 'with "Take turns" the switch reads ' + JSON.stringify({ tanks: tanksShown(), note: v.note });
    /* One tank holds: ONE intent naming the pull leader's tank (Eddie, seat 0), off while in flight */
    srv.calls.length = 0;
    srv.reply = { ok: true };
    const off = await press('hold-one');
    if (!off) return 'the switch stayed on while "One tank holds" was in flight';
    const sent = srv.calls.filter((c) => c[0] === 'hr_party_hold_set');
    if (sent.length !== 1 || Object.keys(sent[0][1]).sort().join() !== 'p_idem,p_seat,p_slot' || sent[0][1].p_seat !== 0 || sent[0][1].p_slot !== 0) return '"One tank holds" sent ' + JSON.stringify(sent);
    if (!srv.calls.some((c) => c[0] === 'hr_load')) return 'the answer was not re-read';
    v = panelShown(M, dom, ctx);
    const EDDIE = 'Eddie holds every lap, Fremulon takes over if Eddie leaves';
    if (btn('hold-one').getAttribute('aria-pressed') !== 'true' || tanksShown() !== 'Eddie*,Fremulon' || v.note !== EDDIE) return 'after the answer the switch reads ' + JSON.stringify({ tanks: tanksShown(), note: v.note });
    /* a reload: a new session over the same server shows the pick still set */
    const acc2 = account(M, srv);
    const cs2 = (await acc2.open(0)).session;
    const dom2 = fakeDom();
    const v2 = panelShown(M, dom2, { character: cs2, account: acc2, doc: dom2.doc, glyphs: {} });
    if (dom2.el.querySelector('[data-hs-act="hold-one"]').getAttribute('aria-pressed') !== 'true' || v2.note !== EDDIE) return 'after a reload the pick reads ' + JSON.stringify(v2.note);
    /* a refusal reads in words, re-reads the leader ONCE (A20) and changes nothing; then Fremulon by his seat */
    const fremulon = () => dom.el.querySelector('.hp-hold-tanks').kids.find((b) => b.textContent === 'Fremulon');
    srv.calls.length = 0;
    srv.reply = { ok: false, error: 'not_a_tank' };
    await press('hold-seat', fremulon());
    v = panelShown(M, dom, ctx);
    if (dom.el.querySelector('.hp-msg').textContent !== 'Requires a sword and shield') return 'the refusal reads ' + JSON.stringify(dom.el.querySelector('.hp-msg').textContent);
    if (srv.calls.filter((c) => c[0] === 'hr_load').length !== 1 || tanksShown() !== 'Eddie*,Fremulon') return 'a refusal changed the switch (or re-read ' + srv.calls.filter((c) => c[0] === 'hr_load').length + ' times, want 1): ' + tanksShown();
    srv.calls.length = 0;
    srv.reply = { ok: true };
    await press('hold-seat', fremulon());
    const third = srv.calls.filter((c) => c[0] === 'hr_party_hold_set');
    if (third.length !== 1 || third[0][1].p_seat !== 3) return 'a press on Fremulon sent ' + JSON.stringify(third);
    v = panelShown(M, dom, ctx);
    if (tanksShown() !== 'Eddie,Fremulon*' || v.note !== 'Fremulon holds every lap, Eddie takes over if Fremulon leaves') return 'after Fremulon the switch reads ' + JSON.stringify({ tanks: tanksShown(), note: v.note });
    srv.calls.length = 0;
    await press('hold-seat', fremulon());
    await press('hold-one');
    if (srv.calls.length) return 'a press on what the server already holds sent ' + JSON.stringify(srv.calls.map((c) => c[0]));
    /* in a hunt, One tank holds names the hunt's PULL leader's tank (here Fremulon pulls), not the first by seat */
    const pulling = Object.assign(andyParty({ hunting: true }), { leader: 20 });
    const pv = M.PP.liveRoster({ read: (k) => (k === 'party' ? pulling : undefined) }, M.PP.rosterOf({ read: (k) => (k === 'party' ? pulling : undefined) })).hold;
    if (pv.fallback !== 3) return 'with Fremulon pulling, One tank holds would name seat ' + pv.fallback + ', not his 3';
    /* Take turns names no seat */
    await press('hold-turns');
    const turns = srv.calls.filter((c) => c[0] === 'hr_party_hold_set');
    if (turns.length !== 1 || turns[0][1].p_seat !== null) return '"Take turns" sent ' + JSON.stringify(turns);
    /* a member (Fremulon's own character, seat 3) sees the switch read-only and cannot send */
    const member = (await acc.open(1)).session;
    const dom3 = fakeDom();
    const ctx3 = { character: member, account: acc, doc: dom3.doc, glyphs: {} };
    panelShown(M, dom3, ctx3);
    const mb = (act) => dom3.el.querySelector('[data-hs-act="' + act + '"]');
    if (dom3.el.querySelector('.hp-hold').hidden || !dom3.el.querySelector('.hp-hold').classList.contains('is-read') || !mb('hold-turns').disabled || !mb('hold-one').disabled) return 'a member’s switch is not read-only';
    srv.calls.length = 0;
    M.PP.renderPartyPanel.act(ctx3, dom3.el, 'hold-one', { type: 'click' }, mb('hold-one'));
    await new Promise((res) => setTimeout(res, 20));
    return srv.calls.length === 0 || 'a member’s press sent ' + JSON.stringify(srv.calls.map((c) => c[0]));
  });

  /* PR-7 ONE TANK HOLDS, ON THE ROWS (Tyler 2026-10-22), seen by Hank (seat 1): with Fremulon picked, the live
     engine's world says Fremulon "Holds every lap" and Eddie "Guards the party" (no healer in Andy's party); a pick
     made mid-lap waits for the lap: the lap's holder by turns says "Holding this lap" and the pick "Holds every lap
     from next lap". A pick far weaker than the strongest tank warns by name. In town the lines go and the switch and
     its note stay; the next hunt brings the lines back. */
  await t('PR-7', async () => {
    const engine = M.LE.createLiveEngine({ items: {}, monsters: {} });
    let section = andyParty({ hunting: true, self: 1, hold: 3 });
    const cs = { read: (k) => (k === 'party' ? section : undefined), live: engine };
    const dom = fakeDom();
    const ctx = { character: cs, account: null, doc: dom.doc, glyphs: {} };
    const FREM = 'Fremulon holds every lap, Eddie takes over if Fremulon leaves';
    const want = (v, rows, holding, note, warn, what) => (v.rows === rows && v.holding === holding && v.note === note && v.warn === warn) || what + ' reads ' + JSON.stringify(v);
    andySeed(M, engine, { runs: 0, hold: 20, holdNext: 20 });
    const held = want(panelShown(M, dom, ctx), 'Eddie:Guards the party|Hank:|Apollo:|Fremulon:Holds every lap', 'Fremulon', FREM, '', 'the pick in force');
    if (held !== true) return held;
    andySeed(M, engine, { runs: 0, hold: null, holdNext: 20 });
    const pending = want(panelShown(M, dom, ctx), 'Eddie:Holding this lap|Hank:|Apollo:|Fremulon:Holds every lap from next lap', 'Eddie', FREM, '', 'a pick made mid-lap');
    if (pending !== true) return pending;
    section = andyParty({ hunting: true, self: 1, hold: 3, frem: 500 });
    andySeed(M, engine, { runs: 0, hold: 20, holdNext: 20, frem: 500 });
    const weak = want(panelShown(M, dom, ctx), 'Eddie:Guards the party|Hank:|Apollo:|Fremulon:Holds every lap', 'Fremulon', FREM, 'Fremulon has much less health than Eddie.', 'a weak pick');
    if (weak !== true) return weak;
    section = andyParty({ hunting: false, self: 1, hold: 3 });
    const town = want(panelShown(M, dom, ctx), 'Eddie:|Hank:|Apollo:|Fremulon:', '', FREM, '', 'in town');
    if (town !== true) return town;
    if (dom.el.querySelector('.hp-hold').hidden) return 'the switch went with the hunt';
    section = andyParty({ hunting: true, self: 1, hold: 3 });
    andySeed(M, engine, { runs: 2, hold: 20, holdNext: 20 });
    return want(panelShown(M, dom, ctx), 'Eddie:Guards the party|Hank:|Apollo:|Fremulon:Holds every lap', 'Fremulon', FREM, '', 'the next hunt');
  });

  /* PR-8b WHEN A HERO DIES OR A BAG FILLS (1913-party-fall-together.sql; owner 2026-12-23: one of four hunted on alone all night): the second line under the
     first, its own pick, its own intent. The answer carries every own seat's envelope, so nothing is asked for again; the first line never moves with it. */
  await t('PR-8b', async () => {
    const srv = fakeServer(), base = srv.rpc, SET = 'hr_party_fall_together_set';
    srv.env[0].party = Object.assign(andyParty({ hunting: false }), { leave_together: true, fall_together: false });
    srv.env[1].party = Object.assign(andyParty({ hunting: false, self: 3 }), { leave_together: true, fall_together: false });
    srv.rpc = async (name, args) => {
      if (!/_together_set$/.test(name)) return base(name, args);
      srv.calls.push([name, args]);
      if (srv.reply.ok === false) return { ok: true, status: 200, body: clone(srv.reply) };
      for (const e of Object.values(srv.env)) { if (name === SET) e.party.fall_together = args.p_on; else e.party.leave_together = args.p_on; e.version = ++srv.version; }
      return { ok: true, status: 200, body: { ok: true, fall_together: args.p_on, envelopes: clone(srv.env) } };
    };
    const acc = account(M, srv), cs = (await acc.open(0)).session, other = (await acc.open(1)).session;
    const dom = fakeDom(), dom3 = fakeDom(), ctx = { character: cs, account: acc, doc: dom.doc, glyphs: {} }, ctx3 = { character: other, account: acc, doc: dom3.doc, glyphs: {} };
    /* the second line as shown: hidden "-", else its label, each pick on (+) or off (.), enabled (e) or not (x); then the first line's picks */
    const at = (d, act) => { const x = d.el.querySelector('[data-hs-act="' + act + '"]'); return (x.getAttribute('aria-pressed') === 'true' ? '+' : '.') + (x.disabled ? 'x' : 'e'); };
    const lines = (d, c) => { panelShown(M, d, c); return (d.el.querySelector('.hp-fall').hidden ? '-' : d.el.querySelector('.hp-fall-label').textContent + ':' + at(d, 'fall-hunt-on') + at(d, 'fall-all-home')) + '/' + at(d, 'rule-hunt-on') + at(d, 'rule-all-home'); };
    const press = async (act) => {
      srv.calls.length = 0;
      M.PP.renderPartyPanel.act(ctx, dom.el, act, { type: 'click' }, dom.el.querySelector('[data-hs-act="' + act + '"]'));
      const during = lines(dom, ctx);
      for (let i = 0; i < 40 && dom.el.querySelector('.hp-msg').textContent === M.PT.t('heroes.sending'); i++) await new Promise((res) => setTimeout(res, 5));
      return during;
    };
    const LABEL = 'When a Hero Dies or a Bag Fills', READ = LABEL + ' (Set by Eddie)';
    if (lines(dom, ctx) !== LABEL + ':+e.e/.e+e' || lines(dom3, ctx3) !== READ + ':+x.x/.x+x') return 'the seats read ' + JSON.stringify([lines(dom, ctx), lines(dom3, ctx3)]);
    if (!/^Everyone Returns ends the hunt for the whole party/.test(dom.el.querySelector('.hp-fall').getAttribute('title') || '')) return 'the second line\'s tip reads ' + dom.el.querySelector('.hp-fall').getAttribute('title');
    const during = await press('fall-all-home'), sent = srv.calls.map((c) => c[0]).join();
    if (during !== LABEL + ':+x.x/.x+x') return 'in flight the lines read ' + during;
    if (sent !== SET || srv.calls[0][1].p_on !== true || Object.keys(srv.calls[0][1]).sort().join() !== 'p_idem,p_on,p_slot') return 'the press sent ' + JSON.stringify(srv.calls) + ' (want the one verb, its answer holding both seats)';
    if (lines(dom, ctx) !== LABEL + ':.e+e/.e+e' || lines(dom3, ctx3) !== READ + ':.x+x/.x+x') return 'after the answer the seats read ' + JSON.stringify([lines(dom, ctx), lines(dom3, ctx3)]);
    /* the first line's press leaves the second where it is; a press on what the server holds, or on a seat that does not lead, sends nothing */
    await press('rule-hunt-on');
    if (lines(dom, ctx) !== LABEL + ':.e+e/+e.e') return 'the first line\'s press left ' + lines(dom, ctx);
    await press('fall-all-home');
    M.PP.renderPartyPanel.act(ctx3, dom3.el, 'fall-hunt-on', { type: 'click' }, dom3.el.querySelector('[data-hs-act="fall-hunt-on"]'));
    await new Promise((res) => setTimeout(res, 10));
    if (srv.calls.length) return 'a press that asks for nothing sent ' + JSON.stringify(srv.calls);
    /* a server that does not say the line yet (the page is live before its file) shows no second switch, and the first as before */
    delete srv.env[0].party.fall_together;
    await cs.load();
    return lines(dom, ctx).startsWith('-/') ? true : 'a section with no second line reads ' + lines(dom, ctx);
  });

  /* PR-8c THE SAME TWO LINES WHERE A HUNT IS PLANNED (Tyler 2026-12-24: one of four hunted on after a death and two full bags, "shouldn't there be a setting
     for him to leave also"): Hunts, Preparation, Completion Settings (windows/hunt-after-pane.js). A press on any own hero's page is its own leader's; another
     account's leader is asked nothing; and one hero's new answer makes an older read of the party other than it, so every own hero is read again. */
  await t('PR-8c', async () => {
    const srv = fakeServer(), base = srv.rpc;
    const says = (self, over = {}) => Object.assign(andyParty({ hunting: false, self }), { leave_together: false, fall_together: false }, over);
    srv.env[0].party = says(0); srv.env[1].party = says(3);
    srv.rpc = async (name, args) => {
      if (!/_together_set$/.test(name)) return base(name, args);
      srv.calls.push([name, args]);
      for (const e of Object.values(srv.env)) { e.party[name.includes('fall') ? 'fall_together' : 'leave_together'] = args.p_on; e.version = ++srv.version; }
      return { ok: true, status: 200, body: { ok: true, envelopes: clone(srv.env) } };
    };
    const acc = account(M, srv), lead = (await acc.open(0)).session, other = (await acc.open(1)).session;
    const press = async (cs, act, value) => {
      srv.calls.length = 0;
      let sent = null;
      const took = M.HAP.actAfter({ account: acc, character: cs }, act, { type: 'click' }, { getAttribute: (k) => (k === 'data-value' ? value : null) }, (fn) => { sent = fn(); });
      await sent;
      return took + ' ' + srv.calls.filter((c) => /_together_set$/.test(c[0])).map((c) => c[0] + ':' + c[1].p_slot + ':' + c[1].p_on).join();
    };
    const mark = M.PS.partyMarkOf(lead).key, down = await press(other, 'after-down', 'off');
    if (down !== 'true hr_party_fall_together_set:0:true') return 'Everyone Returns on a member\'s page sent ' + down;
    if (![lead, other].every((c) => M.PS.partyMembershipOf(c).fallTogether === true && M.PS.partyMembershipOf(c).leaveTogether === false)) return 'after it the heroes do not both read Everyone Returns, on that line alone';
    if (M.PS.partyMarkOf(lead).key === mark) return 'the new answer is no news to this account\'s other heroes';
    const falls = await press(lead, 'after-falls', 'off'), same = await press(lead, 'after-down', 'off');
    if (falls !== 'true hr_party_leave_together_set:0:true' || same !== 'true ') return 'the other line sent ' + falls + ', a press on what the server holds ' + same;
    /* the leader is another account's: its answer is read, never sent */
    srv.env[1].party = says(3, { id: '99999999-9999-4999-8999-999999999999' });
    await other.load();
    const theirs = await press(other, 'after-down', 'off');
    return M.HAP.ownLeadOf(acc, other) === null && theirs === 'true ' ? true : 'a press under another account\'s leader sent ' + theirs;
  });

  /* PR-8 THE PARTY'S ONE RULE (1093-party-rule.sql; audit 2026-11-29 R-03): "Out of stamina or supplies", the leader's line, the same on
     every seat. The leader's board carries the switch "The rest hunt on | All come home" as the SERVER says (the party section's
     leave_together); every other seat sees the same switch read-only and who picks it; a section that does not say shows none. A
     press puts the server's pick straight back, sends ONE hr_party_leave_together_set naming only the slot, the yes/no and a key,
     keeps the switch off while it is in flight, and re-reads every own seat of the party (the other seat shows the new rule; a
     reload shows it); a refusal reads in words and changes nothing; a press on what the server holds, or on a seat that does not
     lead, sends nothing. Then the transitions, on the fixture's hunting party: under "The rest hunt on" a member's own end leaves
     this hero hunting and says so ONCE (its row reads how, "Mira: Left the hunt · Tyler hunts on alone"); under "All come home" it
     ends this hero's hunt party_member_left naming that member; the party starts again with the rule as set. R-27: a party of one
     with invites out reads who it waits for. */
  await t('PR-8', async () => {
    const srv = fakeServer();
    srv.env[0].party = Object.assign(andyParty({ hunting: false }), { leave_together: false });
    srv.env[1].party = Object.assign(andyParty({ hunting: false, self: 3 }), { leave_together: false });
    const base = srv.rpc;
    srv.rpc = async (name, args) => {
      if (name !== 'hr_party_leave_together_set') return base(name, args);
      srv.calls.push([name, args]);
      if (srv.reply.ok === false) return { ok: true, status: 200, body: clone(srv.reply) };
      /* the leader's line is the party's: every seat's section reads it */
      if (args.p_slot === 0) for (const e of Object.values(srv.env)) e.party.leave_together = args.p_on;
      return { ok: true, status: 200, body: { ok: true, leave_together: args.p_on } };
    };
    const acc = account(M, srv);
    const cs = (await acc.open(0)).session;
    if (!cs) return 'the fixture character did not open';
    const LABEL = M.PT.t('away.line_falls');
    if (LABEL !== 'When Stamina or Supplies Run Out' || M.PT.t('away.line_hunt_on') !== 'Keep Hunting' || M.PT.t('away.line_all_home') !== 'Everyone Returns') return 'the switch reads ' + LABEL;
    /* (lane/d-tower-dials 2026-12-11) the plan code's row names the switch by the same label, and the switch's tip names the rule's other
       ends and the ones that send only that hero home (party-leave.js title; hunt-sessions.js END_ORDER, LEAVES_ALONE, ENDS_ALONE) */
    const TIP = 'The same choice applies when a hero reaches the Gold Reserve, meets a stop rule or outgrows the hunting ground. A hero told to leave the hunt always returns alone.';
    if (M.PT.t('share.part_if_one_falls') !== LABEL || M.PT.t('party.rule_tip') !== TIP) return 'the plan row and the tip read ' + JSON.stringify([M.PT.t('share.part_if_one_falls'), M.PT.t('party.rule_tip')]);
    /* the switch as shown: hidden "-", else the label, then each pick on (+) or off (.) and enabled (e) or not (x) */
    const ruleOf = (dom, ctx) => {
      panelShown(M, dom, ctx);
      if (dom.el.querySelector('.hp-rule').hidden) return '-';
      const b = (act) => { const x = dom.el.querySelector('[data-hs-act="' + act + '"]'); return (x.getAttribute('aria-pressed') === 'true' ? '+' : '.') + (x.disabled ? 'x' : 'e'); };
      return dom.el.querySelector('.hp-rule-label').textContent + ':' + b('rule-hunt-on') + b('rule-all-home');
    };
    const dom = fakeDom();
    const ctx = { character: cs, account: acc, doc: dom.doc, glyphs: {} };
    const press = async (act) => {
      M.PP.renderPartyPanel.act(ctx, dom.el, act, { type: 'click' }, dom.el.querySelector('[data-hs-act="' + act + '"]'));
      const during = ruleOf(dom, ctx);
      for (let i = 0; i < 40 && dom.el.querySelector('.hp-msg').textContent === M.PT.t('heroes.sending'); i++) await new Promise((res) => setTimeout(res, 5));
      return during;
    };
    let v = ruleOf(dom, ctx);
    if (v !== LABEL + ':+e.e') return 'the leader reads ' + v + ' (want the server\'s The rest hunt on, both picks open)';
    /* no member row carries a box of its own any more: one rule a party */
    if (dom.el.querySelector('.hp-members').kids.some((r) => r.subs.has('.hp-together'))) return 'a member row still carries its own box';
    /* All come home: the server's pick stays until the answer, off while in flight, ONE intent, both own seats re-read */
    srv.calls.length = 0;
    const during = await press('rule-all-home');
    if (during !== LABEL + ':+x.x') return 'while the press was in flight the switch read ' + during + ' (want the server\'s pick, off)';
    const sent = srv.calls.filter((c) => c[0] === 'hr_party_leave_together_set');
    if (sent.length !== 1 || Object.keys(sent[0][1]).sort().join() !== 'p_idem,p_on,p_slot' || sent[0][1].p_on !== true || sent[0][1].p_slot !== 0) return 'the press sent ' + JSON.stringify(sent);
    const loads = srv.calls.filter((c) => c[0] === 'hr_load').map((c) => c[1].p_slot).sort().join();
    if (loads !== '0') return 'the answer re-read slots [' + loads + '], want the leader (the other own seat is not open yet)';
    v = ruleOf(dom, ctx);
    if (v !== LABEL + ':.e+e') return 'after the answer the leader reads ' + v;
    /* the other own seat (Fremulon, seat 3) reads the same rule, read-only, and who picks it */
    const other = (await acc.open(1)).session;
    const dom3 = fakeDom();
    const ctx3 = { character: other, account: acc, doc: dom3.doc, glyphs: {} };
    const seen = ruleOf(dom3, ctx3);
    if (seen !== M.PT.t('party.rule_read', { name: 'Eddie' }) + ':.x+x') return 'seat 3 reads ' + seen;
    /* a press on a seat that does not lead sends nothing */
    srv.calls.length = 0;
    M.PP.renderPartyPanel.act(ctx3, dom3.el, 'rule-hunt-on', { type: 'click' }, dom3.el.querySelector('[data-hs-act="rule-hunt-on"]'));
    await new Promise((res) => setTimeout(res, 10));
    if (srv.calls.some((c) => c[0] === 'hr_party_leave_together_set')) return 'a seat that does not lead sent the rule';
    /* with both seats open, the leader's press re-reads both */
    srv.calls.length = 0;
    await press('rule-hunt-on');
    const both = srv.calls.filter((c) => c[0] === 'hr_load').map((c) => c[1].p_slot).sort().join();
    if (both !== '0,1' || ruleOf(dom3, ctx3) !== M.PT.t('party.rule_read', { name: 'Eddie' }) + ':+x.x') return 'the press re-read [' + both + '] and seat 3 reads ' + ruleOf(dom3, ctx3);
    /* a reload: a new session over the same server shows the rule as set */
    const acc2 = account(M, srv);
    const dom2 = fakeDom();
    const reloaded = ruleOf(dom2, { character: (await acc2.open(0)).session, account: acc2, doc: dom2.doc, glyphs: {} });
    if (reloaded !== LABEL + ':+e.e') return 'after a reload the leader reads ' + reloaded;
    /* a refusal reads in words and changes nothing */
    srv.calls.length = 0;
    srv.reply = { ok: false, error: 'rate_limited' };
    await press('rule-all-home');
    if (dom.el.querySelector('.hp-msg').textContent !== 'Too many changes at once. Try again in a moment.') return 'the refusal reads ' + JSON.stringify(dom.el.querySelector('.hp-msg').textContent);
    v = ruleOf(dom, ctx);
    if (srv.calls.some((c) => c[0] === 'hr_load') || v !== LABEL + ':+e.e') return 'a refusal changed the switch: ' + v;
    srv.reply = { ok: true };
    /* a press on what the server already holds sends nothing */
    srv.calls.length = 0;
    await press('rule-hunt-on');
    if (srv.calls.length) return 'a press on the server\'s own pick sent ' + JSON.stringify(srv.calls.map((c) => c[0]));
    /* a section that does not carry the rule shows no switch (never a default of the client's) */
    const silent = andyParty({ hunting: false });
    const dom4 = fakeDom();
    const quiet = ruleOf(dom4, { character: { read: (k) => (k === 'party' ? silent : undefined) }, account: null, doc: dom4.doc, glyphs: {} });
    if (quiet !== '-') return 'a section with no rule reads ' + quiet;
    /* R-27: a party of one with invites out waits for them, by name; a party of two names them after the leader's step */
    const one = Object.assign(andyParty({ hunting: false }), { invited: ['Corin', 'Dalla', 'Edrin'] });
    one.members = one.members.slice(0, 1);
    const pOne = M.PS.partyMembershipOf({ read: (k) => (k === 'party' ? one : undefined) });
    const stepOne = M.PRO.nextStep(pOne, { anyHunting: false, isLeader: true, members: pOne.seats, leaderSeat: 0 });
    if (stepOne !== 'Invited: Corin, Dalla and Edrin · Awaiting Reply') return 'a party of one with invites out reads ' + JSON.stringify(stepOne);
    const two = Object.assign(andyParty({ hunting: false }), { invited: ['Edrin'] });
    const pTwo = M.PS.partyMembershipOf({ read: (k) => (k === 'party' ? two : undefined) });
    const stepTwo = M.PRO.nextStep(pTwo, { anyHunting: false, isLeader: true, members: pTwo.seats, leaderSeat: 0 });
    if (stepTwo !== 'Invited: Edrin · Hunt: Not Selected') return 'a party with an invite out reads ' + JSON.stringify(stepTwo);
    const none = M.PRO.nextStep(M.PS.partyMembershipOf({ read: (k) => (k === 'party' ? Object.assign(andyParty({ hunting: false }), { invited: [] }) : undefined) }),
      { anyHunting: false, isLeader: true, members: [{ seat: 0 }], leaderSeat: 0 });
    if (none !== 'Heroes: 1 · Hunt: Not Selected') return 'a party of one with no invite out reads ' + JSON.stringify(none);
    /* the came-home words */
    const left = M.AL.cameHomeLine({ endReason: 'party_member_left', endBy: 'Mira' }, 'Tyler');
    const fell = M.AL.cameHomeLine({ endReason: 'party_member_died', endBy: 'Mira' }, 'Tyler');
    const anon = M.AL.cameHomeLine({ endReason: 'party_member_left', endBy: null }, 'Tyler');
    if (left !== 'Your party returned to town. Mira left the hunt.' || fell !== 'Your party returned to town. Mira died.' || anon !== 'Your party returned to town. A party member left the hunt.') {
      return 'the came-home lines read ' + JSON.stringify([left, fell, anon]);
    }
    /* A RUN KILLS NOBODY (QA pass 10 F11: "Party came home · Beryl died" beside Beryl's own "spat out of the Burning Tower · No XP lost") */
    const run = ['the_burning_tower', 'unmarked_bone_wing', 'mill_cellar'].map((huntId) => M.AL.cameHomeLine({ huntId, endReason: 'party_member_died', endBy: 'Beryl' }, 'Alma'));
    if (run[0] !== 'Your party returned to town. Beryl was knocked out and lost no XP.' || run[1] !== 'Your party returned to town. Beryl was carried up from the Catacombs and lost no XP.' || M.SM.endWords('party_member_died', false, 'Beryl', 'Alma', null, 'the_burning_tower') !== run[0] || run[2] !== 'Your party returned to town. Beryl died.' || M.AL.cameHomeLine({ huntId: 'the_burning_tower', endReason: 'party_member_left', endBy: 'Beryl' }, 'Alma') !== 'Your party returned to town. Beryl left the hunt.') return 'a climb\'s fall brings the party home as ' + JSON.stringify(run);
    const sum = [M.SM.endWords('party_member_left', false, 'Mira', 'Tyler'), M.SM.endWords('party_member_died', false, 'Mira', 'Tyler')];
    if (sum[0] !== left || sum[1] !== fell) return 'the summary says ' + JSON.stringify(sum);
    /* THE TRANSITION, THE REST HUNT ON, on the fixture's hunting party (Tyler seat 0 leads, Mira seat 1) */
    const tsrv = fakeServer();
    tsrv.env[0].party.leave_together = false;
    const tacc = account(M, tsrv);
    const centre = M.AL.createAlertCenter(tacc);
    const tcs = (await tacc.open(0)).session;
    const tdom = fakeDom();
    const tctx = { character: tcs, account: tacc, doc: tdom.doc, glyphs: {} };
    const states = () => { M.PP.renderPartyPanel.patch(tdom.el, tctx); return tdom.el.querySelector('.hp-members').kids.map((r) => r.querySelector('.hp-name').textContent + ':' + r.querySelector('.hp-state').textContent).join('|'); };
    const partyLines = () => centre.list().filter((a) => a.kind === 'party').map((a) => a.text);
    if (ruleOf(tdom, tctx) !== LABEL + ':+e.e' || partyLines().length) return 'in the hunt the leader reads ' + ruleOf(tdom, tctx) + ' with lines ' + JSON.stringify(partyLines());
    /* Mira leaves: the server keeps Tyler hunting and says how her own hunt ended */
    const AT = '2026-10-17T12:30:00Z';
    const ended = (why) => tsrv.env[0].party.members.map((m) => (m.seat === 1 ? Object.assign({}, m, { hunting: false, unit: null, ended: { why, at: AT } }) : m));
    tsrv.env[0].party.members = ended('left');
    await tcs.load();
    if (M.HS.huntOf(tcs).ended) return 'CONTROL: under The rest hunt on the fixture ended Tyler\'s hunt';
    if (!states().endsWith('|Mira:Left the hunt')) return 'the board reads ' + states() + ' (want Mira: Left the hunt)';
    if (JSON.stringify(partyLines()) !== JSON.stringify(['Mira: Left the hunt. Tyler hunts on alone.'])) return 'the rest were told ' + JSON.stringify(partyLines());
    await tcs.load();
    if (partyLines().length !== 1) return 'a re-read told the rest again: ' + JSON.stringify(partyLines());
    /* QA pass 5: Mira back in the hunt drops the line; a second leave's line closes on its close and stays closed */
    tsrv.env[0].party.members = clone(FIXTURE.characters[0].party.members);
    await tcs.load();
    if (partyLines().length) return 'the line outlived Mira rejoining: ' + JSON.stringify(partyLines());
    tsrv.env[0].party.members = ended('left').map((m) => (m.ended ? Object.assign({}, m, { ended: { why: 'left', at: '2026-10-17T12:40:00Z' } }) : m));
    await tcs.load();
    const again = centre.list().find((a) => a.kind === 'party');
    if (!again || !centre.dismiss(again.key)) return 'CONTROL: the second leave raised no line';
    await tcs.load();
    if (partyLines().length) return 'the closed line came back: ' + JSON.stringify(partyLines());
    if (!M.AL.seatBack({ read: () => undefined }, 'partyend:x:1:', null)) return 'the line outlives its own hunt';
    tsrv.env[0].party.members = ended('left');
    await tcs.load();
    /* the words for a death and a stamina end, and "the rest" when another seat still hunts */
    /* A RUN KILLS NOBODY (QA pass 11: the party line still said Died for a climb): a seat's fall there, through the section, its panel row and the rest's
       line, and the own hero's; a hunt's death beside it keeps Died, and a seat that left a climb still left */
    for (const [hunt, word, home] of [['the_burning_tower', 'Knocked out', 'knocked out'], ['unmarked_bone_wing', 'Carried Up', 'carried up'], ['mill_cellar', 'Died', null]]) {
      const seats = (why) => [{ seat: 0, name: 'Alma', hunting: true, unit: 1 }, { seat: 1, name: 'Beryl', hunting: false, unit: null, ended: { why, at: AT } }];
      const sec = (self, why = 'died') => ({ read: (k) => (k === 'party' ? { id: '00000000-0000-4000-8000-000000000001', hunt, max: 4, leader_seat: 0, self_seat: self, leave_together: false, members: seats(why) } : undefined) });
      const p = M.PS.partyMembershipOf(sec(0)), row = p.seats.find((x) => x.seat === 1);
      const own = M.PEL.ownSeatEnd(sec(1)), rest = M.PEL.seatEnds(p, 'Alma', () => false);
      const got = [M.PL.seatEndWords('died', hunt), M.PP.stateWords(row), rest.map((x) => x.text).join(), own && own.text];
      const want = [word, word, 'Beryl: ' + word + '. Alma hunts on alone.', 'Beryl: ' + word + '. Alma hunts on alone.'];
      if (JSON.stringify(got) !== JSON.stringify(want)) return 'a fall in ' + hunt + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want);
      const left = M.PP.stateWords(M.PS.partyMembershipOf(sec(0, 'left')).seats.find((x) => x.seat === 1));
      if (left !== 'Left the hunt') return 'a seat that left ' + hunt + ' reads ' + left;
    }
    if (M.PL.seatEndWords('died') !== 'Died' || M.PL.seatEndWords('stamina') !== 'Out of stamina' || M.PL.seatEndWords('gold_out') !== 'Gold Reserve Reached' || M.PL.seatEndWords('heals_out') !== 'Out of supplies'
      /* a full bag sends only that hero home (lane/bag-full-party): the rest read why, under either rule */
      || M.PL.seatEndWords('bag_full') !== 'Bag full') {
      return 'a seat\'s end reads ' + JSON.stringify(['died', 'stamina', 'gold_out', 'bag_full'].map(M.PL.seatEndWords));
    }
    /* THE TRANSITION, ALL COME HOME: Mira leaves, the server ends Tyler's hunt party_member_left, naming her */
    tsrv.env[0].party.leave_together = true;
    tsrv.env[0].party.members = clone(FIXTURE.characters[0].party.members);
    await tcs.load();
    tsrv.env[0].hunt.ended = true;
    tsrv.env[0].hunt.session = Object.assign({}, tsrv.env[0].hunt.session, { end_reason: 'party_member_left', end_by: 'Mira', ended_at: AT, phase: 'ended' });
    /* QA pass 4: while the server's party section still shows a seat hunting, no "Party came home" line (three stacked while the party still hunted) */
    tsrv.env[0].party.members = tsrv.env[0].party.members.map((m, i) => Object.assign({}, m, { hunting: i > 0 }));
    await tcs.load();
    if (centre.list().some((a) => /^(Your party returned to town|Party came home)/.test(a.text))) return 'a "Party came home" line while the party still hunts: ' + JSON.stringify(centre.list().map((a) => a.text));
    tsrv.env[0].party.members = tsrv.env[0].party.members.map((m) => Object.assign({}, m, { hunting: false, unit: null }));
    await tcs.load();
    if (centre.list().filter((a) => /^(Your party returned to town|Party came home)/.test(a.text)).length !== 1) return 'the "Party came home" line stacked: ' + JSON.stringify(centre.list().map((a) => a.text));
    const line = centre.list().find((a) => a.session === tsrv.env[0].hunt.session_id && a.kind === 'ended');
    if (!line || line.text !== 'Your party returned to town. Mira left the hunt.') return 'the way home reads ' + JSON.stringify(centre.list().map((a) => [a.kind, a.text]));
    if (M.SM.endedSessionOf(tcs) === null || M.SM.endedSessionOf(tcs).by !== 'Mira') return 'the summary\'s session names ' + JSON.stringify(M.SM.endedSessionOf(tcs) && M.SM.endedSessionOf(tcs).by);
    if (ruleOf(tdom, tctx) !== LABEL + ':.e+e' || !/Mira:In town$/.test(states())) return 'back in town the board reads ' + ruleOf(tdom, tctx) + ' / ' + states();
    /* the party starts again together: a new hunt, every seat hunting, the rule still as set */
    tsrv.env[0].hunt = Object.assign(clone(FIXTURE.characters[0].hunt), { session_id: '5d1c0f2e-0000-4000-8000-0000000000aa' });
    tsrv.env[0].party.members = clone(FIXTURE.characters[0].party.members);
    await tcs.load();
    if (ruleOf(tdom, tctx) !== LABEL + ':.e+e') return 'after starting again the leader reads ' + ruleOf(tdom, tctx);
    /* A RUN'S WAY HOME WEARS NO SKULL (QA pass 11): Mira's fall in a climb or a descent brings Tyler home as party news; in a hunt it stays a death */
    for (const [n, hunt, kind, said] of [['1', 'the_burning_tower', 'party', 'Mira was knocked out'], ['2', 'unmarked_bone_wing', 'party', 'Mira was carried up'], ['3', 'mill_cellar', 'death', 'Mira died']]) {
      const id = '5d1c0f2e-0000-4000-8000-0000000000b' + n;
      tsrv.env[0].hunt = Object.assign(clone(FIXTURE.characters[0].hunt), { session_id: id, hunt_id: hunt, ended: true });
      tsrv.env[0].hunt.session = Object.assign({}, tsrv.env[0].hunt.session, { id, end_reason: 'party_member_died', end_by: 'Mira', ended_at: AT, phase: 'ended' });
      tsrv.env[0].party.members = clone(FIXTURE.characters[0].party.members).map((m) => Object.assign({}, m, { hunting: false, unit: null }));
      await tcs.load();
      const got = centre.list().filter((a) => a.text.includes(said)).map((a) => [a.kind, a.glyph]);
      if (got.length !== 1 || got[0][0] !== kind || (got[0][1] === 'uiSkull') !== (kind === 'death')) return 'the way home from ' + hunt + ' reads ' + JSON.stringify(centre.list().map((a) => [a.kind, a.glyph, a.text]));
    }
    return true;
  });

  /* AL-QA7 (QA pass 7: "Torva: Died · The rest hunt on" came back on every reload): two own heroes in one party hear one seat's end as one
     line; the hero whose copy was folded into the other's still stores the id, so a reload says nothing. */
  await t('AL-QA7', async () => {
    const srv = fakeServer();
    const AT = '2026-10-17T12:30:00Z';
    const torva = { seat: 2, name: 'Torva', hunting: false, unit: null, ended: { why: 'died', at: AT } };
    srv.env[0].party.leave_together = false;
    srv.env[0].party.members = clone(FIXTURE.characters[0].party.members).concat([torva]);
    srv.env[1] = Object.assign(clone(srv.env[0]), { name: 'Mira' });
    srv.env[1].party.self_seat = 1;
    srv.env[1].hunt = Object.assign(clone(srv.env[0].hunt), { session_id: '5d1c0f2e-0000-4000-8000-0000000000c1' });
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const a = (await acc.open(0)).session, b = (await acc.open(1)).session;
    await a.load(); await b.load();
    const lines = (c) => c.list().filter((x) => x.kind === 'party').map((x) => x.text);
    if (lines(centre).length !== 1 || !/^Torva: Died\. /.test(lines(centre)[0])) return 'CONTROL: the seat\'s end reads ' + JSON.stringify(lines(centre));
    await a.flushResidue(); await b.flushResidue();
    const acc2 = account(M, srv);
    const centre2 = M.AL.createAlertCenter(acc2);
    const a2 = (await acc2.open(0)).session, b2 = (await acc2.open(1)).session;
    await a2.load(); await b2.load();
    if (lines(centre2).length) return 'a reload said it again: ' + JSON.stringify(lines(centre2));
    /* ...and the folded hero reloaded ALONE says nothing: no other hero is open to have seen it (QA pass 8's seen-by-any), so its own
       saved list must hold the id (the fold is the seen-by-any branch since QA pass 8: both heroes hear the same partyend id) */
    const acc3 = account(M, srv);
    const centre3 = M.AL.createAlertCenter(acc3);
    await (await acc3.open(1)).session.load();
    return lines(centre3).length === 0 || 'the folded hero reloaded alone said it again: ' + JSON.stringify(lines(centre3));
  });

  /* AL-QA8 (QA pass 8: "Piet: Died · The rest hunt on" came back on every reload after a close): the close of a party's line holds for every
     own hero, the ones open when it was closed and one opened after, and survives a reload. */
  await t('AL-QA8', async () => {
    const srv = fakeServer();
    const AT = '2026-10-17T12:30:00Z';
    const piet = { seat: 2, name: 'Piet', hunting: false, unit: null, ended: { why: 'died', at: AT } };
    srv.env[0].party.leave_together = false;
    srv.env[0].party.members = clone(FIXTURE.characters[0].party.members).concat([piet]);
    srv.env[1] = Object.assign(clone(srv.env[0]), { name: 'Mira' });
    srv.env[1].party.self_seat = 1;
    srv.env[1].hunt = Object.assign(clone(srv.env[0].hunt), { session_id: '5d1c0f2e-0000-4000-8000-0000000000c1' });
    const lines = (c) => c.list().filter((x) => x.kind === 'party');
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const a = (await acc.open(0)).session;
    await a.load();
    const line = lines(centre)[0];
    if (!line || !/^Piet: Died\. /.test(line.text)) return 'CONTROL: the seat\'s end reads ' + JSON.stringify(lines(centre).map((x) => x.text));
    centre.dismiss(line.key);
    const b = (await acc.open(1)).session;
    await b.load();
    if (lines(centre).length) return 'a hero opened after the close said it again: ' + JSON.stringify(lines(centre).map((x) => x.text));
    await a.flushResidue(); await b.flushResidue();
    for (const order of [[0, 1], [1, 0]]) {
      const acc2 = account(M, srv);
      const centre2 = M.AL.createAlertCenter(acc2);
      for (const slot of order) await (await acc2.open(slot)).session.load();
      if (lines(centre2).length) return 'a reload (' + order + ') said it again: ' + JSON.stringify(lines(centre2).map((x) => x.text));
    }
    return true;
  });

  /* AL-QA13 (QA pass 13: a friend's low stamina filled System chat four times over): every own hero in the party read the same seat's low
     stamina off its own hunt and raised its own line, one id each, and System chat keeps one line an id. One seat's low spell is ONE line
     for the account while the server keeps saying it, its words re-read; a reload with both heroes says nothing; and once the server stops
     saying it, a second low spell is news again, still once. */
  await t('AL-QA13', async () => {
    const srv = fakeServer();
    const corwen = { unit: 3, seat: 2, name: 'Corwen', hunting: true, weapon: 'sword', role_pick: 'tank', hp: 200, hp_max: 220, stamina_low_ms: 12 * 60000 };
    srv.env[0].party.members = clone(FIXTURE.characters[0].party.members).concat([corwen]);
    srv.env[1] = Object.assign(clone(srv.env[0]), { name: 'Mira' });
    srv.env[1].party.self_seat = 1;
    srv.env[1].hunt = Object.assign(clone(srv.env[0].hunt), { session_id: '5d1c0f2e-0000-4000-8000-0000000000c1' });
    const seatOf = (e) => e.party.members.find((m) => m.seat === 2);
    const lows = (c) => c.list().filter((a) => /^lowstam:/.test(a.id));
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const a = (await acc.open(0)).session, b = (await acc.open(1)).session;
    await a.load(); await b.load();
    if (lows(centre).length !== 1 || !/^Corwen: 12m of stamina left, then (Tyler and Mira|Mira and Tyler) come home too$/.test(lows(centre)[0].text)) return 'two own heroes raised ' + JSON.stringify(lows(centre).map((x) => [x.id, x.text]));
    /* per tick: the server's number moves, the line is re-worded, never raised again (by either hero) */
    for (const e of [srv.env[0], srv.env[1]]) seatOf(e).stamina_low_ms = 7 * 60000;
    await a.load(); await b.load(); await b.load();
    if (lows(centre).length !== 1 || !/^Corwen: 7m of stamina left/.test(lows(centre)[0].text)) return 'a tick re-raised or kept old words: ' + JSON.stringify(lows(centre).map((x) => x.text));
    /* a reload with both heroes, the server still saying it: no line */
    await a.flushResidue(); await b.flushResidue();
    const acc2 = account(M, srv);
    const centre2 = M.AL.createAlertCenter(acc2);
    await (await acc2.open(0)).session.load(); await (await acc2.open(1)).session.load();
    if (lows(centre2).length) return 'a reload said it again: ' + JSON.stringify(lows(centre2).map((x) => x.text));
    /* refilled (the server stops saying it), then low again: one new line, not one a hero */
    for (const e of [srv.env[0], srv.env[1]]) seatOf(e).stamina_low_ms = null;
    await a.load(); await b.load();
    if (lows(centre).length) return 'a refill left the line up';
    for (const e of [srv.env[0], srv.env[1]]) seatOf(e).stamina_low_ms = 5 * 60000;
    await b.load(); await a.load();
    return (lows(centre).length === 1 && /^Corwen: 5m of stamina left, then (Tyler and Mira|Mira and Tyler) come home too$/.test(lows(centre)[0].text)) || 'low again after a refill raised ' + JSON.stringify(lows(centre).map((x) => [x.id, x.text]));
  });

  /* AL-QA14 (QA pass 14: a one-account party of three ran low together, and System chat said it three times at 15 min and three toasts stood
     at 7): every hero read the OTHER two seats as a friend's low stamina, one line a seat. Low together is ONE line for the party, naming
     every low hero at the soonest one's minutes, re-worded each read; a hero not low is the one it sends home. */
  await t('AL-QA14', async () => {
    const srv = fakeServer();
    const env0 = srv.env[0];
    env0.party.members = clone(FIXTURE.characters[0].party.members).concat([{ unit: 3, seat: 2, name: 'Corwen', hunting: true, weapon: 'sword', role_pick: 'tank', hp: 200, hp_max: 220 }]);
    for (const m of env0.party.members) m.hunting = true;
    const names = env0.party.members.slice().sort((a, b) => a.seat - b.seat).map((m) => m.name);
    for (const s of [1, 2]) {
      srv.env[s] = Object.assign(clone(env0), { name: names[s] });
      srv.env[s].party.self_seat = s;
      srv.env[s].hunt = Object.assign(clone(env0.hunt), { session_id: '5d1c0f2e-0000-4000-8000-0000000000c' + s });
    }
    if (env0.party.self_seat !== 0) return 'HARNESS: the fixture hero sits at seat ' + env0.party.self_seat;
    env0.name = names[0];
    const low = (ms) => { for (const e of Object.values(srv.env)) for (const m of e.party.members) m.stamina_low_ms = ms; };
    const lows = (c) => c.list().filter((a) => /^lowstam:/.test(a.id));
    low(15 * 60000);
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const heroes = [];
    for (const s of [0, 1, 2]) heroes.push((await acc.open(s)).session);
    for (const cs of heroes) await cs.load();
    const all = names[0] + ', ' + names[1] + ' and ' + names[2];
    if (lows(centre).length !== 1 || lows(centre)[0].text !== all + ': 15m of stamina left') return 'three own heroes low together raised ' + JSON.stringify(lows(centre).map((x) => [x.id, x.text]));
    low(7 * 60000);
    for (const cs of heroes.slice().reverse()) await cs.load();
    if (lows(centre).length !== 1 || lows(centre)[0].text !== all + ': 7m of stamina left') return 'at 7 min the lines read ' + JSON.stringify(lows(centre).map((x) => x.text));
    /* one of them refilled: the line names the two still low, and sends the third home with them */
    for (const e of Object.values(srv.env)) e.party.members.find((m) => m.seat === 1).stamina_low_ms = null;
    for (const cs of heroes) await cs.load();
    if (lows(centre).length !== 1 || lows(centre)[0].text !== names[0] + ' and ' + names[2] + ': 7m of stamina left, then ' + names[1] + ' comes home too') return 'one refilled, the lines read ' + JSON.stringify(lows(centre).map((x) => x.text));
    /* THE SWEEP: a leader's pick over the floor is one notice a hero under it (2027-02-18-party-truth.sql), so the same three read ONE line
       naming all three, back in town (a warned ground speaks of the next hunt) */
    const town = fakeServer();
    for (const s of [0, 1, 2]) {
      const e = town.env[s] = Object.assign(clone(srv.env[s]), { party_notices: [{ id: '22222222-0000-4000-8000-00000000001' + s, kind: 'ground_warn', who: 'Bramwell', hunt: 'mosslight_glade', risk: 'steady' }] });
      e.hunt.ended = true;
      e.hunt.session = Object.assign({}, e.hunt.session, { end_reason: 'left', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
    }
    const acc2 = account(M, town);
    const centre2 = M.AL.createAlertCenter(acc2);
    for (const s of [2, 0, 1]) await (await acc2.open(s)).session.load();
    const warns = centre2.list().filter((a) => a.kind === 'partywarn').map((a) => a.text);
    return (warns.length === 1 && warns[0] === 'Bramwell picked Mosslight Glade, above ' + all + '’s Level') || 'one pick over three own heroes reads ' + JSON.stringify(warns);
  });

  /* AL-QA9 (QA pass 9: "Mirelle: Left the hunt · The rest hunt on" closed, 12 s, reload: back on every hero): the server's seat end carries a
     jsonb timestamptz ("2026-12-02T16:03:11.123456+00:00"), and an id with its "+" was dropped by the saved list's sanitizer, so the close held
     for the page only. Every alert kind's id, built from the server's own value shapes, is kept by the saved list as the centre fires it. */
  await t('AL-QA9', async () => {
    const srv = fakeServer();
    const AT = '2026-12-02T16:03:11.123456+00:00';
    const mirelle = { seat: 2, name: 'Mirelle', hunting: false, unit: null, ended: { why: 'left', at: AT } };
    srv.env[0].party.leave_together = false;
    srv.env[0].party.members = clone(FIXTURE.characters[0].party.members).concat([mirelle]);
    srv.env[1] = Object.assign(clone(srv.env[0]), { name: 'Mira' });
    srv.env[1].party.self_seat = 1;
    srv.env[1].hunt = Object.assign(clone(srv.env[0].hunt), { session_id: '5d1c0f2e-0000-4000-8000-0000000000c1' });
    const lines = (c) => c.list().filter((x) => x.kind === 'party');
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const a = (await acc.open(0)).session, b = (await acc.open(1)).session;
    await a.load(); await b.load();
    const line = lines(centre)[0];
    if (!line || !/^Mirelle: Left the hunt\. /.test(line.text)) return 'CONTROL: the seat\'s end reads ' + JSON.stringify(lines(centre).map((x) => x.text));
    centre.dismiss(line.key);
    await a.flushResidue(); await b.flushResidue();
    for (const order of [[0, 1], [1, 0]]) {
      const acc2 = account(M, srv);
      const centre2 = M.AL.createAlertCenter(acc2);
      for (const slot of order) await (await acc2.open(slot)).session.load();
      if (lines(centre2).length) return 'a reload (' + order + ') said the closed line again: ' + JSON.stringify(lines(centre2).map((x) => x.text));
    }
    /* THE SWEEP: each kind's id from the server's own shapes (uuids, notice and claim ids, timestamps with an offset), kept whole or kept safe */
    const { sanitizeResidueField, alertSeenId } = await import(M.U('src/session/residue.js'));
    const S = '5d1c0f2e-0000-4000-8000-000000000001';
    const ids = ['invite:' + S, 'party:' + S, 'party:12345', 'tally:' + S, 'trained:' + S, 'ended:' + S, 'death:' + S, 'low:' + S + ':cooked_shrimp',
      'low:' + S + ':noshot', 'lowstam:' + S + ':party', 'partyend:' + S + ':2:' + AT, 'rare:' + S + ':k_12_3', 'out:' + S + ':d_4_1', 'away:' + S + ':1764691391123',
      'work:inner_flame_bones:1764691391123', 'job:' + S, 'title:gray_wolf_bane', 'piece:' + S, 'spell:power_strike', 'market:sold.1764691391123',
      'offer:' + S, 'friend:' + S, 'died:' + S, 'endread:' + S];
    for (const id of ids) {
      const kept = sanitizeResidueField('alerts', { seen: [alertSeenId(id)] }).seen;
      if (!kept || kept.length !== 1) return 'the saved list drops ' + id + ' (as ' + alertSeenId(id) + ')';
    }
    return true;
  });

  /* AL-BOLD (friends playthrough 2026-12-13 F5: a member was taken into a "Can die" hunt with only "Risk Bold" in small type). Once the hunt runs on
     Bold under another player's lead, the member's own screen says so, with the Blessings press while it holds none (Shop on Services for the hero on
     screen); a Risk that falls back, an own leader and the leader itself read nothing. */
  await t('AL-BOLD', async () => {
    const read = async ({ from = 'bold', risk = from, held = false, people = null, seat = 1, then = null } = {}) => {
      const srv = fakeServer();
      const e = srv.env[0];
      Object.assign(e, { name: 'Annika', danger: { risk: from, held: {}, playing: { hunt: e.hunt.hunt_id, from, risk, start: 0, step: 3 } },
        blessings: { tiers: [{ tier: 1, price: 0, permille: 100, held }], permille: held ? 100 : 0, free_until: 30 } });
      e.party.self_seat = seat;
      e.party.members = [Object.assign({}, e.party.members[0], { name: 'Bramwell' }), Object.assign({}, e.party.members[1], { name: 'Annika' })];
      if (people) e.party_people = people;
      const acc = account(M, srv), centre = M.AL.createAlertCenter(acc);
      const cs = (await acc.open(0)).session;
      await cs.load();
      const line = () => centre.list().find((a) => a.id.startsWith('boldpick:')) || null;
      if (!then) return line();
      const said = line();
      then(e);
      await cs.load();
      return said && [line()];
    };
    const bare = await read();
    if (!bare || bare.text !== 'Bramwell set a Depth Limit past 25, so Annika can die here and has no Blessing.' || bare.action !== 'bless' || bare.button !== 'Blessings') return 'an unblessed member reads ' + JSON.stringify(bare);
    const blessed = await read({ held: true });
    if (!blessed || blessed.text !== 'Bramwell set a Depth Limit past 25, so Annika can die here.' || blessed.action !== 'party') return 'a blessed member reads ' + JSON.stringify(blessed);
    /* the new interface: true of one hero or four, and only a hero with no Blessing is named (review 2026-12-23) */
    const doc = globalThis.document;
    globalThis.document = /** @type {any} */ ({ documentElement: { getAttribute: (k) => (k === 'data-ui' ? 'iron' : null) } });
    try {
      const got = [await read(), await read({ held: true })].map((a) => a && a.text + ' ' + a.action);
      if (got.join('|') !== 'Bramwell set a Depth Limit past 25. Heroes can die in this hunt. No Blessing: Annika. bless|Bramwell set a Depth Limit past 25. Heroes can die in this hunt. party') return 'under the new UI a member reads ' + JSON.stringify(got);
    } finally { if (doc === undefined) delete globalThis.document; else globalThis.document = doc; }
    for (const [why, o] of [['on Steady', { from: 'steady' }], ['once a death took the party to Steady (H145)', { risk: 'steady' }], ['as the leader', { seat: 0 }],
      ['under an own leader', { people: [{ seat: 0, user: '33333333-0000-4000-8000-000000000001', slot: 1, name: 'Bramwell' }, { seat: 1, user: '33333333-0000-4000-8000-000000000001', slot: 0, name: 'Annika' }] }]]) {
      const got = await read(o);
      if (got) return why + ' a member reads ' + JSON.stringify(got.text);
    }
    /* A LINE ALREADY UP GOES WITH THE RISK (played 2026-12-23: "Heroes can die in this hunt." stood under "Risk Steady" after a death), and stays while it is Bold */
    const fell = await read({ then: (e) => { e.danger.playing.risk = 'steady'; } }), still = await read({ then: () => {} });
    if (!fell || fell[0]) return 'after a death took the party to Steady the line still stands: ' + JSON.stringify(fell);
    if (!still || !still[0]) return 'the line goes while the hunt is still on Bold';
    const opened = [], hero = { slot: 0, read: () => undefined };
    const ctx = { doc: {}, glyphs: {}, character: hero, account: { characters: () => [hero], character: (s) => [hero].find((h) => h.slot === s) }, peers: () => [hero], goTo: () => opened.push('goTo'),
      wm: { openTab: (w, tab) => opened.push(w + ':' + tab) }, alerts: { list: () => [Object.assign({}, bare, { key: 'k', slot: 0 })], dismiss: () => {}, mark: () => {} } };
    const keep = M.WA.renderAlerts.patch;
    M.WA.renderAlerts.patch = () => {};
    try { await M.WA.renderAlerts.act(ctx, {}, 'alert-do', { type: 'click' }, { getAttribute: () => 'k' }); } finally { M.WA.renderAlerts.patch = keep; }
    return opened.join() === 'shop:services' || 'Blessings opened ' + JSON.stringify(opened);
  });

  /* AL-QA11 (QA pass 11). ONE END, ONE LINE, AND A DOOR THAT IS THERE. An own hero's end that brings its party home ("Party came home · Torr Holt
     spat out" over "Torr Holt: spat out of the Burning Tower", an ordinary death and a leave the same way) is the party's line alone, whichever
     record says it first; the hero alone, an older end and a kind the others do not show are its own line. Its button, "See the hunt" over four
     heroes in town, is the Hunt Summary while that hero's hunt is over and "See the hunt" while one is open. */
  await t('AL-QA11', async () => {
    const AT = '2026-12-02T19:28:00.5+00:00', OLD = '2026-12-02T18:00:00+00:00';
    const run = async ({ ground, mine, theirs, first, at = AT, off = null, next = false, folded = false, climbs = false }) => {
      const srv = fakeServer();
      srv.env[1] = Object.assign(clone(srv.env[0]), { name: 'Mira' });
      srv.env[1].party.self_seat = 1;
      srv.env[2] = Object.assign(clone(srv.env[0]), { name: 'Piet', party: null, hunt: null });
      const acc = account(M, srv), centre = M.AL.createAlertCenter(acc);
      const cs = [(await acc.open(0)).session, (await acc.open(1)).session];
      for (const c of cs) await c.load();
      await acc.open(2);
      acc.view(2);
      if (off) M.AL.setAlertShown(cs[0], off, false);
      if (!climbs) for (const e of [srv.env[0], srv.env[1]]) e.party.members = e.party.members.map((m) => Object.assign({}, m, { hunting: false, unit: null }));
      const live = [clone(srv.env[0].hunt), clone(srv.env[1].hunt)];
      const end = (env, sid, o) => { env.hunt = Object.assign({}, env.hunt, { session_id: sid, hunt_id: ground, ended: true, session: Object.assign({}, env.hunt.session, { phase: 'ended' }, o) }); };
      end(srv.env[1], '5d1c0f2e-0000-4000-8000-0000000000c1', { end_reason: mine, ended_at: AT });
      if (!climbs) end(srv.env[0], '5d1c0f2e-0000-4000-8000-0000000000c0', theirs ? { end_reason: theirs, end_by: 'Mira', end_by_why: mine, ended_at: at } : { end_reason: 'left', ended_at: at });
      await cs[first].load(); await cs[1 - first].load(); await cs[first].load();
      if (next) for (const i of [0, 1]) { srv.env[i].hunt = Object.assign({}, live[i], { session_id: '5d1c0f2e-0000-4000-8000-0000000000d' + i, ended: false }); await cs[i].load(); }
      return (folded ? M.WA.shownAlerts({ character: cs[0], peers: () => cs, wm: {}, alerts: { list: () => centre.list() } }) : centre.list()).filter((a) => a.kind === 'ended' || a.kind === 'death' || a.kind === 'party').map((a) => a.text).sort().join(' / ');
    };
    const RUN = 'the_burning_tower';
    for (const first of [0, 1]) {
      const got = [await run({ ground: RUN, mine: 'died', theirs: 'party_member_died', first }), await run({ ground: 'mill_cellar', mine: 'died', theirs: 'party_member_died', first }),
        await run({ ground: 'mill_cellar', mine: 'left', theirs: 'party_member_left', first })];
      const want = ['Your party returned to town. Mira was knocked out and lost no XP.', 'Your party returned to town. Mira died.', 'Your party returned to town. Mira left the hunt.'];
      if (JSON.stringify(got) !== JSON.stringify(want)) return 'one end (record ' + first + ' first) reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want);
      const old = await run({ ground: RUN, mine: 'died', theirs: 'party_member_died', first, at: OLD });
      if (!/Mira was knocked out in the Burning Tower/.test(old)) return 'an end of its own beside an older one reads ' + JSON.stringify(old);
      /* (playtest loop 3, 2026-12-20: three "knocked out in the Burning Tower" lines stood over the next hunt for five minutes) */
      const after = await run({ ground: RUN, mine: 'died', theirs: 'party_member_died', first, at: OLD, next: true });
      if (after) return 'a climb\'s end still stands over the next hunt: ' + JSON.stringify(after);
      const shut = await run({ ground: RUN, mine: 'died', theirs: 'party_member_died', first, off: 'party' });
      /* every hero of the party fell (playtest loop 10: one "knocked out" line a hero, stacked and waiting to be closed): one line for the party */
      const all = await run({ ground: RUN, mine: 'died', theirs: 'died', first, folded: true });
      if (!/^Your party|^The party|^Party/.test(all) || all.includes(' / ')) return 'a party that fell together reads ' + JSON.stringify(all);
      if (shut !== 'Mira was knocked out in the Burning Tower and lost no XP.') return 'with the other hero\'s Deaths off it reads ' + JSON.stringify(shut);
      /* one fell while the other climbs on (playtest loop 14: "Party ended: knocked out" with two still climbing): its own line, no party's */
      const one = await run({ ground: RUN, mine: 'died', first, folded: true, climbs: true });
      if (!/Mira was knocked out/.test(one) || /Party ended|party came home/i.test(one)) return 'a fall while the party climbs reads ' + JSON.stringify(one);
    }
    /* the door */
    const door = async (hunt) => {
      const went = [], kid = {};
      const hero = { slot: 1, read: (k) => (k === 'hunt' ? hunt : undefined) };
      const alert = { key: 'k', kind: 'death', action: 'show', button: 'See the hunt', slot: 1, session: 's', text: 'x', glyph: 'uiSkull' };
      const ctx = { doc: {}, glyphs: {}, character: hero, account: { characters: () => [hero], character: (s) => [hero].find((h) => h.slot === s) }, peers: () => [hero], goTo: (slot, win) => went.push(slot + ':' + win), alerts: { list: () => [alert], dismiss: () => {}, mark: () => {} } };
      const keep = M.WA.renderAlerts.patch;
      M.WA.renderAlerts.patch = () => {};
      try { await M.WA.renderAlerts.act(ctx, kid, 'alert-do', { type: 'click' }, { getAttribute: () => 'k' }); } finally { M.WA.renderAlerts.patch = keep; }
      return went.join();
    };
    const over = { session_id: 's', hunt_id: 'mill_cellar', ended: true, hero: {} };
    const doors = [await door(over), await door(Object.assign({}, over, { ended: false })), await door(null)];
    return JSON.stringify(doors) === JSON.stringify(['1:hunt-summary', '1:null', '1:null']) || 'the line\'s button went ' + JSON.stringify(doors);
  });

  /* AL-QA12 (QA pass 12). A boss room ends for everyone at once and brings nobody home, so it has no `end_by`: four own heroes turned back in Krell's Hall
     read three "has ended" lines beside the summary. One line, whichever record says it first: the hero on screen's own summary, else the first hero's;
     a death stays each hero's own, a hero that ended at another instant its own, and off a room every line stands. */
  await t('AL-QA12', async () => {
    const AT = '2026-12-03T08:07:00.5+00:00', LATE = '2026-12-03T08:07:30+00:00';
    const run = async ({ ground, why, view, order = [0, 1, 2], at2 = AT }) => {
      const srv = fakeServer();
      for (const s of [0, 1, 2]) { srv.env[s] = Object.assign(clone(srv.env[0]), { name: ['Agnes', 'Mira', 'Piet'][s] }); srv.env[s].party.self_seat = s; }
      srv.env[3] = Object.assign(clone(srv.env[0]), { name: 'Orla', party: null, hunt: null });
      const acc = account(M, srv), centre = M.AL.createAlertCenter(acc);
      const cs = [];
      for (const s of [0, 1, 2, 3]) { cs[s] = (await acc.open(s)).session; await cs[s].load(); }
      acc.view(view);
      for (const s of [0, 1, 2]) {
        const env = srv.env[s];
        env.party.members = env.party.members.map((m) => Object.assign({}, m, { hunting: false, unit: null }));
        env.hunt = Object.assign({}, env.hunt, { session_id: '5d1c0f2e-0000-4000-8000-0000000000d' + s, hunt_id: ground, ended: true,
          session: Object.assign({}, env.hunt.session, { phase: 'ended', end_reason: why, ended_at: s === 2 ? at2 : AT }) });
      }
      for (const s of order) await cs[s].load();
      for (const s of order) await cs[s].load();
      return centre.list().filter((a) => !(a.log && a.kind === 'death' && a.slot === acc.viewed)).filter((a) => a.kind === 'ended' || a.kind === 'death' || a.kind === 'party').map((a) => a.text.replace(/^(\S+?)(’s)? .*/, '$1')).sort().join();
    };
    const HALL = 'krells_hold_hall', ROOM = 'millrace_sewer_called', all = [];
    for (const order of [[0, 1, 2], [2, 1, 0]]) {
      for (const [ground, why] of [[HALL, 'fell_back'], [HALL, 'boss_felled'], [ROOM, 'boss_time']]) {
        all.push([ground + ' ' + why + ' on screen ' + order, await run({ ground, why, view: 1, order }), '']);
        all.push([ground + ' ' + why + ' off screen ' + order, await run({ ground, why, view: 3, order }), 'Agnes']);
      }
      all.push(['a later end ' + order, await run({ ground: HALL, why: 'fell_back', view: 0, order, at2: LATE }), 'Piet']);
      all.push(['a ground\'s ends ' + order, await run({ ground: 'mill_cellar', why: 'stamina', view: 3, order }), 'Agnes,Mira,Piet']);
      all.push(['a room\'s deaths ' + order, await run({ ground: ROOM, why: 'died', view: 0, order }), 'Mira,Piet']);
    }
    const bad = all.filter(([, got, want]) => got !== want);
    return !bad.length || bad.map(([n, got, want]) => n + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)).join(' | ');
  });

  /* AL-QA10 (QA pass 10). TOLD ONCE, WHICHEVER WAY, IS TOLD.
     a  a hunt left by hand on the hero on screen (its end card was its notice) raises no "has ended" on the next load of another hero
     b  an own hero that leaves off screen while its party hunts on is ONE line, its own, whichever record says it first, and no line when
        it was on screen; a reload in either order says nothing
     c  a seat's end told while another own hero was out of the party is told for that hero too: it faded, and a reload that opens the other
        hero first (now in the party) says nothing */
  await t('AL-QA10', async () => {
    const AT = '2026-12-02T16:03:11.123456+00:00';
    const left = (env) => { env.hunt = Object.assign({}, env.hunt, { ended: true, session: Object.assign({}, env.hunt.session, { end_reason: 'left', ended_at: AT, phase: 'ended' }) }); };
    const two = () => {
      const srv = fakeServer();
      srv.env[0].party.leave_together = false;
      srv.env[1] = Object.assign(clone(srv.env[0]), { name: 'Mira' });
      srv.env[1].party.self_seat = 1;
      srv.env[1].hunt = Object.assign(clone(srv.env[0].hunt), { session_id: '5d1c0f2e-0000-4000-8000-0000000000c1' });
      return srv;
    };
    const said = (c) => c.list().filter((x) => ['party', 'ended', 'death'].includes(x.kind)).map((x) => x.text);
    const reload = async (srv, order) => {
      const acc = account(M, srv), centre = M.AL.createAlertCenter(acc);
      for (const slot of order) await (await acc.open(slot)).session.load();
      return said(centre);
    };
    { // a
      const srv = fakeServer();
      srv.env[1] = Object.assign(clone(srv.env[0]), { name: 'Mira', party: null, hunt: null });
      srv.env[0].party = null;
      const acc = account(M, srv), centre = M.AL.createAlertCenter(acc);
      const a = (await acc.open(0)).session, b = (await acc.open(1)).session;
      await a.load(); await b.load();
      left(srv.env[0]);
      await a.load();
      if (acc.viewed !== 0 || said(centre).length) return 'a CONTROL: on screen (' + acc.viewed + ') the leave read ' + JSON.stringify(said(centre));
      await a.flushResidue();
      const again = await reload(srv, [1, 0]);
      if (again.length) return 'a the next load said a hunt left by hand again: ' + JSON.stringify(again);
    }
    for (const first of [0, 1]) for (const viewed of [0, 1]) { // b
      const srv = two(), acc = account(M, srv), centre = M.AL.createAlertCenter(acc);
      const cs = [(await acc.open(0)).session, (await acc.open(1)).session];
      for (const c of cs) await c.load();
      acc.view(viewed);
      left(srv.env[1]);
      for (const e of [srv.env[0], srv.env[1]]) e.party.members = e.party.members.map((m) => (m.seat === 1 ? Object.assign({}, m, { hunting: false, unit: null, ended: { why: 'left', at: AT } }) : m));
      await cs[first].load(); await cs[1 - first].load();
      const want = viewed === 1 ? [] : ['Mira: Left the hunt. Tyler hunts on alone.'];
      if (JSON.stringify(said(centre)) !== JSON.stringify(want)) return 'b (record ' + first + ' first, hero ' + viewed + ' on screen) one leave read ' + JSON.stringify(said(centre)) + ', want ' + JSON.stringify(want);
      const line = centre.list().find((x) => x.kind === 'party');
      if (line && line.slot !== 1) return 'b the line is slot ' + line.slot + '\'s, want the hero that left';
      await cs[0].flushResidue(); await cs[1].flushResidue();
      for (const order of [[0, 1], [1, 0]]) {
        const again = await reload(srv, order);
        if (again.length) return 'b a reload (' + order + ') after hero ' + viewed + ' was on screen said ' + JSON.stringify(again);
      }
    }
    { // c
      const srv = two();
      const piet = { seat: 2, name: 'Piet', hunting: false, unit: null, ended: { why: 'died', at: AT } };
      for (const e of [srv.env[0], srv.env[1]]) e.party.members = e.party.members.concat([piet]);
      const party1 = srv.env[1].party;
      srv.env[1].party = null;
      const acc = account(M, srv);
      const a = (await acc.open(0)).session, b = (await acc.open(1)).session;
      await b.load(); await a.load();
      const centre = M.AL.createAlertCenter(acc);
      if (said(centre).length !== 1 || !/^Piet: Died/.test(said(centre)[0])) return 'c CONTROL: the seat\'s end reads ' + JSON.stringify(said(centre));
      await a.flushResidue(); await b.flushResidue();
      srv.env[1].party = party1;
      const again = await reload(srv, [1]);
      if (again.length) return 'c the line came back on the hero that joined after it: ' + JSON.stringify(again);
    }
    return true;
  });

  /* AL-QA8-NAME (QA pass 8: "Brenna: Left the hunt · Rhea hunts on alone" named a hero who left hours before): with two seats come home,
     the line names the one who came home last, and her older line goes when the new one comes. */
  await t('AL-QA8-NAME', async () => {
    const srv = fakeServer();
    srv.env[0].party.leave_together = false;
    const base = clone(FIXTURE.characters[0].party.members);
    const brenna = { seat: 2, name: 'Brenna', hunting: false, unit: null, ended: { why: 'left', at: '2026-10-17T08:00:00Z' } };
    srv.env[0].party.members = base.concat([brenna]);
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const a = (await acc.open(0)).session;
    await a.load();
    const lines = () => centre.list().filter((x) => x.kind === 'party').map((x) => x.text);
    if (lines().length !== 1 || !/^Brenna: Left the hunt/.test(lines()[0])) return 'CONTROL: Brenna\'s end reads ' + JSON.stringify(lines());
    const piet = { seat: 3, name: 'Piet', hunting: false, unit: null, ended: { why: 'left', at: '2026-10-17T12:30:00Z' } };
    srv.env[0].party.members = base.concat([brenna, piet]);
    await a.load();
    return (lines().length === 1 && /^Piet: Left the hunt/.test(lines()[0])) || 'two seats home read ' + JSON.stringify(lines());
  });

  /* PR-CLASS (Tyler 2026-10-31; designer's words 2026-11-02, re-said in Tyler's voice 2026-11-11): the Your party tab's line states the measured answer
     against hunting alone for that party on that ground, on every row and cell (PARTY_VS_ALONE; first-week-bands vs-alone plays it). Since one pack on
     Normal for every group (Tyler 2026-11-11) a one-class party loses a lot there, so its line says how to get more (lane/d-party-xp-cells). */
  await t('PR-CLASS', async () => {
    /* ON THE DANGER SCALE (the designer, lane/a29-econ 2026-11-29; the audit's R-05): no class table pays there (xp-share.js depthSplit), so the
       old measured class line ("-80% vs solo", "Mix Melee, Ranger, Mage and Healer") was false on every open ground. Every party of two or more,
       any roles, on every scale ground, reads the depth line; the tab shows it before a hunt, never once anyone hunts, never alone. */
    const L = M.PRO.classXpLine;
    const { DANGER_GROUNDS } = await import('../src/data/danger.js');
    const scale = Object.values(HUNT_GROUNDS).filter((x) => Object.prototype.hasOwnProperty.call(DANGER_GROUNDS, x.id));
    if (scale.length < 5) return 'CONTROL: only ' + scale.length + ' scale grounds found';
    for (const g of scale) for (const roles of [['tank', 'melee_dps'], ['tank', 'ranger', 'mage', 'healer'], ['mage', 'mage', 'mage', 'mage'], [null, 'ranger']]) {
      const said = L(roles, g.hunt), want = 'Higher Depth in ' + M.PS.huntName(g.hunt);
      if (said !== want) return JSON.stringify(roles) + ' on ' + g.id + ' reads ' + JSON.stringify(said) + ', want ' + JSON.stringify(want);
      if (/Classes|vs solo|Mix /.test(said)) return g.id + ' still reads the class line';
    }
    const seat = (s, weapon, hunting, level = 3) => ({ seat: s, unit: null, name: 'H' + s, level, weapon, hunting: hunting === true, hp: 100, hp_max: 100 });
    const tab = (members, hunt) => {
      const cs = { read: (k) => (k === 'party' ? { id: '11111111-0000-4000-8000-00000000000a', hunt, max: 4, open: true, self_seat: 0, leader_seat: 0, members } : undefined) };
      return M.PRO.classLineOf(M.PS.partyMembershipOf(cs), M.PP.rosterOf(cs));
    };
    const shown = tab([seat(0, 'shield'), seat(1, 'ranged')], 'mill_cellar');
    if (shown !== 'Higher Depth in ' + M.PS.huntName('mill_cellar')) return 'in town the tab reads ' + JSON.stringify(shown);
    if (tab([seat(0, 'shield', true), seat(1, 'ranged', true)], 'mill_cellar') !== '') return 'the line stayed once the party hunts';
    /* QA pass 15 B: a party past the Cellar's exit Level was told to hold deeper in the Cellar (a party's is 8 since the Gnawler waits for the recruits, 2026-12-25) */
    const past = tab([seat(0, 'shield', false, 8), seat(1, 'ranged', false, 8)], 'mill_cellar');
    if (!/^Higher Depth in /.test(past) || past.includes(M.PS.huntName('mill_cellar'))) return 'a party that outgrew its last ground reads ' + JSON.stringify(past);
    if (tab([seat(0, 'shield')], 'mill_cellar') !== '') return 'a party of one reads a party line';
    const fresh = tab([seat(0, 'shield'), seat(1, 'wand')], null);
    return (fresh && /^Higher Depth in /.test(fresh)) || 'a party with no ground yet reads ' + JSON.stringify(fresh);
  });

  /* PR-COOP (owner 2026-12-22, "a small incentive for different accounts playing with each other"): the Your party tab's bonus row, on when the
     seats belong to two or more accounts, else what it needs; no row for a lone seat or with no players named. The number is the pay's own. */
  await t('PR-COOP', async () => {
    const { PAY } = await import('../src/data/danger.js');
    const A = '11111111-0000-4000-8000-0000000000c1', B = '11111111-0000-4000-8000-0000000000c2';
    const row = (users) => M.PRO.coopRowOf(new Map(users.map((id, seat) => [seat, { id }])), users.map((_, seat) => ({ seat })));
    const say = (r) => (r ? (r.on ? 'on ' : 'off ') + r.words : 'none');
    const got = [row([A, A, B, B]), row([A, B]), row([A, A, A, A]), row([A])].map(say);
    got.push(say(M.PRO.coopRowOf(new Map(), [{ seat: 0 }, { seat: 1 }])));
    const on = 'on +' + Math.round(PAY.friendPay * 100) + '% Level XP', want = [on, on, 'off Requires another player', 'none', 'none'];
    return JSON.stringify(got) === JSON.stringify(want) || 'the co-op row reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want);
  });

  /* PR-TRUTH (blind panel 2026-11-01): what the server knows, said. A swapped weapon changes the role, the class line and the panel; a friend's
     end names its cause on the alert and the summary; a notice and a low-stamina seat each raise one line, once, on the server's ids. */
  await t('PR-TRUTH', async () => {
    /* (1) THE ROLE: the seat's weapon is the server's, so a re-read after a swap moves every reader together. */
    const party = (w1, w2) => ({ id: '11111111-0000-4000-8000-00000000000a', hunt: 'meadowbrook_thicket', max: 4, open: true, self_seat: 0, leader_seat: 0,
      members: [{ seat: 0, name: 'Bramwell', level: 6, weapon: w1, hunting: false }, { seat: 1, name: 'Wrenna', level: 6, weapon: w2, hunting: false }] });
    const look = (p) => { const cs = { read: (k) => (k === 'party' ? p : undefined) }; return [M.PP.rosterOf(cs).members.map((m) => m.role).join(), M.PS.partyMembershipOf(cs).seats.map((s) => s.role).join(), M.PRO.classLineOf(M.PS.partyMembershipOf(cs), M.PP.rosterOf(cs))]; };
    const before = look(party('shield', 'shield')), after = look(party('shield', 'ranged'));
    if (before[0] !== 'tank,tank' || before[2] !== 'Higher Depth in Meadowbrook Thicket') return 'two shields read ' + JSON.stringify(before);
    const thicketSaid = 'Higher Depth in Meadowbrook Thicket';
    if (after[0] !== 'tank,ranger' || after[1] !== 'tank,ranger' || after[2] !== thicketSaid) return 'a swap to a bow reads ' + JSON.stringify(after) + ', the measured line is ' + JSON.stringify(thicketSaid);
    /* (2) WHY A FRIEND CAME HOME, on both surfaces. */
    const why = (r, by, w) => M.AL.cameHomeLine({ endReason: r, endBy: by, endWhy: w }, 'Wrenna');
    if (why('party_member_left', 'Bramwell', 'stamina') !== 'Your party returned to town. Bramwell ran out of stamina.') return 'a stamina end reads ' + why('party_member_left', 'Bramwell', 'stamina');
    if (why('party_member_left', 'Bramwell', 'left') !== 'Your party returned to town. Bramwell left the hunt.') return 'a plain leave reads ' + why('party_member_left', 'Bramwell', 'left');
    if (why('party_member_died', 'Bramwell', 'died') !== 'Your party returned to town. Bramwell died.') return 'a death reads ' + why('party_member_died', 'Bramwell', 'died');
    if (why('party_member_left', 'Bramwell', 'no_such_reason') !== 'Your party returned to town. Bramwell left the hunt.') return 'an unknown reason reads ' + why('party_member_left', 'Bramwell', 'no_such_reason');
    /* a full bag brings the party home only from a boss room (lane/bag-full-party, ENDS_ALONE), and says so, never "left the hunt" */
    if (why('party_member_left', 'Bramwell', 'bag_full') !== 'Your party returned to town. Bramwell’s bag and Storage are full.') return 'a full bag reads ' + why('party_member_left', 'Bramwell', 'bag_full');
    /* ONE END, ONE LINE (party-end-lines.js onCard): an own hero home with a full bag or a death while the one on screen hunts on under
       All come home is no "soon": the one on screen is not coming home with it, so its line is a toast, not the System tab's alone */
    {
      const PID = '11111111-0000-4000-8000-00000000000b';
      const sec = (slot, hunt, fall = false) => ({ slot, read: (k) => (k === 'party' ? { id: PID, hunt: hunt.hunt_id, max: 4, open: true, self_seat: slot, leader_seat: 0, leave_together: true, fall_together: fall,
        members: [{ seat: 0, name: 'Bramwell', level: 6, weapon: 'shield', hunting: true }, { seat: 1, name: 'Wrenna', level: 6, weapon: 'staff', hunting: !hunt.ended }] } : k === 'hunt' ? hunt : undefined) });
      const viewed = sec(0, { session_id: 's0', hunt_id: 'meadowbrook_thicket', ended: false });
      const home = (reason) => sec(1, { session_id: 's1', hunt_id: 'meadowbrook_thicket', ended: true, session: { end_reason: reason, ended_at: '2026-10-17T12:30:00Z' } });
      const account = { viewed: 0, character: (n) => (n === 0 ? viewed : null) };
      const got = ['stamina', 'bag_full', 'died'].map((r) => M.PEL.onCard(home(r), account));
      if (got.join() !== 'soon,,') return 'with All come home the card is said to tell ' + JSON.stringify(got) + ' (stamina, a full bag, a death)';
      /* ...and under Everyone Returns for a death or a full bag (1913) each is as soon; a run's knock-out never is */
      const down = (hunt, reason) => { const over = sec(1, { session_id: 's1', hunt_id: hunt, ended: true, session: { end_reason: reason, ended_at: '2026-10-17T12:30:00Z' } }, true), on = sec(0, { session_id: 's0', hunt_id: hunt, ended: false }, true);
        return M.PEL.onCard(over, { viewed: 0, character: (n) => (n === 0 ? on : null) }); };
      const both = [down('meadowbrook_thicket', 'bag_full'), down('meadowbrook_thicket', 'died'), down('the_burning_tower', 'died')];
      if (both.join() !== 'soon,soon,') return 'under Everyone Returns the card is said to tell ' + JSON.stringify(both) + ' (a full bag, a death, a climb\'s knock-out)';
    }
    if (M.SM.reasonWords({ reason: 'party_member_left', by: 'Bramwell', why: 'stamina' }, 'Wrenna') !== 'Your party returned to town. Bramwell ran out of stamina.') return 'the summary reads ' + M.SM.reasonWords({ reason: 'party_member_left', by: 'Bramwell', why: 'stamina' }, 'Wrenna');
    if (M.SM.endedSessionOf({ read: (k) => (k === 'hunt' ? { session_id: 's', ended: true, session: { id: 's', end_reason: 'party_member_left', end_by: 'Bramwell', end_by_why: 'stamina', ended_at: '2026-10-17T12:30:00Z' } } : null) }).why !== 'stamina') return 'the ended session drops end_by_why';
    /* (3) THE NOTICES: every kind's words; then one line, once, on the server's id. One notice in the centre at a time, since the mutant
       "an alert fires on every read" recurses through setResidue, and two lines rotating in `seen` never settle: it would hang, not go red. */
    for (const [kind, who, want] of [['declined', 'Wrenna', 'Wrenna declined the party invite'], ['removed', 'Bramwell', 'Bramwell removed Tyler from the party'],
      ['disbanded', 'Bramwell', 'Bramwell closed the party'], ['left', 'Solace', 'Solace left the party'], ['dropped', 'Solace', 'Solace was away too long and lost their spot in the party'], ['no_such_kind', 'X', '']]) {
      const got = M.PW.noticeWords({ kind, who }, { name: 'Tyler' });
      if (got !== want) return kind + ' reads ' + JSON.stringify(got);
    }
    const srv = fakeServer();
    const id = (n) => '22222222-0000-4000-8000-00000000000' + n;
    srv.env[0].party_notices = [{ id: id(6), kind: 'ground_warn', who: 'Bramwell', hunt: 'mosslight_glade' }, { id: id(7), kind: 'no_such_kind', who: 'X' }];
    /* In town: the hero's last hunt is over (a warned ground speaks of the next one). */
    const open = clone(srv.env[0].hunt);
    srv.env[0].hunt.ended = true;
    srv.env[0].hunt.session = Object.assign({}, srv.env[0].hunt.session, { end_reason: 'left', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
    const acc = account(M, srv);
    const centre = M.AL.createAlertCenter(acc);
    const cs = (await acc.open(0)).session;
    const lines = () => centre.list().filter((a) => a.kind === 'party' || a.kind === 'partywarn');
    const warnLine = lines().find((a) => a.kind === 'partywarn');
    if (!warnLine || !/^Bramwell picked Mosslight Glade, above Tyler’s Level$/.test(warnLine.text)) return 'the ground warning reads ' + JSON.stringify(warnLine);
    if (lines().length !== 1) return 'an unknown kind raised a line: ' + JSON.stringify(lines().map((a) => a.text));
    await cs.load();
    if (lines().length !== 1) return 'a re-read repeated a notice: ' + lines().length;
    /* THE RISK in it (12-targets 12; 1112-party-notice-risk.sql): the notice of each ask is its own line, its stance the server's: bold goes past Depth 25 and says so (3600-one-depth-rule.sql), any other reads as none.
       One notice in the record at a time (the section is replaced by each read), so the last line is that read's. */
    const PLAIN = 'Bramwell picked Mosslight Glade, above Tyler’s Level', DEEP = 'Bramwell picked Mosslight Glade, past Depth 25 and above Tyler’s Level. Tyler can die there.';
    const picks = () => centre.list().filter((a) => a.kind === 'partywarn' && !a.session).map((a) => a.text);
    for (const [n, risk, want] of [[1, 'bold', DEEP], [2, 'steady', PLAIN], [3, 'careful', PLAIN], [4, null, PLAIN], [5, 'no_such_stance', PLAIN]]) {
      srv.env[0].party_notices = [{ id: id(n), kind: 'ground_warn', who: 'Bramwell', hunt: 'mosslight_glade', risk }];
      await cs.load();
      const read = M.PS.noticesOf(cs), got = centre.list().find((a) => a.id === 'party:' + id(n));
      if (picks().join('|') !== want) return 'after the pick on ' + risk + ' the far picks on screen are ' + JSON.stringify(picks());
      if (!got || got.text !== want || read[0].risk !== (risk === 'no_such_stance' ? null : risk)) return 'a pick on ' + risk + ' reads ' + JSON.stringify([got && got.text, read[0].risk]) + ', want ' + JSON.stringify(want);
    }
    /* ...and on Bold a hero in the ground's range is told too, before the hunt starts (1912-party-told-before-bold.sql): the Risk, and no Level */
    { const low = srv.env[0].level; srv.env[0].level = { level: 20, xp: 200000, into: 0, need: 1000 };
      srv.env[0].party_notices = [{ id: id('a'), kind: 'ground_warn', who: 'Bramwell', hunt: 'mosslight_glade', risk: 'bold' }];
      await cs.load();
      if (picks().join('|') !== 'Bramwell picked Mosslight Glade, past Depth 25. Tyler can die there.') return 'a hero in range, on Bold, reads ' + JSON.stringify(picks());
      srv.env[0].level = low; }
    /* THE NEWEST FAR PICK ALONE STANDS (played 2026-12-02: "on Bold" beside "on Steady" for two minutes): the section, newest first. The newest takes every older line down at
       once, two that come in one read raise one line, another kind of notice takes none down, and a read with no pick in it takes it down: the pick was dropped, or is one
       this hero is not under (1115-far-pick-taken-back.sql). Told again, it is news again. */
    const far = (n, hunt, risk) => ({ id: id(n), kind: 'ground_warn', who: 'Bramwell', hunt, risk });
    srv.env[0].party_notices = [far(8, 'mosslight_glade', 'bold'), far(9, 'mosslight_glade', 'steady'), far(1, 'mosslight_glade', 'bold')];
    await cs.load();
    if (picks().join('|') !== DEEP) return 'two picks in one read stand as ' + JSON.stringify(picks());
    srv.env[0].party_notices = [{ id: id(0), kind: 'left', who: 'Solace' }, ...srv.env[0].party_notices];
    await cs.load();
    if (picks().join('|') !== DEEP || !lines().some((a) => a.text === 'Solace left the party')) return 'a leave after the pick reads ' + JSON.stringify(lines().map((a) => a.text));
    srv.env[0].party_notices = [{ id: id(0), kind: 'left', who: 'Solace' }];
    await cs.load();
    if (picks().length || !lines().some((a) => a.text === 'Solace left the party')) return 'a far pick the server lists no longer reads ' + JSON.stringify(lines().map((a) => a.text));
    srv.env[0].party_notices = [];
    await cs.load();
    if (picks().length) return 'a dropped pick came back: ' + JSON.stringify(picks());
    srv.env[0].party_notices = [{ id: '22222222-0000-4000-8000-000000000010', kind: 'ground_warn', who: 'Bramwell', hunt: 'mosslight_glade', risk: 'steady' }];
    await cs.load();
    if (picks().join('|') !== PLAIN) return 'the pick told again reads ' + JSON.stringify(picks());
    /* The leader went: the warned ground is over once a hunt runs (the scan retires it). */
    srv.env[0].hunt = Object.assign(open, { session_id: '5d1c0f2e-0000-4000-8000-0000000000bb' });
    await cs.load();
    if (centre.list().some((a) => a.kind === 'partywarn' && !a.session)) return 'the warned ground stayed up over a running hunt';
    srv.env[0].party_notices = [];
    /* (4) A FRIEND'S STAMINA, before it sends anyone home; gone with the hunt it was raised in. */
    const hunting = srv.env[0].party.members.find((m) => m.seat !== srv.env[0].party.self_seat);
    if (!srv.env[0].hunt || srv.env[0].hunt.ended) return 'HARNESS: the fixture hunt is over';
    hunting.hunting = true;
    hunting.stamina_low_ms = 13.5 * 60000;
    srv.env[0].party.leave_together = true;
    await cs.load();
    const stam = centre.list().find((a) => a.id === 'lowstam:' + srv.env[0].hunt.session_id + ':party');
    if (!stam || stam.text !== hunting.name + ': 14m of stamina left, then Tyler comes home too') return 'the low-stamina line reads ' + JSON.stringify(centre.list().map((a) => a.text));
    if (M.PP.stateWords({ staminaLowMs: 13.5 * 60000 }) !== 'Stamina 14m') return 'the panel reads ' + M.PP.stateWords({ staminaLowMs: 13.5 * 60000 });
    if (M.PP.rosterOf(cs).members.find((m) => m.seat === hunting.seat).staminaLowMs !== 13.5 * 60000) return 'the roster drops the low stamina';
    srv.env[0].hunt.ended = true;
    srv.env[0].hunt.session = Object.assign({}, srv.env[0].hunt.session, { end_reason: 'left', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
    await cs.load();
    if (centre.list().some((a) => a.id === stam.id)) return 'the low-stamina line outlived its hunt';
    /* (5) WORDS A DEAD END CANNOT HIDE IN. */
    if (M.FR.answerWords({ done: 'Invite sent to Mira.' }, '') !== 'Invite sent to Mira.') return 'a friends-row invite that worked reads ' + JSON.stringify(M.FR.answerWords({ done: 'Invite sent to Mira.' }, ''));
    if (!/Leave your hunt to invite/.test(M.IW.refusalText({ error: 'hunt_open', verb: 'party_invite' }))) return 'an invite on a hunt reads ' + M.IW.refusalText({ error: 'hunt_open', verb: 'party_invite' });
    if (M.IW.refusalText({ error: 'already_in_party' }) !== 'You\'re already in a party. Leave it in the Party window first.') return 'already_in_party reads ' + M.IW.refusalText({ error: 'already_in_party' });
    return true;
  });

  /* AL-LIVE  A LIVE LINE IS THE ENVELOPE'S (CLAUDE.md §6; the full-game audit's F7, 2026-11-15: "Corwen has 1 min of stamina left. Their hunt
     ends then, and Ilsa comes home too." stood on screen after the server had stopped saying it, for a hero it held eleven hours for). A
     friend's low stamina and a supply at zero say what the record says NOW: the words are this read's, the line goes when the server stops
     saying it, and it is news again if the server says it again; while it stands it is never repeated, and a dismissed one stays gone.
     BOTH PATHS (§4): the hero on screen, and the return to a hunt that ran on with the browser closed. */
  await t('AL-LIVE', async () => {
    const open = async (edit, residue) => {
      const srv = fakeServer(residue ? { residue } : {});
      const e = srv.env[0];
      e.hunt_events = [];
      e.hunt.hero.falls = 0;
      if (!e.hunt || e.hunt.ended || !e.party.members.some((m) => m.seat !== e.party.self_seat && m.hunting)) return null;
      edit(e);
      const acc = account(M, srv);
      acc.viewed = 0;
      const centre = M.AL.createAlertCenter(acc);
      const cs = (await acc.open(0)).session;
      return cs ? { srv, e, centre, cs } : null;
    };
    const friend = (e) => e.party.members.find((m) => m.seat !== e.party.self_seat);
    const says = async (w, ms) => { friend(w.e).stamina_low_ms = ms; await w.cs.load(); return w.centre.list().filter((a) => /^lowstam:/.test(a.id)); };
    const words = (lines) => JSON.stringify(lines.map((a) => a.text));

    /* (1) THE HUNT VIEWED, F7 as it played: the Start's read says 0 ms of the friend; the first settle's read says nothing of her. */
    const v = await open((e) => { friend(e).stamina_low_ms = 0; });
    if (!v) return 'HARNESS: the fixture is not a hunting party of two';
    const name = friend(v.e).name;
    let lines = v.centre.list().filter((a) => /^lowstam:/.test(a.id));
    if (lines.length !== 1 || lines[0].text !== name + ': 1m of stamina left, then Tyler comes home too') return 'the Start\'s read raised ' + words(lines);
    lines = await says(v, null);
    if (lines.length) return '[F7] the server stopped saying it and the line stood: ' + words(lines);
    if (M.PP.rosterOf(v.cs).members.find((m) => m.seat === friend(v.e).seat).staminaLowMs !== null) return '[F7] the party panel still shows a low stamina the server no longer says';
    /* (2) SAID AGAIN IS NEWS AGAIN, and the number is each read's: 13.5 min, then 4.2 min, one line re-worded. */
    lines = await says(v, 13.5 * 60000);
    if (lines.length !== 1 || !lines[0].text.startsWith(name + ': 14m of stamina left')) return 'the server said it again (13.5 min) and the lines read ' + words(lines);
    const key = lines[0].key;
    lines = await says(v, 4.2 * 60000);
    if (lines.length !== 1 || lines[0].key !== key || !lines[0].text.startsWith(name + ': 5m of stamina left')) return 'the server said 4.2 min and the lines read ' + words(lines);
    /* (3) DISMISSED STAYS GONE while the server keeps saying it; a refill and a second low spell is a new warning. */
    v.centre.dismiss(key);
    if ((await says(v, 3.9 * 60000)).length) return 'a dismissed warning came back while the server still said it';
    if ((await says(v, null)).length) return 'a refill raised a line';
    lines = await says(v, 9 * 60000);
    if (lines.length !== 1 || !lines[0].text.startsWith(name + ': 9m of stamina left')) return 'low again after a refill, the lines read ' + words(lines);
    /* (4) AN EVENT IS NOT A LIVE LINE: "ran out: slot 2 takes over" happened, and no later read takes it back. */
    v.centre.say(v.cs, { id: 'out:' + v.e.hunt.session_id + ':k1', kind: 'low', session: v.e.hunt.session_id, text: 'Tyler’s Cooked Shrimp ran out.' });
    await v.cs.load();
    if (!v.centre.list().some((a) => a.id === 'out:' + v.e.hunt.session_id + ':k1')) return 'a re-read took back a line about something that happened (a supply that ran out)';

    /* (5) A SUPPLY AT ZERO, the same rule: own stock, "end the hunt", no food: out of it; the store set to pay: the line goes. Ended with
       the line up, the hunt keeps it (a new hunt retires it: AL-3). */
    const starve = (e) => {
      e.hunt_settings.on_empty = 'end';
      e.hunt_settings.supply_source = 'mine';
      e.hunt_settings.slots = [{ action: { type: 'consume', id: 'cooked_shrimp' } }].concat(Array(19).fill(null));
      for (const id of ['wheat_bread', 'cooked_shrimp']) delete e.inventory[id];
    };
    const lows = (w) => w.centre.list().filter((a) => /^low:/.test(a.id));
    const s = await open(starve);
    if (!s || lows(s).length !== 1 || !/ is out of Cooked Shrimp\.$/.test(lows(s)[0].text)) return 'HARNESS: no out-of-food line to judge: ' + (s && words(lows(s)));
    s.e.hunt_settings.on_empty = 'switch';
    await s.cs.load();
    if (lows(s).length) return 'the store pays now and the line still says ' + words(lows(s));
    const k = await open(starve);
    k.e.hunt.ended = true;
    k.e.hunt.session = Object.assign({}, k.e.hunt.session, { end_reason: 'heals_out', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
    await k.cs.load();
    if (lows(k).length !== 1) return 'the hunt ended for lack of food and its out-of-food line went with it';

    /* (6) THE BROWSER CLOSED. Page one showed the warning (its id is saved with the hero); the hunt ran on, the friend refilled. On return
       the first read says nothing of her: no line. Later she is low again: that is news, whatever page one saved. And a plain reload while
       the server still says it repeats nothing (the rule of every line). */
    const p1 = await open((e) => { friend(e).stamina_low_ms = 12 * 60000; });
    if (!p1 || p1.centre.list().filter((a) => /^lowstam:/.test(a.id)).length !== 1) return 'HARNESS: page one raised no warning';
    await p1.cs.flushResidue();
    const saved = p1.srv.residue[0];
    if (!(saved && saved.alerts && Array.isArray(saved.alerts.seen) && saved.alerts.seen.some((id) => /^lowstam:/.test(id)))) return 'HARNESS: page one did not save the warning\'s id: ' + JSON.stringify(saved);
    const again = await open((e) => { friend(e).stamina_low_ms = 12 * 60000; }, clone(p1.srv.residue));
    if (!again || again.centre.list().some((a) => /^lowstam:/.test(a.id))) return 'a reload repeated a warning already shown';
    const back = await open((e) => { friend(e).stamina_low_ms = null; }, clone(p1.srv.residue));
    if (!back || back.centre.list().some((a) => /^lowstam:/.test(a.id))) return 'on return a warning stood that the server does not say';
    lines = await says(back, 8 * 60000);
    if (lines.length !== 1 || !lines[0].text.startsWith(name + ': 8m of stamina left')) return 'back from a closed browser, a friend who refilled and ran low again raised ' + words(lines);
    if ((await says(back, null)).length) return 'on the return path the line outlived the server\'s word';
    return true;
  });

  await t('PR-1', async () => {
    const members = [{ seat: 0, weapon: 'staff', role_pick: 'healer' },{ seat: 1, weapon: 'wand', role_pick: 'tank' }, { seat: 2, weapon: 'bow', role_pick: 'tank' }, { seat: 3, weapon: 'no_such_weapon', role_pick: 'tank' }];
    const cs = { read: (k) => (k === 'party' ? { id: '11111111-0000-4000-8000-00000000000a', hunt: 'mill_cellar', max: 4, leader_seat: 0, self_seat: 0, members } : undefined) };
    const p = M.PS.partyMembershipOf(cs);
    const roles = p ? p.seats.map((s) => String(s.role)).join(',') : 'none';
    if (roles !== 'healer,mage,ranger,null') return 'seat roles read ' + roles + ', want healer,mage,ranger,null';
    for (const w of Object.keys(M.ROLES.WEAPON_ROLES)) if (!M.HUD.WEAPON_WORDS[w]) return 'WEAPON_WORDS has no words for ' + w;
    const copies = [];
    const walk = (d) => { for (const n of readdirSync(join(base, d))) { const p2 = d + '/' + n; if (statSync(join(base, p2)).isDirectory()) walk(p2); else if (p2.endsWith('.js') && p2 !== 'src/data/hunt-roles.js'
      && /(?:WEAPON_ROLES\s*=|function\s+roleForWeapon\b|['"]?bow['"]?\s*:\s*\[?\s*['"]ranger['"])/.test(readFileSync(join(base, p2), 'utf8'))) copies.push(p2); } };
    for (const d of ['src/app', 'src/session', 'src/shell']) walk(d);
    return !copies.length || 'a weapon-to-role table outside src/data/hunt-roles.js: ' + copies.join(', ');
  });

  /* PR-2 (Tyler 2026-10-19): Mage = wand + spellbook, Healer = staff. Every wand plays Mage and every staff
     Healer, the spellbook changes no role, and the server's weapon rows (hr_hunt_weapons, generated) carry
     the same key the engine and the client resolve. */
  await t('PR-2', async () => {
    const { ITEMS } = await import(M.U('src/data/items.js'));
    const R = M.ROLES;
    const role = (id) => R.roleForWeapon(R.roleWeaponOf(ITEMS[id]), 'tank');
    const wands = Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'weapon' && ITEMS[id].discipline === 'destruction');
    const staves = Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'weapon' && ITEMS[id].discipline === 'restoration');
    if (wands.length < 6 || staves.length < 7) return `want the wand and staff ladders, got ${wands.length} wands, ${staves.length} staves`;
    const bad = [...wands.filter((id) => role(id) !== 'mage'), ...staves.filter((id) => role(id) !== 'healer')];
    if (bad.length) return 'wrong role for ' + bad.map((id) => id + '=' + role(id)).join(', ');
    if (R.roleWeaponOf(null) !== 'neutral' || role('apprentice_primer') === 'mage' && ITEMS.apprentice_primer.slot === 'weapon') return 'the spellbook or bare hands resolve wrong';
    /* The hunt-sessions catalogue the generator writes now (its newest forward file), not a dated copy. */
    const { OUT_NAME } = await import(pathToFileURL(join(ROOT, 'tools/gen-hunt-sessions.mjs')).href);
    /* the server catalogue is never under mutation (the mutants copy src/ only): read it from the tree */
    const dir = join(ROOT, 'supabase/migrations');
    const sql = readFileSync(join(dir, OUT_NAME), 'utf8');
    /* A ground shipped by its own pack file since (Charwood's Smolder's Poker) has its weapon row there, applied after the whole file. */
    const packSql = (id) => readdirSync(dir).filter((f) => f.endsWith(`-pack-${id}.generated.sql`)).map((f) => (/insert into public\.hr_hunt_weapons [^;]*;/.exec(readFileSync(join(dir, f), 'utf8')) || [''])[0]).join('\n');
    const own = new Map((await import(M.U('src/data/grounds/index.js'))).GROUND_PACKS.flatMap((p) => Object.keys(p.items || {}).map((id) => [id, p.id])));
    /* A STAGED ground pack's weapon is served by no file yet (lane/v0312-grounds: the Saltings' Ancel's Censer, the first staged wand): the
       whole file carries the base and the folded packs only, and tools/pack.mjs ship re-renders it with the pack folded in
       (tools/pack/whole.mjs). From then on its weapon is checked here. An open pack is checked folded or not. */
    const { foldedPacks } = await import(pathToFileURL(join(ROOT, 'tools/pack/whole.mjs')).href);
    const { GROUND_PACKS } = await import(M.U('src/data/grounds/index.js'));
    const folded = new Set(foldedPacks(OUT_NAME, ROOT));
    const unserved = new Set(GROUND_PACKS.filter((p) => p.status === 'staged' && !folded.has(p.id)).flatMap((p) => Object.keys(p.items || {})));
    for (const id of [...wands, ...staves].filter((x) => !unserved.has(x))) {
      const m = new RegExp(`\\('${id}', '([a-z_]+)'\\)`).exec(own.has(id) && !folded.has(own.get(id)) ? packSql(own.get(id)) : sql);
      if (!m || m[1] !== R.roleWeaponOf(ITEMS[id])) return `hr_hunt_weapons says ${id} is ${m && m[1]}, the engine says ${R.roleWeaponOf(ITEMS[id])}`;
    }
    return true;
  });

  /* UI-BADGE (Tyler 2026-12-20: "These alerts are annoying AF to figure out", the strip's hover said "1 alert"): the number's hover says each
     waiting line in its own words, newest first, then where a click goes; past four lines it says how many more. A click follows the newest
     line where its own button leads (alert-goes.js alertWindow) and never sends an intent: Start again opens the summary, Join opens nothing. */
  await t('UI-BADGE', async () => {
    const go = M.PT.t('heroes.strip_alert_go');
    const line = (n) => ({ key: 'k' + n, slot: 0, text: 'Line ' + n });
    if (M.STRIP.badgeTitle([]) !== null) return 'no line still has a hover';
    const one = M.STRIP.badgeTitle([line(1)]);
    if (one !== 'Line 1\n' + go) return 'one line reads ' + JSON.stringify(one);
    const six = M.STRIP.badgeTitle([1, 2, 3, 4, 5, 6].map(line)).split('\n');
    if (six.length !== 6 || six[0] !== 'Line 1' || six[3] !== 'Line 4' || six[4] !== M.PT.t('heroes.strip_alert_more', { count: 2 }) || six[5] !== go) return 'six lines read ' + JSON.stringify(six);
    const ended = { read: (k) => (k === 'hunt' ? { ended: true, session_id: 's1' } : null) }, live = { read: (k) => (k === 'hunt' ? { ended: false, session_id: 's1' } : null) };
    const W = M.AG.alertWindow, j = (x) => JSON.stringify(x);
    const want = [
      [{ kind: 'away', action: 'show' }, live, { win: 'away', done: false }],
      [{ kind: 'ended', action: 'restart', session: 's1' }, ended, { win: 'hunt-summary', done: false }],
      [{ kind: 'death', action: 'show' }, ended, { win: 'hunt-summary', done: true }],
      [{ kind: 'low', action: 'show' }, live, { win: null, done: false }],
      [{ kind: 'title', action: 'titles' }, live, { win: 'character', done: true }],
      [{ kind: 'offer', action: 'offers' }, live, { win: 'market', done: true }],
      [{ kind: 'invite', action: 'join' }, live, { win: null, done: false }],
      [{ kind: 'spell', action: 'addspell' }, live, { win: null, done: false }],
      [null, live, { win: null, done: false }],
    ];
    for (const [a, cs, w] of want) if (j(W(a, cs)) !== j(w)) return (a ? a.kind : 'no line') + ' leads to ' + j(W(a, cs)) + ', not ' + j(w);
    return true;
  });

  /* UI-RECRUIT (critic 2026-12-13 C1-F27): past the end card the only way to Recruit was "All characters". While the server's `recruits`
     section says an open hero's recruits are ready, the strip has its own press naming them; not before the Level, and not with none. */
  await t('UI-RECRUIT', async () => {
    const hero = (r) => ({ read: (k) => (k === 'recruits' ? r : null) });
    const offer = (ready) => ({ ready, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['guard', 'mender', 'archer'] });
    const n = M.STRIP.recruitsReady;
    if (n([hero(offer(true))]) !== 3) return 'a ready offer of three reads ' + n([hero(offer(true))]);
    if (n([hero(null), hero(offer(true))]) !== 3) return 'a ready offer on the second open hero is missed';
    if (n([hero(offer(false))]) !== 0) return 'an offer under its Level shows the press';
    if (n([hero(null)]) !== 0 || n([]) !== 0) return 'no offer shows the press';
    return true;
  });
  return fails;
}

/* ── IN THE PAGE ── */
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

function scripted() {
  const s = { env: clone(FIXTURE.characters), version: 1, calls: [], residue: { 0: {}, 1: {} }, delayMs: 300, startReplies: [], warnReplies: [], inviteReplies: [], t0: Date.now() };
  s.next = (slot) => Object.assign(clone(s.env[slot]), { version: ++s.version, client_state: clone(s.residue[slot] || {}) });
  return s;
}

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body, at: Date.now() });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(body, (slot) => (s.env[slot] ? s.next(slot) : { ok: false, error: 'no_character' })));
    if (name === 'hr_load') return json(s.env[body.p_slot] ? s.next(body.p_slot) : { ok: false, error: 'no_character' });
    if (name === 'hr-accrue') return json(Object.assign({ accrued: true }, s.next(body.slot)));
    if (name === 'hr_put_client_states') { for (const [slot, p] of Object.entries(body.p_puts || {})) Object.assign(s.residue[slot], p); return json({ ok: true }); }
    if (PARTY_RPCS.includes(name)) {
      await new Promise((ok) => setTimeout(ok, s.delayMs));
      if (name === 'hr_hunt_party_invite_own' && s.seatOwn) s.env[body.p_slot].party = s.seatOwn;   // UI-BRING: the seat the server gave, read after it
      return json(name === 'hr_hunt_party_start' && s.startReplies.length ? s.startReplies.shift() : name === 'hr_hunt_party_warn' && s.warnReplies.length ? s.warnReplies.shift()
        : name === 'hr_hunt_party_invite' && s.inviteReplies.length ? s.inviteReplies.shift() : { ok: true });
    }
    return json({ ok: true });
  });
}

async function openBoth(page, base) {
  await page.goto(base + '/play.html', { waitUntil: 'load' });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  await page.click('[data-app="play"][data-slot="0"]');
  if (!(await wait(page, () => document.querySelector('#panel-world[data-slot="0"]') && document.querySelector('.hs-launchers')))) return false;
  await pressAccount(page, 'characters');
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="1"]'));
  await page.click('[data-app="play"][data-slot="1"]');
  return wait(page, () => document.querySelectorAll('.char-tab[data-app="show"]').length === 2 && document.querySelector('#panel-world[data-slot="1"]') && document.querySelector('.hs-launchers'));
}

async function closeAll(page) {
  for (let i = 0; i < 4 && await page.evaluate(() => document.querySelectorAll('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])').length > 0); i++) {
    await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(160);
  }
}
async function openWin(page, key, id) {
  await closeAll(page);
  await page.keyboard.press(key);
  /* drawn: a window that loads on its first open (src/shell/renderers.js windowDoor) once its door's loading line is gone (tests/_alpha-windows.mjs openWin) */
  return waitWin(page, id, 3000);
}
const sent = (s, name) => s.calls.filter((c) => c.name === name);

/* A HUNTING character re-reads on its own clock (hunt-poll.js). VIEWED, from liveAskMs, backing off while the
   stub sends no live start point, never sooner than the last gap. UNVIEWED (only the viewed character streams
   live, lane/a-accrue-storm Part 2), no re-read of its own since the 11-19 server audit (its pushed frames are its
   feed), so every moment is quiet for it. A rule that says "this
   press re-read nobody" waits for a moment when that clock's next re-read is at least `clearMs` off, so a
   re-read inside its window is the press's own (a lane on 2026-10-22: the poll landed 0.47 s after the tab
   press, ~1 run in 2). Until 2026-10-24 it modelled only the viewed clock, found no second hr-accrue for an
   unviewed hero, and sat out its whole 20 s on every page run (15 per --mutate: 300 s of 482). It answers
   false when no such moment comes: the caller says so as HARNESS, never proceeds silently. */
async function quietHuntPoll(page, s, slot, clearMs = 1500) {
  const viewed = await page.evaluate((sl) => !!document.querySelector('.char-tab[data-slot="' + sl + '"].is-shown'), String(slot));
  for (const until = Date.now() + 20000; Date.now() < until;) {
    let next = null;
    if (viewed) {
      const p = sent(s, 'hr-accrue').filter((c) => c.body.slot === slot).map((c) => c.at);
      const n = p.length;
      if (n >= 2) next = p[n - 1] + (p[n - 1] - p[n - 2]);
    } else return true;   // UNVIEWED: no re-read of its own (11-19 server audit row 5), so any moment is quiet
    if (next !== null && next - Date.now() >= clearMs) return true;
    await new Promise((ok) => setTimeout(ok, 25));
  }
  return false;
}

/* A new full envelope, the way the live game gets one: a pushed frame carrying the whole character at the next
   version (2026-12-25-frame-push-revive.sql), applied like a load. */
async function pushEnvelope(page, s, slot) {
  const e = s.next(slot);
  await page.evaluate(([t, env]) => window.__hub.send(t, { t: 'state', frame: env.version, env }), ['hr:' + UID + ':' + slot, e]);
  await page.waitForTimeout(300);
}

/* --fallen: UI-FALLEN alone, for a quick look */
const fallenOnly = process.argv.includes('--fallen');
/* UI-FALLEN, on its own page at both sizes (Druid fell out of Tyler's party; rules: tests/fallen-hero.mjs) */
async function fallenPage(browser, base, vp, shots) {
  const tag = vp.width + 'x' + vp.height, fails = [], s = scripted();
  const ctx = await browser.newContext({ viewport: vp }), page = await ctx.newPage();
  page.setDefaultTimeout(6000); page.setDefaultNavigationTimeout(60000);
  const shot = async (name) => { if (shots) { await page.waitForTimeout(400); await page.screenshot({ path: join(shots, 'party-' + tag + '-' + name + '.png') }); } };
  try {
    await stub(page, s);
    const tyler = s.env[0], druid = s.env[1], at = tyler.now, DIED = '5d1c0f2e-0000-4000-8000-0000000000f1';
    tyler.hunt.session = Object.assign({}, tyler.hunt.session, { hunt_from: new Date(Date.parse(at) - 3600000).toISOString() });
    druid.party_invites = [];
    druid.death_log = [{ id: 1, at, hunt: tyler.hunt.hunt_id, session: DIED, monster: 'sump_slime', xp: 4478, xp_lost: { level: 4478 }, saved: null }];
    const alone = Object.assign(clone(tyler.hunt), { session_id: '5d1c0f2e-0000-4000-8000-0000000000f2', hunt_id: 'mill_cellar' });
    druid.hunt = alone;
    if (!(await openBoth(page, base))) return ['UI-FALLEN [' + tag + '] CONTROL: two characters did not open'];
    const read = () => page.evaluate(() => Array.from(document.querySelectorAll('.hp-fell')).map((li) => Array.from(li.children).filter((c) => !c.matches('.hp-fell-msg')).map((c) => c.textContent).join(' / ') + (li.getClientRects().length ? '' : ' (unseen)')).join());
    const want = /^Druid died \/ Killed by Sump Slime \/ .*Hunting Alone in .+ \/ Rejoin Party$/;
    await page.waitForTimeout(400);
    await shot('fallen-folded');
    /* a phone's party panel starts folded: its red edge says a fallen hero is in it, and one press shows him */
    const fold = page.locator('.is-folded > .hp-party [data-hs-wfold]').first();
    if (vp.height <= 540) await fold.click();
    if (!want.test(await read())) fails.push('UI-FALLEN [' + tag + '] his own screen says ' + JSON.stringify(await read()));
    await shot('fallen-own');
    await page.click('.char-tab[data-slot="0"]');
    await wait(page, () => document.querySelector('#panel-world[data-slot="0"]') && document.querySelector('.hp-fell'));
    if (vp.height > 540 && !want.test(await read())) fails.push('UI-FALLEN [' + tag + '] his party mate\'s screen says ' + JSON.stringify(await read()));
    await shot('fallen-mate');
    if (vp.height > 540) {
      /* what the press asks stands under it and in sight, not at the panel's foot (live check 2026-12-20: 11,023 Level XP named below the fold) */
      druid.level = { xp: 300, level: 3, into: 0, need: 100 };
      await pushEnvelope(page, s, 1);
      await page.waitForTimeout(400);
      await page.click('.hp-fell [data-hs-act="fallen-back"]');
      await page.waitForTimeout(300);
      const asked = await page.evaluate(() => { const m = document.querySelector('.hp-fell-msg'), b = document.querySelector('.hp-party .hh-panel-body').getBoundingClientRect(), q = m && m.getBoundingClientRect();
        return { words: m && m.textContent, seen: !!q && q.height > 0 && q.top >= b.top - 1 && q.bottom <= b.bottom + 1, foot: document.querySelector('.hp-msg').textContent }; });
      if (!/Press again to go\.$/.test(asked.words || '') || !asked.seen || asked.foot) fails.push('UI-FALLEN [' + tag + '] the rejoin warning reads ' + JSON.stringify(asked));
      await shot('fallen-ask');
      await page.click('.hp-fell [data-hs-act="fallen-back"]');
      await page.waitForTimeout(900);
      if (!s.calls.some((c) => c.name === 'hr_hunt_party_invite_own' && c.body.p_slot === 0 && c.body.p_other_slot === 1)) fails.push('UI-FALLEN [' + tag + '] Rejoin Party did not plan him in: ' + JSON.stringify(s.calls.slice(-4).map((c) => c.name)));
    }
    /* the moment itself, off screen: his hunt ends in a death */
    const DEAD = '5d1c0f2e-0000-4000-8000-0000000000f3';
    druid.hunt = Object.assign({}, clone(tyler.hunt), { session_id: DEAD, ended: true, session: Object.assign({}, tyler.hunt.session, { end_reason: 'died', ended_at: at, phase: 'ended' }) });
    druid.death_log = [Object.assign({}, druid.death_log[0], { id: 2, session: DEAD })];
    await pushEnvelope(page, s, 1);
    await page.waitForTimeout(500);
    const line = await page.evaluate(() => { const li = document.querySelector('.hw-alert[data-kind="death"]'); return li ? li.querySelector('.hw-alert-text').textContent + ' / ' + li.querySelector('.hw-alert-do').textContent : null; });
    if (!/^Druid was killed by Sump Slime in The Sewer\. Back in town\. \/ Rejoin Party$/.test(line || '')) fails.push('UI-FALLEN [' + tag + '] the death off screen reads ' + JSON.stringify(line));
    await shot('fallen-line');
  } catch (e) { fails.push(harnessFail('UI-FALLEN [' + tag + ']', e)); } finally { await ctx.close(); }
  return fails;
}

/* `stopAtFirst`: a mutant's run ends at its first red line (tests/_mutant-verdict.mjs), where it used to play every block after it: 48 s a
   mutant, 40 of in-page-13's 56 minutes (run 51508163379). */
async function pageRules(overrides, shots, { stopAtFirst = false } = {}) {
  const fails = [];
  if (stopAtFirst) stopAtFirstRed(fails);
  const { server, port } = await serve(overrides);
  const base = 'http://127.0.0.1:' + port;
  const browser = await leaseBrowser(chromium);
  try {
    for (const vp of [{ width: 1440, height: 900 }, { width: 922, height: 423 }]) fails.push(...await fallenPage(browser, base, vp, shots));
    if (fallenOnly) return fails;
    for (const vp of shots ? [{ width: 1440, height: 900 }, { width: 922, height: 423 }] : [{ width: 1440, height: 900 }]) {
      const tag = vp.width + 'x' + vp.height;
      const ctx = await browser.newContext({ viewport: vp });
      const page = await ctx.newPage();
      page.setDefaultTimeout(6000);
      page.setDefaultNavigationTimeout(60000);   // a load on a busy machine is no rule of this test page.setDefaultNavigationTimeout(60000);
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      const s = scripted();
      await stub(page, s);
      const shot = async (name) => { if (shots) { await page.waitForTimeout(400); await page.screenshot({ path: join(shots, 'party-' + tag + '-' + name + '.png') }); } };
      /* A step that throws (a control missing from the page) is a red rule, never a crash of the run. */
      try {
      if (!(await openBoth(page, base))) { fails.push('UI-1 [' + tag + '] two characters did not open beside each other' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : '')); await ctx.close(); continue; }
      /* UI-1: one tab per character, its name, what it does, its badge; a press shows it and asks only it one settle. */
      await page.waitForTimeout(400);
      const tabs = await page.evaluate(() => Array.from(document.querySelectorAll('.char-tab[data-app="show"]')).map((b) => ({ slot: b.getAttribute('data-slot'),
        name: b.querySelector('.char-tab-name').textContent, doing: b.querySelector('.char-tab-doing').textContent, badge: b.querySelector('.char-badge').textContent, on: b.classList.contains('is-shown') })));
      const t0 = tabs.find((x) => x.slot === '0'), t1 = tabs.find((x) => x.slot === '1');
      if (!t0 || t0.name !== 'Tyler' || t0.doing !== 'Hunting in The Sewer' || t0.badge !== '1') fails.push('UI-1 [' + tag + '] tab 0 reads ' + JSON.stringify(t0));
      if (!t1 || t1.name !== 'Druid' || t1.doing !== 'Idle in Havora' || !t1.on) fails.push('UI-1 [' + tag + '] tab 1 reads ' + JSON.stringify(t1));
      /* UI-BADGE [page]: the number's hover is the waiting line's own words and where a click goes, never a bare "1 alert" */
      const hover = await page.evaluate(() => { const b = document.querySelector('.char-tab[data-slot="0"] .char-badge'); return b && { title: b.getAttribute('title'), app: b.getAttribute('data-app'), slot: b.getAttribute('data-slot') }; });
      if (!hover || hover.app !== 'alert' || hover.slot !== '0' || !hover.title || /^\d+ alerts?$/.test(hover.title) || !hover.title.endsWith('\nLeft-click the number to see the newest alert.'))
        fails.push('UI-BADGE [' + tag + '] tab 0\'s number reads ' + JSON.stringify(hover));
      /* ...and a click on Druid's number (an invite: Join sends) marks the invite's line on screen and sends nothing */
      const badgeAt = s.calls.length;
      await page.click('.char-tab[data-slot="1"] .char-badge');
      const marked = await wait(page, () => !!document.querySelector('.hw-alert.is-pointed[data-kind="invite"]'), null, 3000);
      const rpcs = s.calls.slice(badgeAt).filter((c) => PARTY_RPCS.includes(c.name)).map((c) => c.name);
      if (!marked || rpcs.length) fails.push('UI-BADGE [' + tag + '] a click on the invite\'s number ' + JSON.stringify({ marked, rpcs }));
      /* UI-1b A TAB'S LINE IS WHOLE OR ITS SHORT WORD (QA pass 9: "Hunting in Meadowbrook T...", "Working: Pull T..."): on a strip too narrow
         for the whole lines every tab says Hunting or Idle, and no line is cut; at the full width the whole lines come back */
      if (!vp.height || vp.height > 540) {
        const lineOf = () => page.evaluate(() => Array.from(document.querySelectorAll('.char-tab .char-tab-doing')).map((d) => ({ t: d.textContent, cut: d.scrollWidth > d.clientWidth + 1, full: d.closest('.char-tab').title, w: [d.clientWidth, d.scrollWidth] })));
        /* (a badge takes no room of the line's since QA pass 10, so two heroes' whole lines fit at 1280 px: 1024 px is the narrow strip) */
        const narrow = [];
        for (const [w, h] of [[1280, 800], [1024, 768]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(300); narrow.push(...await lineOf()); }
        await page.setViewportSize(vp);
        await page.waitForTimeout(300);
        const wide = await lineOf();
        if (narrow.length !== 4 || narrow.some((d) => d.w[0] < 20)) fails.push('UI-1b [' + tag + '] CONTROL: the strip at 1280 and 1024 px holds ' + JSON.stringify(narrow));
        if (narrow.some((d) => d.cut || (d.t !== d.full && !/^(Hunting|Idle)$/.test(d.t)))) fails.push('UI-1b [' + tag + '] at 1280 or 1024 px a tab\'s line is cut: ' + JSON.stringify(narrow));
        /* UI-1c A TAB NEVER NARROWS (playtest loops 5 to 7: a job's end moved every tab, the press landed on the wrong hero): each holds the width it stood at */
        const held = await page.evaluate(() => Array.from(document.querySelectorAll('.char-tab[data-app="show"]')).map((b) => [b.parentElement.style.minWidth, b.getBoundingClientRect().width]));
        if (!held.length || held.some(([m, w]) => !(parseFloat(m) >= w - 1))) fails.push('UI-1c [' + tag + '] a tab gives its width back: ' + JSON.stringify(held));
        if (wide.some((d) => d.t !== d.full || d.cut)) fails.push('UI-1b [' + tag + '] back at full width the tabs read ' + JSON.stringify(wide));
      }
      if (!(await quietHuntPoll(page, s, 0))) fails.push(harnessFail('[' + tag + '] UI-1’s quiet moment', new Error('no moment in 20 s with character 0’s next re-read 1.5 s off')));
      const loads = s.calls.length;
      await page.click('.char-tab[data-slot="0"]');
      if (!(await wait(page, () => document.querySelector('#panel-world[data-slot="0"]') && document.querySelector('.hs-launchers') && !document.querySelector('#panel-world[data-slot="1"]')))) fails.push('UI-1 [' + tag + '] the tab did not show character 0');
      await page.waitForTimeout(300);
      /* Only the shown character streams live (lane/a-accrue-storm Part 2): the switch asks IT one settle (and its live
         view the start point that answer lacked), never a full read, and nothing of the character left. */
      const reads = s.calls.slice(loads).filter((c) => c.name === 'hr_load' || c.name === 'hr-accrue');
      if (reads.length > 2 || reads.some((c) => c.name !== 'hr-accrue' || (c.body.p_slot ?? c.body.slot) !== 0))
        fails.push('UI-1 [' + tag + '] a switch re-read ' + reads.map((c) => c.name + ':' + (c.body.p_slot ?? c.body.slot)).join(', '));
      if (!(await page.evaluate((uid) => !!window.__hub.channels['hr:' + uid + ':1'], UID))) fails.push('UI-1 [' + tag + '] the switch left character 1’s channel');
      /* UI-1c (Tyler 2026-12-19) Enter right after a mouse press on a hero's tab opens Chat, not the tab again; a tab the keyboard reached keeps its Enter */
      if (!vp.height || vp.height > 540) {
        const chat = () => page.evaluate(() => !!document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'));
        const onTab = await page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('.char-tab'));
        const before = await chat();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(300);
        if (!onTab || before || !(await chat())) fails.push('UI-1c [' + tag + '] Enter after a press on a hero\'s tab did not open Chat: ' + JSON.stringify({ onTab, before, after: await chat() }));
        if (await chat()) await page.click('[data-hs-win="chat"] [data-hs-close]');
        await page.waitForTimeout(300);
        await page.evaluate(() => { document.activeElement.blur(); document.querySelector('.char-tab[data-slot="0"]').focus(); });
        await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(300);
        if (await chat()) fails.push('UI-1c [' + tag + '] Enter on a tab the keyboard reached opened Chat');
        await page.evaluate(() => document.activeElement.blur());
      }
      /* PR-8 [page]: the party panel carries the party's ONE rule under the roster, as the server says (the fixture: All come
         home), for the leader to change, in words of at least 12 px inside the panel (the phone board too); no row carries a box. */
      await wait(page, () => document.querySelectorAll('.hp-party .hp-m').length === 2, null, 3000);
      const rule = await page.evaluate(() => {
        const box = document.querySelector('.hp-party .hp-rule'); const panel = document.querySelector('.hp-party');
        const br = box && box.getBoundingClientRect(); const pr = panel.getBoundingClientRect();
        const pick = (act) => { const b = box && box.querySelector('[data-hs-act="' + act + '"]'); return b ? (b.getAttribute('aria-pressed') === 'true' ? 'on' : 'off') + (b.disabled ? '/x' : '') : '?'; };
        return { shown: !!box && !box.hidden && br.width > 0 && br.height > 0, label: box ? box.querySelector('.hp-rule-label').textContent : '',
          px: box ? Math.min(...Array.from(box.querySelectorAll('p, button')).map((x) => parseFloat(getComputedStyle(x).fontSize))) : 0,
          inside: !!br && br.left >= pr.left - 0.5 && br.right <= pr.right + 0.5, picks: pick('rule-hunt-on') + ',' + pick('rule-all-home'),
          rowBoxes: document.querySelectorAll('.hp-party .hp-m .hp-together').length };
      });
      if (!rule.shown || rule.label !== 'When Stamina or Supplies Run Out' || rule.picks !== 'off,on' || !(rule.px >= 12) || !rule.inside || rule.rowBoxes) {
        fails.push('PR-8 [' + tag + '] the party panel’s rule reads ' + JSON.stringify(rule));
      }
      /* PR-8b A SEAT'S LINE READS WHOLE (QA pass 9: "Melee (sh... Eat...", "Hea... Left the h..." beside Remove): the longest state a seat says,
         written where the panel writes it (the next patch puts the server's back), is cut nowhere and stays inside the panel */
      const seat = await page.evaluate(() => {
        const panel = document.querySelector('.hp-party'), pr = panel.getBoundingClientRect();
        /* the fullest row a leader sees: the longest role, a state, and Remove */
        for (const m of panel.querySelectorAll('.hp-m')) { m.querySelector('.hp-role').textContent = 'Melee (shield)'; m.querySelector('.hp-state').textContent = 'Away, spot held 7m'; m.querySelector('.hp-kick').hidden = false; }
        return Array.from(panel.querySelectorAll('.hp-m')).flatMap((m) => ['.hp-name', '.hp-role', '.hp-state', '.hp-kick'].map((q) => {
          const e = m.querySelector(q); if (!e || !e.getClientRects().length) return null;
          const r = e.getBoundingClientRect();
          return { q, t: e.textContent, cut: e.scrollWidth > e.clientWidth + 1, out: r.left < pr.left - 0.5 || r.right > pr.right + 0.5 };
        })).filter((x) => x && (x.cut || x.out));
      });
      if (seat.length) fails.push('PR-8b [' + tag + '] a seat\'s line is cut: ' + JSON.stringify(seat));
      /* PR-8c THE PANEL KEEPS ONE SIZE (Tyler 2026-12-19: "the party window keeps growing and shrinking when things change"): whatever its seats say, or
         with nothing said, and with the press's answer up, the panel's height is the same */
      const tall = await page.evaluate(() => {
        const panel = document.querySelector('.hp-party'), msg = panel.querySelector('.hp-msg'), all = (w) => { for (const e of panel.querySelectorAll('.hp-state')) e.textContent = w; return panel.getBoundingClientRect().height; };
        const was = msg.textContent, out = { quiet: all(''), targeted: all('Targeted'), long: all('Away, spot held 7m · Offline') };
        msg.textContent = 'Leave the party?'; out.said = all(''); msg.textContent = was;
        return out;
      });
      if (new Set(Object.values(tall)).size !== 1 || !(tall.quiet > 0)) fails.push('PR-8c [' + tag + '] the party panel changes height with its words: ' + JSON.stringify(tall));
      await shot('party-panel');
      /* UI-2: each alert once; a re-read does not repeat them; dismiss removes one. */
      const lines = () => page.evaluate(() => Array.from(document.querySelectorAll('.hw-alert')).map((li) => li.getAttribute('data-kind')).sort().join(','));
      /* The town character (slot 1) has an invite waiting: its alert line rides beside the rare drop (UI-6). */
      await wait(page, () => document.querySelectorAll('.hw-alert').length >= 2, null, 3000);
      if ((await lines()) !== 'invite,rare') fails.push('UI-2 [' + tag + '] the alert lines are [' + (await lines()) + '], want [invite,rare]');
      await shot('strip-alerts');
      await pushEnvelope(page, s, 0);
      if ((await lines()) !== 'invite,rare') fails.push('UI-2 [' + tag + '] after a re-read the alert lines are [' + (await lines()) + ']');
      /* SH-1: Share on the rare line only; a press is ONE PNG on the clipboard, CARD.px times the card. */
      const shares = await page.evaluate(() => Array.from(document.querySelectorAll('.hw-alert')).map((li) => {
        const b = li.querySelector('[data-hs-act="alert-share"]');
        return li.getAttribute('data-kind') + ':' + (b && !b.hidden ? b.textContent : '-');
      }).sort().join(','));
      if (shares !== 'invite:-,rare:Share') fails.push('SH-1 [' + tag + '] the Share buttons read ' + shares);
      else {
        await page.evaluate(() => {
          window.__cards = [];
          Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async (items) => {
            const blob = await items[0].getType('image/png');
            const bmp = await createImageBitmap(blob);
            window.__cards.push({ type: blob.type, w: bmp.width, h: bmp.height });
          } } });
        });
        await page.click('.hw-alert[data-kind="rare"] [data-hs-act="alert-share"]');
        await wait(page, () => window.__cards.length > 0 && /Card copied/.test(document.querySelector('.hw-alert[data-kind="rare"] .hw-alert-text').textContent), null, 4000);
        const got = await page.evaluate(() => ({ cards: window.__cards, line: document.querySelector('.hw-alert[data-kind="rare"] .hw-alert-text').textContent }));
        const card = got.cards[0];
        if (got.cards.length !== 1 || card.type !== 'image/png' || card.w !== 840 || card.h !== 400 || !/Card copied/.test(got.line))
          fails.push('SH-1 [' + tag + '] Share made ' + JSON.stringify(got));
      }
      /* UI-6: the invite toast answers in place: Join / Decline; Join is ONE accept, off while in flight. */
      const toast = '.hw-alert[data-kind="invite"]';
      const no = await page.evaluate((q) => { const b = document.querySelector(q + ' [data-hs-act="alert-no"]'); return b && !b.hidden ? b.textContent : null; }, toast);
      if (no !== 'Decline') fails.push('UI-6 [' + tag + '] the invite line offers ' + JSON.stringify(no) + ', not Decline');
      const acc0 = sent(s, 'hr_hunt_party_join_with').length;
      /* The press and the read in ONE turn: the button must be off from the press itself, not from some later paint. */
      const toastOff = await page.evaluate((q) => { const b = document.querySelector(q + ' [data-hs-act="alert-do"]'); b.click(); return b.disabled; }, toast);
      if (!toastOff) fails.push('UI-6 [' + tag + '] Join stayed on while the intent was in flight');
      await page.waitForTimeout(700);
      const ta = sent(s, 'hr_hunt_party_join_with').slice(acc0);
      if (ta.length !== 1 || ta[0].body.p_slot !== 1 || ta[0].body.p_invite !== 'bbbbbbbb-0000-4000-8000-000000000002') fails.push('UI-6 [' + tag + '] Join sent ' + JSON.stringify(ta.map((c) => c.body)));
      /* UI-7: the strip's right-click. Tab 1 (own, in no party): Invite to party, ONE own invite; tab 0 (partied): Leave party. */
      const menuIds = async (slot) => {
        await page.keyboard.press('Escape');
        await page.click('.char-tab[data-slot="' + slot + '"]', { button: 'right' });
        await wait(page, () => document.querySelector('.hw-menu .hw-mi'), null, 2000);
        return page.evaluate(() => Array.from(document.querySelectorAll('.hw-menu .hw-mi')).map((b) => b.getAttribute('data-hs-act')));
      };
      const m1 = await menuIds(1);
      if (!m1.includes('party-invite') || m1.includes('party-leave')) fails.push('UI-7 [' + tag + '] tab 1 offers ' + JSON.stringify(m1));
      else {
        const before = sent(s, 'hr_hunt_party_invite_own').length;
        await page.click('.hw-menu [data-hs-act="party-invite"]');
        /* the answer itself, not 700 ms: on a busy machine the menu still read "Sending…" then (run 51417654185) */
        await wait(page, () => { const m = document.querySelector('.hw-menu.is-on'); return !m || !/Sending…/.test(m.innerText); }, null, 8000);
        await page.waitForTimeout(100);
        const io = sent(s, 'hr_hunt_party_invite_own').slice(before);
        if (io.length !== 1 || Object.keys(io[0].body).sort().join() !== 'p_idem,p_other_slot,p_slot' || io[0].body.p_slot !== 0 || io[0].body.p_other_slot !== 1) fails.push('UI-7 [' + tag + '] Invite sent ' + JSON.stringify(io.map((c) => c.body)));
        /* A finished action's menu leaves AT ONCE (blind playtest 2026-10-31: it stayed up; QA pass 9 shot 35: three seconds of "Wrenna joined
           the party" still read as stuck open) and a line on the page says what it did. The answer has come by here. */
        const told = await page.evaluate(() => Array.from(document.querySelectorAll('.char-strip-note.is-on')).map((e) => e.textContent).join());
        if (!/joined the party|joins at the next Start/.test(told)) fails.push('UI-7 [' + tag + '] the finished invite says ' + JSON.stringify(told));
        if (await page.evaluate(() => !!document.querySelector('.hw-menu.is-on'))) fails.push('UI-7 [' + tag + '] the menu stayed open after the invite: ' + JSON.stringify(await page.evaluate(() => (document.querySelector('.hw-menu') || {}).innerText)));
      }
      const m0 = await menuIds(0);
      if (!m0.includes('party-leave') || m0.includes('party-invite')) fails.push('UI-7 [' + tag + '] tab 0 offers ' + JSON.stringify(m0));
      else {
        const before = sent(s, 'hr_hunt_party_leave').length;
        await page.click('.hw-menu [data-hs-act="party-leave"]');
        await page.waitForTimeout(700);
        const lv = sent(s, 'hr_hunt_party_leave').slice(before);
        if (lv.length !== 1 || lv[0].body.p_slot !== 0) fails.push('UI-7 [' + tag + '] Leave sent ' + JSON.stringify(lv.map((c) => c.body)));
      }
      await page.keyboard.press('Escape');
      /* UI-3: the leader starts from the Hunts window, between hunts. */
      for (const m of s.env[0].party.members) { m.hunting = false; m.unit = null; }
      s.env[0].hunt.ended = true;
      s.env[0].hunt.session = Object.assign({}, s.env[0].hunt.session, { end_reason: 'left', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
      await pushEnvelope(page, s, 0);
      if (!(await openWin(page, 'h', 'hunts'))) fails.push('UI-3 [' + tag + '] H did not open the Hunts window');
      else {
        const W = '[data-hs-win="hunts"] ';
        /* UI-5 (Tyler 10-19, 2026-12-12): the PICKED ground's note, never a player count. */
        for (const hunt of ['millrace_sewer', 'coppercap_warrens', 'millrace_sewer']) {
          await openFar(page);
          await page.click(W + '.hw-hunt[data-hunt="' + hunt + '"] .hw-hunt-name');
          const got = await page.evaluate((q) => { const n = document.querySelector(q); return n && !n.hidden ? n.textContent : ''; }, W + '.hw-hunt-detail .hw-hunt-party');
          if (PLAYER_COUNT.test(got)) fails.push('UI-5 [' + tag + '] with ' + hunt + ' picked the note says a player count: ' + JSON.stringify(got));
        }
        const go = W + '.hw-hunt-detail [data-hs-act="enter"]';
        const label = await page.evaluate((q) => document.querySelector(q).textContent, go);
        if (label !== 'Start Hunt') fails.push('UI-3 [' + tag + '] the leader’s button reads ' + JSON.stringify(label));
        await shot('hunts-leader');
        s.startReplies.push({ ok: false, error: 'not_ready', seats: [{ seat: 1, name: 'Mira', error: 'away' }] });
        const before = sent(s, 'hr_hunt_party_start').length;
        await page.click(go);
        if (!(await page.evaluate((q) => document.querySelector(q).disabled, go))) fails.push('UI-3 [' + tag + '] Start Hunt stayed on while the intent was in flight');
        await page.waitForTimeout(700);
        /* a slow runner is still gathering at 700 ms: the answer is what the arm reads */
        await page.waitForFunction((q) => !/^Gathering/.test((document.querySelector(q) || {}).textContent || 'Gathering'), W + '.hh-intent-msg', { timeout: 8000 }).catch(() => {});
        const st = sent(s, 'hr_hunt_party_start').slice(before);
        if (st.length !== 1 || Object.keys(st[0].body).sort().join() !== 'p_hunt,p_idem,p_slot' || st[0].body.p_slot !== 0 || st[0].body.p_hunt !== 'millrace_sewer') fails.push('UI-3 [' + tag + '] Start sent ' + JSON.stringify(st.map((c) => c.body)));
        const said = await page.evaluate((q) => document.querySelector(q).textContent, W + '.hh-intent-msg');
        if (said !== 'Hunt not started. Mira is away.') fails.push('UI-3 [' + tag + '] a refused start says ' + JSON.stringify(said));
        /* UI-TRUTH (panel 2026-11-01): a seat under the floor hears first: the first press is ONE hr_hunt_party_warn and no start,
           the words name the seat, the button reads Enter Anyway, and only the second press starts. */
        const mira = s.env[0].party.members.find((m) => m.name === 'Mira');
        const hadLevel = mira.level;
        mira.level = 3;
        await pushEnvelope(page, s, 0);
        /* A WARNING THAT DID NOT LAND ARMS NOTHING (the server's burst limit, twice; a dropped connection reads so too, PI-2): the line says the party was not warned and
           why (and how long to wait), the button asks as before, nothing started, and the next press asks and tells again. */
        for (const [reply, want] of [[{ ok: false, error: 'rate_limited' }, 'Party not warned. Too many changes at once. Try again in a minute.'], [{ ok: false, error: 'rate_limited' }, 'Party not warned. Too many changes at once. Try again in a minute.']]) {
          const warns = sent(s, 'hr_hunt_party_warn').length, starts = sent(s, 'hr_hunt_party_start').length;
          s.warnReplies.push(reply);
          await page.click(go);
          /* read at the answer, not at a clock: a busy runner's reply took longer than the 600 ms waited here before */
          await wait(page, (q) => !/^Notifying/.test(document.querySelector(q + '.hh-intent-msg').textContent), W, 6000).catch(() => {});
          await page.waitForTimeout(100);
          const read = await page.evaluate((q) => [document.querySelector(q + '.hh-intent-msg').textContent, document.querySelector(q + '.hw-hunt-detail [data-hs-act="enter"]').textContent], W);
          if (read[0] !== want || read[1] !== 'Start Hunt' || sent(s, 'hr_hunt_party_warn').length < warns + 1 || sent(s, 'hr_hunt_party_start').length !== starts)
            fails.push('UI-TRUTH [' + tag + '] a warning that did not land (' + JSON.stringify(reply) + ') reads ' + JSON.stringify(read) + ', starts ' + (sent(s, 'hr_hunt_party_start').length - starts));
          s.warnReplies.length = 0;
          await page.waitForTimeout(650);
        }
        const warned0 = sent(s, 'hr_hunt_party_warn').length, started0 = sent(s, 'hr_hunt_party_start').length;
        await page.click(go);
        await page.waitForTimeout(500);
        const w1 = sent(s, 'hr_hunt_party_warn').slice(warned0);
        if (w1.length !== 1 || w1[0].body.p_hunt !== 'millrace_sewer' || sent(s, 'hr_hunt_party_start').length !== started0) fails.push('UI-TRUTH [' + tag + '] the first press sent warn ' + JSON.stringify(w1.map((c) => c.body)) + ', starts ' + (sent(s, 'hr_hunt_party_start').length - started0));
        const warnSaid = await page.evaluate((q) => [document.querySelector(q + '.hh-intent-msg').textContent, document.querySelector(q + '.hw-hunt-warn').textContent, document.querySelector(q + '.hw-hunt-detail [data-hs-act="enter"]').textContent], W);
        if (!/^Under Level \d+ \(death risk\): Mira \(3\)\. Party notified\. Press again to enter\.$/.test(warnSaid[0]) || !/^Under Level \d+ \(death risk\): Mira \(3\)$/.test(warnSaid[1]) || warnSaid[2] !== 'Enter Anyway') fails.push('UI-TRUTH [' + tag + '] the warning reads ' + JSON.stringify(warnSaid));
        /* Someone sits down under the floor after that warning: this press tells them too, and still starts nothing. */
        const late = Object.assign(clone(mira), { seat: 2, unit: null, name: 'Oren', level: 3 });
        s.env[0].party.members.push(late);
        await pushEnvelope(page, s, 0);
        await page.click(go);
        await page.waitForTimeout(500);
        if (sent(s, 'hr_hunt_party_warn').length !== warned0 + 2 || sent(s, 'hr_hunt_party_start').length !== started0) fails.push('UI-TRUTH [' + tag + '] a seat new since the warning walked in untold: warns ' + (sent(s, 'hr_hunt_party_warn').length - warned0) + ', starts ' + (sent(s, 'hr_hunt_party_start').length - started0));
        /* THE RISK IS CHANGED AFTER ASKING (12-targets 12), on another screen of the leader's, so this line's words still stand: the ask is taken back, the next press
           asks and tells the seats again, on the Risk the server holds now, and starts nothing. */
        s.env[0].danger = { risk: 'bold', held: {}, playing: null };
        await pushEnvelope(page, s, 0);
        const unasked = await page.evaluate((q) => document.querySelector(q).textContent, go);
        await page.click(go);
        await page.waitForTimeout(500);
        const toldAgain = await page.evaluate((q) => [document.querySelector(q + '.hh-intent-msg').textContent, document.querySelector(q + '.hw-hunt-detail [data-hs-act="enter"]').textContent], W);
        if (unasked !== 'Start Hunt' || sent(s, 'hr_hunt_party_warn').length !== warned0 + 3 || sent(s, 'hr_hunt_party_start').length !== started0
          || !/\(death risk\): Mira \(3\), Oren \(3\)\. Party notified\./.test(toldAgain[0]) || toldAgain[1] !== 'Enter Anyway') fails.push('UI-TRUTH [' + tag + '] a Risk changed after asking: the button read ' + JSON.stringify(unasked)
          + ', warns ' + (sent(s, 'hr_hunt_party_warn').length - warned0) + ', starts ' + (sent(s, 'hr_hunt_party_start').length - started0) + ', then ' + JSON.stringify(toldAgain));
        s.startReplies.push({ ok: false, error: 'not_ready', seats: [{ seat: 1, name: 'Mira', error: 'away' }] });
        await page.click(go);
        await page.waitForTimeout(500);
        if (sent(s, 'hr_hunt_party_start').length !== started0 + 1 || sent(s, 'hr_hunt_party_warn').length !== warned0 + 3) fails.push('UI-TRUTH [' + tag + '] the armed press did not start, once');
        delete s.env[0].danger;
        s.env[0].party.members.pop();
        mira.level = hadLevel;
        await pushEnvelope(page, s, 0);
        /* UI-ASK (QA pass 9 F1, P1, played: a Level 10 leader alone in its party, the Pyre Field, Bold; "Press again to go", Hunts closed and opened, the
           ground picked again: no note, the button read "Start Hunt", one press walked in and the hero died, 2 of 2). While armed the button reads Enter
           anyway; a warning that left the screen was never given, so the next press asks again and starts nothing. */
        const all = s.env[0].party.members;
        s.env[0].party.members = all.filter((m) => m.seat === s.env[0].party.self_seat);
        s.env[0].level = { xp: 0, level: 1, into: 0, need: 100 };   // this fixture sends no Level of its own
        await pushEnvelope(page, s, 0);
        const HARD = W + '.hw-hunt[data-hunt="krells_hold"] .hw-hunt-name';
        const ask = () => page.evaluate((q) => [document.querySelector(q + '.hw-hunt-detail [data-hs-act="enter"]').textContent, document.querySelector(q + '.hh-intent-msg').textContent].join('|'), W);
        const starts = sent(s, 'hr_hunt_party_start').length;
        await openFar(page);
        await page.click(HARD);
        await page.waitForTimeout(150);
        if ((await ask()) !== 'Start Hunt|' || !/Levels under/.test(await page.evaluate((q) => document.querySelector(q + '.hw-hunt-warn').textContent, W))) fails.push('UI-ASK [' + tag + '] CONTROL: a leader alone far under the floor reads ' + JSON.stringify(await ask()));
        for (const how of ['the first time', 'a close and a reopen', 'another ground and back', 'the same ground picked again']) {
          if (how === 'a close and a reopen') {
            await page.click('[data-hs-win="hunts"] [data-hs-close="hunts"]');
            await wait(page, () => !document.querySelector('[data-hs-win="hunts"]'), null, 4000);
            if (!(await openWin(page, 'h', 'hunts'))) { fails.push('UI-ASK [' + tag + '] H did not open Hunts again'); break; }
            await page.click(HARD);
          } else if (how === 'the same ground picked again') await page.click(HARD);
          else if (how === 'another ground and back') { await page.click(W + '.hw-hunt[data-hunt="millrace_sewer"] .hw-hunt-name'); await page.click(HARD); }
          await page.waitForTimeout(150);
          if (how !== 'the first time' && (await ask()) !== 'Start Hunt|') fails.push('UI-ASK [' + tag + '] after ' + how + ' the page reads ' + JSON.stringify(await ask()));
          await page.click(go);
          await page.waitForTimeout(250);
          if ((await ask()) !== 'Enter Anyway|Press again to go.') fails.push('UI-ASK [' + tag + '] ' + how + ', armed, the page reads ' + JSON.stringify(await ask()));
          if (sent(s, 'hr_hunt_party_start').length !== starts) { fails.push('UI-ASK [' + tag + '] ' + how + ' one press walked the leader in, the warning gone'); break; }
        }
        s.startReplies.push({ ok: false, error: 'not_ready', seats: [{ seat: 0, name: 'Tyler', error: 'away' }] });
        await page.click(go);
        await page.waitForTimeout(500);
        if (sent(s, 'hr_hunt_party_start').length !== starts + 1) fails.push('UI-ASK [' + tag + '] the armed press started ' + (sent(s, 'hr_hunt_party_start').length - starts) + ' times');
        s.env[0].party.members = all;
        delete s.env[0].level;
        await pushEnvelope(page, s, 0);
        /* UI-AWAY (QA pass 15 B, P2: "Hunt not started. Corwenna is away." and Enter with party stayed lit with no way to go without her, while Carry
           on had gone without her). THE HUNT VIEWED: a seat the server says is away is asked about first: the line names her, the button reads
           Go without Mira, Wait beside it. Wait sends nothing and takes the ask down; Go without Mira is ONE hr_hunt_party_start (slot, hunt, key:
           the server leaves her, 1127-party-start-leaves-away.sql) and its answer's `left` is said: her seat kept. */
        const away = all.find((m) => m.name === 'Mira');
        Object.assign(away, { away: true, seat_ms: 420000, hunting: false });
        await pushEnvelope(page, s, 0);
        await page.click(W + '.hw-hunt[data-hunt="millrace_sewer"] .hw-hunt-name');
        await page.waitForTimeout(150);
        const page3 = () => page.evaluate((q) => {
          const wait = document.querySelector(q + '[data-hs-act="ask-wait"]');
          return [document.querySelector(q + '.hw-hunt-detail [data-hs-act="enter"]').textContent, document.querySelector(q + '.hh-intent-msg').textContent, wait && !wait.hidden ? wait.textContent : '-'].join('|');
        }, W);
        const s0 = sent(s, 'hr_hunt_party_start').length;
        if ((await page3()) !== 'Start Hunt||-') fails.push('UI-AWAY [' + tag + '] CONTROL: before the press the page reads ' + JSON.stringify(await page3()));
        await page.click(go);
        await page.waitForTimeout(250);
        if ((await page3()) !== 'Go without Mira|Mira is away.|Wait' || sent(s, 'hr_hunt_party_start').length !== s0) fails.push('UI-AWAY [' + tag + '] the first press reads ' + JSON.stringify(await page3()) + ', starts ' + (sent(s, 'hr_hunt_party_start').length - s0));
        await page.click(W + '[data-hs-act="ask-wait"]').catch(() => fails.push('UI-AWAY [' + tag + '] Wait is not on screen'));
        await page.waitForTimeout(250);
        if ((await page3()) !== 'Start Hunt||-' || sent(s, 'hr_hunt_party_start').length !== s0) fails.push('UI-AWAY [' + tag + '] Wait reads ' + JSON.stringify(await page3()) + ', starts ' + (sent(s, 'hr_hunt_party_start').length - s0));
        await page.click(go);
        await page.waitForTimeout(250);
        s.startReplies.push({ ok: true, entered: 1, left: [{ seat: 1, name: 'Mira', error: 'away' }] });
        await page.click(go);
        await page.waitForTimeout(800);
        const went = sent(s, 'hr_hunt_party_start').slice(s0);
        if (went.length !== 1 || Object.keys(went[0].body).sort().join() !== 'p_hunt,p_idem,p_slot' || went[0].body.p_slot !== 0 || went[0].body.p_hunt !== 'millrace_sewer') fails.push('UI-AWAY [' + tag + '] Go without Mira sent ' + JSON.stringify(went.map((c) => c.body)));
        const told = await page.evaluate((q) => document.querySelector(q + '.hh-intent-msg').textContent, W);
        if (told !== 'Your party is heading to The Sewer. Mira stayed in town and kept a spot in the party.') fails.push('UI-AWAY [' + tag + '] the answer reads ' + JSON.stringify(told));
        Object.assign(away, { away: false, seat_ms: null });
        await pushEnvelope(page, s, 0);
        /* UI-BRING (2026-12-22, a real player: the four split while they were away, Enter twice sent one hero, who came home after 38 s, and the player
           never came back). THE HUNT VIEWED, a hero in no party beside one of the account's own: the first press sends nothing and names it, the lit press
           brings it and starts the PARTY's hunt, and only Enter alone goes alone. */
        const partied = s.env[0].party, own = s.env[1].hunt;
        s.env[0].party = null;
        s.env[1].hunt = null;
        await pushEnvelope(page, s, 0);
        await pushEnvelope(page, s, 1);
        const ALONE = W + '[data-hs-act="enter-alone"]';
        const pageB = () => page.evaluate(([q, a]) => { const e = document.querySelector(a); return [document.querySelector(q + '.hw-hunt-detail [data-hs-act="enter"]').textContent, document.querySelector(q + '.hh-intent-msg').textContent, e && e.getClientRects().length ? e.textContent : '-'].join('|'); }, [W, ALONE]);
        const counts = () => ['hr_hunt_party_invite_own', 'hr_hunt_party_start', 'hr_hunt_enter'].map((n) => sent(s, n).length);
        const from = counts(), since = () => counts().map((n, i) => n - from[i]).join();
        await page.click(W + '.hw-hunt[data-hunt="millrace_sewer"] .hw-hunt-name');
        await page.waitForTimeout(650);
        if ((await pageB()) !== 'Enter||-') fails.push('UI-BRING [' + tag + '] CONTROL: before the press the page reads ' + JSON.stringify(await pageB()));
        await page.click(go);
        await page.waitForTimeout(650);
        if ((await pageB()) !== 'Bring Druid and Enter|Not in your party: Druid.|Enter Alone' || since() !== '0,0,0') fails.push('UI-BRING [' + tag + '] the first press reads ' + JSON.stringify(await pageB()) + ' and sent (bring, party start, lone enter) ' + since());
        await page.click(ALONE).catch(() => fails.push('UI-BRING [' + tag + '] Enter alone is not on screen'));
        await page.waitForTimeout(900);
        if (since() !== '0,0,1') fails.push('UI-BRING [' + tag + '] Enter alone sent (bring, party start, lone enter) ' + since());
        if (!(await wait(page, (q) => document.querySelector(q), W, 500))) await openWin(page, 'h', 'hunts');
        await page.click(W + '.hw-hunt[data-hunt="millrace_sewer"] .hw-hunt-name');
        await page.waitForTimeout(650);
        s.seatOwn = partied;
        await page.click(go);
        await page.waitForTimeout(650);
        await page.click(go);
        await page.waitForTimeout(2200);
        if (since() !== '1,1,1') fails.push('UI-BRING [' + tag + '] the lit press sent (bring, party start, lone enter) ' + since() + ', want one bring and one party start more; the page reads ' + JSON.stringify(await pageB().catch(() => null)));
        s.seatOwn = null;
        s.env[0].party = partied;
        s.env[1].hunt = own;
        await pushEnvelope(page, s, 0);
        await pushEnvelope(page, s, 1);
      }
      /* UI-4: the command centre lists both characters. */
      if (!(await openWin(page, 'o', 'characters'))) fails.push('UI-4 [' + tag + '] O did not open the command centre');
      else {
        const names = await page.evaluate(() => Array.from(document.querySelectorAll('.hw-char .hw-char-name')).map((b) => b.textContent).join(','));
        if (names !== 'Tyler,Druid') fails.push('UI-4 [' + tag + '] the command centre lists ' + names);
        await shot('command-centre');
      }
      /* UI-8: no party finder (GR-69, 1059-no-party-finder.sql): the leader's Party window has Your party and Invites, and nothing to list or search. */
      if (await openWin(page, 'y', 'hunt-party')) {
        const P = '[data-hs-win="hunt-party"] ';
        const v = await page.evaluate((q) => ({ tabs: Array.from(document.querySelectorAll(q + '.hw-tab')).map((b) => b.getAttribute('data-tab')).join(),
          finder: !!document.querySelector(q + '[data-hs-act="list-party"], ' + q + '[data-hs-act="find"], ' + q + '[data-hs-act="find-weapon"]') }), P);
        if (v.tabs !== 'party,invites' || v.finder) fails.push('UI-8 [' + tag + '] the leader’s Party window reads ' + JSON.stringify(v));
      } else fails.push('UI-8 [' + tag + '] Y did not open the Party window for the leader');
      /* UI-3: the town character's Party window: the invite waiting, then Join. */
      await closeAll(page);
      await page.click('.char-tab[data-slot="1"]');
      await wait(page, () => document.querySelector('#panel-world[data-slot="1"]') && document.querySelector('.hs-launchers'));
      if (await openWin(page, 'y', 'hunt-party')) {
        const P = '[data-hs-win="hunt-party"] ';
        /* An invite is waiting: the Invites tab opens first; Join is ONE accept naming it. */
        const tab = await page.evaluate((q) => { const b = document.querySelector(q + '.hw-tab[aria-selected="true"]'); return b && b.getAttribute('data-tab'); }, P);
        if (tab !== 'invites') fails.push('UI-3 [' + tag + '] the Party window opened on ' + JSON.stringify(tab) + ' with an invite waiting');
        /* UI-17 (party panel 11-03: "only players you invite can join", and the window never said how): a hero in no party has the name box
           on screen, and the Invites tab's empty line says the other way (a right-click). */
        const way = await page.evaluate((q) => { const box = document.querySelector(q + '.hw-invite-name');
          return { box: !!box && box.getClientRects().length > 0 }; }, P);
        if (!way.box) fails.push('UI-17 [' + tag + '] with no party the Party window has no way to invite: ' + JSON.stringify(way));
        /* UI-18 (audit 2026-11-15 F16): Druid, in no party, invites Tyler by name while Tyler leads one. The server's already_in_party is
           TYLER's (hr_party_seat_own), so the line names him as the roster spells him; it read "You are already in a party" to a hero in none. */
        s.inviteReplies.push({ ok: false, error: 'already_in_party' });
        await page.fill(P + '.hw-invite-in', 'tyler');
        await page.click(P + '[data-hs-act="invite-name"]');
        await wait(page, (q) => /in a party/.test((document.querySelector(q + '.hh-intent-msg') || {}).textContent || ''), P, 3000);
        const said = await page.evaluate((q) => (document.querySelector(q + '.hh-intent-msg') || {}).textContent || '', P);
        if (said !== 'Tyler is already in a party. Switch to them and press Leave Party.') fails.push('UI-18 [' + tag + '] an invite refused already_in_party reads ' + JSON.stringify(said));
        await page.click(P + '.hw-tab[data-tab="invites"]');
        await shot('party-invites');
        const acc1 = sent(s, 'hr_hunt_party_join_with').length;
        /* (not on screen = the rule is red, never a crash) */
        await page.click(P + '.hw-invites [data-hs-act="accept"]', { timeout: 2000 }).catch(() => fails.push('UI-3 [' + tag + '] the invite’s Join is not on screen'));
        await page.waitForTimeout(700);
        const ac = sent(s, 'hr_hunt_party_join_with').slice(acc1);
        if (ac.length !== 1 || ac[0].body.p_slot !== 1 || ac[0].body.p_invite !== 'bbbbbbbb-0000-4000-8000-000000000002') fails.push('UI-3 [' + tag + '] Join sent ' + JSON.stringify(ac.map((c) => c.body)));
        /* A member (not the leader) cannot start: its Enter stays off, the leader picks the ground. Under another player's leader: a party none of
           this account's heroes leads (its own id). Under the account's own leader the window speaks for that leader (final walkthrough 2026-12-22 #1). */
        s.env[1].party = Object.assign(clone(s.env[0].party), { id: 'bbbbbbbb-0000-4000-8000-0000000000f3', self_seat: 1, leader_seat: 0 });
        await pushEnvelope(page, s, 1);
        if (await openWin(page, 'h', 'hunts')) {
          const enterOf = () => page.evaluate(() => { const e = document.querySelector('[data-hs-win="hunts"] .hw-hunt-detail [data-hs-act="enter"]'); return e && { off: e.disabled, text: e.textContent }; });
          const b = await enterOf();
          if (!b || !b.off || b.text !== 'Enter') fails.push('UI-3 [' + tag + '] a member’s Enter reads ' + JSON.stringify(b));
          s.env[1].party = Object.assign(clone(s.env[0].party), { self_seat: 1, leader_seat: 0 });
          await pushEnvelope(page, s, 1);
          await wait(page, () => { const e = document.querySelector('[data-hs-win="hunts"] .hw-hunt-detail [data-hs-act="enter"]'); return !!e && e.textContent === 'Start Hunt'; }, null, 3000);
          const own = await enterOf();
          if (!own || own.text !== 'Start Hunt') fails.push('UI-3 [' + tag + '] a member under the account’s own leader reads ' + JSON.stringify(own) + ', want the leader’s Start Hunt');
        } else fails.push('UI-3 [' + tag + '] H did not open the Hunts window for character 1');
        /* UI-9 (Tyler live v0.2.53, "the party screen is not working"): IN TOWN, in a party of two, the Party window
           opens on Your party: both seats by name with the leader's crown, the member's next step, and a Leave party
           that is ONE hr_hunt_party_leave for this slot, off from the press. */
        s.env[1].party.members.forEach((m) => { m.hunting = false; });
        /* two players' heroes, so the co-op row stands lit (PR-COOP) */
        s.env[1].party_people = s.env[1].party.members.map((m, i) => ({ seat: m.seat, user: '11111111-0000-4000-8000-0000000000d' + i, slot: 0, name: m.name }));
        await pushEnvelope(page, s, 1);
        if (await openWin(page, 'y', 'hunt-party')) {
          const P = '[data-hs-win="hunt-party"] ';
          const v = await page.evaluate((q) => {
            const sel = document.querySelector(q + '.hw-tab[aria-selected="true"]');
            const seats = Array.from(document.querySelectorAll(q + '.hw-seat')).map((li) => ({ name: li.querySelector('.hw-seat-name').textContent,
              lead: !li.querySelector('.hw-seat-lead').hidden, self: li.classList.contains('is-self'), where: li.querySelector('.hw-seat-state').textContent, shown: li.getBoundingClientRect().height > 0 }));
            const leave = document.querySelector(q + '[data-hs-act="leave"]');
            const lr = leave && leave.getBoundingClientRect();
            const pick = document.querySelector(q + '[data-hs-act="party-hunts"]');
            const klass = document.querySelector(q + '.hw-party-class');
            return { tab: sel && sel.getAttribute('data-tab'), seats, next: document.querySelector(q + '.hw-party-next').textContent,
              classLine: klass && !klass.hidden && klass.getBoundingClientRect().height > 0 ? klass.textContent : null,
              coop: ((d) => (d && !d.hidden && d.getBoundingClientRect().height > 0 ? d.textContent : null))(document.querySelector(q + '.hw-party-coop')),
              memberPicks: !!pick && pick.getBoundingClientRect().width > 0,
              leave: !!leave && !leave.hidden && !leave.disabled && lr.width > 0 && leave.textContent === 'Leave Party' };
          }, P);
          const names = v.seats.map((x) => x.name + (x.lead ? '*' : '') + (x.self ? '@' : '') + ':' + x.where).join('|');
          if (v.tab !== 'party' || names !== 'Tyler*:In town|Mira@:In town' || !v.seats.every((x) => x.shown) || !v.leave || v.memberPicks
            || v.next !== 'Hunt Selection: Awaiting Tyler') fails.push('UI-9 [' + tag + '] the Party window in town reads ' + JSON.stringify(v));
          /* PR-CLASS on the page: the fixture's shield and bow, on the party's Sewer row (2 heroes of 2 classes). */
          {
            const said = 'Party BonusHigher Depth in The Sewer';
            if (v.classLine !== said) fails.push('UI-9 [' + tag + '] the class line reads ' + JSON.stringify(v.classLine) + ', the measured line is ' + JSON.stringify(said));
          }
          { /* PR-COOP on the page: the row reads what the server's party_people make of it */
            const users = new Set((s.env[1].party_people || []).map((x) => x.user));
            const said = users.size > 1 ? 'Co-op Bonus+5% Level XP' : users.size ? 'Co-op BonusRequires another player' : null;
            if (v.coop !== said) fails.push('UI-9 [' + tag + '] the co-op row reads ' + JSON.stringify(v.coop) + ', want ' + JSON.stringify(said));
          }
          await shot('party-town');
          delete s.env[1].party_people;   // the presses below are one account's
          await pushEnvelope(page, s, 1);
          const lv = sent(s, 'hr_hunt_party_leave').length;
          /* it asks first (UI-LEAVE-ASK): the first press reads Confirm and sends nothing */
          const asked = await page.evaluate((q) => { const b = document.querySelector(q + '[data-hs-act="leave"]'); b.click(); return b.textContent; }, P);
          await page.waitForTimeout(200);
          if (asked !== 'Confirm' || sent(s, 'hr_hunt_party_leave').length !== lv) fails.push('UI-9 [' + tag + '] Leave party\'s first press reads ' + JSON.stringify(asked) + ' and sent ' + (sent(s, 'hr_hunt_party_leave').length - lv));
          const off = await page.evaluate((q) => { const b = document.querySelector(q + '[data-hs-act="leave"]'); b.click(); return b.disabled; }, P);
          await page.waitForTimeout(700);
          const l = sent(s, 'hr_hunt_party_leave').slice(lv);
          if (!off || l.length !== 1 || l[0].body.p_slot !== 1) fails.push('UI-9 [' + tag + '] Leave party sent ' + JSON.stringify(l.map((c) => c.body)) + (off ? '' : ', on while in flight'));
        } else fails.push('UI-9 [' + tag + '] Y did not open the Party window for character 1 in town');
      } else fails.push('UI-3 [' + tag + '] the Party window did not open for character 1');
      } catch (e) { if (e === FIRST_RED) throw e; fails.push(harnessFail('[' + tag + '] a page step', e)); }
      if (errors.length) fails.push('UI-4 [' + tag + '] console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
  } catch (e) {
    if (e !== FIRST_RED) throw e;
  } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

/* ── THE MUTANTS: each must turn at least one rule red. ── */
const PURE_MUTANTS = [
  ['a fall while the party climbs says the party ended', 'src/shell/alerts.js', '...(partyStillHunts(cs) ? null : partyEndFold(cs, h)),', '...partyEndFold(cs, h),'],
  ['an invitation another account sent has a Cancel (UI-ASK-CANCEL)', 'src/shell/windows/party-roster.js', 'p.asked.filter((i) => i.can)', 'p.asked'],
  ['the press names no invitation (UI-ASK-CANCEL)', 'src/shell/windows/party-roster.js', "attr(li.querySelector('button'), 'data-invite', i.id); ", ''],
  ['a canceled invitation stands until a reload (UI-ASK-CANCEL)', 'src/session/party-intents.js', "p_invite: String(invite), p_idem: newIdem() }), peers)", "p_invite: String(invite), p_idem: newIdem() }), [])"],
  ['a climb\'s end stands over the next hunt', 'src/shell/alerts.js', ' || (open && a.run && a.run !== open)) {', ') {'],
  ['the badge names no more past four lines (UI-BADGE)', 'src/app/character-strip.js', "more > 0 ? [t('heroes.strip_alert_more', { count: more })] : []", "[]"],
  ['Start again from the badge opens nothing (UI-BADGE)', 'src/shell/alert-goes.js', "if (a.action === 'restart') return { win: 'hunt-summary', done: false };", ""],
  ['a death on screen still opens its ended hunt (UI-BADGE)', 'src/shell/alert-goes.js', "return { win: h && h.ended ? 'hunt-summary' : null, done: !!h && h.ended };", "return { win: null, done: false };"],
  /* UI-RECRUIT (critic 2026-12-13 C1-F27) */
  ['the strip offers recruits before their Level (UI-RECRUIT)', 'src/app/character-strip.js', '    if (o && o.ready) return o.slots.length;', '    if (o) return o.slots.length;'],
  /* PR-AWAY (QA pass 16 A) */
  ['the reader\'s own heroes read away (PR-AWAY)', 'src/session/party-sections.js', '  ownHere(cs, seats, me);\n', ''],
  ['a friend\'s away seat reads as here (PR-AWAY)', 'src/session/party-sections.js', 'who.id === mine.id', 'who.id'],
  ['an away seat\'s keep stands frozen (PR-AWAY)', 'src/session/party-sections.js', 'const seatMs = keepLeft(s.away === true', 'const seatMs = ((ms) => ms)(s.away === true'],
  ['a friend\'s two days read in minutes (PR-AWAY)', 'src/shell/widgets/party-panel.js', 'm.seatMs > 3600000 ?', 'false ?'],
  ['a hero not on screen is read as often as the one on it (PR-AWAY)', 'src/session/town-poll.js', '  if (aside && now - Math.max(a.at || 0, cs.receivedAt || 0) < JOB_WAIT_MAX_MS) return false;\n', ''],
  ['a friend home reads hunting in the top bar until somebody looks (PR-AWAY)', 'src/shell/shell.js', 'if (p === ctx.character || ironNow) settleAwaySeat(', 'if (p === ctx.character) settleAwaySeat('],
  ['an away seat is never read again (PR-AWAY)', 'src/session/town-poll.js', '  if (!p || !seatsMove(p)) return false;\n  let a = AWAY.get(cs);', '  if (true) return false;\n  let a = AWAY.get(cs);'],
  ['an away seat is read on every tick (PR-AWAY)', 'src/session/town-poll.js', '  if (!townAskDue(true, a.busy, a.at, cs.receivedAt, now)) return false;\n  a.busy = true;\n  a.at = now;\n  Promise.resolve().then(() => cs.load())', '  a.busy = true;\n  a.at = now;\n  Promise.resolve().then(() => cs.load())'],
  ['a party with no away seat is read anyway (PR-AWAY)', 'src/session/town-poll.js', '  if (!p || !seatsMove(p)) return false;\n  let a = AWAY.get(cs);', '  if (!p) return false;\n  let a = AWAY.get(cs);'],
  /* ...and a party that hunts while this hero is in town is read too (friends playthrough 2026-12-13 F21) */
  ['a party hunting while this hero is in town is never read (PR-AWAY)', 'src/session/town-poll.js', 'const seatsMove = (p) => p.anyAway || (p.anyHunting', 'const seatsMove = (p) => p.anyAway || (false'],
  /* AL-MERGE, UI-NAMES (QA pass 16) */
  ['two takes\' tally cards merge into one line (AL-TALLY-NAMES)', 'src/shell/widgets/alerts.js', "const at = a.kind + (a.take ? '|' + a.take : '')", 'const at = a.kind'],
  ['the armor-weight ask names no hero (AL-TALLY-NAMES)', 'src/shell/tally-asks.js', "t('tally.ask_why_heroes', { heroes: listWords(hs, hs.length), why })", 'why'],
  /* AL-TALLY-WEIGHT (QA mid 12-11; 1203-tally-own-take.sql: the server picks the weight) */
  ['a card\'s Take sets an armor weight before its answer (AL-TALLY-WEIGHT)', 'src/shell/widgets/alerts.js', "(cs) => answerAsk(ctx.account, cs, x.ask, action === 'alert-do'));",
    "(cs) => ctx.account.server.rpc('hr_tally_set', { p_slot: cs.slot, p_weight: 'heavy' }).then(() => answerAsk(ctx.account, cs, x.ask, action === 'alert-do')));"],
  ['a reason for every hero listed names them all again (AL-TALLY-WEIGHT)', 'src/shell/tally-asks.js', 'hs.length && !all(hs) ?', 'hs.length ?'],
  /* AL-TALLY-OWN (game-designer 2026-12-11, 1203-tally-own-take.sql) */
  ['a standing take reads as a card (AL-TALLY-OWN)', 'src/shell/tally-asks.js', '    if (k.own) {\n', '    if (false) {\n'],
  ['the reader drops the standing take\'s mark (AL-TALLY-OWN)', 'src/session/tally-party.js', 'own: a.own === true }));', 'own: false }));'],
  ['a standing take offers a Take (AL-TALLY-OWN)', 'src/shell/tally-asks.js', 'ownTake, button: \'\', text:', 'ownTake, text:'],
  ['a hero with no room reads as waiting for the next hunt (AL-TALLY-OWN)', 'src/shell/tally-asks.js', "(reason === 'tally_full' ? 'own_full' : 'own_wait')", "'own_wait'"],
  ['a standing take offers the auto-accept box (AL-TALLY-OWN)', 'src/shell/widgets/alerts.js', "a.action === 'tallytake' && !a.ownTake && ctx", "a.action === 'tallytake' && ctx"],
  /* AL-TALLY-HELD (QA phone 2026-12-11) */
  ['a card the server says can\'t be taken yet offers its Take (AL-TALLY-HELD)', 'src/shell/tally-asks.js', 'held: !!k.reason, text:', 'held: false, text:'],
  ['a held line\'s Take is painted on (AL-TALLY-HELD)', 'src/shell/widgets/alerts.js', 'off: !!a.pending || !!a.held, hidden:', 'off: !!a.pending, hidden:'],
  ['a Take answers a hero held back too (AL-TALLY-HELD)', 'src/shell/widgets/alerts.js', ".filter((x) => action !== 'alert-do' || !x.held);", ';'],
  ['a merged line is held by its first card alone (AL-TALLY-HELD)', 'src/shell/widgets/alerts.js', '    row.held = !!row.held && !!a.held;\n', ''],
  ['a later card\'s refusal goes unsaid on the merged line (AL-TALLY-HELD)', 'src/shell/widgets/alerts.js', '    row.msg = row.msg || a.msg;\n', ''],
  ['a card keeps the words and hold of its first read (AL-TALLY-HELD)', 'src/shell/alerts.js', "if (card && (card.text !== a.text || !!card.held !== !!a.held)) { a.text = card.text; a.held = !!card.held; any = true; }", ''],
  ['a press of a standing take\'s line sends a Take (AL-TALLY-OWN)', 'src/shell/widgets/alerts.js', "    if (action === 'alert-do' && !a.button) return;\n", ''],
  ['a refusal the line already says is said twice (AL-TALLY-WEIGHT)', 'src/shell/intent-words.js', 'note && !String(words).includes(note) ?', 'note ?'],
  ['three recruits\' tally cards stand as three lines (AL-TALLY-ONE)', 'src/data/alerts.js', ", decline: 'No thanks', merge: 'tally.ask_heroes' }),", ", decline: 'No thanks' }),"],
  ['a merged line loses its heroes one by one (AL-MERGE-FADE)', 'src/shell/alerts.js', 'parts.some((o) => o.born > a.born)', 'false'],
  ['four heroes\' titles stand as four lines (AL-MERGE)', 'src/data/alerts.js', ", fadeMs: 120000, merge: 'heroes.title_ready_heroes' }),", ', fadeMs: 120000 }),'],
  ['the leader reads no Lead on a friend\'s seat (UI-LEAD)', 'src/shell/windows/party-roster.js', "return r.isLeader && m.seat !== r.selfSeat ? { act: 'lead-give', seat: m.seat } : null;", 'return null;'],
  ['a seat that does not lead hands the lead on (UI-LEAD)', 'src/shell/windows/party-roster.js', "return r.isLeader && m.seat !== r.selfSeat ?", 'return m.seat !== r.selfSeat ?'],
  /* UI-FRIEND (1238-party-join-with.sql) */
  ['a Join from a hunt sends the plain Join, no plan on the server (UI-FRIEND-HOME)', 'src/session/party-home.js', '  if (!home.length) return joinWith(account, cs, invite);', '  return joinWith(account, cs, invite);'],
  ['a Join from a hunt sends no party mate home (UI-FRIEND-HOME)', 'src/session/party-home.js', 'home.filter((h) => h !== cs).map((h) => h.slot)', '[]'],
  ['a Join from a hunt brings the whole four home (UI-FRIEND-HOME)', 'src/session/party-home.js', 'return [cs].concat(bringOrder(cs, mates).slice(0, 1));', 'return [cs].concat(bringOrder(cs, mates));'],
  ['a Join from a hunt brings a hunter home while a hero waits in town (UI-FRIEND-HOME)', 'src/session/party-home.js', '  if (all.some((o) => !out(o) && bringable(o, cs))) return [cs];\n', ''],
  ['a plan still waiting reads as joined (UI-FRIEND-HOME)', 'src/session/party-home.js', "    if (p && p.state === 'done') {", '    if (p) {'],
  ['a plan the server dropped reads as still coming home (UI-FRIEND-HOME)', 'src/session/party-home.js', "    if (p && p.state === 'dropped') return", '    if (false) return'],
  ['the company left hunting is not read when the plan finishes (UI-FRIEND-HOME)', 'src/session/party-home.js', '.filter((h) => h && h.status !== \'closed\' && typeof h.load === \'function\' && !heroes.includes(h)).map((h) => h.load())', '.filter(() => false)'],
  ['an Invite from a hunt sends the plain invite (UI-FRIEND-HOME)', 'src/session/party-home.js', '  if (!out(cs)) {\n    if (!byId)', '  if (true) {\n    if (!byId)'],
  ['an Invite from a hunt by account id sends a name (UI-FRIEND-HOME)', 'src/session/party-intents.js', 'p_target: byId ? String(target.id) : null,', 'p_target: null,'],
  ['the stepped-out line opens the hero\'s own Hunts, not its leader\'s (UI-FRIEND-HOME)', 'src/shell/party-end-lines.js', 'Number.isInteger(lead.slot) ? lead.slot : cs.slot;', 'Number.isInteger(lead.slot) ? cs.slot : cs.slot;'],
  ['under the new UI a hero with no Blessing is not named (AL-BOLD)', 'src/shell/party-end-lines.js', "(bare ? 'party.bold_by_bare' : 'party.bold_by')", "'party.bold_by'"],
  ['a friend\'s Bold pick warns on after a death took the party to Steady (AL-BOLD, H145)', 'src/shell/party-end-lines.js', 'RISKS[play.risk].breakOff !== false', 'RISKS[play.from].breakOff !== false'],
  ['a friend\'s Bold line stands after a death took the party to Steady (AL-BOLD)', 'src/shell/alerts.js', '(?:low|lowstam|boldpick):', '(?:low|lowstam):'],
  ['each stepped-out hero reads its own line (UI-FRIEND-HOME)', 'src/shell/party-end-lines.js', "seat: p ? 'room:' + n.who : undefined", "seat: p ? 'room:' + cs.slot : undefined"],
  ['the stepped-out line names one hero (UI-FRIEND-HOME)', 'src/shell/party-end-lines.js', "  return { names: andWords(heroes.map(who)), party: p ? p.id : undefined", "  return { names: who(cs), party: p ? p.id : undefined"],
  ['a full party says nothing before the invite (UI-FULL)', 'src/shell/windows/party.js', "  if (!room.full) return '';\n", "  return '';\n"],
  ['the sent invite names no one who steps out (UI-FULL)', 'src/shell/windows/party.js', 'return bare ? t(', 'return true ? t('],
  ['a refused Join whose invite is gone says nothing (AL-JOIN-SAID)', 'src/shell/widgets/alerts.js', 'up === false ? why && withNote(a.text, why) : ', ''],
  ['a full company reads Party Full on a friend\'s Invite (UI-FRIEND)', 'src/shell/menu-providers.js', "return !room.steppable ? t('shell.party_full') : room.hunting ?", "return true ? t('shell.party_full') : room.hunting ?"],
  ['a full company out hunting offers the Invite (UI-FRIEND)', 'src/shell/menu-providers.js', ": room.hunting ? t('party.invite_hunting') : null;", ': null;'],
  ['the leader steps out for a friend (UI-FRIEND)', 'src/session/party-sections.js', "s.seat !== p.me && s.seat !== p.leader) own.push(s);", "s.seat !== p.me) own.push(s);"],
  ['the oldest seats step out first (UI-FRIEND)', 'src/session/party-sections.js', "own.sort((a, b) => rank.get(a) - rank.get(b) || b.seat - a.seat);", "own.sort((a, b) => a.seat - b.seat);"],
  ['the Join brings no one (UI-FRIEND)', 'src/session/party-intents.js', 'bring: bringOrder(cs, others).slice(0, 3).map((o) => o.slot) };', 'bring: [] };'],
  ['the Join brings by slot, not by job (UI-FRIEND)', 'src/session/party-sections.js', "return (r && r === mine ? 10 : 0) + (i < 0 ? 5 : i); };", "return 0; };"],
  ['the Join re-reads only the invited hero (UI-FRIEND)', 'src/session/party-intents.js', 'p_bring: bring, p_idem: newIdem() });\n    return joinedOf(ans, await settled(cs, ans, [cs].concat(others)));', 'p_bring: bring, p_idem: newIdem() });\n    return joinedOf(ans, await settled(cs, ans, [cs]));'],
  ['a hero passed over goes unsaid (UI-FRIEND)', 'src/data/party-words.js', "    + passed.map((x) => '. ' + (x.error", "    + [].map((x) => '. ' + (x.error"],
  ['Leave party from a friend\'s party takes one hero (UI-FRIEND)', 'src/session/party-intents.js', "const own = ids.size > 1 ? peers.filter(", "const own = false ? peers.filter("],
  ['the heroes that left together are not regrouped (UI-FRIEND)', 'src/session/party-intents.js', "      try { await account.server.rpc('hr_hunt_party_invite_own', { p_slot: cs.slot, p_other_slot: o.slot, p_idem: newIdem() }); } catch (e) { break; }\n", ''],
  ['Bring skips the company\'s own pair (UI-FRIEND)', 'src/session/party-sections.js', "  if (!p) return true;\n  const mine", "  if (!p) return true;\n  return false;\n  const mine"],
  ['Bring pulls a hero out of a hunting pair (UI-FRIEND)', 'src/session/party-sections.js', "if ((mine && mine.id === p.id) || p.anyHunting) return false;", "if (mine && mine.id === p.id) return false;"],
  ['Bring pulls a hero away from a friend (UI-FRIEND)', 'src/session/party-sections.js', "  return ids.size === 1;\n}", "  return true;\n}"],
  ['the Lead press names no seat (UI-LEAD)', 'src/shell/windows/party-roster.js', "() => giveLead(ctx.account, ctx.character, seat)", "() => giveLead(ctx.account, ctx.character, 0)"],
  ['every seat is read as the party leader (UI-NAMES)', 'src/shell/widgets/party-panel.js', "  prop(lead, 'hidden', !leads);", "  prop(lead, 'hidden', false);"],
  ['"Not in a party" is said beside the seats (UI-NAMES)', 'src/shell/widgets/party-panel.js', "  prop(el.querySelector('.hp-party .hh-empty'), 'hidden', !!r.members.length);", ''],
  /* AL-PARTY, FOLLOW (QA pass 10 F12, F17) */
  ['Open your party takes a party mate off the screen (AL-PARTY)', 'src/shell/widgets/alerts.js', 'ctx.goTo(here ? ctx.character.slot : Number.isInteger(a.go) ? a.go : a.slot,', 'ctx.goTo(Number.isInteger(a.go) ? a.go : a.slot,'],
  ['Open your party opens the party of a hero in none (AL-PARTY)', 'src/shell/widgets/alerts.js', 'ctx.goTo(here ? ctx.character.slot : Number.isInteger(a.go) ? a.go : a.slot,', 'ctx.goTo(a.action === \'party\' ? ctx.character.slot : Number.isInteger(a.go) ? a.go : a.slot,'],
  ['Start again sends a seat\'s restart, always refused (AL-PARTY)', 'src/shell/widgets/alerts.js', "  if (toSummary(ctx, a)) {\n    const at = a.fold", "  if (false) {\n    const at = a.fold"],
  ['a lone hero\'s Start again opens the summary (AL-PARTY)', 'src/shell/widgets/alerts.js', "a.action === 'restart' ? !!partyMembershipOf(", "a.action === 'restart' ? !partyMembershipOf("],
  /* AL-RUN (qa-mid-1211 c) */
  ['a run\'s end line has no door (AL-RUN)', 'src/shell/widgets/alerts.js', "  if (a.action === 'restart' && !a.session) return true;\n", ''],
  ['a run\'s Hunt Summary stands off (AL-RUN)', 'src/shell/widgets/alerts.js', 'off: !!a.pending || !!a.held, hidden:', "off: !!a.pending || !!a.held || (a.action === 'restart' && !a.session), hidden:"],
  /* AL-QA12 (QA pass 12) */
  ['a room\'s end is a line a hero (AL-QA12)', 'src/shell/party-end-lines.js', '|| (roomOfHunt(h.huntId) &&', '|| (false &&'],
  ['every ground\'s shared end is one line (AL-QA12)', 'src/shell/party-end-lines.js', '(roomOfHunt(h.huntId) && h.endReason', '(h.endReason'],
  ['a room\'s deaths are one line (AL-QA12)', 'src/shell/party-end-lines.js', "h.endReason !== 'died' && ", ''],
  ['the hero on screen is not who says it (AL-QA12)', 'src/shell/party-end-lines.js', '(o.slot === account.viewed || o.slot < cs.slot)', 'o.slot < cs.slot'],
  ['the line said first is not taken back for the hero on screen (AL-QA12)', 'src/shell/alerts.js', 'if (a.own && toldByParty(', 'if (a.own && !roomOfHunt((huntOf(account.character(a.slot)) || {}).huntId) && toldByParty('],
  /* AL-QA11 (QA pass 11) */
  ['a hero home is offered a hunt to see (AL-QA11)', 'src/shell/widgets/alerts.js', ' : !!h && h.ended;', ' : false;'],
  ['a hero still hunting is offered its summary (AL-QA11)', 'src/shell/widgets/alerts.js', ' : !!h && h.ended;', ' : !!h;'],
  ['one end that brings the party home is two lines (AL-QA11)', 'src/shell/party-end-lines.js', 'k.endedAtMs === h.endedAtMs && shows(', 'false && shows('],
  ['the line said first is never taken back (AL-QA11)', 'src/shell/alerts.js', 'if (a.own && toldByParty(', 'if (false && toldByParty('],
  ['an older end silences this one (AL-QA11)', 'src/shell/party-end-lines.js', ' && k.endedAtMs === h.endedAtMs', ''],
  ['a climb home line is looked for as a death (AL-QA11)', 'src/shell/party-end-lines.js', "(runRulesOf(h.huntId) || roomOfHunt(h.huntId) ? 'party' : ", '('],
  ['a line no own hero shows silences this one (AL-QA11)', 'src/shell/party-end-lines.js', " && shows(o, partyEndKind(k))", ''],
  ['a leader\'s Target reads Follow the leader (FOLLOW)', 'src/shell/widgets/settings-intent.js', ' || (!!lead && lead.seat === party.selfSeat);', ';'],
  ['Hunt prep offers a lone hero or the leader Follow the leader (FOLLOW)', 'src/shell/windows/hunt-prep/builder.js', "  patchFollow(select, follow, d ? d.targetMode : null);\n", ''],
  ['Hunt prep reads the stored follow of a hero that follows nobody (FOLLOW)', 'src/shell/windows/hunt-prep/builder.js', "prop(select, 'value', follow.shown(d.targetMode));", "prop(select, 'value', d.targetMode);"],
  ['the one in front is the party leader at home (FOLLOW)', 'src/shell/widgets/settings-intent.js', '(party.leader !== null && party.members.find((m) => m.unit === party.leader)) || ', ''],
  ['the co-op row is on for one account\'s four (PR-COOP)', 'src/shell/windows/party-roster.js', '.map((x) => x.id)).size > 1;', '.map((x) => x.id)).size > 0;'],
  ['a scale ground reads no party line (PR-CLASS, the audit R-05)', 'src/shell/windows/party-roster.js', "t('party.depth_pay', { place: huntName(hunt) }) : ''", "'' : ''"],
  ['the class line stays on while the party hunts (PR-CLASS)', 'src/shell/windows/party-roster.js', "if (r.anyHunting || r.members.length < 2) return '';", "if (r.members.length < 2) return '';"],
  ['the class line needs a ground the party has hunted (PR-CLASS)', 'src/shell/windows/party-roster.js', 'const hunt = (p.hunt && !partyOutgrew(p.hunt, r.members) ? p.hunt : null) || (cs && advisedHunt(cs)) || (recommendation(r.members.map((m) => m.level)).row || {}).hunt;', 'const hunt = p.hunt;'],
  /* PR-2 only a STAGED pack's weapon waits for its ship (lane/v0312-grounds): the Saltings open on a ship file no whole file folds must read red, its Censer unserved.
     When the Saltings ships (tools/pack.mjs: its status reads open), move this anchor to the next staged pack that carries a wand or staff */
  ['a staged pack opens with its wand unserved (PR-2)', 'src/data/grounds/the_saltings/pack.js', "  status: 'staged',\n  sql: null,", "  status: 'open',\n  sql: \"1261-pack-the_saltings.generated.sql\","],
  ['a party line names a ground the party outgrew (PR-CLASS, QA pass 15)', 'src/shell/windows/party-roster.js', '(p.hunt && !partyOutgrew(p.hunt, r.members) ? p.hunt : null)', 'p.hunt'],
  ['a seen end stays in the lines (AL-3, party panel 2026-11-03)', 'src/shell/alerts.js', 'if (stale || seenEnd || ', 'if (stale || '],
  ['a closed line whose id the saved list drops comes back on a reload (AL-QA9)', 'src/shell/alerts.js', '    c.id = alertSeenId(c.id); ', '    '],
  ['the saved list drops an id with the server\'s timestamp (AL-QA9)', 'src/session/residue.js', "  return at < 1 ? id : id.slice(0, at + 1) + id.slice(at + 1).replace(/[^A-Za-z0-9_:.-]/g, '_').slice(0, 120);", '  return id;'],
  ['the last hunt\'s end line stays into the next (AL-3, Brannoc 10-22)', 'src/shell/alerts.js', '|| (open && RETIRE.has(a.kind) && a.session && a.session !== open)', ''],
  ['the low alert counts the bag mid-hunt (AL-2, Brannoc 10-22)', 'src/session/item-sections.js', '  return huntBagOf(cs) || bagOf(cs);', '  return bagOf(cs);'],
  ['a reload raises "has ended" over the hero on screen (AL-3, QA2 Pellow 10-25)', 'src/shell/alerts.js', 'account.viewed === cs.slot || account.viewed === null, ', 'account.viewed === cs.slot, '],
  ['a death off screen raises no line', 'src/shell/alerts.js', '    if (!deathSeen(cs, h.sessionId)) out.push(', '    if (false) out.push('],
  ['the store paying per use still warns out of stock', 'src/shell/low-supply.js', "const storePays = !s || s.supplySource === 'store' || s.onEmpty !== 'end';", 'const storePays = false;'],
  ['a hero with no mana pool is warned about drinks', 'src/shell/low-supply.js', "const uses = (id) => kindOf(id) !== 'drink' || hero.manaMax > 0;", 'const uses = () => true;'],
  ['a slot item in the bag reads as out of stock', 'src/shell/low-supply.js', 'const stock = (id) => have.get(ownVersionOf(id, s.slots)) || 0;', 'const stock = () => 0;'],
  ['the run-out line names no takeover', 'src/shell/hunt-event-alerts.js', ": typeof ev.next === 'string' && Number.isInteger(ev.slot)", ': false'],
  ['the new action bar\'s run-out line names a slot number (H123)', 'src/shell/hunt-event-alerts.js', "? 'shell.next_used' : 'shell.slot_takes_over'", "? 'shell.slot_takes_over' : 'shell.slot_takes_over'"],
  ['another hero raises the run-out line', 'src/shell/hunt-event-alerts.js', ' || ev.u !== h.hero.unit) && !(imbue', ') && !(imbue'],
  ["a party member's rare drop alerts this hero", 'src/shell/hunt-event-alerts.js', '  if (me === null || !Number.isInteger(ev.u) || ev.u !== me) return null;\n', '  if (!h) return null;\n'],
  ['a rare whose owner is unproven alerts this hero (the ended party hunt, March 2026-11-14)', 'src/shell/hunt-event-alerts.js', 'if (me === null || !Number.isInteger(ev.u) || ev.u !== me) return null;', 'if (!h || (me !== null && Number.isInteger(ev.u) && ev.u !== me)) return null;'],
  ["the ended hunt forgets the hero's unit (its own rare raises nothing)", 'src/shell/hunt-event-alerts.js', 'return known && known.session === h.sessionId && Number.isInteger(known.unit) ? known.unit : null;', 'return null;'],
  ['the run-out event raises nothing', 'src/shell/alerts.js', 'const c = rareOf(cs, ev, heroUnit.get(cs.slot)) || runOutOf(cs, ev);', 'const c = rareOf(cs, ev, heroUnit.get(cs.slot));'],
  ['an alert fires on every read', 'src/shell/alerts.js', '    if (WAITS.has(c.kind) ? mine.has(c.id) : wasSeen(cs, c.id)) return false;\n', ''],
  ['the shown ids are not kept for the next visit', 'src/shell/alerts.js', "    cs.setResidue('alerts', { off: Array.isArray(r.off) ? r.off : [], seen: (Array.isArray(stored) ? stored : []).concat(ids).slice(-ALERTS_SEEN_MAX) });\n", ''],
  ['a switched-off kind still alerts', 'src/shell/alerts.js', '    if (!alertShown(cs, c.kind, account.characters())) return false;\n', ''],
  ['the rare alert has no Share', 'src/data/alerts.js', ", button: 'Open Inventory', share: 'Share',", ", button: 'Open Inventory',"],
  ['the rare alert forgets where it was found', 'src/shell/hunt-event-alerts.js', 'place: huntName(h.huntId),', 'place: null,'],
  ['the card names no hero', 'src/shell/share-card.js', "f.hero && { text: t('shell.found_by', { hero: f.hero }),", "false && { text: t('shell.found_by', { hero: f.hero }),"],
  ['the icon is smoothed to a fractional scale', 'src/shell/share-card.js', 'size: icon * iconScale });', 'size: icon * iconScale + 3 });'],
  ['the card paints a literal colour', 'src/shell/share-card.js', "{ op: 'rect', x: 0, y: 0, w, h, fill: '--bg-2' },", "{ op: 'rect', x: 0, y: 0, w, h, fill: '#1a1d23' },"],
  ['a party intent changes the record before the server', 'src/session/character-session.js', "  async leaveParty() {\n    if (this._closed) return { ok: false, error: 'closed' };\n",
    "  async leaveParty() {\n    if (this._closed) return { ok: false, error: 'closed' };\n    this._record = Object.freeze(Object.assign({}, this._record, { version: this._record.version }));\n"],
  ['a kick names a user', 'src/session/character-session.js', "{ p_slot: this.slot, p_seat: seat, p_idem: newIdem() }", "{ p_slot: this.slot, p_seat: seat, p_user: this.uid, p_idem: newIdem() }"],
  ['a malformed seat is sent', 'src/session/character-session.js', "if (this._closed || !Number.isInteger(seat) || seat < 0 || seat > 7) return { ok: false, error: 'bad_intent' };", "if (this._closed) return { ok: false, error: 'bad_intent' };"],
  ['the server role pick is trusted over the weapon', 'src/session/party-sections.js', "role: roleForWeapon(w, pick),", "role: pick || roleForWeapon(w, null),"],
  ['a training pointer runs with no Stop line', 'src/session/party-sections.js', "const TOWN_KIND_WORDS = Object.freeze({ training: () => t('link.training') });", 'const TOWN_KIND_WORDS = Object.freeze({});'],
  /* ('a fuel run is not named' retired with the fuel runs: the last artisan pointer left party-sections.js, lane/cloud-retire-flame-skill;
     re-read by lane/sig-flame, GitHub 47617974531) */
  ['the Stop line ignores a town pointer that is not a bury', 'src/shell/windows/inventory/bury.js', "  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';", "  return '';"],
  ['a party start re-reads nobody', 'src/session/party-intents.js', "    await Promise.all(Array.from(new Set(reread)).filter((o) => o && o.status !== 'closed')\n      .map((o) => (Object.prototype.hasOwnProperty.call(envs, String(o.slot)) && takeWhole(o, envs[o.slot]) ? true : o.load())));\n", ''],
  ['the start does not settle a fueling own character first', 'src/session/party-intents.js', '  for (const o of peers) await settleTownActivity(o);\n', ''],
  ['an own invite names a user', 'src/session/party-intents.js', '{ p_slot: cs.slot, p_other_slot: otherSlot, p_idem: newIdem() }', '{ p_slot: cs.slot, p_other_slot: otherSlot, p_user: account.userId, p_idem: newIdem() }'],
  ['an own invite re-reads only the inviter', 'src/session/party-intents.js', '  const peers = partyPeersOf(account, cs).concat(other ? partyPeersOf(account, other) : []);', '  const peers = partyPeersOf(account, cs);'],
  ['an own invite to the same slot is sent', 'src/session/party-intents.js', ' || otherSlot === cs.slot) {', ') {'],
  /* Re-planted 10-22: `if (p && h)` became equivalent (partyOf now reads the same party section, so h is set whenever
     p is) and was "caught" only by PR-2's ENOENT crash. Same fault — a party in town is not listed — planted directly. */
  ['the roster is the hunt section only (a party in town is not listed)', 'src/shell/widgets/party-panel.js', '  if (p) {\n    const members = p.seats.map(', '  if (p) {\n    const members = p.seats.filter((s) => s.hunting).map('],
  /* UI-SEAT (audit 2026-11-29 P-10): the bug itself, then the panel's old name-only target */
  ['the Party window\'s seats name nobody (UI-SEAT, P-10)', 'src/shell/windows/party-roster.js', '      markPlayer(li, seatPlayer(people, m, r.selfSeat));\n', ''],
  ['a seat names its player by name only (UI-SEAT)', 'src/shell/widgets/party-panel.js', '  return p ? { id: p.id, name: m.name, slot: p.slot } : { name: m.name };', '  return { name: m.name };'],
  ['an away seat reads as in town', 'src/shell/widgets/party-panel.js', "  if (m.away) return m.seatMs === null ? t('widgets.away')", "  if (false) return m.seatMs === null ? t('widgets.away')"],
  ['the party panel names no holder (bug #59)', 'src/shell/widgets/party-panel.js', '  const all = turnsOf(cs);', '  const all = null;'],
  ['the holder ignores the laps run (bug #59)', 'src/hunt-view/pack-hold.js', '{ runs: runs + lap, hold: world.holdNext }', '{ runs: lap, hold: world.holdNext }'],
  ['a tank too weak to hold reads as waiting its turn (bug #59)', 'src/shell/widgets/party-hold.js', "  if (turn === 'weak') return t('widgets.too_weak_to_hold');\n", ''],
  ["a tank's turn is never drawn on its row (bug #59)", 'src/shell/widgets/party-panel.js', "  text(el.querySelector('.hp-turn'), m.turn || '');\n", ''],
  ['the rotation has no footer (bug #59)', 'src/shell/widgets/party-hold.js', "  text(el.querySelector('.hp-tanks'), v.show ? v.note : '');\n", ''],
  ['One tank holds ignores who pulls', 'src/shell/widgets/party-hold.js', '(tanks.find((m) => m.seat === r.pullSeat) || tanks[0] || {})', '(tanks[0] || {})'],
  ['One tank holds names no tank (Tyler 2026-10-22)', 'src/shell/widgets/party-hold.js', "action === 'hold-one' ? v.fallback :", "action === 'hold-one' ? null :"],
  ['a member can change who holds', 'src/shell/widgets/party-hold.js', '  if (!v.show || !v.isLeader) return true;\n', '  if (!v.show) return true;\n'],
  ['the hold switch stays on while in flight', 'src/shell/widgets/party-hold.js', '  const off = !v.isLeader || pending;', '  const off = !v.isLeader;'],
  ['a press on what the server holds is sent again', 'src/shell/widgets/party-hold.js',
    "  if ((action === 'hold-one' && v.one) || seat === now || (seat !== null && !Number.isInteger(seat))) return true;\n", "  if (seat !== null && !Number.isInteger(seat)) return true;\n"],
  ['the pick note never names who takes over', 'src/shell/widgets/party-hold.js', "others: others.length === 1 ? t('widgets.takes_over_if_leaves', { others: others[0], name }) : t('widgets.the_others_take_turns_if_leaves', { name })", "others: 'another tank takes over'"],
  ['a hold press re-reads nobody', 'src/session/party-intents.js', "rpc('hr_party_hold_set', { p_slot: cs.slot, p_seat: seat, p_idem: newIdem() }), peers)", "rpc('hr_party_hold_set', { p_slot: cs.slot, p_seat: seat, p_idem: newIdem() }), [])"],
  ['not_a_tank has no words of its own', 'src/data/refusal-words.js', "  not_a_tank: 'Requires a sword and shield',\n", ''],
  ['the switch goes with the hunt', 'src/shell/widgets/party-hold.js', '  const show = r.inParty && tanks.length > 1;', '  const show = r.inParty && tanks.length > 1 && r.anyHunting;'],
  ['a guarding tank reads as too weak (Tyler 2026-10-22)', 'src/hunt-view/pack-hold.js', ": picked ? 'guard' : 'weak');", ": 'weak');"],
  ['a pick made mid-lap reads as in force', 'src/hunt-view/pack-hold.js', '{ runs: runs + lap, hold: world.holdNext }', '{ runs: runs + lap }'],
  ['a weak pick raises no warning', 'src/shell/widgets/party-hold.js', '    if (own && underHoldFloor(own, known)) warn =', '    if (false) warn ='],
  ['DPS and HPS shows with nobody hunting', 'src/shell/widgets/party-panel.js', "  prop(expand, 'hidden', iron ? !r.members.length : !r.anyHunting);", "  prop(expand, 'hidden', iron ? !r.members.length : false);"],
  /* UI-LEAVE-OWN (newcomer audit v0.3.10): the account's own heroes leave in one press */
  ['the own-heroes Leave sends on the first press', 'src/shell/widgets/party-leave.js', '  if (!sc.leaveOwnArmed) {\n', '  if (false) {\n'],
  ['the own-heroes Leave shows for one own hero', 'src/shell/widgets/party-leave.js', "const OWN_WORDS = Object.freeze({ 2: 'party.leave_own_both',", "const OWN_WORDS = Object.freeze({ 1: 'party.leave_own_both', 2: 'party.leave_own_both',"],
  ['the own-heroes Leave sends only the pressing hero home', 'src/shell/widgets/party-leave.js', '() => bringPartyHome(ctx.account, cs)', '() => cs.leaveHunt()'],
  /* iron play-test P2-17: the board never prints the hunt bar's Leave Hunt (All 4) a second time */
  ['the party board prints the hunt bar\'s Leave again', 'src/shell/widgets/party-panel.js', 'covered ? { show: false, n: own.n } : own', 'own'],
  ['the hunt bar leaves an own party with one hero', 'src/shell/widgets/hunt-topbar.js', 'leaveOwnWordOf(ctx.account, ctx.character)', 'null'],
  ['beside a friend the press says Both', 'src/shell/widgets/party-leave.js', 't(out.others.length ?', 't(false ?'],
  ['beside a friend the board says Both', 'src/shell/widgets/party-leave.js', 'friends: !!out && out.others.length > 0', 'friends: false'],
  ['the hunt bar takes all home on The rest hunt on', 'src/session/party-home.js', ' || p.leaveTogether === false', ''],
  ['a fallen hero comes home a second time', 'src/shell/party-end-lines.js', 'o.hunting && (o.seat', '(o.seat'],
  ['a hero that may stay is said to leave', 'src/shell/menu-providers.js', 'room.names.slice(0, room.sure)', 'room.names.slice(0)'],
  ['an answered invitation still stands on the line', 'src/session/party-sections.js', 'was.some((n) => !asked.includes(n))', 'false'],
  ['beside a friend the hunt bar leaves with one hero', 'src/session/party-home.js', '  return [cs, ...was.own.filter((o) => o !== cs)];', '  return was.others.length ? [] : [cs, ...was.own.filter((o) => o !== cs)];'],
  ['the party board never draws the own-heroes Leave', 'src/shell/widgets/party-panel.js', '  patchLeaveOwn(el, covered ? { show: false, n: own.n } : own, sc);\n', ''],
  /* PR-8b THE SECOND LINE (1913-party-fall-together.sql) */
  ['a press on the second line sets the first', 'src/shell/widgets/party-leave.js', "tip: 'party.down_tip', set: setFallTogether", "tip: 'party.down_tip', set: setLeaveTogether"],
  ['the second line shows the first one\'s pick', 'src/shell/widgets/party-leave.js', "fall: Object.freeze({ of: 'fall'", "fall: Object.freeze({ of: 'together'"],
  ['a server without the second line shows it as Keep Hunting', 'src/session/party-sections.js', "typeof p.fall_together === 'boolean' ? p.fall_together : null", 'p.fall_together === true'],
  /* PR-8c THE TWO LINES IN COMPLETION SETTINGS */
  ['Completion Settings sends the party\'s line as the hero on screen (PR-8c)', 'src/shell/windows/hunt-after-pane.js', 'send(() => line.set(ctx.account, lead, home))', 'send(() => line.set(ctx.account, ctx.character, home))'],
  ['a new answer for a death leaves the other heroes\' reads as they were (PR-8c)', 'src/session/party-sections.js', 'p.leaveTogether, p.fallTogether, p.invited, p.seats.map', 'p.leaveTogether, p.invited, p.seats.map'],
  /* PR-8 THE PARTY'S ONE RULE (1093-party-rule.sql) */
  ['a seat that does not lead may press the rule', 'src/shell/widgets/party-leave.js', '  if (!v.show || !v.isLeader || want === v.together || sc.pending) return true;', '  if (!v.show || want === v.together || sc.pending) return true;'],
  ['the switch stays on while in flight', 'src/shell/widgets/party-leave.js', '  const off = !v.show || !v.isLeader || pending;', '  const off = !v.show || !v.isLeader;'],
  ['a press on what the server holds is sent', 'src/shell/widgets/party-leave.js', ' || want === v.together || sc.pending) return true;', ' || sc.pending) return true;'],
  ['a seat that does not lead reads the switch as its own', 'src/shell/widgets/party-leave.js', "  const label = says || (v.isLeader || !v.leader ? t(line.label) : t(line.read, { name: v.leader }));", '  const label = says || t(line.label);'],
  ['the rule set names a user', 'src/session/party-intents.js', "'hr_party_leave_together_set', { p_slot: cs.slot, p_on: on, p_idem: newIdem() }", "'hr_party_leave_together_set', { p_slot: cs.slot, p_on: on, p_user: account.userId, p_idem: newIdem() }"],
  ['the rule set re-reads only the asker', 'src/session/party-intents.js', "'hr_party_leave_together_set', { p_slot: cs.slot, p_on: on, p_idem: newIdem() }), peers));", "'hr_party_leave_together_set', { p_slot: cs.slot, p_on: on, p_idem: newIdem() }), [cs]));"],
  ['a section with no rule reads as on', 'src/session/party-sections.js', "    leaveTogether: typeof p.leave_together === 'boolean' ? p.leave_together : null,", '    leaveTogether: p.leave_together !== false,'],
  ['a full bag\'s seat reads only Back in town (lane/bag-full-party)', 'src/shell/widgets/party-leave.js', "  if (why === 'bag_full') return t('party.seat_bag');\n", ''],
  ['a seat that came home reads as in town', 'src/shell/widgets/party-panel.js', '  if (m.ended) return seatEndWords(m.ended.why, m.ended.hunt);\n', ''],
  ['the rest are never told a seat came home', 'src/shell/party-end-lines.js', 'p ? p.seats.filter((s) => s.seat !== p.me && s.ended) : []', '[]'],
  ['a quiet line is never saved as told (AL-QA10 a)', 'src/shell/alerts.js', '    if (c.quiet) keepSeenByAll(cs, stored, ids);\n', ''],
  ['an own hero\'s leave is told by the party too (AL-QA10 b)', 'src/shell/party-end-lines.js', '=== newest && !ownSeat(p.id, s.seat))', '=== newest)'],
  ['an own hero\'s leave says has ended, not the party\'s words (AL-QA10 b)', 'src/shell/alerts.js', "out.push(seatEnd ? { id: 'ended:'", "out.push(false ? { id: 'ended:'"],
  ['an own hero\'s own seat end is never marked told (AL-QA10 b)', 'src/shell/alerts.js', "  if (seatEnd) out.push({ id: seatEnd.id,", "  if (false) out.push({ id: seatEnd.id,"],
  ['a seat\'s end is told for one hero only (AL-QA10 c)', 'src/shell/alerts.js', "    for (const o of shared.length ? account.characters() : []) {", '    for (const o of []) {'],
  ['a folded party line is never stored for its hero (QA pass 7)', 'src/shell/alerts.js', '{ mine.add(c.id); if (!c.transient) keepSeen(cs, stored, [c.id]); return false; }', '{ mine.add(c.id); return false; }'],
  ['the last hero hunting is told the rest hunt on', 'src/shell/party-end-lines.js', "text: left ? t('party.seat_end_rest', vars) : t('party.seat_end_alone', vars) };", "text: t('party.seat_end_rest', vars) };"],
  ['a party of one with invites out reads as alone (R-27)', 'src/shell/windows/party-roster.js', '  if (r.isLeader && asked) return', '  if (false && asked) return'],
  ['a party line says Died for a climb (QA pass 11)', 'src/shell/widgets/party-leave.js', "return (runFallWords(hunt) || { seat: t('party.seat_died') }).seat;", "return t('party.seat_died');"],
  ['a seat\'s end forgets its ground (QA pass 11)', 'src/session/party-sections.js', "at: typeof e.at === 'string' ? e.at : null, hunt } : null);", "at: typeof e.at === 'string' ? e.at : null, hunt: null } : null);"],
  ['the party panel reads a climb\'s fall as a death (QA pass 11)', 'src/shell/widgets/party-panel.js', 'seatEndWords(m.ended.why, m.ended.hunt)', 'seatEndWords(m.ended.why)'],
  ['the rest read a climb\'s fall as a death (QA pass 11)', 'src/shell/party-end-lines.js', ': seatEndWords(s.ended.why, s.ended.hunt), name: hero };', ': seatEndWords(s.ended.why), name: hero };'],
  ['an own hero\'s fall in a climb is a death to its account (QA pass 11)', 'src/shell/party-end-lines.js', 'why: seatEndWords(s.ended.why, s.ended.hunt), name: on[0].name };', 'why: seatEndWords(s.ended.why), name: on[0].name };'],
  ['the way home from a climb wears the skull (QA pass 11)', 'src/shell/alerts.js', "out.push(runRulesOf(h.huntId) ? /** @type {any} */ ({ id:", "out.push(false ? ({ id:"],
  ['a climb\'s fall brings the party home as a death (F11)', 'src/hunt-view/summary-model.js', "reason === 'party_member_died' ? runFallWords(hunt) : null", 'null'],
  ['the alert reads a climb\'s fall as a death (F11)', 'src/shell/party-end-lines.js', 'runHomeWords(h.endReason, h.endBy, h.huntId) ||', ''],
  ['the came-home line names nobody', 'src/data/party-words.js', "(by && String(by)) || say('A party member')", "say('A party member')"],
  ['a warning that did not land does not say the party was not told (PI-2)', 'src/session/party-intents.js', "Object.assign({}, r, { verb: 'hunt_party_warn' })", 'r'],
  ['a burst of warnings does not say the wait (PI-2)', 'src/data/refusal-words.js', "hunt_party_warn: Object.freeze({ rate_limited: 'Too many changes at once. Try again in a minute.' }),", 'hunt_party_warn: Object.freeze({}),'],
  ['a dropped far pick stands its two minutes (PR-TRUTH, 1115)', 'src/shell/party-end-lines.js', 'return far(a) && (!pick || pick.id !== a.id);', 'return !!pick && pick.id !== a.id;'],
  ['an older far pick stands beside the newest (PR-TRUTH, 12-targets 12)', 'src/shell/alerts.js', '      if (pickOver(a, now)) { alerts.splice(i, 1); any = true; continue; }\n', ''],
  ['the oldest far pick takes the newest down (PR-TRUTH, 12-targets 12)', 'src/shell/party-end-lines.js', 'far(a) ? now.find(far) : null;', 'far(a) ? now.filter(far).pop() : null;'],
  ['the member\'s alert forgets the Risk (PR-TRUTH, 12-targets 12)', 'src/session/party-sections.js', 'risk: STANCE_IDS.includes(n.risk) ? n.risk : null });', 'risk: null });'],
  ['a stance the client does not know is handed on (PR-TRUTH)', 'src/session/party-sections.js', 'risk: STANCE_IDS.includes(n.risk) ? n.risk : null });', 'risk: n.risk });'],
  ['the Bold words on Steady (PR-TRUTH, 12-targets 12)', 'src/data/party-words.js', "(RISKS[risk].breakOff === false ? '. ' + say(ctx.many ? '{names} can die there.' : '{name} can die there.') : '')", "'. ' + say('{name} can die there.')"],
  /* lane/bag-full-party: the full bag's own words; an own hero's full bag or death is no "soon" for the one on screen under All come home */
  ['a full bag that brought the party home reads as a leave (PR-TRUTH)', 'src/data/party-words.js', "  bag_full: 'Your party returned to town. {member}’s bag and Storage are full.',\n", ''],
  ['a full bag or a death is said to come home with the hero on screen (PR-TRUTH)', 'src/shell/party-end-lines.js', "ENDS_ALONE.includes(h.endReason) ? p.fallTogether === true && !runRulesOf(h.huntId) : p.leaveTogether === true", 'p.leaveTogether === true'],
  ['a knock-out in the Tower is said to bring the climb home (1913)', 'src/shell/party-end-lines.js', 'p.fallTogether === true && !runRulesOf(h.huntId)', 'p.fallTogether === true'],
  ['a friend\'s stamina end reads as leaving (PR-TRUTH, panel 2026-11-01)', 'src/data/party-words.js', "typeof why === 'string' && Object.prototype.hasOwnProperty.call(CAME_HOME_BECAUSE, why) && CAME_HOME_BECAUSE[why])", 'false)'],
  ['the summary drops why the friend ended (PR-TRUTH)', 'src/hunt-view/summary-model.js', '|| cameHomeWords(reason, by, why, hero);', '|| cameHomeWords(reason, by, null, hero);'],
  ['a notice from the server never reaches the alerts (PR-TRUTH)', 'src/shell/alerts.js', 'for (const n of noticesOf(cs) || []) {', 'for (const n of []) {'],
  ['a friend\'s low stamina warns nobody (PR-TRUTH)', 'src/shell/party-end-lines.js', '.filter((s) => s.hunting && s.staminaLowMs !== null)', '.filter(() => false)'],
  ['an own hero low with its friends is left out of the party\'s line (AL-QA14)', 'src/shell/party-end-lines.js', '.filter((s) => s.hunting && s.staminaLowMs !== null)', '.filter((s) => s.seat !== p.me && s.hunting && s.staminaLowMs !== null)'],
  ['a pick over three own heroes is a line a hero (AL-QA14)', 'src/shell/alerts.js', 'text: said, party: w ? w.party : undefined,', 'text: said, party: undefined,'],
  ['a pick over own heroes names only the hero reading it (AL-QA14)', 'src/shell/party-end-lines.js', 'o === cs || (noticesOf(o) || []).some(same)', 'o === cs'],
  ['each own hero folds the party\'s line under its own first low friend (AL-QA14)', 'src/shell/party-end-lines.js', "kind: 'partywarn', session, party: p.id, seat: null,", "kind: 'partywarn', session, party: p.id, seat: low.find((s) => s.seat !== p.me).seat,"],
  ['each own hero raises its own line for one seat\'s low stamina (AL-QA13)', 'src/shell/alerts.js', '    if (seatLine) { mine.add(c.id); keepSeen(cs, stored, [c.id]); const moved = seatLine.text !== c.text; seatLine.text = c.text; return moved; }', ''],
  ['the party\'s one line keeps the first hero\'s words (AL-QA14)', 'src/shell/alerts.js', ' const moved = seatLine.text !== c.text; seatLine.text = c.text; return moved; }', ' return false; }'],
  ['a friends-row invite that worked says nothing (PR-TRUTH)', 'src/shell/windows/friends.js', "r && typeof r.done === 'string' ? r.done\n", "false ? ''\n"],
  ['a low-stamina warning outlives its hunt (PR-TRUTH)', 'src/shell/alerts.js', "const stale = a.kind === 'partywarn' && (a.session ? a.session !== open : !!open);", 'const stale = a.kind === \'partywarn\' && !a.session && !!open;'],
  ['a warned ground stays up over the hunt it warned of (PR-TRUTH)', 'src/shell/alerts.js', "const stale = a.kind === 'partywarn' && (a.session ? a.session !== open : !!open);", 'const stale = a.kind === \'partywarn\' && !!a.session && a.session !== open;'],
  ['the roster loses a seat\'s low stamina (PR-TRUTH)', 'src/shell/widgets/party-panel.js', 'seatMs: s.seatMs, staminaLowMs: s.staminaLowMs,', 'seatMs: s.seatMs,'],
  /* AL-LIVE (the full-game audit's F7, 2026-11-15): a live line is the envelope's. */
  ['[F7] a live line stands after the server stopped saying it (AL-LIVE)', 'src/shell/alerts.js', '      if (unsaid(a.id)) { alerts.splice(i, 1); any = true; continue; }\n', ''],
  ['a live line keeps the words of the read that raised it (AL-LIVE)', 'src/shell/alerts.js', '      if (said.has(a.id) && said.get(a.id) !== a.text) { a.text = said.get(a.id); any = true; }\n', ''],
  ['a live line the server stopped saying is never news again (AL-LIVE)', 'src/shell/alerts.js', '    forget(cs, unsaid);\n', ''],
  ['the saved list keeps a live id the server stopped saying: no news after a return (AL-LIVE)', 'src/shell/alerts.js',
    'if (Array.isArray(r.seen) && r.seen.some(unsaid)) cs.setResidue(', 'if (false) cs.setResidue('],
  ['a line about something that happened is judged as a live one (AL-LIVE)', 'src/shell/alerts.js', 'const LIVE = /^(?:low|lowstam|boldpick):/;', 'const LIVE = /^(?:low|lowstam|boldpick|out):/;'],
  ['only a friend\'s stamina is live: a supply line stands when the store pays (AL-LIVE)', 'src/shell/alerts.js', 'const LIVE = /^(?:low|lowstam|boldpick):/;', 'const LIVE = /^(?:lowstam|boldpick):/;'],
  ['a live line goes with its hunt\'s end (AL-LIVE)', 'src/shell/alerts.js', "const unsaid = (id) => !!open && LIVE.test(id) && id.split(':')[1] === open && !said.has(id);", 'const unsaid = (id) => LIVE.test(id) && !said.has(id);'],
  ['a solo invite on a hunt reads as a bare refusal (PR-TRUTH)', 'src/data/refusal-words.js', "party_invite: Object.freeze({ hunt_open: 'Leave your hunt to invite', party_hunting: 'The party is hunting. Invite after it returns to town.' }),", "party_invite: Object.freeze({ party_hunting: 'The party is hunting. Invite after it returns to town.' }),"],
  ['a hero sent home by a leave raises a plain end line', 'src/shell/alerts.js', "  else if (h.ended && h.endReason === 'party_member_left') out.push(", '  else if (false) out.push('],
  ['the summary says the hunt ended (no member, no hero)', 'src/hunt-view/summary-model.js', "  if (typeof by === 'string' && by && (reason === 'party_member_left'", "  if (false && (reason === 'party_member_left'"],
  ['the summary forgets who sent the hero home', 'src/hunt-view/summary-model.js', "    by: typeof s.end_by === 'string' && s.end_by.trim() ? s.end_by.trim().slice(0, 40) : null,", '    by: null,'],
  ['not ready names nobody', 'src/shell/intent-words.js', "  if (waits) return [t('shell.nobody_went_in', { waits })", "  if (waits) return ['Not everyone in the party is ready.'"],
];
const PAGE_MUTANTS = [
  /* iron play-test P1-4: the Party window marks the hero on screen, never "(you)" after its name (UI-9, on the page) */
  ['the Party window marks no hero as the one on screen', 'src/shell/windows/party-roster.js', "      cls(li, 'is-self', m.seat === r.selfSeat);\n", ''],
  /* UI-5 is judged on the page alone (the Hunts window's ground page): this mutant sat in PURE_MUTANTS, where no rule reads that note,
     since lane one-kind-of-hunt moved UI-5 off the pure catalogue table onto the page (run 49064774189 in-page-13: NOT caught) */
  ['a ground\'s page says a player count again (UI-5, one kind of hunt)', 'src/shell/windows/hunt-detail.js', "  text(note, said);\n  prop(note, 'hidden', !said);", "  text(note, said || 'Recommended: 2+ players');\n  prop(note, 'hidden', false);"],
  /* QA pass 9 */
  ['a tab gives its width back (UI-1c)', 'src/app/character-strip.js', "{ holdWidths(rows); if (cut()) loose(); }", '{}'],
  ['a cut tab keeps its whole line (UI-1b)', 'src/app/character-strip.js', 'const cut = () => read.some((e) => e.scrollWidth > e.clientWidth);', 'const cut = () => false;'],
  ['a seat\'s state shares the role\'s line and is cut (PR-8b)', 'src/styles/hunt.css', '.hp-line.is-sub { gap: 0 8px; margin-top: -2px; flex-wrap: wrap; }', '.hp-line.is-sub { gap: 8px; margin-top: -2px; }\n.hp-line.is-sub > .hp-state { order: 0 !important; flex: 0 1 auto !important; white-space: nowrap !important; overflow: hidden !important; }'],
  ['Enter after a press on a hero\'s tab presses the tab again (UI-1c)', 'src/shell/shell.js', 'byHand: handHeld, ', ''],
  ['a quiet seat gives up its state\'s line and the panel shrinks (PR-8c)', 'src/styles/hunt.css', '.is-tight .hp-state { overflow: visible; }', '.is-tight .hp-state { overflow: visible; }\n.hp-state:empty { display: none; }'],
  ['a finished pick says nothing once its menu has left (UI-7)', 'src/shell/context-menu.js', "closeFloatMenu(doc, owner); told(r.done, at); return;", "closeFloatMenu(doc, owner); return;"],
  ['a finished pick holds the menu open a while (UI-7, QA pass 9 shot 35)', 'src/shell/context-menu.js', "if (r && typeof r.done === 'string') { closeFloatMenu(doc, owner); told(r.done, at); return; }", "if (r && typeof r.done === 'string') { say(r.done); view.setTimeout(() => closeFloatMenu(doc, owner), 3000); return; }"],
  ['a hero in no party has no way to invite (UI-17)', 'src/shell/windows/party.js', "cls(root.querySelector('.hw-invite-name'), 'is-on', true);", "cls(root.querySelector('.hw-invite-name'), 'is-on', !!mine);"],
  ['an invitee already partied reads as the inviter (UI-18, audit F16)', 'src/shell/windows/party.js', "verb: 'party_invite', invitee: own || name }", "verb: 'party_invite' }"],
  ['the Party window grows a finder tab again (UI-8)', 'src/shell/windows/party.js', "const TABS = Object.freeze([['party', t('social.party')], ['invites', t('social.invites')]]);", "const TABS = Object.freeze([['party', t('social.party')], ['invites', t('social.invites')], ['find', 'Find a party']]);"],
  ['the leader\'s Start walks a seat under the floor in with no word (UI-TRUTH)', 'src/shell/windows/hunts.js', 'if (ask && !askStands(sc, ask.key)) {', 'if (ask && !ask.tell && !askStands(sc, ask.key)) {'],
  ['a seat that sits down after the warning is never told (UI-TRUTH)', 'src/shell/go-ask.js', "const warnKey = (hunt, seats, risk) => hunt + ':' + seats.map((s) => s.seat).join() + ':' + (risk || 'none');", "const warnKey = (hunt, seats, risk) => hunt + ':' + (risk || 'none');"],
  ['a warning that did not land arms Enter Anyway (UI-TRUTH)', 'src/shell/armed-ask.js', 'if (r && r.ok) armAsk(sc, ask.key, sc.msg);', 'armAsk(sc, ask.key, sc.msg);'],
  ['a Risk changed after the warning is never told (UI-TRUTH, 12-targets 12)', 'src/shell/go-ask.js', "s.seat).join() + ':' + (risk || 'none');", 's.seat).join();'],
  ['the warning is said and the seat is never told (UI-TRUTH)', 'src/shell/windows/hunts.js', '() => warnPartyGround(ctx.account, cs, hunt)', '() => Promise.resolve({ ok: true })'],
  ['the button never says Enter Anyway (UI-TRUTH)', 'src/shell/windows/hunts.js', 'armed ? askedPressWords(ask) : ', ''],
  /* QA pass 15 B: a seat away is asked about first, Go without her / Wait, and the answer says who stayed */
  ['a seat that is away is never asked about: Start Hunt goes unasked (UI-AWAY)', 'src/shell/go-ask.js', '  if (!away.length) return ask;\n', '  return ask;\n'],
  ['the button reads Enter Anyway over a seat it leaves in town (UI-AWAY)', 'src/shell/go-ask.js', 'ask && Array.isArray(ask.without) && ask.without.length ?', 'false ?'],
  ['Wait is never offered (UI-AWAY)', 'src/shell/windows/hunts.js', "prop(det.querySelector('[data-hs-act=\"ask-wait\"]'), 'hidden', !(armed && ask.without));", "prop(det.querySelector('[data-hs-act=\"ask-wait\"]'), 'hidden', true);"],
  ['Wait leaves the ask standing, one press from going (UI-AWAY)', 'src/shell/windows/hunts.js', "if (action === 'ask-wait') { dropAsk(sc); repaint(); return true; }", "if (action === 'ask-wait') { repaint(); return true; }"],
  ['the answer never says who stayed in town (UI-AWAY)', 'src/shell/go-ask.js', "left.length ? [t('hunts.party_left'", "false ? [t('hunts.party_left'"],
  ['the second press still sends one hero alone (UI-BRING)', 'src/shell/windows/hunts.js', 'if (ask && ask.bring && !alone) {', 'if (false) {'],
  ['Enter alone is never offered (UI-BRING)', 'src/shell/windows/hunts.js', "'hidden', !(armed && ask.bring));", "'hidden', true);"],
  ['a press brings the heroes and never starts (UI-BRING)', 'src/shell/windows/hunts.js', "go && !go.disabled && go.getAttribute('data-hunt') === hunt) renderHunts.act(ctx, body, 'enter', ev, go, repaint);", 'false) return;'],
  ['the Start\'s answer drops who the server left in town (UI-AWAY)', 'src/session/party-intents.js', '    return left.length ? Object.assign(out, { left }) : out;', '    return out;'],
  ['a confirm whose words left the screen still counts as given (UI-ASK)', 'src/shell/armed-ask.js', 'a.key === key && !!a.words && sc.msg === a.words && ', 'a.key === key && '],
  ['the button of a leader alone under the floor never reads Enter Anyway (UI-ASK)', 'src/shell/windows/hunts.js', 'const armed = !!ask && askStands(sc, ask.key);', 'const armed = !!ask && ask.tell && askStands(sc, ask.key);'],
  ['Enter with party stays on while in flight', 'src/shell/windows/hunts.js', "'disabled', (((sc.pending && b.getAttribute('data-hs-act') !== 'limit-fold') || (b === enter && sc.saving && sc.saving.enter)) && !(b === enter && sc.saving && !sc.saving.enter)) || (!!now && ", "'disabled', (!!now && "],
  ['a member may press Start', 'src/shell/windows/hunts.js', '  if (only || trains || job) prop(enter, \'disabled\', true); replayEnter', '  replayEnter'],
  ['the strip tab is no menu target', 'src/app/character-strip.js', '  markPlayer(b, uid ? { id: uid, name: x.name, slot: x.slot } : null);', '  markPlayer(b, null);'],
  ['the invite toast cannot answer', 'src/shell/widgets/alerts.js', "  if (a.action === 'join') { if (a.invite) await settle(ctx, el, a, (cs) => (action === 'alert-do' ? homeThenJoin(ctx.account, cs, a.invite) : cs.answerInvite(a.invite, false))); return; }", "  if (a.action === 'join') return;"],
  ['the rare line hides its Share', 'src/shell/widgets/alerts.js', "prop(share, 'hidden', !a.item || !a.share);", "prop(share, 'hidden', true);"],
  ['Share makes no card', 'src/shell/widgets/alerts.js', "    const r = await lateImport(SHARE_CARD).then((m) => m.shareCard(ctx.doc, m.cardFacts(a))).catch(() => ({ ok: false, error: 'card_failed' }));", "    const r = { ok: false, error: 'card_failed' };"],
  ['the toast stays on while in flight', 'src/shell/widgets/alerts.js', "  ctx.alerts.mark(a.key, true, '');\n  renderAlerts.patch(el, ctx);\n", "  ctx.alerts.mark(a.key, true, '');\n"],
  ['the Party window opens on no tab with an invite waiting', 'src/shell/windows/party.js', "  const tab = picked || (mine ? 'party' : 'invites');", "  const tab = picked || (mine ? 'party' : 'none');"],
  /* UI-9 (Tyler live v0.2.53): a party formed in town has a screen */
  ['the Party window in a party opens on Invites', 'src/shell/windows/party.js', "  const tab = picked || (mine ? 'party' : 'invites');", "  const tab = picked || 'invites';"],
  ['Your party lists no seats', 'src/shell/windows/party-roster.js', "  rows(root.querySelector('.hw-seats'), r.members, {", "  rows(root.querySelector('.hw-seats'), [], {"],
  ['Leave party stays on while in flight', 'src/shell/widgets/party-panel.js', "prop(b, 'disabled', pending || !!why);", "prop(b, 'disabled', !!why);"],
  ["a member is offered the leader's hunt pick", 'src/styles/windows.css', '.hw-party-acts [hidden] { display: none; }', ''],
  ['Your party has no Leave', 'src/shell/windows/party-roster.js', "  return leaveOrDisband(ctx, ctx.character, sc, repaint, action);", "  return false;"],
  ['a tab press re-reads the character', 'src/app/boot.js', "    else if (what === 'show') goTo(slot, null);", "    else if (what === 'show') { goTo(slot, null); account.character(slot).load(); }"],
  ['a click on a hero’s number does nothing (UI-BADGE)', 'src/app/boot.js', "    else if (what === 'alert') goToAlert(slot);\n", ""],
  ['the badge says only a count (UI-BADGE)', 'src/app/character-strip.js', "x.alerts ? badgeTitle(waiting) || t(", "x.alerts ? t("],
  ['the strip shows no badge', 'src/app/character-strip.js', "  text(badge, x.alerts ? String(x.alerts) : '');", "  text(badge, '');"],
  /* the command centre loads on its first open (lane/boot-path-diet-2): UI-4 reads it once its door's line is gone */
  ['the command centre names no hero (UI-4)', 'src/shell/windows/characters.js', "text(li.querySelector('.hw-char-name'), x.name);", "text(li.querySelector('.hw-char-name'), '');"],
];

function copySrc() {
  const tmp = mkdtempSync(join(tmpdir(), 'hr-party-'));
  cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true, filter: (p) => !/[\\/]vendor[\\/]?/.test(p.slice(ROOT.length)) });
  return tmp;
}

/* GENERATIONS (2026-10-24, lane b-ci-speed). A pure mutant needs a module graph nobody imported before. It
   used to get one by copying src/ afresh per mutant (5 MB, 350 files): 0.4 s to copy and ~1.5 s to import
   files the virus scanner had never read, 61 times. Now ONE copy is made; each mutant plants its line in it,
   imports the graph under its own `?gen=N` (this resolve hook carries N down every import inside the copy, so
   every module is a new instance that reads the planted text), runs, and puts the line back. A later
   generation imports in ~0.3 s. Only --mutate registers the hook; the plain run and the clean control
   import from the tree exactly as before.
   BATCHES (QA pass 14: the 141st generation ran the heap out at 4 GB, every graph held to the end): the pure mutants run PURE_BATCH to a
   child process (--pure-batch a:b), each with its own heap, and the parent adds up their counts. */
const PURE_BATCH = 40;
const GEN_HOOK = `let root;
export async function initialize(d) { root = d.root; }
export async function resolve(spec, ctx, next) {
  const r = await next(spec, ctx);
  const g = ctx.parentURL && /[?&]gen=(\\d+)/.exec(ctx.parentURL);
  if (!g || !r.url.startsWith(root) || /[?&]gen=/.test(r.url)) return r;
  return { ...r, url: r.url + (r.url.includes('?') ? '&' : '?') + 'gen=' + g[1] };
}`;

async function main() {
  const at = process.argv.indexOf('--shots');
  const shots = at > 0 ? resolve(process.argv[at + 1] || 'party-shots') : null;
  if (shots) await mkdir(shots, { recursive: true });
  const onlyPure = process.argv.includes('--pure');
  const only = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7);
  const picked = (rows) => rows.filter(([name]) => name.includes(only));
  if (!process.argv.includes('--mutate')) {
    const fails = [...await pureRules(await load(ROOT), ROOT), ...(onlyPure ? [] : await pageRules(null, shots))];
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'party-ui: ' + fails.length + ' rule(s) RED'
      : 'party-ui: alerts once per event id; party controls intent-only; roles from the weapon' + (onlyPure ? '' : '; strip, alerts, Party and command centre in the page') + (shots ? ' (shots in ' + shots + ')' : ''));
    process.exit(fails.length ? 1 : 0);
  }
  const batchAt = process.argv.indexOf('--pure-batch'), batch = batchAt > 0 ? String(process.argv[batchAt + 1] || '').split(':').map(Number) : null;
  const counts = { caught: 0, harness: 0, escaped: 0 };
  if (batch) { await pureBatch(picked(PURE_MUTANTS).slice(batch[0], batch[1]), counts); console.log('PURE-BATCH ' + JSON.stringify(counts)); process.exit(0); }
  const clean = await cleanControl(async () => [...await pureRules(await load(ROOT), ROOT), ...(onlyPure ? [] : await pageRules(null, null))]);
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  for (let a = 0; a < picked(PURE_MUTANTS).length; a += PURE_BATCH) {
    const r = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), '--mutate', '--pure-batch', a + ':' + (a + PURE_BATCH), ...(only ? ['--only=' + only] : [])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 << 20 });
    const out = String(r.stdout || ''), sum = /^PURE-BATCH (.*)$/m.exec(out);
    process.stdout.write(out.replace(/^PURE-BATCH .*\n?/m, ''));
    if (!sum) { console.log('  ✗ pure mutants ' + a + ' to ' + (a + PURE_BATCH) + ' — HARNESS: the batch ended ' + (r.status === null ? 'by ' + r.signal : 'with ' + r.status) + ' and no count'); counts.harness++; continue; }
    for (const [k, v] of Object.entries(JSON.parse(sum[1]))) counts[k] += v;
  }
  for (const [name, file, from, to] of onlyPure ? [] : picked(PAGE_MUTANTS)) {
    const text = await readFile(join(ROOT, file), 'utf8');
    if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    console.log(report(name, await judge(() => pageRules({ [file]: text.replace(from, to) }, null, { stopAtFirst: true })), counts));
  }
  const n = picked(PURE_MUTANTS).length + (onlyPure ? 0 : picked(PAGE_MUTANTS).length);
  console.log(exitOf(counts) ? 'party-ui --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)' : 'party-ui --mutate: ' + n + '/' + n + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

/* One batch of pure mutants, each in a generation of its own (GENERATIONS above), into `counts`. */
async function pureBatch(rows, counts) {
  const tmp = copySrc();
  register('data:text/javascript,' + encodeURIComponent(GEN_HOOK), { data: { root: pathToFileURL(tmp).href } });
  let gen = 0;
  try {
    for (const [name, file, from, to] of rows) {
      const text = readFileSync(join(tmp, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      const g = ++gen;
      try { console.log(report(name, await judge(async () => pureRules(await load(tmp, g), tmp)), counts)); }
      finally { writeFileSync(join(tmp, file), text); }
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

main();
