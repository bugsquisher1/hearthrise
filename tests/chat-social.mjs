#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/chat-social.mjs — THE CHAT WINDOW AND THE SOCIAL SIDE, ONE TEST PER RULE.
//
//   node tests/chat-social.mjs                the rules (pure node, then a real Chromium)
//   node tests/chat-social.mjs --pure         the pure rules only (no browser)
//   node tests/chat-social.mjs --mutate       every planted defect must turn a NAMED rule RED; a throw, a plant that does not parse
//                                             or a line with no rule id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//   node tests/chat-social.mjs --mutate --only=FR-2   just the mutants whose name holds that text
//   ...--mutate --shard=K/N                   every Nth of those from the Kth. smoke.yml runs three: all 186 took 35 of the 40 minutes of
//                                             v0.3.39's release run (51335892552), which edited this file
//   node tests/chat-social.mjs --shots <dir>  also write the visual-gate screenshots (1440x900, 922x423)
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-45 | Chat and social (play.html)
// ci-run: node tests/chat-social.mjs
// ci-step: in-page-67 | Chat and social, mutants shard 1 of 3 (play.html)
// ci-run: node tools/mutant-gate.mjs node tests/chat-social.mjs --mutate --shard=1/3
// ci-step: in-page-68 | Chat and social, mutants shard 2 of 3 (play.html)
// ci-run: node tools/mutant-gate.mjs node tests/chat-social.mjs --mutate --shard=2/3
// ci-step: in-page-69 | Chat and social, mutants shard 3 of 3 (play.html)
// ci-run: node tools/mutant-gate.mjs node tests/chat-social.mjs --mutate --shard=3/3
//
// mutant-anchors: src/social/ src/shell/window-drag.js src/session/residue.js src/data/chat-channels.js src/data/shell-windows.js src/shell/window-sizes.js src/shell/windows/inventory/index.js src/shell/windows/chat-crier.js src/shell/windows/chat-crier-door.js src/shell/social-watch.js src/styles/hunt.css src/styles/app.css src/styles/windows.css src/shell/context-menu.js src/shell/menu-providers.js src/shell/windows/chat.js src/shell/windows/chat-combat.js src/shell/windows/friends.js src/shell/windows/block-list.js src/hunt-view/scene.js src/session/party-sections.js src/world/world-boot.js src/shell/shell.js src/shell/hud.js src/styles/shell.css src/shell/start-open.js src/shell/window-manager.js src/shell/windows/clan.js src/data/social-menu.js src/shell/windows/chat-iron.js src/styles/iron-chat.css
// mutant-writes-tree: no — pure mutants plant into a temp copy of src/, page mutants into served overrides
//
// The server half of every rule (the sender's name, level and role stamped by
// the server; the rate limit; a forged or unknown item link refused; a block
// refusing whispers, friend asks and inspect both ways; inspect answering worn
// items only; the closed-mode refusal) is EXECUTED by the §6/§7 self-checks of
// supabase/migrations/2026-10-25-chat-channels.sql and 2026-10-25-social.sql on
// every chain replay (tests/schema-drift.mjs). These are the client's rules:
//   CL-1  A LINE IS THE SERVER'S ROW: time HH:MM, name, level, and the role is
//         roleForWeapon(weapon, pick) — a pick the weapon does not allow is ignored
//   CL-2  SEND IS ONE INTENT: hr_chat_send names the slot, the channel KIND, the
//         body and one key (p_idem, a uuid: a resend stands once), nothing about the sender; the line shows only from the answer
//   CL-3  CHANNELS ARE THE SERVER'S: the client listens to exactly global, system and
//         the party and clan hr_chat_recent named; Party shows only in a party, Clan only
//         in a clan; there is no Local tab (GR-69, 1041-social-clans.sql)
//   CL-4  HISTORY IS THE SERVER'S WINDOW (2026-11-19-chat-stream-safe.sql): every
//         re-read REPLACES the server tabs with exactly the lines hr_chat_recent
//         returned (a line older than the server's floor leaves the window), and a
//         body renders as the server sent it (a masked word stays stars; the
//         client never filters, restores or re-words a line)
//   CL-5  A FAILED FIRST READ IS ASKED AGAIN: at sign-in and after a hero switch the tabs and lines come with the next read that lands (its own
//         retry, on a growing wait, or a join's catch-up), as history and not as news
//   UN-1  UNREAD: a pushed line on a tab not on screen counts; on screen it does
//         not; a window that stopped painting is not on screen
//   WH-1  A WHISPER opens its conversation with an unread count; sending is ONE
//         hr_whisper_send naming the slot, the target id, the body and one key (p_idem)
//   BL-1  A BLOCK is ONE hr_block_set, and the blocked player's lines leave the
//         chat and the whispers at once
//   LK-1  ITEM LINKS: only a catalogue id becomes a link (an unknown id is words);
//         the body carries the id marker, at most three, never a name or rarity
//   WN-1  A WORLD NOTICE (a System row, written only by the server: 2026-11-24-rare-broadcast.sql)
//         reads as one sentence, the hero's name first, its item a link and its hunt
//         marker the hunt's name; in a player's line a hunt marker stays as typed
//   WN-2  A DROPPED PIECE'S NOTICE (1207-piece-drop-notice.sql) names the piece as a link carrying it (its standing, base, Traits or
//         Signature, so its card reads as the piece), each Trait by name and rank; its markers are a notice's only
//   WN-3  A LIVE EVENT'S NOTICE, written with a day and time in UTC, says how long is left and counts down on screen; once that time has
//         come it says what happened. Never a clock time, never UTC (owner, 2026-12-22)
//   RB-1  WORLD_NOTICES.rare_drop (src/data/chat-channels.js) is the migration's seeded rule
//   MN-1  THE MENU lists the data rows its providers allow, in row order: Trade
//         never (hidden until its lane); no Message or Block on yourself; a
//         blocked player gets Unblock; a monster gets Look
//   MN-2  LOOK SAYS ONLY WHAT THE ENGINE DOES: a monster's Look names exactly the
//         weapon types its row resists (weaponResist, which src/core/combat.js reads)
//   FR-1  FRIENDS read as the server said: online, and what they are doing; a
//         person keeps the server's slot (the hero its name is), a bad slot is null
//   FR-NUDGE  A FRIEND'S ASK REACHES THIS SCREEN AT ONCE (1091-social-nudge.sql; audit 2026-11-29 P-09: it waited for the 30 s
//         poll): the inbox's `social` event, on the inbox join the whispers hold, is ONE hr_social_state now; a burst is one more
//         read at the end of CHAT_LIMITS.friendsNudgeGapMs; a (re)join reads too; a poll sent before that read and answered after
//         it never puts the ask back out; a destroyed session reads nothing and leaves the inbox
//   CN-3  THE OPEN CLAN WINDOW FOLLOWS THE CLAN (QA pass 16 A): a clan word reads the roster again at once (a removed member's window
//         leaves the clan), and an open window reads it again every CHAT_LIMITS.clanRosterMs (the leader's "Invited" goes after an
//         accept), never sooner and never two reads at once
//   FR-2  [page] A FRIEND ROW IS ONE HERO (2027-01-17-social-pass.sql): every row
//         (Friends, Asks for you, Your asks, Blocked) shows the server's CURRENT name
//         and is patched at the next read (a rename, a switch of heroes); a row's
//         menu target carries the server's slot, so Inspect from it asks for THAT
//         hero; an ask answered `friends` (a mutual ask) reads "You are friends
//         now."; a refused Unblock says why on the window's line
//   WH-2  A RENAME REACHES HELD WHISPERS: a re-read renders the sender hero's current
//         name on a line already held, and the conversation's label follows it
//   CW-10 [page] a chat line already drawn takes the server's current name at the
//         next read (hr_chat_row renders it), its menu target too
//   CW-11 [page] THE COMBAT TAB'S LINES COME FIRST: at the window's default size and on a phone the log has
//         room for 4 lines, a miss wears no cost color, its filters are folded and say what is off
//   WH-5  WHO WROTE WHILE THE PLAYER WAS AWAY FOR DAYS (1797-private-messages-kept.sql): each waiting player's tab stays with its unread mark,
//         however many; a private line of an earlier day says which; a conversation's rest comes a page at a time, never before it is opened
//   WH-6  [page] ...eight of them all inside the window; an opened one scrolled to its top takes the page before, the line read staying put
//   WH-7  [page] ...and in the new interface's Chat (?ui=iron), which opens on All: they keep their marks while All is on screen, eight tabs
//         leave the log room, and a line said now is read there
//   WH-8  A HERO THE SERVER NAMES WITH NO ID (2124): the first whisper by name is sent and shown, one more goes by the name, a name nobody has is
//         still refused; an answer, from that hero or another of theirs, goes on in the same conversation under the player's id
//   FR-NAMED ...and a request, a block and an invitation to one are listed like any other, each taken back by what the server gave
//   ON-1  PLAYERS ONLINE (tracker r16; Tyler 2026-11-18; OP-1, 12-targets 20): the players, their heroes and the seven lines by
//         activity come with hr_social_poll's answer (online_players, online, online_by), ONE request a poll naming the account's
//         open character slots, replaced together by each answer; a refused, malformed or contradictory answer (lines that are not
//         whole numbers adding up to the heroes, more players than heroes) reads "— Players Online" with no lines, never the last numbers
//   ON-2  [page] the counter reads the server's "1 Player Online" at 12 px or more, on
//         screen, overlapping no other widget; off by default on a phone
//   ON-4  [page] the server's lines ("Heroes 3", "Hunting 1", "In Town 2") show on hover and on keyboard focus, in order, a line at
//         0 left out, on top, inside the screen, the counter's box unmoved; none without; the widget itself reads
//         "6 Players Online" with its lines, then "— Players Online" and no lines when the answer fails
//   ON-5  a hero that opens is stamped open at once, one poll for all that open together (the server pushes only to a stamped hero)
//   ON-3  a page hidden past the grace keeps its account online for its friends: a slower poll, inside the server's online
//         window on any timer the browser gives it, naming no hero (a hero nobody watches is not stamped watched); shown
//         again it reads at once, naming them
//   CW-1  [page] a pushed line renders time + name [level, role glyph] + body, the
//         name coloured by role; a link shows the catalogue name in its rarity, IN the
//         sentence (the body is inline text: no other screen's rule lays it out — the
//         hero creation's .hc-body once made it an 18 px-gapped flex row, 2026-10-24)
//   CW-2  [page] an unread dot on a tab that got a line, cleared when shown
//   CW-3  [page] typing in the field never gets past it to the World's walk keys;
//         once blurred (Esc), W reaches the page again; Enter sends ONE intent
//   CW-5  [page] a right-click on the World's canvas: a party member opens the player menu
//         under that player's name (the server's party_people id: Message, Add friend,
//         Block), a monster opens Look, the ground opens nothing, the viewed hero no menu
//   RT-1  the realtime joins one client holds are capped by CHAT_LIMITS.realtimeBindingsMax (the inbox counts once)
//   RT-3  GLOBAL IN BATCHES (31-1, 1041-social-clans.sql hr_chat_global_flush): one 'lines' message hands on each of its rows in order
//   RB-2  ONE GLOBAL'S RULES (31-1): the slow mode's refusal reads the server's whole seconds, and a busy room tightens (the data's steps rise)
//   RB-3  THE LEVEL CHAT OPENS AT: a refused line carries the server's two Levels, in Global and in a whisper (3010)
//   RT-2  every chat join is a PRIVATE broadcast topic (2026-12-26-chat-broadcast.sql): chat:<channel> for a public
//         channel, the account's own chat:inbox:<uid> for its party's lines and its whispers; no postgres_changes
//   RJ-1  A TOPIC THE SERVER CLOSED IS JOINED AGAIN (2026-12-23: a paid Town Crier line never reached its own player's other screen):
//         after a wait that grows while it keeps closing, on a token that still lasts, still one join a topic, the catch-up asked; a
//         topic this client left stays left, and one that only errored is the library's to rejoin
//   RJ-2  ...on the REAL supabase-js over an in-process socket: a server's phx_close on all three topics and a dropped socket each end
//         with every topic joined once, the next line heard once, and a leave joins nothing
//   RJ-3  A HERO'S OWN TOPIC AFTER A LONG TIME OFFLINE (2026-12-23), on the same real client: one join goes out on the way back, carrying the
//         renewed token, and the hero is read once. Each try offline used to queue a leave and a join of its own with the token it had then: all
//         went out at once, all were refused, and the hero's party, gold and hunt had no live updates for up to a minute more
//   RJ-4  A TAB BACK FROM SLEEP HEARS CHAT AGAIN (Tyler, 2026-12-23: lines sent on one account never showed on a second one left in the background),
//         on the same real client as the page makes it: the socket died while the page was frozen, so the library replaced it with no close ever
//         told, took every topic for joined on the new one, and joined none. Each is joined once, chat catches up, and the next line is heard once
//   RC-1  A RECONNECT CATCHES UP: every (re)join re-reads the history once per burst and ADDS what the socket
//         missed (chat and whispers), keeping what is shown, never re-subscribing
//   BL-2  a pushed PUBLIC line from a blocked player is not shown (the server filters reads and inbox pushes)
//   WT-1  a World pick becomes a stamped player, a monster, or nothing
//   CW-6  [page] THE MENU STAYS (playtest 10-22: "right click outside of the bag is not
//         sticking"): with the Inventory open, the menu a right-click on a chat name opens
//         is still open after the bag's display ticks, until Esc
//   CW-7  [page] CHAT (Tyler 2026-10-22): on desktop it opens floating at the World's
//         bottom-left (12 px in, 44 px up, clear of Players online; 12 px above the action
//         bar where its column crosses the bar, never over it), see-through
//         (background alpha under .9) with lines at 12 px or more; its grip makes it 80 px
//         wider and 60 px taller with its bottom-left corner still, that size is ONE
//         residue put (winSize.chat) and comes back after a reload; on a phone it is the
//         right-hand sheet with no grip
//   CW-8  [page] THE CHAT NEVER COVERS A WIDGET (v0.2.32 visual gate): at 1440x900 with a party of
//         four (a 448 px panel top-left) the open chat overlaps no World widget, the panel is wholly on
//         screen, and a press on its foot line or its last seat reaches the panel (the chat shrinks below it,
//         or slides right past it when the room left is under the resize floor)
//   CW-PARTY [pure] inside a party Chat opens on Party, once a party (friends playthrough F13)
//   CW-8d [pure] [page] ONLY A CHAT THE PLAYER OPENED STANDS IN A HUNT (QA pass 10: over monsters in a solo hunt at 1440, 1280 and 1024): a screen
//         that comes up hunting has none, one open in town steps aside as a hunt starts, the pick that keeps it in town untouched; Enter opens
//         it, it stays, the second Esc closes it (Settings stays shut), and back in town it stands at its home again
//   CW-9  [page] A LOG OPENS AT ITS FOOT (2026-10-24: Chat at 1440x900 opened on its oldest lines): with more
//         lines than the chat shows, the open log is scrolled to its newest line after the dock has sized it
//   CW-12 [page] CHAT STARTS SMALL (8b.4, lane/ux-first-screen-2; Tyler 2026-10-22 opened it by default): a new account's desktop screen
//         comes up with Chat's plate of its last lines, no window; the plate's press opens it at its home with the caret (ONE pick on);
//         a reload has it open at its home and the caret in the World (B opens the bag); Esc passes it by (Settings opens, Chat stays);
//         Enter gives its field the caret, it stays open; its X is ONE residue pick (chatOpen off) a reload keeps (the plate again);
//         Enter opens it again and a reload keeps that; a phone: no sheet, no plate
//   CW-4  [page] the right-click menu on a name opens at page level with Inspect,
//         Message, Add friend, Invite to party, Block (no Trade); a press on it never reaches the World;
//         Inspect shows the worn items; zero console errors throughout
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-45, step "Chat and social (play.html)"):
//  THE CHAT WINDOW AND THE SOCIAL SIDE (2026-10-18, lane/chat): lines are
//  the server's rows (time, name, level, the weapon's role), one intent
//  per send naming no sender fact, the server's channels, unread dots,
//  whispers, blocks, item links from the catalogue, the one player menu
//  at page level, and typing that never reaches the World's walk keys.
//  The server half runs in the two 2026-10-25 migrations' self-checks.
//  A right-click on the World opens the same menu. --mutate plants 23.
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, UID, serve, SDK_STUB } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { answered } from './_press.mjs';
import { judge, judgePlanted, report, exitOf, cleanControl, stopAtFirstRed, FIRST_RED, guardLines } from './_mutant-verdict.mjs';
import { SESSION_CONFIG } from '../src/session/config.js';
import { bootAnswer } from './_boot-answer.mjs';

const FIXTURE = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
const { HUNT_INDEX } = await import(pathToFileURL(join(ROOT, 'src/data/hunts.js')).href);
const NOTICE_SQL = await readFile(join(ROOT, 'supabase/migrations/2026-11-24-rare-broadcast.sql'), 'utf8');
const clone = (o) => JSON.parse(JSON.stringify(o));
const OTHER = 'aaaaaaaa-0000-4000-8000-0000000000b1';
const PARTY = 'party:dddddddd-0000-4000-8000-0000000000c1';
const CLAN = 'clan:eeeeeeee-0000-4000-8000-0000000000e1';
let seq = 0;
const row = (o) => Object.assign({ id: '00000000-0000-4000-8000-' + String(++seq).padStart(12, '0'), channel: 'global', from_id: OTHER,
  /* from_weapon is the server's ROLE KEY (hr_hunt_weapon_of): a sword and a shield send 'shield' since 2026-10-23 */
  from_name: 'Bramble', from_slot: 0, from_level: 34, from_weapon: 'shield', from_role: null, body: 'hello', created_at: '2026-10-18T09:05:00Z' }, o);

async function load(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  const [lines, store, wh, menu, prov, friends, fwin, rt, chans, online, res, start, watch, clanWin, chatWin, bar, clanAsk, topic, hero, chatStore, net, cmd, push] = await Promise.all(['src/social/chat-lines.js', 'src/social/social-session.js',
    'src/social/whispers.js', 'src/shell/context-menu.js', 'src/shell/menu-providers.js', 'src/social/friends.js', 'src/shell/windows/friends.js',
    'src/social/realtime.js', 'src/data/chat-channels.js', 'src/social/players-online.js', 'src/session/residue.js', 'src/shell/start-open.js', 'src/shell/social-watch.js',
    'src/shell/windows/clan.js', 'src/shell/windows/chat.js', 'src/shell/launcher.js', 'src/session/clan-intents.js', 'src/app/channel-for.js', 'src/session/character-session.js', 'src/social/chat-store.js', 'src/net/supabase-bootstrap.js', 'src/social/chat-commands.js', 'src/net/push-line.js'].map((p) => import(u(p))));
  return { lines, store, wh, menu, prov, friends, fwin, rt, chans, online, res, start, watch, clanWin, chatWin, bar, clanAsk, topic, hero, chatStore, net, cmd, push };
}

/* ── PURE ── */
function fakeAccount(answers) {
  const calls = [];
  const subs = new Set();
  const rec = { hunt: null, party: null };
  const cs = { slot: 0, read: (k) => rec[k], subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); } };
  const acct = {
    userId: UID, viewed: 0, character: (s) => (s === 0 ? cs : null),
    subscribe: () => () => {},
    server: { rpc: async (name, args) => { calls.push({ name, args }); const a = answers[name]; return { ok: true, body: typeof a === 'function' ? await a(args) : a || { ok: true } }; } },
  };
  return { acct, calls, rec, cs };
}
function fakeRealtime() {
  const rt = { chats: [], live: [], chatUid: null, whisperTo: null, push: null, pushW: null, joinChat: null, joinW: null };
  /* every chat subscription asked (chats) and the ones still held (live: Global and System once, the inbox's lines while a party or a clan) */
  rt.chat = (uid, channels, onRow, onJoin) => { const sub = channels.slice(); rt.chatUid = uid; rt.chats.push(sub); rt.live.push(sub); rt.push = onRow; rt.joinChat = onJoin; return () => { rt.live = rt.live.filter((x) => x !== sub); }; };
  rt.listening = () => rt.live.flat().join(',');
  rt.whispers = (uid, onRow, onJoin) => { rt.whisperTo = uid; rt.pushW = onRow; rt.joinW = onJoin; return () => {}; };
  rt.watch = (fn) => { rt.line = fn; return () => { rt.line = null; }; };
  rt.social = (uid, onNudge, onJoin) => { rt.socialUid = uid; rt.nudge = onNudge; rt.joinS = onJoin; return () => { rt.socialLeft = true; }; };
  rt.clan = (uid, onWord) => { rt.clanUid = uid; rt.clanWord = onWord; return () => { rt.clanLeft = true; }; };
  return rt;
}
const tick = () => new Promise((ok) => setTimeout(ok, 0));

/* supabase-js as the page loads it, over a socket in this process: the server half of a Phoenix channel, no port and no network. */
async function realClient(M, page) {   // page: { window, document }, the client as the game makes it (createSupabaseClient) on a page that can hide
  const box = { exports: {} };
  new Function('module', 'exports', 'window', 'document', (await readFile(join(ROOT, 'src/vendor/supabase-js-2.103.0.umd.js'), 'utf8')) + '\nif (!module.exports.createClient) module.exports = supabase;')(box, box.exports, page && page.window, page && page.document);
  const net = { joins: [], sent: [], tokens: [], topics: new Map(), sock: null, down: false, dead: null };   // down: nothing answers; dead: a token the server refuses
  class Sock {
    constructor() { this.readyState = 0; net.sock = this; net.topics.clear(); setTimeout(() => { if (net.down) this.close(1006); else if (this.readyState === 0) { this.readyState = 1; this.onopen({}); } }, 0); }
    say(ref, answers, topic, event, payload) { setTimeout(() => { if (this.readyState === 1) this.onmessage({ data: JSON.stringify([ref, answers, topic, event, payload]) }); }, 0); }
    send(text) {
      const [ref, id, topic, event, payload] = JSON.parse(text);
      const old = net.topics.get(topic);
      net.sent.push(event + ' ' + topic);
      if (event === 'phx_join' || event === 'access_token') net.tokens.push(payload.access_token);
      if (event === 'phx_join' && net.dead && payload.access_token === net.dead) { this.say(ref, id, topic, 'phx_reply', { status: 'error', response: { reason: net.refusal || 'expired' } }); return; }
      if (event === 'phx_join') {
        if (old) this.say(old, null, topic, 'phx_close', {});   // Phoenix closes the older of two joins on one socket
        net.joins.push(topic); net.topics.set(topic, ref);
      }
      this.say(ref, id, topic, 'phx_reply', { status: 'ok', response: {} });
      if (event === 'phx_leave') { net.topics.delete(topic); this.say(ref, id, topic, 'phx_close', {}); }
    }
    close(code) { if (this.readyState === 3) return; this.readyState = 3; if (this.onclose) this.onclose({ code: code || 1000 }); }
  }
  net.shut = (topic) => { const ref = net.topics.get(topic); net.topics.delete(topic); net.sock.say(ref, null, topic, 'phx_close', {}); };
  net.push = (topic, event, payload) => { if (net.topics.has(topic)) net.sock.say(net.topics.get(topic), null, topic, 'broadcast', { type: 'broadcast', event, payload }); };
  /* the server gave the socket up while the page was frozen: closed, and the page is told nothing */
  net.lost = () => { net.sock.readyState = 3; net.topics.clear(); };
  const realtime = { transport: Sock, reconnectAfterMs: () => 5 };
  const client = page
    ? M.net.createSupabaseClient({ createClient: (url, key, o) => box.exports.createClient('http://127.0.0.1:9', key, { ...o, auth: { ...o.auth, autoRefreshToken: false, detectSessionInUrl: false }, realtime }) },
      { get: () => null, set() {}, remove() {} }, 'k', (name, ms, fn) => fn())
    : box.exports.createClient('http://127.0.0.1:9', 'k', { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, realtime });
  M.push.keepLine(client);
  const s = client.realtime.socketAdapter.socket;
  net.waits = [['a refused topic', s.rejoinAfterMs], ['a lost line', s.reconnectTimer.timerCalc]];   // the game's own waits; the tests' own are short
  s.reconnectTimer.timerCalc = () => 5; s.rejoinAfterMs = () => 20;
  return { client, net };
}

async function rejoins(M, fail) {
  // RJ-1
  {
    const chans = [], timers = [], auths = [], waits = [];
    let t = 0, token = 'new', joins = 0;
    const client = { realtime: { setAuth: (x) => auths.push(x), isConnected: () => false }, removeChannel: (ch) => { ch.gone = true; ch.status('CLOSED'); },
      channel: (topic) => { const ch = { topic, events: {}, on: (k, f, cb) => { ch.events[f.event] = cb; return ch; }, subscribe: (cb) => { ch.status = cb; return ch; } }; chans.push(ch); return ch; } };
    const r = M.rt.createSocialRealtime(client, () => token, { fresh: async () => token, delay: (n) => { waits.push(n); return n; }, now: () => t,
      setTimer: (fn) => { timers.push(fn); return fn; }, clearTimer: (fn) => { if (timers.includes(fn)) timers.splice(timers.indexOf(fn), 1); } });
    const line = [];
    r.watch((off) => line.push(off));
    const due = async () => { for (const fn of timers.splice(0)) await fn(); };
    const got = [];
    const leave = r.chat(UID, ['global', 'system'], (x) => got.push(x && x.id), () => joins++);
    const last = () => chans.filter((c) => c.topic === 'chat:global').at(-1);
    const first = last();
    first.status('SUBSCRIBED');
    first.status('CHANNEL_ERROR'); first.status('TIMED_OUT');
    if (line.join() !== 'true') fail('RJ-1 a topic that dropped told its watcher ' + JSON.stringify(line) + ' (want one true: the Chat stood silent with no word of it, 2026-12-25)');
    first.status('SUBSCRIBED');
    if (line.join() !== 'true,false') fail('RJ-1 a topic back again told its watcher ' + JSON.stringify(line));
    if (timers.length) fail('RJ-1 a topic that only errored is joined a second time, over the library\'s own rejoin');
    t = 1000; auths.length = 0; first.status('CLOSED');
    if (chans.length !== 2 || timers.length !== 1) fail('RJ-1 a topic the server closed waits on ' + timers.length + ' timers (want 1) after ' + chans.length + ' joins (want 2)');
    await due();
    if (last() === first || auths.at(-1) !== 'new') fail('RJ-1 a topic the server closed is never joined again on the token held now: chat is silent until a reload');
    if (r.bindings() !== 2) fail('RJ-1 the rejoined topic is counted twice: ' + r.bindings());
    last().status('SUBSCRIBED');
    if (joins !== 3) fail('RJ-1 the rejoin asked ' + (joins - 2) + ' catch-ups (want 1): the lines sent meanwhile never show');
    if (last().events.lines) last().events.lines({ payload: { lines: [{ id: 'crier' }] } });
    if (got.join() !== 'crier') fail('RJ-1 a line on the rejoined topic reached ' + JSON.stringify(got));
    /* closed again at once, then no token for a while: the wait grows, nothing joins without one; a join that stood a minute starts over */
    last().status('CLOSED'); token = null; const n = chans.length;
    await due();
    if (chans.length !== n) fail('RJ-1 a topic is joined with no token that lasts');
    token = 'newer'; await due(); last().status('SUBSCRIBED');
    t += 60000; last().status('CLOSED');
    if (waits.join() !== '1,2,3,1') fail('RJ-1 the tries waited as numbers ' + waits.join() + ' (want 1,2,3,1)');
    /* the leave comes while Global's token is out and System waits for its turn */
    const asking = timers.splice(0).map((fn) => fn());
    const left = chans.length;
    chans[1].status('CLOSED'); leave();
    await Promise.all(asking);
    if (chans.length !== left || timers.length || r.bindings() !== 0) fail('RJ-1 a topic this client left is joined again: ' + (chans.length - left) + ' joins, ' + timers.length + ' waiting, ' + r.bindings() + ' held');
    const once = r.chat(UID, ['global'], () => {}); last().status('SUBSCRIBED'); once();
    if (timers.length) fail('RJ-1 a leave\'s own CLOSED sets a rejoin going');
  }
  // RJ-2
  {
    const { client, net } = await realClient(M);
    const r = M.rt.createSocialRealtime(client, () => 'jwt', { fresh: async () => 'jwt', delay: () => 5 });
    const until = async (ok) => { for (let i = 0; i < 400 && !ok(); i++) await new Promise((go) => setTimeout(go, 5)); return ok(); };
    const settle = () => new Promise((go) => setTimeout(go, 60));
    const all = ['realtime:chat:global', 'realtime:chat:system', 'realtime:chat:inbox:' + UID];
    const got = [];
    let joins = 0;
    const offs = [r.chat(UID, ['global', 'system'], (x) => got.push(x && x.id), () => joins++), r.whispers(UID, () => {}, () => joins++)];
    const every = () => all.every((x) => net.topics.has(x));
    const hears = async (id) => { net.push(all[0], 'lines', { lines: [{ id }] }); await until(() => got.includes(id)); await settle(); return got.filter((x) => x === id).length; };
    if (!(await until(() => every() && joins === 3)) || (await hears('a')) !== 1) fail('RJ-2 HARNESS the client never joined its three topics: ' + net.joins.join());
    net.joins.length = 0; for (const x of all) net.shut(x);
    if (!(await until(() => every() && joins === 6))) fail('RJ-2 after the server closed them, the topics joined are ' + (Array.from(net.topics.keys()).join() || 'none'));
    if ((await hears('b')) !== 1 || net.joins.length !== 3) fail('RJ-2 after the server\'s close a line is heard ' + got.filter((x) => x === 'b').length + ' times over ' + net.joins.length + ' joins (want 1 over 3)');
    net.joins.length = 0; net.sock.close(1006);
    if (!(await until(() => every() && joins === 9)) || (await hears('c')) !== 1 || net.joins.length !== 3) fail('RJ-2 after a dropped socket a line is heard ' + got.filter((x) => x === 'c').length + ' times over ' + net.joins.length + ' joins (want 1 over 3)');
    net.joins.length = 0; for (const off of offs) off();
    await settle();
    if (net.joins.length || net.topics.size) fail('RJ-2 a client that left its topics joined ' + net.joins.join() + ' and holds ' + net.topics.size);
    client.realtime.disconnect();
  }
  // RJ-3
  {
    const { client, net } = await realClient(M);
    let token = 'first', reads = 0;
    const wait = (ms) => new Promise((go) => setTimeout(go, ms));
    const cs = new M.hero.CharacterSession({ slot: 0, uid: UID, channel: M.topic.channelFor(client, { token: () => token }), setTimer: (fn, ms) => setTimeout(fn, Math.min(ms, 10)),
      server: { rpc: async (name) => { if (name === 'hr_load') reads++; return { ok: false }; }, accrue: async () => { reads++; return { ok: false }; } } });
    const mine = 'realtime:hr:' + UID + ':0';
    const until = async (ok) => { for (let i = 0; i < 400 && !ok(); i++) await wait(5); return ok(); };
    cs.connect();
    if (!(await until(() => net.topics.has(mine) && reads))) fail('RJ-3 HARNESS the hero never joined its topic: ' + net.sent.join());
    /* offline past the token's life, as the page renews it on its way back (supabase-js hands every topic the new one: setAuth) */
    net.sent.length = 0; net.down = true; net.sock.close(1006);
    await wait(250);
    net.dead = token; token = 'second'; client.realtime.setAuth(token);
    const was = reads; net.down = false;
    if (!(await until(() => net.topics.has(mine) && reads > was))) fail('RJ-3 back online with a new token the hero\'s topic is not joined: ' + (net.sent.join() || 'nothing sent'));
    await wait(60);
    if (net.sent.join() !== 'phx_join ' + mine) fail('RJ-3 back online the page sent ' + net.sent.length + ' joins and leaves of one hero\'s topic (want 1)');
    if (reads !== was + 1) fail('RJ-3 back online the hero was read ' + (reads - was) + ' times (want 1)');
    /* a topic the server itself refuses or closes is left and joined anew, as ever */
    net.sent.length = 0; net.shut(mine);
    if (!(await until(() => net.topics.has(mine)))) fail('RJ-3 a hero\'s topic the server closed is never joined again');
    cs.close(); await wait(20);
    if (net.topics.size) fail('RJ-3 a closed hero still holds ' + Array.from(net.topics.keys()).join());
    client.realtime.disconnect();
  }
  // RJ-4
  {
    const window = new EventTarget(), document = { visibilityState: 'visible' };
    const { client, net } = await realClient(M, { window, document });
    const show = (v) => { document.visibilityState = v; window.dispatchEvent(new Event('visibilitychange')); };
    const until = async (ok) => { for (let i = 0; i < 400 && !ok(); i++) await new Promise((go) => setTimeout(go, 5)); return ok(); };
    const settle = () => new Promise((go) => setTimeout(go, 60));
    const r = M.rt.createSocialRealtime(client, () => 'jwt', { fresh: async () => 'jwt', delay: () => 5 });
    const mine = 'hr:' + UID + ':0', all = ['chat:global', 'chat:system', 'chat:inbox:' + UID, mine].map((x) => 'realtime:' + x);
    const got = [], said = [];
    let joins = 0;
    const offs = [r.chat(UID, ['global', 'system'], (x) => got.push(x && x.id), () => joins++), r.whispers(UID, () => {}, () => joins++),
      M.topic.channelFor(client, { token: () => 'jwt' })(mine, () => {}, (st) => said.push(st))];
    const every = () => all.every((x) => net.topics.has(x));
    if (!(await until(() => every() && joins === 3 && said.length))) fail('RJ-4 HARNESS the page never joined its topics: ' + net.joins.join());
    if (net.joins.length !== 4) fail('RJ-4 a page\'s first joins went out ' + net.joins.length + ' times (want 4)');
    show('hidden'); net.lost(); net.joins.length = 0; said.length = 0;
    show('visible');
    if (!(await until(() => every() && joins === 6))) fail('RJ-4 back from sleep on a new socket, the topics joined are ' + (Array.from(net.topics.keys()).join() || 'none') + ', ' + (joins - 3) + ' catch-ups (want 4 topics, 3): chat is silent until a reload');
    net.push(all[0], 'lines', { lines: [{ id: 'd' }] }); await until(() => got.length); await settle();
    if (got.join() !== 'd' || net.joins.length !== 4) fail('RJ-4 back from sleep a line is heard ' + got.length + ' times over ' + net.joins.length + ' joins (want 1 over 4)');
    if (said.join() !== 'OFFLINE,SUBSCRIBED') fail('RJ-4 back from sleep the hero\'s topic said ' + (said.join() || 'nothing') + ' (want OFFLINE,SUBSCRIBED)');
    for (const off of offs) off();
    await settle();
    client.realtime.disconnect();
  }
  // RJ-5: a sign-in that ran out, one not here yet, and one gone (live 2026-12-30: "The token provided is not a valid JWT")
  {
    const online = [], had = globalThis.addEventListener;
    globalThis.addEventListener = (name, fn) => { if (name === 'online') online.push(fn); };
    const { client, net } = await realClient(M, { window: new EventTarget(), document: { visibilityState: 'visible' } });
    globalThis.addEventListener = had;
    const until = async (ok) => { for (let i = 0; i < 400 && !ok(); i++) await new Promise((go) => setTimeout(go, 5)); return ok(); };
    const settle = () => new Promise((go) => setTimeout(go, 60));
    const said = [], line = [], waits = [], was = console.error, refusals = () => said.filter((m) => m.startsWith('[push] '));
    console.error = (m) => said.push(String(m));
    try {
      let held = null, renewed = null;
      const tokens = { token: () => held, fresh: async () => (held = held || renewed) };
      const r = M.rt.createSocialRealtime(client, tokens.token, { fresh: tokens.fresh, delay: (n) => { waits.push(n); return 5; } });
      r.watch((off) => line.push(off));
      const cs = new M.hero.CharacterSession({ slot: 0, uid: UID, channel: M.topic.channelFor(client, tokens), setTimer: (fn, ms) => setTimeout(fn, Math.min(ms, 10)), server: { rpc: async () => ({ ok: false }), accrue: async () => ({ ok: false }) } });
      const all = ['chat:global', 'chat:inbox:' + UID, 'hr:' + UID + ':0'].map((x) => 'realtime:' + x), every = () => all.every((x) => net.topics.has(x));
      /* no sign-in in hand yet */
      const offs = [r.chat(UID, ['global'], () => {}), r.whispers(UID, () => {})];
      cs.connect();
      await settle();
      if (net.sent.length) fail('RJ-5 with no sign-in the page asked the push server ' + net.sent.length + ' times: ' + net.sent.slice(0, 3).join());
      if (line.join() !== 'true') fail('RJ-5 with no sign-in Chat is not told its line is down: ' + JSON.stringify(line));
      if (Math.max(0, ...waits) < 3) fail('RJ-5 with no sign-in the tries do not wait longer each time: ' + waits.join());
      renewed = 'first';
      if (!(await until(() => every() && line.length > 1))) fail('RJ-5 the sign-in came and the topics joined are ' + (Array.from(net.topics.keys()).join() || 'none'));
      if (line.join() !== 'true,false') fail('RJ-5 the sign-in came and Chat was told ' + JSON.stringify(line));
      /* a line that only dropped is not a refusal, and joins again by itself */
      const s = client.realtime.socketAdapter.socket;
      net.topics.clear(); s.pendingHeartbeatRef = '1'; s.heartbeatTimeout();
      if (!(await until(every))) fail('RJ-5 after a missed heartbeat the topics joined are ' + (Array.from(net.topics.keys()).join() || 'none'));
      if (refusals().length) fail('RJ-5 a line that only dropped is told as refused: ' + refusals()[0]);
      /* a hero closed while its sign-in is renewed joins nothing: nobody would leave that topic */
      let renew = null; net.sent.length = 0;
      M.topic.channelFor(client, { token: () => null, fresh: () => new Promise((go) => { renew = go; }) })('hr:late', () => {}, () => {})();
      renew?.('first'); await settle();
      if (net.sent.some((m) => m.endsWith(':hr:late'))) fail('RJ-5 a hero closed while its sign-in was renewed joined its topic after');
      /* back online: asked at once, not at the end of a long wait */
      const calc = s.reconnectTimer.timerCalc;
      s.reconnectTimer.timerCalc = (n) => (n === 1 ? 5 : 60000);
      net.down = true; net.sock.close(1006); await settle();
      net.down = false; online.forEach((fn) => fn());
      if (!(await until(every))) fail('RJ-5 back online the page waits out its long wait before it joins again');
      s.reconnectTimer.timerCalc = calc;
      /* it ran out with the page open: the server closes every topic, and refuses the old one from here on */
      held = null; renewed = null; net.dead = 'first'; net.tokens.length = 0;
      for (const x of all) net.shut(x);
      await settle();
      if (net.tokens.length) fail('RJ-5 a sign-in that ran out was sent again: ' + net.tokens.join());
      renewed = 'second';
      if (!(await until(every))) fail('RJ-5 the renewed sign-in joined ' + (Array.from(net.topics.keys()).join() || 'nothing') + ': live updates stay lost until a reload');
      /* a topic refused on a live line: told once, and the library's own next try carries the renewed one */
      cs.close(); all.pop(); await settle();   // the hero's own join hands every topic its token
      const word = 'jwt expired: chat:inbox:' + UID;
      net.dead = 'second'; net.refusal = word; net.tokens.length = 0;
      if (!net.topics.has(all[0])) { client.realtime.disconnect(); return; }   // said above
      held = null; renewed = null;   // no renewal yet: the library's own try carries the old one, and is refused
      net.topics.delete(all[0]); net.sock.say(null, null, all[0], 'phx_error', {});
      for (const x of all) if (x !== all[0]) { net.topics.delete(x); net.sock.say(null, null, x, 'phx_error', {}); }
      await until(() => refusals().length); renewed = 'third';
      if (!(await until(() => net.topics.has(all[0])))) fail('RJ-5 a refused topic never joins again with the renewed sign-in, tried with ' + net.tokens.join());
      const mine = refusals();
      if (!mine.length) fail('RJ-5 a topic the server refused is said nowhere');
      if (mine.some((m) => /[0-9a-f#]-[0-9a-f#]/i.test(m))) fail('RJ-5 a refusal is reported with the account\'s id in it');
      if (new Set(mine).size !== mine.length) fail('RJ-5 one refusal is told ' + mine.length + ' times');
      await until(every);   // the inbox back too, on its own wait
      await settle();
      /* signed out in another tab: the library drops the sign-in, and must not send the game's public key in its place */
      net.tokens.length = 0;
      client._handleTokenChanged('SIGNED_OUT', 'CLIENT');
      await settle();
      if (net.tokens.length) fail('RJ-5 signed out, the page sent ' + net.tokens.join() + ' as its sign-in to ' + net.tokens.length + ' topics');
      for (const off of offs) off();
      await settle();
      // the page was shown long ago, so a lost line spreads its backoff (OL-6: first try 0.8-5.2 s, so pages don't all come back in one instant); a refused topic always does
      const realNow = performance.now; performance.now = () => realNow.call(performance) + 11000;
      for (const [what, of] of net.waits) { const firstMax = what === 'a lost line' ? 5500 : 1500; if (!(of(1) < firstMax && of(12) > 45000)) fail('RJ-5 ' + what + ' is tried again after ' + of(1) + ' ms, and after ' + of(12) + ' ms by the twelfth time'); }
      performance.now = realNow;
      client.realtime.disconnect();
    } finally { console.error = was; }
  }
}

async function pureRules(M) {
  const fails = [];
  const fail = (m) => fails.push(m);
  const { lineOf, partsOf, bodyOf, drawnParts, findParts } = M.lines;
  // CW-PARTY (friends playthrough 2026-12-13 F13): inside a party Chat opens on Party, once a party; a tab picked after stands, and out of a party Global
  {
    const tabs = (party) => ['global', ...(party ? ['party'] : []), 'system'].map((id) => ({ id }));
    const social = { chat: { party: null }, chatTab: null };
    const walk = [];
    walk.push(M.chatWin.openTabOf(tabs(false), social, null));
    social.chat.party = 'party:aaaaaaaa-0000-4000-8000-000000000001';
    walk.push(M.chatWin.openTabOf(tabs(true), social, 'global'));
    social.chatTab = 'global';
    walk.push(M.chatWin.openTabOf(tabs(true), social, 'global'));
    social.chat.party = null;
    walk.push(M.chatWin.openTabOf(tabs(false), social, 'party'));
    if (walk.join() !== 'global,party,global,global') fail('CW-PARTY Chat opens alone, in a new party, after Global was picked, out again on ' + walk.join());
    /* a party of the account's own heroes is nobody to talk to: Global, until a friend sits in it (played on v0.3.40, 2026-12-23) */
    const own = { chat: { party: 'party:aaaaaaaa-0000-4000-8000-000000000002', alone: true }, chatTab: null }, first = M.chatWin.openTabOf(tabs(true), own, null);
    own.chatTab = first; own.chat.alone = false;
    const joined = M.chatWin.openTabOf(tabs(true), own, first);
    if (first + ',' + joined !== 'global,party') fail('CW-PARTY with the account\'s own heroes alone, then with a friend, Chat opens on ' + first + ',' + joined);
    const uid = 'aaaaaaaa-0000-4000-8000-0000000000e1', ids = (a) => ({ read: (k) => (k === 'party_people' ? a.map((user, seat) => ({ seat, user, slot: seat, name: 'N' + seat })) : undefined) });
    const alone = (a) => Object.getOwnPropertyDescriptor(M.chatStore.ChatStore.prototype, 'alone').get.call({ _account: { userId: uid }, character: () => ids(a) });
    const read = [alone([uid, uid]), alone([uid, 'aaaaaaaa-0000-4000-8000-0000000000e2']), alone([])];
    if (read.join() !== 'true,false,false') fail('CW-PARTY own heroes alone, with a friend, nobody sent: alone reads ' + read.join());
  }
  // CW-8d, the rule itself: the window manager's calls in, its closes and opens out
  {
    const row = { id: 'chat', startsOpen: 'chatOpen' }, out = [], puts = [];
    let fighting = true;
    const hero = { slot: 0, record: { residue: {} }, setResidue: (k, v) => { puts.push(k); return true; } };
    const ctx = { account: {}, character: hero, peers: () => [hero] };
    const make = () => { const a = M.start.createHomeAside(() => ({ ctx, wm: { row: () => row, close: (id) => { out.push('close ' + id); a.keep(id, false); }, openAtStart: () => out.push('open') } }), (fn) => fn(), () => fighting); return a; };
    let a = make();
    if (!a.waits(row)) fail('CW-8d a screen that comes up hunting opens Chat by itself');
    a.pass(true);
    if (!a.steps('chat', false) || out.join() !== '') fail('CW-8d a Chat that never opened is closed again: ' + out.join());
    a.pass(false);
    if (out.join() !== 'open') fail('CW-8d back in town the waiting Chat reads ' + out.join());
    out.length = 0; a = make(); a.pass(true);
    if (!a.steps('chat', false) || !a.steps('chat', false) || out.join() !== 'close chat') fail('CW-8d an open Chat stepping aside reads ' + out.join());
    a.keep('chat', true);
    if (a.steps('chat', false)) fail('CW-8d a Chat the player opened in the hunt steps aside');
    if (make().waits(row)) fail('CW-8d another hero\'s screen shuts the Chat the player opened');
    a.keep('chat', false);
    if (puts.length) fail('CW-8d a hunt\'s Chat put the town pick: ' + puts.join());
    out.length = 0; a.pass(false);
    if (out.join() !== 'open') fail('CW-8d back in town after the player shut the hunt\'s Chat reads ' + out.join());
    a.pass(true);
    if (a.steps('chat', true) || a.steps('chat', false)) fail('CW-8d the Chat being typed in steps aside');
    a.pass(false); a.keep('chat', false);
    if (puts.join() !== 'chatOpen') fail('CW-8d shutting Chat in town is not the player\'s pick: ' + puts.join());
    /* QA pass 15 (1366x768, four seats): a Chat the player opened in town stands in the next hunt only where its home has room; cramped
       (slid past the party panel, out over the fight) it steps aside for that hunt and is back in town. One opened in this hunt stays. */
    a = make(); a.keep('chat', true); out.length = 0; a.pass(true);
    if (a.steps('chat', false, false)) fail('CW-8d a Chat opened in town steps aside from a hunt with room at its home');
    if (!a.steps('chat', false, true)) fail('CW-8d a Chat opened in town stands cramped over the fight for the whole hunt');
    out.length = 0; a.pass(false);
    if (out.join() !== 'open') fail('CW-8d the Chat that stepped aside from a cramped hunt is not back in town: ' + out.join());
    a.pass(true); a.keep('chat', true);
    if (a.steps('chat', false, true)) fail('CW-8d a Chat the player opened in this hunt steps aside when cramped');
    a.pass(false); a.pass(true);
    if (!a.steps('chat', false, true)) fail('CW-8d the Chat opened in the last hunt counts as opened in this one');
    /* ?ui=iron: a reload (a new account object, the tab's store kept) finds the Chat the player opened in this hunt, cramped or not, until they shut it */
    const tab = new Map(), hunting = (id) => ({ slot: 0, record: hero.record, setResidue: hero.setResidue, read: (k) => (k === 'hunt' ? { session_id: id, hunt_id: 'millrace_sewer' } : undefined) });
    const load = (id, skin) => { ctx.account = {}; ctx.character = hunting(id); ctx.doc = { documentElement: { getAttribute: () => skin, dataset: { ui: skin } }, defaultView: { HearthriseStorage: { session: { get: (k) => tab.get(k) ?? null, set: (k, v) => tab.set(k, v), remove: (k) => tab.delete(k) } } } }; return make(); };
    a = load('s1', 'iron'); if (a.asked(row)) fail('CW-8d a Chat nobody opened counts as asked for');
    a.pass(true); a.keep('chat', true);
    a = load('s1', 'iron'); if (!a.asked(row)) fail('CW-8d a reload shuts the Chat the player opened in the hunt');
    a.pass(true); if (a.steps('chat', false, true)) fail('CW-8d after a reload the Chat opened in this hunt steps aside');
    a = load('s2', 'iron'); a.asked(row); a.pass(true); if (!a.steps('chat', false, true)) fail('CW-8d after a reload the Chat opened in the last hunt stands cramped in the next');
    if (load('s1', null).asked(row)) fail('CW-8d today\'s interface keeps the Chat over a reload');
    a = load('s1', 'iron'); a.asked(row); a.pass(true); a.keep('chat', false);
    if (load('s1', 'iron').asked(row) || tab.size) fail('CW-8d a Chat the player shut is back after a reload');
  }
  // CL-1
  const l = lineOf(row({ from_role: 'healer', created_at: '2026-10-18T09:05:00Z' }), { tz: 'utc' });
  if (!l || l.time !== '09:05' || l.name !== 'Bramble' || l.level !== 34 || l.role !== 'tank') fail('CL-1 a shield line (the tank\'s role key, Tyler 2026-10-23) with a healer pick reads ' + JSON.stringify(l && { time: l.time, level: l.level, role: l.role }));
  const s = lineOf(row({ from_weapon: 'staff', from_role: 'healer' }));
  if (!s || s.role !== 'healer') fail('CL-1 a staff with a healer pick should be a healer');
  if (lineOf(row({ channel: 'party:not-a-party' })) || lineOf(row({ id: 'x' })) || lineOf(row({ created_at: 'never' }))) fail('CL-1 a malformed row became a line');
  // LK-1
  const p = partsOf('see [[item:bronze_sword]] and [[item:no_such_zz]]');
  if (!p.some((x) => x.item === 'bronze_sword') || p.some((x) => x.item === 'no_such_zz')) fail('LK-1 parts ' + JSON.stringify(p));
  const b = bodyOf('try [Bronze Sword] now', ['bronze_sword', 'no_such_zz']);
  if (b !== 'try [[item:bronze_sword]] now') fail('LK-1 the body is "' + b + '"');
  if (bodyOf('[Bronze Sword]', ['bronze_sword']).includes('Bronze')) fail('LK-1 the body carries the item name');
  const four = bodyOf('[Bronze Sword] [Bronze Sword] [Bronze Sword] [Bronze Sword]', ['bronze_sword', 'bronze_sword', 'bronze_sword', 'bronze_sword']);
  if ((four.match(/\[\[item:/g) || []).length !== 3) fail('LK-1 four links became ' + four);
  // WN-1: a System row is the server's world notice, one sentence with the hero's name first
  {
    const n = lineOf(row({ channel: 'system', from_name: 'Mira', from_level: null, from_weapon: null, body: 'found [[item:bronze_sword]] in [[hunt:mill_cellar]].' }));
    const words = n && n.parts.map((x) => (x.item ? '<' + x.item + '>' : x.text)).join('');
    if (!n || n.system !== true || n.fromId !== OTHER || n.level !== null || n.role !== null || words !== 'Mira found <bronze_sword> in ' + HUNT_INDEX.mill_cellar.name + '.')
      fail('WN-1 a world notice reads ' + JSON.stringify(n && { system: n.system, words, level: n.level }));
    if (M.lines.tabOfChannel('system', PARTY, CLAN) !== 'system') fail('WN-1 a System row is not on the System tab');
    if (M.lines.tabOfChannel('local:town', PARTY, CLAN) !== null) fail('CL-3 a Local line still has a tab');
    /* A town notice (a powder on the Hearth) is the System tab's since there is no Local (1041-social-clans.sql hr_chat_zone_of): one sentence;
       a player's line never reads as one, because hr_chat_send always stamps a Level */
    const tn = lineOf(row({ channel: 'system', from_name: 'Mira', from_level: null, from_weapon: null, from_role: 'notice', body: 'threw Cinnabar on the Great Hearth.' }));
    if (!tn || tn.system !== true || tn.channel !== 'system' || tn.parts.map((x) => x.text).join('') !== 'Mira threw Emberdust on the Great Hearth.') fail('WN-1 a town notice reads ' + JSON.stringify(tn && { system: tn.system, channel: tn.channel, parts: tn.parts }));
    /* the server writes a powder's id with a capital; each reads by the name on its button (gold-sinks.js), and every other notice as the server wrote it */
    const { SHOW_FLAMES } = await import(new URL('../src/data/gold-sinks.js', import.meta.url).href);
    const { HERO_LINES, noticeLine } = await import(new URL('../src/data/server-words.js', import.meta.url).href);
    for (const [id, f] of Object.entries(SHOW_FLAMES)) {
      const got = noticeLine(HERO_LINES, 'threw ' + id[0].toUpperCase() + id.slice(1) + ' on the Great Hearth.');
      if (got !== 'threw ' + f.label + ' on the Great Hearth.') fail('WN-1 the powder ' + id + ' reads ' + JSON.stringify(got) + ' in chat and ' + f.label + ' on its button');
    }
    for (const b of ['found [[item:bones]] in Mill Cellar.', 'found a Very Rare: Iron Sword (Last File II).', 'called out the Rat King alone and brought him down.', 'stood a round at the Tavern.'])
      if (noticeLine(HERO_LINES, b) !== b) fail('WN-1 a notice changed in English: ' + JSON.stringify(noticeLine(HERO_LINES, b)));
    const spoof = lineOf(row({ channel: CLAN, from_level: 12, from_role: 'notice', body: 'threw Cinnabar on the Great Hearth.' }));
    if (!spoof || spoof.system) fail('WN-1 a player\'s line with the notice\'s role reads as a notice');
    const said = lineOf(row({ body: 'meet in [[hunt:mill_cellar]]' }));
    if (!said || said.system || said.parts.map((x) => x.text || '').join('') !== 'meet in [[hunt:mill_cellar]]') fail('WN-1 a player\'s hunt marker became ' + JSON.stringify(said && said.parts));
    /* WN-3: A LIVE EVENT'S NOTICE (hr_live_events_announce writes "until Monday at 22:00 UTC") says how long is left, by the server's clock at
       each draw, and once that time has come what happened: never a clock time (owner, 2026-12-22). The date form crosses the year. */
    const town = (body, created_at) => lineOf(row({ channel: 'system', from_id: null, from_name: 'Havora', from_level: null, from_weapon: null, body, created_at }));
    const at3 = (l, now) => M.lines.partsAt(l, Date.parse(now)).map((x) => x.text).join('');
    const on3 = town('Hearthrise: +25% Level XP until Monday at 22:00 UTC', '2026-12-25T22:00:20Z'), next3 = town('Hearthrise over. Next: Friday 22 January at 22:00 UTC', '2026-12-28T22:00:20Z');
    const pond = town('Mossback is at the Mill Pond until Monday at 22:00 UTC', '2026-12-25T22:00:20Z'), glade = town('Mosslight Glade Weekend: +25% Rare Drop Chance until Monday at 22:00 UTC', '2026-12-25T22:00:20Z');
    for (const [l, now, want] of [[on3, '2026-12-25T22:00:20Z', 'Hearthrise: +25% Level XP. Ends in 3d.'], [on3, '2026-12-28T18:35:00Z', 'Hearthrise: +25% Level XP. Ends in 3h 25m.'],
      [on3, '2026-12-28T22:00:00Z', 'Hearthrise started: +25% Level XP.'], [next3, '2026-12-29T22:00:00Z', 'Hearthrise ended. Starts again in 24d.'], [next3, '2027-01-23T00:00:00Z', 'Hearthrise ended.'],
      [pond, '2026-12-28T21:15:00Z', 'Mossback is at the Mill Pond. Leaves in 45m.'], [glade, '2026-12-27T22:00:00Z', 'Mosslight Glade Weekend: +25% Rare Drop Chance. Ends in 1d.']])
      if (at3(l, now) !== want) fail('WN-3 at ' + now + ' the event\'s notice reads ' + JSON.stringify(at3(l, now)) + ', want ' + JSON.stringify(want));
    if (/UTC|Havora/.test(on3.parts.map((x) => x.text).join(''))) fail('WN-3 the notice as it came reads ' + JSON.stringify(on3.parts));
    if (said.reads || n.reads || M.lines.partsAt(said, 1) !== said.parts) fail('WN-3 a line with no time to come is read again at each draw');
    /* WN-2: A DROPPED PIECE'S NOTICE (1207-piece-drop-notice.sql, the server's words from the piece's own row) reads "Mira found a Rare:
       [Mithril Sword] (File Breaker I).": the piece a link carrying itself (its standing, base and Traits, so its card is the piece's), each
       Trait its name and rank; a Signature by its own name; the markers are a notice's only (a player's line keeps them as typed) */
    const said2 = (l) => l && l.parts.map((x) => (x.piece ? '<' + x.piece.rarity + ':' + x.item + '>' : x.item ? '<' + x.item + '>' : x.text)).join('');
    const rare = lineOf(row({ channel: 'system', from_name: 'Mira', from_level: null, from_weapon: null, body: 'found a Rare: [[rare:mithril_sword]] ([[trait:file_breaker:1]]).' }));
    const rp = rare && rare.parts.find((x) => x.piece);
    if (said2(rare) !== 'Mira found a Rare: <rare:mithril_sword> (File Breaker I).' || !rp || JSON.stringify(rp.piece) !== JSON.stringify({ rarity: 'rare', base: 'mithril_sword', traits: [{ id: 'file_breaker', rank: 1 }], signature: null }))
      fail('WN-2 a dropped Rare\'s notice reads ' + JSON.stringify(rare && rare.parts));
    /* the link names the Traits, so the drawn line does not list them again (a fresh player, 2026-12-31) */
    const once = said2({ parts: drawnParts(rare.parts) }), own = said2({ parts: drawnParts(findParts('Mira', { rarity: 'rare', base: 'mithril_sword', traits: [{ id: 'file_breaker', rank: 1 }] })) });
    if (once !== 'Mira found a Rare: <rare:mithril_sword>.' || own !== once) fail('WN-2 the Trait is said twice: ' + JSON.stringify([once, own]));
    const two = lineOf(row({ channel: 'system', from_name: 'Mira', from_level: null, from_weapon: null, body: 'found a Very Rare: [[very_rare:mithril_sword]] ([[trait:file_breaker:2]] · [[trait:no_such_trait:2]]).' }));
    if (said2(two) !== 'Mira found a Very Rare: <very_rare:mithril_sword> (File Breaker II · no such trait II).' || two.parts.find((x) => x.piece).piece.traits.length !== 1)
      fail('WN-2 a Very Rare\'s notice (one Trait this build does not know) reads ' + JSON.stringify(two && two.parts));
    const sig = lineOf(row({ channel: 'system', from_name: 'Mira', from_level: null, from_weapon: null, body: 'found a Signature: [[signature:cairn_belt]].' }));
    const sp = sig && sig.parts.find((x) => x.piece);
    if (said2(sig) !== 'Mira found a Signature: <signature:mithril_belt>.' || !sp || sp.piece.signature !== 'cairn_belt')
      fail('WN-2 a dropped Signature\'s notice reads ' + JSON.stringify(sig && sig.parts));
    const typed = lineOf(row({ body: 'look [[rare:mithril_sword]] ([[trait:file_breaker:1]]) [[item:bronze_sword:2]]' }));
    if (!typed || typed.parts.some((x) => x.piece || x.item) || typed.parts.map((x) => x.text).join('') !== 'look [[rare:mithril_sword]] ([[trait:file_breaker:1]]) [[item:bronze_sword:2]]')
      fail('WN-2 a player\'s piece markers became ' + JSON.stringify(typed && typed.parts));
    /* RB-1: the data row is the migration's seeded row (src/data is the one source). */
    const rule = M.chans.WORLD_NOTICES && M.chans.WORLD_NOTICES.rare_drop;
    const seed = /insert into public\.hr_world_notice_rules \(kind, channel, per_char_day\) values \('rare_drop', '([a-z]+)', (\d+)\)/.exec(NOTICE_SQL);
    const check = /if v_cap is distinct from (\d+) then/.exec(NOTICE_SQL);
    if (!rule || !seed || !check || seed[1] !== rule.channel || Number(seed[2]) !== rule.perCharacterPerDay || Number(check[1]) !== rule.perCharacterPerDay)
      fail('RB-1 WORLD_NOTICES.rare_drop ' + JSON.stringify(rule) + ' is not 2026-11-24-rare-broadcast.sql\'s seeded row ' + JSON.stringify(seed && seed.slice(1)));
    /* RB-2: the slow mode's words read the server's seconds, and its steps tighten as the room grows (the server's copy is generated, gen-social-catalogue --check) */
    const steps = M.chans.SLOW_MODE || [];
    if (!steps.length || steps.some((x, i) => i && (x.linesPerMin <= steps[i - 1].linesPerMin || x.gapS <= steps[i - 1].gapS))) fail('RB-2 the slow mode does not tighten: ' + JSON.stringify(steps));
    if (!M.chans.SLOW_MODE_WORDS || M.chans.SLOW_MODE_WORDS.wait(7) !== 'Global is busy. You can send again in 7 seconds.' || M.chans.SLOW_MODE_WORDS.wait(1) !== 'Global is busy. You can send again in 1 second.')
      fail('RB-2 the slow mode reads ' + JSON.stringify(M.chans.SLOW_MODE_WORDS && M.chans.SLOW_MODE_WORDS.wait(7)));
  }

  // CL-2, CL-3, UN-1 over a ChatStore
  {
    let release;
    const gate = new Promise((ok) => { release = ok; });
    const answers = {
      hr_chat_recent: { ok: true, party: null, clan: null, lines: [row({ body: 'old' })] },
      hr_chat_send: (a) => gate.then(() => ({ ok: true, line: row({ from_id: UID, from_name: 'Me', body: a.p_body }) })),
    };
    const { acct, calls, rec } = fakeAccount(answers);
    const rt = fakeRealtime();
    const soc = new M.store.SocialSession({ account: acct, realtime: rt, timers: { setTimer: () => 1, clearTimer: () => {} } });
    soc.start();
    await tick(); await tick();
    const chat = soc.chat;
    if (chat.lines('global').length !== 1) fail('CL-3 the history did not land in Global');
    if (rt.listening() !== 'global,system') fail('CL-3 listening to ' + JSON.stringify(rt.live));
    /* the live lines gone: a blip is not said, a real drop is, and it goes when they are back (outside audit 2026-12-25) */
    const realLater = globalThis.setTimeout; let due = null;
    globalThis.setTimeout = /** @type {any} */ ((fn, ms) => { due = { fn, ms }; return 0; });
    try { rt.line(true); } finally { globalThis.setTimeout = realLater; }
    const early = chat.lost; if (due) due.fn();
    if (early || !due || due.ms < 2000 || !chat.lost) fail('CL-3 a dropped chat reads lost=' + early + ' at once and ' + chat.lost + ' after ' + (due && due.ms) + ' ms (want false, then true)');
    rt.line(false);
    if (chat.lost) fail('CL-3 a chat back again still says it is lost');
    if (chat.shows('party') || chat.shows('clan') || chat.shows('local')) fail('CL-3 a Party, Clan or Local tab shows out of a party and a clan');
    chat.setDraft('hi '); chat.addLink('bronze_sword'); chat.setDraft('hi [Bronze Sword]');
    const sending = chat.send('global', 'hi [Bronze Sword]', ['bronze_sword']);
    await tick();
    chat.setDraft('hi [Bronze Sword] and');
    chat.addLink('bronze_sword');
    const sent = calls.filter((c) => c.name === 'hr_chat_send');
    if (sent.length !== 1 || Object.keys(sent[0].args).sort().join(',') !== 'p_body,p_idem,p_kind,p_slot' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sent[0].args.p_idem) || sent[0].args.p_kind !== 'global'
      || sent[0].args.p_body !== 'hi [[item:bronze_sword]]') fail('CL-2 sent ' + JSON.stringify(sent.map((c) => c.args)));
    if (chat.lines('global').length !== 1) fail('CL-2 the line showed before the server answered');
    release();
    const r = await sending;
    if (!r.ok || chat.lines('global').length !== 2) fail('CL-2 the answered line did not show');
    if (chat.draft.text !== 'and [Bronze Sword] ' || chat.draft.links.join() !== 'bronze_sword') fail('CL-2 what was typed while the line was on its way reads ' + JSON.stringify(chat.draft));
    for (const [held, sent, want] of [['hello', 'hello', ''], ['hel', 'hello', ''], ['another line', 'hello', 'another line']]) {
      chat.setDraft(held); chat.spent(sent, []);
      if (chat.draft.text !== want) fail('CL-2 the field held ' + JSON.stringify(held) + ' as ' + JSON.stringify(sent) + ' went, and then ' + JSON.stringify(chat.draft.text));
    }
    chat.setDraft('');
    // party → re-read → listen
    rec.party = { id: 'dddddddd-0000-4000-8000-0000000000c1', self_seat: 0, leader_seat: 0, members: [{ seat: 0, name: 'Me', weapon: 'sword' }] };
    answers.hr_chat_recent = { ok: true, party: PARTY, clan: CLAN, lines: [row({ body: 'what the ***** happened [[item:bronze_sword]]' })] };
    await chat.refresh();
    // CL-4
    const win = chat.lines('global');
    if (win.length !== 1 || win[0].parts.map((x) => x.text || '[' + x.item + ']').join('') !== 'what the ***** happened [bronze_sword]')
      fail('CL-4 the window after a re-read is not the server lines: ' + JSON.stringify(win.map((x) => x.parts)));
    if (!chat.shows('party') || !chat.shows('clan') || rt.listening() !== 'global,system,' + PARTY + ',' + CLAN) fail('CL-3 a party and a clan did not add their channels: ' + JSON.stringify(rt.live));
    // UN-1
    chat.view('global', true);
    rt.push(row({ body: 'seen' }));
    if (chat.unread('global') !== 0) fail('UN-1 a line on the tab on screen counted unread');
    rt.push(row({ channel: CLAN, body: 'here' }));
    if (chat.unread('clan') !== 1) fail('UN-1 a line on a tab off screen did not count (' + chat.unread('clan') + ')');
    rt.push(row({ channel: 'clan:eeeeeeee-0000-4000-8000-0000000000e2', body: 'not mine' }));
    rt.push(row({ channel: 'local:town', body: 'not here' }));
    if (chat.lines('clan').some((x) => x.parts[0].text === 'not mine') || chat.lines('global').some((x) => x.parts[0].text === 'not here')) fail('CL-3 another clan\'s or a Local line landed');
    chat._screen.at -= 5000;
    rt.push(row({ body: 'after close' }));
    if (chat.unread('global') !== 1) fail('UN-1 a window that stopped painting still counted as on screen');
    // WH-1
    rt.pushW(row({ channel: undefined, to_id: UID, to_name: 'Me', body: 'psst' }));
    const conv = soc.whispers.conversations();
    if (conv.length !== 1 || conv[0].id !== OTHER || conv[0].unread !== 1) fail('WH-1 conversations ' + JSON.stringify(conv));
    acct.server.rpc = async (name, args) => { calls.push({ name, args }); return { ok: true, body: name === 'hr_whisper_send'
      ? { ok: true, line: row({ from_id: UID, to_id: OTHER, to_name: 'Bramble', body: args.p_body }) } : name === 'hr_block_set'
        ? { ok: true, person: { id: OTHER, name: 'Bramble' } } : { ok: true } } };
    await soc.whispers.send(conv[0].tab, 'back', []);
    const w = calls.filter((c) => c.name === 'hr_whisper_send');
    if (w.length !== 1 || Object.keys(w[0].args).sort().join(',') !== 'p_body,p_idem,p_slot,p_target' || w[0].args.p_target !== OTHER
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(w[0].args.p_idem)) fail('WH-1 sent ' + JSON.stringify(w.map((c) => c.args)));
    // BL-1
    await soc.blocks.set(OTHER, true);
    const bl = calls.filter((c) => c.name === 'hr_block_set');
    if (bl.length !== 1 || bl[0].args.p_target !== OTHER || bl[0].args.p_on !== true) fail('BL-1 sent ' + JSON.stringify(bl.map((c) => c.args)));
    if (chat.lines('global').some((x) => x.fromId === OTHER) || soc.whispers.conversations().length) fail('BL-1 the blocked player\'s lines stayed on screen');
    // MN-1
    soc.friends.apply({ friends: [], incoming: [], outgoing: [] });
    soc.blocks.apply([]);
    const provs = Object.assign(M.prov.menuProvidersOf({ account: { social: soc }, character: null }),
      { trade: { trade: { when: () => true, run: () => ({}) } } });   // even a provider that says yes cannot list a hidden row
    const ids = (t) => M.menu.entriesFor(t, provs).map((e) => e.id).join(',');
    const other = ids({ kind: 'player', id: OTHER, name: 'Bramble', slot: 0 });
    /* Report (1326-player-reports.sql) on another player's name, blocked or not; never on yourself */
    if (other !== 'inspect,message,friend-add,block,report') fail('MN-1 a player gets ' + other);
    const me = ids({ kind: 'player', id: UID, name: 'Me', slot: 0 });
    if (me !== 'inspect') fail('MN-1 yourself gets ' + me);
    soc.blocks.apply([{ id: OTHER, name: 'Bramble' }]);
    if (ids({ kind: 'player', id: OTHER, name: 'Bramble' }) !== 'inspect,unblock,report') fail('MN-1 a blocked player gets ' + ids({ kind: 'player', id: OTHER, name: 'Bramble' }));
    const mon = ids({ kind: 'monster', id: Object.keys((await import(pathToFileURL(join(ROOT, 'src/data/monsters.js')).href)).MONSTERS)[0] });
    if (mon !== 'look') fail('MN-1 a monster gets ' + mon);
    soc.destroy();
  }
  // MN-2: a monster's Look names the weapon types its row resists, and no others
  {
    const { MONSTERS } = await import(pathToFileURL(join(ROOT, 'src/data/monsters.js')).href);
    const { WEAPON_WORDS } = await import(pathToFileURL(join(ROOT, 'src/data/hunt-hud.js')).href);
    const look = M.prov.menuProvidersOf({ account: null, character: null }).look.look;
    const ids = Object.keys(MONSTERS);
    const said = ids.map((id) => [id, look.run({ kind: 'monster', id }).say]);
    const blank = said.filter(([, t]) => typeof t !== 'string' || !t);
    if (blank.length) fail('MN-2 Look says nothing for ' + blank.slice(0, 3).map(([id]) => id).join(', '));
    /* the longest words first, each taken out once read: "bow or crossbow" is one row's words, not three */
    const longest = Object.keys(WEAPON_WORDS).sort((a, b) => WEAPON_WORDS[b].length - WEAPON_WORDS[a].length);
    const listed = (t) => {
      const m = /\b(?:resists?|shrugs? off|immune to)\b([^.]*)/i.exec(t || '');
      let rest = m ? m[1] : '';
      return longest.filter((w) => { const cut = rest.replace(new RegExp('\\b' + WEAPON_WORDS[w] + '\\b', 'i'), ''), hit = cut !== rest; rest = cut; return hit; }).sort().join();
    };
    const rowOf = (id) => (MONSTERS[id].weaponResist || []).filter((w) => WEAPON_WORDS[w]).sort().join();
    const wrong = said.filter(([id, t]) => listed(t) !== rowOf(id));
    if (wrong.length) fail('MN-2 Look and the row disagree on ' + wrong.length + ' of ' + ids.length + ' monsters, e.g. ' + JSON.stringify(wrong[0][1]) + ', whose row resists ' + (rowOf(wrong[0][0]) || 'nothing'));
    if (!ids.some(rowOf)) fail('MN-2 no monster resists a weapon type, so this rule reads nothing');
  }
  // RT-1: the realtime joins per client stay under the data value, across chat and whispers (the inbox counts once): Global, System, the inbox
  // RT-2: every join is a PRIVATE broadcast topic the server sends on (2026-12-26-chat-broadcast.sql): chat:<channel>
  //       for a public channel, the account's own chat:inbox:<uid> for its party's and its clan's lines and its whispers; nothing
  //       is a postgres_changes subscription; a pushed message hands on its `line`, and every (re)join tells onJoin
  {
    const chans = [];
    const client = { realtime: { setAuth: () => {}, isConnected: () => false }, removeChannel: (ch) => { ch.gone = true; },
      channel: (topic, opts) => { const ch = { topic, opts, events: {}, status: null, on: (t, f, cb) => { ch.events[t + ':' + (f && f.event)] = cb; return ch; },
        subscribe: (cb) => { ch.status = cb; return ch; } }; chans.push(ch); return ch; } };
    const live = () => chans.filter((c) => !c.gone).length;
    const r = M.rt.createSocialRealtime(client, () => 'jwt', { fresh: async () => 'jwt', delay: () => 1 });
    const cap = M.chans.CHAT_LIMITS.realtimeBindingsMax;
    const got = [];
    let joins = 0;
    const leave = r.chat(UID, ['global', 'system', 'global', PARTY, CLAN, 'local:town', 'system'], (row) => got.push(row), () => joins++);
    if (live() !== 3 || r.bindings() !== 3 || cap < 3) fail('RT-1 Global and System (each named twice), a party, a clan and a Local name took ' + live() + ' joins (want 3, cap ' + cap + ')');
    const topics = chans.map((c) => c.topic).join(',');
    if (topics !== 'chat:global,chat:system,chat:inbox:' + UID) fail('RT-2 the joins are ' + topics);
    if (chans.some((c) => !c.opts || !c.opts.config || c.opts.config.private !== true)) fail('RT-2 a chat topic was joined as a PUBLIC channel');
    if (chans.some((c) => Object.keys(c.events).some((k) => !/^broadcast:(line|lines|whisper|social|clan|market)$/.test(k)))) fail('RT-2 a join listens to something other than broadcast line/lines/whisper/social/clan/market: ' + JSON.stringify(chans.map((c) => Object.keys(c.events))));
    const on = (topic, event) => { const c = chans.find((x) => x.topic === topic && !x.gone); return (c && c.events['broadcast:' + event]) || (() => {}); };
    const inboxCh = chans.find((x) => x.topic === 'chat:inbox:' + UID && !x.gone);
    on('chat:global', 'line')({ payload: { t: 'line', line: { id: 'g1' } } });
    on('chat:inbox:' + UID, 'line')({ payload: { t: 'line', line: { id: 'p1' } } });
    if (got.map((x) => x && x.id).join(',') !== 'g1,p1') fail('RT-2 the pushed lines (global, the party through the inbox) handed on ' + JSON.stringify(got));
    on('chat:global', 'lines')({ payload: { t: 'lines', lines: [{ id: 'g2' }, { id: 'g3' }] } });
    on('chat:global', 'lines')({ payload: { t: 'lines', lines: 'not a list' } });
    if (got.map((x) => x && x.id).join(',') !== 'g1,p1,g2,g3') fail('RT-3 a Global batch handed on ' + JSON.stringify(got));
    got.splice(2);
    if (inboxCh && chans[0].status) { chans[0].status('SUBSCRIBED'); inboxCh.status('SUBSCRIBED'); chans[0].status('CHANNEL_ERROR'); }
    if (joins !== 2) fail('RT-2 two (re)joins told onJoin ' + joins + ' times');
    const wgot = [];
    r.whispers(UID, (row) => wgot.push(row));
    if (live() !== 3) fail('RT-1 a whisper subscription took a second inbox join (' + live() + ')');
    on('chat:inbox:' + UID, 'whisper')({ payload: { t: 'whisper', line: { id: 'w1' } } });
    if (wgot.map((x) => x && x.id).join(',') !== 'w1' || got.length !== 2) fail('RT-2 a whisper reached ' + JSON.stringify({ wgot, got }));
    leave();
    if (live() !== 1 || r.bindings() !== 1 || chans.filter((c) => !c.gone)[0].topic !== 'chat:inbox:' + UID) fail('RT-1 after leaving the chat, the inbox did not stay alone for the whispers (' + live() + ')');
    r.whispers(UID, () => {});
    if (live() !== 1) fail('RT-1 a second whispers listener took a second join');
    /* FR-NUDGE: the friends' nudge rides the same inbox join and hands on nothing but the fact */
    const nudged = [];
    r.social(UID, (...args) => nudged.push(args));
    if (live() !== 1) fail('FR-NUDGE the social nudge took a join of its own (' + live() + ')');
    on('chat:inbox:' + UID, 'social')({ payload: { t: 'social', friends: ['forged'] } });
    if (nudged.length !== 1 || nudged[0].length !== 0) fail('FR-NUDGE the inbox\'s social event reached its listener as ' + JSON.stringify(nudged));
    if (cap < 3) fail('RT-1 the cap ' + cap + ' cannot hold global, system and the inbox');
    /* CN-1 (1127-clan-nudge.sql; QA pass 15 B): a clan's word rides the same inbox join and hands on the server's words, checked; a shape it never sent is dropped */
    const words = [];
    r.clan(UID, (w) => words.push(w));
    if (live() !== 1) fail('CN-1 the clan word took a join of its own (' + live() + ')');
    on('chat:inbox:' + UID, 'clan')({ payload: { t: 'clan', kind: 'removed', clan: 'Probe Wardens', tag: 'PWD', by: 'Kell' } });
    on('chat:inbox:' + UID, 'clan')({ payload: { t: 'clan', kind: 'promote', clan: 'Probe Wardens' } });
    on('chat:inbox:' + UID, 'clan')({ payload: { t: 'clan', kind: 'invite', clan: 'Probe Wardens', tag: 'PWD', clan_id: 'eeeeeeee-0000-4000-8000-0000000000e1', by: 'Kell' } });
    if (JSON.stringify(words) !== JSON.stringify([{ kind: 'removed', clan: 'Probe Wardens', tag: 'PWD', clanId: null, by: 'Kell' }, { kind: 'invite', clan: 'Probe Wardens', tag: 'PWD', clanId: 'eeeeeeee-0000-4000-8000-0000000000e1', by: 'Kell' }])) fail('CN-1 the inbox clan words reached their listener as ' + JSON.stringify(words));
    /* MS-1 (1803-market-sale-push.sql): a Market sale rides the same inbox join, checked, and is the last listener to hold it open */
    const sales = [], sold = (payload) => on('chat:inbox:' + UID, 'market')({ payload });
    const offSale = r.sales(UID, (x) => sales.push(x), () => {});
    if (live() !== 1) fail('MS-1 the Market sale took a join of its own (' + live() + ')');
    sold({ t: 'market', row: { what: 'sold' }, gold: 12, gold_v: 3 }); sold({ t: 'market', row: { what: 'sold' }, gold: 'all', gold_v: 3 }); sold({ t: 'market', gold: 99, gold_v: 9 }); sold({ t: 'line' });
    if (JSON.stringify(sales) !== JSON.stringify([{ row: { what: 'sold' }, purse: { gold: 12, v: 3 } }, { row: { what: 'sold' }, purse: null }])) fail('MS-1 the inbox sales reached their listener as ' + JSON.stringify(sales));
    offSale();
  }
  await rejoins(M, fail);
  // CL-5: a first read that fails (a blip at sign-in, a hero switch) once left the Party and Clan tabs missing until a reload
  {
    const due = [];
    let down = true;
    const mine = (o) => ({ ok: true, party: null, clan: null, lines: [], ...o });
    let said = mine({ party: PARTY, clan: CLAN, trade: 'trade', lines: [row({ body: 'old' }), row({ body: 'party old', channel: PARTY })] });
    const { acct, calls, cs } = fakeAccount({});
    const rpc = acct.server.rpc;
    acct.server.rpc = async (name, args) => (name !== 'hr_chat_recent' ? rpc(name, args) : (calls.push({ name, args }), down ? { ok: false, status: 0, error: 'network' } : { ok: true, body: said }));
    const watch = [];
    acct.subscribe = (fn) => { watch.push(fn); return () => {}; };
    const rt = fakeRealtime();
    const soc = new M.store.SocialSession({ account: acct, realtime: rt, timers: { setTimer: () => 1, clearTimer: () => {}, later: (fn, ms) => due.push({ fn, ms }) } });
    const chat = soc.chat, reads = () => calls.filter((c) => c.name === 'hr_chat_recent').length;
    const run = async () => { const wait = Math.max(0, ...due.map((d) => d.ms)); for (const d of due.splice(0)) d.fn(); for (let i = 0; i < 5; i++) await tick(); return wait; };
    soc.start(); for (let i = 0; i < 5; i++) await tick();
    const waits = [await run(), await run(), await run(), await run()];
    if (reads() !== 5 || !(waits[3] > 3 * waits[0])) fail('CL-5 with the server down the chat asked ' + reads() + ' times over waits of ' + waits.join() + ' ms (want one a try, each wait longer)');
    down = false;
    await run();
    if (!chat.shows('party') || !chat.shows('clan') || !chat.shows('trade') || chat.lines('global').length !== 1 || chat.lines('party').length !== 1)
      fail('CL-5 after a first read that failed the retry left the tabs party ' + chat.shows('party') + ', clan ' + chat.shows('clan') + ', trade ' + chat.shows('trade') + ', with ' + chat.lines('global').length + ' + ' + chat.lines('party').length + ' lines');
    if (rt.listening() !== ['global', 'system', PARTY, CLAN].join()) fail('CL-5 the retry left the live topics ' + rt.listening());
    if (chat.unread('global') || chat.unread('party')) fail('CL-5 the history that came late counts as news');
    const n = reads();
    if (due.length || (await run(), reads() !== n)) fail('CL-5 a read that landed is asked again');
    /* a hero switch whose read fails: the last hero's Party tab and its lines go with the read that lands */
    down = true; said = mine({ clan: CLAN });
    acct.viewed = 1; acct.character = () => ({ ...cs, slot: 1 });
    for (const fn of watch) fn('viewed');
    for (let i = 0; i < 5; i++) await tick();
    down = false;
    rt.joinChat(); await run();
    if (chat.shows('party') || chat.lines('party').length || !chat.shows('clan')) fail('CL-5 after a hero switch whose read failed the last hero\'s Party tab stayed (' + chat.lines('party').length + ' lines)');
    soc.destroy();
  }
  // RC-1: A RECONNECT CATCHES UP. Every (re)join re-reads the history once per burst and ADDS what the socket
  //       missed, keeping what is shown; a whisper inbox (re)join does the same with hr_whispers_recent
  // BL-2: a pushed PUBLIC line from a player this account blocked is not shown (the server filters reads and pushes
  //       to inboxes; a public topic reaches every socket)
  {
    const later = [];
    const answers = {
      hr_chat_recent: { ok: true, party: null, clan: null, lines: [row({ body: 'old' })] },
      hr_whispers_recent: { ok: true, lines: [] },
    };
    const { acct, calls } = fakeAccount(answers);
    const rt = fakeRealtime();
    const soc = new M.store.SocialSession({ account: acct, realtime: rt, timers: { setTimer: () => 1, clearTimer: () => {}, later: (fn) => later.push(fn) } });
    soc.start();
    await tick(); await tick();
    const chat = soc.chat;
    if (rt.chatUid !== UID) fail('RC-1 the chat subscription does not name the account (its inbox carries the party lines): ' + rt.chatUid);
    rt.push(row({ body: 'live before the drop' }));
    const missed = row({ body: 'missed while down' });
    answers.hr_chat_recent = { ok: true, party: null, clan: null, lines: [row({ body: 'old' }), missed] };
    const reads = () => calls.filter((c) => c.name === 'hr_chat_recent').length;
    const r0 = reads();
    rt.joinChat(); rt.joinChat(); rt.joinChat();
    if (later.length !== 1) fail('RC-1 a burst of three joins scheduled ' + later.length + ' catch-ups, not one');
    later.splice(0).forEach((fn) => fn());
    await tick(); await tick();
    if (reads() !== r0 + 1) fail('RC-1 a burst of joins read the history ' + (reads() - r0) + ' times, not once');
    const words = chat.lines('global').map((l) => l.parts.map((p) => p.text || '').join(''));
    if (!words.includes('missed while down')) fail('RC-1 a line missed while the socket was down did not come back: ' + JSON.stringify(words));
    if (!words.includes('live before the drop')) fail('RC-1 the catch-up took away a line already shown');
    if (calls.filter((c) => c.name === 'hr_chat_recent').length && rt.chats.length !== 1) fail('RC-1 a catch-up re-subscribed (' + rt.chats.length + ' subscriptions)');
    // whispers
    const wr0 = calls.filter((c) => c.name === 'hr_whispers_recent').length;
    answers.hr_whispers_recent = { ok: true, lines: [row({ channel: undefined, to_id: UID, to_name: 'Me', body: 'whisper missed while down' })] };
    if (typeof rt.joinW !== 'function') fail('RC-1 the whispers subscription gave no (re)join callback, so a blip loses the whispers');
    else rt.joinW();
    await tick(); await tick();
    if (calls.filter((c) => c.name === 'hr_whispers_recent').length !== wr0 + 1) fail('RC-1 an inbox (re)join did not re-read the whispers once');
    if (!soc.whispers.conversations().length) fail('RC-1 a whisper missed while the socket was down did not come back');
    // BL-2
    soc.blocks.apply([{ id: OTHER, name: 'Bramble' }]);
    const n0 = chat.lines('global').length;
    rt.push(row({ body: 'from a blocked player' }));
    if (chat.lines('global').length !== n0) fail('BL-2 a pushed public line from a blocked player was shown');
    rt.push(row({ from_id: 'aaaaaaaa-0000-4000-8000-0000000000e9', body: 'from someone else' }));
    if (chat.lines('global').length !== n0 + 1) fail('BL-2 a pushed line from a player NOT blocked was dropped');
    soc.destroy();
  }
  // QA8: a whisper written while this page was closed comes back at sign-in as an open tab with an unread mark (so the alert shows),
  //      not only once the player opens a whisper himself; an answered conversation stays put
  {
    const THIRD = 'aaaaaaaa-0000-4000-8000-0000000000e9';
    const answers = {
      hr_chat_recent: { ok: true, party: null, clan: null, lines: [] },
      hr_whispers_recent: { ok: true, lines: [
        row({ channel: undefined, to_id: UID, to_name: 'Me', body: 'you there?' }),
        row({ channel: undefined, to_id: UID, to_name: 'Me', body: 'come hunt' }),
        row({ channel: undefined, from_id: THIRD, from_name: 'Wren', to_id: UID, to_name: 'Me', body: 'hi' }),
        row({ channel: undefined, from_id: UID, from_name: 'Me', to_id: THIRD, to_name: 'Wren', body: 'hello back' }),
      ] },
    };
    const { acct } = fakeAccount(answers);
    const soc = new M.store.SocialSession({ account: acct, realtime: fakeRealtime(), timers: { setTimer: () => 1, clearTimer: () => {}, later: () => {} } });
    soc.start();
    await tick(); await tick();
    const conv = soc.whispers.conversations();
    const theirs = conv.find((c) => c.id === OTHER);
    if (!theirs || theirs.unread !== 2) fail('QA8 a whisper sent while the page was closed showed no tab or unread mark at sign-in: ' + JSON.stringify(conv));
    if (conv.some((c) => c.id === THIRD)) fail('QA8 a conversation this account already answered reopened as unread');
    soc.destroy();
  }
  // WR-1 (QA pass 10 F1): a whisper READ, or whose tab was closed, or drawn as it came, is not unread again on a reload; it was on every one until
  //       it was answered, and then on the other side. One never seen still is; a newer line is; the mark is every open hero's, and one a hero
  //       opened later holds counts too
  {
    const at = (n) => '2026-12-02T10:00:' + String(n).padStart(2, '0') + 'Z';
    const FIRST = row({ channel: undefined, to_id: UID, to_name: 'Me', body: 'you there?', created_at: at(1) });
    const MORE = row({ channel: undefined, to_id: UID, to_name: 'Me', body: 'and?', created_at: at(9) });
    const hero = (slot, saved) => ({ slot, read: () => undefined, record: { residue: saved ? { whisperRead: saved } : {} }, subscribe: () => () => {},
      setResidue(k, v) { this.record = { residue: Object.assign({}, this.record.residue, { [k]: M.res.sanitizeResidueField(k, v) }) }; return true; } });
    const sign = async (heroes, lines) => {
      const { acct } = fakeAccount({ hr_chat_recent: { ok: true, party: null, clan: null, lines: [] }, hr_whispers_recent: { ok: true, lines } });
      const rt = fakeRealtime(), opened = [];
      acct.characters = () => heroes;
      acct.subscribe = (fn) => { opened.push(fn); return () => {}; };
      const soc = new M.store.SocialSession({ account: acct, realtime: rt, timers: { setTimer: () => 1, clearTimer: () => {}, later: () => {} } });
      soc.start();
      await tick(); await tick();
      return { soc, rt, heroes, open: (h) => { heroes.push(h); for (const fn of opened) fn('opened', h.slot); }, unread: () => soc.whispers.conversations().reduce((n, c) => n + c.unread, 0), shown: () => soc.whispers.conversations().length };
    };
    const saved = (heroes) => heroes.map((h) => hero(h.slot, h.record.residue.whisperRead));
    const tab = M.wh.whisperTab(OTHER);
    const a = await sign([hero(0), hero(1)], [FIRST]);
    if (a.unread() !== 1) fail('WR-1 a whisper received while away shows ' + a.unread() + ' unread at sign-in');
    const again = await sign(saved(a.heroes), [FIRST]);
    if (again.unread() !== 1) fail('WR-1 a whisper never seen is not unread at the next sign-in');
    a.soc.whispers.view(tab, true);
    if (!a.heroes.every((h) => (h.record.residue.whisperRead || {})[OTHER] === Date.parse(at(1)))) fail('WR-1 a read whisper marks ' + JSON.stringify(a.heroes.map((h) => h.record.residue)));
    const back = await sign(saved(a.heroes), [FIRST]);
    if (back.unread() || back.shown()) fail('WR-1 a read whisper came back on a reload: ' + JSON.stringify(back.soc.whispers.conversations()));
    const one = await sign([saved(a.heroes)[1]], [FIRST]);
    if (one.unread()) fail('WR-1 the read mark is one hero\'s alone');
    const newer = await sign(saved(a.heroes), [FIRST, MORE]);
    if (newer.unread() !== 1) fail('WR-1 a newer whisper shows ' + newer.unread() + ' unread, want the one not read');
    newer.soc.whispers.close(tab);
    const shut = await sign(saved(newer.heroes), [FIRST, MORE]);
    if (shut.unread() || shut.shown()) fail('WR-1 a whisper whose tab was closed came back on a reload');
    /* drawn as it came: the conversation is on screen when the push lands */
    const live = await sign([hero(0)], []);
    live.soc.whispers.open(OTHER, 'Bramble');
    live.soc.whispers.view(tab, true);
    live.rt.pushW(MORE);
    live.soc.whispers.view(tab, true);
    const after = await sign(saved(live.heroes), [MORE]);
    if (after.unread() || after.shown()) fail('WR-1 a whisper read as it came is unread after a reload');
    /* a hero opened later brings a newer mark */
    const late = await sign([hero(0)], [FIRST]);
    late.open(hero(1, { [OTHER]: Date.parse(at(1)) }));
    if (late.unread() || late.shown()) fail('WR-1 a hero opened later with a newer mark left the whisper unread');
    const kept = M.res.sanitizeResidueField('whisperRead', Object.assign({ nope: 5, [OTHER]: 7 }, Object.fromEntries(Array.from({ length: 80 }, (_, i) => ['aaaaaaaa-0000-4000-8000-' + String(i).padStart(12, '0'), 100 + i]))));
    if (Object.keys(kept).length !== 64 || kept.nope || kept[OTHER]) fail('WR-1 the saved marks are not bounded to the newest 64 players: ' + Object.keys(kept).length);
    /* READ IN ONE TAB, READ IN THE LOGIN'S OTHERS (QA pass 11: a second tab kept its dot and its alert until it reloaded): the reading tab tells the
       bus once; the other's line goes, its saved mark is the same, a whisper the mark covers that arrives after the news opens nothing, and a forged shape does nothing */
    const told = [], t1 = await sign([hero(0)], [FIRST]), t2 = await sign([hero(0)], [FIRST]);
    t1.soc.whispers._account.tellTabs = (m) => told.push(m);
    for (const bad of [{ id: 'x', at: Date.parse(at(9)) }, { id: OTHER, at: 'soon' }, { id: OTHER }, {}]) t2.soc.whispers.heard(bad);
    if (t2.unread() !== 1) fail('WR-1 a forged read from another tab marked the whisper read');
    t1.soc.whispers.view(tab, true); t1.soc.whispers.view(tab, true);
    if (JSON.stringify(told) !== JSON.stringify([{ read: { id: OTHER, at: Date.parse(at(1)) } }])) fail('WR-1 a read told the other tabs ' + JSON.stringify(told));
    for (const m of told) t2.soc.whispers.heard(m.read);
    if (t2.unread() || t2.shown() || (t2.heroes[0].record.residue.whisperRead || {})[OTHER] !== Date.parse(at(1))) fail('WR-1 read in another tab, the whisper stays: ' + JSON.stringify([t2.soc.whispers.conversations(), t2.heroes[0].record.residue]));
    t2.soc.whispers.heard({ id: OTHER, at: 5 });
    if ((t2.heroes[0].record.residue.whisperRead || {})[OTHER] !== Date.parse(at(1))) fail('WR-1 an older read from another tab lowered the mark');
    t2.soc.whispers.heard({ id: OTHER, at: Date.parse(at(9)) });
    t2.rt.pushW(MORE);
    if (t2.unread() || t2.shown()) fail('WR-1 a whisper already read in another tab came up here');
    for (const x of [a, again, back, one, newer, shut, live, after, late, t1, t2]) x.soc.destroy();
  }
  // WT-1: what the World picked becomes a target: a stamped player, a monster, or nothing for the ground
  {
    const mon = Object.keys((await import(pathToFileURL(join(ROOT, 'src/data/monsters.js')).href)).MONSTERS)[0];
    const p = M.prov.worldTargetOf({ hits: [{ id: 'hero_look', ref: { player: { id: OTHER, name: 'Mira', slot: 0 } } }, { id: mon, ref: { monster: mon } }] });
    const m = M.prov.worldTargetOf({ hits: [{ id: 'art_x', ref: { monster: mon } }] });
    const g = M.prov.worldTargetOf({ hits: [{ id: 'grass', ref: null }] });
    if (!p || p.kind !== 'player' || p.id !== OTHER || p.name !== 'Mira') fail('WT-1 a stamped hero reads ' + JSON.stringify(p));
    if (!m || m.kind !== 'monster' || m.id !== mon) fail('WT-1 a monster reads ' + JSON.stringify(m));
    if (g !== null) fail('WT-1 the ground reads ' + JSON.stringify(g));
  }
  // FR-1
  {
    const f = new M.friends.FriendStore({ account: { server: {} }, reread: async () => {} });
    f.apply({ friends: [{ id: OTHER, name: 'Bramble', online: true, doing: { kind: 'hunting', hunt: 'mill_cellar' } }, { id: 'nope', name: 'x' },
      { id: UID, name: 'Away', online: false, doing: { kind: 'town' } }],
      incoming: [{ id: UID, name: 'Me' }], outgoing: [] });
    const list = f.friends();
    const words = list.length ? M.fwin.doingWords(list[0]) : '';
    const away = list.find((x) => x.name === 'Away');
    if (!away || M.fwin.doingWords(away) !== 'Offline, in town') fail('FR-1 an offline friend reads ' + JSON.stringify(away && M.fwin.doingWords(away)));
    if (list.length !== 2 || !/^Online, hunting in /.test(words) || f.incoming().length !== 1) fail('FR-1 friends read ' + JSON.stringify(list) + ' "' + words + '"');
    /* WORKING-HEROES (1425-working-heroes.sql): a hero on a trade job with its player away says its trade, never "Offline" */
    f.apply({ friends: [{ id: OTHER, name: 'Yeva', online: false, doing: { kind: 'working', trade: 'mining' } },
      { id: UID, name: 'Bren', online: true, doing: { kind: 'working', trade: 'mining' } }], incoming: [], outgoing: [] });
    const [yeva, bren] = ['Yeva', 'Bren'].map((n) => f.friends().find((x) => x.name === n));
    if (!yeva || M.fwin.doingWords(yeva) !== 'Mining') fail('FR-1 a friend mining with the game closed reads ' + JSON.stringify(yeva && M.fwin.doingWords(yeva)));
    if (!bren || M.fwin.doingWords(bren) !== 'Online, mining') fail('FR-1 a friend mining online reads ' + JSON.stringify(bren && M.fwin.doingWords(bren)));
    f.apply({ friends: [{ id: OTHER, name: 'Hunter', online: false, doing: { kind: 'hunting', hunt: 'mill_cellar' } }], incoming: [], outgoing: [] });
    if (!/^Hunting in /.test(M.fwin.doingWords(f.friends()[0]))) fail('FR-1 a friend hunting with the game closed reads ' + JSON.stringify(M.fwin.doingWords(f.friends()[0])));
    /* ONE NAME A FRIEND (1586-friend-main-hero.sql): the row's name is the account's first hero; another hero's doings name that hero, and only then */
    f.apply({ friends: [{ id: OTHER, name: 'Robin Vale', online: true, doing: { kind: 'working', trade: 'mining', name: 'Kett' } }], incoming: [], outgoing: [] });
    if (M.fwin.doingWords(f.friends()[0]) !== 'Online, mining (Kett)') fail('FR-1 a friend whose second hero mines reads ' + JSON.stringify(M.fwin.doingWords(f.friends()[0])));
    f.apply({ friends: [{ id: OTHER, name: 'Robin Vale', online: true, doing: { kind: 'town', name: 7 } }], incoming: [], outgoing: [] });
    if (M.fwin.doingWords(f.friends()[0]) !== 'Online, in town') fail('FR-1 a friend in town with a malformed hero name reads ' + JSON.stringify(M.fwin.doingWords(f.friends()[0])));
    /* The person is ONE hero: the server's slot rides it (the menu targets that hero); a malformed one is no slot. */
    f.apply({ friends: [{ id: OTHER, name: 'Wren Ashby', slot: 1, online: true, doing: { kind: 'town' } }], incoming: [{ id: UID, name: 'Me', slot: 'x' }] });
    if (f.friends()[0].slot !== 1 || f.incoming()[0].slot !== null) fail('FR-1 a person slot reads ' +JSON.stringify([f.friends()[0], f.incoming()[0]]));
  }
  // WH-2: a re-read (the inbox's catch-up) renders each hero's CURRENT name (2027-01-17 hr_whisper_row); a held line takes it.
  {
    const first = row({ id: '00000000-0000-4000-8000-0000000a0001', channel: undefined, to_id: UID, to_name: 'Me', from_name: 'Bree Hollow', body: 'hi' });
    let lines = [];
    const { acct } = fakeAccount({ hr_whispers_recent: () => ({ ok: true, lines }) });
    const rt = fakeRealtime();
    const wh = new M.wh.WhisperStore({ account: acct, realtime: rt });
    await wh.load();
    rt.pushW(first);
    lines = [Object.assign({}, first, { from_name: 'Bree Marsh' })];
    /* no (re)join callback is the rule's red, never a thrown harness (rehearsal 44866483507: `rt.joinW is not a function` threw away
       RC-1's line above with the run) */
    if (typeof rt.joinW !== 'function') fail('WH-2 the whispers subscription gave no (re)join callback, so a rename is never caught up');
    else rt.joinW();
    for (let i = 0; i < 5; i++) await tick();
    const conv = wh.conversations()[0];
    const held = conv ? wh.lines(conv.tab) : [];
    if (!conv || conv.name !== 'Bree Marsh' || held.length !== 1 || held[0].name !== 'Bree Marsh') fail('WH-2 after a rename the whisper reads ' + JSON.stringify({ conv, held: held.map((l) => l.name) }));
  }
  // WH-3 (QA pass 11): a conversation is with the player, its tab keeps ONE name: the hero it was opened on, or whoever wrote while it was shut. A
  //      line sent answers with the hero the other player has on screen (the server's to_name): it renamed the tab, on the send and on a re-read
  {
    const T0 = (n) => '2026-12-02T10:00:' + String(n).padStart(2, '0') + 'Z';
    const mine = (n, to) => row({ id: '00000000-0000-4000-8000-0000000b000' + n, channel: undefined, from_id: UID, from_name: 'Me', to_id: OTHER, to_name: to, body: 'psst', created_at: T0(n) });
    const theirs = (n, from) => row({ id: '00000000-0000-4000-8000-0000000b000' + n, channel: undefined, to_id: UID, to_name: 'Me', from_name: from, body: 'yes?', created_at: T0(n) });
    let lines = [], sent = mine(1, 'Ysolde');
    const { acct } = fakeAccount({ hr_whispers_recent: () => ({ ok: true, lines }), hr_whisper_send: () => ({ ok: true, line: sent }) });
    const rt = fakeRealtime();
    const wh = new M.wh.WhisperStore({ account: acct, realtime: rt });
    await wh.load();
    const tab = wh.open(OTHER, 'Wenna Holt'), names = [];
    const note = () => names.push(wh.nameOf(tab));
    await wh.send(tab, 'psst', []); note();
    rt.pushW(theirs(2, 'Torr Holt')); note();
    lines = [mine(1, 'Corra'), theirs(2, 'Torr Holt')];
    rt.joinW?.(); for (let i = 0; i < 5; i++) await tick(); note();
    wh.close(tab); rt.pushW(theirs(3, 'Torr Holt')); note();
    lines = [mine(1, 'Corra'), theirs(2, 'Torr Marsh'), theirs(3, 'Torr Marsh')];
    rt.joinW?.(); for (let i = 0; i < 5; i++) await tick(); note();
    wh.open(OTHER, 'Corra'); note();
    if (names.join('|') !== 'Wenna Holt|Wenna Holt|Wenna Holt|Torr Holt|Torr Marsh|Corra') fail('WH-3 the tab read ' + names.join(' | '));
    if (wh.lines(tab).length !== 3) fail('WH-3 the lines of every hero of the player are one conversation: ' + wh.lines(tab).length);
  }
  // WH-4 (connection sweep 2026-12-23): THE SAME ACCOUNT ON TWO SCREENS. A sent whisper is pushed to the other player only, so the sender's own second
  //      screen kept one side of the talk until a reload. Another tab is told and reads once; a conversation brought on screen re-reads, once a minute at most
  {
    const line = (n, mine) => row(Object.assign({ id: '00000000-0000-4000-8000-0000000d000' + n, channel: undefined, body: 'n' + n, created_at: '2026-12-02T10:00:0' + n + 'Z' }, mine ? { from_id: UID, from_name: 'Me', to_id: OTHER, to_name: 'Wenna' } : { to_id: UID, to_name: 'Me' }));
    let held = [line(1)], at = 1e6; const screens = [];
    const screen = () => {
      const { acct, calls } = fakeAccount({ hr_whispers_recent: () => ({ ok: true, lines: held }), hr_whisper_send: () => { held = held.concat(line(2, true)); return { ok: true, line: held[held.length - 1] }; } });
      const rt = fakeRealtime(), wh = new M.wh.WhisperStore({ account: acct, realtime: rt, now: () => at }), me = { wh, rt, tab: M.wh.whisperTab(OTHER), reads: () => calls.filter((c) => c.name === 'hr_whispers_recent').length, said: () => wh.lines(me.tab).map((l) => l.id.slice(-1)).join('') };
      screens.push(me); return Object.assign(me, { acct });
    };
    const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
    const pc = screen(), tab = screen(), phone = screen();   // `tab`: the same browser; `phone`: another one, which hears no other tab
    pc.acct.tellTabs = (m) => tab.wh.heard(m.read);
    for (const s of screens) await s.wh.load();
    await pc.wh.send(pc.tab, 'n2', []); await settle();
    if (tab.said() !== '12' || tab.reads() !== 2) fail('WH-4 another tab holds ' + tab.said() + ' after ' + tab.reads() + ' reads, want 12 after 2');
    pc.acct.tellTabs({ read: { said: line(2).id } }); await settle();
    if (tab.reads() !== 2) fail('WH-4 a line this tab holds was read again');
    const look = async () => { phone.wh.view('global', true); phone.wh.view(phone.tab, true); phone.wh.view(phone.tab, true); await settle(); return phone.reads(); };
    const soon = await look(); at += 61000; const later = await look(), again = await look();
    if (phone.said() !== '12' || soon !== 1 || later !== 2 || again !== 2) fail('WH-4 a conversation brought on screen on another device holds ' + phone.said() + ', reads ' + [soon, later, again].join() + ', want 12 and 1,2,2');
    for (const s of screens) s.wh.destroy();
  }
  // WH-5 (1797-private-messages-kept.sql): WHO WROTE WHILE THE PLAYER WAS AWAY FOR DAYS. Every player waiting keeps a tab with its unread mark, however many
  //      there are; a line of an earlier day says which. A conversation's rest comes a page at a time: as it is opened, then as its log reaches the top
  {
    const uid = (n) => 'bbbbbbbb-0000-4000-8000-0000000000' + String(n).padStart(2, '0'), lid = (n) => '00000000-0000-4000-8000-00000e00' + String(n).padStart(4, '0');
    const line = (n, from, o) => row(Object.assign({ id: lid(n), channel: undefined, from_id: from, from_name: 'Friend', to_id: UID, to_name: 'Me', body: 'n' + n, created_at: new Date(Date.UTC(2026, 11, 2, 10, 0, n)).toISOString() }, o));
    const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
    let at = 1e6, down = false;
    const asked = [], all = Array.from({ length: 120 }, (_, i) => line(100 + i, uid(1)));
    const { acct } = fakeAccount({
      hr_whispers_recent: { ok: true, lines: Array.from({ length: 9 }, (_, i) => line(i + 1, uid(i + 1))).concat(all.slice(-1)) },
      hr_whispers_with: (a) => { asked.push(a.p_before && a.p_before.slice(-3)); if (down) return { ok: false, error: 'rate_limited' };
        const end = a.p_before ? all.findIndex((l) => l.id === a.p_before) : all.length, from = Math.max(0, end - 50); return { ok: true, lines: all.slice(from, end), more: from > 0 }; } });
    const wh = new M.wh.WhisperStore({ account: acct, realtime: fakeRealtime(), now: () => at }), tab = M.wh.whisperTab(uid(1));
    await wh.load();
    const shown = () => wh.conversations(), names = shown().map((c) => c.id);
    if (shown().length !== 9 || shown().some((c) => !c.unread)) fail('WH-5 nine friends wrote while the player was away and ' + shown().filter((c) => c.unread).length + ' show');
    if (asked.length) fail('WH-5 the sign-in read ' + asked.length + ' whole conversations');
    if (!/^[^:]*\b2\b.* \d\d:\d\d$/.test(wh.lines(tab)[0].time)) fail('WH-5 a line of an earlier day reads "' + wh.lines(tab)[0].time + '"');
    down = true; wh.view(tab, true); await settle(); wh.view(tab, true); await settle();
    if (asked.length !== 1) fail('WH-5 a page that did not come was asked for ' + asked.length + ' times at once');
    down = false; at += 11000; wh.view(tab, true); wh.view(tab, true); await settle(); wh.view(tab, true); await settle();
    const n1 = wh.lines(tab).length;
    await wh.older(tab); const n2 = wh.lines(tab).length;
    wh.older(tab); await wh.older(tab); await settle(); const n3 = wh.lines(tab).length;
    await wh.older(tab); await wh.older(tab);
    if (JSON.stringify(asked) !== '[null,null,"170","120"]' || [n1, n2, n3].join() !== '51,101,121') fail('WH-5 the pages were asked as ' + JSON.stringify(asked) + ' and the tab held ' + [n1, n2, n3].join());
    if (wh.lines(tab).some((l, i, a) => i && a[i - 1].at > l.at)) fail('WH-5 the older lines are out of order');
    if (shown().find((c) => c.id === uid(1)).unread) fail('WH-5 the conversation on screen is still unread');
    /* the one opened now stays, whoever is waiting; a read one gives its tab up first */
    wh.view(null, false);
    const fresh = wh.open(uid(44), 'New Friend');
    if (!shown().some((c) => c.tab === fresh) || shown().some((c) => c.id === uid(1))) fail('WH-5 with eight waiting, the conversation just opened reads ' + JSON.stringify(shown().map((c) => c.id.slice(-2))));
    if (names.some((id) => id !== uid(1) && !shown().some((c) => c.id === id))) fail('WH-5 a waiting friend lost the tab');
    wh.destroy();
  }
  // WH-8, FR-NAMED (2124): the server names some heroes with no id. Nothing the player reads may differ from any hero who is offline
  {
    const settle = async () => { for (let i = 0; i < 6; i++) await tick(); };
    const lid = (n) => '00000000-0000-4000-8000-00000f00' + String(n).padStart(4, '0'), CORA = 'cccccccc-0000-4000-8000-000000000001', INVITE = 'cccccccc-0000-4000-8000-0000000000aa';
    const sent = (n, body, id, name = 'Bram Holt') => row({ id: lid(n), channel: undefined, from_id: UID, from_name: 'Me', to_id: id, to_name: name, body, created_at: new Date(Date.UTC(2026, 11, 2, 10, 0, n)).toISOString() });
    const got = (n, name) => row({ id: lid(n), channel: undefined, from_id: CORA, from_name: name, to_id: UID, to_name: 'Me', body: 'got ' + n, created_at: new Date(Date.UTC(2026, 11, 2, 10, 0, n)).toISOString() });
    for (const [from, answers] of [['Bram Holt', 'that hero'], ['Cora', 'another of theirs']]) {
      let n = 0, known = null; const held = [], pages = [];
      const { acct, calls } = fakeAccount({ hr_whispers_recent: () => ({ ok: true, lines: held.map((l) => (l.from_id === UID ? { ...l, to_id: known } : l)) }), hr_whispers_with: (a) => { pages.push(a.p_other); return { ok: true, lines: [], more: false }; },
        hr_whisper_send: (a) => { if (a.p_target === 'Nobody') return { ok: false, error: 'no_player' }; const l = sent(++n, a.p_body, known); held.push(l); return { ok: true, line: l }; } });
      const rt = fakeRealtime(), wh = new M.wh.WhisperStore({ account: acct, realtime: rt, now: () => 1e6 });
      await wh.load();
      const none = await wh.sendName('Nobody', 'hi'), r = await wh.sendName('bram holt', 'one'), talks = () => wh.conversations(), said = (tab) => wh.lines(tab).map((l) => l.parts[0].text).join();
      if (none.ok || none.error !== 'no_player') fail('WH-8 a name nobody has answers ' + JSON.stringify(none));
      if (!r.ok || !r.tab || talks().length !== 1 || talks()[0].tab !== r.tab || talks()[0].name !== 'Bram Holt' || said(r.tab) !== 'one') { fail('WH-8 the first whisper answers ' + JSON.stringify([r, talks()])); wh.destroy(); continue; }
      wh.view(r.tab, true); await settle();
      if (pages.length) fail('WH-8 a conversation with no id asked for a page of ' + JSON.stringify(pages));
      const two = await wh.send(r.tab, 'two', []), to = calls.filter((c) => c.name === 'hr_whisper_send').at(-1).args.p_target;
      if (!two.ok || to !== 'Bram Holt' || talks().length !== 1 || said(r.tab) !== 'one,two') fail('WH-8 the second whisper went to ' + JSON.stringify(to) + ' and the tab holds ' + said(r.tab));
      if (wh.known()[0].id !== null || M.cmd.chatCommand('/w Bram Holt hi', wh.known()).name !== 'Bram Holt') fail('WH-8 the command no longer finds the name');
      known = CORA; const l = got(10, from); held.push(l); rt.pushW(l); await settle();
      const after = talks();
      if (after.length !== 1 || after[0].id !== CORA || said(after[0].tab) !== 'one,two,got 10' || said(r.tab) !== 'one,two,got 10' || wh.tabOf(r.tab) !== after[0].tab) fail('WH-8 after ' + answers + ' wrote back the tabs read ' + JSON.stringify(after) + ' and the first holds ' + said(r.tab));
      await wh.send(r.tab, 'three', []);
      if (calls.filter((c) => c.name === 'hr_whisper_send').at(-1).args.p_target !== CORA) fail('WH-8 the answer after theirs did not go to the player');
      wh.hideFrom(CORA); if (talks().length) fail('WH-8 a blocked player\'s conversation stays');
      wh.destroy();
    }
    const { acct, calls } = fakeAccount({ hr_friend_remove: { ok: true }, hr_block_set: { ok: true, person: { id: null, name: 'Bram Holt', slot: null } }, hr_whisper_send: { ok: true, line: sent(1, 'hi', null) },
      hr_clan_roster: { ok: true, clan: null, members: [], invites: [], invited: [{ id: OTHER, name: 'Wenna', expires_ms: 5 }, { id: null, name: 'Bram Holt', invite: INVITE, expires_ms: 5 }, { id: null, name: 'Nothing To Take Back' }] }, clan_invite_revoke: { ok: true } });
    const soc = new M.store.SocialSession({ account: acct, realtime: fakeRealtime(), timers: { setTimer: () => 1, clearTimer: () => {} } });
    const bram = { id: null, name: 'Bram Holt', slot: null };
    soc.friends.apply({ friends: [bram], incoming: [bram], outgoing: [{ id: OTHER, name: 'Wenna', slot: 0 }, bram] });
    soc.blocks.apply([]);
    if (soc.friends.outgoing().map((p) => p.name).join() !== 'Wenna,Bram Holt' || soc.friends.friends().length || soc.friends.incoming().length) fail('FR-NAMED the sent requests read ' + JSON.stringify(soc.friends.outgoing()));
    const provs = M.prov.menuProvidersOf({ account: { social: soc }, character: null }), ids = (p) => M.menu.entriesFor(p, provs).map((e) => e.id).filter((id) => id !== 'report').join();
    const named = { kind: 'player', id: null, named: true, name: 'Bram Holt', slot: null };
    if (ids(named) !== ids({ kind: 'player', id: OTHER, name: 'Wenna', slot: 0 })) fail('FR-NAMED its row offers ' + ids(named) + ' where Wenna\'s offers ' + ids({ kind: 'player', id: OTHER, name: 'Wenna', slot: 0 }));
    await soc.friends.remove(M.friends.atOf(soc.friends.outgoing().at(-1) || bram));
    if (calls.filter((c) => c.name === 'hr_friend_remove').map((c) => c.args.p_target).join() !== 'Bram Holt') fail('FR-NAMED the request was taken back by ' + JSON.stringify(calls.filter((c) => c.name === 'hr_friend_remove').map((c) => c.args)));
    await soc.whispers.sendName('Bram Holt', 'hi');
    await soc.blocks.set('Bram Holt', true);
    if (soc.whispers.conversations().length) fail('FR-NAMED a block left the conversation open');
    soc.blocks.apply([bram]);
    if (soc.blocks.list().length !== 1 || !soc.blocks.has('Bram Holt') || soc.blocks.has(null) || !ids(named).includes('unblock')) fail('FR-NAMED the block reads ' + JSON.stringify(soc.blocks.list()) + ', its row offers ' + ids(named));
    const crew = await M.clanAsk.readRoster(acct);
    if (JSON.stringify((crew.invited || []).map((p) => [p.name, p.at])) !== JSON.stringify([['Wenna', OTHER], ['Bram Holt', INVITE]])) fail('FR-NAMED the clan\'s invitations read ' + JSON.stringify(crew.invited));
    soc.destroy();
  }
  // ON-1 (tracker r16): the online count is the server's answer, in the one request of every social poll, which names
  // exactly the account's open character slots (the server stamps its own of those present), REPLACED by each answer; a
  // failed or malformed answer shows a dash, never the last number.
  {
    /* The server's seven lines (2027-05-05-players-online-by-activity.sql), which add up to `online`. */
    const BY = (o) => Object.assign({ hunting: 0, tower: 0, gathering: 0, crafting: 0, training: 0, hearth: 0, town: 0 }, o);
    const lines = () => JSON.stringify(M.online.onlineLines(soc.online.by).map((l) => l.text));
    let answer = { online: 3, online_players: 1, online_by: BY({ hunting: 1, town: 2 }) };
    const read = { ok: true, friends: [], incoming: [], outgoing: [], blocks: [] };
    const { acct, calls, cs } = fakeAccount({ hr_social_poll: () => Object.assign({}, read, answer) });
    const second = { slot: 2, read: () => null, subscribe: () => () => {} };
    acct.characters = () => [cs, second];
    let poll = null;
    const soc = new M.store.SocialSession({ account: acct, realtime: fakeRealtime(), timers: { setTimer: (fn) => { poll = fn; return 1; }, clearTimer: () => {} } });
    soc.start();
    for (let i = 0; i < 5; i++) await tick();
    const asks = calls.filter((c) => c.name === 'hr_social_poll');
    if (asks.length !== 1 || JSON.stringify(asks[0].args) !== '{"p_slot":0,"p_slots":[0,2]}') fail('ON-1 the first poll asked ' + JSON.stringify(asks.map((c) => c.args)) + ' (want the viewed slot and the open slots 0 and 2, once)');
    const apart = calls.filter((c) => c.name === 'hr_social_state' || c.name === 'hr_players_online');
    if (apart.length) fail('ON-1 a poll made a second request: ' + apart.map((c) => c.name).join(', ') + ' (one poll is one request)');
    if (soc.online.count !== 1 || M.online.onlineWords(soc.online.count) !== '1 Player Online') fail('ON-1 the server said 1 player with 3 heroes, the counter reads ' + M.online.onlineWords(soc.online.count));
    if (lines() !== '["Heroes 3","Hunting 1","In Town 2"]') fail('ON-1 the server said 3 heroes, 1 hunting and 2 in town, the hover reads ' + lines() + ' (a line at 0 is left out)');
    /* Every line, in the hover's order, numbers written as numbers; they replace the last ones whole. */
    answer = { online: 1222, online_players: 1009, online_by: BY({ town: 207, hearth: 1000, training: 5, crafting: 4, gathering: 2, tower: 1, hunting: 3 }) };
    poll(); for (let i = 0; i < 5; i++) await tick();
    if (M.online.onlineWords(soc.online.count) !== '1,009 Players Online'
        || lines() !== '["Heroes 1,222","Hunting 3","Tower 1","Gathering 2","Crafting 4","Training 5","Feeding the Hearth 1,000","In Town 207"]') {
      fail('ON-1 every line reads ' + M.online.onlineWords(soc.online.count) + ' ' + lines());
    }
    /* QA pass 8: a count the tick has not stamped yet never reads under this account, which is one player however many heroes it opened */
    answer = { online: 0, online_players: 0, online_by: BY({}) };
    poll(); for (let i = 0; i < 5; i++) await tick();
    if (M.online.onlineWords(soc.online.shown()) !== '1 Player Online' || lines() !== '[]') fail('ON-1 a count of 0 with two open heroes reads ' + M.online.onlineWords(soc.online.shown()) + ' ' + lines());
    answer = { online: null, online_players: null, online_by: null };
    poll(); for (let i = 0; i < 5; i++) await tick();
    if (soc.online.count !== null || soc.online.by !== null || M.online.onlineWords(null) !== '— Players Online' || lines() !== '[]') fail('ON-1 a refused ask kept the old count ' + soc.online.count + ' or lines ' + lines());
    answer = { online: 1, online_players: 'many', online_by: BY({ town: 1 }) };
    poll(); for (let i = 0; i < 5; i++) await tick();
    if (soc.online.count !== null) fail('ON-1 a malformed count was shown: ' + soc.online.count);
    /* The lines and the total are ONE reading: lines that do not add up, a line that is not a whole number, or no lines at all
       show nothing, never a total the lines contradict. */
    for (const bad of [{ online: 5, online_players: 2, online_by: BY({ town: 4 }) }, { online: 5, online_players: 2, online_by: BY({ town: 6, hunting: -1 }) },
      { online: 2, online_players: 1, online_by: BY({ town: 1.5, hunting: 0.5 }) }, { online: 2, online_players: 1, online_by: null }, { online: 2, online_players: 1, online_by: [2] },
      /* the server before 1114 sends no players; more players than heroes, and heroes of nobody, are no reading either */
      { online: 2, online_by: BY({ town: 2 }) }, { online: 2, online_players: 3, online_by: BY({ town: 2 }) }, { online: 2, online_players: 0, online_by: BY({ town: 2 }) }, { online: 0, online_players: 1, online_by: BY({}) }]) {
      answer = { online: 1204, online_players: 400, online_by: BY({ town: 1204 }) };
      poll(); for (let i = 0; i < 5; i++) await tick();
      answer = bad;
      poll(); for (let i = 0; i < 5; i++) await tick();
      if (soc.online.count !== null || soc.online.by !== null) fail('ON-1 a malformed breakdown ' + JSON.stringify(bad) + ' showed ' + soc.online.count + ' ' + lines());
    }
    answer = { online: 1204, online_players: 1204, online_by: BY({ town: 1204 }) };
    poll(); for (let i = 0; i < 5; i++) await tick();
    if (M.online.onlineWords(soc.online.count) !== '1,204 Players Online' || lines() !== '["Heroes 1,204","In Town 1,204"]') fail('ON-1 the next answer did not replace the dash: ' + M.online.onlineWords(soc.online.count) + ' ' + lines());
    /* A poll the server refuses (a session it no longer knows) is one dead call, and shows the dash. */
    const asked = calls.length;
    acct.server.rpc = async (name, args) => { calls.push({ name, args }); return { ok: false, status: 401, body: null }; };
    poll(); for (let i = 0; i < 5; i++) await tick();
    if (calls.length !== asked + 1) fail('ON-1 a refused poll made ' + (calls.length - asked) + ' calls (one is one)');
    if (soc.online.count !== null || soc.online.by !== null) fail('ON-1 a refused poll kept showing ' + soc.online.count + ' ' + lines());
    soc.destroy();
    if (soc.online.count !== null || soc.online.by !== null) fail('ON-1 a destroyed session still shows a count');
  }

  // ON-5 (QA pass 9 shot 42): a hero that opens is stamped open NOW. The server pushes frames and nudges only to a hero with a fresh stamp
  // (hr_frame_wanted), so heroes opened after the first poll got none for up to 30 s and a hunt that ended then left their tabs on 'Hunting'.
  {
    const { acct, calls, cs } = fakeAccount({ hr_social_poll: () => ({ ok: true, friends: [], incoming: [], outgoing: [], blocks: [], online: null, online_by: null }) });
    const open = [cs], subs = new Set(), due = [];
    acct.characters = () => open.slice();
    acct.subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
    const emit = (why) => { for (const fn of Array.from(subs)) fn(why); };
    const soc = new M.store.SocialSession({ account: acct, realtime: fakeRealtime(), timers: { setTimer: () => 1, clearTimer: () => {}, later: (fn) => { due.push(fn); return due.length; } } });
    const polls = () => calls.filter((c) => c.name === 'hr_social_poll').map((c) => JSON.stringify(c.args.p_slots));
    const settle = async () => { for (const fn of due.splice(0)) fn(); for (let i = 0; i < 5; i++) await tick(); };
    soc.start(); await settle();
    const first = polls().length;
    for (const slot of [1, 2, 3]) { open.push({ slot, read: () => null, subscribe: () => () => {} }); emit('opened'); }
    await settle();
    if (polls().length !== first + 1 || polls()[first] !== '[0,1,2,3]') fail('ON-5 three heroes opening asked ' + JSON.stringify(polls().slice(first)) + ', want one poll naming all four');
    emit('viewed'); emit('closed'); await settle();
    if (polls().length !== first + 1) fail('ON-5 a switch or a close polled');
    soc.setAway(true); emit('opened'); await settle();
    if (polls().length !== first + 1) fail('ON-5 a hidden page polled for a hero that opened');
    soc.destroy(); emit('opened'); await settle();
    if (polls().length !== first + 1) fail('ON-5 a destroyed session polled');
  }

  // ON-3: the poll a hidden page keeps. The server's "online" window, read from its own body.
  {
    const body = readFileSync(join(ROOT, 'supabase/migrations/2027-01-17-social-pass.sql'), 'utf8');
    const windowMs = 1000 * Number((/c_online constant interval := interval '(\d+) seconds'/.exec(body) || [])[1]);
    if (!(windowMs > 0)) fail('ON-3 could not read the server\'s online window');
    let t = 0;
    const read = { ok: true, friends: [], incoming: [], outgoing: [], blocks: [], online: 3 };
    const { acct, calls, cs } = fakeAccount({ hr_social_poll: () => read });
    acct.characters = () => [cs];
    let poll = null;
    const soc = new M.store.SocialSession({ account: acct, realtime: fakeRealtime(), timers: { setTimer: (fn) => { poll = fn; return 1; }, clearTimer: () => {}, now: () => t } });
    const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
    soc.start();
    await settle();
    soc.setAway(true);
    /* Every cadence a hidden page's timer gets: the poll's own 30 s, and a browser's one firing a minute. */
    for (const every of [M.chans.CHAT_LIMITS.friendsPollMs, 60000]) {
      let last = t;
      calls.length = 0;
      const gaps = [];
      for (let i = 0; i < 12; i++) {
        t += every;
        const before = calls.length;
        poll();
        await settle();
        if (calls.length > before) { gaps.push(t - last); last = t; }
      }
      if (!gaps.length) fail('ON-3 a hidden page never stamped its presence, on a ' + every + ' ms timer: it reads offline to its friends');
      else if (Math.max(...gaps) >= windowMs) fail('ON-3 a hidden page stamped ' + Math.max(...gaps) + ' ms apart on a ' + every + ' ms timer (the server reads online inside ' + windowMs + ' ms)');
      if (every === M.chans.CHAT_LIMITS.friendsPollMs && gaps.length >= 12) fail('ON-3 a hidden page polled as often as a shown one');
      const named = calls.filter((c) => c.name === 'hr_social_poll' && c.args.p_slots.length);
      if (named.length) fail('ON-3 a hidden page stamped its heroes watched (' + JSON.stringify(named[0].args) + '): the world tick would not fold them');
    }
    /* Shown again it reads at once, naming its heroes. */
    calls.length = 0;
    soc.setAway(false);
    await settle();
    if (calls.length !== 1 || JSON.stringify(calls[0].args) !== '{"p_slot":0,"p_slots":[0]}') fail('ON-3 shown again it asked ' + JSON.stringify(calls.map((c) => c.args)));
    soc.destroy();
  }

  // FR-NUDGE: the inbox's push, over a SocialSession (the poll's 30 s is never what shows an ask)
  {
    let t = 1e6;
    const due = [];
    const asked = { ok: true, friends: [], incoming: [{ id: OTHER, name: 'Bramble', slot: 0 }], outgoing: [], blocks: [] };
    const before = { ok: true, friends: [], incoming: [], outgoing: [], blocks: [] };
    let hold = null;
    const { acct, calls } = fakeAccount({ hr_chat_recent: { ok: true, party: null, clan: null, lines: [] }, hr_social_state: () => asked, hr_social_poll: () => (hold ? hold.then(() => before) : before) });
    acct.characters = () => [];
    const rt = fakeRealtime();
    let poll = null;
    const soc = new M.store.SocialSession({ account: acct, realtime: rt,
      timers: { setTimer: (fn) => { poll = fn; return 1; }, clearTimer: () => {}, now: () => t, later: (fn, ms) => due.push({ fn, ms }) } });
    const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
    const run = async () => { for (const d of due.splice(0)) d.fn(); await settle(); };
    const reads = () => calls.filter((c) => c.name === 'hr_social_state').length;
    soc.start();
    await settle();
    if (rt.socialUid !== UID || typeof rt.nudge !== 'function' || typeof rt.joinS !== 'function') fail('FR-NUDGE the session does not hear its inbox\'s nudge (uid ' + rt.socialUid + ')');
    else {
      rt.nudge();
      if (due.length !== 1 || due[0].ms !== 0) fail('FR-NUDGE a nudge waits ' + JSON.stringify(due.map((d) => d.ms)) + ' ms, want one read now');
      await run();
      if (reads() !== 1 || JSON.stringify(calls.find((c) => c.name === 'hr_social_state').args) !== '{"p_slot":0}') fail('FR-NUDGE a nudge read ' + reads() + ' time(s), want one hr_social_state for the viewed slot');
      if (soc.friends.incoming().length !== 1) fail('FR-NUDGE the ask the nudge read is not listed');
      /* a burst inside the gap: ONE more read, at the gap's end */
      rt.nudge(); rt.nudge(); rt.nudge();
      if (due.length !== 1 || due[0].ms !== M.chans.CHAT_LIMITS.friendsNudgeGapMs) fail('FR-NUDGE a burst queued ' + JSON.stringify(due.map((d) => d.ms)) + ', want one read at ' + M.chans.CHAT_LIMITS.friendsNudgeGapMs + ' ms');
      t += M.chans.CHAT_LIMITS.friendsNudgeGapMs;
      await run();
      if (reads() !== 2) fail('FR-NUDGE a burst of three nudges read ' + (reads() - 1) + ' time(s), want one');
      /* the poll sent BEFORE a nudge's read and answered after it is older: the ask stays listed */
      let release = null;
      hold = new Promise((ok) => { release = ok; });
      poll();
      t += M.chans.CHAT_LIMITS.friendsNudgeGapMs;
      rt.nudge();
      await run();
      release();
      await settle();
      if (soc.friends.incoming().length !== 1) fail('FR-NUDGE a poll sent before the nudge\'s read, answered after it, put the ask back out');
      hold = null;
      /* a (re)join of the inbox reads, for a nudge the socket missed */
      t += M.chans.CHAT_LIMITS.friendsNudgeGapMs;
      const r0 = reads();
      rt.joinS();
      await run();
      if (reads() !== r0 + 1) fail('FR-NUDGE a rejoin of the inbox read ' + (reads() - r0) + ' time(s), want one');
      soc.destroy();
      rt.nudge();
      await run();
      if (reads() !== r0 + 1 || rt.socialLeft !== true) fail('FR-NUDGE a destroyed session still hears its inbox (left ' + rt.socialLeft + ')');
    }
  }

  // CN-2 (1127-clan-nudge.sql; QA pass 15 B): an invite says itself with Accept; a removal says who did it and the Clan tab goes at once
  {
    const { acct, calls } = fakeAccount({ hr_social_poll: { ok: true, friends: [], incoming: [], outgoing: [], blocks: [] }, hr_chat_recent: { ok: true, lines: [], party: null, clan: null } });
    acct.characters = () => [];
    const rt = fakeRealtime();
    const soc = new M.store.SocialSession({ account: acct, realtime: rt, timers: { setTimer: () => 1, clearTimer: () => {}, now: () => 0, later: () => {} } });
    acct.social = soc;
    const said = [];
    const watch = M.watch.mountSocialWatch(acct, { list: () => [], dismiss: () => {}, say: (cs, c) => said.push(c) });
    soc.start();
    for (let i = 0; i < 5; i++) await tick();
    if (rt.clanUid !== UID || typeof rt.clanWord !== 'function') fail('CN-2 the session does not hear its inbox clan word');
    else {
      const reads = () => calls.filter((c) => c.name === 'hr_chat_recent').length;
      const r0 = reads();
      rt.clanWord({ kind: 'invite', clan: 'Probe Wardens', tag: 'PWD', clanId: 'eeeeeeee-0000-4000-8000-0000000000e1', by: 'Kell' });
      rt.clanWord({ kind: 'removed', clan: 'Probe Wardens', tag: 'PWD', clanId: null, by: 'Kell' });
      for (let i = 0; i < 5; i++) await tick();
      const inv = said.find((c) => c.kind === 'claninvite'), out = said.find((c) => c.kind === 'clan');
      if (!inv || inv.text !== 'Kell invited you to [PWD] Probe Wardens.' || inv.clanId !== 'eeeeeeee-0000-4000-8000-0000000000e1') fail('CN-2 an invite said ' + JSON.stringify(inv) + ' (QA 15 B: no toast, chat line or badge)');
      if (!out || out.text !== 'Kell removed you from [PWD] Probe Wardens.') fail('CN-2 a removal said ' + JSON.stringify(out));
      if (reads() !== r0 + 1) fail('CN-2 a removal re-read the channels ' + (reads() - r0) + ' time(s), want once (QA 15 B: the Clan tab stood until a reload)');
      /* the server's not_in_clan on a send heals the tab too, with or without the push */
      soc.chat.clan = 'clan:eeeeeeee-0000-4000-8000-0000000000e1';
      acct.server.rpc = async (name, args) => { calls.push({ name, args }); return { ok: true, body: name === 'hr_chat_send' ? { ok: false, error: 'not_in_clan' } : { ok: true, lines: [], party: null, clan: null } }; };
      const r1 = reads();
      const sent = await soc.chat.send('clan', 'anyone here?', []);
      for (let i = 0; i < 5; i++) await tick();
      if (sent.ok !== false || sent.error !== 'not_in_clan' || reads() !== r1 + 1 || soc.chat.clan !== null) fail('CN-2 a not_in_clan answer left the Clan tab standing (reads ' + (reads() - r1) + ', clan ' + soc.chat.clan + ')');
      /* RB-3: a line that waits for a Level brings the server's two numbers to the window (3010), in Global and in a whisper */
      acct.server.rpc = async (name) => ({ ok: true, body: { ok: false, error: name === 'hr_chat_send' ? 'chat_level' : 'whisper_level', need: 5, level: 3 } });
      const early = [await soc.chat.send('global', 'hello', []), await soc.whispers.sendName('Bram Holt', 'hello')].map((r) => [r.ok, r.error, r.need, r.level].join());
      if (early.join(' ') !== 'false,chat_level,5,3 false,whisper_level,5,3') fail('RB-3 a line under the Level answered ' + early.join(' '));
    }
    watch.destroy();
    soc.destroy();
    if (rt.clanLeft !== true) fail('CN-2 a destroyed session still hears its clan word');
    if (soc.clanWords !== 2) fail('CN-3 the session counted ' + soc.clanWords + ' clan words, want 2 (an open Clan window reads again on each)');
  }

  // CN-4 THE CLAN'S DOOR (first-hour audit 2026-12-18: a Level 1 account accepted a clan's invite and had no Clan in its Social menu, before or
  // after a reload, so no roster and no Leave): the icon row lists the Clan while the server says the account is in a clan or invited to one,
  // pushed or read once on load, and not otherwise (the Path's own reveal)
  {
    const E1 = 'eeeeeeee-0000-4000-8000-0000000000e1', E2 = 'eeeeeeee-0000-4000-8000-0000000000e2';
    const open = async (clan, invites) => {
      const { acct, calls, cs, rec } = fakeAccount({ hr_social_poll: { ok: true, friends: [], incoming: [], outgoing: [], blocks: [] },
        hr_chat_recent: () => ({ ok: true, lines: [], party: null, clan }), hr_clan_roster: () => ({ ok: true, clan: null, members: [], invited: [], invites, price: null }) });
      rec.level = { xp: 0, level: 1, into: 0, need: 100 };
      acct.characters = () => [cs];
      const rt = fakeRealtime();
      const soc = new M.store.SocialSession({ account: acct, realtime: rt, timers: { setTimer: () => 1, clearTimer: () => {}, now: () => 0, later: () => {} } });
      acct.social = soc;
      const watch = M.watch.mountSocialWatch(acct, { list: () => [], dismiss: () => {}, say: () => {} });
      soc.start();
      for (let i = 0; i < 40; i++) await tick();
      const ctx = { account: acct, character: cs, peers: () => [cs], wm: { rows: () => [{ id: 'hunts' }, { id: 'clan' }, { id: 'market' }] } };
      return { acct, soc, rt, rows: () => M.bar.launcherRows(ctx).map((r) => r.id).join(), asks: () => calls.filter((x) => x.name === 'hr_clan_roster').length, end: () => { watch.destroy(); soc.destroy(); } };
    };
    const card = (id) => ({ id, name: 'Probe Wardens', tag: 'PWD', join_policy: 'invite', members: 1, member_cap: 12 });
    const none = await open(null, []);
    if (none.rows() !== 'hunts' || none.asks() !== 1) fail('CN-4 a Level 1 account with no clan reads ' + none.rows() + ' after ' + none.asks() + ' roster read(s), want hunts alone and one read');
    none.rt.clanWord({ kind: 'invite', clan: 'Probe Wardens', tag: 'PWD', clanId: E1, by: 'Kell' });
    if (none.rows() !== 'hunts,clan') fail('CN-4 a clan\'s invite pushed to a Level 1 account left the row at ' + none.rows());
    if (!(await M.clanAsk.decline(none.acct, E1)).ok || none.rows() !== 'hunts') fail('CN-4 the invite declined, the row reads ' + none.rows());
    none.end();
    const asked = await open(null, [card(E1), card(E2)]);
    if (asked.rows() !== 'hunts,clan') fail('CN-4 an invite made while the page was closed left the row at ' + asked.rows());
    await M.clanAsk.decline(asked.acct, E1);
    if (asked.rows() !== 'hunts,clan') fail('CN-4 one of two invites declined shut the Clan');
    asked.end();
    const member = await open(CLAN, []);
    if (member.rows() !== 'hunts,clan' || member.asks() !== 1) fail('CN-4 a Level 1 member reads ' + member.rows() + ' (' + member.asks() + ' roster reads, want one a page: CN-5)');
    member.end();
  }

  // CN-5 THE CLAN BASICS SAY THEMSELVES (1572-clan-basics.sql): a request pushed to a leader online, and its yes to the one who asked (whose Clan tab
  // comes at once); a request made, or a leader gone quiet, while the page was closed is said once on load; the claim's line in the clan's chat has
  // no sender, so it reads as the server's, never as a player's
  {
    const E = 'eeeeeeee-0000-4000-8000-0000000000e1', R = 'aaaaaaaa-0000-4000-8000-0000000000c3';
    const waits = { ok: true, role: 'officer', me: UID, price: null, invites: [], invited: [], members: [],
      clan: { id: E, name: 'Probe Wardens', tag: 'PWD', join_policy: 'invite', members: 2, member_cap: 30, leader: 'Kell' },
      requests: [{ id: R, name: 'Cole', slot: 0, level: 9, asked_ms: 5 }], leadership: { away_days: 15, can_claim: true, wait: null, officer_days: 14, member_days: 28 } };
    const { acct, calls, cs } = fakeAccount({ hr_social_poll: { ok: true, friends: [], incoming: [], outgoing: [], blocks: [] },
      hr_chat_recent: { ok: true, lines: [], party: null, clan: CLAN }, hr_clan_roster: () => waits });
    acct.characters = () => [cs];
    const rt = fakeRealtime();
    const soc = new M.store.SocialSession({ account: acct, realtime: rt, timers: { setTimer: () => 1, clearTimer: () => {}, now: () => 0, later: () => {} } });
    acct.social = soc;
    const said = [];
    const watch = M.watch.mountSocialWatch(acct, { list: () => [], dismiss: () => {}, say: (c, a) => said.push(a) });
    soc.start();
    for (let i = 0; i < 40; i++) await tick();
    const load = said.filter((a) => a.kind === 'clan').map((a) => a.text);
    if (JSON.stringify(load) !== '["Cole asked to join [PWD] Probe Wardens","The leader of [PWD] Probe Wardens is absent. You can claim leadership."]') fail('CN-5 on load the clan said ' + JSON.stringify(load));
    said.length = 0;
    const chats = () => calls.filter((c) => c.name === 'hr_chat_recent').length, c0 = chats();
    rt.clanWord(M.rt.clanWordOf({ payload: { t: 'clan', kind: 'request', clan: 'Probe Wardens', tag: 'PWD', clan_id: E, by: 'Cole' } }));
    const c1 = chats();
    rt.clanWord(M.rt.clanWordOf({ payload: { t: 'clan', kind: 'accepted', clan: 'Probe Wardens', tag: 'PWD', clan_id: E, by: 'Kell' } }));
    for (let i = 0; i < 5; i++) await tick();
    if (JSON.stringify(said.map((a) => a.text)) !== '["Cole asked to join [PWD] Probe Wardens","Kell accepted the request to join [PWD] Probe Wardens"]') fail('CN-5 the pushes said ' + JSON.stringify(said.map((a) => a.text)));
    if (c1 !== c0 || chats() !== c0 + 1) fail('CN-5 the yes re-read the channels ' + (chats() - c1) + ' time(s), want once (the Clan tab), and a request ' + (c1 - c0) + ', want none');
    watch.destroy(); soc.destroy();
    const row = { id: 'dddddddd-0000-4000-8000-0000000000d1', channel: CLAN, from_id: null, from_name: 'Bram', body: 'claimed leadership of the clan. Kell was away for 15 days.', created_at: '2026-12-22T10:00:00Z' };
    const line = M.lines.lineOf(row), forged = M.lines.lineOf(Object.assign({}, row, { from_id: R }));
    if (!line.system || line.channel !== CLAN || line.parts.map((p) => p.text).join('') !== 'Bram claimed leadership of the clan. Kell was away for 15 days.') fail('CN-5 the claim\'s line reads ' + JSON.stringify(line));
    if (forged.system) fail('CN-5 a player\'s own line in the clan reads as the server\'s');
  }

  // CN-3 THE OPEN CLAN WINDOW FOLLOWS THE CLAN (QA pass 16 A: a removed member's open window kept "2 members" and Leave clan; the leader's kept
  // "Invited · Withdraw" after the accept until reopened): a clan word reads the roster again at once, and an open window reads it again every
  // CHAT_LIMITS.clanRosterMs (a join, a leave or a rank pushes nothing), never while a read is in flight
  {
    const W = M.clanWin;
    const A = 'aaaaaaaa-0000-4000-8000-0000000000a1', B = 'aaaaaaaa-0000-4000-8000-0000000000b2', C = 'aaaaaaaa-0000-4000-8000-0000000000c3';
    const clanCard = (n) => ({ id: 'eeeeeeee-0000-4000-8000-0000000000e1', name: 'Probe Wardens', tag: 'PWD', join_policy: 'invite', members: n, member_cap: 12, leader: 'Kell' });
    const member = (id, name, role) => ({ id, name, slot: 0, role, level: 5, online: true });
    let roster = { ok: true, clan: clanCard(2), role: 'leader', me: A, members: [member(A, 'Kell', 'leader'), member(B, 'Bram', 'member')],
      invited: [{ id: C, name: 'Cole' }], invites: [], price: null };
    const { acct, calls } = fakeAccount({ hr_clan_roster: () => roster, hr_clan_browser: { ok: true, clans: [] }, hr_clan_request_withdraw: { ok: false, error: 'no_clan' } });
    acct.social = { clanWords: 0 };
    let now = 1000;
    const stub = () => { const e = { textContent: '', value: '', hidden: false, disabled: false, attrs: {}, on: new Set(), style: {} };
      e.classList = { contains: (c) => e.on.has(c), toggle: (c, on) => (on ? e.on.add(c) : e.on.delete(c)) };
      e.hasAttribute = (n) => n in e.attrs; e.getAttribute = (n) => (n in e.attrs ? e.attrs[n] : null);
      e.setAttribute = (n, v) => { e.attrs[n] = String(v); }; e.removeAttribute = (n) => { delete e.attrs[n]; };
      return e; };
    const els = new Map();
    const body = { querySelector: (s) => (/hcl-list/.test(s) ? null : (els.get(s) || els.set(s, stub()).get(s))), querySelectorAll: () => [] };
    /* the hero in view holds no Clan Boss section (it is switched off), so a clan that moved asks nothing of them */
    const ctx = { account: acct, now: () => now, doc: null, character: { read: () => undefined, load: async () => { fail('CN-3 a hero with no Clan Boss section was read again'); } } };
    const reads = () => calls.filter((c) => c.name === 'hr_clan_roster').length;
    const settle = async () => { W.renderClan.patch(body, ctx); for (let i = 0; i < 6; i++) await tick(); W.renderClan.patch(body, ctx); };
    W.renderClan.patch(body, ctx);
    await settle();
    if (reads() !== 1 || !/^2 /.test(body.querySelector('.hcl-count').textContent)) fail('CN-3 the first read: ' + reads() + ' read(s), count ' + JSON.stringify(body.querySelector('.hcl-count').textContent));
    /* the accept lands on the server: nothing is pushed to the leader, and the window reads again once the clock says so, never before */
    roster = Object.assign({}, roster, { clan: clanCard(3), members: roster.members.concat(member(C, 'Cole', 'member')), invited: [] });
    now += M.chans.CHAT_LIMITS.clanRosterMs - 1;
    await settle();
    if (reads() !== 1) fail('CN-3 the open window read again before CHAT_LIMITS.clanRosterMs: ' + reads());
    now += 1;
    await settle();
    if (reads() !== 2 || !/^3 /.test(body.querySelector('.hcl-count').textContent)) fail('CN-3 the leader\'s open window still says ' + JSON.stringify(body.querySelector('.hcl-count').textContent) + ' after the accept (' + reads() + ' reads)');
    /* removed: the server's word reads the roster again at once, and the window is the no-clan face */
    roster = { ok: true, clan: null, role: null, me: A, members: [], invited: [], invites: [], price: 100000 };
    acct.social.clanWords += 1;
    await settle();
    if (reads() !== 3 || body.querySelector('.hcl-mine').classList.contains('is-on') || !body.querySelector('.hcl-none').classList.contains('is-on'))
      fail('CN-3 a removal left the open window on the clan (' + reads() + ' reads)');
    /* the last press's words go with the clan they were about ("Request sent to Lantern Row" stood in the window of the clan that said yes) */
    const msg = () => body.querySelector('.hcl-msg').textContent;
    W.renderClan.act(ctx, body, 'unask', { type: 'click' }, stub());
    await settle();
    const before = msg();
    acct.social.clanWords += 1;
    await settle();
    if (!before || msg() !== before) fail('CN-3 CONTROL: a refused press reads ' + JSON.stringify(before) + ', then ' + JSON.stringify(msg()) + ' with no change of clan');
    roster = { ok: true, clan: clanCard(2), role: 'member', me: A, members: [member(A, 'Kell', 'member')], invited: [], invites: [], price: null };
    acct.social.clanWords += 1;
    await settle();
    if (msg() !== '') fail('CN-3 let into a clan, the window still says ' + JSON.stringify(msg()));
    /* never two reads at once */
    const st = { read: true, loading: true, pending: false, words: 0, readAt: 0 };
    if (W.rosterDue(st, 1, 10 ** 9)) fail('CN-3 a read is due while one is in flight');
  }
  // SNAP-1 (1183-boot-one-read.sql; 2026-12-07 hunt-wire: a reload read whispers, chat, the offers and the friends twice, once at start
  // and again at each topic's join): the social topics join FIRST, then the page's start read carries the snapshot; the social side starts
  // on it with no read of its own, a join that landed before the read left asks nothing, a join while it was out asks once it is in, a
  // later join asks at once. The gate alone: held drops, reading owes once, open pays and goes live.
  {
    const g = new M.store.JoinGate();
    let n = 0;
    const w = g.wrap(() => { n++; });
    g.hold(); w(); g.reading(); w(); w();
    if (n !== 0) fail('SNAP-1 a join before the read left, or while it was out, asked at once (' + n + ')');
    g.open();
    if (n !== 1) fail('SNAP-1 the joins while the read was out were asked ' + n + ' times once it was in (want once)');
    w();
    if (n !== 2) fail('SNAP-1 a join after the read did not ask');
    const answers = { hr_chat_recent: { ok: true, party: null, clan: null, lines: [] }, hr_whispers_recent: { ok: true, lines: [] } };
    const { acct, calls, cs } = fakeAccount(answers);
    acct.characters = () => [cs];
    const snap = { poll: { ok: true, me: UID, friends: [], incoming: [], outgoing: [], blocks: [], online: 7, online_players: 5,
        online_by: { hunting: 3, tower: 0, gathering: 0, crafting: 0, training: 1, hearth: 0, town: 3 } },
      chat: { ok: true, party: null, clan: null, lines: [row({ body: 'from the start read' })] },
      whispers: { ok: true, lines: [row({ channel: undefined, to_id: UID, to_name: 'Me', body: 'a whisper from the start read' })] },
      offers: { ok: true, for_you: [], for_you_total: 0, yours: [] } };
    acct.takeBootSocial = (slot) => (slot === 0 ? { parts: snap, slots: [0] } : null);
    const later = [];
    const rt = fakeRealtime();
    const soc = new M.store.SocialSession({ account: acct, realtime: rt, timers: { setTimer: () => 1, clearTimer: () => {}, later: (fn) => later.push(fn) } });
    soc.prejoin();
    if (typeof rt.joinChat !== 'function' || typeof rt.joinW !== 'function' || typeof rt.joinS !== 'function') fail('SNAP-1 the topics were not joined before the start read');
    else {
      rt.joinChat(); rt.joinW(); rt.joinS();   // landed before the read left
      soc.reading();
      soc.start();
      await tick(); await tick();
      later.splice(0).forEach((fn) => fn());
      await tick(); await tick();
      const reads = () => calls.map((c) => c.name).filter((x) => /^hr_(chat_recent|whispers_recent|social_poll|social_state|offer_view)$/.test(x));
      if (reads().length) fail('SNAP-1 the social side read again over the start read: ' + reads().join());
      if (!soc.chat.lines('global').some((l) => l.parts.map((p) => p.text || '').join('') === 'from the start read')) fail('SNAP-1 the start read\'s chat did not land');
      if (!soc.whispers.conversations().length) fail('SNAP-1 the start read\'s whisper did not open its conversation');
      if (soc.online.count !== 5) fail('SNAP-1 the start read\'s count did not land: ' + soc.online.count);
      /* a join after it: its catch-up, once */
      rt.joinChat();
      later.splice(0).forEach((fn) => fn());
      await tick(); await tick();
      if (reads().join() !== 'hr_chat_recent') fail('SNAP-1 a join after the start read asked ' + JSON.stringify(reads()) + ' (want its one catch-up)');
    }
  }
  return fails;
}

/* ── THE PAGE ── */
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
/* A control is pressed again only once its last press is answered (tests/_press.mjs): press-ack swallows a press on a busy one. */

/* The same hero in town: no hunt, no party. */
function inTown(e) {
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party', 'party_people']) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
  return e;
}

/* The fixture as the S1 server sends it: members carry their seat, and party_people names each seat's account. */
function env(seats = 2) {
  const e = clone(FIXTURE);
  e.party.members.forEach((m, i) => { m.seat = i; });
  e.party_people = [{ seat: 0, user: UID, slot: 0, name: 'Tyler' }, { seat: 1, user: OTHER, slot: 0, name: 'Mira' }];
  /* CW-8: a full party (Brannoc and Fingerguns take seats 2 and 3, other accounts) */
  for (let i = e.party.members.length; i < seats; i++) {
    const name = ['Brannoc', 'Fingerguns'][i - 2];
    e.party.members.push(Object.assign({}, e.party.members[1], { unit: i + 1, seat: i, name }));
    e.party_people.push({ seat: i, user: OTHER.slice(0, -1) + i, slot: 0, name });
  }
  return e;
}

async function stub(page, s) {
  /* CHAT STARTS SMALL on a new account (8b.4, lane/ux-first-screen-2): the page rules below play a player who has opened Chat before, its pick
     on in the residue; `s.fresh` plays a new account (CW-12), whose Chat is its small form until the player opens it */
  if (!s.fresh && !s.residue) s.residue = { chatOpen: { on: true, at: 1 } };
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* The residue the page put comes back in the envelope (CW-7: a size survives a reload). */
    const kept = () => ({ client_state: Object.assign({}, FIXTURE.client_state, s.residue) });
    if (name === 'hr_put_client_states') { s.residue = Object.assign({}, s.residue, ...Object.values(body.p_puts || {})); return json({ ok: true }); }
    /* `s.hunt`: the ground they stand in, where the fixture's Mill Cellar would show no tip (its tips speak at its doors alone, 2026-12-25) */
    const at = (e) => { if (s.hunt) { e.hunt.hunt_id = e.state.active_id = s.hunt; } return e; };
    const now = () => (s.town ? inTown(env(s.seats)) : at(env(s.seats)));
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => Object.assign(now(), kept(), { version: ++s.version }))({ p_slot: slot })));
    if (name === 'hr_load') return json(Object.assign(now(), kept(), { version: ++s.version }));
    if (name === 'hr-accrue') return json(Object.assign({ accrued: true }, now(), kept(), { version: ++s.version }));
    if (name === 'hr_chat_recent') return json({ ok: true, party: null, clan: CLAN, lines: s.recent || [row({ body: 'welcome back', created_at: '2026-10-18T08:00:00Z' })] });
    if (name === 'hr_town_sinks_view') return json({ ok: true, hunting: false, level: 12, powder: { n: 0, per_day: 5, price: 2000, seconds: 30, book_s: 300, booked_s: 0, last: null }, round: { n: 0, per_day: 3, price: 5000, seconds: 45, book_s: 180, booked_s: 0, last: null },
      crier: { n: s.cried || 0, per_day: 5, price: (s.cried || 0) ? 2000 : 1000, min_level: 1, max_letters: 120, gap_s: 30, wait_s: 0, on: true, last_line: s.lastCry || null } });
    if (name === 'hr_crier_send') {
      (s.cries = s.cries || []).push(body);
      if (/www\./.test(body.p_body)) return json({ ok: false, error: 'crier_link' });
      s.cried = (s.cried || 0) + 1; s.lastCry = body.p_body;
      return json({ ok: true, price: body.p_price, n: s.cried, per_day: 5, line: row({ from_id: UID, from_name: 'Quill', body: body.p_body, crier: true }) });
    }
    if (name === 'hr_chat_send') return json({ ok: true, line: row({ from_id: UID, from_name: 'Quill', body: body.p_body, from_weapon: 'staff', from_role: 'healer' }) });
    if (name === 'hr_social_state' || name === 'hr_social_poll') return json(Object.assign({ online: 3, online_players: 1, online_by: { hunting: 1, tower: 0, gathering: 0, crafting: 0, training: 0, hearth: 0, town: 2 } },
      s.social || { ok: true, friends: [], incoming: [], outgoing: [], blocks: [] }));
    if (name === 'hr_friend_request' && s.ask) return json(s.ask);
    if (name === 'hr_block_set' && s.block) return json(s.block);
    if (name === 'hr_whispers_recent') return json({ ok: true, lines: s.waiting || [] });
    if (name === 'hr_whispers_with') return json(s.talk ? s.talk(body) : { ok: true, lines: [], more: false });
    /* WH-NAME: the server finds a hero by name (hr_social_target); "Nobody" is nobody */
    if (name === 'hr_whisper_send' && !/^[0-9a-f-]{36}$/.test(body.p_target)) return json(String(body.p_target).toLowerCase() === 'maelis'
      ? { ok: true, line: { id: '00000000-0000-4000-8000-00000000f0a1', from_id: UID, from_name: 'Quill', from_slot: 0, to_id: 'aaaaaaaa-0000-4000-8000-0000000000c7', to_name: 'Maelis', body: body.p_body, created_at: new Date().toISOString() } }
      : { ok: false, error: 'no_player' });
    if (name === 'hr_inspect') return json({ ok: true, id: OTHER, name: 'Bramble', slot: 0, level: 34, weapon: 'sword', role: null, gear: [{ slot: 'weapon', item: 'bronze_sword' }] });
    return json({ ok: true });
  });
}

/* WH-6 BACK AFTER DAYS (1797-private-messages-kept.sql: a friend's words were out of reach after 24 hours). Eight friends wrote: each has a tab with its
   unread mark on it, all inside the window. One opened shows its newest lines; scrolled to its top it takes the page before, the line the player was
   reading stays where it is, and "New messages" shows for a new line alone. */
async function backAfterDays(browser, base, vp) {
  const fails = [], tag = vp.width + 'x' + vp.height;
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  try {
    const uid = (n) => 'cccccccc-0000-4000-8000-00000000000' + n, tab = 'w:' + uid(1);
    const said = (n, from, days) => ({ id: '00000000-0000-4000-8000-00000d00' + String(n).padStart(4, '0'), from_id: uid(from), from_name: 'Friend ' + from, from_slot: 0, from_level: 9, from_weapon: 'sword', from_role: null,
      to_id: UID, to_name: 'Quill', body: 'message ' + n, created_at: new Date(Date.now() - days * 86400000 + n * 1000).toISOString() });
    const all = Array.from({ length: 120 }, (_, i) => said(i + 1, 1, 3)), pages = [];
    const s = { calls: [], version: 1, waiting: [2, 3, 4, 5, 6, 7, 8].map((n) => said(200 + n, n, 3)).concat(all.slice(-5)),
      talk: (b) => { pages.push(b.p_before); const end = b.p_before ? all.findIndex((l) => l.id === b.p_before) : all.length, from = Math.max(0, end - 50); return { ok: true, lines: all.slice(from, end), more: from > 0 }; } };
    await stub(page, s);
    await page.goto(base + '/play.html', { waitUntil: 'load' });
    await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
    await page.fill('input[name=email]', 'qa@example.test');
    await page.fill('input[name=password]', 'not-a-real-password');
    await page.click('.auth-submit');
    await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
    await page.click('[data-app="play"][data-slot="0"]');
    await wait(page, () => document.querySelector('[data-hs-shell]'));
    if (!await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), null, 2000)) { await page.mouse.click(2, vp.height - 2); await page.keyboard.press('Enter'); }
    if (!await wait(page, () => document.querySelectorAll('[data-hs-win="chat"]:not(.is-leaving) .is-whisper').length >= 8, null, 4000)) { fails.push('WH-6 [' + tag + '] of eight friends who wrote, ' + await page.evaluate(() => document.querySelectorAll('[data-hs-win="chat"] .is-whisper').length) + ' have a tab'); return fails; }
    const tabs = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)').getBoundingClientRect();
      return Array.from(document.querySelectorAll('[data-hs-win="chat"] .is-whisper .ha-tab')).map((b) => { const q = b.getBoundingClientRect(); return [b.textContent, b.classList.contains('is-unread'), q.left >= w.left && q.right <= w.right + 1 && q.top >= w.top && q.bottom <= w.bottom]; }); });
    if (tabs.some(([, unread, inside]) => !unread || !inside)) fails.push('WH-6 [' + tag + '] a waiting friend\'s tab is not marked, or lies outside the window: ' + JSON.stringify(tabs));
    if (pages.length) fails.push('WH-6 [' + tag + '] ' + pages.length + ' conversations were read before one was opened');
    await page.click('[data-hs-win="chat"] .ha-tab[data-tab="' + tab + '"]');
    const log = (fn, arg) => page.evaluate(([src, a]) => new Function('l', 'a', 'return (' + src + ')(l, a)')(document.querySelector('[data-hs-win="chat"] .hc-log.is-talk.is-on'), a), [String(fn), arg]);
    if (!await wait(page, () => document.querySelectorAll('[data-hs-win="chat"] .hc-log.is-talk.is-on .hc-line').length === 50, null, 3000)) { fails.push('WH-6 [' + tag + '] the conversation opened holds ' + await log((l) => l.childElementCount) + ' lines, want its last 50'); return fails; }
    const end = await log((l) => [Math.round(l.scrollHeight - l.clientHeight - l.scrollTop), l.clientHeight]);
    if (end[0] > 2) fails.push('WH-6 [' + tag + '] the conversation opens ' + end[0] + ' px above its newest line');
    await log((l) => { l.scrollTop = 0; });
    const y = await log((l) => { const f = l.firstElementChild; f.id = 'held'; return Math.round(f.getBoundingClientRect().top); });
    /* a paint that lands between the scroll and its event puts a log back at its foot: a player scrolls on, and so does this */
    if (!await wait(page, () => { const l = document.querySelector('[data-hs-win="chat"] .hc-log.is-talk.is-on'); if (l.querySelectorAll('.hc-line').length === 100) return true; if (l.scrollTop > 40) l.scrollTop = 0; return false; }, null, 6000)) { fails.push('WH-6 [' + tag + '] scrolled to its top, the conversation holds ' + await log((l) => l.childElementCount) + ' lines, want 100'); return fails; }
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => [Math.round(document.getElementById('held').getBoundingClientRect().top), document.querySelector('[data-hs-win="chat"] .hc-pill').hidden, document.querySelectorAll('[data-hs-win="chat"] .hc-log.is-talk.is-on .hc-line').length]);
    if (Math.abs(after[0] - y) > 2 || after[1] !== true || after[2] !== 100) fails.push('WH-6 [' + tag + '] the line read stood at ' + y + ' and after the older page [place, "New messages" hidden, lines] is ' + JSON.stringify(after));
    await page.evaluate(([u, l]) => window.__hub.send('chat:inbox:' + u, { t: 'whisper', line: l }, 'whisper'), [UID, said(300, 1, 0)]);
    if (!await wait(page, () => !document.querySelector('[data-hs-win="chat"] .hc-pill').hidden, null, 2000)) fails.push('WH-6 [' + tag + '] a new line under a log scrolled up shows no "New messages"');
    return fails;
  } finally { await ctx.close(); }
}

/* WH-7 ...UNDER ?ui=iron, whose Chat opens on All, every room at once: the friends who wrote days ago keep their marks while All is on screen (their
   lines stand far up its log), and lose them as each tab is opened; a line said now is on screen, so it is read. Eight tabs leave the log room. */
async function waitingOnAll(browser, base) {
  const fails = [], ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage();
  try {
    const uid = (n) => 'cccccccc-0000-4000-8000-00000000000' + n;
    const said = (n, from, days) => ({ id: '00000000-0000-4000-8000-00000d00' + String(n).padStart(4, '0'), from_id: uid(from), from_name: 'Friend ' + from, from_slot: 0, from_level: 9, from_weapon: 'sword', from_role: null,
      to_id: UID, to_name: 'Quill', body: 'message ' + n, created_at: new Date(Date.now() - days * 86400000 + n * 1000).toISOString() });
    await stub(page, { calls: [], version: 1, waiting: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => said(n, n, 3)) });
    await page.goto(base + '/play.html?ui=iron', { waitUntil: 'load' });
    await page.fill('input[name=email]:visible', 'qa@example.test');
    await page.fill('input[name=password]:visible', 'not-a-real-password');
    await page.press('input[name=password]:visible', 'Enter');
    await page.click('[data-app="play"]:visible');
    await wait(page, () => document.querySelector('[data-hs-shell]'));
    await page.waitForTimeout(600);
    if (!await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), null, 2000)) await page.keyboard.press('Enter');
    const look = () => page.evaluate(() => { const w = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), l = w && w.querySelector('.hc-log.is-on'); return !l ? null
      : { on: w.querySelector('.ha-tab[aria-selected="true"]').getAttribute('data-tab'), waits: w.querySelectorAll('.is-whisper .ha-tab.is-unread').length, talks: w.querySelectorAll('.is-whisper').length, tabs: w.querySelector('.hc-tabs').clientHeight, log: l.clientHeight, line: l.lastElementChild ? l.lastElementChild.offsetHeight : 0 }; });
    if (!await wait(page, () => document.querySelectorAll('[data-hs-win="chat"] .is-whisper').length === 8, null, 5000)) { fails.push('WH-7 of eight friends who wrote the new Chat shows ' + JSON.stringify(await look())); return fails; }
    await page.waitForTimeout(700);
    const all = await look();
    if (all.on !== 'all' || all.waits !== 8) fails.push('WH-7 with All on screen ' + all.waits + ' of eight waiting friends keep their mark: ' + JSON.stringify(all));
    if (all.tabs > 84 || all.log < 60) fails.push('WH-7 eight conversations leave the log ' + all.log + ' px under ' + all.tabs + ' px of tabs');
    await page.locator('.hw-alert', { hasText: 'Friend 8' }).locator('.hw-alert-do').click({ timeout: 3000 }).catch(() => fails.push('WH-7 no alert names the last friend who wrote'));
    await page.waitForTimeout(500);
    const one = await look(), seen = await page.evaluate(() => { const b = document.querySelector('[data-hs-win="chat"] .ha-tab[aria-selected="true"]').getBoundingClientRect(), w = document.querySelector('[data-hs-win="chat"] .hc-tabs').getBoundingClientRect(); return b.top >= w.top - 1 && b.bottom <= w.bottom + 1; });
    if (one.on !== 'w:' + uid(8) || one.waits !== 7 || !seen) fails.push('WH-7 one opened reads ' + JSON.stringify(one) + (seen ? '' : ', its tab out of view'));
    await page.click('[data-hs-win="chat"] .ha-tab[data-tab="all"]');
    await page.evaluate(([u, l]) => window.__hub.send('chat:inbox:' + u, { t: 'whisper', line: l }, 'whisper'), [UID, said(20, 8, 0)]);
    if (!await wait(page, () => Array.from(document.querySelectorAll('[data-hs-win="chat"] .hc-log.is-on .hc-line')).some((x) => /message 20/.test(x.textContent)), null, 3000)) fails.push('WH-7 a line said now is not on All');
    await page.waitForTimeout(600);
    const now = await look();
    if (now.waits !== 7) fails.push('WH-7 a line said now, on All on screen, leaves ' + now.waits + ' unread, want the 7 waiting');
    return fails;
  } finally { await ctx.close(); }
}

/* CW-11 THE COMBAT TAB'S LINES COME FIRST (Tyler 2026-11-04 sent a miss's words to the log, and at the window's default size the
   nine filters and the empty input left it 0 px, on a phone one line): the log has room for at least 4 lines, a miss wears no cost
   color, and a filter folded away says it is off. The lines themselves are hunt-view-core LOG-4: a live view takes no server event here. */
async function combatTab(browser, base, vp) {
  const fails = [], tag = vp.width + 'x' + vp.height;
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  try {
    const s = { calls: [], version: 1 };
    await stub(page, s);
    await page.goto(base + '/play.html', { waitUntil: 'load' });
    await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
    await page.fill('input[name=email]', 'qa@example.test');
    await page.fill('input[name=password]', 'not-a-real-password');
    await page.click('.auth-submit');
    await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
    await page.click('[data-app="play"][data-slot="0"]');
    await wait(page, () => document.querySelector('[data-hs-shell]'));
    for (let i = 0; i < 5 && await page.evaluate(() => !!document.querySelector('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])')); i++) { await page.mouse.click(2, vp.height - 2); await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
    await page.mouse.click(2, vp.height - 2);
    await page.keyboard.press('Enter');
    if (!await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving) .ha-tab[data-tab="combat"]'), null, 3000)) { fails.push('CW-11 [' + tag + '] the chat did not open'); return fails; }
    await page.click('[data-hs-win="chat"]:not(.is-leaving) .ha-tab[data-tab="combat"]');
    await page.waitForTimeout(250);
    const box = () => page.evaluate(() => {
      const w = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)');
      const l = w.querySelector('.hc-log.is-combat');
      /* a line of each kind, measured in the real list and gone before the next paint */
      const probe = (c) => { const e = document.createElement('li'); e.className = 'hc-line ' + c; e.textContent = 'Giant Rat misses Tyler.'; l.appendChild(e); const v = { color: getComputedStyle(e).color, h: e.offsetHeight }; e.remove(); return v; };
      const quiet = probe('is-taken is-quiet'), hurt = probe('is-taken');
      return { h: w.querySelector('.hc-pane.is-combat').clientHeight - w.querySelector('.hc-filters').offsetHeight, line: hurt.h, tones: [quiet.color, hurt.color],
        input: w.querySelector('.hc-input').checkVisibility(), types: w.querySelector('.hc-types').checkVisibility(), said: w.querySelector('.hc-more summary').textContent };
    });
    const b = await box();
    if (!(b.line > 0 && b.h >= b.line * 4)) fails.push('CW-11 [' + tag + '] the Combat tab must show at least 4 lines: ' + JSON.stringify(b));
    if (b.input || b.types || b.said !== 'Filter') { fails.push('CW-11 [' + tag + '] the Combat tab holds no input, its filters folded: ' + JSON.stringify(b)); return fails; }
    if (b.tones[0] === b.tones[1]) fails.push('CW-11 [' + tag + '] a miss must not wear the color of damage taken: ' + JSON.stringify(b));
    await page.click('[data-hs-win="chat"]:not(.is-leaving) .hc-more summary');
    await page.click('[data-hs-win="chat"]:not(.is-leaving) input[data-type="xp"]');
    if (!await wait(page, () => /\(1 off\)$/.test(document.querySelector('.hc-more summary').textContent), null, 3000)) fails.push('CW-11 [' + tag + '] a filter that is off must say so on the fold: ' + JSON.stringify(await box()));
    const open = await box();
    if (!open.types) fails.push('CW-11 [' + tag + '] pressed, the filters must open: ' + JSON.stringify(open));
    return fails;
  } finally { await ctx.close(); }
}

/* every hero's residue of one burst rides one put (src/session/residue-put.js): what a put asked, merged */
const putOf = (c) => Object.assign({}, ...Object.values(c.body.p_puts || {}));

/* CW-12 CHAT STARTS SMALL, AND OPENS BY THE PLAYER'S PICK (Tyler 2026-10-22, lane/a-chat-opens: a new account found only "Players Online: —" in that
   corner; 02-architecture.md 8b.4, lane/ux-first-screen-2: full size it covered a quarter of the town with "No messages yet"). A new account's
   desktop screen comes up with Chat small (its plate of the last lines at the bottom left, no window); a press on the plate opens it at its home
   with the caret in its field, ONE pick (on), and the plate goes. A reload then comes up with Chat open at its home, the caret left in the World
   (B opens the bag, nothing typed); Enter gives its field the caret and leaves it open; its X closes it as ONE pick (off) and a reload keeps it
   small; Enter opens it again and the next reload has it open. A phone's screen comes up with no sheet and no plate. */
async function startOpen(browser, base) {
  const fails = [];
  const enter = async (page) => {
    await wait(page, () => document.querySelector('[data-hs-shell]') || document.querySelector('[data-app="play"][data-slot="0"]') || document.querySelector('form[data-auth="sign-in"]'));
    if (await page.$('form[data-auth="sign-in"]')) {
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelector('[data-hs-shell]') || document.querySelector('[data-app="play"][data-slot="0"]'));
    }
    if (!(await page.$('[data-hs-shell]'))) await page.click('[data-app="play"][data-slot="0"]', { timeout: 5000 }).catch(() => {});   /* the game may come up between the two: the next line judges */
    await wait(page, () => document.querySelector('[data-hs-shell]'));
    await page.waitForTimeout(600);
  };
  const look = (page) => page.evaluate(() => {
    const w = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), a = document.activeElement;
    return { open: !!w, home: !!w && w.classList.contains('is-home'), caret: !!a && !!a.closest && !!a.closest('[data-hs-win="chat"]'),
      field: a && a.classList ? a.classList.contains('hc-field') : false, typed: w ? w.querySelector('.hc-field').value : null,
      bag: !!document.querySelector('[data-hs-win="inventory"]:not(.is-leaving)') };
  });
  const picks = (s) => s.calls.filter((c) => c.name === 'hr_put_client_states' && putOf(c).chatOpen).map((c) => putOf(c).chatOpen.on);
  /* A pick's put leaves one debounce after the pick (CharacterSession.setResidue, SESSION_CONFIG.residueDebounceMs: one put per burst)
     and lands when the stub has answered it. A fixed sleep of exactly the debounce raced the page's own timer and lost on a busy runner
     (next run 44930255616: "opening Chat again put the picks [false]", the true still in flight). So: wait for the n-th pick, up to the
     debounce and 3 s more, then judge the list as it stands: a pick that never comes still reads short, and a stray one reads long here
     or at the next check. */
  const picksBy = async (page, s, n) => {
    const end = Date.now() + SESSION_CONFIG.residueDebounceMs + 3000;
    while (picks(s).length < n && Date.now() < end) await page.waitForTimeout(50);
    return picks(s);
  };
  for (const vp of [{ width: 1440, height: 900 }, { width: 844, height: 390 }]) {
    const tag = vp.width + 'x' + vp.height, phone = vp.height <= 540;
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    try {
      const s = { calls: [], version: 1, town: true, fresh: true };   // a new account's hero stands in town: in a hunt Chat waits for the player (CW-8d)
      await stub(page, s);
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await enter(page);
      const plate = () => page.evaluate(() => { const b = document.querySelector('[data-hs-widget="chat-peek"] .hs-peek'); return !!b && !b.hidden && b.getClientRects().length > 0 ? b.innerText : null; });
      const fresh = await look(page);
      if (phone) { if (fresh.open || (await plate()) !== null) fails.push('CW-12 [' + tag + '] a phone came up with the chat sheet or its plate over the World'); continue; }
      const small = await plate();
      if (fresh.open || small === null) { fails.push('CW-12 [' + tag + '] a new account came up with Chat ' + (fresh.open ? 'open, not small' : 'gone, its plate missing') + ': ' + JSON.stringify(fresh)); continue; }
      if (!/welcome back/.test(small)) fails.push('CW-12 [' + tag + '] Chat small does not say its last line: ' + JSON.stringify(small));
      /* the plate's press opens the window at its home, with the caret, as the player's ONE pick; the plate goes */
      await page.click('[data-hs-widget="chat-peek"] .hs-peek');
      if (!(await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving) .hc-field') === document.activeElement, null, 3000))) fails.push('CW-12 [' + tag + '] the plate\'s press did not open Chat with the caret');
      const pressed = await look(page);
      if (!pressed.home || (await plate()) !== null) fails.push('CW-12 [' + tag + '] opened from its plate, Chat is not at its home or the plate stayed: ' + JSON.stringify(pressed));
      const first = await picksBy(page, s, 1);
      if (JSON.stringify(first) !== '[true]') fails.push('CW-12 [' + tag + '] opening Chat from its plate put the picks ' + JSON.stringify(first) + ', not ONE on');
      await page.reload({ waitUntil: 'load' });
      await enter(page);
      const back = await look(page);
      if (!back.open || !back.home) { fails.push('CW-12 [' + tag + '] opened by the player, a reload did not bring Chat back at its home: ' + JSON.stringify(back)); continue; }
      if (back.caret) fails.push('CW-12 [' + tag + '] Chat open at start took the caret from the World');
      /* a slot's tip (or menu) opens up into Chat's column and rises over it (hunt.css: Chat at home is not a window the bar stays under) */
      const tip = await page.evaluate(async () => {
        const slot = document.querySelector('.hb-slot:not(.is-empty)');
        if (!slot) return null;
        slot.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 250));
        const t = document.querySelector('.hb-tip.is-on'), c = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)');
        const a = t && t.getBoundingClientRect(), b = c && c.getBoundingClientRect();
        const over = !!a && !!b && a.left + 8 < b.right && b.left + 8 < a.right && a.top + 8 < b.bottom && b.top + 8 < a.bottom;
        /* a tip takes no press (pointer-events: none), so it is made hit-testable for the one probe: the topmost box there is the one drawn on top */
        const pe = t ? t.style.pointerEvents : '';
        if (t) t.style.pointerEvents = 'auto';
        const at = over ? document.elementFromPoint(Math.max(a.left, b.left) + 4, Math.max(a.top, b.top) + 4) : null;
        if (t) t.style.pointerEvents = pe;
        slot.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
        return { over, onTop: !!at && !!at.closest('.hb-tip') };
      });
      if (!tip || !tip.over) fails.push('CW-12 [' + tag + '] CONTROL: no slot tip reaches Chat\'s column, so the bar\'s rise over it is unproved: ' + JSON.stringify(tip));
      else if (!tip.onTop) fails.push('CW-12 [' + tag + '] a slot\'s tip over Chat at its home lies under it');
      await page.keyboard.press('b');
      await page.waitForTimeout(300);
      const keys = await look(page);
      if (!keys.bag || keys.typed !== '') fails.push('CW-12 [' + tag + '] with Chat open at start B must open the bag, not type: ' + JSON.stringify(keys));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);
      /* Chat is part of the screen: Esc passes it by, so with only Chat open Esc still opens Settings, and closing Settings leaves Chat */
      await page.mouse.click(60, 120);   // the hedge: the gate, at the middle, opens Hunts
      await page.keyboard.press('Escape');
      const esc = await wait(page, () => document.querySelector('[data-hs-win="settings"]:not(.is-leaving)'), null, 3000);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      if (!esc || !(await look(page)).open || picks(s).length !== 1) fails.push('CW-12 [' + tag + '] Esc with only Chat open must open Settings and leave Chat (and its pick) alone: ' + JSON.stringify({ settings: esc, chat: (await look(page)).open, picks: picks(s) }));
      await page.mouse.click(60, 120);   // the hedge: the gate, at the middle, opens Hunts
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
      const typing = await look(page);
      if (!typing.open || !typing.field) { fails.push('CW-12 [' + tag + '] Enter on the open Chat must give its field the caret and leave it open: ' + JSON.stringify(typing)); continue; }
      await page.keyboard.press('Escape');
      await page.click('[data-hs-win="chat"] [data-hs-close="chat"]');
      if (!await wait(page, () => !document.querySelector('[data-hs-win="chat"]'), null, 3000)) fails.push('CW-12 [' + tag + '] its X did not close Chat');
      const shut = await picksBy(page, s, 2);
      if (JSON.stringify(shut) !== '[true,false]') fails.push('CW-12 [' + tag + '] closing Chat put the picks ' + JSON.stringify(shut) + ', not ONE off');
      await page.reload({ waitUntil: 'load' });
      await enter(page);
      if ((await look(page)).open || (await plate()) === null) fails.push('CW-12 [' + tag + '] after the player closed it a reload opened Chat again, or left no plate');
      await page.mouse.click(60, 120);   // the hedge: the gate, at the middle, opens Hunts
      await page.keyboard.press('Enter');
      if (!await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving) .hc-field') === document.activeElement, null, 3000)) fails.push('CW-12 [' + tag + '] Enter did not open Chat with the caret');
      const again = await picksBy(page, s, 3);
      if (JSON.stringify(again) !== '[true,false,true]') fails.push('CW-12 [' + tag + '] opening Chat again put the picks ' + JSON.stringify(again));
      s.recent = [row({ channel: 'system', from_id: null, from_name: 'Havora', from_level: null, from_weapon: null, body: 'Hearthrise: +25% Level XP until Saturday at 17:00 UTC', created_at: '2026-10-17T12:00:00Z' })];   // five hours on the stub's server clock
      await page.reload({ waitUntil: 'load' });
      await enter(page);
      if (!(await look(page)).open) fails.push('CW-12 [' + tag + '] opened again by the player, a reload did not bring Chat back');
      /* WN-3 on screen: the drawn notice counts down by the clock, and says it started once the end has passed */
      await page.click('[data-hs-win="chat"] .ha-tab[data-tab="system"]');
      const says = (re) => wait(page, (src) => new RegExp(src).test((document.querySelector('[data-hs-win="chat"] .hc-log.is-on .is-system .hc-body') || {}).textContent || ''), re, 4000);
      const later = (ms) => page.evaluate((add) => { for (const o of [Date, performance]) { const was = o.now.bind(o); o.now = () => was() + add; } }, ms);
      if (!(await says('^Hearthrise: \\+25% Level XP\\. Ends in (5h|4h 59m)\\.$'))) fails.push('WN-3 [' + tag + '] the event\'s notice does not say how long is left: ' + JSON.stringify(await page.$$eval('[data-hs-win="chat"] .hc-log.is-on .hc-line', (l) => l.map((e) => e.textContent))));
      await later(3600000);
      if (!(await says('Ends in (4h|3h 59m)\\.$'))) fails.push('WN-3 [' + tag + '] an hour later the drawn notice has not counted down');
      await later(5 * 3600000);
      if (!(await says('^Hearthrise started: \\+25% Level XP\\.$'))) fails.push('WN-3 [' + tag + '] past its end the drawn notice still counts');
    } finally { await ctx.close(); }
  }
  return fails;
}

/* CW-8d (see the head). */
async function asideInHunt(browser, base) {
  const fails = [];
  /* asked: QA pass 15, a four-seat party at 1366x768, Chat opened by the player in town (its X, then Enter) before the hunt. This fixture's panel
     has no leader's rows and its foot ("Supplies are paid per hero.", 2026-12-21) is one line, not two, so its column runs out of room 16 px
     lower than the game QA played: 752 px plays the cramped column QA met at 768 (the CONTROL below holds it under 160 px) */
  for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 1024, height: 768 }, { width: 1366, height: 752, asked: true }]) {
    const tag = vp.width + 'x' + vp.height;
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    try {
      const s = { calls: [], version: 1, seats: vp.asked ? 4 : 1, town: vp.width === 1440 || !!vp.asked };
      await stub(page, s);
      const enter = async () => {
        await wait(page, () => document.querySelector('[data-hs-shell]') || document.querySelector('[data-app="play"][data-slot="0"]') || document.querySelector('form[data-auth="sign-in"]'));
        if (await page.$('form[data-auth="sign-in"]')) {
          await page.fill('input[name=email]', 'qa@example.test');
          await page.fill('input[name=password]', 'not-a-real-password');
          await page.click('.auth-submit');
          await wait(page, () => document.querySelector('[data-hs-shell]') || document.querySelector('[data-app="play"][data-slot="0"]'));
        }
        if (!(await page.$('[data-hs-shell]'))) await page.click('[data-app="play"][data-slot="0"]', { timeout: 5000 }).catch(() => {});   /* the game may come up between the two: the next line judges */
        await wait(page, () => document.querySelector('[data-hs-shell]'));
        await page.waitForTimeout(700);
      };
      const look = () => page.evaluate(() => { const w = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), b = w && w.getBoundingClientRect(), sh = document.querySelector('[data-hs-shell]').getBoundingClientRect();
        return { hunt: !!document.querySelector('[data-hs-widget="party"]') && !!document.querySelector('.ht-bar [data-hs-act="leave"]:not([hidden])'), chat: !!w && b.width > 0, home: !!w && w.classList.contains('is-home') && Math.round(b.left - sh.left) === 12,
          settings: !!document.querySelector('[data-hs-win="settings"]:not(.is-leaving)') }; });
      const picks = () => s.calls.filter((c) => c.name === 'hr_put_client_states' && putOf(c).chatOpen).length;
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await enter();
      if (s.town) {
        /* the hunt starts on a screen that has Chat open: the player enters a ground, the next read is the hunt's */
        const t0 = await look();
        if (!t0.chat || !t0.home || t0.hunt) { fails.push('CW-8d [' + tag + '] CONTROL: in town Chat is not open at its home: ' + JSON.stringify(t0)); continue; }
        if (vp.asked) {
          await page.click('[data-hs-win="chat"] .hs-close');
          await page.waitForTimeout(300);
          await page.mouse.click(60, 120);   // the hedge: the gate, at the middle, opens Hunts
          await page.keyboard.press('Enter');
          await page.waitForTimeout(SESSION_CONFIG.residueDebounceMs + 200);
          if (!(await look()).chat) { fails.push('CW-8d [' + tag + '] CONTROL: Enter in town did not open Chat again'); continue; }
          await page.keyboard.press('Escape');   // its field's caret back to the window
          s.calls.length = 0;
        }
        await page.mouse.click(60, 120);   // the hedge: the gate, at the middle, opens Hunts
        await page.keyboard.press('h');
        await wait(page, () => document.querySelector('[data-hs-win="hunts"] .hw-hunt-enter'));
        await page.waitForTimeout(300);
        s.town = false;
        await page.click('[data-hs-win="hunts"] .hw-hunt-enter', { timeout: 3000 }).catch(() => null);
        await wait(page, () => document.querySelector('.ht-bar [data-hs-act="leave"]:not([hidden])'));
        await page.waitForTimeout(900);
        for (let i = 0; i < 4 && await page.evaluate(() => !!document.querySelector('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])')); i++) { await page.mouse.click(2, vp.height - 2); await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
      }
      const itself = await look();
      if (!itself.hunt) { fails.push('CW-8d [' + tag + '] CONTROL: no hunt on screen: ' + JSON.stringify(itself)); continue; }
      if (vp.asked) {
        const room = await page.evaluate(() => { const r = (id) => document.querySelector('[data-hs-widget="' + id + '"]').getBoundingClientRect(); return Math.round(r('action-bar').top - r('party').bottom - 24); });
        if (!(room < 160)) fails.push('CW-8d [' + tag + '] CONTROL: ' + room + ' px under the four-seat panel is room for Chat at home');
        if (itself.chat && !itself.home) fails.push('CW-8d [' + tag + '] the Chat opened in town stands out over the fight, past the four-seat panel');
      } else if (itself.chat) fails.push('CW-8d [' + tag + '] a Chat nobody opened stands over the hunt');
      if (picks()) fails.push('CW-8d [' + tag + '] stepping aside put the player\'s pick');
      await page.mouse.click(2, vp.height - 2);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      const asked = await look();
      if (!asked.chat) fails.push('CW-8d [' + tag + '] Enter did not open Chat in the hunt');
      await page.waitForTimeout(700);
      if (!(await look()).chat) fails.push('CW-8d [' + tag + '] the Chat the player opened did not stay');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      const shut = await look();
      if (shut.chat || shut.settings) fails.push('CW-8d [' + tag + '] Esc did not close the Chat Enter opened: ' + JSON.stringify(shut));
      await page.waitForTimeout(SESSION_CONFIG.residueDebounceMs + 200);
      if (picks()) fails.push('CW-8d [' + tag + '] opening and shutting Chat in a hunt put the pick that keeps it in town');
      s.town = true;
      await page.reload({ waitUntil: 'load' });
      await enter();
      const home = await look();
      if (home.hunt || !home.chat || !home.home) fails.push('CW-8d [' + tag + '] back in town Chat is not at its home: ' + JSON.stringify(home));
    } finally { await ctx.close(); }
  }
  return fails;
}

/* CW-8 at 1440x900: a party of four (its panel 448 px tall, top-left), the chat open at home. The chat overlaps
   no World widget, the panel is wholly on screen, and the panel's foot and last seat are what a press there hits. */
async function fullParty(browser, base, shots) {
  const fails = [];
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  try {
    /* CW-9: more lines than the chat shows (the newest last), so the log has a foot to open at */
    const s = { calls: [], version: 1, seats: 4, hunt: 'millrace_sewer', recent: Array.from({ length: 16 }, (_, i) => row({ body: 'line ' + (i + 1), created_at: new Date(Date.UTC(2026, 9, 18, 8, i)).toISOString() })) };
    await stub(page, s);
    await page.goto(base + '/play.html', { waitUntil: 'load' });
    await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
    await page.fill('input[name=email]', 'qa@example.test');
    await page.fill('input[name=password]', 'not-a-real-password');
    await page.click('.auth-submit');
    await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
    await page.click('[data-app="play"][data-slot="0"]');
    if (!await wait(page, () => document.querySelectorAll('[data-hs-widget="party"] .hp-m').length === 4)) { fails.push('CW-8 the four-seat party panel did not mount'); return fails; }
    /* CW-8b NEVER OVER THE FIGHT BY ITSELF (QA pass 9: the Chat open at start slid past the four-seat panel into the middle of the hunt):
       the Chat nobody opened in this hunt stands in its home column or not at all, never out in the World */
    /* (this fixture's panel has no leader's rows, so its column runs out of room at 740 px, not 900) */
    await page.waitForTimeout(700);
    await page.setViewportSize({ width: 1440, height: 740 });
    await page.waitForTimeout(900);
    const itself = await page.evaluate(() => {
      const w = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), sh = document.querySelector('[data-hs-shell]').getBoundingClientRect();
      const r = (id) => document.querySelector('[data-hs-widget="' + id + '"]').getBoundingClientRect();
      return { room: Math.round(r('action-bar').top - r('party').bottom - 24), left: w ? Math.round(w.getBoundingClientRect().left - sh.left) : null };
    });
    if (!(itself.room < 160)) fails.push('CW-8b CONTROL: ' + itself.room + ' px under the panel is room for Chat at home');
    if (itself.left !== null && itself.left !== 12) fails.push('CW-8b the Chat nobody opened in this hunt stands out in the World at x ' + itself.left + ', past the party panel');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(500);
    /* as CW-7 opens it: a press on the World's corner (nothing else focused, no window open), then Enter */
    for (let i = 0; i < 5 && await page.evaluate(() => !!document.querySelector('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])')); i++) { await page.mouse.click(2, 898); await page.keyboard.press('Escape'); await page.waitForTimeout(220); }
    await page.mouse.click(2, 898);
    await page.keyboard.press('Enter');
    if (!await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), null, 3000)) { fails.push('CW-8 Enter did not open the chat: ' + await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win]')).map((w) => w.getAttribute('data-hs-win') + '.' + w.className).join(' ') + ' focus ' + (document.activeElement && document.activeElement.tagName))); return fails; }
    await page.waitForTimeout(300);
    const got = await page.evaluate(() => {
      const box = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom }; };
      const chat = box(document.querySelector('[data-hs-win="chat"]')), sh = box(document.querySelector('[data-hs-shell]'));
      const hit = (q) => (q.r - q.l > 0 && q.b - q.t > 0 && q.l < chat.r && chat.l < q.r && q.t < chat.b && chat.t < q.b);
      const over = Array.from(document.querySelectorAll('[data-hs-hud="world"] [data-hs-widget]')).filter((e) => hit(box(e))).map((e) => e.getAttribute('data-hs-widget'));
      const panel = document.querySelector('[data-hs-widget="party"]'), p = box(panel);
      /* what a press on the panel's foot line and on its last seat lands on */
      const on = (el) => { const q = el && el.getBoundingClientRect(); const t = q && document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !!t && panel.contains(t); };
      const rows = panel.querySelectorAll('.hp-m');
      return { chat, panel: p, over, inside: p.l >= sh.l && p.t >= sh.t && p.r <= sh.r && p.b <= sh.b, foot: on(panel.querySelector('.hp-foot')), last: on(rows[rows.length - 1]) };
    });
    const r = (q) => [q.l, q.t, q.r, q.b].map(Math.round).join(',');
    if (got.over.length) fails.push('CW-8 the chat (' + r(got.chat) + ') lies over ' + got.over.join(', ') + ' (party ' + r(got.panel) + ')');
    if (!got.inside) fails.push('CW-8 the party panel is not wholly on screen: ' + r(got.panel));
    if (!got.foot || !got.last) fails.push('CW-8 a press on the party panel\'s ' + (!got.foot ? 'foot' : 'last seat') + ' does not reach the panel');
    /* CW-8c A CARD SHOWN SAYS SOMETHING (QA pass 9: "Depth 1 of 20", "Action bar" as titles over nothing): with no room for its words in
       this column (is-coach-tight) an open card is a strip under the hunt bar that shows its words, its presses in reach and no taller than three lines and a foot */
    /* the tips start folded in this fixture: the player presses the tab (Chat is open and asked for, so the column has no room) */
    const tab = await page.$('[data-hs-widget="hunt-topbar"] > .hs-pointer.is-min [data-hs-act="coach-open"]');
    if (tab) { await tab.click({ timeout: 3000 }).catch(() => fails.push('CW-8c a press on the folded tip did not land')); await page.waitForTimeout(500); }
    /* a Steam Deck's width: the analyzer stands under the hunt bar, beside the strip; 784 px high, not 800, as the panel's foot is one line (see CW-8d's
       1366x752): the column keeps under 120 px below the four-seat panel, so the card has no room in it (the CONTROL below) */
    await page.setViewportSize({ width: 1280, height: 784 });
    await page.waitForTimeout(900);
    const cards = await page.evaluate(() => {
      const host = document.querySelector('[data-hs-widget="hunt-topbar"]');
      return { tight: host.classList.contains('is-coach-tight'), open: Array.from(host.querySelectorAll(':scope > .hs-pointer:not(.is-min)')).map((p) => {
        const w = p.querySelector(':scope > .hs-coach-text');
        const at = (q) => { const e = p.querySelector(q), r = e && e.getBoundingClientRect(); return !r || (r.width > 0 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))); };
        return { id: p.getAttribute('data-tutorial'), shown: p.getClientRects().length > 0, says: !!w && !!w.textContent.trim() && w.getClientRects().length > 0 && w.offsetWidth >= 150,
          presses: at('.hs-coach-min') && at('.hs-coach-got') && at('.hs-coach-off'), h: p.offsetHeight,
          on: Array.from(document.querySelectorAll('[data-hs-hud="world"] [data-hs-widget]')).filter((e) => e !== host && e.offsetWidth).filter((e) => { const a = e.getBoundingClientRect(), b = p.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }).map((e) => e.getAttribute('data-hs-widget')) }; }) };
    });
    if (!cards.tight || !cards.open.length) fails.push('CW-8c CONTROL: no open coach card without room to read: ' + JSON.stringify(cards));
    for (const c of cards.open) if (!c.shown || !c.says || !c.presses || c.h > 130 || c.on.length) fails.push('CW-8c with no room in its column the coach card does not read as a strip: ' + JSON.stringify(c));
    const foot = await page.evaluate(() => { const l = document.querySelector('[data-hs-win="chat"] .hc-log.is-talk.is-on'); return l && { n: l.children.length, top: Math.round(l.scrollTop), ch: l.clientHeight, sh: l.scrollHeight }; });
    if (!foot || foot.n < 16 || foot.sh <= foot.ch || foot.top + foot.ch < foot.sh - 4) fails.push('CW-9 the open chat log is not at its newest line: ' + JSON.stringify(foot));
    if (shots) await page.screenshot({ path: join(shots, 'chat-party4-1440x900.png') });
  } finally {
    if (errors.length) fails.push('CW-8 console errors: ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  return fails;
}

/* A mutant needs ONE red rule: under stopAtFirst its run ends at the first (each mutant ran every page block; tests/_mutant-verdict.mjs
   stopAtFirstRed). The clean control and the plain run read every rule. */
async function pageRules(overrides, shots, { stopAtFirst = false } = {}) {
  const fails = [];
  if (stopAtFirst) stopAtFirstRed(fails);
  const { server, port } = await serve(overrides);
  const base = 'http://127.0.0.1:' + port;
  const browser = await leaseBrowser(chromium);
  try {
    for (const vp of [{ width: 1440, height: 900 }, { width: 922, height: 423 }]) {
      const tag = vp.width + 'x' + vp.height;
      const ctx = await browser.newContext({ viewport: vp });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      const s = { calls: [], version: 1, hunt: 'millrace_sewer' };
      await stub(page, s);
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
      await page.click('[data-app="play"][data-slot="0"]');
      await wait(page, () => document.querySelector('[data-hs-shell]'));
      // ON-2 (tracker r16): the counter shows the server's number, at 12 px or more, on screen and clear of every other
      // widget; on a phone it is off by default (the action bar spans that corner; HUD layout can show it).
      const phone = vp.height <= 540;
      if (phone) {
        await page.waitForTimeout(600);
        if (await page.evaluate(() => !!document.querySelector('[data-hs-widget="online"]'))) fails.push('ON-2 [' + tag + '] the counter shows by default on a phone, over the action bar');
      } else if (!await wait(page, () => { const n = document.querySelector('[data-hs-widget="online"] .hs-online-n'); return n && n.textContent === '1 Player Online'; }, null, 4000)) {
        fails.push('ON-2 [' + tag + '] the counter does not read the server\'s "1 Player Online": ' + JSON.stringify(await page.evaluate(() => { const n = document.querySelector('[data-hs-widget="online"]'); return n && n.textContent; })));
      } else {
        const box = await page.evaluate(() => {
          const el = document.querySelector('[data-hs-widget="online"]');
          const r = el.getBoundingClientRect();
          const hit = (q) => q.left < r.right && r.left < q.right && q.top < r.bottom && r.top < q.bottom;
          const over = Array.from(document.querySelectorAll('[data-hs-widget]')).filter((w) => w !== el && w.offsetWidth && hit(w.getBoundingClientRect())).map((w) => w.getAttribute('data-hs-widget'));
          return { px: parseFloat(getComputedStyle(el.querySelector('.hs-online-n')).fontSize), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, over };
        });
        if (!(box.px >= 12) || !box.inside || box.over.length) fails.push('ON-2 [' + tag + '] the counter is ' + JSON.stringify(box));
        // ON-4 (Tyler 2026-11-18): the server's lines show on hover AND on keyboard focus, in their order with a line at 0 left
        // out, at 12 px or more, inside the screen, on top of whatever stands there, and the counter's own box does not move;
        // with neither, none show.
        const shown = () => page.evaluate(() => {
          const el = document.querySelector('[data-hs-widget="online"]');
          const by = el.querySelector('.hs-online-by');
          const r = by.getBoundingClientRect(), b = el.getBoundingClientRect();
          const on = getComputedStyle(by).display !== 'none' && r.height > 0;
          const top = on && Array.from(by.children).every((c) => {
            const q = c.getBoundingClientRect();
            const hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
            return !!hit && (hit === c || c.contains(hit));
          });
          return { on, texts: Array.from(by.children).map((c) => c.textContent), top,
            inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
            px: on && by.firstElementChild ? parseFloat(getComputedStyle(by.firstElementChild).fontSize) : null,
            box: [b.left, b.top, b.width, b.height].map(Math.round) };
        });
        const rest = await shown();
        if (rest.on) fails.push('ON-4 [' + tag + '] the lines show with no hover or focus');
        await page.hover('[data-hs-widget="online"] .hs-online');
        const hov = await shown();
        if (shots) await page.screenshot({ path: join(shots, 'online-lines-' + tag + '.png') });
        await page.mouse.move(vp.width / 2, 40);
        await page.focus('[data-hs-widget="online"] .hs-online');
        const foc = await shown();
        await page.evaluate(() => document.activeElement && document.activeElement.blur());
        for (const [how, x] of [['hover', hov], ['focus', foc]]) {
          if (!x.on || JSON.stringify(x.texts) !== '["Heroes 3","Hunting 1","In Town 2"]' || !x.top || !x.inside || !(x.px >= 12)
              || JSON.stringify(x.box) !== JSON.stringify(rest.box)) {
            fails.push('ON-4 [' + tag + '] on ' + how + ' the lines read ' + JSON.stringify(x) + ' (box at rest ' + JSON.stringify(rest.box) + ')');
          }
        }
        // The widget itself, with the answer present and then failed: "6 Players Online" and its lines, then "— Players Online" and NO lines
        // (a failed answer never leaves the last lines up).
        const dash = await page.evaluate(async () => {
          const W = await import('/src/shell/widgets/online.js');
          const host = document.createElement('div');
          host.innerHTML = W.renderOnline();
          document.body.appendChild(host);
          const read = () => ({ n: host.querySelector('.hs-online-n').textContent, lines: Array.from(host.querySelector('.hs-online-by').children).map((c) => c.textContent) });
          const as = (count, by) => { W.renderOnline.patch(host, { doc: document, account: { social: { online: { count, by, shown: () => count } } } }); return read(); };
          const out = [as(null, null), as(6, { hunting: 3, tower: 0, gathering: 2, crafting: 0, training: 0, hearth: 0, town: 9 }), as(null, null)];
          host.remove();
          return out;
        });
        if (JSON.stringify(dash) !== JSON.stringify([{ n: '— Players Online', lines: [] }, { n: '6 Players Online', lines: ['Heroes 14', 'Hunting 3', 'Gathering 2', 'In Town 9'] }, { n: '— Players Online', lines: [] }])) {
          fails.push('ON-4 [' + tag + '] the widget with no answer, an answer, then a failed one reads ' + JSON.stringify(dash));
        }
      }
      if (shots) await page.screenshot({ path: join(shots, 'online-' + tag + '.png') });
      await page.keyboard.press('Enter');
      if (!await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving) .hc-log.is-talk.is-on li'))) { fails.push('CW-1 [' + tag + '] the chat did not open on Global with its history'); await ctx.close(); continue; }
      // CW-1
      /* The server's broadcast of a stored line (2026-12-26-chat-broadcast.sql): topic chat:global, event line. */
      const n = await page.evaluate(() => window.__hub.send('chat:global', { t: 'line', line: { id: '00000000-0000-4000-8000-00000000f001', channel: 'global',
        from_id: 'aaaaaaaa-0000-4000-8000-0000000000b1', from_name: 'Bramble', from_slot: 0, from_level: 34, from_weapon: 'shield', from_role: 'healer', from_title: 'the Wolfer',
        body: 'look [[item:bronze_sword]]', created_at: new Date(Date.UTC(2026, 9, 18, 9, 5)).toISOString() } }, 'line'));
      if (n !== 1) fails.push('CW-1 [' + tag + '] the page did not listen to Global (' + n + ' handlers took the line)');
      /* on the row itself, not a fixed 400 ms: a loaded runner paints it later (run 50126692628); a line never drawn still reads null */
      await page.waitForFunction(() => document.querySelector('[data-hs-win="chat"] .hc-log.is-talk.is-on li[data-key="00000000-0000-4000-8000-00000000f001"]'), null, { timeout: 8000 }).catch(() => {});
      const line = await page.evaluate(() => {
        const li = document.querySelector('[data-hs-win="chat"] .hc-log.is-talk.is-on li[data-key="00000000-0000-4000-8000-00000000f001"]');
        if (!li) return null;
        return { time: li.querySelector('.hc-time').textContent, name: li.querySelector('.hc-name').textContent, cls: li.querySelector('.hc-name').className,
          title: li.querySelector('.hc-title') && li.querySelector('.hc-title').textContent,
          tag: li.querySelector('.hc-tag') && li.querySelector('.hc-tag').textContent, glyph: !!li.querySelector('.hc-role svg'),
          link: li.querySelector('.hc-link') && li.querySelector('.hc-link').textContent, last: li === li.parentElement.lastElementChild,
          body: getComputedStyle(li.querySelector('.hc-body')).display };
      });
      const hhmm = await page.evaluate(() => { const d = new Date(Date.UTC(2026, 9, 18, 9, 5)); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); });
      if (!line || line.time !== hhmm || line.name !== 'Bramble' || line.title !== 'the Wolfer' || !/is-tank/.test(line.cls) || !/\[34/.test(line.tag || '') || !line.glyph
        || line.link !== '[Bronze Sword]' || !line.last || line.body !== 'inline') fails.push('CW-1 [' + tag + '] the line reads ' + JSON.stringify(line));
      // CW-HAVORA: the Havora window (the sinks' tests have no browser): the real CSS and markup, a pane taller than the window. The day's line and the answer to a press stand whole at
      // the window's foot wherever the pane is scrolled to, and the pane's end is reachable above them, so nothing is cut off at the foot. tests/town-shows.mjs reads its wording.
      const fit = await page.evaluate(async () => {
        const { renderHavora } = await import(new URL('src/shell/windows/havora/index.js', location.href).href);
        const win = document.createElement('div');
        win.className = 'hs-win';
        win.style.cssText = 'right: 12px; width: 420px; max-height: 340px;';
        win.innerHTML = '<div class="hs-win-body">' + renderHavora({}) + '</div>';
        document.querySelector('.hs-layer').appendChild(win);
        const body = win.querySelector('.hs-win-body');
        const pane = win.querySelector('[data-pane="hearth"]');
        pane.classList.add('is-on');
        const tall = document.createElement('div');
        tall.style.height = '600px';
        pane.appendChild(tall);
        const day = win.querySelector('.hv-count[data-of="hearth"]');
        day.classList.add('is-on');
        day.textContent = '0 of 5 powders today from this account. More after midnight UTC.';
        const said = win.querySelector('.hh-intent-msg');
        said.textContent = 'Paid 2,000 gp. Your hero heads for the fire.';
        const whole = (el) => { const r = el.getBoundingClientRect(), b = body.getBoundingClientRect(); return r.height > 0 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5; };
        const flush = () => Math.abs(win.querySelector('.hv-foot').getBoundingClientRect().bottom - body.getBoundingClientRect().bottom) <= 1;
        const at = { scrolls: body.scrollHeight > body.clientHeight, day: whole(day), said: whole(said), flush: flush() };
        body.scrollTop = body.scrollHeight;
        Object.assign(at, { dayEnd: whole(day), saidEnd: whole(said), reach: tall.getBoundingClientRect().bottom <= win.querySelector('.hv-foot').getBoundingClientRect().top + 0.5 });
        win.remove();
        return at;
      });
      if (!fit.scrolls || !fit.day || !fit.said || !fit.flush || !fit.dayEnd || !fit.saidEnd || !fit.reach) fails.push('CW-HAVORA [' + tag + '] the window cuts something off at its foot: ' + JSON.stringify(fit));
      // CW-HAVORA-GIFT (v0.2.97 gate): the Works tab with a 500 gp purse, patched by works.js itself, in the Havora window as tall as 1366x768 allows (its body 381 px): the
      // custom gift's field and Give keep their height and read above the window's foot at the top of the pane (a purse line under the gifts pushed them under it); with
      // the purse line showing (900 gp, a project 800 gp from done) they keep their height too, and the body scrolls to them.
      if (vp.width >= 1366) {
        const gift = await page.evaluate(async () => {
          const { renderHavora } = await import(new URL('src/shell/windows/havora/index.js', location.href).href);
          const { patchWorks } = await import(new URL('src/shell/windows/havora/works.js', location.href).href);
          const view = { ok: true, project: 'weighhouse', name: 'The Weighhouse Hall', total: 0, goal: 1000000, left: 1000000, stage: 0, stage_at: [0, 100000, 300000, 600000, 1000000], finished: false,
            min_gift: 100, per_day: 25000, given_today: 0, left_today: 25000, max_gift: 25000, last_gift: null, gold: 0, place: null, plaque: [] };
          const one = async (purse, more) => {
            const win = document.createElement('div');
            win.className = 'hs-win';
            win.style.cssText = 'right: 12px; width: 420px; max-height: 381px;';
            win.innerHTML = '<div class="hs-win-body">' + renderHavora({}) + '</div>';
            /* a layer of its own: the shell repaints [data-hs-layer] on any window or size change and drops what it did not place, and this
               read is awaited (a repaint inside the wait measured a detached window; .hs-layer is the only rule the layer carries) */
            const layer = document.createElement('div');
            layer.className = 'hs-layer';
            document.querySelector('[data-hs-shell]').appendChild(layer).appendChild(win);
            const pane = win.querySelector('[data-pane="works"]');
            pane.classList.add('is-on');
            win.querySelector('.hv-count[data-of="works"]').classList.add('is-on');
            const cs = { slot: 0, status: 'open', load: async () => {}, read: (k) => (k === 'state' ? { gold: purse, gold_v: 1 } : undefined) };
            const ctx = { character: cs, account: { server: { rpc: async () => ({ ok: true, body: Object.assign({}, view, more) }) } }, now: () => 1000, refresh: () => {} };
            /* patch until the read has landed (a loaded box answers late), as the window's own re-patch does */
            const max = win.querySelector('.hv-works-max');
            patchWorks(pane, ctx);
            for (let i = 0; i < 150 && !max.textContent; i++) { await new Promise((r) => setTimeout(r, 20)); patchWorks(pane, ctx); }
            const r = (s) => win.querySelector(s).getBoundingClientRect();
            const field = r('.hv-works-amount'), give = r('[data-hs-act="works-typed"]'), foot = r('.hv-foot'), body = win.querySelector('.hs-win-body');
            const out = { read: max.textContent, why: win.querySelector('.hv-works-why').textContent, field: Math.round(field.height), give: Math.round(give.height),
              reads: field.top + field.height / 2 < foot.top && give.top + give.height / 2 < foot.top, scrolls: body.scrollHeight > body.clientHeight };
            layer.remove();
            return out;
          };
          return { poor: await one(500, {}), near: await one(900, { left: 800, max_gift: 800 }) };
        });
        if (gift.poor.read !== 'Donate All 500 gp' || gift.near.read !== 'Donate 800 gp to Complete') fails.push('CW-HAVORA-GIFT [' + tag + '] CONTROL: the Works read never landed: ' + JSON.stringify(gift));
        /* with 500 gp the last button already says it ("Give all 500 gp"): no purse line under the gifts, the line that pushed them under the foot */
        else if (gift.poor.why) fails.push('CW-HAVORA-GIFT [' + tag + '] with 500 gp a purse line says again what the last button says: ' + JSON.stringify(gift.poor));
        else if (gift.poor.field < 30 || gift.poor.give < 30 || !gift.poor.reads) fails.push('CW-HAVORA-GIFT [' + tag + '] with 500 gp the custom gift does not read above the foot: ' + JSON.stringify(gift.poor));
        if (!gift.near.why || gift.near.field < 30 || gift.near.give < 30 || !gift.near.scrolls) fails.push('CW-HAVORA-GIFT [' + tag + '] with the purse line the custom gift loses its height: ' + JSON.stringify(gift.near));
      }
      // CW-CRIER: the Town Crier on the Global tab: the server's price on the button, a refusal in the Crier's words, a paid line that can't be missed
      const crierBtn = await page.$('[data-hs-win="chat"] .hc-crier-open');
      if (!crierBtn || !(await crierBtn.isVisible())) fails.push('CW-CRIER [' + tag + '] no Town Crier button on Global');
      else {
        await crierBtn.click();
        if (!await wait(page, () => /Cry it: 1,000 gp/.test((document.querySelector('[data-hs-win="chat"] .hc-cry') || {}).textContent || ''))) fails.push('CW-CRIER [' + tag + '] the button does not read the server\'s price');
        /* the Crier's gold is asked about once (QA pass 12; tests/confirm-press.mjs CP-GOLD): the second press, no double-click, is the answer */
        const cry = async () => { await page.click('[data-hs-win="chat"] .hc-cry'); await page.waitForTimeout(650); await page.click('[data-hs-win="chat"] .hc-cry'); };
        await page.fill('.hc-field', 'see www.example.test');
        await cry();
        if (!await wait(page, () => /Web addresses aren't allowed\. You weren't charged\./.test((document.querySelector('[data-hs-win="chat"] .hc-crier-msg') || {}).textContent || ''))) fails.push('CW-CRIER [' + tag + '] a refused line says nothing');
        if ((await page.$$('[data-hs-win="chat"] .hc-line.is-crier')).length) fails.push('CW-CRIER [' + tag + '] a refused line was drawn');
        if (!await answered(page, '[data-hs-win="chat"] .hc-cry')) fails.push('CW-CRIER [' + tag + '] the Cry button stayed busy after its refusal');
        await page.fill('.hc-field', 'selling rat tails');
        await cry();
        if (!await wait(page, () => Array.from(document.querySelectorAll('[data-hs-win="chat"] .hc-line.is-crier')).some((l) => /selling rat tails/.test(l.textContent)))) fails.push('CW-CRIER [' + tag + '] a paid line draws plain');
        /* the server's yes takes the line out of the field (src/social/chat-store.js cry), as a sent line does */
        if (!await wait(page, () => document.querySelector('.hc-field').value === '')) fails.push('CW-CRIER [' + tag + '] a paid line stays in the field: ' + JSON.stringify(await page.inputValue('.hc-field')));
        /* at a glance: its own band, the Crier's mark at its head, a heavier name; a plain line has none of them; nothing under the text floor */
        const look = await page.evaluate(() => {
          const lines = Array.from(document.querySelectorAll('[data-hs-win="chat"] .hc-log.is-on .hc-line'));
          const paid = lines.find((l) => l.classList.contains('is-crier')), plain = lines.find((l) => !l.classList.contains('is-crier') && !l.classList.contains('is-system'));
          const mark = paid && paid.querySelector('.hc-crier-mark'), css = (e) => getComputedStyle(e);
          return paid && { mark: mark && mark.textContent, markFirst: !!mark && paid.firstElementChild === mark, markPx: mark && parseFloat(css(mark).fontSize), band: css(paid).backgroundColor, name: Number(css(paid.querySelector('.hc-name')).fontWeight),
            plain: plain && { band: css(plain).backgroundColor, mark: !!plain.querySelector('.hc-crier-mark'), name: Number(css(plain.querySelector('.hc-name')).fontWeight) } };
        });
        if (!look || look.mark !== 'Crier' || !look.markFirst || !(look.markPx >= 12)) fails.push('CW-CRIER [' + tag + '] a paid line has no mark at its head: ' + JSON.stringify(look));
        else if (/^rgba\(0, 0, 0, 0\)$|transparent/.test(look.band) || (look.plain && (look.plain.band === look.band || look.plain.mark || look.plain.name >= look.name))) fails.push('CW-CRIER [' + tag + '] a paid line reads like a plain one: ' + JSON.stringify(look));
        const sent = s.cries || [];
        if (sent.length !== 2 || sent[1].p_price !== 1000 || sent[1].p_body !== 'selling rat tails' || sent[1].p_idem === sent[0].p_idem || !sent[1].p_idem) fails.push('CW-CRIER [' + tag + '] the rpc was ' + JSON.stringify(sent));
        /* ...past the fixture's 1,200 gp purse, so it reads its need, off (QA pass 16: a price the purse can't pay is never offered) */
        if (!await wait(page, () => /^Need 2,000 gp$/.test((document.querySelector('[data-hs-win="chat"] .hc-cry') || {}).textContent || ''))) fails.push('CW-CRIER [' + tag + '] the button did not re-read the next price');
        if (!await wait(page, () => /Again: selling rat tails/.test((document.querySelector('[data-hs-win="chat"] .hc-again') || {}).textContent || ''))) fails.push('CW-CRIER [' + tag + '] the last line is not one press away');
        /* the bar never eats the log: the paid line itself stays on screen with the bar open */
        const seen = await page.evaluate(() => { const l = document.querySelector('[data-hs-win="chat"] .hc-log.is-on'); return l ? l.getBoundingClientRect().height : 0; });
        if (seen < 44) fails.push('CW-CRIER [' + tag + '] with the bar open the log is ' + seen + ' px tall');
        await crierBtn.click();
      }
      // CW-2
      /* a clan mate's line arrives in this account's own inbox (1041-social-clans.sql hr_chat_broadcast) */
      await page.evaluate((clan) => window.__hub.send('chat:inbox:11111111-2222-3333-4444-555555555555', { t: 'line', line: { id: '00000000-0000-4000-8000-00000000f002', channel: clan,
        from_id: 'aaaaaaaa-0000-4000-8000-0000000000b1', from_name: 'Bramble', from_slot: 0, from_level: 34, from_weapon: 'shield', from_role: null,
        body: 'down here', created_at: new Date().toISOString() } }, 'line'), CLAN);
      const dot = await wait(page, () => { const b = document.querySelector('[data-hs-win="chat"] [data-tab="clan"]'); return b && b.classList.contains('is-unread'); }, null, 2000);
      if (!dot) fails.push('CW-2 [' + tag + '] no unread dot on Clan');
      if (await page.evaluate(() => !!document.querySelector('[data-hs-win="chat"] [data-tab="local"]'))) fails.push('CW-2 [' + tag + '] a Local tab is drawn');
      await page.click('[data-hs-win="chat"] [data-tab="clan"]');
      await page.waitForTimeout(400);
      if (await page.evaluate(() => { const b = document.querySelector('[data-hs-win="chat"] .hc-crier-open'); return !!b && !b.hidden; })) fails.push('CW-CRIER [' + tag + '] the Town Crier button shows off Global');
      if (await page.evaluate(() => document.querySelector('[data-hs-win="chat"] [data-tab="clan"]').classList.contains('is-unread'))) fails.push('CW-2 [' + tag + '] the dot stayed on the tab on screen');
      const place = await page.evaluate(() => document.querySelector('.hc-field').placeholder);
      if (!/clan/.test(place)) fails.push('CW-2 [' + tag + '] Clan\'s field says "' + place + '"');
      await page.click('[data-hs-win="chat"] [data-tab="global"]');
      if (shots) await page.screenshot({ path: join(shots, 'chat-' + tag + '.png') });
      // WH-NAME (QA pass 14: "/w Maelis" read "Player not found" while she was online, and the note stood after her whisper came): a name no
      // conversation or friend holds goes to the server AS A NAME; its answer opens her tab; a name the server does not know says so, and
      // the note goes once a conversation with that name exists
      const msg = () => page.evaluate(() => (document.querySelector('[data-hs-win="chat"] .hc-msg') || {}).textContent || '');
      const w0 = s.calls.length;
      await page.fill('.hc-field', '/w Nobody are you there');
      await page.press('.hc-field', 'Enter');
      if (!await wait(page, () => /No player by that name/.test((document.querySelector('[data-hs-win="chat"] .hc-msg') || {}).textContent || ''), null, 3000)) fails.push('WH-NAME [' + tag + '] an unknown name says ' + JSON.stringify(await msg()));
      const asked = s.calls.slice(w0).filter((c) => c.name === 'hr_whisper_send').map((c) => c.body.p_target);
      if (asked.join() !== 'Nobody are,Nobody') fails.push('WH-NAME [' + tag + '] "/w Nobody are you there" asked the server for ' + JSON.stringify(asked) + ', want the two-word name, then the first word');
      await page.evaluate((uid) => window.__hub.send('chat:inbox:' + uid, { t: 'whisper', line: { id: '00000000-0000-4000-8000-00000000f0b' + Math.floor(Math.random() * 9), from_id: 'aaaaaaaa-0000-4000-8000-0000000000c8',
        from_name: 'Nobody', from_slot: 0, from_level: 3, from_weapon: 'sword', from_role: null, to_id: uid, to_name: 'Quill', body: 'here now', created_at: new Date().toISOString() } }, 'whisper'), UID);
      if (!await wait(page, () => !(document.querySelector('[data-hs-win="chat"] .hc-msg') || {}).textContent, null, 3000)) fails.push('WH-NAME [' + tag + '] her whisper came and the note still says ' + JSON.stringify(await msg()));
      await page.click('[data-hs-win="chat"] [data-tab="global"]');
      /* Enter, and typing on before the answer: the line goes and the rest stays, a whisper's as a channel's */
      const typeOn = async (line) => { await page.fill('.hc-field', line); await page.evaluate(() => { const f = document.querySelector('.hc-field');
        f.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); f.value += ' more'; f.dispatchEvent(new Event('input', { bubbles: true })); }); };
      const stays = async (what) => { if (!await wait(page, () => document.querySelector('.hc-field').value === 'more', null, 3000)) fails.push('WH-NAME [' + tag + '] typed after ' + what + ' went, the field holds ' + JSON.stringify(await page.inputValue('.hc-field'))); };
      await typeOn('anyone for the Cellar');
      await stays('a line');
      await typeOn('/w maelis hello');
      await stays('a whisper');
      if (!await wait(page, () => { const b = document.querySelector('[data-hs-win="chat"] [data-tab="w:aaaaaaaa-0000-4000-8000-0000000000c7"]'); return !!b && /Maelis/.test(b.textContent) && b.getAttribute('aria-selected') === 'true'; }, null, 3000))
        fails.push('WH-NAME [' + tag + '] "/w maelis" opened no Maelis tab: ' + JSON.stringify([await msg(), await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="chat"] [data-tab]')).map((b) => b.getAttribute('data-tab') + ':' + b.textContent))]));
      await page.click('[data-hs-win="chat"] [data-tab="global"]');
      // CW-3
      /* CW-3 starts from an empty field whatever an earlier case left in it (CW-CRIER above asserts its own yes empties it) */
      await page.fill('.hc-field', '');
      await page.evaluate(() => { window.__keys = []; document.addEventListener('keydown', (e) => window.__keys.push({ k: e.key, field: !!(e.target.closest && e.target.closest('input')) })); });
      await page.click('.hc-field');
      await page.keyboard.type('wasd');
      const typed = await page.evaluate(() => ({ v: document.querySelector('.hc-field').value, keys: window.__keys.slice() }));
      /* Focus-based: each key reaches the page FROM the field (the World ignores keys typed into a field), none is swallowed. */
      if (typed.v !== 'wasd' || typed.keys.filter((k) => k.field).length !== 4 || typed.keys.some((k) => !k.field)) fails.push('CW-3 [' + tag + '] typing reached the page outside the field: ' + JSON.stringify(typed));
      const before = s.calls.filter((c) => c.name === 'hr_chat_send').length;
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      const sends = s.calls.filter((c) => c.name === 'hr_chat_send').slice(before);
      if (sends.length !== 1 || Object.keys(sends[0].body).sort().join(',') !== 'p_body,p_idem,p_kind,p_slot' || sends[0].body.p_body !== 'wasd') fails.push('CW-3 [' + tag + '] Enter sent ' + JSON.stringify(sends.map((c) => c.body)));
      await page.keyboard.press('Escape');
      await page.evaluate(() => { window.__keys = []; });
      await page.keyboard.press('w');
      const blurred = await page.evaluate(() => ({ active: document.activeElement && document.activeElement.className, keys: window.__keys.slice() }));
      if (/hc-field/.test(blurred.active || '') || !blurred.keys.some((k) => k.k === 'w' && !k.field)) fails.push('CW-3 [' + tag + '] after Esc, W did not reach the page: ' + JSON.stringify(blurred));
      // CW-5: right-click on the World's canvas — a party member (Mira, stamped from party_people: no Invite to party, she is
      // already in it, 2026-10-20), a monster, the ground
      const scan = await page.evaluate(() => {
        const cv = document.querySelector('.world-canvas');
        if (!cv) return null;
        const r = cv.getBoundingClientRect();
        const seen = {};
        let ground = 0;
        for (let y = r.top + 6; y < r.bottom; y += 10) for (let x = r.left + 6; x < r.right; x += 10) {
          cv.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
          const m = document.querySelector('.hw-menu.is-on');
          if (!m) { ground++; continue; }
          const title = m.querySelector('.hw-menu-title').textContent;
          seen[title] = Array.from(m.querySelectorAll('.hw-mi')).map((b) => b.textContent).join('|');
          document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        }
        return { seen, ground };
      });
      if (!scan) fails.push('CW-5 [' + tag + '] no world canvas');
      else {
        if (scan.seen.Mira !== 'Inspect|Message|Add friend|Block|Report') fails.push('CW-5 [' + tag + '] right-click on Mira gave ' + JSON.stringify(scan.seen));
        const looks = Object.entries(scan.seen).filter(([, v]) => v === 'Look');
        if (!looks.length) fails.push('CW-5 [' + tag + '] no monster answered Look: ' + JSON.stringify(scan.seen));
        if (!scan.ground) fails.push('CW-5 [' + tag + '] every point opened a menu (the ground must open nothing)');
        if (scan.seen.Tyler) fails.push('CW-5 [' + tag + '] the viewed hero opened a player menu on itself: ' + scan.seen.Tyler);
      }
      // CW-6: with the bag open, a right-click menu outside it stays (the bag's display tick closed every menu)
      if (!phone) {
        await page.keyboard.press('b');
        if (!await wait(page, () => document.querySelector('[data-hs-win="inventory"]:not(.is-leaving) .hw-inv'), null, 3000)) fails.push('CW-6 [' + tag + '] B did not open the Inventory');
        const nb = await page.$('[data-hs-win="chat"] .hc-log.is-talk.is-on .hc-name[data-hs-player-id]');
        if (!nb) fails.push('CW-6 [' + tag + '] no name to right-click beside the bag');
        else {
          await nb.click({ button: 'right' });
          await page.waitForTimeout(900);
          /* Esc is pressed for the MENU only: with no menu up it closes the newest window (window-manager onEscape),
             and the chat closed there left every later step without its window. */
          if (!await page.evaluate(() => !!document.querySelector('.hw-menu.is-on'))) fails.push('CW-6 [' + tag + '] the menu opened outside the bag closed by itself');
          else {
            await page.keyboard.press('Escape');
            if (await page.evaluate(() => !!document.querySelector('.hw-menu.is-on'))) fails.push('CW-6 [' + tag + '] Esc did not close the menu');
            /* QA pass 5: a menu that lost the focus (a right-click on a character tab) is closed by Esc first, never Esc's window (Settings) */
            await nb.click({ button: 'right' });
            await page.waitForTimeout(300);
            await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
            await page.keyboard.press('Escape');
            await page.waitForTimeout(200);
            const after = await page.evaluate(() => ({ menu: !!document.querySelector('.hw-menu.is-on'), settings: !!document.querySelector('[data-hs-win="settings"]:not(.is-leaving)') }));
            if (after.menu || after.settings) fails.push('CW-6 [' + tag + '] Esc with the menu up but unfocused read ' + JSON.stringify(after));
          }
        }
        await page.mouse.click(2, vp.height - 2);
        await page.keyboard.press('b');
        await page.waitForTimeout(300);
      }
      // CW-10 (2027-01-17): a line already drawn takes the server's current name at the next read (hr_chat_row
      // renders the hero's current name; the catch-up after a re-join reads it), and its menu target with it.
      /* A step whose window a mutant (or a real break) closed is a RECORDED fail naming what is open, never a
         30 s click timeout that kills the sweep with every later mutant unjudged (v0.2.44 run 40131714242). */
      const globalTab = !phone && await page.$('[data-hs-win="chat"]:not(.is-leaving) [data-tab="global"]');
      if (!phone && !globalTab) fails.push('CW-10 [' + tag + '] no chat Global tab to press; open windows: '
        + JSON.stringify(await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win]')).map((w) => w.getAttribute('data-hs-win') + (w.classList.contains('is-leaving') ? '(leaving)' : '')))));
      if (globalTab) {
        const R = (name) => row({ id: '00000000-0000-4000-8000-0000000c0010', from_name: name, body: 'renamed later', created_at: new Date().toISOString() });
        await globalTab.click();
        s.recent = [R('Bree Hollow')];
        await page.evaluate(() => window.__hub.join('chat:global'));
        const sel = '[data-hs-win="chat"] .hc-log.is-talk.is-on li[data-key="00000000-0000-4000-8000-0000000c0010"] .hc-name';
        if (!await wait(page, (q) => { const b = document.querySelector(q); return b && b.textContent === 'Bree Hollow'; }, sel, 3000)) fails.push('CW-10 [' + tag + '] the caught-up line did not show');
        s.recent = [R('Bree Marsh')];
        await page.evaluate(() => window.__hub.join('chat:global'));
        const renamed = await wait(page, (q) => { const b = document.querySelector(q); return b && b.textContent === 'Bree Marsh' && b.getAttribute('data-hs-player-name') === 'Bree Marsh'; }, sel, 3000);
        if (!renamed) fails.push('CW-10 [' + tag + '] after a rename the drawn line reads ' + JSON.stringify(await page.evaluate((q) => { const b = document.querySelector(q); return b && [b.textContent, b.getAttribute('data-hs-player-name')]; }, sel)));
        s.recent = null;
      }
      // CW-4
      const nameBox = await page.$('[data-hs-win="chat"] .hc-log.is-talk.is-on .hc-name[data-hs-player-id]');
      if (!nameBox) fails.push('CW-4 [' + tag + '] no name to right-click');
      else {
        await nameBox.click({ button: 'right' });
        const menu = await page.evaluate(() => { const m = document.querySelector('.hw-menu.is-on'); return m ? { items: Array.from(m.querySelectorAll('.hw-mi')).map((b) => b.textContent), top: m.parentElement === document.body } : null; });
        if (!menu || menu.items.join('|') !== 'Inspect|Message|Add friend|Block|Report' || !menu.top) fails.push('CW-4 [' + tag + '] the menu is ' + JSON.stringify(menu));
        if (shots) await page.screenshot({ path: join(shots, 'chat-menu-' + tag + '.png') });
        await page.evaluate(() => { window.__stage = 0; const st = document.querySelector('.world-stage'); if (st) st.addEventListener('click', () => { window.__stage++; }); });
        await page.click('.hw-menu.is-on .hw-mi >> text=Inspect');
        const insp = await wait(page, () => document.querySelector('[data-hs-win="inspect"] .hi-item[data-item="bronze_sword"]'), null, 3000);
        const reached = await page.evaluate(() => window.__stage);
        if (!insp) fails.push('CW-4 [' + tag + '] Inspect did not show the worn sword');
        if (reached) fails.push('CW-4 [' + tag + '] a press on the menu reached the World (' + reached + ')');
        if (shots) await page.screenshot({ path: join(shots, 'inspect-' + tag + '.png') });
        /* QA pass 16: an action against another player asks once: Block reads Confirm and its question, sends nothing; a closed menu forgets it (on the
           desktop: the phone's long press is SH-1's, tests/phone-touch.mjs) */
        if (!phone) {
        const blocks = () => s.calls.filter((c) => c.name === 'hr_block_set').length, b0 = blocks();
        const blockRow = async () => { await page.click('[data-hs-win="chat"] .hc-log.is-talk.is-on .hc-name[data-hs-player-id]', { button: 'right', timeout: 4000 }).catch(() => null); await wait(page, () => document.querySelector('.hw-menu.is-on [data-hs-act="block"]'), null, 2000);
          return blockSays(); };
        const blockSays = () => page.evaluate(() => [(document.querySelector('.hw-menu.is-on [data-hs-act="block"]') || {}).textContent, (document.querySelector('.hw-menu.is-on .hw-menu-say') || {}).textContent || ''].join(' | '));
        if ((await blockRow()) !== 'Block | ') fails.push('CW-4 [' + tag + '] CONTROL: the menu\'s Block reads ' + JSON.stringify(await blockSays()));
        await page.click('.hw-menu.is-on [data-hs-act="block"]', { timeout: 4000 }).catch(() => null);
        await page.waitForTimeout(300);
        const said = await blockSays();
        if (!/^Confirm \| Block .+\?$/.test(said) || blocks() !== b0) fails.push('CW-4 [' + tag + '] one press of Block reads ' + JSON.stringify(said) + ' and sent ' + (blocks() - b0) + ' (QA 16: an action on another player asks once)');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
        if ((await blockRow()) !== 'Block | ') fails.push('CW-4 [' + tag + '] a menu opened again still asks its Block');
        /* ...and a question nobody answers is asked no more (2026-12-18: the party's Remove read Confirm for good): as every other, armed-ask.js's
           30 s, run here in 300 ms; the next press asks again and sends nothing */
        await page.evaluate(() => { const real = window.setTimeout; window.__realTimeout = real; window.setTimeout = (fn, ms, ...a) => real(fn, ms === 30000 ? 300 : ms, ...a); });
        await page.click('.hw-menu.is-on [data-hs-act="block"]', { timeout: 4000 }).catch(() => null);
        const aged = await wait(page, () => { const b = document.querySelector('.hw-menu.is-on [data-hs-act="block"]'), q = document.querySelector('.hw-menu.is-on .hw-menu-say'); return b && b.textContent === 'Block' && q.hidden; }, null, 3000);
        if (!aged) fails.push('CW-4 [' + tag + '] a Block nobody answered still reads ' + JSON.stringify(await blockSays()));
        await page.evaluate(() => { window.setTimeout = window.__realTimeout; });
        await page.click('.hw-menu.is-on [data-hs-act="block"]', { timeout: 4000 }).catch(() => null);
        if (!/^Confirm/.test(await blockSays()) || blocks() !== b0) fails.push('CW-4 [' + tag + '] after its question aged, a press of Block reads ' + JSON.stringify(await blockSays()) + ' and sent ' + (blocks() - b0));
        await page.keyboard.press('Escape');
        }
      }
      /* The Friends window opens on N with its block list (the `blocked-players` settings row's panel). */
      await page.mouse.click(2, vp.height - 2);
      await page.keyboard.press('n');
      if (!await wait(page, () => document.querySelector('[data-hs-win="friends"] .hf-friends .hs-blocks'), null, 3000)) fails.push('CW-4 [' + tag + '] the Friends window (with its block list) did not open on N');
      if (shots) await page.screenshot({ path: join(shots, 'friends-' + tag + '.png') });
      // FR-2 (2027-01-17): every row is ONE hero, patched at the next read; its menu target carries the server's slot.
      if (!phone) {
        const fail2 = (m) => fails.push('FR-2 [' + tag + '] ' + m);
        const ID = (n) => 'aaaaaaaa-0000-4000-8000-0000000000e' + n;
        const answer = (later) => ({ ok: true,
          friends: [{ id: OTHER, name: later ? 'Wren Ashby' : 'Bree Hollow', slot: later ? 1 : 0, online: true, doing: { kind: 'town' } }],
          incoming: [{ id: ID(1), name: later ? 'Asker Renamed' : 'Asker', slot: 0 }], outgoing: [{ id: ID(2), name: later ? 'Waiter Renamed' : 'Waiter', slot: 0 }],
          blocks: [{ id: ID(3), name: later ? 'Pest Renamed' : 'Pest', slot: 0 }] });
        const read = () => page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="friends"]');
          const who = (q) => Array.from(w.querySelectorAll(q)).map((e) => e.textContent);
          const f = w.querySelector('.hf-list.is-friends .hf-row');
          return { friend: who('.hf-list.is-friends .hf-who'), target: f && [f.getAttribute('data-hs-player-name'), f.getAttribute('data-hs-player-slot')],
            asks: who('.hf-list.is-in .hf-who'), mine: who('.hf-list.is-out .hf-who'), blocked: who('.hs-blocks .hs-block b'), msg: w.querySelector('.hf-msg').textContent };
        });
        const ask = async (name) => {
          if (!await answered(page, '[data-hs-win="friends"] [data-hs-act="ask"]')) fail2('the Ask button stayed busy after its last press');
          await page.fill('[data-hs-win="friends"] .hf-name', name); await page.click('[data-hs-win="friends"] [data-hs-act="ask"]'); await page.waitForTimeout(500);
        };
        s.social = answer(false); s.ask = { ok: true, state: 'requested', person: { id: ID(2), name: 'Waiter', slot: 0 } };
        await ask('Waiter');
        const r0 = await read();
        if (r0.friend.join() !== 'Bree Hollow' || JSON.stringify(r0.target) !== '["Bree Hollow","0"]' || r0.asks.join() !== 'Asker' || r0.mine.join() !== 'Waiter'
          || r0.blocked.join() !== 'Pest' || r0.msg !== 'Request sent') fail2('the first read shows ' + JSON.stringify(r0));
        /* the next read: renames everywhere, the friend now on its other hero; the ask was answered `friends` (a mutual ask) */
        s.social = answer(true); s.ask = { ok: true, state: 'friends', person: { id: ID(1), name: 'Asker Renamed', slot: 0 } };
        await ask('Asker');
        const r1 = await read();
        if (r1.friend.join() !== 'Wren Ashby' || JSON.stringify(r1.target) !== '["Wren Ashby","1"]' || r1.asks.join() !== 'Asker Renamed' || r1.mine.join() !== 'Waiter Renamed'
          || r1.blocked.join() !== 'Pest Renamed') fail2('the next read shows ' + JSON.stringify(r1));
        if (r1.msg !== 'Friend added') fail2('a mutual ask reads "' + r1.msg + '"');
        /* "Request sent" goes once the other says yes: it stood over the friend it had become (the second party audit, 2026-12-27) */
        s.ask = { ok: true, state: 'requested', person: { id: ID(2), name: 'Waiter', slot: 0 } };
        await ask('Waiter');
        if ((await read()).msg !== 'Request sent') fail2('CONTROL: a second ask reads "' + (await read()).msg + '"');
        s.social = Object.assign(answer(true), { outgoing: [] });
        /* ...read at the page's return after a while hidden, its minutes run here at once */
        await page.evaluate(async () => {
          const real = window.setTimeout, look = (v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); };
          window.setTimeout = (fn, ms, ...a) => real(fn, ms >= 15000 ? 20 : ms, ...a);
          look(true); await new Promise((ok) => real(ok, 200)); window.setTimeout = real; look(false);
        });
        if (!(await wait(page, () => { const w = document.querySelector('[data-hs-win="friends"]'); return !w.querySelector('.hf-list.is-out .hf-who') && w.querySelector('.hf-msg').textContent === ''; }, null, 6000))) fail2('the asked friend said yes and the window reads ' + JSON.stringify(await read()));
        /* a refused Unblock says why */
        s.block = { ok: false, error: 'rate_limited' };
        await page.click('[data-hs-win="friends"] [data-hs-act="unblock"]');
        await page.waitForTimeout(500);
        const r2 = await read();
        if (r2.msg !== 'Too many changes at once. Try again in a moment.') fail2('a refused Unblock reads "' + r2.msg + '"');
        /* Inspect from the row's menu asks for THAT hero (the server's slot), not the account's any one */
        const n0 = s.calls.filter((c) => c.name === 'hr_inspect').length;
        await page.click('[data-hs-win="friends"] .hf-list.is-friends .hf-row .hf-who', { button: 'right' });
        await page.click('.hw-menu.is-on .hw-mi >> text=Inspect');
        await page.waitForTimeout(500);
        const asked = s.calls.filter((c) => c.name === 'hr_inspect').slice(n0).map((c) => c.body);
        if (asked.length !== 1 || asked[0].p_target !== OTHER || asked[0].p_slot !== 1) fail2('Inspect from the row asked ' + JSON.stringify(asked));
        s.social = null; s.ask = null; s.block = null;
      }
      // CW-7: the chat's corner, its see-through plate, its grip and the size a reload keeps
      const closeAll = async () => { for (let i = 0; i < 5 && await page.evaluate(() => !!document.querySelector('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])')); i++) { await page.mouse.click(2, vp.height - 2); await page.keyboard.press('Escape'); await page.waitForTimeout(220); } };
      const chatBox = () => page.evaluate(async () => {
        const w = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)');
        if (!w) return null;
        /* where it stands, not where it is on the way: a window slides 16 px in as it opens (hs-in), and a busy runner measured it mid-slide (run 41742521577) */
        await Promise.all(w.getAnimations().map((a) => a.finished.catch(() => null)));
        const sh = document.querySelector('[data-hs-shell]').getBoundingClientRect(), r = w.getBoundingClientRect();
        const bg = getComputedStyle(w).backgroundColor, m = bg.match(/\/\s*([\d.]+)\)$/) || bg.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
        const line = w.querySelector('.hc-log.is-talk.is-on .hc-line'), grip = w.querySelector('.hs-grip');
        /* where it belongs: 44 px up, or 12 px above the action bar where its column crosses the bar */
        const bar = document.querySelector('[data-hs-widget="action-bar"]'), q = bar && bar.getBoundingClientRect();
        const crosses = q && q.width && r.left < q.right + 12 && q.left < r.right + 12;
        const home = crosses ? Math.round(sh.bottom - q.top + 12) : 44;
        const overBar = !!(q && q.width && r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom);
        return { left: Math.round(r.left - sh.left), right: Math.round(sh.right - r.right), bottom: Math.round(sh.bottom - r.bottom), home, overBar, w: Math.round(r.width), h: Math.round(r.height),
          alpha: m ? Number(m[1]) : 1, px: line ? parseFloat(getComputedStyle(line).fontSize) : 0, floating: w.classList.contains('is-floating'), grip: !!(grip && grip.offsetWidth) };
      });
      await closeAll();
      /* this rule is Chat's grip, so the player turns the tips off ("Don't show tips", kept in the residue) where the card shows that
         press, and the column is the Party panel's and Chat's alone, as the rule's 40 px grow was measured. The game never moves Chat
         for the card (D-1 1.3 rule 5, lane/c-first-hour ed344328c, hud-room.js dockCoach): with no room over Chat at its home (this
         four-seat party at 1440x900) the card is a strip under the hunt bar (is-coach-tight, shell.css; CW-8c). Shown, the press
         must land. */
      /* a press on a widget the chat lies over is CW-8's red (the chat never covers a widget), never a thrown harness (rehearsal
         44866483507: under both CW-8 mutants the chat's title covered the folded tips and the 30 s click threw) */
      const pressWidget = (el) => el.click({ timeout: 3000 }).then(() => true, (e) => { fails.push('CW-8 [' + tag + '] a press on the hunt bar\'s tips did not land' + guardLines(e)); return false; });
      const folded = await page.$('[data-hs-widget="hunt-topbar"] .hs-pointer.is-min [data-hs-act="coach-open"]');
      if (folded && await pressWidget(folded)) await page.waitForTimeout(300);
      const tight = await page.evaluate(() => !!document.querySelector('[data-hs-widget="hunt-topbar"].is-coach-tight'));
      const tipsOff = tight ? null : await page.$('[data-hs-widget="hunt-topbar"] .hs-pointer [data-hs-act="coach-off"]');
      if (tipsOff && await pressWidget(tipsOff)) await page.waitForTimeout(400);
      await page.keyboard.press('Enter');
      await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving) .hc-log.is-talk.is-on li'), null, 3000);
      await page.waitForTimeout(300);
      const c0 = await chatBox();
      if (!c0) fails.push('CW-7 [' + tag + '] Enter did not open the chat');
      else if (phone) {
        if (c0.floating || c0.right !== 0 || c0.grip) fails.push('CW-7 [' + tag + '] the phone chat is not the right-hand sheet: ' + JSON.stringify(c0));
      } else {
        if (!c0.floating || c0.left !== 12 || c0.bottom !== c0.home || c0.overBar) fails.push('CW-7 [' + tag + '] the chat did not open at the bottom-left, clear of the bar: ' + JSON.stringify(c0));
        if (!(c0.alpha < 0.9 && c0.alpha > 0.3) || !(c0.px >= 12)) fails.push('CW-7 [' + tag + '] the chat is not see-through and readable: ' + JSON.stringify(c0));
        const g = c0.grip && await page.locator('[data-hs-win="chat"] .hs-grip').boundingBox();
        if (!g) fails.push('CW-7 [' + tag + '] the chat has no grip');
        else {
          const puts0 = s.calls.filter((c) => c.name === 'hr_put_client_states').length;
          await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
          await page.mouse.down();
          /* 20 up: at 1440x900 the room between the Party panel (one steady height since 2026-12-19) and the action bar caps the chat at 309 px */
          await page.mouse.move(g.x + g.width / 2 + 80, g.y + g.height / 2 - 20, { steps: 6 });
          await page.mouse.up();
          await page.waitForTimeout(2200);
          const c1 = await chatBox();
          if (c1.w - c0.w !== 80 || c1.h - c0.h !== 20 || c1.left !== c0.left || c1.bottom !== c0.bottom) fails.push('CW-7 [' + tag + '] the grip did not grow the chat up and right: ' + JSON.stringify(c0) + ' -> ' + JSON.stringify(c1));
          const puts = s.calls.filter((c) => c.name === 'hr_put_client_states').slice(puts0).map((c) => ({ body: { p_patch: putOf(c) } })).filter((c) => c.body.p_patch.winSize);
          const want = JSON.stringify({ chat: [400 + 80, 280 + 20] });
          if (puts.length !== 1 || JSON.stringify(puts[0].body.p_patch.winSize) !== want) fails.push('CW-7 [' + tag + '] the size was put as ' + JSON.stringify(puts.map((c) => c.body.p_patch)) + ', not ONE ' + want);
          await page.reload({ waitUntil: 'load' });
          await wait(page, () => document.querySelector('[data-hs-shell]') || document.querySelector('[data-app="play"][data-slot="0"]'));
          if (!(await page.$('[data-hs-shell]'))) await page.click('[data-app="play"][data-slot="0"]', { timeout: 5000 }).catch(() => {});   /* the game may come up between the two: the next line judges */
          await wait(page, () => document.querySelector('[data-hs-shell]'));
          await page.waitForTimeout(400);
          if (!await page.evaluate(() => !!document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'))) await page.keyboard.press('Enter');
          await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), null, 3000);
          await page.waitForTimeout(300);
          const c2 = await chatBox();
          if (!c2 || c2.w !== c1.w || c2.h !== c1.h || c2.left !== 12 || c2.bottom !== c2.home || c2.overBar) fails.push('CW-7 [' + tag + '] after a reload the chat is ' + JSON.stringify(c2) + ', not ' + JSON.stringify(c1));
          /* CW-7b (Tyler 2026-12-19): dragged off its home by its head, Enter opens it there after a reload */
          const head = await page.locator('[data-hs-win="chat"] [data-hs-drag]').first().boundingBox();
          await page.mouse.move(head.x + 60, head.y + 10);
          await page.mouse.down();
          await page.mouse.move(head.x + 360, head.y - 70, { steps: 6 });
          await page.mouse.up();
          await page.waitForTimeout(2200);
          const c3 = await chatBox();
          await page.reload({ waitUntil: 'load' });
          await wait(page, () => document.querySelector('[data-hs-shell]') || document.querySelector('[data-app="play"][data-slot="0"]'));
          if (!(await page.$('[data-hs-shell]'))) await page.click('[data-app="play"][data-slot="0"]', { timeout: 5000 }).catch(() => {});   /* the game may come up between the two: the next line judges */
          await wait(page, () => document.querySelector('[data-hs-shell]'));
          await page.waitForTimeout(400);
          if (!await page.evaluate(() => !!document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'))) await page.keyboard.press('Enter');
          await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), null, 3000);
          await page.waitForTimeout(300);
          const c4 = await chatBox();
          if (!c3 || !c4 || c3.left !== c2.left + 300 || c4.left !== c3.left || c4.bottom !== c3.bottom) fails.push('CW-7b [' + tag + '] dragged to ' + JSON.stringify(c3) + ', after a reload Enter opened the chat at ' + JSON.stringify(c4));
        }
      }
      if (shots) await page.screenshot({ path: join(shots, 'chat-home-' + tag + '.png') });
      if (errors.length) fails.push('CW-4 [' + tag + '] console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    fails.push(...await fullParty(browser, base, shots));   // CW-8
    fails.push(...await asideInHunt(browser, base));   // CW-8d
    fails.push(...await startOpen(browser, base));   // CW-12
    for (const vp of [{ width: 1440, height: 900 }, { width: 844, height: 390 }]) { fails.push(...await combatTab(browser, base, vp)); fails.push(...await backAfterDays(browser, base, vp)); }   // CW-11, WH-6
    fails.push(...await waitingOnAll(browser, base));   // WH-7
  } catch (e) { if (e !== FIRST_RED) throw e; } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

/* ── THE MUTANTS: each must turn at least one rule red. ── */
const PURE_MUTANTS = [
  ['[CL-2] letters typed while a line is sent are lost', 'src/social/chat-store.js', "text.slice(line.length).trimStart()", "''"],
  ['[CW-PARTY] a party of own heroes opens Chat on Party', 'src/shell/windows/chat.js', '(!social.chat.alone && social.chat.party) || null', 'social.chat.party || null'],
  ['[CW-PARTY] a friend in the party reads as nobody', 'src/social/chat-store.js', 'seats.every((p) => p.id === this._account.userId)', 'true'],
  /* SNAP-1 (1183-boot-one-read.sql): the social side on the page's start read, and the gate of its joins' catch-ups */
  ['[SNAP-1] the social side reads its own over the start read', 'src/social/social-session.js',
    "const boot = view !== null && typeof this._account.takeBootSocial === 'function' ? this._account.takeBootSocial(view) : null;", 'const boot = null;'],
  ['[SNAP-1] a join before the start read left asks its catch-up', 'src/social/social-session.js', "if (this._phase === 'held') return; ", ''],
  ['[SNAP-1] a join while the read was out is never asked', 'src/social/social-session.js', "if (this._phase === 'reading') { this._owed.add(fn); return; }", "if (this._phase === 'reading') return;"],
  ['[SNAP-1] the topics are not joined before the start read', 'src/social/social-session.js', '    this._gate.hold();\n    this._subscribe();\n  }', '    this._gate.hold();\n  }'],
  ['[SNAP-1] the start read\'s chat is read again', 'src/social/chat-store.js', 'const ans = snap ? { ok: true, body: snap } : await', 'const ans = await'],
  /* WR-1 (QA pass 10 F1: a read whisper was unread again on every reload) */
  ["[WH-8] a whisper sent to a name with no id is refused (the bug)", "src/social/whispers.js", "r.ok ? { ok: true, tab: this.openNamed(l && l.toName ? l.toName : n) } : r", "r.ok ? { ok: false, error: 'no_player' } : r"],
  ["[WH-8] an answer opens a second conversation", "src/social/whispers.js", "    if (c) this._join(c, id);\n    return !!c;", "    return false;"],
  ["[WH-8] another hero of theirs answers apart", "src/social/whispers.js", ".some((x) => !x.id)) this._catchUp();", ".some((x) => !x.id)) ;"],
  ["[WH-8] the second whisper has nobody to go to", "src/social/whispers.js", "    if (c && !id) return this._send(c.name, bodyOf(text, links));\n", ""],
  ["[WH-8] a conversation with no id asks for its pages", "src/social/whispers.js", "if (!c.id || c.asking", "if (c.asking"],
  ["[FR-NAMED] a request with no id is dropped (the bug)", "src/social/friends.js", "v.slice(0, 250).map(askedOf)", "v.slice(0, 250).map(personOf)"],
  ["[FR-NAMED] a block with no id is dropped", "src/social/blocks.js", "blocks.slice(0, 600).map(askedOf)", "blocks.slice(0, 600).filter((b) => b.id).map(askedOf)"],
  ["[FR-NAMED] its row lacks what another offers", "src/social/social-session.js", "!!(t.id || t.named) &&", "!!t.id &&"],
  ["[FR-NAMED] a clan invitation with no id is dropped", "src/session/clan-intents.js", "at = id || (UUID.test(String(p.invite)) ? p.invite : null);", "at = id;"],
  ['[WH-4] a sent whisper tells the other tabs nothing', 'src/social/whispers.js', '    if (line && a.tellTabs) a.tellTabs({ read: { said: line.id } });\n', ''],
  ['[WH-4] a line held is read again', 'src/social/whispers.js', 'if (!this._ids.has(m.said)) this._catchUp();', 'this._catchUp();'],
  ['[WH-4] a conversation brought on screen is never read again', 'src/social/whispers.js', 'this._now() - this._readFrom > REREAD_MS', 'false'],
  ['[WH-4] every look at a conversation reads', 'src/social/whispers.js', ' && this._now() - this._readFrom > REREAD_MS', ''],
  ['[WR-1] a read whisper marks nothing', 'src/social/whispers.js', '    this._markRead(c);\n    if (c.unread)', '    if (c.unread)'],
  /* WH-5 (1797-private-messages-kept.sql: who wrote while the player was away for days) */
  ['[WH-5] a waiting friend loses the tab', 'src/social/whispers.js', '      if (i < 0) return;\n', '      if (i < 0) { open.splice(0, 1)[0].open = false; continue; }\n'],
  ['[WH-5] the conversation just opened is the first to close', 'src/social/whispers.js', 'c !== keep && ', ''],
  ['[WH-5] a page that did not come is asked for on every paint', 'src/social/whispers.js', ' || this._now() - c.askedAt < PAGE_RETRY_MS', ''],
  ['[WH-5] the first page comes again and again', 'src/social/whispers.js', 'c.from = b.lines[0].id;', 'c.from = c.from || b.lines[0].id;'],
  ['[WH-5] an opened conversation holds what the sign-in brought', 'src/social/whispers.js', '    if (c && !c.from) this._page(c);\n', ''],
  ['[WH-5] a line of an earlier day says the hour alone', 'src/social/chat-lines.js', 'whisper ? whenOf(at, o.tz) : ', ''],
  ['[WR-1] a closed tab marks nothing', 'src/social/whispers.js', '    c.waited = false;\n    this._markRead(c);\n', '    c.waited = false;\n'],
  ['[WR-1] the sign-in read ignores the marks', 'src/social/whispers.js', 'const at = this._readAt(c.id);', 'const at = 0;'],
  ['[WR-1] a newer whisper is read with the old one', 'src/social/whispers.js', 'const at = this._readAt(c.id);', 'const at = this._readAt(c.id) && Infinity;'],
  ['[WR-1] one hero alone keeps the mark', 'src/social/whispers.js', 'for (const cs of this._heroes()) cs.setResidue(', 'for (const cs of this._heroes().slice(0, 1)) cs.setResidue('],
  ['[WR-1] a read tells the other tabs nothing', 'src/social/whispers.js', "    if (this._account.tellTabs) this._account.tellTabs({ read: { id: c.id, at: last.at } });\n", ''],
  ['[WR-1] another tab\'s read is never taken', 'src/social/whispers.js', '    this._keepMark(m.id, m.at);\n    this.recheck();\n', ''],
  ['[WR-1] a whisper read elsewhere comes up as it lands', 'src/social/whispers.js', 'if (live && !mine && l.at > this._readAt(other)) {', 'if (live && !mine) {'],
  ['[WR-1] an older read from another tab lowers the mark', 'src/social/whispers.js', '    if (!(m.at > this._readAt(m.id))) return;', '    if (!m.at) return;'],
  /* WH-3 (QA pass 11: a whisper tab took the name of whichever hero the other player had on screen) */
  ['[WH-3] a line sent renames the tab', 'src/social/whispers.js', '    if (!mine && !c.open) c.name = l.name;\n', '    c.name = mine ? l.toName : l.name;\n'],
  ['[WH-3] another hero\'s line renames an open tab', 'src/social/whispers.js', '    if (!mine && !c.open) c.name = l.name;\n', '    if (!mine) c.name = l.name;\n'],
  ['[WH-3] a re-read renames the tab by a line sent', 'src/social/whispers.js', '    if (!mine && c.name === held.name) c.name = l.name;\n', '    c.name = mine ? l.toName : l.name;\n'],
  ['[WH-3] the tab a press opened keeps an older name', 'src/social/whispers.js', '    if (name) c.name = name;\n', ''],
  ['[WR-1] a hero opened later brings no mark', 'src/social/social-session.js', '    this.whispers.recheck();   // ...and its saved read marks may be newer than any hero\'s open before it\n', ''],
  ['[WR-1] the saved marks grow without end', 'src/session/residue.js', 'rows.slice(0, WHISPER_READ_MAX)', 'rows'],
  ['a reload shuts the Chat opened in the hunt (CW-8d)', 'src/shell/start-open.js', "    if (v) tab.set(KEPT, v);", '    if (!v) tab.set(KEPT, v);'],
  ['a screen that comes up hunting opens Chat (CW-8d)', 'src/shell/start-open.js', '    waits(row) {\n      if (!fighting()', '    waits(row) {\n      if (fighting()'],
  ['the Chat the player opened steps aside (CW-8d)', 'src/shell/start-open.js', 'if (!wm.row(id).startsOpen || now === id || (ASKED.get(key()) === id && !cramped)) return false;', 'if (!wm.row(id).startsOpen) return false;'],
  ['a Chat opened in town stands cramped over the fight (CW-8d, QA pass 15)', 'src/shell/start-open.js', ' || (ASKED.get(key()) === id && !cramped)) return false;', ' || ASKED.get(key()) === id) return false;'],
  ['a Chat opened in town steps aside with room at home (CW-8d, QA pass 15)', 'src/shell/start-open.js', ' || (ASKED.get(key()) === id && !cramped)) return false;', ') return false;'],
  ['the Chat opened in this hunt steps aside cramped (CW-8d, QA pass 15)', 'src/shell/start-open.js', ' || now === id || (', ' || ('],
  ['a hunt remembers the Chat opened in the last (CW-8d, QA pass 15)', 'src/shell/start-open.js', "      now = hunting && kept()[1] && kept()[1] === huntId() ? kept()[0] : '';\n", ''],
  ['a Chat shut in a hunt stays shut in town (CW-8d)', 'src/shell/start-open.js', '      if (!was) keepStart(', '      keepStart('],
  ['the Chat being typed in is shut (CW-8d)', 'src/shell/start-open.js', '      if (typing) { note(id, true); now = id; }\n', ''],
  ['[ON-5] a hero that opens waits for the next poll to be stamped (QA pass 9 shot 42)', 'src/social/social-session.js', "if (why === 'opened') this._stampOpened();", ''],
  ['[ON-5] every account event polls', 'src/social/social-session.js', "if (why === 'opened') this._stampOpened();", 'this._stampOpened();'],
  ['[ON-5] each hero that opens polls on its own', 'src/social/social-session.js', 'if (this._stampDue) return;', ''],
  ['[ON-5] a hidden page polls for a hero that opened', 'src/social/social-session.js', 'if (!this._dead && !this._away) this._presence(); }, OPEN_STAMP_MS', 'if (!this._dead) this._presence(); }, OPEN_STAMP_MS'],
  ['the server pick wins over the weapon', 'src/social/chat-lines.js', "role: weapon ? roleForWeapon(weapon, str(row.from_role, 32)) : null,", "role: str(row.from_role, 32) || (weapon ? roleForWeapon(weapon, null) : null),"],
  ['send names the sender', 'src/social/chat-store.js', "{ p_slot: cs.slot, p_kind: kind, p_body: body, p_idem:", "{ p_slot: cs.slot, p_kind: kind, p_body: body, p_name: 'Me', p_idem:"],
  ['a line takes no key (CL-2)', 'src/social/chat-store.js', "p_body: body, p_idem: globalThis.crypto.randomUUID() }", "p_body: body }"],
  ['a whisper takes no key (WH-1)', 'src/social/whispers.js', "p_body: body, p_idem: globalThis.crypto.randomUUID() }", "p_body: body }"],
  ['a line shows before the server answers', 'src/social/chat-store.js', "    const ans = await askVia(this._account, 'chat_send',", "    this._push(tab, Object.assign({}, this.lines(tab)[0], { id: 'optimistic' }), false);\n    const ans = await askVia(this._account, 'chat_send',"],
  ['an off-screen line never counts unread', 'src/social/chat-store.js', "    if (live && !this._onScreen(tab) && !this._muted(l)) this._unread.set(tab, this.unread(tab) + 1);", ''],
  ['a closed window still counts as on screen', 'src/social/chat-store.js', " && this._now() - s.at < 1000; }", "; }"],
  ['the party channel is not listened to', 'src/social/chat-store.js', "['global', 'system', this.party, this.clan]", "['global', 'system', this.clan]"],
  ['the clan channel is not listened to', 'src/social/chat-store.js', "['global', 'system', this.party, this.clan]", "['global', 'system', this.party]"],
  ['a Global batch is dropped', 'src/social/realtime.js', 'lines: (m) => { for (const row of linesOf(m)) onRow(row); }', 'lines: () => {}'],
  ['an incoming whisper counts nothing', 'src/social/whispers.js', "&& this._now() - s.at < 1000)) c.unread++;", "&& this._now() - s.at < 1000)) c.unread += 0;"],
  ['a block leaves the lines up', 'src/social/blocks.js', "      if (on === true && who) this._onBlocked(atOf(who));\n", ''],
  ['an unknown id becomes a link', 'src/social/chat-lines.js', "else if (kind === 'item') out.push(ITEMS[id] ? { item: id } : { text: spelled(id) });", "else if (kind === 'item') out.push({ item: id });"],
  ['a player\'s hunt marker names the hunt', 'src/social/chat-lines.js', "const NOTICE_ONLY = new Set(['hunt', 'rare',", "const NOTICE_ONLY = new Set(['rare',"],
  ['[WN-3] an event past its end still counts down', 'src/data/server-words.js', 'ms !== null && ms > o.now ?', 'ms !== null ?'],
  ['[WN-3] a time next year reads as last year\'s', 'src/data/server-words.js', 'return on(year) < at ? on(year + 1) : on(year);', 'return on(year);'],
  ['a System row reads as a player line', 'src/social/chat-lines.js', "if (!whisper && row.channel === 'system') {", 'if (false) {'],
  ['WN-2 a dropped piece\'s Traits stay off its link', 'src/social/chat-lines.js', "      piece = part.piece ? part : null;\n", "      piece = null;\n"],
  ['WN-2 a player writes a piece link', 'src/social/chat-lines.js', "const NOTICE_ONLY = new Set(['hunt', 'rare', 'very_rare', 'hearthforged', 'signature', 'trait']);", "const NOTICE_ONLY = new Set(['hunt']);"],
  ['WN-2 a Trait loses its rank', 'src/social/chat-lines.js', "(rank ? ' ' + ROMAN[Number(rank)] : '')", "''"],
  ['the notice drops the hero', 'src/social/chat-lines.js', "parts: fromId ? [{ text: name + ' ' }, ...partsOf(noticeLine(HERO_LINES, body), true)]", 'parts: fromId ? partsOf(noticeLine(HERO_LINES, body), true)'],
  ['the notice data row drifts from the migration', 'src/data/chat-channels.js', "rare_drop: Object.freeze({ channel: 'system', perCharacterPerDay: 3 })", "rare_drop: Object.freeze({ channel: 'system', perCharacterPerDay: 4 })"],
  ['a hidden page never stamps its presence (ON-3: the limit it reads, gone)', 'src/data/chat-channels.js', "  friendsPollAwayMs: 55000,\n", ''],
  ['a hidden page polls too slowly for the online window (ON-3)', 'src/data/chat-channels.js', "  friendsPollAwayMs: 55000,\n", "  friendsPollAwayMs: 90000,\n"],
  ['a hidden page stamps its heroes watched (ON-3)', 'src/social/social-session.js', "const slots = this._away ? [] : this.online.slots();", "const slots = this.online.slots();"],
  ['links are not capped', 'src/social/chat-lines.js', "if (n >= CHAT_LIMITS.linksMax || !ITEMS[id]) continue;", "if (!ITEMS[id]) continue;"],
  ['a hidden row is listed', 'src/shell/context-menu.js', "if (row.hidden || !row.targets.includes(target.kind)) continue;", "if (!row.targets.includes(target.kind)) continue;"],
  ['you can block yourself', 'src/social/social-session.js', "const other = (t) => t.kind === 'player' && !!(t.id || t.named) && !this.isSelf(t)", "const other = (t) => t.kind === 'player' && !!(t.id || t.named)"],
  ['a friend reads online when offline', 'src/social/friends.js', "online: f.online === true,", "online: true,"],
  ['a channel named twice joins twice', 'src/social/realtime.js', "        if (named.has(c)) continue;   // a channel named twice joins once: Global and System are the only public joins\n", ''],
  ['a chat topic is joined as a public channel', 'src/social/realtime.js', "client.channel(topic, { config: { private: true } })", 'client.channel(topic)'],
  ['the inbox is a shared party topic', 'src/social/realtime.js', "if (typeof uid === 'string' && UUID.test(uid)) leaves.push(onInbox(uid, 'line', onRow, joined));\n          continue;",
    "leaves.push(join('chat:' + c, { line: (m) => onRow(lineOf(m)) }, joined));\n          continue;"],
  ['a rejoin tells nobody', 'src/social/realtime.js', 'upAt = now(); onJoin(); }', 'upAt = now(); }'],
  ['[RJ-3] every try offline queues a join of its own', 'src/app/channel-for.js', "!client.realtime.isConnected() ? 'OFFLINE' : status", 'false ? 0 : status'],
  ['[RJ-3] offline the hero\'s topic is left for good', 'src/session/character-session.js', "if (st !== 'OFFLINE') this._dropChannel();", 'this._dropChannel();'],
  ['[RJ-5] a topic joins with no sign-in', 'src/social/realtime.js', '    if (held) open(held); else {', '    if (true) open(held); else {'],
  ['[RJ-5] a hero\'s topic joins with no sign-in', 'src/app/channel-for.js', '    if (held) return join(', '    if (true) return join('],
  ['[RJ-5] with no sign-in the public key goes in its place', 'src/net/push-line.js', '  rt.accessToken = async', '  rt.nothing = async'],
  ['[RJ-5] a refused topic is tried with the old sign-in for ever', 'src/social/realtime.js', 'if (x && ch === mine) client.realtime.setAuth(x);', ''],
  ['[RJ-5] a refusal is said nowhere', 'src/net/push-line.js', 'told.add(said); console.error(said);', 'told.add(said);'],
  ['[RJ-5] a refusal names the account', 'src/net/push-line.js', ".replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '…')", ''],
  ['[RJ-5] a dropped line is told as refused', 'src/net/push-line.js', '  if (!(why instanceof Error)) return;\n', ''],
  ['[RJ-5] a hero closed during the renewal joins', 'src/app/channel-for.js', 'if (left) return; if (t) leave =', 'if (t) leave ='],
  ['[RJ-5] back online waits its long wait', 'src/net/push-line.js', "addEventListener?.('online'", "addEventListener?.('offline'"],
  ['[RJ-5] a refused topic is asked again every 10 s', 'src/net/push-line.js', 's.rejoinAfterMs = reconnectDelay;', ''],
  ['[RJ-4] a new socket after sleep joins nothing', 'src/net/push-line.js', 'if (ch.isJoined()) ch.trigger(', 'if (false) ch.trigger('],
  ['[RJ-4] a topic still joining is joined twice', 'src/net/push-line.js', 'if (ch.isJoined()) ch.trigger', 'ch.trigger'],
  ['[RJ-1] a topic the server closed stays closed', 'src/social/realtime.js', " else if (status === 'CLOSED') again();", ''],
  ['[RJ-1] a dropped topic tells nobody', 'src/social/realtime.js', "        mark(leave, status !== 'SUBSCRIBED');\n", ''],
  ['[CL-3] the Chat never says its lines dropped', 'src/social/chat-store.js', 'this.lost = true;', ''],
  ['[RJ-1] a topic that errored is joined twice', 'src/social/realtime.js', "else if (status === 'CLOSED') again();", "else if (status !== 'SUBSCRIBED') again();"],
  ['[RJ-1] a leave rejoins by its own CLOSED', 'src/social/realtime.js', 'if (ch !== mine) return;', ''],
  ['[RJ-1] a topic left while its token was out is joined', 'src/social/realtime.js', '        if (!live.has(leave)) return;\n', ''],
  ['[RJ-1] a leave forgets the waiting rejoin', 'src/social/realtime.js', '      clearTimer(timer);\n', ''],
  ['[RJ-1] a rejoin asks with no token', 'src/social/realtime.js', 'if (t) open(t); else again();', 'open();'],
  ['[RJ-1] a topic that keeps closing never waits longer', 'src/social/realtime.js', 'delay(++tries)', 'delay(1)'],
  ['a reconnect never catches up', 'src/social/chat-store.js', '    this._caught = () => this._catchUpSoon();\n', '    this._caught = () => {};\n'],
  ['every join reads the history', 'src/social/chat-store.js', '    if (this._catch.soon) return;\n', ''],
  ['the catch-up replaces what is shown', 'src/social/chat-store.js', "        for (const row of b.lines) if (this._take(row, !first)) any = true;\n        if (any) { for (const tab of SERVER_TABS)",
    "        for (const tab of SERVER_TABS) { for (const l of this.lines(tab)) this._ids.delete(l.id); this._lines.set(tab, []); }\n        for (const row of b.lines) if (this._take(row, !first)) any = true;\n        if (any) { for (const tab of SERVER_TABS)"],
  ['[CL-5] a first read that failed is never asked again', 'src/social/chat-store.js', '    this._later(() => { this._oweDue = false; if (this._owed) this._catchUp(); }, reconnectDelay(++this._misses));\n', ''],
  ['[CL-5] a catch-up takes the lines and not the channels', 'src/social/chat-store.js', 'let any = this._channels(b);', 'let any = false;'],
  ['[CL-5] history that came late is news', 'src/social/chat-store.js', 'this._take(row, !first)', 'this._take(row, true)'],
  ['a whisper rejoin never catches up', 'src/social/whispers.js', '    const caught = () => this._catchUp();\n', '    const caught = () => {};\n'],
  ['a blocked player\'s public line is shown', 'src/social/chat-store.js', '    if (live && l.fromId && this._blocked(l.fromId)) return false;\n', ''],
  ['a failed online ask keeps the last count', 'src/social/players-online.js', 'const n = r ? r.n : null, lines = r ? r.by : null;', 'const n = r ? r.n : this.count, lines = r ? r.by : this.by;'],
  ['a refused poll keeps showing the count', 'src/social/social-session.js', 'return this.online.take(read ? ans.body : null);', 'return read ? this.online.take(ans.body) : null;'],
  ['a poll asks the count apart again', 'src/social/social-session.js', "    return this.online.take(read ? ans.body : null);", "    await this._account.server.rpc('hr_players_online', { p_slots: this.online.slots() });\n    return this.online.take(read ? ans.body : null);"],
  /* ON-1 (Tyler 2026-11-18): the total and its lines are one reading of the server's answer */
  ['lines that do not add up to the total are shown (ON-1)', 'src/social/players-online.js', '  return sum === online ? { n, by: Object.freeze(lines) } : null;', '  return { n, by: Object.freeze(lines) };'],
  /* OP-1 (12-targets 20): the line is the accounts, the hover their heroes */
  ['the line counts heroes (ON-1, OP-1)', 'src/social/players-online.js', 'sum === online ? { n, by:', 'sum === online ? { n: online, by:'],
  ['more players than heroes is a reading (ON-1, OP-1)', 'src/social/players-online.js', ' || n > online', ''],
  ['heroes of nobody is a reading (ON-1, OP-1)', 'src/social/players-online.js', ' || (n === 0) !== (online === 0)', ''],
  ['a server that sends no players reads its heroes (ON-1, OP-1)', 'src/social/players-online.js', 'n = b && b.online_players;', 'n = b && (b.online_players ?? b.online);'],
  ['the hover does not say how many heroes (ON-1, OP-1)', 'src/social/players-online.js', "['heroes', ...ONLINE_LINES].filter(", 'ONLINE_LINES.filter('],
  ['the counter reads under the own account (ON-1, QA pass 8)', 'src/social/players-online.js', 'Math.max(this.count, this.slots().length ? 1 : 0)', 'this.count'],
  ['an account with two open heroes is two players (ON-1, OP-1)', 'src/social/players-online.js', 'Math.max(this.count, this.slots().length ? 1 : 0)', 'Math.max(this.count, this.slots().length)'],
  ['a line at 0 is listed (ON-1)', 'src/social/players-online.js', '.filter((id) => n[id] > 0)', '.filter((id) => n[id] >= 0)'],
  ['the poll drops the lines (ON-1)', 'src/social/social-session.js', 'this.online.take(read ? ans.body : null);', "this.online.take(read ? Object.assign({}, ans.body, { online_by: null }) : null);"],
  ['the online ask names only the viewed character', 'src/social/social-session.js',
    "o.account.characters().map((cs) => cs.slot)", '[o.account.viewed]'],
  ['the look drops what a monster resists (MN-2)', 'src/shell/menu-providers.js', 'if (resists.length) s +=', 'if (resists.length > 99) s +='],
  ['the look claims a resistance the row has not (MN-2)', 'src/shell/menu-providers.js', '(m.weaponResist || []).filter(', "(m.weaponResist || ['crossbow']).filter("],
  ['the ground opens a menu', 'src/shell/menu-providers.js', "    if (MONSTERS[mon]) return { kind: 'monster', id: mon, title: monsterName(mon) };", "    return { kind: 'monster', id: mon, title: String(mon) };"],
  /* FR-NUDGE (1091-social-nudge.sql; audit 2026-11-29 P-09): the bug itself (an ask waits for the poll), then each half of the read */
  ['a friend\'s ask waits for the poll: the inbox nudge is unheard (FR-NUDGE, P-09)', 'src/social/social-session.js',
    "    if (this._rt && typeof this._rt.social === 'function' && typeof uid === 'string') this._offNudge = this._rt.social(uid, nudged, this._gate.wrap(nudged));\n", ''],
  ['the inbox drops a Market sale (MS-1)', 'src/social/realtime.js', 'if (s) for (const fn of Array.from(box.sale)) fn(s);', ''],
  ['the inbox drops the clan word (CN-1)', 'src/social/realtime.js', 'if (w) for (const fn of Array.from(box.clan)) fn(w);', ''],
  ['a removal leaves the Clan tab standing (CN-2)', 'src/social/social-session.js', "w.kind === 'removed' || ", ''],
  ['a Level 1 member has no Clan door (CN-4)', 'src/social/social-session.js', 'return !!this.chat.clan || ', 'return '],
  ['an invite pushed opens no Clan door (CN-4)', 'src/social/social-session.js', "    if (w.kind === 'invite' && w.clanId) this.clanInvites.add(w.clanId);\n", ''],
  ['an invite from before the load opens no Clan door (CN-4)', 'src/shell/social-watch.js', '    askClans();\n', ''],
  ['the icon row drops the Clan door (CN-4)', 'src/session/path-sections.js', "(id === 'clan' && !!account?.social?.clanDoor) || ", ''],
  ['a request waiting is said by nobody (CN-5)', 'src/shell/social-watch.js', 'if (cs) for (const w of m.clanWaits(r))', 'if (false) for (const w of m.clanWaits(r))'],
  ['an accepted account gets no Clan tab (CN-5)', 'src/social/social-session.js', " || w.kind === 'accepted'", ''],
  ['a clan line with any sender reads as the server\'s (CN-5)', 'src/social/chat-lines.js', "if (!whisper && !fromId && typeof row.channel", 'if (!whisper && typeof row.channel'],
  ['a clan word is counted by nobody (CN-3)', 'src/social/social-session.js', '    this.clanWords += 1;\n', ''],
  ['the open Clan window reads its roster once (CN-3)', 'src/shell/windows/clan.js', '  if (rosterDue(st, words, now)) {', '  if (!st.read) {'],
  ['the open Clan window reads on its clock alone (CN-3)', 'src/shell/windows/clan.js', 'return words !== st.words || (now', 'return (now'],
  ['a press\'s words outlive the clan they were about (CN-3)', 'src/shell/windows/clan.js', 'if (own && r.ok && st.roster', 'if (false && r.ok && st.roster'],
  ['two roster reads at once (CN-3)', 'src/shell/windows/clan.js', '  if (st.loading || st.pending) return false;\n', ''],
  ['a clan word is said by nobody (CN-2)','src/shell/social-watch.js', "const offClan = typeof social.onClan === 'function' ? social.onClan(clanWord) : () => {};", 'const offClan = () => {};'],
  ['a refused line loses the Level it waits for (RB-3)', 'src/social/chat-store.js', ', ...levelsOf(b) };', ' };'],
  ['a not_in_clan answer keeps the tab (CN-2)', 'src/social/chat-store.js', "      if (error === 'not_in_clan' || error === 'not_in_party') this.refresh();\n", ''],
  ['the inbox drops the social event (FR-NUDGE)', 'src/social/realtime.js', ', social: () => { for (const fn of Array.from(box.social)) fn(); } },', ' },'],
  ['a burst of nudges reads once each (FR-NUDGE)', 'src/social/social-session.js', '    if (this._nudgeDue || this._dead) return;\n', '    if (this._dead) return;\n'],
  ['a nudge inside the gap reads at once (FR-NUDGE)', 'src/social/social-session.js', 'Math.max(0, this._nudgeAt + CHAT_LIMITS.friendsNudgeGapMs - this._nowMs())', '0'],
  ['an older read\'s answer replaces a newer one (FR-NUDGE)', 'src/social/social-session.js', '    if (seq < this._readShown) return true;\n', ''],
  ['a destroyed session keeps its inbox nudge (FR-NUDGE)', 'src/social/social-session.js', '    if (this._offNudge) this._offNudge();\n', ''],
  ['a friend\'s other hero is not named (FR-1)', 'src/shell/windows/friends.js', "at && d.by ? t('social.doing_by', { doing: at, name: d.by }) : at", 'at'],
  ['a person drops its slot (FR-1)', 'src/social/friends.js', 'slot: Number.isInteger(p.slot) && p.slot >= 0 && p.slot <= 32 ? p.slot : null };', 'slot: null };'],
  ['a held whisper keeps its old name (WH-2)', 'src/social/whispers.js', 'if (this._ids.has(l.id)) return this._rename(l) || joined;', 'if (this._ids.has(l.id)) return false;'],
  ['a re-read keeps lines the server no longer returns', 'src/social/chat-store.js', "const keep = this._held(tab).filter((l) => (tab === 'system' && l.system) || l.npc === true);", 'const keep = this.lines(tab);'],
];
const PAGE_MUTANTS = [
  ['[WH-7] All on screen reads what waited for days', 'src/shell/windows/chat-iron.js', 'if (c.unread && !c.waited)', 'if (c.unread)'],
  ['[WH-7] a line said now stays unread on All', 'src/shell/windows/chat-iron.js', 'if (c.unread && !c.waited)', 'if (false)'],
  ['[WH-7] eight tabs push the log out', 'src/styles/iron-chat.css', 'max-height: 84px; ', ''],
  ['[WH-7] the tab opened stands out of view', 'src/shell/windows/chat-iron.js', 'tabInView(body.querySelector(\'.hc-tabs\'));', ''],
  ['[WH-6] the log jumps as older lines come in', 'src/shell/windows/chat.js', '  if (hold) hold();\n', ''],
  ['[WH-6] a page of older lines reads as news', 'src/shell/windows/chat.js', 'list.lastElementChild !== newest', 'true'],
  ['[WH-6] the top of the log asks for nothing', 'src/shell/windows/chat.js', 'if (list.scrollTop < 40) TOPS.get(list)();', ''],
  ['[WN-3] a drawn event notice stands still', 'src/shell/windows/chat.js', "  if (l.reads) text(el.querySelector('.hc-body'), partsAt(l, now).map((p) => p.text).join(''));\n", ''],
  ['a Chat opened in town slides out over a four-seat hunt (CW-8d, QA pass 15)', 'src/shell/shell.js', 'w.contains(doc.activeElement), (at.left !== DOCK_EDGE && !uiIron(doc)) || (at.max !== null && at.max < minH))) continue;', 'w.contains(doc.activeElement), false)) continue;'],
  ['[WH-NAME] a name no friend holds is refused before the server is asked', 'src/social/chat-commands.js', ": { kind: 'whisper', id: null, name, body, ...(two ? { two } : {}) };", ": { kind: 'refuse', error: 'whisper_unknown' };"],
  ['[WH-NAME] a two-word name is only its first word', 'src/shell/windows/chat.js', 'wh.two ? await whispers.sendName(wh.two.name, wh.two.body) : null', 'null'],
  ['[WH-NAME] the note outlives her whisper', 'src/shell/windows/chat.js', "  if (named && social.whispers.known().some((p) => String(p.name).toLowerCase() === named)) { st.missing = null; st.msg = ''; }\n", ''],
  ['[WH-NAME] the player the server found gets no tab', 'src/social/whispers.js', '{ ok: true, tab: this.open(l.toId, l.toName) }', '{ ok: true, tab: null }'],
  /* QA pass 9 */
  ['Chat open in town stands over the hunt (CW-8b, CW-8d)', 'src/shell/shell.js', "if (hunting && aside.steps(", "if (false && aside.steps("],
  ['Esc passes by the Chat Enter opened (CW-8d)', 'src/shell/window-manager.js', '!rows.get(id).startsOpen || mine.has(id)', '!rows.get(id).startsOpen'],
  ['a card with no room shows its title alone (CW-8c)', 'src/styles/shell.css', '.hs-widget.is-hunt-topbar.is-coach-tight > .hs-pointer:not(.is-min) > .hs-coach-text { flex: 1 1 200px; min-width: 0; max-height: 3lh; overflow-y: auto; pointer-events: auto; }', '.hs-widget.is-hunt-topbar.is-coach-tight > .hs-pointer:not(.is-min) > :is(.hs-coach-text, .hs-coach-foot) { display: none; }'],
  ['the Crier sends a client price', 'src/shell/windows/chat-crier.js', "const r = await social.chat.cry(words, links, s.quote.price);", "const r = await social.chat.cry(words, links, 1);"],
  ['a paid line draws plain', 'src/shell/windows/chat.js', "'<li class=\"hc-line' + (l.crier ? ' is-crier' : '') + '\">", "'<li class=\"hc-line\">"],
  ['a paid line has no mark', 'src/shell/windows/chat.js', "(l.crier ? crierMarkHtml() + ' ' : '')", "''"],
  ['a paid line has no band', 'src/styles/hunt.css', 'background: var(--chat-crier-band); color: var(--gold-2); font-weight: 700; }', 'color: var(--gold-2); font-weight: 700; }'],
  ['a purse line pushes the custom gift under the Havora foot (CW-HAVORA-GIFT)', 'src/shell/windows/havora/works.js', "  if (purse < w.maxGift) return '';\n", ''],
  ['the Havora foot scrolls away (CW-HAVORA)', 'src/styles/windows.css', '.hv-foot { position: sticky; bottom: -12px; margin-bottom: -12px; padding: 6px 0 12px;', '.hv-foot { padding: 6px 0 12px;'],
  ['a sliver of the pane shows under the Havora foot (CW-HAVORA)', 'src/styles/windows.css', '.hv-foot { position: sticky; bottom: -12px; margin-bottom: -12px; padding: 6px 0 12px;', '.hv-foot { position: sticky; bottom: 0; padding: 6px 0 0;'],
  ['the Crier shows off Global', 'src/shell/windows/chat-crier-door.js', "prop(btn, 'hidden', !global);", "prop(btn, 'hidden', false);"],
  ['the Crier never re-reads', 'src/shell/windows/chat-crier.js', "  s.pending = false;\n  s.stale = true;\n", "  s.pending = false;\n"],
  ['a paid Crier line stays in the field', 'src/social/chat-store.js', "    this.spent(text, links);\n    if (b.line && this._take(b.line, false)) this._changed();", "    if (b.line && this._take(b.line, false)) this._changed();"],
  ['[WH-NAME] a sent line is taken from the field twice', 'src/shell/windows/chat.js', 'if (whisper) social.chat.spent(textNow, links);', "social.chat.draft = { text: '', links: [], rev: social.chat.draft.rev + 1 };"],
  ['a chat line never draws the title', 'src/shell/windows/chat.js', "const title = l.title ? ' <span class=\"hc-title\">' + esc(l.title) + '</span>' : '';", "const title = '';"],
  ['the input takes the Combat log\'s room back (CW-11)', 'src/styles/hunt.css', '.hc-pane.is-combat.is-on ~ .hc-input, .hc-pane.is-combat.is-on ~ .hc-msg:empty { display: none; }\n', ''],
  ['the filters stand open over the log (CW-11)', 'src/shell/windows/chat-combat.js', '<details class="hc-more">', '<details class="hc-more" open>'],
  ['a miss shows in the red of damage taken (CW-11)', 'src/styles/hunt.css', '.hc-line.is-quiet { color: var(--ink-3); }\n', ''],
  ['a filter folded away does not say it is off (CW-11)', 'src/shell/windows/chat-combat.js', "prefs.off.size ? t('controls.filter_off', { count: prefs.off.size }) : t('controls.filter')", "t('controls.filter')"],
  ['the bag\'s repaint closes every menu', 'src/shell/windows/inventory/index.js', 'closeFloatMenu(ctx.doc, st.sc.menuOwner || null);', 'closeFloatMenu(ctx.doc);'],
  ['the chat docks on the right', 'src/data/shell-windows.js', "height: 280, home: 'bl', resizable: true,", "height: 280, resizable: true,"],
  ['the chat is opaque', 'src/styles/hunt.css', '.hs-win[data-hs-win="chat"] { background: var(--chat-bg); }', '.hs-win[data-hs-win="chat"] { background: var(--modal-bg); }'],
  ['where the player put the chat is not kept (CW-7b)', 'src/shell/window-drag.js', 'if (dragging) keepPlace(id);', 'void dragging;'],
  ['the chat size is not kept', 'src/shell/window-sizes.js', "      character.setResidue('winSize',", "      void character; void ("],
  ['the level is dropped from a line', 'src/shell/windows/chat.js', "(l.level !== null ? esc(l.level) : '')", "''"],
  ['no unread dot', 'src/shell/windows/chat.js', "cls(b, 'is-unread', tt.unread > 0 && tt.id !== tab);", "cls(b, 'is-unread', false);"],
  ['the field swallows every key', 'src/shell/windows/chat.js', "    if (type === 'keydown' && ev.key === 'Escape') { tt.blur(); return true; }\n    return false;",
    "    if (type === 'keydown' && ev.key === 'Escape') { tt.blur(); return true; }\n    if (type === 'keydown') { t.value += ev.key; ev.preventDefault(); return true; }\n    return false;"],
  ['Esc keeps the focus', 'src/shell/windows/chat.js', "ev.key === 'Escape') { tt.blur(); return true; }", "ev.key === 'Escape') { return true; }"],
  ['a party member is not stamped', 'src/hunt-view/scene.js', "        out.ref = { player: { id: who ? who.id : null, name: (who && who.name) || m.name, slot: who ? who.slot : null } };", "        void who;"],
  ['the server ids are not read', 'src/session/party-sections.js', "    out.set(p.seat, { id: p.user, slot: Number.isInteger(p.slot) ? p.slot : null, name: name(p.name), dye: dyeKeyOf(p.colors) });", "    void p;"],
  ['the World names nothing on a right-click', 'src/world/world-boot.js', "if (pick) emit('entity', { hits: pick.hits, x, y }); }", "void pick; }"],
  ['the counter does not read the server\'s count', 'src/shell/widgets/online.js', '  const s = ctx.account && ctx.account.social;', '  const s = ctx.account;'],
  ['the lines never show (ON-4)', 'src/styles/shell.css', '.hs-online:focus .hs-online-by:not(:empty) { display: flex; }', '.hs-online:focus .hs-online-by:not(:empty) { display: none; }'],
  ['keyboard focus shows no lines (ON-4)', 'src/styles/shell.css', '.hs-online:hover .hs-online-by:not(:empty), .hs-online:focus .hs-online-by:not(:empty) {', '.hs-online:hover .hs-online-by:not(:empty) {'],
  ['the lines always show (ON-4)', 'src/styles/shell.css', '.hs-online-by { display: none; position: absolute;', '.hs-online-by { display: flex; position: absolute;'],
  ['a failed answer leaves the last lines up (ON-4)', 'src/shell/widgets/online.js', "  rows(el.querySelector('.hs-online-by'), lines, {", "  if (lines.length) rows(el.querySelector('.hs-online-by'), lines, {"],
  ['the chat stands over the widgets above its column (CW-8)', 'src/shell/shell.js', 'const tops = homes.length ? Array.from(', 'const tops = false ? Array.from('],
  ['the chat keeps its height under a widget (CW-8)', 'src/shell/hud.js', 'const max = Math.min(...over.map(room), at.max === null ? Infinity : at.max);', 'const max = at.max === null ? Infinity : at.max;'],
  /* the press is skipped only where the card is tight by design: a card that is NOT tight and hides its foot is still red */
  ['an open hunt card that is not tight hides its Don\'t show tips (CW-8)', 'src/styles/shell.css',
    ':is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min) > .hs-coach-foot { grid-area: 3 / 1 / 4 / 3; margin: 0; white-space: normal; }',
    ':is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min) > .hs-coach-foot { grid-area: 3 / 1 / 4 / 3; margin: 0; white-space: normal; display: none; }'],
  ['a log is not kept at its foot (CW-9)', 'src/shell/windows/chat.js', '    keepPinned(list);', '    void keepPinned;'],
  ['another screen lays out a chat line (CW-1)', 'src/styles/app.css', '.hero-body { display: flex;', '.hc-body, .hero-body { display: flex;'],
  ['a friend row keeps the name it was built with (FR-2)', 'src/shell/windows/friends.js', "  markPlayer(el, target(p));\n  text(el.querySelector('.hf-who'), p.name);",
    "  if (!el.hasAttribute('data-hs-player')) { markPlayer(el, target(p)); text(el.querySelector('.hf-who'), p.name); }"],
  ['a friend row targets the account, not its hero (FR-2)', 'src/shell/windows/friends.js', "slot: Number.isInteger(p.slot) ? p.slot : null });", 'slot: null });'],
  ['a mutual ask reads "Asked" (FR-2)', 'src/shell/windows/friends.js', '(r) => ASK_WORDS[r && r.state] || ASK_WORDS.requested);', '() => ASK_WORDS.requested);'],
  ['"Request sent" stands over the friend it became (FR-2)', 'src/shell/windows/friends.js', "if (sent < st.sent && st.msg === ASK_WORDS.requested) st.msg = '';", ''],
  ['a refused Unblock is silent (FR-2)', 'src/shell/windows/friends.js', "settle(ctx, body, st, actBlocks(ctx, body, el), '');", 'actBlocks(ctx, body, el);'],
  ['a blocked row keeps its first name (FR-2)', 'src/shell/windows/block-list.js', "patch: (el, p) => { text(el.querySelector('b'), p.name);", "patch: (el, p) => { if (!el.querySelector('b').textContent) text(el.querySelector('b'), p.name);"],
  ['a held chat line keeps its old name (CW-10)', 'src/social/chat-store.js', 'if (this._ids.has(l.id)) return this._rename(l);', 'if (this._ids.has(l.id)) return false;'],
  ['a drawn line never repaints its name (CW-10)', 'src/shell/windows/chat.js', ': lineEl(ctx, l)), patch: (el, l) => patchLine(el, l, now) });', ': lineEl(ctx, l)), patch: () => {} });'],
  ['Chat starts full on a new account (CW-12)', 'src/shell/start-open.js', 'defaultOn: !row.peek', 'defaultOn: true'],
  ['the plate of Chat stands over its open window (CW-12)', 'src/shell/widgets/chat-peek.js', "prop(b, 'hidden', ctx.wm.isOpen('chat'));", "prop(b, 'hidden', false);"],
  ['Chat never opens at start (CW-12)', 'src/shell/shell.js', '  wm.openAtStart((row) => !aside.asked(row) && (startShut(ctx, row) || aside.waits(row)));', '  void startShut;'],
  ['Chat open at start takes the caret (CW-12)', 'src/shell/windows/chat.js', "if (ctx.wm.takeCaret('chat') && can", 'if (can'],
  ['Enter closes the open Chat (CW-12)', 'src/shell/window-manager.js', 'return keyable(r.id) && (r.typing && isOpen(r.id) ? openWindow(r.id) : toggle(r.id));', 'return toggle(r.id);'],
  ['the player\'s close of Chat is not kept (CW-12)', 'src/shell/window-manager.js', '    if (rows.get(id).startsOpen) keep(id, false);\n', ''],
  ['Esc closes Chat like any window (CW-12)', 'src/shell/window-manager.js', 'const l = live().filter((id) => !rows.get(id).startsOpen || mine.has(id));', 'const l = live();'],
  ['a slot\'s tip stays under Chat at home (CW-12)', 'src/styles/hunt.css', '.hs-shell:not(:has(.hs-win:not(.is-leaving):is(:not(.is-home), .is-over))) > .hs-hud:has(', '.hs-shell:not(:has(.hs-win:not(.is-leaving))) > .hs-hud:has('],
  ['the menu is drawn inside the World', 'src/shell/windows/float-menu.js', "  doc.body.appendChild(el);\n  return el;", "  (doc.querySelector('.world-stage') || doc.body).appendChild(el);\n  return el;"],
  /* QA pass 16: an action against another player asks once */
  ['a menu question nobody answers stands for good (CW-4)', 'src/shell/context-menu.js', 'unask(); say(null); }, ASK_STANDS_MS);', 'unask(); say(null); }, 2147483647);'],
  ['Block goes on one press (CW-4, QA pass 16)', 'src/shell/context-menu.js', '        if (e.ask && asked !== e.id) {', '        if (false) {'],
  ['the menu\'s rows carry no question (CW-4, QA pass 16)', 'src/data/social-menu.js', "ask: 'Block {name}?' }", '}'],
];

function copySrc() {
  const tmp = mkdtempSync(join(tmpdir(), 'hr-chat-'));
  cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true, filter: (p) => !/[\\/]vendor[\\/]?/.test(p.slice(ROOT.length)) });
  return tmp;
}

async function main() {
  const at = process.argv.indexOf('--shots');
  const shots = at > 0 ? resolve(process.argv[at + 1] || 'chat-shots') : null;
  if (shots) await mkdir(shots, { recursive: true });
  const onlyPure = process.argv.includes('--pure');
  if (!process.argv.includes('--mutate')) {
    const fails = [...await pureRules(await load(ROOT)), ...(onlyPure ? [] : await pageRules(null, shots))];
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'chat-social: ' + fails.length + ' rule(s) RED'
      : 'chat-social: lines are the server\'s rows; one intent per send; the server\'s channels; unread; whispers; blocks; links; the one menu' + (onlyPure ? '' : '; the window in the page') + (shots ? ' (shots in ' + shots + ')' : ''));
    process.exit(fails.length ? 1 : 0);
  }
  /* --shard=K/N, as tests/boss-call-window.mjs reads it (N shards hold every mutant once). Malformed: exit 2, before a browser opens */
  const sh = process.argv.find((x) => x.startsWith('--shard')), sm = sh && /^--shard=(\d+)\/(\d+)$/.exec(sh);
  const shard = sm && +sm[1] >= 1 && +sm[1] <= +sm[2] ? [+sm[1], +sm[2]] : null;
  if (sh && !shard) { console.error('  HARNESS: bad ' + sh + ' (want --shard=K/N, 1 <= K <= N)'); process.exit(2); }
  const clean = await cleanControl(async () => [...await pureRules(await load(ROOT)), ...(onlyPure ? [] : await pageRules(null, null))]);
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (CL-n, CW-n, FR-n, ON-n ...); a copy that cannot load, a plant that does not parse, a page
     step that throws (a window a later step waits for never opens) or a line with no rule id is HARNESS, never a catch
     (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: both loops filed a throw as `threw:` and scored ANY fail
     line as the catch). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  /* --only=<text>: just the mutants whose name holds it (the rule tag in brackets, e.g. --only=FR-2). */
  const only = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7);
  const pick = (list) => (only ? list.filter(([name]) => name.includes(only)) : list).filter((_, i) => !shard || i % shard[1] === shard[0] - 1);
  for (const [name, file, from, to] of pick(PURE_MUTANTS)) {
    const tmp = copySrc();
    try {
      const text = readFileSync(join(tmp, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      console.log(report(name, await judge(async () => pureRules(await load(tmp))), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  for (const [name, file, from, to] of onlyPure ? [] : pick(PAGE_MUTANTS)) {
    const text = await readFile(join(ROOT, file), 'utf8');
    if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    const plant = { [file]: text.replace(from, to) };
    console.log(report(name, await judgePlanted(plant, () => pageRules(plant, null, { stopAtFirst: true })), counts));
  }
  const n = pick(PURE_MUTANTS).length + (onlyPure ? 0 : pick(PAGE_MUTANTS).length);
  console.log(exitOf(counts) ? 'chat-social --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'chat-social --mutate' + (shard ? ' --shard=' + shard.join('/') : '') + ': ' + n + '/' + n + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main();
