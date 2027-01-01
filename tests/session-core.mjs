#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/session-core.mjs — THE CLIENT'S SESSION RULES, ONE TEST PER RULE.
//
//   node tests/session-core.mjs           the rules (pure node, no network)
//   node tests/session-core.mjs --mutate  every planted defect must turn a rule RED
//
// mutant-anchors: src/session/ src/net/auth.js src/net/supabase-bootstrap.js src/app/sign-in.js
// mutant-writes-tree: no — mutants are planted into a temp copy of src/session + src/net/auth.js + src/net/supabase-bootstrap.js + src/hunt-view + src/data + src/core
//
//   ENV-1  a full envelope REPLACES the record: a key the new one lacks is gone
//   ENV-2  an older envelope is refused; the same version restates
//   ENV-3  a frame is the whole character (2026-12-25-frame-push-revive.sql): it REPLACES the record like
//          a load (a key it lacks is gone) and carries the residue its envelope holds
//   ENV-4  frames: not before the first load, never duplicate/reorder, never a frame whose number is not
//          its envelope's version
//   ENV-5  malformed / not ok / no `state` answers change nothing
//   ENV-6  the record is frozen and never aliases the server's object
//   DELTA-1 a delta frame (1076-frame-delta.sql) is whole only on the copy it was cut from, and there it IS the
//          server's envelope at its frame; on any other copy, or malformed, it is nothing
//   DELTA-2 the session's chain: a join asks for a whole next frame (hr_frame_rebase), a delta on the chain replaces
//          the record whole, an orphan delta changes nothing and asks once (paced), the chain moves on every frame
//   GLANCE-1 a glance (1184-frame-slim.sql) is judged apart: well formed, after the first load, newer than the record and the
//          glance held; never a whole frame
//   GLANCE-2 a glance sits BESIDE the record: the record is untouched, the strip (and its tab) reads the glance, a whole frame at
//          its version ends it; off screen it asks nothing, on screen the hero reads itself whole
//   GLANCE-3 before a screen shows a hero, its record is at least its newest glance (one read at most); a read that never lands
//          still lets the screen go
//   GLANCE-4 a glance's purse and Storage reach every other hero (raise-only), the depot stays the whole answers'
//   RES-1  the residue is an allowlist: unknown client_state fields never arrive
//   RES-2  a setting put and handed back in the server's own key order is seen back (another device's change then shows)
//   ISO-1  two characters never share a record, a topic, a listener or a residue write
//   ISO-2  a frame for one character changes only that one
//   CHAN-1 every join of a character's topic re-reads the character once (hello); a dropped
//          channel is left and re-joined after a backoff
//   CHAN-3 a leave from inside the channel's own status callback (removeChannel echoes CLOSED)
//          leaves once and schedules one reconnect, never recursing (live v0.2.6)
//   CHAN-2 a frame never asks the engine, not even across a version gap: the frame IS the state
//   HUNT-3 a frame while a hunt is open DEFERS the re-read a whole delay (the poll is the fallback): a
//          character fed by frames sends no hello while the frames come
//          (never an ask for a start point: no frame carries one, and none counts against it)
//   BACK-1 a hero switched to, or a page shown again, whose one settle brought nothing asks again within a second
//   SETUP-PEER a setup saved mid-hunt on a hero not on screen makes the hero on screen ask for a start point at once (its party-mate's
//          new Target reaches the prediction within the live ask, not a poll later; Tyler 12-20)
//   HUNT-4 the push is the feed: an unviewed hunter fed a frame every 10 s makes no call; a lost channel brings
//          the re-read at once (not a whole deferral later), a flapping one asks once, a quiet one keeps its minute
//   HUNT-5 a hero not on screen whose hunt ended while its channel was down reads it once when the channel is back
//   ASK-1  one character sustains at most 6 engine asks a minute (the accrue budget is the ACCOUNT's 30): a
//          frame never asks (it is the whole character) and a re-join while hunting asks nothing (the armed
//          re-read restates it), a refusal holds the asking, in town one hello is in flight and a re-join storm
//          is paced yet caught up (live 10-23)
//   ASK-2  a four-hero leave-together: a not-due answer at the record's version is not re-read in full, the close
//          is backed off past leave_at; no refusal, at most 7 asks and 2 full reads a hero, every hero sees its end
//   ASK-3  a hunter's idle answer at a version its record holds WHOLE (a load, a settle answer, or ANY pushed frame:
//          a frame is the whole character) is not re-read in full; in town a copy older than wholeFreshMs always is (a
//          party invite moves no version)
//   JOIN-READ a hero opened on the roster's answer is read ONCE on the way in: its join's settle answers "nothing to
//          pay" at the version just read whole and asks no second hr_load (baseline 2026-11-10: two a hero, eight for
//          four). A version the server moved, a roster answer wholeFreshMs old by the time the ask leaves, and a
//          re-join later all still read
//   ASK-6  A HUNT'S END IS ASKED WHEN IT IS ON SCREEN (QA pass 12): the ask says `confirm: 'end'`, a pushed frame never puts it off,
//          a save asked behind it asks its own, and one asked behind a confirm goes after it as the end's
//   CLOCK-END an unviewed hero's stamina running out is asked once, when it does (QA pass 11: up to 90 s late on its owner's other
//          pages); never before, never with the page away, and a hero on screen keeps its own poll
//   HELLO-1 an idle settle answer ({accrued:false}) is never applied as the character: the full read follows
//   HUNT-1 while the server holds a hunt open the character asks the hunter's settle every huntPollMs
//          (attended): the track reaches the timeline; the envelope that says it ended stops the asking
//   TOWN-1 the town re-read's clock (town-poll.js townAskDue, driven through its caller settleAwaySeat): one read per
//          townPollMs since the later of the last ask and the last answer, never two in flight. (The fuel run's re-reads,
//          watchTown and the spent bench of report #68, TOWN-2, left with the fuel runs and the old Inner Flame skill,
//          lane/cloud-retire-flame-skill 2026-12-05: no town pointer is left to watch)
//   HUNT-2 a pending leave is settled at once (away-owed time) and its envelope replaces the open hunt
//   LEAVE-1 a pending leave's close is re-read a hair after the SERVER's leave_at (server clock), moving
//          an armed poll earlier; the closing envelope ends the hunt and the re-reads stop
//   LEAVE-2 a refused settle after a pending leave is followed by the plain read (leave_at is shown)
//   LEAVE-3 the countdown starts from the leave's own answer (the settle after it still out): whole
//          seconds >= 1 to leave_at, then "now" (never 0 or negative), then "late" a leaveLateMs past
//          it, and the close is still asked while it is late; the next hunt shows none
//   ACC-1  at most the server's concurrent limit open (within the tab's ceiling); close frees a place
//   ACC-4  the limit is the SERVER's (account.max_concurrent): a smaller one holds, an unstated one
//          allows one character, a larger one is capped by the tab's ceiling
//   AWAY-TAB a glance at another tab changes nothing; hidden past awayAfterMs a page asks and hears nothing; shown again, a viewed hunter
//          its own settle, every other hero its topic joined FIRST, then ONE hr_boot for them all (1183-boot-one-read.sql)
//   BOOT-ONE a reload joins its heroes' topics FIRST, then ONE hr_boot: each opens on its answer, its join asks nothing, the answer is
//          its push base (a delta on it applies), a frame from before it is no news, frames before the open go in after
//   OPEN-ORDER the social side starts after a hero's 'opened' is told (its own poll stamps that hero; no stamp-on-open poll after it)
//   START-YARD a party's Start sends a seat training after its job home first, then starts; a training seat is not out hunting
//   START-ENV a party's Start answers with the own heroes it moved (`envelopes`): taken, ONE round trip, nothing read after
//   START-YARD a party's Start sends a seat training after its job home first, then starts; a training seat is not out hunting
//   VIEW-2 switching the viewed character asks the newly viewed one ONE settle and nothing else: statuses,
//          topics, listeners and every other character's calls are exactly as before
//   VIEW-3 only the viewed character streams live (CLAUDE.md §6): in a four-hero party hunt the viewed one asks
//          at most 5 a minute, an unviewed one makes NO call (its frames are its feed: 11-19 server audit row 5); a switch
//          minutes later shows the server's state at once; an unviewed hero's hunt end reaches its record by its frame
//   ACC-2  the roster is the server's owned slots (hero_slots), bounded; a slot whose
//          character has no name (hr_load needs_name) reads as unnamed, not as a hero;
//          create is ONE hr_create_hero with the name, the four colours and an idem key
//   ACC-6  the roster is ONE read (hr_boot: every owned slot), and the account's other heroes open at once after Play, within
//          the limit
//   QUOTE-1 a priced press the server refused (quote_changed, the bar already full) re-reads the hero before it resolves: the quote
//          shown is the server's, for every verb that sends a quoted price; an answer that is no refusal reads nothing
//   REFUSE-A20 (the full-game sweep's A20, two tabs) a refused ask of the hero's own leaves no stale screen: the engine's refusal
//          carries the whole character and is the record (no read on top); a Postgres verb's refusal re-reads ONCE; a dropped
//          network or a rate limit reads nothing
//   REFUSE-ASKVIA (A20, the class) every askVia call site is classified; each module intent on the shared rule (quoted-ask.js
//          afterRefusal), driven: a refusal re-reads the hero ONCE, a dropped network or a rate limit reads nothing
//   ACC-5  four hero slots, nothing for sale (1036): the account holds no offer and no purchase; create sends the
//          picked starter set (p_set) with its key; every hero opened holds the ACCOUNT's coach (1039)
//   ACC-COACH what the coach taught is the account's (src/session/account-coach.js): the load reads the server's row, a mark
//          sends only new, well-shaped ids with a key, a stale answer never takes a card back, and another hero passes a
//          taught card by except a weapon's own first move
//   ACC-FARM the farm land is the account's: hero 0 plants and hero 1 (open beside it) sees the plot
//          at once; hero 1 harvests it as itself (its slot) and hero 0 sees it gone
//   PEERS-1 ONE PARTY, EVERY OWN HERO IN IT (party-peers.js, QA pass 10): whichever verb moved it (a join, a leave, a kick, the rule, the
//          leader), an open own hero whose read of that party is older and other is re-read once; nothing differs, nobody is read; two
//          heroes the server tells different things never go round; a second tab hears a party that changed, and a forged word reads nothing
//   TOWER-1 a hero's climb that ends (a new tower.last) re-reads every other open hero once (the board is everyone's); a first read
//          and the same last climb again read nobody
//   ACC-3  the closed-game answer (403 hr_closed) is noticed, never retried as play
//   ACC-5  a hero the server no longer holds closes in the tab; its pending residue reaches no later hero in that slot
//   NET-1  the engine is asked in the database's region (forceFunctionRegion from SUPABASE_CONFIG)
//   OUT-1  sign-out clears every copy of the session (device + tab, sb-*, retired keys, tab id) and closes every character
//   OUT-2  sign-out tells the server its client is gone (report #78: the players-online count kept a signed-out account's
//          idle heroes for 61 to 71 s): ONE hr_presence_leave with no argument, after the social poll has stopped and every
//          hero has closed, before the login is forgotten; a refusal, a dead network, a throw or an answer that never
//          comes (one bounded wait of a few seconds) never holds the sign-out
//   TAB-1  the tab id is stable within a tab and new for a new tab
//   COPY-1 sign-up/reset copy never reveals whether an email has an account (by code or by message); no "open beta"/"invite code"
//   COPY-2 a refused sign-up, sign-in or new password says WHY, read by supabase-js's error.code, then status, then
//          message: too short, leaked, address refused, too many tries, sign-ups closed, not confirmed yet; the
//          generic line only for an unknown refusal, "in a minute" only for too many tries; a short password never
//          leaves the client; the create and set-password forms say the rule under the Password field (Tyler 10-24)
//   TOK-1  a token about to expire is refreshed BEFORE the call; the call carries the new one
//          (live 2026-10-20: a background tab sent a token dead for 14 h, 805 times)
//   TOK-2  a 401 renews the token once and retries that call once, never more
//   TOK-3  a refresh the server refuses ends the session: 'expired' once, and no further call is sent
//   TOK-4  two characters in one tab share ONE refresh
//   TOK-5  waking a hidden tab checks the token before the next call
//   TOK-6  THE BOOT READ NEVER WAITS ON THE AUTH LOCK (live v0.2.74, QA: a third of reloads took 5.7-11.7 s to
//          the roster behind gotrue's 'lock:hr-auth'): with supabase-js's getSession held, a stored session that
//          still lasts is read at once; a stale one is still supabase-js's to refresh
//   TOK-7  A THROWN ERROR IS NOT A REFUSAL (a lock that failed, say): the session stays and nobody hears 'expired';
//          an auth error the server threw still ends it
//   TOK-8  A LOGIN THE AUTH SERVER COULD NOT RENEW IS KEPT (audit 2026-12-17 client #1): an expired stored login and the network down
//          at boot read as unreachable, not signed out (the boot shows Reconnecting); a login the auth server refused does not
//   VIEW-1 the world view reads only the character's record and its own scratch
//   LVL-0  outside src/core and its data no module takes a level curve from src/core/xp.js or reads level_xp
//          (CURVE_USE, empty since lane/c-skills-from-server: an exception needs its why): the browser cannot work a
//          Level or a skill's level or bar out
//   LVL-1  the Level, its XP marks, the roster's Level and a Level gate are the envelope's `level` block
//          (hr_level_block), fed a block that DISAGREES with this build's curve for the same Level XP
//   LVL-2  no `level` block (or a broken one) draws no Level anywhere: never this build's curve as a fallback
//   LVL-3  a hunt on screen: the pushed frame's Level replaces the load's at once, the Level XP unmoved
//   REST-1 a hero in town rests on every screen, read or not (QA pass 10): the stamina SHOWN is the server's read at the server's clock now
//          by the engine's own rest step, to the cap; what a gate reads is the read itself; a hunter spends by the same step; a clockless one's never moves
//   WATCH-1 the server's watched mark (`watched`, 1060-watched-stamp.sql) is REPLACED by every envelope and read in the stamp's shape,
//          each field the server's or dropped (the away card's baseline: shell-core R3w)
//   LOOK-1 the hero you play wears its OWN party seat's look (by `self_seat`), never another seat's: in town no seat has a unit, so
//          the server's `self` and every town seat's `unit` are null together (QA9 #1: Corwin drawn in Bramwell's, then Mirelle's look)
//   LVL-4  the browser closed: the stamp keeps the server's Level, and the return line names the two
//          Levels the server said (the hunt ran on the server meanwhile)
//   SKL-1  a skill's bar (fill, pending segment, 'N XP to L+1', 'Mastered') draws the envelope's `skill_levels` cell
//          (hr_skill_block), fed one that DISAGREES with this build's curve for the same XP (lane/c-skills-from-server)
//   SKL-2  no section (or a broken cell) draws no bar, never this build's curve; a pushed frame's marks replace the load's
//   (SKL-3, the town ticker's burn check, retired with the bench: 09-crafting 4.17, lane/bench-cut-client)
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-5, step "Client session rules"):
//  THE REBUILT CLIENT (2026-10-17). session-core: one rule per session law
//  (envelope replace, frame order, residue allowlist, per-character
//  isolation, the concurrent cap, sign-out clears every copy, the tab id,
//  honest sign-up copy, channel re-join/hello). client-intent-surface: the
//  client's whole RPC surface, pinned. client-module-size: no module over
//  600 lines. Each with its mutation proof. Pure node, seconds.
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { harnessFail, judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

async function load(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  return {
    E: await import(u('src/session/envelope.js')),
    R: await import(u('src/session/residue.js')), RP: await import(u('src/session/residue-put.js')),
    C: await import(u('src/session/character-session.js')),
    A: await import(u('src/session/account-session.js')), RO: await import(u('src/session/roster-read.js')),
    AC: await import(u('src/session/account-coach.js')), GW: await import(u('src/session/gm-wall.js')),
    S: await import(u('src/session/server.js')),
    AU: await import(u('src/net/auth.js')),
    NB: await import(u('src/net/supabase-bootstrap.js')),
    AR: await import(u('src/data/account-rules.js')),
    SI: await import(u('src/app/sign-in.js')),
    CFG: await import(u('src/session/config.js')), INV: await import(u('src/shell/windows/inventory/state.js')), MKT: await import(u('src/shell/windows/market/state.js')),
    TP: await import(u('src/session/town-poll.js')),
    PS: await import(u('src/session/party-sections.js')),
    PI: await import(u('src/session/party-intents.js')),
    PH: await import(u('src/session/party-home.js')),
    OV: await import(u('src/session/offer-view.js')),
    I: await import(u('src/session/item-sections.js')),
    FI: await import(u('src/session/farm-intents.js')),
    FS: await import(u('src/session/farm-sections.js')),
    XP: await import(u('src/core/xp.js')),
    /* the Level's readers and three of its surfaces (LVL-0 .. LVL-4), and the tree the modules came from (LVL-0 reads its imports) */
    CS: await import(u('src/session/character-sections.js')),
    GG: await import(u('src/shell/gear-gate.js')),
    AWAY: await import(u('src/shell/away-recap.js')),
    /* the server's watched mark (WATCH-1) */
    HS: await import(u('src/session/hunt-sections.js')),
    LOOK: await import(u('src/session/hero-look.js')),
    ITEMS: (await import(u('src/data/items.js'))).ITEMS,
    LEVEL_REQ: (await import(u('src/data/gear-tiers.js'))).LEVEL_REQ,
    /* a skill's bar (SKL-1, SKL-2) */
    SW: { ...await import(u('src/shell/windows/skills.js')), ...await import(u('src/shell/skill-bar.js')) },
    /* the priced presses outside the session (QUOTE-1) */
    TI: await import(u('src/session/training-intents.js')),
    HI: await import(u('src/session/home-intents.js')),
    /* the glance beside the record (GLANCE-1 .. GLANCE-4; 1184-frame-slim.sql) */
    GL: await import(u('src/session/glance.js')),
    CM: await import(u('src/shell/command-model.js')),
    BASE: base,
  };
}

const UID = '11111111-2222-3333-4444-555555555555';
const env = (version, extra) => Object.assign({ ok: true, version, state: { gold: 1 } }, extra || {});
/** A pushed frame as hr_frame_payload sends it: the whole envelope at its own version. */
const sframe = (version, extra) => ({ t: 'state', frame: version, env: env(version, extra) });

function memStore() {
  const m = new Map();
  return { get: (k) => (m.has(k) ? m.get(k) : null), set: (k, v) => { m.set(k, String(v)); return true; }, remove: (k) => { m.delete(k); },
    keys: () => Array.from(m.keys()), _m: m };
}

/** A fake server: per-slot envelopes, a call log, optional closed answers. */
function fakeServer(bySlot, o = {}) {
  const calls = [];
  const answer = (body) => ({ ok: true, status: 200, body, closed: false });
  return {
    calls,
    rpc: async (name, args) => {
      calls.push([name, args]);
      if (o.closed) return { ok: false, status: 403, body: { code: 'hr_closed' }, closed: true };
      if (name === 'hr_load') return answer(bySlot[args.p_slot] || { ok: false, error: 'no_character' });
      /* the start read: ONE request, each hero it answers logged as that hero's read ('hr_boot:read') */
      if (name === 'hr_boot') return answer(bootAnswer(args, (s) => { calls.push(['hr_boot:read', { p_slot: s }]); return bySlot[s] || { ok: false, error: 'no_character' }; }, o.boot));
      if (name === 'hr_put_client_states') return answer(o.putAnswer ? o.putAnswer(args) : { ok: true });
      if (name === 'hr_create_hero') return answer(args.p_name === 'Taken' ? { ok: false, error: 'name_taken' } : { ok: true, slot: args.p_slot, name: args.p_name, created: true });
      return answer({ ok: false, error: 'unknown' });
    },
    accrue: async (body) => { calls.push(['accrue', body]); return answer(Object.assign({ accrued: true }, bySlot[body.slot])); },
  };
}

/** A fake channel hub: topic -> handlers; send(topic, payload) delivers a frame. */
function fakeHub() {
  const topics = new Map();
  return {
    topics,
    channel: (topic, onMessage, onStatus) => { topics.set(topic, { onMessage, onStatus }); return () => topics.delete(topic); },
    send: (topic, payload) => { const t = topics.get(topic); if (t) t.onMessage(payload); },
  };
}
const timers = { setTimer: () => 0, clearTimer: () => {} };

/* REFUSE-ASKVIA's table: EVERY askVia call site in src/session and src/social, by file. `rule`: the sites that hold the one rule of
   a refused ask (quoted-ask.js afterRefusal), each driven by ASKVIA_RULE_CALLS; `read`: a read (its refusal is no news); `account`:
   an account's ask (no hero to re-read); `rpcs`: the RPCs that share the `rule` sites, when more than the sites; `own`: a site that still keeps its module's own refusal handling (the next lane moves it). */
const ASKVIA_SITES = Object.freeze({
  'src/session/boss-intents.js': { rule: 2 },
  'src/session/carry-intents.js': { rule: 1 },
  /* 1562-world-boss.sql: Enter and Claim share one askVia on the one rule; both RPCs are driven */
  'src/session/world-boss.js': { rule: 1, rpcs: 2 },
  'src/session/carry-on-intents.js': { rule: 2, read: 1, own: 1 },
  /* Boss Trials (3281-boss-trials.sql): the board and the fight to watch are reads; a try moves nothing of the hero but a title, and it re-reads that itself */
  'src/session/boss-trials.js': { read: 2, own: 1 },
  'src/session/recruit-intents.js': { rule: 1 },
  'src/session/company-intents.js': { rule: 1 },
  'src/session/danger-intents.js': { rule: 1 },
  'src/session/farm-intents.js': { rule: 6 },
  'src/session/farm-tend.js': { rule: 1 },
  'src/session/hearth-intents.js': { rule: 1 },
  /* lane/cloud-company-flame (1063-flame-temper.sql's verbs, lit by 1160): the Hearth panel's Burn and its stoke rule, each on the one rule */
  'src/session/flame-intents.js': { rule: 2 },
  'src/session/hunt-after-intents.js': { rule: 1 },
  'src/session/loot-intents.js': { rule: 2 },
  'src/session/tally-intents.js': { rule: 4, read: 1 },
  /* lane/tally-party (1177-tally-party.sql): a party tally card's Take or No thanks and the follow setting, one askVia each on the one rule */
  'src/session/tally-party.js': { rule: 2 },
  'src/session/target-intents.js': { rule: 1 },
  /* 3592-account-quests.sql: a finished quest's Claim, one askVia on the one rule */
  'src/session/quest-intents.js': { rule: 1 },
  /* 1510-1512 (unopened Rares): Open and Auto Open share one ask() in rare-open.js, on the one rule */
  'src/session/rare-open.js': { rule: 1 },
  'src/session/town-intents.js': { rule: 2, read: 2 },
  'src/session/home-intents.js': { rule: 1 },
  'src/session/training-intents.js': { rule: 5 },
  'src/session/faction-intents.js': { rule: 1 },
  'src/session/hero-color-intents.js': { read: 1, rule: 1 },
  'src/session/outfit-intents.js': { rule: 1 },
  /* 2970-gift-looks.sql: the Christmas pick, one askVia on the one rule */
  'src/session/gift-look.js': { rule: 1 },
  /* 3593-daily-rewards.sql: the Premium daily reward's claim, on the one rule */
  'src/session/daily-reward.js': { rule: 1 },
  /* 1263-crowns-book.sql: keeping a store look for Crowns, one askVia on the one rule */
  'src/session/crown-intents.js': { rule: 1 },
  'src/session/weapon-glow-intents.js': { rule: 2 },
  'src/session/mount-intents.js': { rule: 2 },
  'src/session/hall-works-intents.js': { rule: 1 },
  /* 1238-party-join-with.sql: a friend's Join with the account's share, and Leave party together, on the one rule */
  /* Bring All asks through inviteOwn, a seat at a time, and reads its heroes once (readSeated) */
  'src/session/party-intents.js': { rule: 14, rpcs: 14 },
  /* lane/hunt-drops-3 (1438-ground-caches.sql): open, pick and open-under-a-plan share one press on the one rule, driven by its Open */
  'src/session/ground-caches.js': { rule: 1 },
  'src/session/preset-intents.js': { rule: 1 },
  'src/session/title-intents.js': { rule: 1 },
  /* 1992-store-buyback.sql: buying a sale back, one askVia on the one rule */
  'src/session/buyback-intents.js': { rule: 1 },
  /* the Trait piece's wear and sale (1072-piece-verbs.sql): one ask, every verb; a Signature's upgrade (2833) and several sold at once (3266) go through the first */
  'src/session/piece-intents.js': { rule: 1, rpcs: 3 },
  /* Salvage (3690-salvage.sql): the press and the second Trait, one askVia each; what a press says is tests/salvage-client.mjs's */
  'src/session/salvage.js': { rule: 2 },
  'src/session/storage-chests.js': { rule: 1 },
  /* 1992-store-buyback.sql: a line sold to the Shop, bought back whole, one askVia on the one rule */
  'src/session/buyback-intents.js': { rule: 1 },
  /* lane/hunt-equip (1175-hunt-equip.sql): an upgrade put on in a hunt, one askVia on the one rule */
  'src/session/hunt-equip-intents.js': { rule: 1 },
  /* lane/imbue-live (1136-imbue-live.sql lights hr_imbue_apply): an imbuement onto a slot at the shown fee, one askVia on the one rule */
  'src/session/imbue-intents.js': { rule: 1 },
  /* lane/temper-pane: a Temper rank and a re-seat at the shown price, one askVia each on the one rule */
  'src/session/temper-intents.js': { rule: 2 },
  /* the Talents (1946-talent-roads.sql): learn, the Armor Expertise, auto-spend, the reset, and a build saved, used and deleted, one askVia each on talent-intents.js press */
  'src/session/talent-intents.js': { rule: 7 },
  /* lane/carry-over (1144): Carry over at the quoted fee, one askVia on the one rule (registered by lane/talents-ux: it was in no row, red on 496f5b17e3) */
  'src/session/carry-over.js': { rule: 1 },
  /* lane/trait-reroll (1368-trait-reroll.sql, 1369-party-guide.sql): the paid reroll and its pick through one press, and a guide's share */
  'src/session/trait-reroll.js': { rule: 1 }, 'src/session/party-guide.js': { rule: 1 },
  /* 2672-hearth-molds.sql: parts in and out of a mold, the forging and its pick, one askVia on the one rule; all four RPCs are driven */
  'src/session/hearth-forge.js': { rule: 1, rpcs: 4 },
  /* lane B1 (1071-work-blocks.sql): the standing block rule and its offer, one askVia each on the one rule */
  'src/session/time-intents.js': { rule: 2 },
  /* lane/sw3-works-client (1099-hall-work-buy.sql): the hall's next work at the quote the player saw, one askVia on the rule (registered by lane/sw4-works-plan) */
  'src/session/hall-works-intents.js': { rule: 1 },
  /* a town job's start, its end (1073-k1-job-slice.sql), an order by amount (1645-work-amounts.sql), a bench tier
     (1502-work-benches.sql) and a tool's fitting (1693-tool-fittings.sql), one askVia each on the one rule */
  'src/session/trade-intents.js': { rule: 5 },
  /* 1687-job-then-train.sql: the skill trained after a job, one askVia on the one rule */
  'src/session/job-then-intents.js': { rule: 1 },
  'src/session/job-queue.js': { rule: 1 },
  /* lane/a29-trade (1092-market-reserved.sql): an offer to a player and its decline, one askVia each on the one rule */
  'src/session/offer-intents.js': { rule: 2 },
  /* `own` for now: another lane is editing each of these files (Coordinator 2026-11-18); each moves onto the rule after it lands */
  'src/session/hallmark-intents.js': { own: 1 },        // the jewelry lane
  'src/session/storage-intents.js': { own: 1 },         // the UI lane (Storage's bulk moves)
  'src/session/tower-intents.js': { own: 1 },           // the Catacombs lane (its RE_READS list)
  'src/session/preset-read.js': { read: 1 },
  'src/session/honor-roll.js': { read: 1 },
  /* 1325-mod-force-rename-heroes.sql: the free name of a hero on a moderator's placeholder, one askVia on the one rule */
  'src/session/name-intents.js': { rule: 1 },
  /* 2070-gm-lock.sql: every Game Master ask goes through the lock, and the lock's own calls: an account's asks, no hero to re-read */
  'src/session/gm-lock.js': { account: 2 },
  'src/social/blocks.js': { account: 1 },
  'src/social/chat-store.js': { account: 2 },
  'src/social/friends.js': { account: 1 },
  'src/social/whispers.js': { account: 1 },
  /* lane/c-social (FB-12): one askVia each, in a shared helper. The clan's verbs and the friend link are the ACCOUNT's (25-7, GR-72);
     the one hero intent among them, founding a clan, re-reads the founding hero after every answer (clan-intents.js found). */
  'src/session/clan-intents.js': { account: 1 },
  'src/social/friend-link.js': { account: 1 },
  /* 1650-friend-marks.sql: a friend's heroes (a read) and the star or note on a friend, both the account's */
  'src/social/friend-more.js': { account: 1, read: 1 },
  /* 1326-player-reports.sql: a report is the account's ask (no hero changes) */
  'src/social/player-report.js': { account: 1 },
});
const quoting = (body) => ({ server: { rpc: async () => ({ ok: true, status: 200, closed: false, body }) } });
/* [file, export, the RPC it sends, its arguments after (account, cs), or a function of the hero and the module making them]: one row per distinct
   RPC of every `rule` site. */
const ASKVIA_RULE_CALLS = Object.freeze([
  ['src/session/name-intents.js', 'nameHero', 'hr_character_name_set', ['Wren Tallow']],
  ['src/session/quest-intents.js', 'claimQuest', 'hr_quest_claim', ['first_hunt']],
  ['src/session/boss-intents.js', 'callOut', 'hr_boss_call', ['rat_king', 1, 0]],
  ['src/session/boss-intents.js', 'openHall', 'hr_boss_hall_enter', ['krells_hall']],
  ['src/session/world-boss.js', 'enterWorldBoss', 'hr_world_boss_enter', []],
  ['src/session/world-boss.js', 'claimWorldBoss', 'hr_world_boss_claim', []],
  ['src/session/carry-intents.js', 'carryIntoHunt', 'hr_hunt_restock', ['cooked_shrimp', 5]],
  ['src/session/carry-on-intents.js', 'carryOn', 'hr_carry_on', [0, null, []]],
  ['src/session/carry-over.js', 'carryOver', 'hr_carry_over', ['11111111-1111-4111-8111-111111111111', { base: 'steel_boots', quote: { ok: true, fee: 30218 } }]],
  /* each presses only at a held quote, so its own read is answered first */
  ['src/session/hearth-forge.js', 'fillMold', 'hr_mold_fill', [{ id: '22222222-2222-4222-8222-222222222222' }, { rat_tail: 5 }]],
  ['src/session/hearth-forge.js', 'emptyMold', 'hr_mold_empty', [{ id: '22222222-2222-4222-8222-222222222222' }]],
  ['src/session/hearth-forge.js', 'forgePiece', 'hr_forge', [{ id: '22222222-2222-4222-8222-222222222222' }, { id: '11111111-1111-4111-8111-111111111111', forgeFee: 80000 }]],
  ['src/session/hearth-forge.js', 'pickForged', 'hr_forge_pick', [{ id: '11111111-1111-4111-8111-111111111111', forge: { offer: ['first_rank', 'last_file'] } }, 'last_file']],
  ['src/session/trait-reroll.js', 'rerollTrait', 'hr_trait_reroll', async (cs, mod) => {
    mod.askReroll(quoting({ ok: true, why: null, traits: [{ trait: 'first_rank', rank: 1, fee: 5, shows: 2 }], offer: null, offer_for: null, version: 1 }), cs, '11111111-1111-4111-8111-111111111111', true, null);
    await new Promise((r) => setTimeout(r, 0));
    return ['11111111-1111-4111-8111-111111111111', 'first_rank'];
  }],
  ['src/session/ground-caches.js', 'openCache', 'hr_cache_open', async (cs, mod) => {
    mod.askCaches(quoting({ ok: true, caches: { cache_mill_cellar: { fee: 5, coin: 1 } }, offer: null, day: { done: 0, max: 3 }, press: 5 }), cs, true, null);
    await new Promise((r) => setTimeout(r, 0));
    return ['cache_mill_cellar'];
  }],
  ['src/session/party-guide.js', 'hireGuide', 'hr_guide_hire', async (cs, mod) => {
    const seat = (n) => ({ seat: n, name: 'Seat' + n, level: 60, weapon: 'blade' }), read = cs.read.bind(cs);
    cs.read = (k) => (k === 'party' ? { id: '11111111-1111-4111-8111-111111111111', hunt: null, max: 5, self_seat: 0, leader_seat: 0, members: [seat(0), seat(1)] } : read(k));
    mod.askGuide(quoting({ ok: true, why: null, state: 'none', guide: null, shares: 0, share_max: 4, fee: 5, guides: [{ guide: 'tracker', luck_pm: 60 }], paid: [] }), cs, true, null);
    await new Promise((r) => setTimeout(r, 0));
    return ['tracker'];
  }],
  ['src/session/carry-on-intents.js', 'setCompanyLine', 'hr_company_line_set', ['wear_upgrades', 'off']],
  ['src/session/recruit-intents.js', 'recruitCompany', 'hr_recruit_company', [['Wren', null, null], '00000000-0000-4000-8000-00000000c0de', ['mage', null, null]]],
  ['src/session/buyback-intents.js', 'buyBack', 'hr_store_buyback', [{ sale: '41', item: 'rat_tail' }]],
  ['src/session/company-intents.js', 'setHeroPlan', 'hr_hero_plan_set', ['mill_cellar']],
  ['src/session/danger-intents.js', 'setDepthLimit', 'hr_hunt_depth_limit_set', [25]],
  ['src/session/rare-open.js', 'openRare', 'hr_piece_open', [{ id: '11111111-1111-4111-8111-111111111111' }]],
  ['src/session/flame-intents.js', 'burnRemains', 'hr_flame_burn', ['bones', 1]],
  ['src/session/flame-intents.js', 'setStoke', 'hr_flame_stoke_set', ['off']],
  ['src/session/farm-intents.js', 'plantCrop', 'hr_farm_plant', [0, 'turnip']],
  ['src/session/farm-intents.js', 'waterPlot', 'hr_farm_water', [0]],
  ['src/session/farm-intents.js', 'harvestPlot', 'hr_farm_harvest_replant', [0, true]],
  ['src/session/farm-intents.js', 'harvestPlot', 'hr_farm_harvest', [0, false]],
  ['src/session/farm-intents.js', 'clearPlot', 'hr_farm_harvest_clear', [0]],
  ['src/session/farm-intents.js', 'upgradePlot', 'hr_farm_upgrade_plot', [2]],
  ['src/session/farm-tend.js', 'tendField', 'hr_farm_tend', [null, 5]],
  ['src/session/hearth-intents.js', 'burnNamedFuel', 'hr_hearth_burn', ['queens_comb']],
  ['src/session/hunt-after-intents.js', 'setHuntAfter', 'hr_hunt_after_set', ['wait', null]],
  ['src/session/loot-intents.js', 'dispatchLoot', 'hr_loot_dispatch', []],
  ['src/session/loot-intents.js', 'copyLootPlan', 'hr_loot_plan_copy', [1]],
  ['src/session/tally-intents.js', 'takeTask', 'hr_tally_accept', ['rat_task']],
  ['src/session/tally-intents.js', 'dropTask', 'hr_tally_drop', ['rat_task']],
  ['src/session/tally-intents.js', 'setTally', 'hr_tally_set', [{ task: 'rat_task', keep: true }]],
  ['src/session/tally-intents.js', 'collectTally', 'hr_tally_collect', []],
  ['src/session/target-intents.js', 'setTargetKind', 'hr_hunt_target_kind_set', ['mill_cellar', null]],
  ['src/session/town-intents.js', 'throwPowder', 'hr_town_show', ['cinnabar', 100]],
  ['src/session/town-intents.js', 'standRound', 'hr_town_show', [100]],
  ['src/session/town-intents.js', 'giveToWorks', 'hr_town_works_give', ['the_well', 10]],
  ['src/session/home-intents.js', 'buildChest', 'hr_storage_chest_build', ['chest_1', 197]],
  ['src/session/training-intents.js', 'startTraining', 'hr_training_start', [{ skill: 'melee', where: 'yard', feeSeen: 197 }]],
  ['src/session/training-intents.js', 'buyGear', 'hr_training_gear_buy', ['training_sword', 197]],
  ['src/session/training-intents.js', 'unlockDummy', 'hr_house_dummy_unlock', ['melee', 197]],
  ['src/session/training-intents.js', 'openGear', 'hr_training_gear_open', ['training_sword']],
  ['src/session/training-intents.js', 'useGear', 'hr_training_gear_switch', ['melee', true]],
  ['src/session/faction-intents.js', 'joinFaction', 'hr_faction_join', ['wardens']],
  ['src/session/hero-color-intents.js', 'saveHeroColors', 'hr_hero_colors_set', [{ head: 1, body: 2, legs: 1, feet: 2 }, 2400]],
  ['src/session/gift-look.js', 'pickGiftLook', 'hr_gift_look_pick', ['santa']],
  ['src/session/daily-reward.js', 'claimDaily', 'hr_daily_claim', [1, 'melee']],
  ['src/session/outfit-intents.js', 'useOutfitBundle', 'hr_outfit_bundle_use', ['sweeps_coat_bundle']],
  ['src/session/weapon-glow-intents.js', 'buyWeaponGlow', 'hr_weapon_glow_buy', ['ember', 1000]],
  ['src/session/weapon-glow-intents.js', 'pickWeaponGlow', 'hr_weapon_glow_pick', ['ember']],
  ['src/session/mount-intents.js', 'buyMount', 'hr_mount_buy', ['bellstone_ram', 4000]],
  ['src/session/mount-intents.js', 'pickMount', 'hr_mount_pick', ['bellstone_ram']],
  ['src/session/hall-works-intents.js', 'buyHallWork', 'hr_hall_work_buy', [0, 1000]],
  ['src/session/preset-intents.js', 'renameSetup', 'hr_hunt_preset_rename', [0, 'Mill run']],
  ['src/session/title-intents.js', 'buyTitle', 'hr_title_buy', ['ratcatcher', 1500]],
  ['src/session/buyback-intents.js', 'buyBack', 'hr_store_buyback', [{ sale: '12', item: 'bones' }]],
  ['src/session/crown-intents.js', 'keepLook', 'hr_crown_store_buy', [{ item: 'look_ember_coat', crowns: 300 }]],
  ['src/session/storage-chests.js', 'putInChest', 'hr_storage_chest_put', ['millrace_crate', { items: ['normal_log'] }]],
  /* a hero whose server salvages: the press reads the section's rule first */
  ['src/session/salvage.js', 'salvageRares', 'hr_piece_salvage', (cs) => {
    const read = cs.read.bind(cs); cs.read = (k) => (k === 'pieces' ? { pieces: [], salvage: { need: 20, weapon: { have: 0, rare: 4, very_rare: 12 }, armor: { have: 0, rare: 1, very_rare: 5 } } } : read(k));
    return [[{ id: '11111111-1111-4111-8111-111111111111', rarity: 'rare', traits: [{ id: 'goaded', rank: 1 }], sell: 900 }]];
  }],
  ['src/session/salvage.js', 'raisePiece', 'hr_salvage_raise', [{ id: '11111111-1111-4111-8111-111111111111', forgeFee: 40000 }]],
  ['src/session/piece-intents.js', 'upgradeSignature', 'hr_signature_upgrade', [{ id: '11111111-1111-4111-8111-111111111111' }, { base: 'steel_warhammer', fee: 100 }]],
  ['src/session/piece-intents.js', 'sellPiece', 'hr_piece_sell', [{ id: '11111111-1111-4111-8111-111111111111', sell: 26184 }]],
  ['src/session/piece-intents.js', 'sellPieces', 'hr_piece_sell_many', [[{ id: '11111111-1111-4111-8111-111111111111', sell: 26184 }]]],
  ['src/session/hunt-equip-intents.js', 'huntEquip', 'hr_hunt_equip', [{ helmet: 'iron_helm' }]],
  ['src/session/imbue-intents.js', 'applyImbue', 'hr_imbue_apply', ['brute_edge', 'weapon', 6813]],
  ['src/session/temper-intents.js', 'rankTemper', 'hr_temper_rank', ['weapon', 3929]],
  ['src/session/temper-intents.js', 'seatTemper', 'hr_temper_seat', ['weapon', 1375]],
  ['src/session/talent-intents.js', 'learnTalents', 'hr_talent_learn', ['shield', { steps: { gatehouse: 1 }, picks: {}, both: [], bonus: {} }, {}, null]],
  ['src/session/talent-intents.js', 'setExpertise', 'hr_talent_expertise_set', ['dodge']],
  ['src/session/talent-intents.js', 'setTalentAuto', 'hr_talent_auto_set', ['shield', 'gatehouse']],
  ['src/session/talent-intents.js', 'resetTalents', 'hr_talent_reset', [1200]],
  ['src/session/talent-intents.js', 'saveBuild', 'hr_talent_build_save', [{ weapon: 'shield' }]],
  ['src/session/talent-intents.js', 'useBuild', 'hr_talent_build_use', [2, 0]],
  ['src/session/talent-intents.js', 'deleteBuild', 'hr_talent_build_delete', [2]],
  /* lane B1 (1071-work-blocks.sql): the standing block rule's two settings */
  ['src/session/tally-party.js', 'answerAsk', 'hr_tally_ask_answer', ['11111111-1111-4111-8111-111111111111', true]],
  ['src/session/tally-party.js', 'setFollow', 'hr_party_follow_set', [true]],
  ['src/session/time-intents.js', 'setTimeRule', 'hr_time_auto_set', ['work', 2]],
  ['src/session/time-intents.js', 'answerTimeOffer', 'hr_time_offer_answer', [1, 'hunt']],
  /* the hall's works (1099-hall-work-buy.sql, 1102-hall-works-plan.sql): the next work at the price the player saw */
  ['src/session/hall-works-intents.js', 'buyHallWork', 'hr_hall_work_buy', [0, 517240]],
  /* lane/k1-job-slice (1073-k1-job-slice.sql): the job's start on the server's quote and its collect */
  ['src/session/trade-intents.js', 'startTradeJob', 'hr_trade_job_start', ['meal_b0', 3, 113]],
  ['src/session/trade-intents.js', 'endTradeJob', 'hr_trade_job_end', [false]],
  ['src/session/trade-intents.js', 'startTradeOrder', 'hr_trade_order_start', ['meal_b0', 100, 0]],
  ['src/session/trade-intents.js', 'buyBench', 'hr_bench_buy_shown', ['cooking', 2, 150000, { iron_bar: 25 }]],
  ['src/session/trade-intents.js', 'setFit', 'hr_work_fit_set', ['cooking', 'quick']],
  ['src/session/job-then-intents.js', 'setJobThen', 'hr_job_then_set', ['melee']],
  /* the Work Queue (3621-work-queue.sql) */
  ['src/session/job-queue.js', 'queueAdd', 'hr_job_queue_add', ['meal_b0', 100]],
  /* lane/a29-trade (1092-market-reserved.sql): an offer from Storage to a player, and the recipient's decline */
  ['src/session/offer-intents.js', 'sendOffer', 'hr_offer_send', [{ item: 'cooked_shrimp', qty: 1, askEach: 10, to: 'Marlow' }]],
  ['src/session/offer-intents.js', 'declineOffer', 'hr_offer_decline', ['11111111-1111-4111-8111-111111111111']],
  ['src/session/party-intents.js', 'startPartyHunt', 'hr_hunt_party_start', ['millrace_sewer']],
  ['src/session/party-intents.js', 'warnPartyGround', 'hr_hunt_party_warn', ['millrace_sewer']],
  ['src/session/party-intents.js', 'disbandParty', 'hr_hunt_party_disband', []],
  ['src/session/party-intents.js', 'inviteOwn', 'hr_hunt_party_invite_own', [1]],
  ['src/session/party-intents.js', 'bringOwnHeroes', 'hr_hunt_party_invite_own', [[1, 2]]],
  ['src/session/party-intents.js', 'cancelInvite', 'hr_hunt_party_invite_cancel', ['11111111-0000-4000-8000-00000000000a']],
  ['src/session/party-intents.js', 'invitePlayer', 'hr_hunt_party_invite_player', ['11111111-0000-4000-8000-00000000000a', null]],
  ['src/session/party-intents.js', 'setHoldSeat', 'hr_party_hold_set', [null]],
  ['src/session/party-intents.js', 'setLeaveTogether', 'hr_party_leave_together_set', [true]],
  ['src/session/party-intents.js', 'setFallTogether', 'hr_party_fall_together_set', [true]],
  /* lane/friends (1207-party-lead-give.sql): the leader hands the lead to a seat */
  ['src/session/party-intents.js', 'giveLead', 'hr_party_lead_give', [2]],
  /* afterLeave wraps the hero's own Leave party (CharacterSession._settled holds the rule): its arguments are made from the hero */
  ['src/session/party-intents.js', 'afterLeave', 'hr_hunt_party_leave', (cs) => [() => cs.leaveParty()]],
  /* 1238-party-join-with.sql: the friend's Join, and Leave party (the hero's own leave first: CharacterSession._settled holds the rule) */
  ['src/session/party-intents.js', 'joinWith', 'hr_hunt_party_join_with', ['11111111-0000-4000-8000-00000000000b']],
  /* 1268-leave-then.sql: the Join and the Invite pressed on a hero out hunting, one intent each (the server finishes them once home) */
  ['src/session/party-intents.js', 'leaveThenJoin', 'hr_hunt_leave_join', ['11111111-0000-4000-8000-00000000000b', []]],
  ['src/session/party-intents.js', 'leaveThenInvite', 'hr_hunt_leave_invite', [{ id: '11111111-0000-4000-8000-00000000000a', slot: null }]],
]);

async function rules(M) {
  const fails = [];
  const t = async (id, fn) => { try { const r = await fn(); if (r !== true) fails.push(id + ': ' + r); } catch (e) { fails.push(harnessFail(id, e)); } };
  const { E, R, RP, C, A, RO, AC, GW, S, AU, NB, AR, SI, CFG, TP, PS, PI, PH, OV, I, FI, FS, XP, CS, GG, AWAY, HS, LOOK, ITEMS, LEVEL_REQ, SW, TI, HI, GL, CM, INV, MKT } = M;

  await t('ENV-1', () => {
    const a = E.applyEnvelope(null, env(3, { skills: { mining: 5 }, buffs: [1] })).record;
    const b = E.applyEnvelope(a, env(4, { skills: { attack: 2 } })).record;
    if ('buffs' in b.data) return 'a key the new envelope lacks survived (merged, not replaced)';
    if ('mining' in b.data.skills) return 'skills merged instead of replaced';
    return b.version === 4 || 'version did not move';
  });
  await t('ENV-2', () => {
    const a = E.applyEnvelope(null, env(5)).record;
    const old = E.applyEnvelope(a, env(4, { state: { gold: 99 } }));
    if (old.applied || old.verdict !== 'stale' || old.record !== a) return 'an older envelope was applied';
    const same = E.applyEnvelope(a, env(5, { state: { gold: 7 } }));
    return (same.applied && same.record.data.state.gold === 7) || 'the same version did not restate';
  });
  await t('ENV-3', async () => {
    const hud = { hudLayout: { desktop: { vitals: { visible: false } } } };
    const srv = fakeServer({ 0: env(1, { skills: { mining: 5, attack: 3 }, equipment: { head: 'x' } }) });
    const hub = fakeHub();
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, ...timers });
    await cs.load(); cs.connect();
    hub.send(C.frameTopic(UID, 0), sframe(2, { skills: { attack: 4 }, client_state: hud }));
    if (cs.record.version !== 2) return 'a fresh frame was refused: ' + cs.lastVerdict;
    if ('mining' in cs.read('skills')) return 'a frame merged inside a key';
    if ('equipment' in cs.record.data) return 'a key the whole-character frame lacks survived (merged, not replaced)';
    if (!(cs.record.residue.hudLayout && cs.record.residue.hudLayout.desktop.vitals.visible === false)) return 'the frame\'s residue was not taken';
    /* 1184-frame-slim.sql: a frame names no client_state any more; the residue is the client's own and stays */
    hub.send(C.frameTopic(UID, 0), sframe(3, { skills: { attack: 5 } }));
    return (cs.record.version === 3 && cs.record.residue.hudLayout && cs.record.residue.hudLayout.desktop.vitals.visible === false)
      || 'a frame that names no client_state dropped the record\'s residue';
  });
  await t('ENV-4', () => {
    if (E.frameEnvelope(null, sframe(1)).verdict !== 'not_loaded') return 'a frame applied before the first load';
    const a = E.applyEnvelope(null, env(5)).record;
    if (E.frameEnvelope(a, sframe(5)).verdict !== 'duplicate') return 'duplicate applied';
    if (E.frameEnvelope(a, sframe(4)).verdict !== 'reorder') return 'reorder applied';
    if (E.frameEnvelope(a, { t: 'state', frame: 7, env: env(6) }).env) return 'a frame whose number is not its envelope\'s version was taken';
    return E.frameEnvelope(a, sframe(6)).env !== null || 'a fresh frame was refused';
  });
  await t('ENV-5', () => {
    const a = E.applyEnvelope(null, env(2)).record;
    for (const bad of [null, [], { ok: false, error: 'rate_limited', version: 9 }, { ok: true, version: 'x', state: {} }, { ok: true, version: 9 },
      { ok: true, version: 9, state: [] }]) {
      const r = E.applyEnvelope(a, bad);
      if (r.applied || r.record !== a) return 'applied a bad answer: ' + JSON.stringify(bad);
    }
    for (const bad of [{ t: 'delta', frame: 3, patch: { state: {} } }, { t: 'x', frame: 3, env: env(3) }, { t: 'state', frame: -1, env: env(-1) },
      { t: 'state', frame: 3, env: { ok: true, version: 3 } }, { t: 'state', frame: 3, env: { ok: false, version: 3, state: {} } }, { t: 'state', frame: 3 }]) {
      if (E.frameEnvelope(a, bad).env) return 'took a bad frame: ' + JSON.stringify(bad);
    }
    return true;
  });
  await t('ENV-6', () => {
    const src = env(1, { skills: { mining: 5 } });
    const a = E.applyEnvelope(null, src).record;
    src.skills.mining = 99;
    if (a.data.skills.mining !== 5) return 'the record aliases the server object';
    try { a.data.skills.mining = 1; } catch (e) { /* strict-mode throw is fine */ }
    return (a.data.skills.mining === 5 && Object.isFrozen(a) && Object.isFrozen(a.data.skills)) || 'the record is writable';
  });
  /* DELTA-1 (1076-frame-delta.sql): a delta is whole only on the copy it was cut from (`base`), and there it IS the server's
     envelope at `frame`, key for key; on any other copy, no copy, a base not older than the frame or a bad shape it is nothing. */
  await t('DELTA-1', () => {
    const e5 = env(5, { skills: { melee: 3 }, big: { pad: 'x' }, now: 'a' });
    const e6 = env(6, { state: { gold: 12 }, skills: { melee: 3 }, big: { pad: 'x' }, now: 'b' });
    const d = { t: 'delta', frame: 6, base: 5, env: { version: 6, state: { gold: 12 }, now: 'b' } };
    const w = E.frameOfDelta(e5, d);
    if (!w || w.t !== 'state' || w.frame !== 6 || JSON.stringify(w.env) !== JSON.stringify(Object.assign({}, e5, d.env))) return 'a delta on its base was not made whole';
    if (JSON.stringify(Object.keys(w.env).sort().map((k) => [k, w.env[k]])) !== JSON.stringify(Object.keys(e6).sort().map((k) => [k, e6[k]]))) return 'the whole delta is not the envelope at 6';
    if (E.frameEnvelope(E.applyEnvelope(null, e5).record, w).verdict !== 'fresh') return 'the whole delta is not a fresh frame';
    for (const [held, m, why] of [[env(4), d, 'another base'], [null, d, 'no copy'], [e5, { ...d, base: 6 }, 'a base not older than its frame'],
      [e5, { ...d, env: null }, 'no env'], [e5, { ...d, frame: 'x' }, 'no frame number'], [e5, { t: 'state', frame: 6, base: 5, env: d.env }, 'not a delta']]) {
      if (E.frameOfDelta(held, m) !== null) return 'a delta was made whole on ' + why;
    }
    return E.frameEnvelope(E.applyEnvelope(null, e5).record, d).env === null || 'a raw delta was taken as a whole frame';
  });
  /* DELTA-2: the session's chain. A join asks for a whole next frame; a whole frame starts the chain; a delta on it replaces
     the record whole (a key the delta does not name is the base's, never the record's own older copy); a delta on another
     base changes nothing and asks ONE whole frame (paced); the chain moves on every frame, even one older than the record
     an answer gave, so the next delta still builds. */
  await t('DELTA-2', async () => {
    const srv = fakeServer({ 0: env(1, { skills: { melee: 1 }, big: { pad: 'load' } }) });
    const hub = fakeHub();
    let clock = 0;
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, ...timers, now: () => clock });
    const topic = C.frameTopic(UID, 0);
    const flush = async () => { for (let k = 0; k < 4; k++) await new Promise((r) => setImmediate(r)); };
    const rebases = () => srv.calls.filter((c) => c[0] === 'hr_frame_rebase').length;
    await cs.load(); cs.connect();
    hub.topics.get(topic).onStatus('SUBSCRIBED'); await flush();
    if (rebases() !== 1 || srv.calls.find((c) => c[0] === 'hr_frame_rebase')[1].p_slot !== 0) return 'a join did not ask once for its own whole next frame';
    hub.send(topic, sframe(3, { skills: { melee: 3 }, big: { pad: 'p' } }));
    if (cs.record.version !== 3) return 'the whole frame was refused: ' + cs.lastVerdict;
    hub.send(topic, { t: 'delta', frame: 4, base: 3, env: { version: 4, skills: { melee: 4 } } });
    if (cs.record.version !== 4 || cs.read('skills').melee !== 4 || cs.read('big').pad !== 'p' || cs.read('state').gold !== 1) return 'the delta on the chain was not made whole: ' + cs.lastVerdict + ' ' + JSON.stringify(cs.record.data);
    clock = 10000;
    hub.send(topic, { t: 'delta', frame: 9, base: 7, env: { version: 9, skills: { melee: 9 } } });
    if (cs.record.version !== 4 || cs.lastVerdict !== 'no_base') return 'a delta on another base changed the record (' + cs.record.version + ', ' + cs.lastVerdict + ')';
    await flush();
    if (rebases() !== 2) return 'a delta with no copy did not ask for a whole frame (' + rebases() + ' asks)';
    hub.send(topic, { t: 'delta', frame: 10, base: 8, env: { version: 10 } }); await flush();
    if (rebases() !== 2) return 'a second orphan delta inside the pacing asked again';
    /* an answer gives the record a newer version than the push's copy; the push's next frames still build */
    hub.send(topic, sframe(11, { skills: { melee: 11 }, big: { pad: 'q' } }));
    await cs.load(env(20, { skills: { melee: 20 }, big: { pad: 'answer' } }));
    hub.send(topic, { t: 'delta', frame: 15, base: 11, env: { version: 15, skills: { melee: 15 } } });
    if (cs.record.version !== 20 || cs.lastVerdict !== 'reorder') return 'a delta older than the answered record replaced it (' + cs.record.version + ')';
    hub.send(topic, { t: 'delta', frame: 21, base: 15, env: { version: 21, state: { gold: 21 } } });
    if (cs.record.version !== 21 || cs.read('skills').melee !== 15 || cs.read('big').pad !== 'q') return 'the chain did not move on a frame the record did not take: ' + cs.lastVerdict + ' ' + JSON.stringify(cs.record.data);
    return rebases() === 2 || 'the chain asked for a whole frame while it held one';
  });
  /* GLANCE-1 (1184-frame-slim.sql, envelope.js E9): a glance is judged apart from the record: well formed, after the first load,
     strictly newer than the record and than the glance already held; frozen; never a whole frame. */
  await t('GLANCE-1', () => {
    const g = (v, extra) => ({ t: 'glance', frame: v, env: Object.assign({ ok: true, version: v, state: { gold: 2, gold_v: 2 } }, extra || {}) });
    if (E.glanceOf(null, null, g(3)).verdict !== 'not_loaded') return 'a glance was taken before the first load';
    const a = E.applyEnvelope(null, env(5)).record;
    if (E.glanceOf(a, null, g(5)).glance || E.glanceOf(a, null, g(4)).glance) return 'a glance not newer than the record was taken';
    const f = E.glanceOf(a, null, g(6, { hunt: { session_id: 's' } }));
    if (f.verdict !== 'fresh' || !f.glance || f.glance.frame !== 6 || !Object.isFrozen(f.glance.env.hunt)) return 'a fresh glance was refused or left writable';
    if (E.glanceOf(a, f.glance, g(6)).glance || E.glanceOf(a, f.glance, g(5)).glance) return 'a glance not newer than the one held was taken';
    for (const bad of [{ t: 'glance', frame: 7, env: { ok: true, version: 8, state: {} } }, { t: 'glance', frame: 7, env: { ok: true, version: 7 } },
      { t: 'glance', frame: -1, env: { ok: true, version: -1, state: {} } }, { t: 'glance', frame: 7 }, { t: 'state', frame: 7, env: env(7) }]) {
      if (E.glanceOf(a, null, bad).glance) return 'took a bad glance: ' + JSON.stringify(bad);
    }
    return E.frameEnvelope(a, g(7)).env === null || 'a glance was taken as a whole frame';
  });
  /* GLANCE-2: the session keeps a glance BESIDE its record: the record (every window's, every gate's) is untouched, the strip reads the
     glance's sections over it (glance.js stripView), and a whole frame at the glance's version leaves no glance standing. A hero off
     screen asks nothing for it; a hero ON a screen that gets one (the server did not know yet) reads itself whole. */
  await t('GLANCE-2', async () => {
    const hunt = (hp) => ({ session_id: 'a', hunt_id: 'millrace_sewer', ended: false, hero: { unit: 1, level: 9, hp, hp_max: 100, mana: 5, mana_max: 50 } });
    const srv = fakeServer({ 0: env(3, { hunt: hunt(90), inventory: { bread: 2 } }), 1: env(3, { hunt: hunt(90) }) });
    const hub = fakeHub();
    const flush = async () => { for (let k = 0; k < 4; k++) await new Promise((r) => setImmediate(r)); };
    const off = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, ...timers, viewed: false });
    await off.load(); off.connect();
    const glance = (s, v, hp) => ({ t: 'glance', frame: v, env: { ok: true, version: v, now: '2027-06-01T12:00:00Z', state: { slot: s, gold: 7, gold_v: 7 }, hunt: hunt(hp) } });
    const reads = (s) => srv.calls.filter((c) => c[0] === 'hr_load' && c[1].p_slot === s).length;
    hub.send(C.frameTopic(UID, 0), glance(0, 4, 40)); await flush();
    if (off.record.version !== 3 || off.read('hunt').hero.hp !== 90 || off.read('inventory').bread !== 2) return 'a glance changed the record';
    if (!off.glance || off.glance.frame !== 4) return 'the glance was not kept: ' + off.lastVerdict;
    if (PS.vitalsOf(GL.stripView(off)).hp !== 40 || I.purseOf(GL.stripView(off)).gold !== 7) return 'the strip did not read the glance';
    if (CM.summaryOf(off).vitals.hp !== 40 || CM.summaryOf(off).doing.kind !== 'hunting') return 'the strip\'s tab reads ' + JSON.stringify(CM.summaryOf(off).vitals) + ', not the glance';
    if (PS.vitalsOf(off).hp !== 90 || GL.stripView(off).read('inventory').bread !== 2) return 'a reader of the record read the glance, or the strip lost the record\'s other sections';
    if (reads(0) !== 1) return 'a glance for a hero off screen asked the server';
    hub.send(C.frameTopic(UID, 0), sframe(4, { hunt: hunt(41) }));
    if (off.glance !== null || GL.stripView(off) !== off) return 'a whole frame at the glance\'s version left the glance standing';
    const on = new C.CharacterSession({ slot: 1, uid: UID, server: srv, channel: hub.channel, ...timers });
    await on.load(); on.connect();
    hub.send(C.frameTopic(UID, 1), glance(1, 5, 30)); await flush();
    return reads(1) === 2 || 'a hero on screen that got a glance read itself ' + (reads(1) - 1) + ' times (want once)';
  });
  /* GLANCE-3: before a screen shows a hero (boot.js showPane) its record is at least its newest glance: at once when no glance is newer
     (no read), else after one whole read; a read that does not land still lets the screen go (the server judges every press). */
  await t('GLANCE-3', async () => {
    let at = 6;
    const srv = fakeServer({});
    const base = srv.rpc;
    srv.rpc = async (name, args) => (name === 'hr_load' ? (srv.calls.push([name, args]), { ok: true, status: 200, closed: false, body: env(at) }) : base(name, args));
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: fakeHub().channel, ...timers, viewed: false });
    at = 3; await cs.load();
    const reads = () => srv.calls.filter((c) => c[0] === 'hr_load').length;
    if ((await cs.whenCurrent()) !== true || reads() !== 1) return 'a hero with no glance read itself before it showed';
    cs.onFrame({ t: 'glance', frame: 5, env: { ok: true, version: 5, state: { slot: 0 } } });
    at = 6;
    if ((await cs.whenCurrent()) !== true || reads() !== 2 || cs.record.version !== 6 || cs.glance !== null) return 'a hero behind its glance did not read itself whole once (' + reads() + ' reads, v' + cs.record.version + ')';
    cs.onFrame({ t: 'glance', frame: 9, env: { ok: true, version: 9, state: { slot: 0 } } });
    srv.rpc = async () => ({ ok: false, status: 0, body: null, closed: false });
    return (await cs.whenCurrent()) === false || 'a read that did not land claimed the hero current';
  });
  await t('RES-1', () => {
    const a = E.applyEnvelope(null, env(1, { client_state: { hudLayout: { desktop: { vitals: { visible: false } } }, gold: 1e9, playerName: 'x' } })).record;
    if (Object.keys(a.residue).join() !== 'hudLayout') return 'non-allowlisted residue arrived: ' + Object.keys(a.residue);
    if ('client_state' in a.data) return 'client_state leaked into the record data';
    return (R.residueOf({ hudLayout: { desktop: { v: { opacity: 9 } } } }).hudLayout.desktop.v.opacity === 1) || 'residue not sanitized';
  });

  /* RES-2: jsonb hands a map back with its keys in its own order (by length, then by letter). A put seen back that way is seen back: held as
     unseen it hid the same setting changed on another device, and this page's next write went over it. */
  await t('RES-2', () => {
    const jsonb = (v) => (Array.isArray(v) ? v.map(jsonb) : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map((k) => [k, jsonb(v[k])])) : v);
    const put = { hudLayout: { desktop: { minimap: { visible: false }, log: { visible: true } } }, combatText: { status: { regular: true }, heal: { boss: false } },
      hudFolds: { 'party.loot': true, 'bag.a': false }, winSize: { storage: [400, 400], bag: [300, 300] }, winPlace: { at: 5, to: { storage: [1, 2], chat: [3, 4] } },
      jobsDone: { last: null, n: { woodcutting: 1, fish: 2 } }, bagSeen: { iron_sword: [1, 1], egg: [2, 1] }, storeSeen: { iron_sword: [1, 1], egg: [2, 1] },
      huntStart: { s: 'a', lv: 3, sk: { sword: 2, axe: 1 }, fx: { watch: 3, foe: 1 } } };
    for (const [f, v] of Object.entries(put)) {
      const sent = { [f]: R.sanitizeResidueField(f, v) }, back = R.residueOf(jsonb(sent));
      if (JSON.stringify(jsonb(sent)) === JSON.stringify(sent)) return 'the case no longer builds its situation: ' + f + ' is already in the server\'s order';
      if (Object.keys(R.unconfirmedResidue(sent, back)).length) return f + ' came back whole and still counts as never seen';
    }
    const sent = { winSize: R.sanitizeResidueField('winSize', put.winSize) };
    if (!R.unconfirmedResidue(sent, { winSize: { bag: [300, 300], storage: [400, 401] } }).winSize) return 'another value counts as the one that was sent';
    return !!R.unconfirmedResidue({ x: [1, 2] }, { x: [2, 1] }).x || 'a list in another order counts as the one that was sent';
  });

  await t('ISO-1', async () => {
    const srv = fakeServer({ 0: env(1, { state: { gold: 10 } }), 1: env(1, { state: { gold: 20 } }) });
    const hub = fakeHub();
    const a = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, ...timers });
    const b = new C.CharacterSession({ slot: 1, uid: UID, server: srv, channel: hub.channel, ...timers });
    await a.load(); await b.load(); a.connect(); b.connect();
    if (hub.topics.size !== 2) return 'two characters share one topic';
    let heardA = 0, heardB = 0;
    a.subscribe(() => heardA++); b.subscribe(() => heardB++);
    a.setResidue('hudLayout', { desktop: { vitals: { visible: false } } });
    if (b.record.residue.hudLayout) return 'a residue write reached the other character';
    if (heardB !== 0 || heardA !== 1) return 'listeners are shared';
    if (a.record === b.record || a.read('state').gold !== 10 || b.read('state').gold !== 20) return 'records are shared';
    await a.flushResidue();
    const puts = srv.calls.filter((c) => c[0] === 'hr_put_client_states');
    return (puts.length === 1 && Object.keys(puts[0][1].p_puts).join() === '0') || 'the residue put named the wrong slot: ' + JSON.stringify(puts.map((c) => c[1].p_puts));
  });
  /* RES-HIDE: a page being left sends what sits in the debounce; one only hidden, flickering, writes no oftener than the debounce did */
  await t('RES-HIDE', async () => {
    const srv = fakeServer({ 0: env(1) });
    let at = 1000;
    let armed = 0;
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: fakeHub().channel, setTimer: () => { armed++; return armed; }, clearTimer: () => {}, now: () => at });
    await cs.load();
    const puts = () => srv.calls.filter((c) => c[0] === 'hr_put_client_states').length;
    cs.setResidue('hudLayout', { desktop: { vitals: { visible: false } } });
    await cs.flushResidue({ keepalive: true, hidden: true });
    if (puts() !== 1) return 'hiding the page left the first write in the debounce';
    cs.setResidue('hudLayout', { desktop: { vitals: { visible: true } } });
    at += 500;
    await cs.flushResidue({ keepalive: true, hidden: true });
    if (puts() !== 1) return 'a page hidden again 500 ms after a put wrote again: a flicker writes faster than the debounce';
    await cs.flushResidue({ keepalive: true });
    if (puts() !== 2) return 'a page closing inside the debounce kept its write back: closing is the last chance';
    cs.setResidue('hudLayout', { desktop: { vitals: { visible: false } } });
    at += 1500;
    await cs.flushResidue({ keepalive: true, hidden: true });
    return puts() === 3 || 'a page hidden past the debounce kept its write back';
  });
  /* RES-BYE (AR-6, 2026-11-22): THE GOODBYE LEAVES INSIDE THE PAGEHIDE HANDLER. A closing page can be torn down as soon as its pagehide
     work returns; the stamp's put waited on `await token()` and so started only after the handler, and on a busy machine the page died first:
     the away card then counted the hunt the player had watched (+33,583 Level XP for an hour, 2 runs in 3). The keepalive put must be on
     the wire before flushResidue returns to its caller, with the token in hand; a hidden page sends the stamp even inside the debounce. */
  await t('RES-BYE', async () => {
    const sent = [];
    const fetch = (url, init) => { sent.push({ url, keepalive: !!init.keepalive, body: JSON.parse(init.body) }); return Promise.resolve({ ok: true, status: 200, json: async () => (/hr_load/.test(url) ? env(1) : { ok: true }) }); };
    /* the link as boot.js builds it, on the real auth (asking for a token is a wait of its own: async, and a refresh near its expiry
       is supabase-js's getSession behind its lock) */
    let lasting = { access_token: 'jwt', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: UID } };
    const client = { auth: { getSession: () => new Promise((ok) => setTimeout(() => ok({ data: { session: lasting } }), 50)),
      refreshSession: async () => ({ data: { session: lasting }, error: null }), signOut: async () => {}, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };
    const auth = AU.createAuth({ client, device: memStore(), tab: memStore(), redirectTo: 'https://x/' });
    await auth.refresh();
    const tokens = auth.tokensFor(UID);
    if (tokens.held() !== 'jwt') return 'the token in hand was not held: ' + tokens.held();
    const link = S.createServerLink({ url: 'https://p', publishableKey: 'sb_publishable_test', token: tokens.fresh, renew: tokens.renew, held: tokens.held, fetch });
    let at = 1000;
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: link, channel: fakeHub().channel, setTimer: () => 1, clearTimer: () => {}, now: () => at });
    await cs.load();
    const puts = () => sent.filter((s) => /hr_put_client_states/.test(s.url));
    cs.setResidue('awaySeen', { s: 's-1', at: 5000, xp: 10 });
    const going = cs.flushResidue({ keepalive: true });
    /* nothing awaited: this is the handler's own turn */
    const now = puts();
    if (now.length !== 1 || !now[0].keepalive || !now[0].body.p_puts[0].awaySeen) return 'the goodbye put was not on the wire when the handler returned: ' + JSON.stringify(now);
    if (!(await going)) return 'the goodbye put was not answered ok';
    /* hidden inside the debounce: the stamp still goes (a phone's hidden tab may never run the timer) */
    at += 500;
    cs.setResidue('awaySeen', { s: 's-1', at: 6000, xp: 20 });
    cs.flushResidue({ keepalive: true, hidden: true });
    const hid = puts();
    if (!(hid.length === 2 && hid[1].keepalive && hid[1].body.p_puts[0].awaySeen.at === 6000)) return 'a hidden page held the stamp back in the debounce: ' + JSON.stringify(hid);
    /* an expired token is never sent: the goodbye then waits for a fresh one like any call */
    lasting = Object.assign({}, lasting, { expires_at: Math.floor(Date.now() / 1000) - 1 });
    await auth.refresh();
    return tokens.held() === null || 'an expired token was held: ' + tokens.held();
  });
  /* NET-LOGIN (connection sweep 2026-12-23): the token runs out while the login server is down. Nothing can be sent, and the page said nothing: the
     hunt stood still, and a press read "You were signed out. Sign in again." to a player who was not. The ask is a failed one for the connection's
     line, a press says what is true, and only a login that is over reads no_token. */
  await t('NET-LOGIN', async () => {
    let down = 'late', offline = false; const seen = [], sent = [];
    const dead = { access_token: 'jwt', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: UID } };
    const no = (name, status) => ({ data: { session: null }, error: Object.assign(new Error(name), { name, status, __isAuthError: true }) });
    const answer = async () => (down === 'over' ? no('AuthApiError', 400) : down === 'late' ? { data: { session: dead }, error: null } : no('AuthRetryableFetchError', 503));
    const device = memStore();
    const auth = AU.createAuth({ client: { auth: { getSession: answer, refreshSession: answer, signOut: async () => {}, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }, device, tab: memStore(), redirectTo: 'https://x/' });
    await auth.refresh();
    const tokens = auth.tokensFor(UID), watch = { asked: () => seen.push('asked'), failed: () => seen.push('failed'), answered: () => seen.push('answered'), hold() {} };
    const link = S.createServerLink({ url: 'https://p', publishableKey: 'sb_publishable_test', token: tokens.fresh, renew: tokens.renew, held: tokens.held, kept: tokens.kept, watch, offline: () => offline, fetch: async (u) => { sent.push(u); return new Response('{"ok":true}', { status: 200 }); } });
    dead.expires_at = 1;
    down = 'down'; const a = await link.rpc('hr_load', {});
    offline = true; const b = await link.rpc('hr_load', {});
    down = 'over'; const c = await link.rpc('hr_load', {});
    if (sent.length) return 'an ask left with no token';
    if ([a, b, c].map((r) => r.error).join() !== 'auth_unavailable,offline,no_token') return 'the login server down, the page offline and a login that is over read ' + [a, b, c].map((r) => r.error).join();
    return seen.join() === 'asked,failed,asked,failed,asked,answered' || 'the connection\'s line is told ' + seen.join();
  });
  /* NET-DOWN (2026-12-24, the outage walk): with the server down behind its gateway every ask is answered 503, and the page showed no word at all: only
     a refused connection counted. Such an answer is a failed ask to the connection's line; a refusal, and an error the database itself names, are not. */
  await t('NET-DOWN', async () => {
    const seen = []; let next = null;
    const watch = { asked: () => 1, failed: () => seen.push('failed'), answered: () => seen.push('answered'), hold() {} };
    const link = S.createServerLink({ url: 'https://p', publishableKey: 'sb_publishable_test', token: () => 'jwt', watch, fetch: async () => new Response(next[1], { status: next[0] }) });
    for (next of [[503, '{"code":"PGRST002","message":"x"}'], [502, '<html>'], [500, '{"code":"P0001","message":"x"}'], [400, '{"code":"P0001","message":"x"}'], [200, '{"ok":true}']]) await link.rpc('hr_load', {});
    return seen.join() === 'failed,failed,answered,answered,answered' || 'the connection\'s line is told ' + seen.join();
  });
  /* GM-SKIP (2026-12-31): a Game Master's page load asked the server five things its wall refuses. The start read says whose account it is; from then on
     those five are answered on the page, and any other account's page, or any other ask of this one, still goes out. */
  await t('GM-SKIP', async () => {
    const load = async (gm) => {
      const sent = [], refused = [];
      const server = Object.freeze({ intents: { mine: true }, rpc: async (name) => { sent.push(name);
        return name === 'hr_boot' ? { ok: true, status: 200, closed: false, body: { ok: true, hero_slots: 1, account: {}, heroes: { 0: { ok: true, slot: 0, version: 1, ...(gm ? { gm: true } : {}) } } } }
          : { ok: true, status: 200, closed: false, body: { ok: true, v: 1, read: [], taught: [] } }; } });
      const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server, tab: memStore(), channel: fakeHub().channel, timers: { setTimer: () => 1, clearTimer() {} } });
      if (acc.server.intents !== server.intents) return 'the link lost a part of itself';
      await acc.roster();
      for (const name of GW.UNASKED) { const r = await acc.server.rpc(name, {}); if (!r.ok) refused.push(r.error); }
      await acc.server.rpc('hr_town_view', {});
      return { sent: sent.join(), refused: refused.join() };
    };
    const gm = await load(true), other = await load(false), all = ['hr_account_coach', 'hr_offer_view', 'hr_clan_roster', 'hr_hunt_log', 'hr_piece_auto_open'];
    if (gm.sent !== 'hr_boot,hr_town_view' || gm.refused !== all.map(() => 'gm_walled').join()) return 'a Game Master\'s page: ' + JSON.stringify(gm);
    return other.sent === ['hr_boot', 'hr_account_coach', ...all, 'hr_town_view'].join() || 'another account\'s page: ' + JSON.stringify(other);
  });
  /* NET-DOORS (hr-accrue cors.js, THE PAGE DOORS): the engine's answer names the copies pages may ask, and the page keeps to one of them; a copy
     that is not there or loses an answer is left alone and the engine's own name asked; nothing named, every ask goes to hr-accrue. */
  await t('NET-DOORS', async () => {
    const asked = []; let named = '9-12'; let broken = null;
    const fetch = async (url, init) => {
      const name = /\/functions\/v1\/([a-z0-9-]+)\?forceFunctionRegion=us-west-2$/.exec(url)?.[1] || url; asked.push(name);
      if (broken && name !== 'hr-accrue') { if (broken === 'cut') throw new Error('network'); return new Response('{"message":"Function not found"}', { status: broken }); }
      return new Response(JSON.stringify({ ok: true, n: JSON.parse(init.body).n }), { status: 200, headers: named ? { 'x-hr-doors': named } : {} });
    };
    const link = () => S.createServerLink({ url: 'https://p', publishableKey: 'sb_publishable_test', token: () => 'jwt', fetch });
    const a = link();
    for (let n = 0; n < 12; n += 1) if (!(await a.accrue({ slot: 0, n })).ok) return 'an ask was not answered';
    const mine = asked[1];
    if (asked[0] !== 'hr-accrue' || !/^hr-accrue-s(9|10|11|12)$/.test(mine) || asked.slice(1).some((x) => x !== mine)) return 'the page did not keep to one of the named copies: ' + asked;
    const drawn = new Set();
    for (let i = 0; i < 60; i += 1) { const b = link(); asked.length = 0; await b.accrue({ slot: 0 }); await b.accrue({ slot: 0 }); drawn.add(asked[1]); }
    if (drawn.size !== 4) return 'sixty pages were not dealt over the four copies: ' + [...drawn];
    /* no such copy: nothing ran there, so the same ask is answered by the engine itself, and that copy is left alone */
    broken = 404; asked.length = 0;
    const back = await a.accrue({ slot: 0, n: 77 });
    if (!(back.ok && back.body.n === 77) || asked.join() !== mine + ',hr-accrue') return 'a missing copy lost the ask: ' + JSON.stringify([back, asked]);
    broken = null; asked.length = 0;
    await a.accrue({ slot: 0 }); await a.accrue({ slot: 0 });
    if (asked.includes(mine)) return 'the copy that was not there was asked again: ' + asked;
    /* an answer lost there may have acted, so it is never sent twice by the link; the next ask goes to another door */
    const c = link(); await c.accrue({ slot: 0 }); broken = 'cut'; asked.length = 0;
    const lost = await c.accrue({ slot: 0 }); broken = null; const bad = asked[0];
    if (lost.ok || lost.error !== 'network' || asked.length !== 1) return 'a lost answer was sent again: ' + asked;
    asked.length = 0; await c.accrue({ slot: 0 }); await c.accrue({ slot: 0 });
    if (asked[0] !== 'hr-accrue' || asked[1] === bad) return 'the copy that lost an answer was asked again at once: ' + asked;
    named = ''; asked.length = 0;
    for (let i = 0; i < 3; i += 1) await a.accrue({ slot: 0 });
    return asked.slice(1).every((x) => x === 'hr-accrue') || 'doors taken back still hold the page: ' + asked;
  });
  /* RES-ONE (1183-presence-batch.sql; hunt-wire 2026-12-07: a hide, a return or a stamp fired four puts, one a hero, 34% of the API
     requests of a day): EVERY HERO'S RESIDUE OF A BURST IS ONE PUT. Three heroes of one account change their residue in one burst: one
     hr_put_client_states names all three, after the ACCOUNT's debounce; a put that brought no answer hands every patch back and the next
     put carries them all; a hero the server refused alone keeps its patch while the others go; a slot it names missing keeps nothing; a
     page left stamps every hero, then its first goodbye carries the whole account in one keepalive put, in the caller's turn. */
  await t('RES-ONE', async () => {
    let putAnswer = null;
    const srv = fakeServer({ 0: env(1, { account: { max_concurrent: 4 } }), 1: env(1, { account: { max_concurrent: 4 } }), 2: env(1, { account: { max_concurrent: 4 } }) }, { putAnswer: (a) => (putAnswer ? putAnswer(a) : { ok: true, bytes: {} }) });
    const armed = [];
    const tm = { setTimer: (fn, ms) => { armed.push({ fn, ms }); return armed.length; }, clearTimer: (h) => { if (armed[h - 1]) armed[h - 1].fn = null; } };
    const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server: srv, tab: memStore(), channel: fakeHub().channel, timers: tm });
    for (const s of [0, 1, 2]) if (!(await acc.open(s)).ok) return 'hero ' + s + ' did not open';
    const puts = () => srv.calls.filter((c) => c[0] === 'hr_put_client_states');
    const settleTurn = () => new Promise((ok) => setTimeout(ok, 0));
    const fire = async () => { const h = acc._residue._timer; const a = h ? armed[h - 1] : null; if (!a || !a.fn || a.ms !== CFG.SESSION_CONFIG.residueDebounceMs) return false; const fn = a.fn; a.fn = null; fn(); await settleTurn(); return true; };
    for (const s of [0, 1, 2]) acc.character(s).setResidue('tasksSeen', 70 + s * 10);
    if (puts().length) return 'a put left inside the debounce';
    if (!(await fire())) return 'the burst armed no put';
    if (puts().length !== 1) return 'three heroes of one burst sent ' + puts().length + ' puts';
    const one = puts()[0][1].p_puts;
    if (Object.keys(one).sort().join() !== '0,1,2' || one[0].tasksSeen !== 70 || one[2].tasksSeen !== 90 || typeof puts()[0][1].p_idem !== 'string')
      return 'the one put did not carry each hero its own patch under a key: ' + JSON.stringify(puts()[0][1]);
    /* lost: every patch back, the next put carries them all */
    putAnswer = () => ({ ok: false, error: 'boom' });
    acc.character(0).setResidue('tasksSeen', 60); acc.character(1).setResidue('tasksSeen', 50);
    if (await acc.character(1).flushResidue()) return 'a refused put answered ok';
    putAnswer = null;
    await acc.character(2).flushResidue();
    const again = puts()[puts().length - 1][1].p_puts;
    if (puts().length !== 3 || Object.keys(again).sort().join() !== '0,1' || again[0].tasksSeen !== 60) return 'a lost put did not hand its patches back to the next: ' + JSON.stringify(puts().map((c) => c[1].p_puts));
    /* one hero refused alone keeps its patch; a missing slot keeps nothing */
    putAnswer = () => ({ ok: true, bytes: {}, refused: { 1: 'state_too_large' }, missing: [2] });
    for (const s of [0, 1, 2]) acc.character(s).setResidue('tasksSeen', 40);
    await acc.character(0).flushResidue();
    putAnswer = null;
    if (RP.hasResidue(acc.character(0)) || !RP.hasResidue(acc.character(1)) || RP.hasResidue(acc.character(2)))
      return 'after a put refusing one hero and missing another, the pending patches are ' + [0, 1, 2].map((s) => RP.hasResidue(acc.character(s)));
    await acc.character(1).flushResidue();
    /* the goodbye: every hero stamped, then one keepalive put, on the wire before the handler's turn ends */
    const before = puts().length;
    for (const s of [0, 1, 2]) acc.character(s).setResidue('awaySeen', { s: 's-1', at: 7000 + s, xp: s });
    for (const s of [0, 1, 2]) acc.character(s).flushResidue({ keepalive: true });
    const bye = puts().slice(before);
    if (bye.length !== 1 || Object.keys(bye[0][1].p_puts).sort().join() !== '0,1,2') return 'the goodbye of three heroes was ' + bye.length + ' put(s): ' + JSON.stringify(bye.map((c) => Object.keys(c[1].p_puts)));
    await settleTurn();
    return puts().length === before + 1 || 'the goodbye sent more puts after its turn';
  });
  /* RES-VIEW (audit 2026-12-18: six heroes, the same sort set six times): A WINDOW'S VIEW IS THE PLAYER'S. A pick on one hero shows on every
     open one, in one put; it names the view and nothing else of that hero's residue; a hero opened later with an older pick (or one from
     before the stamp) neither shows it nor puts it back, and one holding a newer pick shows it to the rest. */
  await t('RES-VIEW', async () => {
    const held = (residue) => env(1, { account: { max_concurrent: 4 }, client_state: residue });
    const srv = fakeServer({ 0: held({}), 1: held({ bagView: { cat: 'gear', sort: 'name' } }), 2: held({ bagView: { cat: 'junk', sort: 'count', at: 5 } }), 3: held({ bagView: { cat: 'rare', sort: 'value', at: 9e15 } }) }, { putAnswer: () => ({ ok: true, bytes: {} }) });
    const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server: srv, tab: memStore(), channel: fakeHub().channel, timers: { setTimer: () => 1, clearTimer() {} } });
    for (const s of [0, 1]) if (!(await acc.open(s)).ok) return 'hero ' + s + ' did not open';
    const bag = (s) => { const p = INV.prefsOf(acc.character(s)); return p.cat + '/' + p.sort; };
    if (bag(0) !== 'all/type' || bag(1) !== 'gear/name') return 'before any pick the bags read ' + [bag(0), bag(1)] + ', want each hero its own';
    acc.character(0).setResidue('tasksSeen', 55); acc.character(0).setResidue('alerts', { off: ['low'], seen: [] });
    await acc.character(0).flushResidue();
    INV.setPref(acc.character(0), 'sort', 'count'); MKT.setView(acc.character(1), 'deliver', 'bag');
    if (bag(0) !== 'all/count' || bag(1) !== 'all/count') return 'a sort picked on one hero reads ' + [bag(0), bag(1)];
    if (MKT.viewOf(acc.character(0)).deliver !== 'bag') return 'the Market\'s pick did not reach the other hero';
    await acc.character(0).flushResidue();
    const put = srv.calls.filter((c) => c[0] === 'hr_put_client_states').pop()[1].p_puts;
    if (Object.keys(put).join() !== '0,1' || [0, 1].some((s) => Object.keys(put[s]).sort().join() !== 'bagView,marketView')) return 'the pick put ' + JSON.stringify(put);
    const other = acc.character(1).record.residue;
    if (other.tasksSeen !== undefined || (other.alerts && other.alerts.off)) return 'one hero\'s other residue reached another: ' + JSON.stringify(other);
    if (!(await acc.open(2)).ok || bag(2) !== 'all/count' || bag(0) !== 'all/count') return 'a hero opened with an older pick reads ' + [bag(2), bag(0)];
    if (!(await acc.open(3)).ok || bag(0) !== 'rare/value') return 'a newer pick another hero holds reads ' + bag(0);
    INV.setPref(acc.character(0), 'cat', 'gear');
    return [0, 1, 2, 3].every((s) => bag(s) === 'gear/value') || 'a pick over the newest reads ' + [0, 1, 2, 3].map(bag);
  });
  /* RES-PACK: a goodbye the browser would refuse as one keepalive (over its 64 KB) leaves as several it takes, each hero whole. */
  await t('RES-PACK', () => {
    const big = (n) => ({ huntSummaries: 'x'.repeat(n) });
    const puts = RP.packPuts([[0, big(30000)], [1, big(30000)], [2, big(100)], [3, big(70000)]], RP.KEEPALIVE_BUDGET);
    const sizes = puts.map((p) => JSON.stringify(p).length);
    if (puts.length < 3 || puts.flatMap((p) => Object.keys(p)).sort().join() !== '0,1,2,3') return 'the puts did not carry each hero once: ' + JSON.stringify(puts.map((p) => Object.keys(p)));
    if (sizes.some((n, i) => n > RP.KEEPALIVE_BUDGET && Object.keys(puts[i]).length > 1)) return 'a put over the keepalive budget carries more than one hero: ' + sizes;
    return RP.KEEPALIVE_BUDGET < 64000 || 'the keepalive budget is over the browser\'s 64 KB';
  });
  await t('ISO-2', async () => {
    const srv = fakeServer({ 0: env(1), 1: env(1) });
    const hub = fakeHub();
    const a = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, ...timers });
    const b = new C.CharacterSession({ slot: 1, uid: UID, server: srv, channel: hub.channel, ...timers });
    await a.load(); await b.load(); a.connect(); b.connect();
    hub.send(C.frameTopic(UID, 0), sframe(2, { state: { gold: 50 } }));
    return (a.read('state').gold === 50 && b.read('state').gold === 1 && b.record.version === 1) || 'a frame for one character moved the other';
  });

  await t('CHAN-1', async () => {
    const srv = fakeServer({ 0: env(1) });
    const hub = fakeHub();
    const pending = [];
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel,
      setTimer: (fn) => { pending.push(fn); return pending.length; }, clearTimer: () => {} });
    await cs.load(); cs.connect();
    const topic = C.frameTopic(UID, 0);
    hub.topics.get(topic).onStatus('SUBSCRIBED');
    await new Promise((r) => setImmediate(r));
    const hellos = srv.calls.filter((c) => c[0] === 'accrue');
    if (hellos.length !== 1 || hellos[0][1].slot !== 0) return 'a join did not send exactly one hello for the slot';
    hub.topics.get(topic).onStatus('CHANNEL_ERROR');
    if (hub.topics.has(topic)) return 'a dropped channel was not left';
    if (pending.length !== 1) return 'no reconnect was scheduled after the drop';
    pending[0]();
    return hub.topics.has(topic) || 'the reconnect did not re-join the topic';
  });
  /* CHAN-3 (live v0.2.6, RangeError in _onChannel): supabase's removeChannel reports CLOSED to the
     channel's own status callback, synchronously; leaving from inside that callback must not recurse. */
  await t('CHAN-3', async () => {
    const srv = fakeServer({ 0: env(1) });
    let status = null, leaves = 0;
    const echoing = (topic, onMessage, onStatus) => { status = onStatus; return () => { leaves++; if (leaves > 50) throw new RangeError('Maximum call stack size exceeded'); onStatus('CLOSED'); }; };
    const pending = [];
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: echoing,
      setTimer: (fn) => { pending.push(fn); return pending.length; }, clearTimer: () => {} });
    await cs.load(); cs.connect();
    try { status('CHANNEL_ERROR'); } catch (e) { return 'a channel error recursed: ' + e.message; }
    if (leaves !== 1) return 'the channel was left ' + leaves + ' times for one error';
    if (pending.length !== 1) return 'one drop scheduled ' + pending.length + ' reconnects';
    cs.close();
    return leaves === 1 || 'close left an already-left channel again';
  });
  await t('CHAN-2', async () => {
    const srv = fakeServer({ 0: env(1) });
    const hub = fakeHub();
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, ...timers });
    await cs.load(); cs.connect();
    const n0 = srv.calls.length;
    hub.send(C.frameTopic(UID, 0), sframe(2, { state: { gold: 2 } }));
    if (srv.calls.length !== n0) return 'a next-version frame asked the server';
    hub.send(C.frameTopic(UID, 0), sframe(5, { state: { gold: 5 } }));
    await new Promise((r) => setImmediate(r));
    if (srv.calls.length !== n0) return 'a version gap asked the server: ' + srv.calls.slice(n0).map((c) => c[0]).join(',');
    return (cs.record.version === 5 && cs.read('state').gold === 5) || 'the frame past the gap was not applied whole';
  });
  /* HUNT-3 (2026-12-25-frame-push-revive.sql): a frame while a hunt is open is the settle the re-read would have
     fetched (another member's hello, the world tick), so the re-read waits a whole delay from the frame. A view that
     WANTS ITS START POINT is the exception (QA pass 11, the stall): no frame carries one, so an ask for it is never put
     off by a frame, and however many frames land between, its back-off counts only the asks it sent. */
  for (const wants of [false, true]) await t('HUNT-3', async () => {
    const open = (v) => env(v, { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: false } });
    const srv = fakeServer({ 0: open(1) });
    const hub = fakeHub();
    let clock = 0, seq = 0;
    const armed = new Map();
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, now: () => clock,
      setTimer: (fn, ms) => { armed.set(++seq, { fn, at: clock + ms }); return seq; }, clearTimer: (id) => { armed.delete(id); } });
    const paced = (c) => { c.liveLink.failure = 'this hunt is not predicted'; c.liveLink.want = false; c._poll.stop(); c._armHuntPoll(); };   // the server-paced view: it asks for no start point
    await cs.load(); cs.connect();
    if (!wants) paced(cs);
    const due = () => Math.min(...Array.from(armed.values()).map((a) => a.at));
    const first = due();
    if (armed.size !== 1 || !Number.isFinite(first)) return 'an open hunt armed ' + armed.size + ' re-reads';
    clock = first - 1;
    if (wants) {
      for (let v = 2; v < 12; v++) hub.send(C.frameTopic(UID, 0), { t: 'state', frame: v, env: open(v) });
      if (cs.record.version !== 11) return 'the frames were not applied: ' + cs.lastVerdict;
      if (armed.size !== 1 || due() !== first) return 'ten frames moved the ask for a start point from ' + first + ' to ' + due() + ' (' + armed.size + ' armed)';
      return cs.liveLink.askDelayMs(NaN) === CFG.SESSION_CONFIG.liveAskMs || 'ten frames backed the ask off to ' + cs.liveLink.askDelayMs(NaN) + ' ms with none sent';
    }
    hub.send(C.frameTopic(UID, 0), { t: 'state', frame: 2, env: open(2) });
    if (cs.record.version !== 2) return 'the frame was not applied: ' + cs.lastVerdict;
    if (armed.size !== 1) return 'a frame left ' + armed.size + ' re-reads armed (one timer per session)';
    if (!(due() > first)) return 'a frame did not defer the re-read (still due at ' + due() + ', armed for ' + first + ')';
    return srv.calls.filter((c) => c[0] === 'accrue').length === 0 || 'a frame asked the engine';
  });
  /* HUNT-4 (lane a-client-load; 11-19 server audit row 5): the push is the feed. An unviewed hunter fed a frame every
     10 s makes no call for three minutes; when its channel is lost (an error) ONE re-read goes out AT ONCE (a frame may
     have been missed); a flapping channel asks once, not per drop; with the channel back and quiet, it makes NO call of
     its own (the 60 s hr_load is gone: the next frame is the whole character). */
  await t('HUNT-4', async () => {
    const MIN = 60000;
    let ver = 1, clock = 0, seq = 0;
    const open = (v) => env(v, { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: false } });
    const calls = [];
    const srv = { rpc: async (name) => { calls.push({ at: clock, name }); return { ok: true, status: 200, body: open(ver), closed: false }; },
      accrue: async () => { calls.push({ at: clock, name: 'accrue' }); return { ok: true, status: 200, body: Object.assign({ accrued: true }, open(ver)), closed: false }; } };
    const hub = fakeHub();
    const armed = new Map();
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, viewed: false, now: () => clock,
      setTimer: (fn, ms) => { armed.set(++seq, { fn, at: clock + ms }); return seq; }, clearTimer: (id) => { armed.delete(id); } });
    const until = async (to) => {
      for (; clock <= to; clock += 100) {
        for (const [id, a] of Array.from(armed)) if (a.at <= clock && armed.has(id)) { armed.delete(id); a.fn(); for (let k = 0; k < 4; k++) await new Promise((r) => setImmediate(r)); }
      }
    };
    await cs.load(); cs.connect();
    const topic = C.frameTopic(UID, 0);
    calls.length = 0;
    for (let k = 1; k <= 18; k++) { await until(k * 10000); ver++; hub.send(topic, { t: 'state', frame: ver, env: open(ver) }); }
    if (calls.length) return 'a hunter fed a frame every 10 s made ' + calls.length + ' call(s) in three minutes: ' + calls.map((c) => c.name).join(',');
    await until(182000);
    const lost = clock;
    hub.topics.get(topic).onStatus('CHANNEL_ERROR');
    await until(lost + 500);
    const caught = calls.filter((c) => c.at >= lost);
    if (caught.length !== 1) return 'the lost channel brought ' + caught.length + ' re-read(s) within 0.5 s (one, at once; the deferral ran to ' + (lost - 2000 + MIN) + ')';
    if (caught[0].name !== 'hr_load') return 'the lost channel\'s catch-up asked ' + caught[0].name + ' (an unviewed hero reads itself with a plain read, never the engine\'s budget)';
    if (cs.record.version !== ver) return 'after the catch-up the record is at ' + cs.record.version + ', the server at ' + ver;
    /* flapping: the re-join fails twice more before it holds; no further catch-up */
    for (let k = 0; k < 2; k++) { await until(clock + 3000); const t2 = hub.topics.get(topic); if (t2) t2.onStatus('CHANNEL_ERROR'); }
    const flaps = calls.filter((c) => c.at > lost + 500 && c.at < clock).length;
    if (flaps) return 'a flapping channel asked ' + flaps + ' more catch-up(s)';
    /* back and quiet: no read of its own (the next frame is the whole character, and viewing it asks at once) */
    await until(clock + 70000);
    const t3 = hub.topics.get(topic); if (t3) t3.onStatus('SUBSCRIBED');
    const back = clock;
    await until(back + 3 * MIN);
    /* the join's one ask for a whole next frame (hr_frame_rebase, 1076-frame-delta.sql) is no read: one DELETE of its own memo */
    const asked = calls.filter((c) => c.at >= back && c.name === 'hr_frame_rebase').length;
    if (asked !== 1) return 'the re-join asked for a whole frame ' + asked + ' time(s) (once a join)';
    const quiet = calls.filter((c) => c.at > back && c.name !== 'hr_frame_rebase');
    if (quiet.length) return 'with the channel back and quiet the unviewed hunter read ' + quiet.length + ' time(s) in three minutes (none): ' + quiet.map((c) => c.name + '@' + (c.at - back)).join(',');
    ver++; hub.send(topic, { t: 'state', frame: ver, env: open(ver) });
    return cs.record.version === ver || 'the frame after the quiet did not bring the record to the server\'s ' + ver + ' (at ' + cs.record.version + ')';
  });
  /* HUNT-5: a hero NOT on screen whose hunt ended while its channel was down (the end's frame went to nobody, and no later frame comes):
     the join after the loss reads it once. A first join reads nothing. */
  await t('HUNT-5', async () => {
    let ver = 5, ended = false, st = null;
    const calls = [];
    const body = () => env(ver, { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended } });
    const srv = { rpc: async (name) => { calls.push(name); return { ok: true, status: 200, body: name === 'hr_load' ? body() : { ok: true }, closed: false }; },
      accrue: async () => { calls.push('accrue'); return { ok: true, status: 200, body: body(), closed: false }; } };
    let clock = 0, seq = 0;
    const armed = new Map();
    const settle = async () => { for (let k = 0; k < 12; k++) await new Promise((r) => setImmediate(r)); };
    const until = async (to) => { for (; clock <= to; clock += 100) for (const [id, a] of Array.from(armed)) if (a.at <= clock && armed.delete(id)) { a.fn(); await settle(); } };
    const cs = new C.CharacterSession({ slot: 1, uid: UID, server: srv, viewed: false, now: () => clock,
      channel: (topic, onMsg, onStatus) => { st = { onMsg, onStatus }; return () => {}; },
      setTimer: (fn, ms) => { armed.set(++seq, { fn, at: clock + ms }); return seq; }, clearTimer: (id) => { armed.delete(id); } });
    const reads = () => calls.filter((c) => c !== 'hr_frame_rebase').join(',');
    await cs.load(); cs.connect();
    calls.length = 0;
    st.onStatus('SUBSCRIBED'); await settle();
    if (reads()) return 'a first join read a hunting hero: ' + reads();
    ver = 6; st.onMsg({ t: 'state', frame: 6, env: body() });
    st.onStatus('OFFLINE'); await until(1000);   // the loss's own read: the hunt is still open
    ended = true; ver = 7;
    await until(8000);
    if (cs.read('hunt').ended) return 'the case no longer builds its situation: the end was read before the join';
    calls.length = 0;
    st.onStatus('SUBSCRIBED'); await settle(); await until(clock + 60000);
    if (cs.read('hunt').ended !== true) return 'a minute after the rejoin the hero still reads as hunting';
    return reads() === 'hr_load' || 'the join after a loss read ' + (reads() || 'nothing') + ' (want one hr_load)';
  });
  /* ASK-1 (live 10-23, Andy's four-hero party: 1,906 `rate_limited` refusals in a day). hr_rate_gate's accrue
     budget, 30 a minute, is the ACCOUNT's (hr_rate_counters is keyed on user and bucket), so ONE character
     sustains at most 6 asks a minute (ask-pacer.js: a bucket of a minute's asks), whoever asks. HUNTING, four
     sessions of one account in one party for 10 simulated minutes: every settle moves each member's version by 2
     and pushes the gap frame to the other three, every channel re-joins each 20 s, a second device spends 20 a
     minute of the same budget and the gate refuses past 30. Each hero stays <= 6 a minute; a gap or a join asks
     nothing (the armed re-read restates the whole character within one poll); a refusal holds the asking and
     shows nothing. TOWN: a gap asks one hello, one in flight however many frames come; a gap frame every 2 s for
     5 minutes costs at most a minute's burst plus 6 a minute, and the last gap is still caught up. */
  await t('ASK-1', async () => {
    const PER = 6, BURST = 8, LAT = 800, MIN = 60000, POLL = CFG.SESSION_CONFIG.huntPollMs, HOLD = CFG.SESSION_CONFIG.liveRefillMs;
    if (CFG.SESSION_CONFIG.engineAsksPerMin > PER || CFG.SESSION_CONFIG.engineAskBurst > BURST || PER * CFG.SESSION_CONFIG.maxConcurrentCharacters >= 30) return 'four heroes may ask past the account\'s 30 a minute';
    const clock = { t: 0 };
    let tid = 0, from = 'timer', hunting = true, lastSettle = -Infinity;
    const timers = new Map(), late = [], frames = [], rejoins = [], ver = [10, 20, 30, 40], errors = [];
    const tm = { setTimer: (fn, ms) => { timers.set(++tid, { fn, at: clock.t + Math.max(0, ms) }); return tid; }, clearTimer: (i) => timers.delete(i), now: () => clock.t };
    const gate = { start: -Infinity, n: 0 };
    const spend = () => { if (gate.start + MIN <= clock.t) { gate.start = clock.t; gate.n = 0; } return ++gate.n <= 30; };
    const asks = [[], [], [], []], refused = [[], [], [], []], restated = [[], [], [], []];
    const envOf = (s) => env(ver[s], { hunt: { session_id: 'h' + s, hunt_id: 'mill_cellar', ended: !hunting } });
    const srvFor = (s) => ({
      rpc: async () => ({ ok: true, status: 200, body: envOf(s), closed: false }),
      accrue: () => {
        asks[s].push({ at: clock.t, from, hunting });
        const snap = envOf(s);   // the server reads the character as the ask arrives
        const ok = spend();
        return new Promise((resolve) => late.push({ at: clock.t + LAT, run: () => {
          if (!ok) { refused[s].push(clock.t); return resolve({ ok: false, status: 429, body: { ok: false, error: 'rate_limited' }, closed: false }); }
          let body = snap;
          if (hunting && clock.t - lastSettle >= 15000) {   // the party settle: every member's version moves twice; the others get a frame
            lastSettle = clock.t;
            for (let k = 0; k < 4; k++) ver[k] += 2;
            for (let k = 0; k < 4; k++) if (k !== s) frames.push({ at: clock.t + 150, k, v: ver[k] });
            body = envOf(s);
          }
          restated[s].push(clock.t);
          resolve({ ok: true, status: 200, body: Object.assign({ accrued: true }, body), closed: false });
        } }));
      },
    });
    const joins = [];
    const css = [0, 1, 2, 3].map((s) => new C.CharacterSession({ slot: s, uid: UID, server: srvFor(s), ...tm,
      channel: (topic, onMessage, onStatus) => { joins[s] = { onMessage, onStatus }; return () => {}; } }));
    const settle = async () => { for (let k = 0; k < 6; k++) await new Promise((r) => setImmediate(r)); };
    const run = async (untilMs, o) => {
      for (; clock.t < untilMs; clock.t += 100) {
        await new Promise((r) => setImmediate(r));   // what the last tick started runs at its own instant
        for (let i = 0; i < late.length; i++) if (late[i] && late[i].at <= clock.t) { const l = late[i]; late[i] = null; l.run(); await settle(); }
        /* the server moves hero 1 with no frame (a party invite, another device) and it re-joins its topic: a hello */
        if (o.rejoinEvery && clock.t % o.rejoinEvery === 0) { ver[1] += 2; rejoins.push({ at: clock.t }); }
        for (let i = 0; i < rejoins.length; i++) if (rejoins[i] && rejoins[i].at <= clock.t) {
          rejoins[i] = null; from = 'join'; if (joins[1]) joins[1].onStatus('SUBSCRIBED'); from = 'timer'; await settle();
        }
        /* a pushed frame is the WHOLE character (2026-12-25-frame-push-revive.sql): a restatement that asks nothing */
        for (let i = 0; i < frames.length; i++) if (frames[i] && frames[i].at <= clock.t) {
          const f = frames[i]; frames[i] = null; from = 'frame';
          if (joins[f.k] && joins[f.k].onMessage({ t: 'state', frame: f.v, env: Object.assign(envOf(f.k), { version: f.v }) })) restated[f.k].push(clock.t);
          from = 'timer'; await settle();
        }
        if (o.joins && clock.t % 20000 === 0) for (const j of joins) { from = 'join'; j.onStatus('SUBSCRIBED'); from = 'timer'; await settle(); }
        if (o.other && clock.t % Math.floor(MIN / o.other) === 0) spend();
        for (const [i, x] of Array.from(timers)) if (x.at <= clock.t && timers.has(i)) { timers.delete(i); x.fn(); await settle(); }
      }
    };
    /* the most asks of `list` in any window of `w` ms */
    const most = (list, w) => Math.max(0, ...list.map((x) => list.filter((y) => y.at >= x.at && y.at < x.at + w).length));
    /* the heroes open 4.1 s apart (a player opens them one by one), so their asks are not in lockstep */
    for (const cs of css) { cs.subscribe((c, why) => { if (why === 'error') errors.push(c.slot); }); await cs.load(); cs.connect(); await run(clock.t + 4100, {}); }
    /* five minutes on our own. Past the first minute (four live views backing off from no start point may
       meet the gate there once: a burst, held) the gate never refuses and every gap is restated by the next poll */
    await run(5 * MIN, { joins: true });
    for (let s = 0; s < 4; s++) for (let i = 1; i < restated[s].length; i++) {
      const w = restated[s][i] - restated[s][i - 1];
      if (restated[s][i - 1] >= MIN && w > POLL + LAT + 1000) return 'hero ' + s + ' went ' + w + ' ms without a whole restatement while hunting (a gap waits past one poll)';
    }
    if (refused.some((r) => r.some((x) => x >= MIN))) return 'four heroes of one account met the account gate on their own';
    /* five more with a second device on the same budget: the gate refuses, and each refusal holds the asking */
    await run(10 * MIN, { joins: true, other: 20 });
    for (let s = 0; s < 4; s++) {
      const a = asks[s].filter((x) => x.hunting);
      if (a.length > PER * 10) return 'hero ' + s + ' asked the engine ' + a.length + ' times in 10 minutes of a party hunt (budget ' + PER + ' a minute)';
      const extra = a.filter((x) => x.from !== 'timer');
      if (extra.length) return 'hunting, hero ' + s + ' asked ' + extra.length + ' hellos of its own for a ' + extra[0].from + ' (the armed re-read restates it)';
      for (const r of refused[s]) { const again = asks[s].find((x) => x.at > r && x.at < r + HOLD); if (again) return 'hero ' + s + ' asked again ' + (again.at - r) + ' ms after a refusal (hold ' + HOLD + ')'; }
    }
    if (!refused.some((r) => r.length)) return 'the harness never met the account gate (the hold is untested)';
    if (errors.length) return 'a refusal showed the player an error (heroes ' + errors.join(',') + ')';
    /* TOWN: the hunt ends. A minute later six FRAMES ask nothing (each is the whole character, applied as it
       stands); six RE-JOINS inside one round trip (the server moved hero 1 with no frame) ask ONE hello in flight
       and ONE after it */
    hunting = false;
    await run(12 * MIN, {});
    let mark = asks[1].length;
    for (let i = 0; i < 6; i++) { ver[1] += 2; frames.push({ at: clock.t + 100 * i, k: 1, v: ver[1] }); }
    await run(clock.t + 2000, {});
    if (asks[1].length !== mark) return 'six frames in town asked ' + (asks[1].length - mark) + ' hellos (a frame is the whole character)';
    if (css[1].record.version !== ver[1]) return 'the last of six frames in town was not applied whole (' + css[1].record.version + ' of ' + ver[1] + ')';
    mark = asks[1].length;
    for (let i = 0; i < 6; i++) { ver[1] += 2; rejoins.push({ at: clock.t + 100 * i }); }
    await run(clock.t + POLL, {});
    const burst = asks[1].slice(mark);
    if (burst.length !== 2 || burst[0].from !== 'join') return 'six re-joins in town asked ' + burst.length + ' hellos (one in flight, one after it)';
    /* the first answer predates the last five moves; the one after it restates the whole character at the server's version */
    const rec = css[1].record;
    if (rec.version !== ver[1] || rec.data.state.gold !== 1) return 'the re-join burst was not restated by a whole answer at the server\'s version (' + rec.version + ' of ' + ver[1] + ')';
    /* a re-join every 2 s for 5 minutes while a second device spends 40 a minute: a minute's burst, then 6 a
       minute, each refusal held; then the last move is still restated by a whole answer (owed, never dropped) */
    const from5 = asks[1].length, held = refused[1].length;
    await run(clock.t + 5 * MIN, { rejoinEvery: 2000, other: 40 });
    const storm = asks[1].slice(from5), lastGap = clock.t - 2000;
    if (storm.length > BURST + PER * 5 || most(storm, MIN) > BURST + PER) return 'a re-join every 2 s asked ' + storm.length + ' hellos in 5 minutes (' + most(storm, MIN) + ' in one minute)';
    await run(clock.t + 2 * MIN, {});
    if (!restated[1].some((x) => x > lastGap)) return 'the last move of the storm was never caught up by a whole answer';
    /* the account's minute filled by the other device: a re-join's hello is refused, held, owed and asked again until it lands */
    await run(clock.t + 16000, { other: 120 });
    const gapAt = clock.t;
    ver[1] += 2; rejoins.push({ at: gapAt });
    await run(clock.t + 30000, { other: 120 });
    await run(clock.t + 2 * MIN, {});
    if (!refused[1].some((x) => x > gapAt)) return 'the full gate never refused the re-join\'s hello (the catch-up is untested)';
    if (!restated[1].some((x) => x > gapAt)) return 'a re-join whose hello was refused was never caught up';
    /* a full gate with the hero's own budget rested: every refusal holds the asking (never re-asked at once) */
    await run(clock.t + 30000, { rejoinEvery: 3000, other: 120 });
    const townRefused = refused[1].slice(held);
    if (!townRefused.length) return 'the town never met the account gate (the hold is untested there)';
    for (const r of townRefused) { const again = asks[1].find((x) => x.at > r && x.at < r + HOLD); if (again) return 'in town hero 1 asked again ' + (again.at - r) + ' ms after a refusal (hold ' + HOLD + ')'; }
    return true;
  });
  /* ASK-2 (perf audit 10-23: a four-hero leave-together cost 37 s, 85 calls and 18 refusals). Four sessions of
     one account leave their party hunt at once; the server closes the instance late (15 s past leave_at, inside
     leaveLateMs). Every not-due answer carries the record's own version, so it is NOT re-read in full (hr_load);
     the close is asked a hair after leave_at and then backed off (2, 2.4, 4.8, 9.6 s), so the leave meets no
     refusal, costs each hero at most 7 engine asks and 2 full reads, and every hero sees its hunt end. */
  await t('ASK-2', async () => {
    const S0 = Date.parse('2031-01-01T00:00:00Z'), LAT = 800, MIN = 60000, LEAVE_IN = 7000, CLOSE_LATE = 15000;
    const clock = { t: 0 };
    let tid = 0, leaveAt = null, closed = false;
    const timers = new Map(), late = [], ver = [10, 20, 30, 40];
    const tm = { setTimer: (fn, ms) => { timers.set(++tid, { fn, at: clock.t + Math.max(0, ms) }); return tid; }, clearTimer: (i) => timers.delete(i), now: () => clock.t };
    const gate = { start: -Infinity, n: 0 };
    const spend = () => { if (gate.start + MIN <= clock.t) { gate.start = clock.t; gate.n = 0; } return ++gate.n <= 30; };
    const calls = [[], [], [], []], refused = [];
    const iso = (ms) => new Date(ms).toISOString();
    const huntOf = (s) => ({ session_id: 'h' + s, hunt_id: 'mill_cellar', ended: closed,
      session: { id: 'h' + s, leave_at: leaveAt === null || closed ? null : iso(leaveAt), phase: leaveAt === null ? 'hunting' : 'leaving' } });
    const envOf = (s) => env(ver[s], { now: iso(S0 + clock.t), hunt: huntOf(s) });
    const srvFor = (s) => ({
      rpc: async (name) => {
        calls[s].push({ at: clock.t, name });
        if (name === 'hr_hunt_leave') {
          if (leaveAt === null) leaveAt = S0 + clock.t + LEAVE_IN;
          return { ok: true, status: 200, body: { ok: true, pending: true, session: { id: 'h' + s, leave_at: iso(leaveAt) } }, closed: false };
        }
        return { ok: true, status: 200, body: envOf(s), closed: false };
      },
      accrue: () => {
        calls[s].push({ at: clock.t, name: 'accrue' });
        const ok = spend();
        return new Promise((resolve) => late.push({ at: clock.t + LAT, run: () => {
          if (!ok) { refused.push({ s, at: clock.t }); return resolve({ ok: false, status: 429, body: { ok: false, error: 'rate_limited' }, closed: false }); }
          /* the close: the first ask CLOSE_LATE past leave_at ends every member (each version moves) */
          if (!closed && leaveAt !== null && S0 + clock.t >= leaveAt + CLOSE_LATE) {
            closed = true;
            for (let k = 0; k < 4; k++) ver[k] += 1;
            return resolve({ ok: true, status: 200, body: Object.assign({ accrued: true }, envOf(s)), closed: false });
          }
          /* the hunt closed by another member's settle: a town answer at the new version (no state) */
          if (closed) return resolve({ ok: true, status: 200, body: { ok: true, accrued: false, reason: 'idle', version: ver[s], now: iso(S0 + clock.t) }, closed: false });
          /* still open: the settle is not due, the record's own version and state */
          resolve({ ok: true, status: 200, body: Object.assign(envOf(s), { accrued: false, settled: false, reason: 'not_due' }), closed: false });
        } }));
      },
    });
    const css = [0, 1, 2, 3].map((s) => new C.CharacterSession({ slot: s, uid: UID, server: srvFor(s), ...tm }));
    for (const cs of css) await cs.load();
    const settle = async () => { for (let k = 0; k < 6; k++) await new Promise((r) => setImmediate(r)); };
    const run = async (untilMs) => {
      for (; clock.t < untilMs; clock.t += 100) {
        await new Promise((r) => setImmediate(r));   // what the last tick started runs at its own instant
        for (let i = 0; i < late.length; i++) if (late[i] && late[i].at <= clock.t) { const l = late[i]; late[i] = null; l.run(); await settle(); }
        for (const [i, x] of Array.from(timers)) if (x.at <= clock.t && timers.has(i)) { timers.delete(i); x.fn(); await settle(); }
      }
    };
    await run(2 * MIN);
    const from = clock.t;
    const leaving = css.map((cs) => cs.leaveHunt());
    await run(from + LEAVE_IN + CLOSE_LATE + CFG.SESSION_CONFIG.leaveLateMs);
    if ((await Promise.all(leaving)).some((r) => !r.ok)) return 'a pending leave was refused';
    const met = refused.filter((r) => r.at >= from);
    if (met.length) return 'the leave met ' + met.length + ' refusals of the account gate';
    for (let s = 0; s < 4; s++) {
      const c = calls[s].filter((x) => x.at >= from);
      const asks = c.filter((x) => x.name === 'accrue').length, reads = c.filter((x) => x.name === 'hr_load').length;
      if (asks > 7 || reads > 2) return 'hero ' + s + '\'s leave cost ' + asks + ' engine asks and ' + reads + ' full reads (at most 7 and 2)';
      if (!(css[s].record.data.hunt && css[s].record.data.hunt.ended === true)) return 'hero ' + s + ' never saw its hunt end';
    }
    return true;
  });
  /* ASK-3 (the version a hunter's idle answer is checked against): a frame is the WHOLE character
     (2026-12-25-frame-push-revive.sql), so a record raised by any frame, one that skipped versions included, is
     whole at its version and an idle answer at it asks nothing more (no hr_load), however old the copy. In town a
     copy older than wholeFreshMs is always re-read. */
  await t('ASK-3', async () => {
    const calls = [];
    let ver = 10, ended = false, now = 1000;
    const body = () => env(ver, { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended } });
    const srv = {
      rpc: async (name) => { calls.push(name); return { ok: true, status: 200, body: body(), closed: false }; },
      accrue: async () => { calls.push('accrue'); return { ok: true, status: 200, body: Object.assign(body(), { accrued: false, settled: false, reason: 'not_due' }), closed: false }; },
    };
    const hub = fakeHub();
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, ...timers, now: () => now });
    await cs.load(); cs.connect();
    const topic = C.frameTopic(UID, 0);
    const ask = async () => { calls.length = 0; await cs.hello(); await new Promise((r) => setImmediate(r)); return calls.join(','); };
    if ((await ask()) !== 'accrue') return 'an idle answer at the version just read whole was re-read';
    now += 60000;
    if ((await ask()) !== 'accrue') return 'a hunter\'s idle answer at a version held whole for a minute was re-read (its next ask restates it): ' + calls.join(',');
    ver = 12; hub.send(topic, { t: 'state', frame: 12, env: body() });
    if (cs.record.version !== 12) return 'the frame that skipped a version was not applied: ' + cs.lastVerdict;
    if ((await ask()) !== 'accrue') return 'an idle answer after a (whole) frame that skipped a version was re-read: ' + calls.join(',');
    ver = 13; hub.send(topic, { t: 'state', frame: 13, env: body() });
    if ((await ask()) !== 'accrue') return 'an idle answer after a consecutive frame was re-read: ' + calls.join(',');
    /* in town an idle answer to a copy past wholeFreshMs is always read in full (what no version moves, a party invite, still arrives) */
    ended = true; await cs.load();
    now += CFG.SESSION_CONFIG.wholeFreshMs + 1;
    return (await ask()) === 'accrue,hr_load' || 'an idle answer in town, to a copy ' + (CFG.SESSION_CONFIG.wholeFreshMs + 1) + ' ms old, was not re-read in full: ' + calls.join(',');
  });
  /* JOIN-READ (hunt-path baseline 2026-11-10, finding 3: "each idle hero is read twice", the roster's hr_load and a second one
     because the join's idle settle always re-read; four heroes home cost eight). The hero is opened through the account,
     as boot.js does, and its topic joined; the engine's answer is the real idle one (hr-accrue index.ts: no state, only
     the version the hero stands at). The reads of each hero are COUNTED. */
  await t('JOIN-READ', async () => {
    const FRESH = CFG.SESSION_CONFIG.wholeFreshMs;
    if (!(FRESH > 0 && FRESH < CFG.SESSION_CONFIG.rosterReadFreshMs)) return 'wholeFreshMs ' + FRESH + ' is not inside the roster answer\'s own window (' + CFG.SESSION_CONFIG.rosterReadFreshMs + ')';
    const tick = () => new Promise((r) => setImmediate(r));
    /* one account, two heroes in town: the roster, `listMs` on the characters screen, both opened, `joinMs` to the join */
    const scene = async (listMs, joinMs, before) => {
      let now = 5000;
      const ver = { 0: 7, 1: 3 }, calls = [], hub = fakeHub();
      const srv = {
        rpc: async (name, a) => {
          const body = (s) => env(ver[s], s === 0 ? { hero_slots: [0, 1], name: 'Ada', account: { max_concurrent: 4 } } : { name: 'Bram' });
          /* the roster's one read (hr_boot) reads every hero once: counted as each hero's read */
          if (name === 'hr_boot') return { ok: true, status: 200, closed: false, body: bootAnswer(a, (s) => { calls.push('hr_load:' + s); return body(s); }) };
          if (name !== 'hr_load') return { ok: true, status: 200, body: { ok: true }, closed: false };
          calls.push('hr_load:' + a.p_slot);
          return { ok: true, status: 200, closed: false, body: body(a.p_slot) };
        },
        accrue: async (b) => { calls.push('accrue:' + b.slot); return { ok: true, status: 200, closed: false, body: { ok: true, accrued: false, reason: 'no_activity', version: ver[b.slot], now: new Date(now).toISOString() } }; },
      };
      const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server: srv, tab: memStore(), channel: hub.channel,
        timers: { setTimer: () => 0, clearTimer: () => {}, now: () => now } });
      const join = async (s) => { hub.topics.get(C.frameTopic(UID, s)).onStatus('SUBSCRIBED'); await tick(); await tick(); };
      const n = (what, s) => calls.filter((c) => c === what + ':' + s).length;
      await acc.roster();
      now += listMs;
      const r = await acc.open(0); await acc.openOthers([1]);
      if (!r.ok || calls.length !== 2) return { err: 'the heroes did not open on the roster\'s two answers: ' + calls.join(',') };
      now += joinMs;
      if (before) before(ver);
      await join(0); await join(1);
      return { reads: () => [n('hr_load', 0), n('hr_load', 1)].join(), asks: () => [n('accrue', 0), n('accrue', 1)].join(), calls, acc, join, step: (ms) => { now += ms; } };
    };
    /* a reload: opened at once on what the roster read, joined a moment later */
    const a = await scene(0, 400);
    if (a.err) return a.err;
    if (a.asks() !== '1,1') return 'a join did not ask its one settle a hero: ' + a.calls.join(',');
    if (a.reads() !== '1,1') return 'a hero in town was read ' + a.reads() + ' times on the way in, want the roster\'s one each: ' + a.calls.join(',');
    if (a.acc.character(0).record.version !== 7 || a.acc.character(0).status !== 'ready') return 'the hero is not standing on the roster\'s answer';
    /* ...and a re-join long after (a dropped channel, a page back from away) reads it again: frames and nudges may have been missed */
    a.step(60000);
    await a.join(0);
    if (a.reads() !== '2,1') return 'a re-join a minute later did not read the hero again (' + a.reads() + '): ' + a.calls.join(',');
    /* the server moved the hero between the roster and the join (a settle, another device): read again */
    const b = await scene(0, 400, (ver) => { ver[0] = 8; });
    if (b.err) return b.err;
    if (b.reads() !== '2,1') return 'a hero the server moved to a newer version: reads ' + b.reads() + ', want 2,1';
    if (b.acc.character(0).record.version !== 8) return 'the newer version did not reach the record';
    /* the list stood a few seconds (still fresh enough to open on): the join reads again, as it always did */
    const c = await scene(FRESH + 1000, 0);
    if (c.err) return c.err;
    if (c.reads() !== '2,2') return 'a roster answer ' + (FRESH + 1000) + ' ms old at the join was not read again (' + c.reads() + '): its age was forgotten';
    /* the age runs from the roster's answer to the ask leaving, not from the open */
    const d = await scene(FRESH - 100, 200);
    if (d.err) return d.err;
    return d.reads() === '2,2' || 'a roster answer ' + (FRESH + 100) + ' ms old when the join asked was not read again (' + d.reads() + ')';
  });
  /* ASK-4 (lane/c-watched-settle-cost): the ask says which version the record holds whole (`have`). The settle floor's
     answer at exactly that version carries no character (hunt_slim): its start point is played with the record's own
     hunt, nothing is re-read and the record stands. A slim answer at any other version is never the character: behind
     it the full read follows (a client is never left on an old version). A full floor answer still replaces. */
  await t('ASK-4', async () => {
    const calls = [], asked = [], played = [];
    let ver = 10, slim = null, heard = 0;
    const body = () => env(ver, { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: false, pose: { units: [] } } });
    const live = { instance: { settled_to_ms: 1000 } };
    const srv = {
      rpc: async (name) => { calls.push(name); return { ok: true, status: 200, body: body(), closed: false }; },
      accrue: async (b) => {
        calls.push('accrue'); asked.push(b);
        const a = slim === null ? Object.assign(body(), { hunt_live: live })
          : { ok: true, hunt_slim: true, version: slim, now: new Date(5000).toISOString(), hunt_live: live };
        return { ok: true, status: 200, body: Object.assign(a, { accrued: false, settled: false, reason: 'below_min_span' }), closed: false };
      },
    };
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, ...timers });
    cs.liveLink.from = (b) => { played.push(b); };   // the live view's intake (live-link.js from), observed
    cs.subscribe((_, why) => { if (why === 'hello') heard++; });
    await cs.load();
    const ask = async () => { calls.length = 0; await cs.hello(); await new Promise((r) => setImmediate(r)); return calls.join(','); };
    slim = 10; played.length = 0;
    if ((await ask()) !== 'accrue') return 'a slim floor answer at the held version was re-read: ' + calls.join(',');
    if (asked[asked.length - 1].have !== 10) return 'the ask did not say which version the record holds whole: ' + JSON.stringify(asked[asked.length - 1]);
    if (cs.record.version !== 10 || heard !== 1) return 'the slim answer moved the record or told nobody (version ' + cs.record.version + ', ' + heard + ' hello)';
    if (played.length !== 1 || played[0].hunt_live !== live || !played[0].hunt || played[0].hunt.session_id !== 'h1' || played[0].state) {
      return 'the slim answer\'s start point was not played with the record\'s own hunt: ' + JSON.stringify(played).slice(0, 200);
    }
    /* the server moved on and the client never heard: a slim answer at the newer version is not the character */
    ver = 11; slim = 11;
    if ((await ask()) !== 'accrue,hr_load') return 'a slim answer ahead of the record was not re-read in full: ' + calls.join(',');
    if (cs.record.version !== 11) return 'the client stayed on version ' + cs.record.version + ' after a slim answer ahead of it';
    ver = 12; slim = null;
    if ((await ask()) !== 'accrue' || cs.record.version !== 12) return 'a full floor answer was not applied as the character: ' + calls.join(',') + ' at ' + cs.record.version;
    return asked[asked.length - 1].have === 11 || 'the ask after a full read named version ' + asked[asked.length - 1].have;
  });
  /* ASK-5 (lane/c-settle-flush, 30-plan L12): THE CONFIRM. The viewed poll of a running prediction says `confirm` (hunt-ask.js) and the
     server answers its check without saving (hunt-settle.js flushDue). That answer, slim at the held version, plays the check with the
     record's own hunt and re-reads nothing; one carrying the character whole (its version moved) is applied as it stands. Every other
     ask SAVES: a poll whose prediction wants a start point, a plain hello (the catch-up a settle_first refusal runs: catch-up.js), and a
     hello asked while a confirm is out, which waits for it and then asks its own (riding the confirm, the refused verb would be refused
     again). */
  await t('ASK-5', async () => {
    const calls = [], asked = [], played = [];
    let ver = 10, whole = false, gate = null, saveVer = null;
    const hunt = { session_id: 'h1', hunt_id: 'mill_cellar', ended: false, pose: { units: [] } };
    const check = { world_swing: 40, world_hash: 'w', settled_to_ms: 9000, seeds: { domain: 's', from: 40, list: [] } };
    const srv = {
      rpc: async (name) => { calls.push(name); return { ok: true, status: 200, body: env(ver, { hunt }), closed: false }; },
      accrue: async (b) => {
        calls.push(b.confirm === true ? 'confirm' : 'save'); asked.push(b);
        if (gate) await gate;
        if (b.confirm !== true) await new Promise((r) => setImmediate(r));   // a save answers a turn later than a confirm
        const a = b.confirm !== true ? Object.assign(env(saveVer === null ? ver : saveVer, { hunt }), { accrued: true, settled: true })
          : whole ? Object.assign(env(ver, { hunt }), { accrued: false, settled: false, reason: 'confirmed', hunt_check: check })
            : { ok: true, accrued: false, settled: false, reason: 'confirmed', hunt_slim: true, version: ver, now: new Date(5000).toISOString(), hunt_check: check };
        return { ok: true, status: 200, body: a, closed: false };
      },
    };
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, ...timers });
    cs.liveLink.from = (b) => { played.push(b); };   // the live view's intake (live-link.js from), observed
    let predicting = true;
    cs.liveLink.confirming = () => predicting;
    await cs.load();
    const settle = () => new Promise((r) => setImmediate(r));
    calls.length = 0; played.length = 0;
    await cs._huntPoll(); await settle();
    if (calls.join(',') !== 'confirm') return 'the viewed poll of a running prediction did not confirm alone: ' + calls.join(',');
    if (asked[asked.length - 1].have !== 10) return 'the confirm did not say which version the record holds whole: ' + JSON.stringify(asked[asked.length - 1]);
    if (cs.record.version !== 10 || played.length !== 1 || played[0].hunt_check !== check || !played[0].hunt || played[0].hunt.session_id !== 'h1' || played[0].state) {
      return 'the confirm\'s check was not played with the record\'s own hunt: ' + JSON.stringify(played).slice(0, 200);
    }
    predicting = false; calls.length = 0;
    await cs._huntPoll(); await settle();
    if (calls.join(',') !== 'save') return 'a poll whose prediction wants a start point did not save: ' + calls.join(',');
    calls.length = 0;
    await cs.hello(); await settle();
    if (calls.join(',') !== 'save') return 'a plain hello (the catch-up) did not save: ' + calls.join(',');
    let open; gate = new Promise((r) => { open = r; }); calls.length = 0; saveVer = 12;
    const out = cs.hello(true); const behind = cs.hello(); gate = null; open();
    await out; await behind;
    if (calls.join(',') !== 'confirm,save' || cs.record.version !== 12) return 'a save asked while a confirm was out rode it (answered before its own save landed): ' + calls.join(',') + ' at ' + cs.record.version;
    await settle();
    whole = true; ver = 13; saveVer = null; calls.length = 0;
    await cs.hello(true); await settle();
    return (calls.join(',') === 'confirm' && cs.record.version === 13) || 'a confirm carrying the character whole was not applied: ' + calls.join(',') + ' at ' + cs.record.version;
  });
  /* ASK-6 (lane/qa12-hallend): the end a live view played (live-link.js _noteEnd) asks the engine's floor to look for it. */
  await t('ASK-6', async () => {
    const asked = [], landed = [], timersOn = [];
    let ver = 10, gate = null;
    const hunt = { session_id: 'h1', hunt_id: 'mill_cellar', ended: false, pose: { units: [] } };
    const srv = {
      rpc: async () => ({ ok: true, status: 200, body: env(ver, { hunt }), closed: false }),
      accrue: async (b) => { const kind = b.confirm === undefined ? 'save' : b.confirm; asked.push(kind); if (gate) await gate;
        if (kind === 'save') await new Promise((r) => setImmediate(r));   // a save answers a turn later
        landed.push(kind);
        return { ok: true, status: 200, body: Object.assign(env(++ver, { hunt }), { accrued: true, settled: true }), closed: false }; },
    };
    let now = 0;
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, now: () => now,
      setTimer: (fn, ms) => { timersOn.push({ fn, at: now + ms, live: true }); return timersOn.length; }, clearTimer: (id) => { if (timersOn[id - 1]) timersOn[id - 1].live = false; } });
    await cs.load();
    const settle = () => new Promise((r) => setImmediate(r));
    const due = () => timersOn.filter((x) => x.live).map((x) => x.at - now);
    /* the prediction's end is on screen: want, and the end's own kind (live-link.js), as _noteEnd leaves them */
    const L = cs.liveLink;
    L.from = () => {};
    const end = () => { L._end = now + 2000; L.want = true; L._tries = 0; cs._armHuntPoll(); };
    cs._poll.stop(); end();
    if (Math.min(...due()) > CFG.SESSION_CONFIG.liveAskMs) return 'an end on screen is asked ' + due().join() + ' ms later';
    cs.onFrame({ t: 'state', frame: 99, env: env(++ver, { hunt }) });
    if (Math.min(...due()) > CFG.SESSION_CONFIG.liveAskMs) return 'a pushed frame put the end\'s ask off to ' + due().join() + ' ms';
    asked.length = 0;
    await cs._huntPoll(); await settle();
    if (asked.join() !== 'end') return 'the poll of an ended view asked ' + asked.join();
    /* a save asked behind an end's ask (a refused verb's catch-up) may not ride it: a look may save nothing */
    let open; gate = new Promise((r) => { open = r; }); asked.length = landed.length = 0;
    const a = cs.hello('end'), b = cs.hello(); gate = null; open();
    await a; await b;
    if (asked.join() !== 'end,save' || landed.join() !== 'end,save') return 'a save asked while an end was asked rode it (answered before its own landed): ' + asked.join() + ' / ' + landed.join();
    await settle();
    /* an end behind a confirm is asked after it, as the end's */
    gate = new Promise((r) => { open = r; }); asked.length = 0;
    const c = cs.hello(true), d = cs.hello('end'); gate = null; open();
    await c; await d; await settle();
    if (asked.join() !== 'true,end') return 'an end asked while a confirm was out went as ' + asked.join();
    /* in town nothing of it goes */
    hunt.ended = true; await cs.load(); asked.length = 0;
    await cs.hello('end'); await settle();
    return asked.join() === 'save' || 'a hero in town asked the engine ' + asked.join();
  });
  /* CLOCK-END (lane/qa12-hallend, QA pass 11): an unviewed hero has no poll, so the one end its record names (stamina, spent 1:1) is asked
     when it comes. The closed half is the tick's, which lands the same end (tests/hunt-sessions-settle.mjs END-FLOOR). */
  await t('CLOCK-END', async () => {
    const S0 = Date.parse('2031-01-01T00:00:00Z'), iso = (ms) => new Date(ms).toISOString();
    const make = async (viewed, st) => {
      const calls = [], armed = [];
      let now = 0, ver = 1;
      const cut = { ended: false };
      const body = () => env(++ver, { now: iso(S0 + now), stamina: st, hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: cut.ended, session: { id: 'h1', leave_at: null } } });
      const srv = { rpc: async (n) => { calls.push(n); return { ok: true, status: 200, body: body(), closed: false }; },
        accrue: async (b) => { calls.push('accrue:' + b.confirm); cut.ended = true; return { ok: true, status: 200, body: Object.assign({ accrued: true }, body()), closed: false }; } };
      const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, viewed, now: () => now,
        setTimer: (fn, ms) => { armed.push({ fn, at: now + ms, live: true }); return armed.length; }, clearTimer: (id) => { if (armed[id - 1]) armed[id - 1].live = false; } });
      await cs.load();
      calls.length = 0;
      const run = async (to) => { for (;;) { const next = armed.filter((x) => x.live && x.at <= to).sort((x, y) => x.at - y.at)[0]; if (!next) break;
        now = Math.max(now, next.at); next.live = false; next.fn(); for (let k = 0; k < 4; k++) await new Promise((r) => setImmediate(r)); } now = to; };
      return { cs, calls, run, armed };
    };
    const left = 40 * 60000, st = { ms: left, at: iso(S0), hunting: true };
    const u = await make(false, st);
    await u.run(left);
    if (u.calls.length) return 'an unviewed hero asked before its stamina ran out: ' + u.calls.join();
    await u.run(left + 5000);
    if (u.calls.join() !== 'accrue:end') return 'an unviewed hero\'s stamina ran out and it asked ' + JSON.stringify(u.calls);
    await u.run(left + 600000);
    if (u.calls.length !== 1) return 'its end was asked more than once: ' + u.calls.join();
    /* the server still says it hunts (its pool was filled): at most the closing asks, then the tick's */
    const town = await make(false, { ms: left, at: iso(S0), hunting: false });
    await town.run(left + 600000);
    if (town.calls.length) return 'a hero whose pool does not drain was asked about: ' + town.calls.join();
    const away = await make(false, st);
    away.cs.setAway(true);
    await away.run(left + 5000);
    if (away.calls.some((c) => c.startsWith('accrue'))) return 'a page away asked the engine at a stamina end: ' + away.calls.join();
    /* a pool past the longest timer a browser holds (2^31 - 1 ms; a longer one fires at once, so it read the hero over and over) */
    const far = await make(false, { ms: 40 * 86400000, at: iso(S0), hunting: true });
    if (far.armed.some((x) => x.at > 2147483647)) return 'an end 40 days out armed a timer of ' + Math.max(...far.armed.map((x) => x.at)) + ' ms: a browser fires it at once';
    const none = await make(false, undefined);
    await none.run(left + 600000);
    return none.calls.length === 0 || 'a hero with no pool in its record was asked about: ' + none.calls.join();
  });
  await t('HELLO-1', async () => {
    const calls = [];
    const srv = {
      rpc: async (name, args) => { calls.push(name); return { ok: true, status: 200, body: env(3, { skills: { mining: 9 } }), closed: false }; },
      accrue: async () => { calls.push('accrue'); return { ok: true, status: 200, body: { ok: true, accrued: false, reason: 'idle', version: 4 }, closed: false }; },
    };
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, ...timers });
    await cs.hello();
    if (!cs.record || cs.record.version !== 3 || !cs.record.data.skills) return 'an idle settle answer was applied as the character';
    return calls.join(',') === 'accrue,hr_load' || 'the full read did not follow an idle settle: ' + calls.join(',');
  });

  /* EQUIP-1 (tracker r16, "equipping answers at once"): an engine intent's answer IS the envelope (hr-accrue
     answers hr_state_of after its commit): it is applied as it stands, ONE round trip, no hr_load after it.
     An answer without an envelope, or one older than the record, still re-reads; an RPC intent always re-reads. */
  await t('EQUIP-1', async () => {
    const calls = [];
    let body = Object.assign({ ok: true, verb: 'equip' }, env(5, { equipment: { weapon: 'iron_sword' } }));
    const srv = {
      /* An RPC intent's answer is never the character, even one shaped like an envelope. */
      rpc: async (name) => { calls.push(name); return { ok: true, status: 200, body: name === 'hr_load' ? env(4, { equipment: {} }) : env(9, { equipment: { weapon: 'ghost' } }), closed: false }; },
      accrue: async () => { calls.push('accrue'); return { ok: true, status: 200, body, closed: false }; },
    };
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, ...timers });
    await cs.load();
    const r = await cs.edgeIntent('equip', { equip: { weapon: 'iron_sword' } });
    if (!r.ok) return 'the equip answered ' + JSON.stringify(r);
    if (calls.join(',') !== 'hr_load,accrue') return 'the equip cost more than one round trip: ' + calls.join(',');
    if (cs.record.version !== 5 || cs.record.data.equipment.weapon !== 'iron_sword') return 'the equip answer was not applied';
    body = { ok: true };
    await cs.edgeIntent('equip', { equip: { weapon: null } });
    /* ...its re-read answers an older version (not applied), so ONE bounded resync follows (read-gate.js); the next
       ones in the resync window are owed to its end, never sent per intent */
    if (calls.join(',') !== 'hr_load,accrue,accrue,hr_load,hr_load') return 'an answer with no envelope did not re-read: ' + calls.join(',');
    body = Object.assign({ ok: true }, env(2, { equipment: {} }));
    await cs.edgeIntent('equip', { equip: { weapon: null } });
    if (calls.slice(-2).join(',') !== 'accrue,hr_load' || cs.record.version === 2) return 'a stale answer was applied or not re-read: ' + calls.join(',');
    await cs.lockItem('iron_sword', true);
    return calls.slice(-2).join(',') === 'hr_item_lock,hr_load' || 'an RPC intent no longer re-reads: ' + calls.join(',');
  });

  /* SPEND-1 (spend-save.js): the purse is the account's, and the server plays a hunt's unsaved stretch with the purse as it is at the
     save. A purchase by a hero in town therefore first saves each open hunt that buys from the store, once a room and once in 15 s; a hunt on its
     own supplies, a press that spends nothing and a slow save hold nothing. */
  await t('SPEND-1', async () => {
    const four = { account: { max_concurrent: 4 } }; let now = 0, hang = false; const armed = [];
    const hunt = (sid, room) => ({ session_id: sid, hunt_id: 'mill_cellar', ended: false, instance: { id: room } });
    const set = (src) => ({ preset: 0, supply_source: src });
    const bySlot = { 0: env(1, four), 1: env(1, { ...four, hunt: hunt('h1', 'r1'), hunt_settings: set('store') }), 2: env(1, { ...four, hunt: hunt('h2', 'r1'), hunt_settings: set('store') }),
      3: env(1, { ...four, hunt: hunt('h3', 'r3'), hunt_settings: set('storage') }) };
    const srv = fakeServer(bySlot), plain = srv.accrue;
    srv.accrue = async (b) => { const a = await plain(b); if (hang && !b.intentId) await new Promise(() => {}); return a; };
    const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt' }, server: srv, tab: null,
      timers: { now: () => now, setTimer: (fn, ms) => { armed.push([fn, ms]); return armed.length; }, clearTimer: () => {} } });
    for (const s of [0, 1, 2, 3]) { const r = await acc.open(s); if (!r.ok) return 'hero ' + s + ' did not open: ' + JSON.stringify(r); }
    await new Promise((r) => setImmediate(r));
    const town = acc.characters().find((c) => c.slot === 0), log = () => srv.calls.filter((c) => c[0] !== 'hr_load').map((c) => (c[0] === 'accrue' ? (c[1].intentId ? c[1].verb : 'save ' + c[1].slot) : c[0])).join(',');
    const press = async (go, at) => { now = at; srv.calls.length = 0; await go(); return log(); };
    const buy = () => town.edgeIntent('shop_buy', { offer: 'food.bread', qty: 1, shown: 5 });
    const first = await press(buy, 100000);
    if (first !== 'save 1,shop_buy') return 'a purchase in town did not first save the one store-fed room: ' + first;
    const again = await press(buy, 110000);
    if (again !== 'shop_buy') return 'a second purchase 10 s later asked for the save again: ' + again;
    const rpc = await press(() => town._server.rpc('hr_mount_buy', { p_slot: 0, p_idem: 'k' }), 130000);
    if (rpc !== 'save 1,hr_mount_buy') return 'a database purchase did not first save the hunt: ' + rpc;
    const free = await press(() => town.lockItem('iron_sword', true), 160000);
    if (free !== 'hr_item_lock') return 'a press that spends nothing saved a hunt: ' + free;
    hang = true; armed.length = 0; now = 200000; srv.calls.length = 0;
    const slow = buy();
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
    if (/shop_buy/.test(log())) return 'the purchase went out before the save answered: ' + log();
    const cap = armed.find(([, ms]) => ms === 2500);
    if (!cap) return 'nothing bounds the wait for a save: ' + JSON.stringify(armed.map((x) => x[1]));
    cap[0](); await slow;
    return log().endsWith('shop_buy') || 'a save that never answers held the purchase: ' + log();
  });
  /* CATCH-1 (lane/c-tick-span): after a tick outage the server refuses a mid-hunt verb `settle_first` until the hunt is
     settled. The session runs the hunter's own settle ONCE (it catches the hunt up, hunt-settle.js) and asks the verb
     ONCE more under a NEW key — an RPC intent and an engine intent alike; a read and the settle itself pass through;
     in town the refusal stands as it came; a hunt still behind after the one catch-up answers its refusal (one retry). */
  await t('CATCH-1', async () => {
    const calls = [];
    let behind = 1;   // how many more asks the server refuses settle_first
    let hunting = true;
    let ver = 4;
    const hunt = () => (hunting ? { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: false } } : {});
    const refuse = { ok: false, error: 'settle_first', unsettled_ms: 600000 };
    const srv = {
      rpc: async (name, args) => {
        calls.push([name, args && (args.p_idem || null)]);
        if (name === 'hr_load') return { ok: true, status: 200, body: env(ver++, hunt()), closed: false };
        if (behind > 0) { behind--; return { ok: true, status: 200, body: refuse, closed: false }; }
        return { ok: true, status: 200, body: { ok: true }, closed: false };
      },
      accrue: async (body) => {
        calls.push(['accrue', body.intentId || null]);
        if (body.intentId && behind > 0) { behind--; return { ok: true, status: 200, body: refuse, closed: false }; }
        return { ok: true, status: 200, body: Object.assign({ ok: true, accrued: true, hunt_behind_ms: 0 }, env(ver++, hunt())), closed: false };
      },
    };
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, ...timers });
    await cs.load();
    const names = () => calls.map((c) => c[0]).join(',');
    calls.length = 0;
    const a = await cs.setHuntOptions(0, { stance: 'balanced' });
    const opts = calls.filter((c) => c[0] === 'hr_action_set_options');
    if (!a.ok) return 'a settings edit refused settle_first mid-hunt was not caught up and asked again: ' + JSON.stringify(a);
    if (!names().startsWith('hr_action_set_options,accrue,hr_action_set_options')) return 'the catch-up did not run the hunter\'s settle between the two asks: ' + names();
    if (opts.length !== 2 || !opts[0][1] || opts[0][1] === opts[1][1]) return 'the second ask did not carry a NEW key: ' + JSON.stringify(opts);
    if (calls.find((c) => c[0] === 'accrue')[1] !== null) return 'the catch-up settle carried an intent key';
    /* an engine intent (a purchase, a meal) the same way */
    calls.length = 0; behind = 1;
    const e = await cs.edgeIntent('eat', { item: 'cooked_shrimp' });
    const eats = calls.filter((c) => c[0] === 'accrue' && c[1]);
    if (!e.ok || eats.length !== 2 || eats[0][1] === eats[1][1] || calls.filter((c) => c[0] === 'accrue' && !c[1]).length !== 1) {
      return 'an engine intent refused settle_first was not caught up once and asked again under a new key: ' + JSON.stringify(calls); }
    /* still behind after the one catch-up: the refusal stands (its words), exactly one retry */
    calls.length = 0; behind = 2;
    const s = await cs.setHuntOptions(0, { stance: 'balanced' });
    if (s.ok || s.error !== 'settle_first' || calls.filter((c) => c[0] === 'hr_action_set_options').length !== 2) return 'a hunt still behind was retried other than once: ' + names();
    /* in town nothing is caught up: the refusal comes back as it came, one ask */
    hunting = false; await cs.load(); calls.length = 0; behind = 1;
    const town = await cs.lockItem('iron_sword', true);
    return (!town.ok && town.error === 'settle_first' && names() === 'hr_item_lock') || 'in town a settle_first refusal was retried: ' + names();
  });

  /* HUNT-1 (ATTENDED, live v0.2.1 "Mill Cellar shows no monsters"): frames never carry `hunt` and the world
     tick flushes a session only every 90 s, so while a hunt is open the character itself asks the hunter's
     settle (one hello per huntPollMs); the answer's track reaches the timeline, and an ended hunt stops it. */
  await t('HUNT-1', async () => {
    const open = (v, extra) => env(v, Object.assign({ hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: false } }, extra || {}));
    let next = open(2, { hunt_track: [{ u: 1, x: 3, y: 4, atMs: 1000 }], hunt_events: [], hunt_server_now_ms: 1000 });
    const calls = [];
    const srv = {
      rpc: async (name) => { calls.push(name); return { ok: true, status: 200, body: open(1), closed: false }; },
      accrue: async (b) => { calls.push('accrue:' + b.slot); return { ok: true, status: 200, body: Object.assign({ accrued: true }, next), closed: false }; },
    };
    const armed = [];
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, setTimer: (fn, ms) => { armed.push({ fn, ms }); return armed.length; }, clearTimer: () => {} });
    await cs.load();
    /* The live view (option B) asks at once for its start point (liveAskMs); each answer without one
       doubles the wait, up to the ordinary huntPollMs settle (live-link.js askDelayMs). */
    if (armed.length !== 1 || armed[0].ms !== CFG.SESSION_CONFIG.liveAskMs) return 'an open hunt did not ask at once for its live start point: ' + JSON.stringify(armed.map((a) => a.ms));
    armed.shift().fn();
    await new Promise((r) => setImmediate(r));
    if (calls.join(',') !== 'hr_load,accrue:0') return 'the re-read did not ask the hunter\'s settle for the slot: ' + calls.join(',');
    if (!cs.timeline.units().includes(1)) return 'the settle\'s track never reached the timeline';
    if (armed.length !== 1) return 'the re-read did not re-arm while the hunt is open (' + armed.length + ')';
    const waits = [];
    for (let i = 0; i < 12 && armed.length === 1 && armed[0].ms < CFG.SESSION_CONFIG.huntPollMs; i++) { waits.push(armed[0].ms); armed.shift().fn(); await new Promise((r) => setImmediate(r)); }
    if (waits.some((w, i) => i > 0 && w !== Math.min(CFG.SESSION_CONFIG.huntPollMs, waits[i - 1] * 2))) return 'the asks for a live start point did not double: ' + waits.join(',');
    /* it never gives up while the hunt is open: it backs off all the way to the ordinary poll (v0.2.20 stopped after two) */
    if (!(waits[waits.length - 1] * 2 >= CFG.SESSION_CONFIG.huntPollMs)) return 'the asks for a live start point gave up before backing off to huntPollMs: ' + waits.join(',');
    if (armed.length !== 1 || armed[0].ms !== CFG.SESSION_CONFIG.huntPollMs) return 'without a live start point the ordinary re-read did not resume at huntPollMs: ' + JSON.stringify(armed.map((a) => a.ms));
    next = env(3, { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: true } });
    armed.shift().fn();
    await new Promise((r) => setImmediate(r));
    if (!cs.record.data.hunt.ended) return 'the ended hunt did not replace the open one';
    return armed.length === 0 || 'an ended hunt kept re-reading';
  });
  /* TOWN-1: the town re-read's clock (town-poll.js townAskDue), through its one caller left, settleAwaySeat (a party holding an away seat).
     It was proven through the fuel run's watchTown (Tyler 2026-10-22, "the bag needs to update in real time"), which left with the fuel
     runs and the old Inner Flame skill (lane/cloud-retire-flame-skill, 2026-12-05). One read per townPollMs since the later of the last
     ask and the last answer, and never two in flight. TOWN-2 (report #68, the spent bench settled unwatched) left with its subject. */
  await t('TOWN-1', async () => {
    const away = { id: '11111111-0000-4000-8000-0000000000e1', hunt: 'millrace_sewer', max: 4, open: true, self: null, leader: null, self_seat: 0, leader_seat: 0,
      members: [{ seat: 0, unit: null, hunting: false, name: 'Brannoc', level: 7, weapon: 'club', hp: 190, hp_max: 190, away: false, seat_ms: null },
                { seat: 1, unit: null, hunting: false, name: 'Tavish', level: 7, weapon: 'bow', hp: 150, hp_max: 150, away: true, seat_ms: 150000 }] };
    const POLL = CFG.SESSION_CONFIG.townPollMs;
    let mono = 0, loads = 0, release = null;
    const cs = { read: (k) => (k === 'party' ? away : k === 'now' ? '2026-12-05T20:00:00.000Z' : undefined), serverNow: () => Date.parse('2026-12-05T20:00:00.000Z'),
      now: () => mono, receivedAt: 1000,
      load: () => { loads++; return new Promise((r) => { release = r; }); } };
    const settled = () => new Promise((r) => setImmediate(r));
    mono = 1000 + POLL - 1;
    if (TP.settleAwaySeat(cs)) return 'it asked before townPollMs had passed since the last answer';
    mono = 1000 + POLL;
    if (!TP.settleAwaySeat(cs)) return 'an away seat was not re-read after townPollMs';
    await settled();
    if (loads !== 1) return 'the ask never reached the read: ' + loads;
    mono += POLL;
    if (TP.settleAwaySeat(cs)) return 'a second ask went out while one was in flight';
    release(true);
    for (let i = 0; i < 4; i++) await settled();
    if (!TP.settleAwaySeat(cs)) return 'with the read answered and townPollMs past the last ask, nothing was asked';
    if (TP.townAskDue(false, false, null, null, 1e12)) return 'a re-read was due for nothing running';
    return true;
  });
  /* HUNT-1F (live v0.2.20, the http origin's blocked calls): an ask for the live start point that brings
     NO answer backs off like one that brings no start point; it never re-arms every liveAskMs forever. */
  await t('HUNT-1F', async () => {
    const open = (v) => env(v, { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: false } });
    const srv = {
      rpc: async () => ({ ok: true, status: 200, body: open(1), closed: false }),
      accrue: async () => ({ ok: false, status: 0, body: null, closed: false, error: 'network' }),
    };
    const armed = [];
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, setTimer: (fn, ms) => { armed.push({ fn, ms }); return armed.length; }, clearTimer: () => {} });
    await cs.load();
    const waits = [];
    /* the first wait is the first read's (no ask yet), each later one its failed ask's */
    for (let i = 0; i < 9 && armed.length; i++) { waits.push(armed[0].ms); armed.shift().fn(); await new Promise((r) => setImmediate(r)); }
    const live = CFG.SESSION_CONFIG.liveAskMs;
    return (waits.length === 9 && waits[0] === live && waits[4] >= live * 8 && waits[8] === CFG.SESSION_CONFIG.huntPollMs)
      || 'failed asks did not back off to the ordinary poll: ' + waits.join(',');
  });
  /* BACK-1 (QA pass 11, the stall): a hero switched to, or a page shown again, asks one settle. One that brings nothing leaves the picture
     holding the snapshot, so the start point is asked again within a second, never left to the ordinary poll. Both ways back. */
  for (const way of ['setViewed', 'setAway']) await t('BACK-1', async () => {
    const open = (v) => env(v, { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: false, pose: { at_ms: 1, units: [] } } });
    const srv = {
      rpc: async () => ({ ok: true, status: 200, body: open(1), closed: false }),
      accrue: async () => ({ ok: false, status: 0, body: null, closed: false, error: 'network' }),
    };
    let seq = 0;
    const armed = new Map();
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, viewed: way !== 'setViewed', now: () => 0,
      setTimer: (fn, ms) => { armed.set(++seq, ms); return seq; }, clearTimer: (id) => { armed.delete(id); } });
    await cs.load();
    if (way === 'setAway') { cs.setAway(true); armed.clear(); cs.liveLink.want = false; cs.liveLink.join(null); cs.setAway(false); } else cs.setViewed(true);
    for (let k = 0; k < 8; k++) await new Promise((r) => setImmediate(r));
    const next = Math.min(...armed.values());
    return (cs.liveLink.joining() && next <= 1000) || way + ': a view back whose settle brought nothing asks again in ' + next + ' ms (joining ' + cs.liveLink.joining() + ')';
  });
  /* HUNT-2 (AWAY / pending leave, live v0.2.1 "Leave hunt does nothing"): a leave with hunting time owed
     answers `pending`; the hunter's settle that follows ends it, and that envelope REPLACES the open hunt. */
  await t('HUNT-2', async () => {
    const calls = [];
    const srv = {
      rpc: async (name) => {
        calls.push(name);
        if (name === 'hr_hunt_leave') return { ok: true, status: 200, body: { ok: true, pending: true }, closed: false };
        return { ok: true, status: 200, body: env(1, { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: false } }), closed: false };
      },
      accrue: async () => { calls.push('accrue'); return { ok: true, status: 200, body: Object.assign({ accrued: true }, env(2, { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: true }, state: { gold: 1, active_kind: 'idle' } })), closed: false }; },
    };
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, ...timers });
    await cs.load();
    const r = await cs.leaveHunt();
    if (!r.ok) return 'the pending leave answered ' + JSON.stringify(r);
    if (calls.join(',') !== 'hr_load,hr_hunt_leave,accrue') return 'a pending leave was not settled at once: ' + calls.join(',');
    return (cs.record.data.hunt.ended === true && cs.record.data.state.active_kind === 'idle') || 'the client still holds the hunt open after the leave';
  });

  /* LEAVE-1 (live v0.2.20 "Leave hunt is very buggy and delayed"): a leave pends until the server's
     leave_at (2026-10-31-live-horizon.sql). The re-read that closes it is timed by THAT instant on the
     SERVER's clock (a hair after it), moving an armed huntPollMs re-read earlier: never a whole poll
     after the close, and never read off the device clock (the server here runs years ahead of it). */
  await t('LEAVE-1', async () => {
    const S0 = Date.parse('2031-01-01T00:00:00Z');
    let clientT = 0, stage = 'open';
    const iso = (ms) => new Date(ms).toISOString();
    const hunt = (leaveAt, ended) => ({ session_id: 'h1', hunt_id: 'mill_cellar', ended: !!ended,
      session: { id: 'h1', leave_at: leaveAt === null ? null : iso(leaveAt), phase: leaveAt === null ? 'hunting' : 'leaving' } });
    let v = 1;
    const body = () => stage === 'ended'
      ? env(++v, { now: iso(S0 + clientT), hunt: hunt(null, true), state: { gold: 1, active_kind: 'idle' } })
      : env(++v, { now: iso(S0 + clientT), hunt: hunt(stage === 'leaving' ? S0 + 7000 : null) });
    const calls = [];
    const srv = {
      rpc: async (name) => {
        calls.push(name);
        if (name === 'hr_hunt_leave') { stage = 'leaving'; return { ok: true, status: 200, body: { ok: true, pending: true }, closed: false }; }
        return { ok: true, status: 200, body: body(), closed: false };
      },
      accrue: async () => { calls.push('accrue'); return { ok: true, status: 200, body: Object.assign({ accrued: true }, body()), closed: false }; },
    };
    const armed = [];
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, now: () => clientT,
      setTimer: (fn, ms) => { armed.push({ fn, ms, live: true }); return armed.length; },
      clearTimer: (id) => { if (armed[id - 1]) armed[id - 1].live = false; } });
    const fire = async () => { const a = armed.filter((x) => x.live); if (a.length !== 1) return false; a[0].live = false; a[0].fn(); await new Promise((r) => setImmediate(r)); return true; };
    /* the server-paced view: the ordinary re-read alone is armed (the asks for a start point are HUNT-1F's and HUNT-3's) */
    await cs.load();
    cs.liveLink.failure = 'this hunt is not predicted'; cs.liveLink.want = false; cs._poll.stop(); cs._armHuntPoll();
    let live = armed.filter((x) => x.live);
    if (live.length !== 1 || live[0].ms !== CFG.SESSION_CONFIG.huntPollMs) return 'no ordinary re-read before the leave: ' + JSON.stringify(live.map((x) => x.ms));
    clientT = 1000;
    if (!(await cs.leaveHunt()).ok) return 'the pending leave was refused';
    if (Math.round(cs.serverNow()) !== S0 + 1000) return 'the server clock is not the server’s: ' + cs.serverNow();
    live = armed.filter((x) => x.live);
    const want = 6000 + CFG.SESSION_CONFIG.leaveSlackMs;
    if (live.length !== 1 || live[0].ms !== want) return 'the close is not asked a hair after the server’s leave_at (want ' + want + ' ms): ' + JSON.stringify(live.map((x) => x.ms));
    clientT = 1000 + want;
    stage = 'ended';
    if (!(await fire())) return 'the closing re-read did not run';
    if (cs.record.data.hunt.ended !== true) return 'the close at leave_at did not end the hunt on screen';
    return armed.filter((x) => x.live).length === 0 || 'an ended hunt kept re-reading';
  });

  /* LEAVE-2: the settle after a pending leave can be refused (the accrue bucket, a dropped request);
     the plain read still brings the server's leave_at, so the button counts down instead of offering
     Leave hunt again until the next poll. */
  await t('LEAVE-2', async () => {
    const calls = [];
    let leaving = false;
    const hunt = () => ({ session_id: 'h1', hunt_id: 'mill_cellar', ended: false,
      session: { id: 'h1', leave_at: leaving ? '2031-01-01T00:00:07.000Z' : null } });
    let v = 1;
    const srv = {
      rpc: async (name) => {
        calls.push(name);
        if (name === 'hr_hunt_leave') { leaving = true; return { ok: true, status: 200, body: { ok: true, pending: true }, closed: false }; }
        return { ok: true, status: 200, body: env(++v, { now: '2031-01-01T00:00:01.000Z', hunt: hunt() }), closed: false };
      },
      accrue: async () => { calls.push('accrue'); return { ok: false, status: 429, body: { ok: false, error: 'rate_limited' }, closed: false }; },
    };
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, ...timers });
    await cs.load();
    if (!(await cs.leaveHunt()).ok) return 'the pending leave was refused';
    if (calls.join(',') !== 'hr_load,hr_hunt_leave,accrue,hr_load') return 'a refused settle was not followed by the plain read: ' + calls.join(',');
    return cs.record.data.hunt.session.leave_at === '2031-01-01T00:00:07.000Z' || 'the record does not carry the server’s leave_at';
  });

  /* LEAVE-3 (Tyler 10-20: "a countdown so they know it's not just stuck"): the number shows one round
     trip after the press, from hr_hunt_leave's own answer (the session it set leave_at on), while the
     settle that follows is still out; it never reads 0 or below; past leave_at it is "now", and a
     leaveLateMs past it "late", with the close still being asked. */
  await t('LEAVE-3', async () => {
    const S0 = Date.parse('2031-01-01T00:00:00Z');
    const iso = (ms) => new Date(ms).toISOString();
    let clientT = 0, v = 1, release = null, sid = 'h1';
    const hunt = (leaveAt) => ({ session_id: sid, hunt_id: 'mill_cellar', ended: false,
      session: { id: sid, leave_at: leaveAt === null ? null : iso(leaveAt), phase: leaveAt === null ? 'hunting' : 'leaving' } });
    const LEAVE_AT = S0 + 7000;
    let leaving = false;
    const body = () => env(++v, { now: iso(S0 + clientT), hunt: hunt(leaving ? LEAVE_AT : null) });
    const srv = {
      rpc: async (name) => {
        if (name === 'hr_hunt_leave') { leaving = true; return { ok: true, status: 200, body: { ok: true, pending: true, session: hunt(LEAVE_AT).session }, closed: false }; }
        return { ok: true, status: 200, body: body(), closed: false };
      },
      /* the settle after the leave hangs until released (a slow edge answer) */
      accrue: () => new Promise((ok) => { release = () => ok({ ok: true, status: 200, body: Object.assign({ accrued: true }, body()), closed: false }); }),
    };
    const armed = [];
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, now: () => clientT,
      setTimer: (fn, ms) => { armed.push({ fn, ms, live: true }); return armed.length; },
      clearTimer: (id) => { if (armed[id - 1]) armed[id - 1].live = false; } });
    await cs.load();
    if (cs.leaveCountdown() !== null) return 'a countdown before any leave: ' + JSON.stringify(cs.leaveCountdown());
    clientT = 1000;
    const pending = cs.leaveHunt();
    for (let i = 0; i < 5 && !release; i++) await new Promise((r) => setImmediate(r));
    if (!release) return 'the settle after the leave was never asked';
    const first = cs.leaveCountdown();
    if (!first || first.phase !== 'counting' || first.s !== 6) return 'no countdown while the settle after the leave is out (want 6 s): ' + JSON.stringify(first);
    const at = (t) => { clientT = t; return cs.leaveCountdown(); };
    const seen = [];
    for (const t2 of [1001, 5999, 6001, 6999, 7000, 7001, 9000, 22999, 23000, 40000]) seen.push([t2, at(t2)]);
    const bad = seen.find(([, c]) => !c || (c.phase === 'counting' && !(c.s >= 1)));
    if (bad) return 'the countdown read 0 or less (or vanished): ' + JSON.stringify(bad);
    const ph = Object.fromEntries(seen.map(([t2, c]) => [t2, c.phase === 'counting' ? c.s : c.phase]));
    const want = { 1001: 6, 5999: 2, 6001: 1, 6999: 1, 7000: 'now', 7001: 'now', 9000: 'now', 22999: 'now', 23000: 'late', 40000: 'late' };
    for (const k of Object.keys(want)) if (ph[k] !== want[k]) return 'the countdown at ' + k + ' ms reads ' + JSON.stringify(ph[k]) + ' (want ' + JSON.stringify(want[k]) + ')';
    /* TR-9 (run 46209092797: the window read "Leaving in 6s" beside the bar's "7s"): one paint's instant is the count's clock, so two
       components drawn in one pass read one number even when the live clock crosses a second between them */
    clientT = 5999;
    const pass = cs.leaveCountdown(1001);
    if (!pass || pass.s !== 6) return 'the countdown ignored the paint instant it was given (want 6 s at 1001 ms): ' + JSON.stringify(pass);
    clientT = 40000;
    /* LATE: the settle answers, the hunt is still open; the close goes on being asked */
    release();
    await pending;
    const live = armed.filter((x) => x.live);
    if (live.length !== 1) return 'a late leave stopped asking for the close: ' + JSON.stringify(live.map((x) => x.ms));
    if (cs.leaveCountdown().phase !== 'late') return 'the late leave lost its phase: ' + JSON.stringify(cs.leaveCountdown());
    /* THE NEXT HUNT: a leave's answer is its own session's only; a new hunt shows no countdown */
    sid = 'h2'; leaving = false;
    await cs.load();
    return cs.leaveCountdown() === null || 'a new hunt shows the last hunt’s leave countdown: ' + JSON.stringify(cs.leaveCountdown());
  });

  /* LEAVE-4 (report #71, live v0.2.67): the server closed a pending leave (a forfeit) between the browser's closing
     asks; the bar said "Still processing your leave…" for 7 s after the hunt had ended, because the asks stopped
     short of the late mark and 'late' was the clock's guess. Now one ask lands just past the mark and 'late' waits
     for the server's word: a hunt the server already closed never reads late. */
  await t('LEAVE-4', async () => {
    const S0 = Date.parse('2031-01-01T00:00:00Z');
    const iso = (ms) => new Date(ms).toISOString();
    const LEAVE_AT = 7000, MARK = LEAVE_AT + 16000;
    let clientT = 0, v = 1, closed = false;
    const hunt = () => ({ session_id: 'h1', hunt_id: 'mill_cellar', ended: closed,
      session: { id: 'h1', leave_at: closed ? null : iso(S0 + LEAVE_AT), phase: closed ? 'ended' : 'leaving', end_reason: closed ? 'left' : null } });
    const body = () => env(++v, { now: iso(S0 + clientT), hunt: hunt() });
    const srv = {
      rpc: async () => ({ ok: true, status: 200, body: body(), closed: false }),
      accrue: async () => ({ ok: true, status: 200, body: Object.assign({ accrued: true }, body()), closed: false }),
    };
    const armed = [];
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, now: () => clientT,
      setTimer: (fn, ms) => { armed.push({ fn, ms, at: clientT, live: true }); return armed.length; },
      clearTimer: (id) => { if (armed[id - 1]) armed[id - 1].live = false; } });
    const asks = [];
    /* the clock runs to `t`, every timer due on the way firing at its own instant */
    const runTo = async (t) => {
      for (;;) {
        const due = armed.filter((x) => x.live && x.at + x.ms <= t).sort((a, b) => (a.at + a.ms) - (b.at + b.ms))[0];
        if (!due) break;
        due.live = false; clientT = Math.max(clientT, due.at + due.ms); asks.push(clientT);
        await due.fn();
        for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
      }
      clientT = t;
    };
    await cs.load();
    await runTo(LEAVE_AT + 9600);   // the closing asks past leave_at: all answered "still open"
    closed = true;                  // then the server ends the hunt (a forfeit); nothing tells the browser
    await runTo(MARK + 1);
    const cd = cs.leaveCountdown();
    if (!cd || cd.phase === 'late') return 'the bar says the leave is still processing though the server was not asked past the mark (asks ' + asks + '): ' + JSON.stringify(cd);
    await runTo(MARK + 1000);
    return cs.leaveCountdown() === null || 'no closing ask within 1 s of the late mark found the closed hunt (asks ' + asks + '): ' + JSON.stringify(cs.leaveCountdown());
  });

  const mkAccount = (srv, o = {}) => {
    const tab = memStore();
    const auth = { userId: () => UID, token: () => 'jwt', signOut: async () => { auth.out = true; } };
    const acc = new A.AccountSession({ auth, server: srv, tab, channel: fakeHub().channel, timers, config: o.config });
    /* Heroes re-rendering each other with no new answer (ACC-STORE-TIE's mutant) recurse until the stack overflows; each
       frame's listener loop then re-enters it and Node 20 printed/allocated a 2 GB CI runner out of heap (client-guards-2,
       runs 43392845828, 43593490462). Bound the nesting: past PINGPONG_DEPTH cross-hero re-renders a hero stops forwarding
       and the account records it (acc.pingPong), so every rule stays shallow and ACC-STORE-TIE reads the flag. */
    const PINGPONG_DEPTH = 8; let depth = 0;
    acc.pingPong = 0;
    acc._chars.set = (slot, cs) => {
      const real = cs.noteStorage.bind(cs);
      cs.noteStorage = () => {
        if (depth >= PINGPONG_DEPTH) { acc.pingPong++; return; }
        depth++; try { real(); } finally { depth--; }
      };
      return Map.prototype.set.call(acc._chars, slot, cs);
    };
    return acc;
  };
  const said = (n) => ({ account: { max_concurrent: n } });
  await t('ACC-1', async () => {
    const max = CFG.SESSION_CONFIG.maxConcurrentCharacters;
    const by = {};
    for (let s = 0; s <= max; s++) by[s] = env(1, said(max));
    const acc = mkAccount(fakeServer(by));
    for (let s = 0; s < max; s++) if (!(await acc.open(s)).ok) return 'could not open character ' + s;
    const over = await acc.open(max);
    if (over.ok || over.reason !== 'limit') return 'opened more than ' + max;
    acc.close(0);
    return (await acc.open(max)).ok || 'closing did not free a place';
  });
  await t('ACC-4', async () => {
    const two = mkAccount(fakeServer({ 0: env(1, said(2)), 1: env(1, said(2)), 2: env(1, said(2)) }));
    if (!(await two.open(0)).ok || !(await two.open(1)).ok) return 'the server allowed two and two did not open';
    const third = await two.open(2);
    if (third.ok || third.reason !== 'limit') return 'a third opened over the server limit of two';
    const none = mkAccount(fakeServer({ 0: env(1), 1: env(1) }));
    if (!(await none.open(0)).ok) return 'with no stated limit the first character did not open';
    if ((await none.open(1)).ok) return 'with no stated limit a second character opened: a client number unlocked it';
    const max = CFG.SESSION_CONFIG.maxConcurrentCharacters;
    const by = {};
    for (let s = 0; s <= max; s++) by[s] = env(1, said(8));
    const big = mkAccount(fakeServer(by));
    for (let s = 0; s < max; s++) await big.open(s);
    if ((await big.open(max)).ok) return 'a server limit above the tab ceiling opened past it';
    const ro = mkAccount(fakeServer({ 0: env(1, said(3)) }));
    await ro.roster();
    return ro.limit() === 3 || 'the roster read did not take the server limit (' + ro.limit() + ')';
  });
  /* NUDGE (2027-02-11-party-nudge.sql). A hero idle in town asks the server nothing, so another player's party move reaches
     its screen only as a state-free {t:'nudge'} on its own topic: one re-read of THAT hero, however many came at once (a
     Start sends several); a real frame still goes to the session, and no other hero is read. */
  await t('NUDGE-1', async () => {
    const srv = fakeServer({ 0: env(5, said(4)), 1: env(5, said(4)) });
    const hub = fakeHub();
    const due = [];
    const tm = { setTimer: (fn, ms) => { due.push({ fn, ms }); return due.length; }, clearTimer: () => {} };
    const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server: srv, tab: memStore(), channel: hub.channel, timers: tm });
    for (const s of [0, 1]) await acc.open(s);
    await new Promise((r) => setImmediate(r));
    const loads = (s) => srv.calls.filter(([n, a]) => n === 'hr_load' && a.p_slot === s).length;
    const before = [loads(0), loads(1)];
    due.length = 0;
    const topic = 'hr:' + UID + ':1';
    if (!hub.topics.has(topic)) return 'CONTROL: hero 1 has no push topic';
    for (let i = 0; i < 3; i++) hub.send(topic, { t: 'nudge' });
    if (due.length !== 1) return 'three nudges armed ' + due.length + ' re-reads, want one';
    if (loads(1) !== before[1]) return 'a nudge read before its coalescing wait';
    due[0].fn();
    await new Promise((r) => setImmediate(r));
    if (loads(1) !== before[1] + 1) return 'the nudge read hero 1 ' + (loads(1) - before[1]) + ' times, want once';
    if (loads(0) !== before[0]) return 'a nudge on hero 1 read hero 0';
    /* The next nudge arms again; a real frame is still the session's. */
    hub.send(topic, { t: 'nudge' });
    if (due.length !== 2) return 'a later nudge armed nothing';
    hub.send(topic, { t: 'state', frame: 6, env: env(6, said(4)) });
    return acc.character(1).record.version === 6 || 'a real frame no longer reaches the session (version ' + acc.character(1).record.version + ')';
  });
  /* SETUP-PEER (Tyler 12-20: "switched my tank to Highest HP % and it doesn't seem to be doing that"). A setup saved mid-hunt on a
     hero NOT on screen reaches the hero that is at once: its running prediction asks for a start point (which carries the mate's
     new setup) within the live ask, not at the next poll's commit 16 s later. */
  await t('SETUP-PEER', async () => {
    const open = (v) => env(v, Object.assign(said(4), { hunt: { session_id: 'h1', hunt_id: 'mill_cellar', ended: false } }));
    const srv = fakeServer({ 0: open(5), 1: open(5) });
    const read = srv.rpc;
    srv.rpc = async (name, args) => (name === 'hr_action_set_options'
      ? (srv.calls.push([name, args]), { ok: true, status: 200, body: { ok: true }, closed: false }) : read(name, args));
    const tm = { setTimer: () => 1, clearTimer: () => {} };
    const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server: srv, tab: memStore(), channel: fakeHub().channel, timers: tm });
    for (const s of [0, 1]) await acc.open(s);
    acc.view(0);
    await new Promise((r) => setImmediate(r));
    const on = acc.character(0), mate = acc.character(1);
    if (!on || !mate) return 'CONTROL: the two heroes did not open';
    /* hero 0's prediction runs, its start point in hand: nothing wanted */
    on.liveLink.engine.running = () => true; on.liveLink.want = false;
    const arms = [];
    const arm = on._poll.arm.bind(on._poll);
    on._poll.arm = (ms) => { arms.push(ms); arm(ms); };
    const r = await mate.setHuntOptions(0, { target_mode: 'highest_pct' });
    if (!r || r.ok !== true) return 'CONTROL: the mate\'s save was refused: ' + JSON.stringify(r);
    if (on.liveLink.want !== true) return 'the hero on screen did not ask for a start point after its party-mate\'s setup changed';
    const soonest = Math.min(...arms);
    return soonest < CFG.SESSION_CONFIG.huntPollMs || 'the start point is asked ' + soonest + ' ms on (the ordinary poll), not at once';
  });
  /* ONE PARTY, EVERY OWN HERO IN IT (QA pass 10 F6: hero 1 pressed Join and the viewed hero 0's party list lacked it for over a minute). */
  await t('PEERS-1', async () => {
    const X = 'aaaaaaaa-0000-4000-8000-0000000000f6';
    let clock = Date.parse('2026-12-02T12:00:00Z'), v = 5;
    const NAMES = ['Aldric', 'Bertha', 'Cole'];
    const party = (self, seats, o = {}) => Object.assign({ id: X, hunt: null, max: 4, leader_seat: 0, self_seat: self, leave_together: true, invited: [],
      members: seats.map((n) => ({ seat: n, name: NAMES[n], weapon: 'sword', hunting: false })) }, o);
    /* the server's own clock, and its own words, as each read is answered */
    const says = (p) => Object.defineProperties(env(++v, said(4)), { now: { enumerable: true, get: () => new Date(clock += 10).toISOString() },
      party: { enumerable: true, get: () => (p ? JSON.parse(JSON.stringify(p)) : p) } });
    const by = { 0: says(party(0, [0])), 1: says(null), 2: says(null) };
    const posted = [], due = [];
    let hear = null;
    const srv = fakeServer(by);
    const tm = { setTimer: (fn, ms) => { due.push({ fn, ms }); return due.length; }, clearTimer: () => {} };
    const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server: srv, tab: memStore(), timers: tm,
      tabBus: { post: (m) => posted.push(m), listen: (fn) => { hear = fn; }, close: () => {} } });
    for (const n of [0, 1, 2]) await acc.open(n);
    const loads = (n) => srv.calls.filter(([c, a]) => c === 'hr_load' && a.p_slot === n).length;
    const settle = async () => { for (let i = 0; i < 12 && due.length; i++) { const run = due.splice(0); for (const d of run) d.fn(); await new Promise((r) => setImmediate(r)); } };
    const seats = (n) => ((acc.character(n).read('party') || {}).members || []).length;
    /* one hero's press is answered (`after` is what the server now tells each hero); every other hero's read is what is judged */
    const press = async (who, after) => {
      for (const [n, p] of Object.entries(after)) by[n] = says(p);
      await acc.character(who).load();
      await acc.character(who).load();   // ...and said again before the wait is over (a hello after the press)
      due.splice(0, due.length, ...due.filter((d) => d.ms === CFG.SESSION_CONFIG.nudgeMs));   // only the short wait: nothing else here re-reads a hero
      const before = [0, 1, 2].map(loads);
      await settle();
      return [0, 1, 2].map((n) => loads(n) - before[n]).join();
    };
    due.length = 0;
    let r = await press(1, { 0: party(0, [0, 1]), 1: party(1, [0, 1]) });
    if (r !== '1,0,0' || seats(0) !== 2) return 'hero 1 joined: re-reads by hero ' + r + ', hero 0 lists ' + seats(0) + ' (want 1,0,0 and 2)';
    r = await press(2, { 0: party(0, [0, 1, 2]), 1: party(1, [0, 1, 2]), 2: party(2, [0, 1, 2]) });
    if (r !== '1,1,0' || seats(0) !== 3 || seats(1) !== 3) return 'hero 2 joined: ' + r + ', lists ' + [seats(0), seats(1)];
    r = await press(0, { 0: party(0, [0, 1, 2], { leave_together: false }), 1: party(1, [0, 1, 2], { leave_together: false }), 2: party(2, [0, 1, 2], { leave_together: false }) });
    if (r !== '0,1,1' || acc.character(2).read('party').leave_together !== false) return 'the rule moved: ' + r;
    r = await press(0, { 0: party(0, [0, 1, 2], { leader_seat: 1 }), 1: party(1, [0, 1, 2], { leader_seat: 1 }), 2: party(2, [0, 1, 2], { leader_seat: 1 }) });
    if (r !== '0,1,1') return 'the leader moved: ' + r;
    r = await press(1, { 0: party(0, [0, 1], { leader_seat: 1 }), 1: party(1, [0, 1], { leader_seat: 1 }), 2: null });
    if (r !== '1,0,1' || acc.character(2).read('party') !== null) return 'hero 2 was kicked by hero 1: ' + r;
    r = await press(1, { 0: party(0, [0]), 1: null });
    if (r !== '1,0,0' || seats(0) !== 1) return 'hero 1 left: ' + r + ', hero 0 lists ' + seats(0);
    r = await press(1, { 0: party(0, [0, 1]), 1: party(1, [0, 1]) });
    if (r !== '1,0,0') return 'hero 1 came back: ' + r;
    r = await press(1, { 0: party(0, [0]), 1: party(0, [0], { id: X.replace('f6', 'f7') }) });
    if (r !== '1,0,0' || seats(0) !== 1) return 'hero 1 left for a party of its own: ' + r + ', hero 0 lists ' + seats(0);
    r = await press(0, { 0: party(0, [0]) });
    if (r !== '0,0,0') return 'the same party said again re-read ' + r;
    r = await press(1, { 0: party(0, [0, 1]), 1: party(1, [0, 1], { invited: ['Only hero 1 hears this'] }) });
    if (r.split(',').reduce((n, x) => n + Number(x), 0) > 3) return 'two heroes told different things went round: ' + r;
    /* ANOTHER TAB of this login: told once when a party changed; a later, other word re-reads that hero once; an older, same or forged one reads nothing */
    const told = posted.filter((m) => m.party && m.party.slot === 1);
    if (!told.length || typeof told[0].party.key !== 'string' || told.some((m) => 'v' in m)) return 'the tab told ' + JSON.stringify(told.slice(0, 2));
    const before = loads(0), mine = told[told.length - 1].party;
    for (const m of [{ party: { slot: 0, at: 1, key: 'older' } }, { party: { slot: 1, at: mine.at + 1e6, key: mine.key } }, { party: 7 }, { party: { slot: 'x', at: NaN, key: 3 } }]) hear(m);
    due.splice(0, due.length, ...due.filter((d) => d.ms === CFG.SESSION_CONFIG.nudgeMs));
    await settle();
    if (loads(0) !== before) return 'old, same or forged party news read the server';
    hear({ party: { slot: 0, at: clock + 5000, key: 'newer' } });
    hear({ party: { slot: 0, at: clock + 5000, key: 'newer' } });
    due.splice(0, due.length, ...due.filter((d) => d.ms === CFG.SESSION_CONFIG.nudgeMs));
    await settle();
    return loads(0) === before + 1 || 'newer party news from another tab read hero 0 ' + (loads(0) - before) + ' times, want once';
  });
  /* THE TOWER'S BOARD (2027-04-30-tower-board.sql) is every hero's (QA gate 2026-11-17: rank and rivals stood stale until a reload): a climb
     that ENDS (a new `tower.last.session` in a hero's envelope) re-reads every OTHER open hero once, coalesced as a nudge; a hero's first read
     and an envelope with the same last climb read nobody. */
  await t('TOWER-1', async () => {
    const SA = '0a0a0a0a-0000-4000-8000-0000000000a1', SB = '0a0a0a0a-0000-4000-8000-0000000000b2';
    const tower = (last) => ({ tower: { hunt: 'the_burning_tower', rules: { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: 300 },
      best_floor: 12, checkpoints: [0, 10], last: { session: last, start: 1, top: 12, floors: 12, keys: [] } } });
    const srv = fakeServer({ 0: env(5, Object.assign(said(4), tower(SA))), 1: env(5, Object.assign(said(4), tower(SA))), 2: env(5, said(4)), 3: env(5, Object.assign(said(4), tower(SA))) });
    const hub = fakeHub();
    const due = [];
    const tm = { setTimer: (fn, ms) => { due.push({ fn, ms }); return due.length; }, clearTimer: () => {} };
    const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server: srv, tab: memStore(), channel: hub.channel, timers: tm });
    for (const s of [0, 1, 2]) await acc.open(s);
    await new Promise((r) => setImmediate(r));
    const loads = (s) => srv.calls.filter(([n, a]) => (n === 'hr_load' && a.p_slot === s) || (n === 'hr_boot' && a.p_slots.includes(s))).length;   // together, they are one hr_boot
    const settle = async () => { const run = due.splice(0); for (const d of run) d.fn(); await new Promise((r) => setImmediate(r)); };
    due.length = 0;
    let before = [0, 1, 2].map(loads);
    /* a hero opened with a last climb on its record: its first read reads nobody else */
    await acc.open(3);
    await new Promise((r) => setImmediate(r));
    await settle();
    if ([0, 1, 2].map(loads).join() !== before.join()) return 'a hero\'s first read re-read the others: ' + JSON.stringify([before, [0, 1, 2].map(loads)]);
    /* hero 0's climb ends (its envelope names a new last climb): heroes 1, 2 and 3 re-read once each, hero 0 not again */
    before = [0, 1, 2, 3].map(loads);
    hub.send('hr:' + UID + ':0', { t: 'state', frame: 6, env: env(6, Object.assign(said(4), tower(SB))) });
    if (acc.character(0).record.version !== 6) return 'CONTROL: hero 0 took no frame';
    await settle();
    const after = [0, 1, 2, 3].map(loads);
    if (after.join() !== [before[0], before[1] + 1, before[2] + 1, before[3] + 1].join()) return 'a climb that ended re-read ' + JSON.stringify([before, after]) + ', want every other hero once';
    /* the same last climb again (any later envelope of hero 0) reads nobody */
    hub.send('hr:' + UID + ':0', { t: 'state', frame: 7, env: env(7, Object.assign(said(4), tower(SB))) });
    await settle();
    return [0, 1, 2, 3].map(loads).join() === after.join() || 'the same last climb re-read the others again: ' + JSON.stringify([after, [0, 1, 2, 3].map(loads)]);
  });
  await t('VIEW-2', async () => {
    const srv = fakeServer({ 0: env(1, said(4)), 1: env(1, said(4)), 2: env(1, said(4)) });
    const hub = fakeHub();
    const auth = { userId: () => UID, token: () => 'jwt', signOut: async () => {} };
    const acc = new A.AccountSession({ auth, server: srv, tab: memStore(), channel: hub.channel, timers });
    for (const s of [0, 1, 2]) await acc.open(s);
    await new Promise((r) => setImmediate(r));
    const heard = [];
    for (const cs of acc.characters()) cs.subscribe((c, why) => heard.push(c.slot + ':' + why));
    const before = acc.characters().map((cs) => [cs.slot, cs.status, cs._listeners.size]);
    const topics = Array.from(hub.topics.keys()).sort().join();
    const calls = srv.calls.length;
    if (!acc.view(1) || acc.viewed !== 1 || !acc.view(2) || !acc.view(0) || acc.viewed !== 0) return 'view() did not move the pointer';
    if (acc.view(9)) return 'view() moved to a character that is not open';
    await new Promise((r) => setImmediate(r));
    const after = acc.characters().map((cs) => [cs.slot, cs.status, cs._listeners.size]);
    if (after.length !== 3 || after.some((a, i) => a.some((v, j) => v !== before[i][j]))) return 'a switch changed a character (status or listeners)';
    if (Array.from(hub.topics.keys()).sort().join() !== topics) return 'a switch left or joined a topic';
    /* the newly viewed character asks ONE settle (the server's state at once, Part 2 of lane/a-accrue-storm); nothing else is sent */
    const sent = JSON.stringify(srv.calls.slice(calls));
    if (sent !== JSON.stringify([['accrue', { slot: 1 }], ['accrue', { slot: 2 }], ['accrue', { slot: 0 }]])) return 'a switch sent ' + sent + ' (one settle of the newly viewed character each)';
    return heard.every((h) => /^[0-2]:hello$/.test(h)) || 'a switch made characters emit: ' + heard.join(',');
  });
  /* AWAY-TAB (old-laptop player 10-31: 64 calls and 1.45 MB in 2 minutes hidden, for hunts the server runs anyway). A glance at
     another tab changes nothing; hidden past awayAfterMs a hunter asks nothing and hears nothing (only a pending leave's close
     still goes); shown again each hero asks ONE catch-up, joins its channel again, and its answer replaces what it held. */
  await t('AWAY-TAB', async () => {
    const clock = { t: 0 };
    let tid = 0;
    const timers = new Map();
    const add = (fn, ms, every) => { timers.set(++tid, { fn, at: clock.t + Math.max(0, ms), every }); return tid; };
    const tm = { setTimer: (fn, ms) => add(fn, ms, 0), clearTimer: (i) => timers.delete(i), setInterval: (fn, ms) => add(fn, ms, ms), clearInterval: (i) => timers.delete(i), now: () => clock.t };
    const calls = [];
    const ver = [10, 20];
    const envOf = (s) => env(ver[s], { account: { max_concurrent: 4 }, hunt: { session_id: 'h' + s, hunt_id: 'mill_cellar', ended: false } });
    const srv = {
      rpc: async (name, args) => { calls.push({ at: clock.t, name, slot: args && (name === 'hr_boot' ? (args.p_slots || []).join('+') : args.p_slot) });
        if (name === 'hr_boot') return { ok: true, status: 200, body: bootAnswer(args, envOf), closed: false };
        return name === 'hr_load' ? { ok: true, status: 200, body: envOf(args.p_slot), closed: false } : { ok: true, status: 200, body: { ok: true }, closed: false }; },
      accrue: async (b) => { calls.push({ at: clock.t, name: 'accrue', slot: b.slot }); return { ok: true, status: 200, body: Object.assign({ accrued: true }, envOf(b.slot)), closed: false }; },
    };
    const auth = { userId: () => UID, token: () => 'jwt', signOut: async () => {} };
    const hub = fakeHub();
    const acc = new A.AccountSession({ auth, server: srv, tab: memStore(), channel: hub.channel, timers: tm });
    const settle = async () => { for (let k = 0; k < 6; k++) await new Promise((r) => setImmediate(r)); };
    const run = async (until) => { for (; clock.t < until; clock.t += 500) { for (const [i, x] of Array.from(timers)) if (x.at <= clock.t && timers.has(i)) { if (x.every) x.at += x.every; else timers.delete(i); x.fn(); await settle(); } await settle(); } };
    for (const s of [0, 1]) if (!(await acc.open(s)).ok) return 'hero ' + s + ' did not open';
    await run(60000);
    const topicsUp = hub.topics.size;
    if (topicsUp !== 2) return 'two heroes hold ' + topicsUp + ' push topics';
    const engineOrRead = (a, b) => calls.filter((c) => c.at >= a && c.at < b && (c.name === 'accrue' || c.name === 'hr_load' || c.name === 'hr_boot' || c.name === 'hr_frame_rebase'));
    /* a glance: hidden under awayAfterMs, nothing changes and nothing extra is asked */
    const AWAY = CFG.SESSION_CONFIG.awayAfterMs;
    let at = clock.t;
    acc.setPageHidden(true);
    await run(at + AWAY - 2000);
    acc.setPageHidden(false);
    await settle();
    if (hub.topics.size !== topicsUp) return 'a glance at another tab left the push topics';
    const glance = engineOrRead(clock.t, clock.t + 1);
    if (glance.length) return 'coming back from a glance asked ' + JSON.stringify(glance.map((c) => c.name));
    await run(clock.t + 20000);
    /* away: past the grace nothing is asked at all, for minutes */
    acc.setPageHidden(true);
    at = clock.t;
    await run(at + AWAY + 1000);
    if (hub.topics.size !== 0) return 'a page away for ' + AWAY + ' ms still holds ' + hub.topics.size + ' push topics';
    const from = clock.t;
    await run(from + 5 * 60000);
    const asked = engineOrRead(from, clock.t);
    if (asked.length) return 'a page away asked ' + asked.length + ' times in 5 minutes: ' + JSON.stringify(asked.slice(0, 4).map((c) => c.slot + ':' + c.name));
    /* back: ONE settle of the viewed hero (its own catch-up), and the other's topic joined FIRST, then ONE read of it (hr_boot, its push base:
       no hr_load, no rebase; 1183-boot-one-read.sql); both channels, and the server's versions replace what the page held */
    ver[0] += 7; ver[1] += 7;
    const back = clock.t;
    acc.setPageHidden(false);
    await settle();
    if (engineOrRead(back, back + 1).some((c) => c.name === 'hr_boot')) return 'back, the read left before the topic of the hero it reads joined';
    for (const s of [0, 1]) { const tp = hub.topics.get(C.frameTopic(UID, s)); if (tp) tp.onStatus('SUBSCRIBED'); }
    await settle();
    const first = engineOrRead(back, back + 1).map((c) => c.slot + ':' + c.name).sort().join();
    if (first !== '0:accrue,0:hr_frame_rebase,1:hr_boot') return 'the page came back asking ' + first + ' (the viewed hunter: one settle and its join\'s rebase; the other: ONE hr_boot after its join)';
    if (hub.topics.size !== 2) return 'back, the page holds ' + hub.topics.size + ' push topics';
    for (const s of [0, 1]) if (acc.character(s).record.version !== ver[s]) return 'back, hero ' + s + ' shows version ' + acc.character(s).record.version + ', the server ' + ver[s];
    /* ...and the re-reads run again */
    await run(back + 2 * CFG.SESSION_CONFIG.huntPollMs);
    if (!engineOrRead(back + 1, clock.t).some((c) => c.slot === 0 && c.name === 'accrue')) return 'back, the viewed hero never asked again';
    /* a pending leave's close still goes while away */
    acc.setPageHidden(true);
    await run(clock.t + AWAY + 1000);
    const cs = acc.character(0);
    const armed = clock.t;
    cs._leaveAsk = { at: null };
    const real = cs.leaveAt;
    cs.leaveAt = () => (clock.t < armed + 30000 ? 1 : null);
    const serverNow = cs.serverNow;
    cs.serverNow = () => 1 - (armed + 10000 - clock.t);
    cs._armHuntPoll();
    await run(armed + 15000);
    cs.leaveAt = real; cs.serverNow = serverNow;
    if (!calls.some((c) => c.at >= armed && c.at <= armed + 15000 && c.slot === 0 && c.name === 'accrue')) return 'a pending leave was not closed while the page was away';

    acc.setPageHidden(false);
    return true;
  });
  /* BOOT-ONE (2026-12-07 hunt-wire: a reload into town was 17 requests in 5 serial levels, every hero read by hr_load and then asked
     a hello and a rebase at its join; 1183-boot-one-read.sql). A reload's heroes have their push topics joined FIRST, then ONE hr_boot
     names the joined ones; each opens on its answer with no read of its own and its join asks NOTHING (no hello, no rebase); that answer is
     its push base (a delta on it applies, no whole frame), a frame framed before it is no news and never the base, and a frame that came
     before the hero opened goes in after, in order. A topic that has not joined by joinWaitMs is left out of the read (unseeded) and its
     join, when it lands, asks as any join does. */
  await t('BOOT-ONE', async () => {
    let now = 1000;
    const due = [];
    const tm = { setTimer: (fn, ms) => { due.push({ fn, at: now + ms }); return due.length; }, clearTimer: () => {}, now: () => now };
    const fire = () => { for (const x of due.splice(0)) if (x.at <= now) x.fn(); else due.push(x); };
    const tick = async () => { for (let k = 0; k < 4; k++) await new Promise((r) => setImmediate(r)); };
    const bySlot = { 0: env(7, { hero_slots: [0, 1, 2], name: 'Ada', account: { max_concurrent: 4 } }), 1: env(3, { name: 'Bram' }), 2: env(5, { name: 'Cora' }) };
    const OFFERS = { ok: true, for_you: [], for_you_total: 0, yours: [] };
    const srv = fakeServer(bySlot, { boot: { social: { offers: OFFERS } } });
    const hub = fakeHub();
    const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server: srv, tab: memStore(), channel: hub.channel, timers: tm });
    const topic = (s) => C.frameTopic(UID, s);
    const ro = acc.roster({ slots: [0, 1, 2], view: 0 });
    await tick();
    if (srv.calls.some((c) => c[0] === 'hr_boot')) return 'the start read left before the heroes\' topics joined';
    if (![0, 1, 2].every((s) => hub.topics.has(topic(s)))) return 'the topics were not joined first: ' + JSON.stringify([...hub.topics.keys()]);
    hub.topics.get(topic(0)).onStatus('SUBSCRIBED');
    hub.topics.get(topic(1)).onStatus('SUBSCRIBED');
    /* framed BEFORE the read (its version is the read's): no news later, and never the push base */
    hub.send(topic(1), sframe(3, { name: 'Bram', state: { gold: 99 } }));
    await tick();
    now += CFG.SESSION_CONFIG.joinWaitMs; fire(); await tick();   // hero 2's topic is slow: not waited for past joinWaitMs
    const rows = await ro;
    const boots = srv.calls.filter((c) => c[0] === 'hr_boot');
    if (boots.length !== 1 || JSON.stringify(boots[0][1].p_slots) !== '[0,1]' || boots[0][1].p_view !== 0 || boots[0][1].p_roster !== true) {
      return 'the start read was ' + JSON.stringify(boots.map((c) => c[1])); }
    if (rows.map((r) => r.name).join() !== 'Ada,Bram,Cora') return 'the roster read ' + JSON.stringify(rows.map((r) => r.name));
    /* the offers the read carried are the account's one view before any hero opens (the arrival watch then reads none: offer-watch.js) */
    if (JSON.stringify(OV.offersNow(acc)) !== JSON.stringify(OFFERS)) return 'the start read\'s offers are not the account\'s view: ' + JSON.stringify(OV.offersNow(acc));
    /* a frame for hero 0 after the read, before the hero opens: held, then applied on the read's record */
    hub.send(topic(0), sframe(8, { name: 'Ada', hero_slots: [0, 1, 2], account: { max_concurrent: 4 } }));
    const r = await acc.open(0);
    if (!r.ok) return 'the viewed hero did not open: ' + r.reason;
    acc.view(0);
    await acc.openOthers([0, 1, 2]);
    await tick();
    hub.topics.get(topic(2)).onStatus('SUBSCRIBED');   // hero 2's join lands late: a join like any other
    await tick();
    const loads = srv.calls.filter((c) => c[0] === 'hr_load').length;
    const asks = srv.calls.filter((c) => c[0] === 'accrue').map((c) => c[1].slot).join();
    const rebases = srv.calls.filter((c) => c[0] === 'hr_frame_rebase').map((c) => c[1].p_slot).join();
    if (loads) return 'a hero was read again over the start read (' + loads + ' hr_load)';
    if (asks !== '2' || rebases !== '2') return 'the joins asked hello ' + JSON.stringify(asks) + ' and rebase ' + JSON.stringify(rebases) + ' (want only the late hero 2: one each)';
    if (acc.character(0).record.version !== 8) return 'the frame that came before hero 0 opened was not applied after it (version ' + acc.character(0).record.version + ')';
    const cs1 = acc.character(1);
    if (cs1.record.version !== 3 || cs1.read('state').gold !== 1) return 'hero 1 does not stand on the start read (a frame from before it won)';
    /* the read is the push base: a delta on it is the hero, no whole frame asked */
    hub.send(topic(1), { t: 'delta', frame: 4, base: 3, env: { version: 4, name: 'Bram II' } });
    if (cs1.record.version !== 4 || cs1.read('name') !== 'Bram II' || cs1.read('state').gold !== 1) {
      return 'a delta on the seeded read was not the hero: ' + cs1.lastVerdict + ' ' + JSON.stringify(cs1.read('state')); }
    await tick();
    if (srv.calls.some((c) => c[0] === 'hr_frame_rebase' && c[1].p_slot === 1)) return 'a delta on the seeded read asked for a whole frame';
    /* a frame framed before the seed arriving late: no news, and the base stays */
    hub.send(topic(1), sframe(2, { name: 'Old' }));
    if (cs1.lastVerdict !== 'before_seed' || cs1.read('name') !== 'Bram II') return 'a frame from before the seed was taken: ' + cs1.lastVerdict;
    return true;
  });
  /* OPEN-ORDER (CI run 47933405132, client-boot B-10's clean control: a dead session sent 5 calls): the social side starts AFTER the
     hero's 'opened' is told, so the start's own poll stamps that hero and its 'opened' is never heard by the social side's stamp-on-open
     (social-session.js _stampOpened), which would poll again 400 ms later, a call nobody needed (and one a dead session spends). */
  await t('OPEN-ORDER', async () => {
    const order = [];
    const social = { start: () => order.push('social.start'), setAway: () => {}, destroy: () => {}, chat: { followAlerts: () => {} } };
    const acc = new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server: fakeServer({ 0: env(1, { name: 'Ada' }) }),
      tab: memStore(), channel: fakeHub().channel, timers, social: () => social });
    acc.subscribe((why) => { if (why === 'opened') order.push('opened'); });
    const r = await acc.open(0);
    return (r.ok && order.join() === 'opened,social.start') || 'the open told ' + JSON.stringify(order) + ' (want opened, then the social side\'s start)';
  });
  /* START-ENV (2026-12-07 hunt-wire: a party's Start was followed by four hr_load, rule 11's allowlist; 1183-boot-one-read.sql): the
     Start's answer carries every own hero it moved (`envelopes` by slot); each takes its own, ONE round trip, no read after it. A hero
     with no envelope in the answer (a replayed key's receipt) is read. */
  await t('START-ENV', async () => {
    const PID = '22222222-3333-4444-5555-666666666666';
    const party = (self) => ({ id: PID, self_seat: self, leader_seat: 0, max: 4, members: [{ seat: 0, name: 'Ada' }, { seat: 1, name: 'Bram' }] });
    const bySlot = { 0: env(7, { hero_slots: [0, 1], name: 'Ada', account: { max_concurrent: 4 }, party: party(0) }), 1: env(3, { name: 'Bram', party: party(1) }) };
    const hunting = (v, self) => env(v, { name: self ? 'Bram' : 'Ada', party: party(self), hunt: { session_id: 's' + self, hunt_id: 'millrace_sewer', ended: false } });
    let envelopes = { 0: hunting(8, 0), 1: hunting(4, 1) };
    const calls = [];
    const srv = fakeServer(bySlot);
    const rpc0 = srv.rpc;
    srv.rpc = async (name, args) => {
      if (name === 'hr_hunt_party_start') { calls.push(name); return { ok: true, status: 200, closed: false, body: Object.assign({ ok: true, entered: 2 }, envelopes ? { envelopes } : {}) }; }
      if (name === 'hr_load') calls.push(name + ':' + args.p_slot);
      return rpc0(name, args);
    };
    const acc = mkAccount(srv);
    await acc.roster();
    for (const s of [0, 1]) if (!(await acc.open(s)).ok) return 'hero ' + s + ' did not open';
    const cs = acc.character(0);
    const r = await PI.startPartyHunt(acc, cs, 'millrace_sewer');
    if (!r.ok) return 'the Start answered ' + JSON.stringify(r);
    if (calls.join() !== 'hr_hunt_party_start') return 'a Start with its envelopes cost ' + calls.join();
    if (acc.character(0).record.version !== 8 || acc.character(1).record.version !== 4 || !acc.character(1).read('hunt')) return 'the heroes do not show the Start\'s envelopes';
    /* a replayed key's receipt carries none: every hero is read */
    envelopes = null; calls.length = 0;
    await PI.startPartyHunt(acc, cs, 'millrace_sewer');
    return calls.slice(1).sort().join() === 'hr_load:0,hr_load:1' || 'a Start answered without envelopes was not read: ' + calls.join();
  });
  /* START-YARD (job-then-train, town review T66: a party could not hunt while a member trained after its job; "Hunt not started. Bram is
     still hunting in Training Yard"): the leader's Start sends the training seat home first (hr_hunt_leave), waits until the server
     says it is home, then starts the party; a hero on a real hunt is not sent home by it. The server is asked first: with another seat that
     cannot go (a full bag, played 2026-12-23) the training, paid by the hour, goes on and that seat alone is named. */
  await t('START-YARD', async () => {
    const PID = '22222222-3333-4444-5555-777777777777';
    const party = (self) => ({ id: PID, self_seat: self, leader_seat: 0, max: 4, members: [{ seat: 0, name: 'Ada' }, { seat: 1, name: 'Bram' }] });
    let yard = { session_id: 'sy', hunt_id: 'training_yard_melee', ended: false }, full = true;
    const bySlot = { 0: env(7, { hero_slots: [0, 1], name: 'Ada', account: { max_concurrent: 4 }, party: party(0) }), 1: env(3, { name: 'Bram', party: party(1), hunt: yard }) };
    const calls = [];
    const srv = fakeServer(bySlot);
    const rpc0 = srv.rpc;
    srv.rpc = async (name, args) => {
      if (name === 'hr_hunt_leave') { calls.push(name + ':' + args.p_slot); yard = Object.assign({}, yard, { ended: true }); bySlot[1] = env(4, { name: 'Bram', party: party(1), hunt: yard }); return { ok: true, status: 200, closed: false, body: Object.assign({ ok: true }, bySlot[1]) }; }
      if (name === 'hr_hunt_party_start') {
        calls.push(name);
        const seats = [...(full ? [{ seat: 0, name: 'Ada', error: 'bag_full' }] : []), ...(yard.ended ? [] : [{ seat: 1, name: 'Bram', error: 'hunt_open', hunt: yard.hunt_id }])];
        return { ok: true, status: 200, closed: false, body: seats.length ? { ok: false, error: 'not_ready', seats } : { ok: true, entered: 2 } };
      }
      return rpc0(name, args);
    };
    const acc = mkAccount(srv);
    await acc.roster();
    for (const s of [0, 1]) if (!(await acc.open(s)).ok) return 'hero ' + s + ' did not open';
    if (PH.partyOutOf(acc, acc.character(0))) return 'a training seat counts as out hunting: ' + JSON.stringify(PH.partyOutOf(acc, acc.character(0)).own.map((o) => o.slot));
    const no = await PI.startPartyHunt(acc, acc.character(0), 'millrace_sewer');
    if (no.ok || calls.join() !== 'hr_hunt_party_start' || no.seats.map((s) => s.name + ' ' + s.error).join() !== 'Ada bag_full') return 'a Start that cannot go ends the training: ' + calls.join() + ' ' + JSON.stringify(no);
    full = false; calls.length = 0;
    const r = await PI.startPartyHunt(acc, acc.character(0), 'millrace_sewer');
    if (!r.ok) return 'the Start answered ' + JSON.stringify(r);
    return calls.join() === 'hr_hunt_party_start,hr_hunt_leave:1,hr_hunt_party_start' || 'the Start sent ' + calls.join() + ' (want the server asked, the yard left, then the Start)';
  });
  /* VIEW-3 (perf audit 10-23, Tyler: unviewed sessions off the live view; CLAUDE.md §6 "only the viewed character
     streams live; the others keep playing on the server"). Four heroes of one account in one party hunt, slot 0
     viewed: the viewed session asks at most 5 times a minute, an unviewed one makes at most 1 call a minute and never
     asks the engine (a plain read); a switch asks the newly viewed hero ONE settle and shows the server's state at
     once, and the one left goes quiet; an unviewed hero's hunt end reaches its record (the strip) within a minute.
     All of that with the push channel DOWN (the fallback reads); then with it UP (2026-12-25-frame-push-revive.sql)
     an unviewed hero fed by frames makes no call at all and holds the server's version. */
  await t('VIEW-3', async () => {
    const LAT = 800, MIN = 60000;
    const clock = { t: 0 };
    let tid = 0, lastSettle = -Infinity, pushUp = false;
    const timers = new Map(), late = [], ver = [10, 20, 30, 40], ended = [false, false, false, false];
    const add = (fn, ms, every) => { timers.set(++tid, { fn, at: clock.t + Math.max(0, ms), every }); return tid; };
    const tm = { setTimer: (fn, ms) => add(fn, ms, 0), clearTimer: (i) => timers.delete(i), setInterval: (fn, ms) => add(fn, ms, ms), clearInterval: (i) => timers.delete(i), now: () => clock.t };
    const calls = [[], [], [], []];
    const envOf = (s) => env(ver[s], { account: { max_concurrent: 4 }, hunt: { session_id: 'h' + s, hunt_id: 'mill_cellar', ended: ended[s] } });
    const srv = {
      calls: [],
      rpc: async (name, args) => {
        const s = args && Number.isInteger(args.p_slot) ? args.p_slot : 0;
        calls[s].push({ at: clock.t, name });
        if (name === 'hr_load') return { ok: true, status: 200, body: envOf(s), closed: false };
        return { ok: true, status: 200, body: { ok: true }, closed: false };
      },
      accrue: (b) => {
        const s = b.slot;
        calls[s].push({ at: clock.t, name: 'accrue' });
        return new Promise((resolve) => late.push({ at: clock.t + LAT, run: () => {
          /* one settle moves every member twice (a gap) and pushes each other member its frame: an unviewed one asks nothing for it */
          if (!ended[s] && clock.t - lastSettle >= 15000) { lastSettle = clock.t; for (let k = 0; k < 4; k++) { ver[k] += 2; if (k !== s) gaps.push(k); } }
          resolve({ ok: true, status: 200, body: Object.assign({ accrued: true }, envOf(s)), closed: false });
        } }));
      },
    };
    const auth = { userId: () => UID, token: () => 'jwt', signOut: async () => {} };
    const hub = fakeHub(), gaps = [];
    const acc = new A.AccountSession({ auth, server: srv, tab: memStore(), channel: hub.channel, timers: tm });
    const settle = async () => { for (let k = 0; k < 6; k++) await new Promise((r) => setImmediate(r)); };
    const run = async (untilMs) => {
      for (; clock.t < untilMs; clock.t += 100) {
        await new Promise((r) => setImmediate(r));
        for (let i = 0; i < late.length; i++) if (late[i] && late[i].at <= clock.t) { const l = late[i]; late[i] = null; l.run(); await settle(); }
        while (gaps.length) { const k = gaps.shift(); if (pushUp) { hub.send(C.frameTopic(UID, k), { t: 'state', frame: ver[k], env: envOf(k) }); await settle(); } }
        for (const [i, x] of Array.from(timers)) if (x.at <= clock.t && timers.has(i)) {
          if (x.every) x.at += x.every; else timers.delete(i);
          x.fn(); await settle();
        }
      }
    };
    for (const s of [0, 1, 2, 3]) { const opening = acc.open(s); await run(clock.t + 2000); if (!(await opening).ok) return 'hero ' + s + ' did not open'; }
    if (acc.viewed !== 0) return 'the first hero opened is not the viewed one';
    const inWindow = (s, a, b) => calls[s].filter((x) => x.at >= a && x.at < b);
    /* minutes 1 to 5 of the hunt */
    await run(5 * MIN);
    const viewedRate = inWindow(0, MIN, 5 * MIN).length / 4;
    if (viewedRate > 5) return 'the viewed hero made ' + viewedRate + ' calls a minute (at most 5)';
    /* UNVIEWED (11-19 server audit row 5): no read of its own, with the push channel quiet too (the minute's hr_load is gone) */
    for (const s of [1, 2, 3]) {
      const c = inWindow(s, MIN, 5 * MIN);
      if (c.length) return 'unviewed hero ' + s + ' made ' + c.length + ' calls in four minutes (none: its frames are its feed): ' + c.map((x) => x.name).slice(0, 6).join(',');
    }
    /* the switch, minutes after hero 2 was last read while its server moved on: ONE settle of the newly viewed hero, its record
       at the server's version at once; the one left goes quiet */
    const at = clock.t;
    if (!(acc.character(2).record.version < ver[2])) return 'CONTROL: hero 2\'s server never moved while it was off screen (' + acc.character(2).record.version + ' / ' + ver[2] + ')';
    if (!acc.view(2)) return 'view(2) refused';
    await run(at + LAT + 200);
    const asked = inWindow(2, at, at + LAT + 200);
    if (asked.length !== 1 || asked[0].name !== 'accrue') return 'the switch asked ' + JSON.stringify(asked.map((x) => x.name)) + ' of the newly viewed hero (one settle)';
    if (acc.character(2).record.version !== ver[2]) return 'the switched-to hero shows version ' + acc.character(2).record.version + ', the server ' + ver[2];
    if (JSON.stringify(acc.character(2).read('hunt')) !== JSON.stringify(envOf(2).hunt)) return 'the switched-to hero shows ' + JSON.stringify(acc.character(2).read('hunt')) + ', the server ' + JSON.stringify(envOf(2).hunt);
    if (inWindow(0, at, at + LAT + 200).length || inWindow(1, at, at + LAT + 200).length) return 'the switch asked something of a hero it did not show';
    await run(at + 3 * MIN);
    const left = inWindow(0, at + MIN, at + 3 * MIN);
    if (left.length) return 'the hero switched away from kept asking (' + left.length + ' calls in 2 minutes): ' + left.map((x) => x.name).slice(0, 4).join(',');
    /* THE PUSH CHANNEL UP: each settle of the viewed hero (2) reaches every other member as a whole frame, so an
       unviewed hero makes NO call while the frames come and is at the server's version */
    pushUp = true;
    /* an unviewed hero's hunt ends on the server: its own frame brings the end, with no call of its own */
    const endAt = clock.t;
    ended[3] = true; ver[3] += 1;
    hub.send(C.frameTopic(UID, 3), { t: 'state', frame: ver[3], env: envOf(3) });
    await run(endAt + LAT + 200);
    const h3 = acc.character(3).record.data.hunt;
    if (!(h3 && h3.ended === true)) return 'an unviewed hero\'s hunt end did not reach its record by its frame';
    /* (back in town it says where it stands: hr_town_here is the town's presence, not a read of the hero) */
    const own = inWindow(3, endAt, clock.t).filter((x) => x.name === 'hr_load' || x.name === 'accrue');
    if (own.length) return 'the unviewed hero read itself for its own end: ' + own.map((x) => x.name + '@' + (x.at - endAt)).join(',');
    const upAt = clock.t;
    await run(upAt + 3 * MIN);
    for (const s of [0, 1]) {
      const c = inWindow(s, upAt + MIN, upAt + 3 * MIN);
      if (c.length) return 'unviewed hero ' + s + ' fed by frames still made ' + c.length + ' calls in 2 minutes: ' + c.map((x) => x.name).slice(0, 4).join(',');
      if (acc.character(s).record.version !== ver[s]) return 'unviewed hero ' + s + ' fed by frames shows version ' + acc.character(s).record.version + ', the server ' + ver[s];
    }
    return true;
  });
  await t('ACC-2', async () => {
    /* each hero by its server name and its Level from the server's Level XP (Level 10's total on the shipped curve) */
    /* gold is the ACCOUNT purse each hero's answer states, with the wallet version it was read at (goldV) */
    /* ...and what a hero is doing when it is more than idle in town: the picker said only "Level 2 · Play" over a
       hero mid-hunt (core-loop play 2026-10-30). Slot 0 hunts; slot 2 stands idle and says nothing. */
    /* THE LEVEL IS THE ANSWER'S OWN `level` BLOCK (lane/c-level-from-server): the server says 9 for XP this build's curve calls 10 */
    const srv = fakeServer({ 0: env(1, { hero_slots: [0, 2, 3, 99, -1, 'x'], name: 'Tester', state: { gold: 1, gold_v: 4, level_xp: XP.charXpForLevel(10) },
      level: { xp: XP.charXpForLevel(10), level: 9, into: 70000, need: 78046 },
      hunt: { session_id: 'sess-1', hunt_id: 'mill_cellar', ended: false } }), 2: env(1),
      3: { ok: false, error: 'needs_name', hero_slots: [0, 2, 3] } });
    const acc = mkAccount(srv);
    const read = await acc.roster();
    /* each hero's look is the World's own sprite (hero-look.js), for its portrait on the list; a slot with no hero has none */
    if (read.map((x) => (x.look ? typeof x.look.sprite : 'none')).join() !== 'string,string,none') return 'the roster looks were ' + JSON.stringify(read.map((x) => x.look));
    if (!read[0].said || read[0].said.name !== 'Tester' || read[2].said) return 'the roster row carries ' + JSON.stringify(read.map((x) => x.said));   // the answer hero select reads (roster-visit.js)
    const r = read.map(({ look, said, ...x }) => x);
    if (JSON.stringify(r) !== JSON.stringify([{ slot: 0, exists: true, unnamed: false, name: 'Tester', level: 9, gold: 1, goldV: 4, doing: 'Hunting in Mill Cellar' },
      { slot: 2, exists: true, unnamed: false, name: null, level: null, gold: 1, goldV: null, doing: null },
      { slot: 3, exists: false, unnamed: true, name: null, level: null, gold: null, goldV: null, doing: null }])) return 'roster was ' + JSON.stringify(r);
    /* NOT OPEN HERE (Andy 2026-11-09, lane/a-strip-all-heroes): every hero the roster read, minus those this tab has open, and never
       a slot still to be named, with the server's name, Level and doing; the strip lists them as one-press opens */
    if (JSON.stringify(acc.notOpen()) !== JSON.stringify([{ slot: 0, name: 'Tester', level: 9, doing: 'Hunting in Mill Cellar' },
      { slot: 2, name: null, level: null, doing: null }])) return 'notOpen before any open read ' + JSON.stringify(acc.notOpen());
    srv.calls.length = 0;
    const ok = await acc.create(3, 'Fennick', { head: 1, body: 2, legs: 3, feet: 4 });
    const no = await acc.create(3, 'Taken', { head: 1, body: 2, legs: 3, feet: 4 });
    const sent = srv.calls.filter((c) => c[0] === 'hr_create_hero').map((c) => c[1]);
    if (!ok.ok || no.ok || no.reason !== 'name_taken' || sent.length !== 2 || sent[0].p_slot !== 3 || sent[0].p_name !== 'Fennick'
      || JSON.stringify(sent[0].p_colors) !== '{"head":1,"body":2,"legs":3,"feet":4}' || typeof sent[0].p_idem !== 'string' || sent[0].p_idem === sent[1].p_idem
      || Object.keys(sent[0]).some((k) => /price|gold|item/.test(k))) return 'create sent ' + JSON.stringify(sent) + ' -> ' + JSON.stringify([ok, no]);
    return true;
  });
  /* ACC-READ (panel 10-31: hr_load x3 on a reload): the roster's own answer is the hero's first read while it is seconds
     old, spent once; the list left standing, an answer that was no hero, a close and reopen read again; the join's hello
     still settles, and reads again whatever may have changed since (JOIN-READ). */
  await t('ACC-READ', async () => {
    let now = 1000;
    const mk = (srv) => new A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server: srv, tab: memStore(), channel: fakeHub().channel,
      timers: { setTimer: () => 0, clearTimer: () => {}, now: () => now } });
    const SAID = Date.parse('2026-11-01T10:00:00.000Z');
    const bySlot = { 0: env(7, { hero_slots: [0, 1], name: 'Ada', account: { max_concurrent: 4 }, now: new Date(SAID).toISOString() }), 1: env(3, { name: 'Bram' }) };
    const srv = fakeServer(bySlot);
    const loads = (s) => srv.calls.filter(([n, a]) => (n === 'hr_load' || n === 'hr_boot:read') && a.p_slot === s).length;
    const acc = mk(srv);
    await acc.roster();
    now += CFG.SESSION_CONFIG.rosterReadFreshMs;
    const r = await acc.open(0);
    if (!r.ok || r.session.record.version !== 7) return 'the hero did not open on the roster\'s answer: ' + JSON.stringify(r.reason);
    if (loads(0) !== 1) return 'opening on a fresh roster read hero 0 ' + loads(0) + ' times, want the roster\'s one';
    /* NOT OPEN HERE (lane/a-strip-all-heroes): the strip lists Bram, whom this tab has not opened, and no longer Ada */
    if (acc.notOpen().map((h) => h.name).join() !== 'Bram') return 'with Ada open, the heroes not open read ' + JSON.stringify(acc.notOpen());
    /* the server's clock is measured as of now, not as of when the roster heard it (timeline.js T3: the first measure stands) */
    const clock = r.session.serverNow();
    if (clock !== SAID + CFG.SESSION_CONFIG.rosterReadFreshMs) return 'the server clock after a roster answer ' + CFG.SESSION_CONFIG.rosterReadFreshMs + ' ms old reads ' + (clock - SAID) + ' ms past what it said';
    /* spent once: closed and opened again, still inside the window, it reads */
    acc.close(0); await acc.open(0);
    if (loads(0) !== 2) return 'a roster answer was spent twice (' + loads(0) + ' reads of hero 0 after a reopen)';
    now += 1;
    await acc.open(1);
    if (loads(1) !== 2) return 'a roster answer older than rosterReadFreshMs was spent (' + loads(1) + ' reads of hero 1)';
    if (acc.notOpen().length) return 'with both open, the heroes not open read ' + JSON.stringify(acc.notOpen());
    /* a slot the roster found empty, then made: it reads the hero it now holds */
    const made = { 0: env(1, { hero_slots: [0, 1], account: { max_concurrent: 4 } }) };
    const srv2 = fakeServer(made);
    const acc2 = mk(srv2);
    await acc2.roster();
    made[1] = env(2, { name: 'New' });
    const r2 = await acc2.open(1);
    return (r2.ok && r2.session.record.version === 2) || 'a slot the roster read empty did not read the hero it now holds: ' + JSON.stringify(r2.reason);
  });
  /* ACC-6 (10-23 measure: the characters screen read four heroes one after another, 1.19 s; 2026-12-07 hunt-wire: then slot 0 and the
     other three, two levels and four requests): the roster is ONE request (hr_boot, 1183-boot-one-read.sql), every owned slot in it, and
     the account's other heroes open at once after Play; the rows and the open heroes are the same either way. */
  await t('ACC-6', async () => {
    const held = [];
    let out = 0, most = 0;
    const heroes = { 0: env(1, { hero_slots: [0, 1, 2, 3], name: 'A', account: { max_concurrent: 4 } }), 1: env(1, { name: 'B' }), 2: env(1, { name: 'C' }), 3: env(1, { name: 'D' }) };
    const srv = { calls: [], rpc: (name, args) => { srv.calls.push([name, args]); out++; most = Math.max(most, out);
      const body = name === 'hr_boot' ? bootAnswer(args, (s) => heroes[s] || { ok: false, error: 'no_character' }) : heroes[args.p_slot] || { ok: false, error: 'no_character' };
      return new Promise((ok) => held.push(() => { out--; ok({ ok: true, status: 200, body, closed: false }); })); },
    accrue: async () => ({ ok: true, status: 200, body: { ok: true, accrued: false, version: 1 }, closed: false }) };
    /* no roster answer is fresh here (ACC-READ spends them): every open really reads, one after another */
    const acc = mkAccount(srv, { config: Object.assign({}, CFG.SESSION_CONFIG, { rosterReadFreshMs: -1 }) });
    const tick = () => new Promise((r) => setImmediate(r));
    /* answer every read in flight, one round trip at a time, until `p` settles: how many rounds it took */
    const rounds = async (p) => {
      let done = false, n = 0;
      p.then(() => { done = true; });
      while (!done && n < 20) { await tick(); if (held.length) { n++; held.splice(0).forEach((f) => f()); } await tick(); }
      return n;
    };
    const ro = acc.roster();
    const r1 = await rounds(ro);
    const rows = await ro;
    if (rows.map((r) => r.name).join() !== 'A,B,C,D') return 'the roster read ' + JSON.stringify(rows.map((r) => r.name));
    const reads = srv.calls.filter((c) => c[0] === 'hr_boot' || c[0] === 'hr_load').map((c) => c[0]);
    if (r1 !== 1 || most !== 1 || reads.join() !== 'hr_boot') return 'four heroes took ' + r1 + ' round trips with at most ' + most + ' reads at once (want ONE hr_boot): ' + srv.calls.map((c) => c[0]).join();
    most = 0;
    const first = acc.open(0);
    await rounds(first);
    if (!(await first).ok) return 'the first hero did not open';
    most = 0;
    const others = acc.openOthers([0, 1, 2, 3]);
    await tick();
    /* the reads leave one at a time either way, so the opens are told apart by their seats: all taken before the first read answers */
    const seated = acc.characters().map((c) => c.slot).sort().join();
    if (seated !== '0,1,2,3') return 'before any read answered, only heroes ' + seated + ' were opening (all four at once)';
    const r2 = await rounds(others);
    const open = await others;
    if (open.join() !== '0,1,2,3') return 'the others opened as ' + JSON.stringify(open);
    /* one full read out at a time, whole page (one-load.js, 2026-12-31): a real start holds the roster's answers, so it asks none of these */
    return (r2 === 3 && most === 1) || 'three other heroes opened in ' + r2 + ' round trips with at most ' + most + ' loads at once (three, one)';
  });
  await t('ACC-5', async () => {
    /* FOUR SLOTS, NOTHING FOR SALE (1036): the account holds no offer and no purchase; a hero is made with the set picked (GR-24) */
    const srv = fakeServer({ 0: env(1, { hero_slots: [0, 1, 2, 3], name: 'Tester', account: { max_concurrent: 4, hero_slots_max: 4, hero_slot_offer: null } }) });
    const acc = mkAccount(srv);
    await acc.roster();
    if ('slotOffer' in acc || typeof acc.buySlot === 'function') return 'the account still holds a slot offer or a purchase';
    const made = await acc.create(1, 'Fennick', { head: 0, body: 0, legs: 0, feet: 0 }, 'k-1', 'healer');
    const sent = srv.calls.filter((c) => c[0] === 'hr_create_hero').map((c) => c[1]);
    if (!made.ok || sent.length !== 1 || sent[0].p_set !== 'healer' || sent[0].p_slot !== 1 || sent[0].p_idem !== 'k-1') return 'create sent ' + JSON.stringify(sent);
    /* THE COACH IS THE ACCOUNT'S (1039): every hero opened holds the same store; a mark sends only the new ids, with a key */
    await acc.open(0);
    const cs = acc.character(0);
    if (!cs || !(cs.accountCoach instanceof AC.AccountCoach) || cs.accountCoach !== acc.coach) return 'the hero was not handed the account\'s coach';
    return true;
  });
  await t('ACC-COACH', async () => {
    const calls = [];
    let row = { read: ['bar_intro'], taught: ['enter_cellar'], v: 3 };
    const server = { rpc: async (name, args) => {
      calls.push([name, args]);
      if (name !== 'hr_account_coach') return { ok: false, body: null };
      const add = (have, more) => have.concat((more || []).filter((x) => !have.includes(x)));
      const next = { read: add(row.read, args.p_read), taught: add(row.taught, args.p_taught) };
      const moved = next.read.length !== row.read.length || next.taught.length !== row.taught.length;
      row = Object.assign(next, { v: row.v + (moved ? 1 : 0) });
      return { ok: true, body: Object.assign({ ok: true }, row) };
    } };
    const c = new AC.AccountCoach(server);
    await c.load();
    if (![...c.read].includes('bar_intro') || ![...c.taught].includes('enter_cellar') || c.v !== 3) return 'the load read ' + JSON.stringify([[...c.read], [...c.taught], c.v]);
    if (c.mark('read', ['bar_intro'])) return 'a card already read was sent again';
    c.mark('taught', ['first_kill', 'Bad Id']);
    await c._sending;
    const put = calls.filter((x) => x[0] === 'hr_account_coach' && (x[1].p_read.length || x[1].p_taught.length)).map((x) => x[1]);
    if (put.length !== 1 || JSON.stringify(put[0].p_taught) !== '["first_kill"]' || put[0].p_read.length || typeof put[0].p_idem !== 'string')
      return 'the mark sent ' + JSON.stringify(put);
    /* a reader that throws is told in the console, and the next reader still hears */
    { const err = console.error, told = []; let heard = 0; console.error = (...a) => told.push(a.join(' '));
      const off = [c.subscribe(() => { throw new Error('planted'); }), c.subscribe(() => heard++)]; c._changed(); console.error = err; for (const f of off) f();
      if (heard !== 1 || !/planted/.test(told.join())) return 'a reader that threw: heard ' + heard + ', told ' + JSON.stringify(told); }
    /* a stale answer (an older version) never takes a taught card back */
    row = { read: [], taught: [], v: 1 };
    await c._send([], []);
    if (![...c.taught].includes('first_kill') || c.v !== 4) return 'a stale answer moved the coach to ' + JSON.stringify([[...c.taught], c.v]);
    /* another hero of the account passes a taught card by, but a weapon's own first move (a bar card) stays its own */
    const cs = { accountCoach: c };
    const rows = [{ id: 'first_kill', anchor: 'hunt_topbar' }, { id: 'bar_intro', anchor: 'action_bar' }];
    c.mark('taught', ['bar_intro']);
    const passed = [...AC.taughtElsewhere(cs, rows)];
    return (passed.includes('first_kill') && !passed.includes('bar_intro')) || 'the cards passed by on another hero are ' + JSON.stringify(passed);
  });
  /* QUOTE-1 (lane/a-quote-changed, QA 2026-11-14: the stamina panel kept 197 gp after the server answered quote_changed at 169, every retry
     refused until a reload): a priced press the SERVER refused re-reads the hero before it resolves, so the section's price is the server's;
     a dropped network reads nothing. Every CharacterSession service that sends a quoted price. */
  await t('QUOTE-1', async () => {
    /* the hunting block (1058-hunting-blocks.sql) is the stamina purchase now: the `time_blocks` section, { hunt: quote } */
    const quote = (price) => ({ time_blocks: { hunt: { kind: 'hunt', available: true, why: null, price, block_ms: 7200000, n: 1, bought: 0, per_day: 2 } } });
    const FULL = { hunt: { kind: 'hunt', available: false, why: 'stamina_full', block_ms: 7200000, n: 1, bought: 0, per_day: 2 } };   // live play gate 11-14: the server says full
    for (const [verb, press, error] of [['hr_time_buy', (cs) => cs.buyTime('hunt', 197)], ['hr_blessing_buy', (cs) => cs.buyBlessing(2, 197)],
      ['hr_hero_rename', (cs) => cs.renameHero('Fennick', 197)],
      ['hr_training_start', (cs, srv) => TI.startTraining({ server: srv }, cs, { skill: 'melee', where: 'yard', feeSeen: 197 })],
      ['hr_house_dummy_unlock', (cs, srv) => TI.unlockDummy({ server: srv, characters: () => [cs] }, cs, 'melee', 197)],
      ['hr_storage_chest_build', (cs, srv) => HI.buildChest({ server: srv, characters: () => [cs] }, cs, 'chest_1', 197)],
      ['hr_time_buy', (cs) => cs.buyTime('hunt', 197), 'stamina_full']]) {
      const bySlot = { 0: env(1, quote(197)) };
      const srv = fakeServer(bySlot);
      const base = srv.rpc;
      let drop = true;
      srv.rpc = async (name, args) => {
        if (name !== verb) return base(name, args);
        srv.calls.push([name, args]);
        if (drop) return { ok: false, status: 503, body: { ok: false, error: 'unavailable' }, error: 'http_503', closed: false };   // no answer to the quote
        /* town rest moved the price on the server, or filled the bar */
        bySlot[0] = env(2, error ? { time_blocks: FULL } : quote(169));
        return { ok: true, status: 200, body: { ok: false, error: error || 'quote_changed', time_blocks: error ? FULL : quote(169).time_blocks }, closed: false };
      };
      const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: fakeHub().channel, ...timers });
      await cs.load();
      const loads = srv.calls.filter((c) => c[0] === 'hr_load').length;
      await press(cs, srv);
      if (srv.calls.filter((c) => c[0] === 'hr_load').length !== loads) return verb + ': an answer that is no refusal of the quote was re-read';
      drop = false;
      const r = await press(cs, srv);
      if (r.ok || r.error !== (error || 'quote_changed')) return verb + ' answered ' + JSON.stringify(r);
      const q = I.huntBlockOf(cs);
      if (error ? !(q && q.available === false && q.why === error) : !(q && q.price === 169)) {
        return verb + ' refused ' + r.error + ' and the hero still offers ' + JSON.stringify(q) + ' (the server: ' + (error || '169 gp') + ')';
      }
    }
    return true;
  });
  /* REFUSE-A20 (the full-game sweep's A20, two tabs, one sell at the same instant): the tab whose sell the engine refused kept
     showing 39 Goblin Totems and the old gold after "Not enough Goblin Totem left". The engine's refusal carries the whole
     character (supabase/functions/hr-accrue/envelope.js refusalBody; envelope.js E7): it IS the record, with no read on top. A
     Postgres verb's refusal carries none: the hero is re-read ONCE before the refusal is said. A dropped network reads nothing. */
  await t('REFUSE-A20', async () => {
    const bySlot = { 0: env(1, { inventory: { goblin_totem: 39 }, state: { gold: 100 } }) };
    const srv = fakeServer(bySlot);
    const base = srv.rpc;
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: fakeHub().channel, ...timers });
    await cs.load();
    const loads = () => srv.calls.filter((c) => c[0] === 'hr_load').length;
    const shows = () => JSON.stringify([cs.read('inventory'), (cs.read('state') || {}).gold]);
    /* the other tab sold the stack first: the server holds none, and the gold it paid */
    bySlot[0] = env(2, { inventory: {}, state: { gold: 4000 } });
    srv.accrue = async (body) => {
      srv.calls.push(['accrue', body]);
      return { ok: false, status: 409, closed: false, error: 'http_409',
        body: Object.assign({}, bySlot[0], { ok: false, verb: 'vendor_sell_many', error: 'insufficient_qty', detail: { item_id: 'goblin_totem' } }) };
    };
    let l0 = loads();
    const sold = await cs.edgeIntent('vendor_sell_many', { lines: [{ item: 'goblin_totem', qty: 39 }] });
    if (sold.ok || sold.error !== 'insufficient_qty' || sold.item !== 'goblin_totem') return 'the refused sell answered ' + JSON.stringify(sold);
    if (shows() !== '[{},4000]') return 'after the refused sell the tab shows ' + shows() + ' (the server holds [{},4000])';
    if (loads() !== l0) return 'a refusal that carried the whole character was read again (' + (loads() - l0) + ' hr_load)';
    /* a Postgres verb's refusal ({ ok:false } at 200, no envelope): ONE re-read, before it resolves */
    bySlot[0] = env(3, { inventory: {}, state: { gold: 3000 } });
    srv.rpc = async (name, args) => (name === 'hr_item_lock' ? (srv.calls.push([name, args]), { ok: true, status: 200, closed: false, body: { ok: false, error: 'no_item' } }) : base(name, args));
    l0 = loads();
    const locked = await cs.lockItem('goblin_totem', true);
    if (locked.ok || locked.error !== 'no_item') return 'the refused lock answered ' + JSON.stringify(locked);
    if (loads() - l0 !== 1 || shows() !== '[{},3000]') return 'a refused verb sent ' + (loads() - l0) + ' re-read(s) and the tab shows ' + shows() + ' (want 1, [{},3000])';
    /* no answer, no news: a dropped network and a rate limit read nothing */
    for (const ans of [{ ok: false, status: 0, closed: false, error: 'network' },
      { ok: true, status: 200, closed: false, body: { ok: false, error: 'rate_limited' } }]) {
      srv.rpc = async (name, args) => (name === 'hr_item_lock' ? (srv.calls.push([name, args]), ans) : base(name, args));
      l0 = loads();
      await cs.lockItem('goblin_totem', false);
      if (loads() !== l0) return 'a ' + (ans.error || ans.body.error) + ' answer was read as a refusal (' + (loads() - l0) + ' hr_load)';
    }
    return true;
  });
  /* REFUSE-ASKVIA (A20, the class): every module intent sent through askVia for a hero holds the ONE rule of a refused ask
     (quoted-ask.js afterRefusal). ASKVIA_SITES names every askVia call site in src/session and src/social: `rule` sites are driven
     below (a refusal the server answered re-reads the hero ONCE and the screen is the server's; a dropped network and a rate limit
     read nothing); a `read` is a read (its refusal is no news); `account` asks have no hero to re-read; `own` sites keep their
     module's own refusal handling until they move onto the rule. A call site in no row turns this red until it is classified. */
  await t('REFUSE-ASKVIA', async () => {
    const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
    const sites = {};
    for (const dir of ['src/session', 'src/social']) {
      for (const f of readdirSync(join(M.BASE, dir)).filter((x) => x.endsWith('.js') && x !== 'intent-ledger.js')) {
        const n = (strip(readFileSync(join(M.BASE, dir, f), 'utf8')).match(/\baskVia\(/g) || []).length;
        if (n) sites[dir + '/' + f] = n;
      }
    }
    const want = Object.fromEntries(Object.entries(ASKVIA_SITES).map(([f, c]) => [f, Object.entries(c).reduce((a, [k, b]) => a + (k !== 'rpcs' && Number.isInteger(b) ? b : 0), 0)]));
    const odd = [...new Set([...Object.keys(sites), ...Object.keys(want)])].filter((f) => sites[f] !== want[f]).map((f) => f + ': ' + (sites[f] || 0) + ' site(s), the table ' + (want[f] || 0));
    if (odd.length) return 'askVia call sites the table does not classify: ' + odd.join('; ');
    const driven = {};
    for (const [file, fn, rpc, args] of ASKVIA_RULE_CALLS) {
      (driven[file] = driven[file] || new Set()).add(rpc);
      const mod = await import(pathToFileURL(join(M.BASE, file)).href);
      const bySlot = { 0: env(1, { inventory: { cooked_shrimp: 9 }, state: { gold: 100 } }) };
      const srv = fakeServer(bySlot);
      const base = srv.rpc;
      let reply = null;
      srv.rpc = async (name, a) => (name === rpc ? (srv.calls.push([name, a]), reply) : base(name, a));
      const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: fakeHub().channel, ...timers });
      await cs.load();
      const account = { server: srv, characters: () => [cs], character: () => cs };
      const loads = () => srv.calls.filter((c) => c[0] === 'hr_load').length;
      const sent = () => srv.calls.filter((c) => c[0] === rpc).length;
      /* another tab moved the hero: the server's record is newer than the one the press was sent from */
      bySlot[0] = env(2, { inventory: {}, state: { gold: 40 } });
      reply = { ok: true, status: 200, closed: false, body: { ok: false, error: 'stale_here' } };
      let l0 = loads(), s0 = sent();
      const argsOf = async () => (typeof args === 'function' ? args(cs, mod) : args);
      const r = await mod[fn](account, cs, ...(await argsOf()));
      if (sent() !== s0 + 1) return file + ' ' + fn + ' never sent ' + rpc + ' (HARNESS: its arguments are refused before the ask)';
      if (!r || r.ok !== false || loads() - l0 !== 1 || cs.record.version !== 2) {
        return file + ' ' + fn + ': a refused ' + rpc + ' sent ' + (loads() - l0) + ' re-read(s) and left the record at version ' + cs.record.version + ' (want 1 and the server\'s 2)';
      }
      for (const ans of [{ ok: false, status: 0, closed: false, error: 'network' }, { ok: true, status: 200, closed: false, body: { ok: false, error: 'rate_limited' } }]) {
        reply = ans; l0 = loads(); s0 = sent();
        await mod[fn](account, cs, ...(await argsOf()));
        if (sent() !== s0 + 1 || loads() !== l0) return file + ' ' + fn + ': a ' + (ans.error || ans.body.error) + ' answer was read as a refusal (' + (loads() - l0) + ' hr_load)';
      }
    }
    const short = Object.entries(ASKVIA_SITES).filter(([f, c]) => c.rule && (driven[f] ? driven[f].size : 0) !== (c.rpcs || c.rule));
    return !short.length || 'rule sites the rule calls do not drive: ' + short.map(([f, c]) => f + ' ' + (driven[f] ? driven[f].size : 0) + ' of ' + c.rule).join('; ');
  });
  /* SHARED-REREAD: a press that changes what the account's heroes share re-reads the others once, so none shows the old balance or offer. */
  await t('SHARED-REREAD', async () => {
    for (const [file, fn, rpc, args] of ASKVIA_RULE_CALLS.filter((r) => ['keepLook', 'answerTimeOffer', 'buyWeaponGlow'].includes(r[1]))) {
      const mod = await import(pathToFileURL(join(M.BASE, file)).href);
      const bySlot = { 0: env(1), 1: env(1) }, srv = fakeServer(bySlot), base = srv.rpc;
      srv.rpc = async (name, a) => (name === rpc ? (srv.calls.push([name, a]), { ok: true, status: 200, closed: false, body: { ...env(2), ok: true, envelope: env(2) } }) : base(name, a));
      const [a, b] = [0, 1].map((slot) => new C.CharacterSession({ slot, uid: UID, server: srv, channel: fakeHub().channel, ...timers }));
      await a.load(); await b.load();
      bySlot[0] = bySlot[1] = env(2);
      const r = await mod[fn](/** @type {any} */ ({ server: srv, characters: () => [a, b], character: () => a }), a, ...args);
      if (!r || r.ok !== true || a.record.version !== 2) return 'HARNESS: ' + fn + ' answered ' + JSON.stringify(r) + ' at version ' + a.record.version;
      if (b.record.version !== 2) return fn + ' left the account\'s other hero on the old state';
    }
    return true;
  });
  /* QUIET-CARRIES (rule 11, 1045-ground-presence.sql): the account's quiet switch names the hero on screen and TAKES the envelope its
     answer carries, like a load: the Friends window's switch reads back from `presence` with no second hr_load. */
  await t('QUIET-CARRIES', async () => {
    const FL = await import(pathToFileURL(join(M.BASE, 'src/social/friend-link.js')).href);
    const srv = fakeServer({ 1: env(1, { presence: { quiet: false } }) });
    const base = srv.rpc;
    srv.rpc = async (name, a) => (name === 'hr_presence_quiet_set'
      ? (srv.calls.push([name, a]), { ok: true, status: 200, closed: false, body: { ok: true, quiet: true, changed: true, envelope: env(2, { presence: { quiet: true } }) } })
      : base(name, a));
    const cs = new C.CharacterSession({ slot: 1, uid: UID, server: srv, channel: fakeHub().channel, ...timers });
    await cs.load();
    const loads = () => srv.calls.filter((c) => c[0] === 'hr_load').length;
    const l0 = loads();
    const r = await FL.setQuiet({ server: srv }, cs, true);
    const sent = srv.calls.filter((c) => c[0] === 'hr_presence_quiet_set');
    if (!r || r.ok !== true || r.quiet !== true || sent.length !== 1 || sent[0][1].p_slot !== 1 || sent[0][1].p_quiet !== true) return 'the switch sent ' + JSON.stringify(sent) + ', answered ' + JSON.stringify(r);
    const p = cs.read('presence');
    if (loads() !== l0 || cs.record.version !== 2 || !p || p.quiet !== true) return 'after the switch: ' + (loads() - l0) + ' hr_load(s), the record at version ' + cs.record.version + ', presence ' + JSON.stringify(p) + ' (want 0, 2, quiet)';
    return true;
  });
  /* ONE ACCOUNT DEPOT on a fake server (hr_bank_move / hr_state_of keep one for every slot): each envelope states it
     with the server's clock (`now`, hr_state_of's transaction instant); `spend` is a town skill on some hero drawing
     on it (2027-01-24-skills-from-storage.sql); `loads(slot)` counts the full reads sent. */
  const depotServer = (bags, depot, o = {}) => {
    let ver = 1, clock = Date.parse('2026-10-26T15:35:00Z');
    const step = o.sameInstant ? 0 : 10;   // sameInstant: every answer at one server instant (a fixture's fixed `now`)
    const answer = (body) => ({ ok: true, status: 200, body, closed: false });
    const srv = fakeServer({});
    const base = srv.rpc;
    const envOf = (slot) => env(++ver, Object.assign({ now: new Date(clock += step).toISOString(), name: 'H' + slot, inventory: { ...bags[slot] }, bank: { ...depot } }, said(4)));
    srv.rpc = async (name, args) => {
      if (name === 'hr_load') { srv.calls.push([name, args]); return answer(envOf(args.p_slot)); }
      if (name !== 'hr_bank_move') return base(name, args);
      srv.calls.push([name, args]);
      const [from, to] = args.p_dir === 'deposit' ? [bags[args.p_slot], depot] : [depot, bags[args.p_slot]];
      if (!(from[args.p_item] >= args.p_qty)) return answer({ ok: false, error: 'insufficient_bank' });
      from[args.p_item] -= args.p_qty; if (!from[args.p_item]) delete from[args.p_item];
      to[args.p_item] = (to[args.p_item] || 0) + args.p_qty;
      return answer({ ok: true, version: ++ver });
    };
    srv.spend = (item, n) => { depot[item] -= n; if (!depot[item]) delete depot[item]; };
    srv.envOf = envOf;
    srv.loads = (slot) => srv.calls.filter((c) => c[0] === 'hr_load' && (slot === undefined || c[1].p_slot === slot)).length;
    return srv;
  };
  const shows = (cs) => JSON.stringify(Object.fromEntries((I.bankOf(cs) || []).map((r) => [r.id, r.qty])));
  await t('ACC-DEPOT', async () => {
    /* The storage is the ACCOUNT's (2026-11-27-account-depot.sql): what slot 0 puts away is in slot 1's Storage at
       once, from slot 0's own re-read (no read of slot 1: Andy 10-26, a read per hero per move blew hr_load's budget),
       slot 1 re-renders, and it is there after a reload. */
    const srv = depotServer({ 0: { rat_tail: 5 }, 1: {} }, {});
    const acc = mkAccount(srv);
    await acc.open(0); await acc.open(1);
    const s1 = acc.character(1);
    if (!acc.character(0) || !s1) return 'two characters did not open: ' + acc.characters().map((c) => c.slot);
    let painted = 0; s1.subscribe((s, why) => { if (why === 'storage') painted++; });
    const before = srv.loads(1);
    const put = await acc.character(0).moveStorage('rat_tail', 3, 'deposit');
    await new Promise((r) => setTimeout(r, 0));
    if (!put.ok) return 'the deposit answered ' + JSON.stringify(put);
    if (shows(s1) !== '{"rat_tail":3}') return 'slot 1 still shows storage ' + shows(s1) + ' after slot 0 put 3 away';
    if (painted < 1) return 'slot 1 was not re-rendered with the new Storage';
    if (srv.loads(1) !== before) return 'slot 1 was re-read for a move it did not make (' + (srv.loads(1) - before) + ' hr_load)';
    const again = mkAccount(srv);
    await again.open(1);
    if (shows(again.character(1)) !== '{"rat_tail":3}') return 'after a reload slot 1 shows storage ' + shows(again.character(1));
    const take = await again.character(1).moveStorage('rat_tail', 3, 'withdraw');
    if (!take.ok || JSON.stringify(again.character(1).read('inventory')) !== '{"rat_tail":3}') return 'slot 1 could not take out what slot 0 put away: ' + JSON.stringify([take, again.character(1).read('inventory')]);
    return true;
  });
  await t('ACC-STORE-SKILL', async () => {
    /* (a) Hero A's town skill spends from the account Storage (server-side); A's next answer (its own settle, a frame)
       states the smaller Storage -> hero B's open Storage window shows the server's count, re-rendered, unasked;
       an OLDER answer of B's (an earlier server instant) never rolls it back. */
    const srv = depotServer({ 0: {}, 1: {} }, { iron_ore: 10 });
    const acc = mkAccount(srv);
    await acc.open(0); await acc.open(1);
    const a = acc.character(0), b = acc.character(1);
    const stale = srv.envOf(1), late = srv.envOf(0);   // reads taken before A's skill spent, answered late
    if (shows(b) !== '{"iron_ore":10}') return 'B opened showing ' + shows(b);
    let painted = 0; b.subscribe((s, why) => { if (why === 'storage') painted++; });
    srv.spend('iron_ore', 7);
    await a.load();   // A's own answer after its bench spent 7 ore
    if (shows(b) !== '{"iron_ore":3}') return 'B still shows ' + shows(b) + ' after A spent 7 of the 10 ore (server holds 3)';
    if (painted < 1) return 'B was not re-rendered when A read the smaller Storage';
    b.onFrame({ t: 'state', frame: stale.version + 100, env: Object.assign({}, stale, { version: stale.version + 100 }) });
    if (shows(b) !== '{"iron_ore":3}') return 'an older read of B rolled the Storage back to ' + shows(b);
    a.onFrame({ t: 'state', frame: late.version + 100, env: Object.assign({}, late, { version: late.version + 100 }) });
    if (shows(b) !== '{"iron_ore":3}') return 'an older read of A rolled B\'s Storage back to ' + shows(b);
    return true;
  });
  await t('ACC-STORE-TIE', async () => {
    /* Two answers at ONE server instant: the later-received NEW answer is the Storage, and the heroes' re-renders
       (no new answer) never note each other back and forth. */
    const srv = depotServer({ 0: {}, 1: {} }, { iron_ore: 4 }, { sameInstant: true });
    const acc = mkAccount(srv);
    await acc.open(0); await acc.open(1);
    const a = acc.character(0), b = acc.character(1);
    let painted = 0; b.subscribe((s, why) => { if (why === 'storage') painted++; });
    srv.spend('iron_ore', 1);
    /* a ping-pong (the mutant) is cut at a shallow depth by mkAccount's bound and recorded in acc.pingPong */
    const err = console.error; let failed = 0;
    console.error = (...a0) => { if (String(a0[0]).includes('a listener failed')) failed++; else err(...a0); };
    try { await a.load(); } finally { console.error = err; }
    if (acc.pingPong) return 'the heroes re-render each other back and forth (cut ' + acc.pingPong + ' time(s) at the depth bound)';
    if (failed) return failed + ' listener(s) failed: the heroes re-render each other until the stack overflows';
    if (shows(b) !== '{"iron_ore":3}') return 'B shows ' + shows(b) + ' after A read 3 ore at the same instant';
    return (painted >= 1 && painted <= 2) || 'B re-rendered ' + painted + ' times for one answer of A';
  });
  await t('ACC-STORE-REFUSED', async () => {
    /* (b) The window shows 5 ore; the server holds 2 (another hero's bench spent 3). Taking 5 out is refused
       insufficient_bank -> by the time the press frees, the window shows the server's 2, from ONE re-read. */
    const srv = depotServer({ 0: {} }, { iron_ore: 5 });
    const acc = mkAccount(srv);
    await acc.open(0);
    const cs = acc.character(0);
    srv.spend('iron_ore', 3);
    const before = srv.loads(0);
    const r = await cs.moveStorage('iron_ore', 5, 'withdraw');
    if (r.ok || r.error !== 'insufficient_bank') return 'the stale withdraw answered ' + JSON.stringify(r);
    if (shows(cs) !== '{"iron_ore":2}') return 'after the refusal the window still shows ' + shows(cs) + ' (server holds 2)';
    return srv.loads(0) - before === 1 || 'the refusal sent ' + (srv.loads(0) - before) + ' re-reads (want exactly 1)';
  });
  await t('ACC-STORE-STORM', async () => {
    /* (c) Andy 10-26: 4 heroes open, a burst of Storage presses. N refusals cost at most ONE re-read in a window
       (not N, not N x heroes); N moves cost the mover's own re-reads only; N reads asked at once cost at most two. */
    const srv = depotServer({ 0: { rat_tail: 20 }, 1: {}, 2: {}, 3: {} }, { iron_ore: 1 });
    const acc = mkAccount(srv);
    for (const s of [0, 1, 2, 3]) await acc.open(s);
    if (acc.characters().length !== 4) return 'four heroes did not open';
    const a = acc.character(0);
    const before = [0, 1, 2, 3].map((s) => srv.loads(s));
    for (let i = 0; i < 6; i++) await a.moveStorage('iron_ore', 5, 'withdraw');
    await Promise.all(Array.from({ length: 6 }, () => a.moveStorage('iron_ore', 5, 'withdraw')));
    const refusedReads = srv.loads(0) - before[0];
    if (refusedReads > 1) return '12 refused presses sent ' + refusedReads + ' re-reads of the mover (want at most 1 in the window)';
    for (const s of [1, 2, 3]) if (srv.loads(s) !== before[s]) return '12 refused presses on hero 0 re-read hero ' + s;
    const mid = [0, 1, 2, 3].map((s) => srv.loads(s));
    for (let i = 0; i < 5; i++) if (!(await a.moveStorage('rat_tail', 1, 'deposit')).ok) return 'deposit ' + i + ' was refused';
    for (const s of [1, 2, 3]) if (srv.loads(s) !== mid[s]) return '5 moves on hero 0 re-read hero ' + s + ' ' + (srv.loads(s) - mid[s]) + ' times';
    if (shows(acc.character(3)) !== '{"iron_ore":1,"rat_tail":5}') return 'hero 3 shows ' + shows(acc.character(3)) + ' after 5 deposits';
    const b = acc.character(1), was = srv.loads(1);
    await Promise.all(Array.from({ length: 9 }, () => b.load()));
    return srv.loads(1) - was <= 2 || '9 reads asked at once sent ' + (srv.loads(1) - was) + ' hr_load (want at most 2)';
  });
  await t('ACC-GOLD', async () => {
    /* GOLD IS THE ACCOUNT'S (Tyler 2026-10-23; 2026-12-15-account-gold.sql): ONE purse, which every hero's
       envelope states at a wallet version (state.gold, state.gold_v). Hero A earns -> hero B, NOT re-read,
       shows the same gold and re-renders; B spends -> A shows it; an older answer never rolls it back. */
    let purse = 500, gv = 3, ver = 1;
    const lag = { 0: null, 1: null };   // a hero whose next answer states an older purse (a raced read)
    const answer = (body) => ({ ok: true, status: 200, body, closed: false });
    const srv = fakeServer({});
    const base = srv.rpc;
    srv.rpc = async (name, args) => {
      if (name !== 'hr_load') return base(name, args);
      srv.calls.push([name, args]);
      const l = lag[args.p_slot];
      return answer(env(++ver, Object.assign({ name: 'H' + args.p_slot, state: l ? { gold: l.gold, gold_v: l.v } : { gold: purse, gold_v: gv } }, said(4))));
    };
    const acc = mkAccount(srv);
    await acc.open(0); await acc.open(1);
    const a = acc.character(0), b = acc.character(1);
    if (!a || !b) return 'two heroes did not open';
    if (I.goldOf(a) !== 500 || I.goldOf(b) !== 500) return 'two heroes of one account read ' + [I.goldOf(a), I.goldOf(b)];
    let painted = 0;
    b.subscribe((s, why) => { if (why === 'purse') painted++; });
    purse = 800; gv = 4; await a.load();   // A earns 300 on its own answer
    if (I.goldOf(b) !== 800 || painted < 1) return 'after hero A earned, hero B shows ' + I.goldOf(b) + ' (re-rendered ' + painted + ' times)';
    purse = 150; gv = 5; await b.load();   // B spends 650 on its own answer
    if (I.goldOf(a) !== 150) return 'after hero B spent, hero A shows ' + I.goldOf(a);
    lag[0] = { gold: 800, v: 4 }; await a.load();   // A's next answer is an OLDER copy
    if (I.goldOf(a) !== 150 || I.goldOf(b) !== 150) return 'an older answer rolled the purse back: ' + [I.goldOf(a), I.goldOf(b)];
    if (I.newerPurse({ gold: 1, v: 5 }, { gold: 2, v: 4 }).gold !== 1 || I.newerPurse({ gold: 1, v: 4 }, { gold: 2, v: 5 }).gold !== 2)
      return 'newerPurse does not keep the higher wallet version';
    return JSON.stringify(acc.purse()) === '{"gold":150,"v":5}' || 'the account purse reads ' + JSON.stringify(acc.purse());
  });
  /* GLANCE-4: the ACCOUNT's purse and Storage a glance states reach every other hero (raise-only, as a whole answer's): an off-screen
     hero's settle sold loot or filled the Storage, and the shown hero's windows show it. The depot stays the whole answers'. */
  await t('GLANCE-4', async () => {
    const srv = fakeServer({ 0: env(3, { state: { gold: 100, gold_v: 3 }, bank: { bread: 1 }, depot: { used: 1, cap: 10 }, now: '2027-06-01T12:00:00Z', account: { max_concurrent: 4 } }),
      1: env(3, { state: { gold: 100, gold_v: 3 }, bank: { bread: 1 }, depot: { used: 1, cap: 10 }, now: '2027-06-01T12:00:00Z', account: { max_concurrent: 4 } }) });
    const acc = mkAccount(srv);
    await acc.open(0); await acc.open(1);
    const a = acc.character(0), b = acc.character(1);
    b.onFrame({ t: 'glance', frame: 4, env: { ok: true, version: 4, now: '2027-06-01T12:01:00Z', state: { slot: 1, gold: 160, gold_v: 4 }, bank: { bread: 1, salmon: 6 } } });
    if (I.goldOf(a) !== 160 || JSON.stringify(acc.purse()) !== '{"gold":160,"v":4}') return 'the glance\'s purse did not reach the shown hero: ' + I.goldOf(a);
    const bank = I.bankOf(a);
    if (!bank || JSON.stringify(bank) !== JSON.stringify([{ id: 'bread', qty: 1 }, { id: 'salmon', qty: 6 }])) return 'the glance\'s Storage did not reach the shown hero: ' + JSON.stringify(bank);
    if (!acc._storage || !acc._storage.depot || acc._storage.depot.cap !== 10) return 'a glance\'s Storage dropped the depot the whole answers gave';
    b.onFrame({ t: 'glance', frame: 5, env: { ok: true, version: 5, now: '2027-06-01T12:02:00Z', state: { slot: 1, gold: 120, gold_v: 3 } } });
    return (I.goldOf(a) === 160 && JSON.stringify(I.bankOf(a)) === JSON.stringify(bank)) || 'an older purse or a glance with no Storage rolled the account back';
  });
  /* THE STORE'S DAY FOR TOWN GOODS (1288-store-day-budget.sql, the shop section's `store`) is the account's: one hero's sale lowers what the
     other's Shop says it still buys, by the newest answer any of them got; a glance, which carries no shop, leaves it; and the next UTC day, by
     the server's clock, it is whole again before any new answer. Which goods it binds is each bag's own. */
  await t('ACC-STORE-DAY', async () => {
    const at = (now, store, more) => env(3, Object.assign({ now, bank: { bread: 1 }, account: { max_concurrent: 4 }, shop: { offers: [], bids: { coal: 2 }, ...(store ? { store } : {}) } }, more));
    const srv = fakeServer({ 0: at('2027-06-01T12:00:00Z', { limit: 12931, left: 12931, goods: ['coal'] }), 1: at('2027-06-01T12:00:00Z', { limit: 12931, left: 12931, goods: ['coal'] }) });
    let ms = Date.parse('2027-06-01T12:00:00Z');
    const acc = mkAccount(srv);
    await acc.open(0); await acc.open(1);
    const a = acc.character(0), b = acc.character(1);
    for (const cs of [a, b]) cs.serverNow = () => ms;
    const left = (cs) => { const s = I.shopOf(cs); return s && s.store ? [s.store.limit, s.store.left, [...s.store.goods].join()].join(' ') : null; };
    if (left(b) !== '12931 12931 coal') return 'the section reads ' + left(b);
    /* A sells out of coal: its own answer states the day with none left to name */
    a.onFrame({ t: 'state', frame: 4, env: Object.assign({ ok: true }, at('2027-06-01T12:01:00Z', { limit: 12931, left: 931, goods: [] }), { version: 4 }) });
    if (left(a) !== '12931 931 ' || left(b) !== '12931 931 coal') return 'after A sold, A\'s Shop says ' + left(a) + ' and B\'s ' + left(b);
    b.onFrame({ t: 'glance', frame: 5, env: { ok: true, version: 5, now: '2027-06-01T12:02:00Z', state: { slot: 1, gold: 1, gold_v: 1 }, bank: { bread: 2 } } });
    if (left(b) !== '12931 931 coal') return 'a glance with no shop moved the store\'s day to ' + left(b);
    ms = Date.parse('2027-06-02T00:00:00Z');
    if (left(b) !== '12931 12931 coal') return 'in a new UTC day the store still says ' + left(b);
    const bare = fakeServer({ 0: at('2027-06-01T12:00:00Z', null) });
    const one = mkAccount(bare); await one.open(0);
    return left(one.character(0)) === null || 'a section that states no day reads ' + left(one.character(0));
  });
  await t('ACC-SWITCH', async () => {
    /* ANOTHER ACCOUNT SIGNED IN ON THIS DEVICE (Andy 2026-11-06: "now i have 500k"). A page plays account A (580,340 g at wallet
       version 901); another tab signs account B in, and supabase-js hands this tab B's session (SIGNED_IN). The page went on
       asking as B: B's hero drew on A's screen under A's purse, since B's wallet (v1) never out-versions it. Now: the auth says
       'switched' (boot.js reloads the page as B), the account still plays A, nothing is sent as B, and no answer of B's lands. */
    const UB = '99999999-8888-7777-6666-555555555555';
    const sessOf = (tok, id) => ({ access_token: tok, refresh_token: 'r-' + tok, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id } });
    let stored = sessOf('A', UID), fire = null;
    const client = { auth: { getSession: async () => ({ data: { session: stored } }), refreshSession: async () => ({ data: { session: stored }, error: null }),
      signOut: async () => {}, onAuthStateChange: (fn) => { fire = fn; return { data: { subscription: { unsubscribe() {} } } }; } } };
    const auth = AU.createAuth({ client, device: memStore(), tab: memStore(), redirectTo: 'https://x/' });
    await auth.refresh();
    const heard = [];
    auth.onChange((ev) => heard.push(ev));
    const wallet = { A: { name: 'Richa', gold: 580340, gold_v: 901 }, B: { name: 'Newb', gold: 500, gold_v: 1 } };
    const sent = [];
    const fetch = async (url, init) => {
      const tok = init.headers.Authorization.slice(7), w = wallet[tok];
      sent.push(tok);
      return { ok: true, status: 200, json: async () => env(sent.length, { name: w.name, state: { gold: w.gold, gold_v: w.gold_v } }) };
    };
    /* the account's link as boot.js builds it */
    const tokens = auth.tokensFor(auth.userId());
    const server = S.createServerLink({ url: 'https://p', publishableKey: 'sb_publishable_test', token: tokens.fresh, renew: tokens.renew, fetch });
    const acc = new A.AccountSession({ auth, server, tab: memStore(), channel: fakeHub().channel, timers });
    if (!(await acc.open(0)).ok) return 'account A could not open its hero';
    const hero = acc.character(0);
    if (I.goldOf(hero) !== 580340 || I.nameOf(hero) !== 'Richa') return 'account A opened as ' + I.nameOf(hero) + ' with ' + I.goldOf(hero) + ' g';
    stored = sessOf('B', UB);
    fire('SIGNED_IN', stored);   // the other tab's sign-in, told to this one
    if (!heard.includes('switched')) return 'the page took account B\'s session under account A and said nothing (heard ' + heard + ')';
    await hero.load();
    await hero.load();
    const asB = sent.filter((tok) => tok === 'B').length;
    if (asB) return 'a page playing account A sent ' + asB + ' calls as account B';
    if (acc.userId !== UID) return 'the account session became ' + acc.userId;
    return (I.nameOf(hero) === 'Richa' && I.goldOf(hero) === 580340) || 'account A\'s hero now reads ' + I.nameOf(hero) + ' with ' + I.goldOf(hero) + ' g';
  });
  await t('ACC-FARM', async () => {
    /* The farm land is the ACCOUNT's (2026-12-14-shared-farm.sql): hero 0 plants and hero 1, open
       beside it, sees the plot at once (the account re-reads the other heroes); hero 1 harvests it
       as itself and hero 0 sees it gone. The fake server keeps ONE field for both slots, as
       hr_farm_land_view does. */
    const field = new Map(); let ver = 1;
    const answer = (body) => ({ ok: true, status: 200, body, closed: false });
    const land = () => ({ cap: 2, plot_level: 1, deeds: 0, upgrade: null, plots: Array.from(field.values()) });
    const srv = fakeServer({});
    const base = srv.rpc;
    srv.rpc = async (name, args) => {
      if (name === 'hr_load') { srv.calls.push([name, args]); return answer(env(++ver, Object.assign({ name: 'H' + args.p_slot, farm_land: land() }, said(4)))); }
      if (name === 'hr_farm_plant') {
        srv.calls.push([name, args]);
        if (field.has(args.p_plot_idx)) return answer({ ok: false, error: 'plot_occupied' });
        field.set(args.p_plot_idx, { i: args.p_plot_idx, crop: args.p_crop, ready: true, ready_in_s: 0, waterable: false, regrows_left: null, by: args.p_slot, by_name: 'H' + args.p_slot, extra: false });
        return answer({ ok: true, plot: args.p_plot_idx, crop: args.p_crop });
      }
      if (name === 'hr_farm_harvest') {
        srv.calls.push([name, args]);
        return answer(field.delete(args.p_plot_idx) ? { ok: true, plot: args.p_plot_idx, qty: 2, xp: 672, produce: 'turnip' } : { ok: false, error: 'empty_plot' });
      }
      return base(name, args);
    };
    const acc = mkAccount(srv);
    await acc.open(0); await acc.open(1);
    const s0 = acc.character(0), s1 = acc.character(1);
    if (!s0 || !s1) return 'two heroes did not open: ' + acc.characters().map((c) => c.slot);
    const put = await FI.plantCrop(acc, s0, 0, 'turnip');
    await new Promise((r) => setTimeout(r, 0));
    if (!put.ok) return 'hero 0 could not plant: ' + JSON.stringify(put);
    const seen = FS.farmLandOf(s1, 0);
    const p = seen && seen.plots.get(0);
    if (!p || p.by !== 0 || p.byName !== 'H0') return 'hero 1 does not see the plot hero 0 planted (not re-read): ' + JSON.stringify(s1.read('farm_land'));
    const got = await FI.harvestPlot(acc, s1, 0, false);
    await new Promise((r) => setTimeout(r, 0));
    const sent = srv.calls.filter((c) => c[0] === 'hr_farm_harvest');
    if (!got.ok || sent.length !== 1 || sent[0][1].p_slot !== 1 || sent[0][1].p_plot_idx !== 0) return 'hero 1 did not harvest as itself: ' + JSON.stringify([got, sent]);
    const back = FS.farmLandOf(s0, 0);
    if (!back || back.plots.has(0)) return 'hero 0 still shows the plot hero 1 harvested (not re-read): ' + JSON.stringify(s0.read('farm_land'));
    return true;
  });
  await t('ACC-3', async () => {
    if (!S.isClosedAnswer(403, { code: 'hr_closed' }) || S.isClosedAnswer(403, { code: 'other' }) || S.isClosedAnswer(200, { code: 'hr_closed' })) return 'isClosedAnswer is wrong';
    const acc = mkAccount(fakeServer({}, { closed: true }));
    let heard = 0; acc.subscribe((w) => { if (w === 'closed-game') heard++; });
    const r = await acc.roster();
    const o = await acc.open(0);
    return (acc.closedGame && heard === 1 && r.length === 0 && !o.ok) || 'the closed game was not noticed';
  });
  await t('ACC-5', async () => {
    /* A hero the server no longer holds (a declared wipe, a tab left open through it): the tab lets it go, and what it had pending never reaches the next hero in that slot. */
    const bySlot = { 0: env(1) };
    const srv = fakeServer(bySlot);
    const acc = mkAccount(srv);
    const gone = []; acc.subscribe((w, d) => { if (w === 'hero-gone') gone.push(d); });
    const firstRead = await acc.open(1);   // an empty slot's first read is _open's own answer, not a hero gone
    if (firstRead.ok || gone.length) return 'an empty slot on its first read counted as a hero gone: ' + JSON.stringify([firstRead, gone]);
    const o = await acc.open(0);
    if (!o.ok) return 'the hero did not open';
    o.session.setResidue('coach', { read: ['old_card'] });
    delete bySlot[0];
    await o.session.load();
    const puts = srv.calls.filter((c) => c[0] === 'hr_put_client_states').length;
    if (gone.length !== 1 || gone[0] !== 0 || acc.character(0)) return 'the tab kept a hero the server no longer holds: ' + JSON.stringify([gone, !!acc.character(0)]);
    await o.session.flushResidue();
    bySlot[0] = env(1);
    const again = await acc.open(0);
    return (again.ok && srv.calls.filter((c) => c[0] === 'hr_put_client_states').length === puts) || 'the old hero\'s pending residue went out after it was gone';
  });
  await t('NET-1', async () => {
    const urls = [];
    const fetch = async (url) => { urls.push(url); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
    const link = S.createServerLink({ url: NB.SUPABASE_CONFIG.url, publishableKey: 'sb_publishable_test', token: () => 'jwt', fetch });
    await link.accrue({ slot: 0 });
    if (NB.SUPABASE_CONFIG.functionRegion !== 'us-west-2') return 'the function region is not the database\'s (us-west-2): ' + NB.SUPABASE_CONFIG.functionRegion;
    const want = NB.SUPABASE_CONFIG.url + '/functions/v1/hr-accrue?forceFunctionRegion=' + NB.SUPABASE_CONFIG.functionRegion;
    return urls[0] === want || 'accrue fetched ' + urls[0] + ', not ' + want;
  });

  await t('OUT-1', async () => {
    const device = memStore(), tab = memStore();
    const cfg = CFG.SESSION_CONFIG;
    for (const s of [device, tab]) { s.set(cfg.authKey, 'tok'); s.set('sb-ref-auth-token', 'tok'); s.set(cfg.authKey + '-code-verifier', 'v'); s.set('keep-me', '1'); }
    for (const k of cfg.retiredAuthKeys) device.set(k, 'old');
    tab.set(cfg.tabKey, 'tab-1');
    let signedOut = false;
    const client = { auth: { signOut: async () => { signedOut = true; }, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getSession: async () => ({ data: { session: null } }) } };
    const auth = AU.createAuth({ client, device, tab, redirectTo: 'https://x/' });
    const srv = fakeServer({ 0: env(1, said(2)), 1: env(1, said(2)) });
    const acc = new A.AccountSession({ auth: Object.assign(auth, { userId: () => UID }), server: srv, tab, channel: fakeHub().channel, timers });
    const c0 = (await acc.open(0)).session, c1 = (await acc.open(1)).session;
    await acc.signOut();
    const left = [...device.keys(), ...tab.keys()].filter((k) => k !== 'keep-me');
    if (left.length) return 'copies left after sign-out: ' + left.join(', ');
    if (device.get('keep-me') !== '1') return 'sign-out removed an unrelated key';
    if (acc.characters().length || c0.status !== 'closed' || c1.status !== 'closed' || c0.record) return 'characters stayed open';
    return signedOut || 'supabase signOut was not called';
  });
  /* Report #78: SIGNED OUT IS NOT ONLINE (2027-03-26-signout-presence.sql). The players-online count kept a signed-out account's idle
     heroes for 61 to 71 s, because nothing told the server its client was gone: both presences only aged out. */
  await t('OUT-2', async () => {
    const rig = (leave, tm) => {
      const order = [];
      const srv = fakeServer({ 0: env(1, said(2)), 1: env(1, said(2)) });
      const rpc = srv.rpc;
      let acc = null;
      srv.rpc = (name, args) => {
        if (name !== 'hr_presence_leave') return rpc(name, args);
        order.push('leave ' + JSON.stringify(args) + ' open=' + acc.characters().length);
        return leave();
      };
      const auth = { userId: () => UID, token: () => 'jwt', signOut: async () => { order.push('auth'); } };
      const social = { start() {}, setAway() {}, destroy() { order.push('poll-stopped'); } };
      acc = new A.AccountSession({ auth, server: srv, tab: memStore(), channel: fakeHub().channel, timers: tm || timers, social: () => social });
      return { acc, order };
    };
    /* told ONCE, with no argument (the server reads who asks from the token), after the poll has stopped (it would stamp the heroes
       again) and every hero has closed, and before the login is forgotten */
    const a = rig(async () => ({ ok: true, status: 200, body: { ok: true }, closed: false }));
    await a.acc.open(0); await a.acc.open(1);
    let heard = false;
    a.acc.subscribe((why) => { if (why === 'signed-out') heard = true; });
    await a.acc.signOut();
    const want = 'poll-stopped | leave {} open=0 | auth';
    if (a.order.join(' | ') !== want) return 'sign-out ran "' + a.order.join(' | ') + '", wanted "' + want + '"';
    if (!heard) return 'signed-out was not told after the leave';
    /* a refusal, a dead network, a rejection and a throw never hold the sign-out: the server's 75 s window is the fallback */
    for (const [what, leave] of [['refused', async () => ({ ok: false, status: 404, body: { code: 'PGRST202' }, closed: false, error: 'http_404' })],
      ['unreachable', async () => ({ ok: false, status: 0, error: 'network', closed: false })],
      ['rejected', () => Promise.reject(new Error('boom'))], ['thrown', () => { throw new Error('boom'); }]]) {
      const r = rig(leave);
      /* this rig's own clock never comes, so a leave that is not let go holds it for good: two seconds of the real one say so */
      try { await Promise.race([r.acc.signOut(), new Promise((ok) => setTimeout(ok, 2000))]); } catch (e) { return 'a ' + what + ' leave broke the sign-out: ' + (e && e.message); }
      if (r.order[r.order.length - 1] !== 'auth') return 'a ' + what + ' leave held the sign-out: ' + r.order.join(' | ');
    }
    /* an answer that never comes is waited for ONE bounded wait (no hero is open here, so it is the only timer this sign-out
       sets): long enough for a healthy answer, short enough that Sign Out still feels like a press */
    const due = [];
    const h = rig(() => new Promise(() => {}), { setTimer: (fn, ms) => { due.push({ fn, ms }); return due.length; }, clearTimer: () => {} });
    const out = h.acc.signOut();
    for (let k = 0; k < 6; k++) await new Promise((r) => setImmediate(r));
    if (h.order.includes('auth')) return 'the login was forgotten before the leave was given its time';
    const bound = due.filter((d) => d.ms >= 1000 && d.ms <= 5000);
    if (due.length !== 1 || bound.length !== 1) return 'an unanswered leave is bounded by [' + due.map((d) => d.ms).join(',') + '] ms, wanted one wait of 1 to 5 s';
    bound[0].fn();
    let stop = null;
    const done = await Promise.race([out.then(() => true), new Promise((r) => { stop = setTimeout(() => r(false), 500); })]);
    clearTimeout(stop);
    return (done && h.order[h.order.length - 1] === 'auth') || 'an unanswered leave held the sign-out past its bound: ' + h.order.join(' | ');
  });
  await t('TAB-1', () => {
    const tab = memStore(), other = memStore();
    const a = A.tabSessionId(tab), b = A.tabSessionId(tab), c = A.tabSessionId(other);
    return (a && a === b && a !== c) || 'tab ids: ' + [a, b, c].join(' ');
  });
  await t('COPY-1', async () => {
    const answers = [];
    const mk = (err) => ({ auth: { signUp: async () => ({ data: {}, error: err }), resetPasswordForEmail: async () => ({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getSession: async () => ({ data: {} }) } });
    for (const err of [null, { message: 'User already registered', status: 422 }, { code: 'user_already_exists', status: 422, message: 'refused' }]) {
      const au = AU.createAuth({ client: mk(err), device: memStore(), tab: memStore(), redirectTo: 'https://x/' });
      answers.push((await au.signUp('a@b.co', 'abcdefghij', 'abcdefghij')).message);
      answers.push((await au.requestReset('a@b.co')).message);
    }
    if (answers[0] !== answers[2] || answers[1] !== answers[3]) return 'the copy differs for an existing email (by message)';
    if (answers[0] !== answers[4] || answers[1] !== answers[5]) return 'the copy differs for an existing email (by code)';
    if (!/if you already have an account, sign in/i.test(answers[0])) return 'sign-up copy does not point an existing account to sign in';
    const all = Object.values(AU.AUTH_COPY).join(' ');
    return !/open beta|invite code/i.test(all) || 'retired copy (open beta / invite code) is back';
  });

  /* COPY-3 (playtest 2026-12-01): a sign-up the auth server answers with a session is signed in, never "check your email" */
  await t('COPY-3', async () => {
    const sess = { access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u1' } };
    const mk = (s) => ({ auth: { signUp: async () => ({ data: { user: { id: 'u1' }, session: s }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getSession: async () => ({ data: {} }) } });
    const on = await AU.createAuth({ client: mk(sess), device: memStore(), tab: memStore(), redirectTo: 'https://x/' }).signUp('a@b.co', 'abcdefghij', 'abcdefghij');
    if (!on.ok || !on.signedIn || /email/i.test(on.message)) return 'a signed-in sign-up reads ' + JSON.stringify(on);
    const off = await AU.createAuth({ client: mk(null), device: memStore(), tab: memStore(), redirectTo: 'https://x/' }).signUp('a@b.co', 'abcdefghij', 'abcdefghij');
    return (off.ok && !off.signedIn && off.message === AU.AUTH_COPY.signUpSent) || 'a sign-up with no session reads ' + JSON.stringify(off);
  });

  await t('COPY-2', async () => {
    const N = AR.PASSWORD_MIN_LENGTH, pw = 'x'.repeat(N), C = AU.AUTH_COPY;
    if (!Number.isSafeInteger(N) || N < 1) return 'no password minimum in src/data/account-rules.js';
    let called = 0;
    const mk = (err) => ({ auth: {
      signUp: async () => { called++; return { data: { user: null, session: null }, error: err }; },
      signInWithPassword: async () => ({ data: { session: null }, error: err }),
      updateUser: async () => ({ data: {}, error: err }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getSession: async () => ({ data: {} }) } });
    const rig = (err) => AU.createAuth({ client: mk(err), device: memStore(), tab: memStore(), redirectTo: 'https://x/' });
    /* A coded refusal carries a message no fallback reads, so only error.code can name it. */
    const weak = (reasons) => ({ name: 'AuthWeakPasswordError', code: 'weak_password', status: 422, reasons, message: 'refused' });
    const SIGN_UP = [
      ['weak_password, too short', weak(['length']), 'shortPassword'],
      ['weak_password, leaked', weak(['pwned']), 'leakedPassword'],
      ['user_already_exists', { code: 'user_already_exists', status: 422, message: 'refused' }, 'signUpSent'],
      ['email_exists', { code: 'email_exists', status: 422, message: 'refused' }, 'signUpSent'],
      ['email_address_invalid', { code: 'email_address_invalid', status: 400, message: 'refused' }, 'emailRefused'],
      ['over_email_send_rate_limit', { code: 'over_email_send_rate_limit', status: 400, message: 'refused' }, 'emailLimit'],
      ['no code, the email limit message', { status: 429, message: 'email rate limit exceeded' }, 'emailLimit'],
      ['over_request_rate_limit', { code: 'over_request_rate_limit', status: 400, message: 'refused' }, 'rateLimited'],
      ['the hook\'s daily limit for a connection', { status: 429, message: 'Too many accounts have been created from this connection today. Try again tomorrow, or ask for an invite.' }, 'signUpLimit'],
      ['the hook\'s last spot taken', { status: 403, message: 'All spots for new players are taken. Join the Discord to hear when more open.' }, 'signUpFull'],
      ['signup_disabled', { code: 'signup_disabled', status: 422, message: 'refused' }, 'signUpsClosed'],
      ['429 with no code', { status: 429, message: 'Too Many Requests' }, 'rateLimited'],
      ['no code, the length message', { status: 422, message: 'Password should be at least ' + N + ' characters.' }, 'shortPassword'],
      ['no code, the closed message', { status: 422, message: 'Signups not allowed for this instance' }, 'signUpsClosed'],
      ['an unknown code', { code: 'unexpected_failure', status: 500, message: 'refused' }, 'signUpFailed'],
      ['no code, an unknown message', { status: 400, message: 'refused' }, 'signUpFailed'],
    ];
    const generic = [], minute = [];
    for (const [name, err, key] of SIGN_UP) {
      const r = await rig(err).signUp('a@b.co', pw, pw);
      if (r.message !== C[key]) return 'sign-up ' + name + ' reads ' + JSON.stringify(r.message) + ', not ' + key;
      if (r.ok !== (key === 'signUpSent')) return 'sign-up ' + name + ' answers ok=' + r.ok;
      if (r.message === C.signUpFailed) generic.push(name);
      if (/in a minute/i.test(r.message)) minute.push(name);
    }
    if (generic.join() !== 'an unknown code,no code, an unknown message') return 'the generic line answers a known refusal: ' + generic.join(', ');
    if (minute.join() !== 'over_request_rate_limit,429 with no code') return '"in a minute" answers something else: ' + minute.join(', ');
    /* A RESET NOBODY ANSWERED IS SAID; ONE THE SERVER WOULD NOT MAIL IS NOT (outside audit 2026-12-25): only an address with an account is mailed, so that
       refusal reads like any other address */
    for (const [name, err, key] of [['with no network', { status: 0, message: 'Failed to fetch' }, 'network'], ['with the auth server down', { name: 'AuthRetryableFetchError', status: 503, message: '{}' }, 'network'],
      ['asked too often', { code: 'over_request_rate_limit', status: 429, message: 'refused' }, 'rateLimited'], ['over the email limit', { code: 'over_email_send_rate_limit', status: 429, message: 'email rate limit exceeded' }, 'resetSent']]) {
      const r = await AU.createAuth({ client: { auth: { ...mk(null).auth, resetPasswordForEmail: async () => ({ error: err }) } }, device: memStore(), tab: memStore(), redirectTo: 'https://x/' }).requestReset('a@b.co');
      if (r.message !== C[key] || r.ok !== (key === 'resetSent')) return 'a reset ' + name + ' answers ' + JSON.stringify(r) + ', not ' + key;
    }
    /* THE HOURLY EMAIL LIMIT SAYS AN HOUR, THE WAIT BETWEEN TWO EMAILS ITS OWN SECONDS (2026-12-18: one code for both, and both read "in a minute") */
    const SOON = 'For security purposes, you can only request this after 42 seconds.';
    if (!/Try again in an hour\.$/.test(C.emailLimit) || /minute|\bwe\b|[;—–]/i.test(C.emailLimit + C.emailSoon)) return 'the email limit words read ' + JSON.stringify([C.emailLimit, C.emailSoon]);
    for (const [said, err] of [['with its code', { code: 'over_email_send_rate_limit', status: 429, message: SOON }], ['with no code', { status: 429, message: SOON }]]) {
      const r = await rig(err).signUp('a@b.co', pw, pw);
      if (r.ok || r.message !== "It's too soon to send another email. Try again in 42 seconds.") return 'the wait between two emails ' + said + ' reads ' + JSON.stringify(r);
    }
    called = 0;
    const short = await rig(null).signUp('a@b.co', pw.slice(1), pw.slice(1));
    if (called || short.ok || short.message !== C.shortPassword) return 'a ' + (N - 1) + '-character password reached the auth server or read ' + JSON.stringify(short.message);
    if (!C.shortPassword.includes(String(N)) || !C.passwordRule.includes(String(N))) return 'the length words do not name ' + N;
    const SIGN_IN = [
      ['email_not_confirmed', { code: 'email_not_confirmed', status: 400, message: 'refused' }, 'notConfirmed'],
      ['invalid_credentials', { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' }, 'signInFailed'],
      ['over_request_rate_limit', { code: 'over_request_rate_limit', status: 429, message: 'refused' }, 'rateLimited'],
      ['an existing-email message', { status: 400, message: 'User already registered' }, 'signInFailed'],
      ['a sign-in server in trouble', { code: 'unexpected_failure', status: 500, message: 'Internal Server Error' }, 'network'],
      ['a gateway timeout', { name: 'AuthRetryableFetchError', status: 504, message: '{}' }, 'network'],
    ];
    for (const [name, err, key] of SIGN_IN) {
      const r = await rig(err).signIn('a@b.co', pw);
      if (r.ok || r.message !== C[key]) return 'sign-in ' + name + ' reads ' + JSON.stringify(r.message) + ', not ' + key;
      if (!!r.unconfirmed !== (key === 'notConfirmed')) return 'sign-in ' + name + ' offers a new link: ' + r.unconfirmed;
    }
    /* A dead confirmation link is not a circle (door panel 2026-11-04): a new one goes back to this page, and its answer tells no email apart. */
    const resent = [];
    const withResend = (err) => AU.createAuth({ client: { auth: { ...mk(null).auth, resend: async (x) => { resent.push(x); return { data: {}, error: err }; } } }, device: memStore(), tab: memStore(), redirectTo: 'https://x/' });
    const sent = await withResend(null).resendConfirmation('a@b.co');
    if (!sent.ok || sent.message !== C.linkSent || resent.length !== 1 || resent[0].type !== 'signup' || resent[0].email !== 'a@b.co' || resent[0].options.emailRedirectTo !== 'https://x/') return 'a new link reads ' + JSON.stringify([sent, resent]);
    const full = await withResend({ code: 'over_email_send_rate_limit', status: 429, message: 'email rate limit exceeded' }).resendConfirmation('a@b.co');
    if (full.ok || full.message !== C.emailLimit || full.wait) return 'a new link over the hourly limit reads ' + JSON.stringify(full);
    const soon = await withResend({ code: 'over_email_send_rate_limit', status: 429, message: SOON }).resendConfirmation('a@b.co');
    if (soon.ok || soon.wait !== 42 || !/in 42 seconds\.$/.test(soon.message)) return 'a new link asked too soon reads ' + JSON.stringify(soon);
    if ((await withResend({ code: 'unexpected_failure', status: 400, message: 'refused' }).resendConfirmation('a@b.co')).message !== C.linkSent) return 'a refused new link tells the emails apart';
    if ((await withResend(null).resendConfirmation('nope')).message !== C.badEmail) return 'a new link to no address was asked for';
    const NEW_PW = [
      ['weak_password, too short', weak(['length']), 'shortPassword'],
      ['weak_password, leaked', weak(['pwned']), 'leakedPassword'],
      ['same_password', { code: 'same_password', status: 422, message: 'refused' }, 'samePassword'],
      ['an unknown code', { code: 'session_expired', status: 401, message: 'refused' }, 'passwordFailed'],
      ['a sign-in server in trouble', { code: 'unexpected_failure', status: 500, message: 'Internal Server Error' }, 'network'],
    ];
    for (const [name, err, key] of NEW_PW) {
      const r = await rig(err).setNewPassword(pw, pw);
      if (r.ok || r.message !== C[key]) return 'new password ' + name + ' reads ' + JSON.stringify(r.message) + ', not ' + key;
    }
    /* The forms: the rule under the Password field before any press, at the one minimum. */
    const el = () => ({ textContent: '', disabled: false, classList: { toggle() {} }, addEventListener() {}, focus() {}, querySelector: () => el(), querySelectorAll: () => [], elements: { namedItem: () => null } });
    const screen = (mode) => { let html = ''; SI.renderAuthScreen({ set innerHTML(v) { html = v; }, querySelector: () => el() }, {}, mode, {}); return html; };
    const rule = '<p class="auth-lead" id="auth-password-rule">' + C.passwordRule + '</p>';
    for (const mode of ['create', 'set-password']) {
      const h = screen(mode);
      const at = h.indexOf('name="password"');
      if (at < 0 || h.indexOf(rule) < at || h.indexOf(rule) > h.indexOf('name="confirm"')) return 'the ' + mode + ' form does not say the rule under the Password field';
      if (!h.includes('aria-describedby="auth-password-rule"')) return 'the ' + mode + ' password field is not described by its rule';
      if ((h.match(new RegExp('minlength="' + N + '"', 'g')) || []).length !== 2) return 'the ' + mode + ' form does not hold both fields at minlength ' + N;
    }
    return !screen('sign-in').includes('auth-password-rule') || 'the sign-in form says the new-password rule';
  });

  /* THE TOKEN (TOK-*): the real createAuth over a fake supabase-js auth, the real server link over a fake fetch. */
  const T0 = 1_800_000_000_000;
  const sess = (tok, expMs) => ({ access_token: tok, refresh_token: 'r-' + tok, expires_at: Math.floor(expMs / 1000), user: { id: UID, email: 'qa@x.co' } });
  const tokenRig = (o = {}) => {
    const clock = { t: T0 };
    let stored = o.start || sess('A', T0 + 3600e3);
    const n = { get: 0, refresh: 0 };
    const doc = { visibilityState: 'visible', fns: [], addEventListener(ev, fn) { if (ev === 'visibilitychange') this.fns.push(fn); },
      wake() { this.visibilityState = 'visible'; for (const f of this.fns) f(); } };
    const client = { auth: {
      getSession: async () => { n.get++; return { data: { session: stored } }; },
      refreshSession: async () => {
        n.refresh++;
        await new Promise((r) => setImmediate(r));
        if (o.refuse) return { data: { session: null, user: null }, error: { name: 'AuthApiError', status: 400, message: 'Invalid Refresh Token: Already Used' } };
        stored = sess('B', clock.t + 3600e3);
        return { data: { session: stored }, error: null };
      },
      signOut: async () => {}, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };
    const auth = AU.createAuth({ client, device: memStore(), tab: memStore(), redirectTo: 'https://x/', doc, now: () => clock.t });
    const sent = [];
    const fetch = async (url, init) => {
      const tok = init.headers.Authorization.slice(7);
      sent.push(tok);
      const dead = (o.dead || ['A']).includes(tok) && (o.reject401 || tok !== 'B');
      return { ok: !dead, status: dead ? 401 : 200, json: async () => (dead ? { code: 'UNAUTHORIZED' } : { ok: true, accrued: true, version: 1, state: { gold: 1 } }) };
    };
    const server = S.createServerLink({ url: 'https://p', publishableKey: 'sb_publishable_test', token: auth.freshToken, renew: auth.renewToken, fetch });
    const heard = [];
    auth.onChange((ev) => heard.push(ev));
    return { clock, auth, server, sent, n, doc, heard };
  };

  await t('TOK-1', async () => {
    const r = tokenRig({ start: sess('A', T0 + 3600e3) });
    await r.auth.refresh();
    r.clock.t = T0 + 3600e3 - 30e3;   // 30 s left: inside the margin
    const ans = await r.server.accrue({ slot: 0 });
    if (r.sent.join() !== 'B') return 'the call sent ' + JSON.stringify(r.sent) + ', not the refreshed token alone';
    return (ans.ok && r.n.refresh === 1) || 'the stale token was not refreshed exactly once before the call (' + r.n.refresh + ')';
  });
  await t('TOK-2', async () => {
    const r = tokenRig();
    await r.auth.refresh();
    const ans = await r.server.rpc('hr_load', { p_slot: 0 });
    if (r.sent.join() !== 'A,B' || !ans.ok) return 'a 401 was not renewed and retried once: sent ' + JSON.stringify(r.sent);
    if (r.n.refresh !== 1) return 'a 401 refreshed ' + r.n.refresh + ' times';
    const r2 = tokenRig({ dead: ['A', 'B'], reject401: true });
    await r2.auth.refresh();
    const a2 = await r2.server.accrue({ slot: 0 });
    return (r2.sent.length === 2 && a2.status === 401) || 'a 401 on the retry was retried again: sent ' + JSON.stringify(r2.sent);
  });
  await t('TOK-3', async () => {
    const r = tokenRig({ refuse: true });
    await r.auth.refresh();
    await r.server.accrue({ slot: 0 });   // 401 → refresh refused
    for (let i = 0; i < 10; i++) await r.server.accrue({ slot: 0 });
    if (r.sent.length !== 1) return 'a dead session sent ' + r.sent.length + ' calls';
    if (r.heard.filter((e) => e === 'expired').length !== 1) return 'the app heard expired ' + r.heard.filter((e) => e === 'expired').length + ' times';
    if (r.auth.token() !== null) return 'the dead token is still held';
    const s = tokenRig({ refuse: true, start: sess('A', T0 + 10e3) });
    await s.auth.refresh();
    for (let i = 0; i < 10; i++) await s.server.accrue({ slot: 0 });
    return (s.sent.length === 0 && s.n.refresh === 1 && s.heard.join() === 'expired') || 'a refused pre-call refresh still sent ' + s.sent.length + ' calls / refreshed ' + s.n.refresh + ' times';
  });
  await t('TOK-4', async () => {
    const r = tokenRig({ start: sess('A', T0 + 20e3) });
    await r.auth.refresh();
    const a = new C.CharacterSession({ slot: 0, uid: UID, server: r.server, ...timers });
    const b = new C.CharacterSession({ slot: 1, uid: UID, server: r.server, ...timers });
    await Promise.all([a.load(), b.load()]);
    if (r.n.refresh !== 1) return 'two characters refreshed ' + r.n.refresh + ' times';
    return (r.sent.length === 2 && r.sent.every((x) => x === 'B')) || 'the two characters did not both carry the one refreshed token: ' + JSON.stringify(r.sent);
  });
  await t('TOK-5', async () => {
    const r = tokenRig({ start: sess('A', T0 + 3600e3) });
    await r.auth.refresh();
    r.doc.visibilityState = 'hidden';
    r.clock.t = T0 + 5 * 3600e3;          // hidden for hours: supabase-js refreshed nothing
    r.doc.wake();
    await new Promise((res) => setImmediate(res)); await new Promise((res) => setImmediate(res));
    if (r.n.refresh !== 1 || r.auth.token() !== 'B') return 'waking the tab did not refresh the token (' + r.n.refresh + ', ' + r.auth.token() + ')';
    await r.server.accrue({ slot: 0 });
    return (r.sent.join() === 'B' && r.n.refresh === 1) || 'the call after waking sent ' + JSON.stringify(r.sent);
  });
  await t('TOK-6', async () => {
    /* supabase-js with its lock held by someone else: getSession and refreshSession never answer */
    let asked = 0;
    const held = { auth: { getSession: () => { asked++; return new Promise(() => {}); }, refreshSession: () => new Promise(() => {}),
      signOut: async () => {}, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };
    const boot = async (stored) => {
      const device = memStore();
      device.set(CFG.SESSION_CONFIG.authKey, JSON.stringify(stored));
      const auth = AU.createAuth({ client: held, device, tab: memStore(), redirectTo: 'https://x/', now: () => T0 });
      const how = await Promise.race([auth.refresh().then(() => 'read'), new Promise((r) => setTimeout(() => r('waited'), 150))]);
      return { how, auth };
    };
    const fresh = await boot(sess('A', T0 + 3600e3));
    if (fresh.how !== 'read' || fresh.auth.userId() !== UID || fresh.auth.token() !== 'A' || asked !== 0)
      return `with a lasting stored session the boot read ${fresh.how} behind the held lock (user ${fresh.auth.userId()}, getSession asked ${asked})`;
    const stale = await boot(sess('A', T0 + 10e3));   // inside the margin: supabase-js refreshes it, behind its lock
    return (stale.how === 'waited' && asked === 1 && stale.auth.token() === null) || `a stale stored session was used without supabase-js (${stale.how}, asked ${asked}, token ${stale.auth.token()})`;
  });
  await t('TOK-7', async () => {
    const rig = (thrown) => {
      const heard = [];
      const auth = AU.createAuth({ client: { auth: { getSession: async () => ({ data: { session: sess('A', T0 + 3600e3) } }), refreshSession: async () => { throw thrown; },
        signOut: async () => {}, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }, device: memStore(), tab: memStore(), redirectTo: 'https://x/', now: () => T0 });
      auth.onChange((ev) => heard.push(ev));
      return { auth, heard };
    };
    const stuck = rig(Object.assign(new Error('Lock "lock:hr-auth" was released because another request stole it'), { isAcquireTimeout: true }));
    await stuck.auth.refresh();
    const got = await stuck.auth.renewToken('A');
    if (got !== null || stuck.heard.includes('expired') || stuck.auth.userId() !== UID) return 'a lock that failed ended the session: ' + JSON.stringify([got, stuck.heard, stuck.auth.userId()]);
    const refused = rig(Object.assign(new Error('Invalid Refresh Token'), { __isAuthError: true, status: 400 }));
    await refused.auth.refresh();
    await refused.auth.renewToken('A');
    return (refused.heard.join() === 'expired' && refused.auth.userId() === null) || 'an auth error the server threw did not end the session: ' + JSON.stringify(refused.heard);
  });
  await t('TOK-8', async () => {
    /* supabase-js 2.103 over an expired stored login: the network down answers no session and a retryable error and keeps the login;
       the auth server's refusal answers no session and forgets it (both measured on the vendored build, audit 2026-12-17 client #1) */
    const rig = (answer) => {
      const device = memStore();
      device.set(CFG.SESSION_CONFIG.authKey, JSON.stringify(sess('A', T0 - 60e3)));
      const client = { auth: { getSession: async () => answer(device), refreshSession: async () => ({ data: { session: null }, error: null }),
        signOut: async () => {}, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };
      return AU.createAuth({ client, device, tab: memStore(), redirectTo: 'https://x/', now: () => T0 });
    };
    const down = rig(() => ({ data: { session: null }, error: Object.assign(new Error('Failed to fetch'), { name: 'AuthRetryableFetchError', status: 0 }) }));
    await down.refresh();
    if (down.userId() !== null || down.unreachable() !== true || down.hasStoredLogin() !== true)
      return 'a kept login the auth server could not renew reads as signed out: ' + JSON.stringify([down.userId(), down.unreachable(), down.hasStoredLogin()]);
    const thrown = rig(() => { throw new TypeError('Failed to fetch'); });
    await thrown.refresh();
    if (thrown.unreachable() !== true) return 'a fetch that threw over a kept login reads as signed out';
    const refused = rig((device) => { device.remove(CFG.SESSION_CONFIG.authKey); return { data: { session: null }, error: Object.assign(new Error('Invalid Refresh Token'), { name: 'AuthApiError', status: 400 }) }; });
    await refused.refresh();
    if (refused.unreachable() !== false || refused.hasStoredLogin() !== false) return 'a login the auth server refused still reads as out of reach';
    const fresh = rig(() => ({ data: { session: null }, error: null }));
    await fresh.refresh();
    return fresh.unreachable() === false || 'no session and no error read as out of reach';
  });

  /* ── THE LEVEL IS THE SERVER'S (lane/c-level-from-server) ─────────────────────────────────────────────────
     2026-11-10: the Level curve was re-fitted on the server and the browser, a release behind, printed "Lv 20" for a
     hero the server fought as Level 19. hr_state_of states the Level itself (`level` = hr_level_block: xp, level, into,
     need) and the client reads only that. Every case below hands the client an envelope whose `level` block DISAGREES
     with this build's curve for the same Level XP, so a Level worked out in the browser is the wrong answer. */
  const iron = Object.entries(ITEMS).find(([, it]) => it.reqSkill === LEVEL_REQ && it.reqLv >= 10);
  const NEED_LV = iron[1].reqLv;
  /* The XP this build's curve calls NEED_LV + 1; the server (another curve) says NEED_LV - 1, 40 XP into a 9,000 XP Level. */
  const SRV_XP = XP.charXpForLevel(NEED_LV + 1) + 3;
  const srvLevel = (level, xp = SRV_XP) => ({ xp, level, into: 40, need: 9000 });
  const lvEnv = (version, level, extra) => env(version, Object.assign({ name: 'Tester', now: '2026-11-10T12:00:00Z',
    state: { gold: 1, gold_v: 1, level_xp: SRV_XP, hp: 50, max_hp: 60 }, level: srvLevel(level), vitals: { max_hp: 60, max_mana: 30 },
    skills: {}, inventory: {}, equipment: {} }, extra || {}));
  const asCs = (body) => ({ slot: 0, read: (k) => body[k], record: { residue: {} } });
  await t('LVL-1', () => {
    if (XP.charLevelFromXp(SRV_XP) === NEED_LV - 1) return 'HARNESS: this build\'s curve agrees with the server\'s block, so the case proves nothing';
    const cs = asCs(lvEnv(1, NEED_LV - 1));
    const lv = CS.levelOf(cs);
    if (JSON.stringify(lv) !== JSON.stringify({ xp: SRV_XP, level: NEED_LV - 1, into: 40, need: 9000 })) return 'levelOf reads ' + JSON.stringify(lv) + ', the server said ' + JSON.stringify(srvLevel(NEED_LV - 1));
    /* the HUD medallion and its XP ring, the Character sheet's "40 / 9,000 XP to Level N", the party panel's own seat, the bag's hero line */
    const v = CS.heroVitalsOf(cs);
    if (v.level !== NEED_LV - 1 || v.into !== 40 || v.need !== 9000 || Math.abs(v.xpPct - 40 / 9000) > 1e-12) return 'heroVitalsOf reads ' + JSON.stringify([v.level, v.into, v.need, v.xpPct]);
    /* the Characters screen and the hero strip's rows (one hr_load answer each) */
    const row = RO.heroOf(lvEnv(1, NEED_LV - 1));
    if (row.level !== NEED_LV - 1) return 'the roster says Level ' + row.level + ', the server ' + (NEED_LV - 1);
    /* A GATE READS THE SERVER'S LEVEL: this build's curve would call the hero NEED_LV + 1 and offer a press the server refuses */
    const block = GG.wearBlock(cs, iron[0]);
    if (!block || !block.includes(String(NEED_LV))) return 'the gear gate lets a Level ' + (NEED_LV - 1) + ' hero put on ' + iron[0] + ' (needs ' + NEED_LV + '): ' + JSON.stringify(block);
    if (GG.wearBlock(asCs(lvEnv(1, NEED_LV)), iron[0]) !== '') return 'the gear gate refuses a hero the server says is Level ' + NEED_LV;
    return true;
  });
  await t('LVL-2', () => {
    /* NO BLOCK, NO LEVEL: never this build's curve over state.level_xp, on any reader (a missing or broken block draws nothing) */
    const bare = lvEnv(1, 5); delete bare.level;
    for (const [what, body] of [['no level block', bare], ['a block with no Level', lvEnv(1, 0)], ['a Level that is not a number', lvEnv(1, '19')],
      ['a block with no XP across the Level', Object.assign(lvEnv(1, 5), { level: { xp: SRV_XP, level: 5, into: 0, need: 0 } })],
      ['a block that is a list', Object.assign(lvEnv(1, 5), { level: [5] })]]) {
      const cs = asCs(body);
      const v = CS.heroVitalsOf(cs);
      if (CS.levelOf(cs) !== null || v.level !== null || v.into !== null || v.need !== null || v.xpPct !== null) return what + ': a Level was drawn anyway: ' + JSON.stringify([CS.levelOf(cs), v.level]);
      if (RO.heroOf(body).level !== null) return what + ': the roster drew Level ' + RO.heroOf(body).level;
      /* the rest of the hero still reads: the server's HP is not held back by a missing Level */
      if (v.hp !== 50 || v.hpMax !== 60) return what + ': the hero\'s HP went with the Level: ' + JSON.stringify([v.hp, v.hpMax]);
    }
    /* QA pass 4: a death took a Level and the max fell under the HP (303/292): HP reads at most the server's max */
    const over = CS.heroVitalsOf(asCs(Object.assign(lvEnv(1, 5), { state: { gold: 1, gold_v: 1, level_xp: SRV_XP, hp: 303, max_hp: 292 } })));
    if (over.hp !== 292 || over.hpMax !== 292) return 'HP over its max reads ' + JSON.stringify([over.hp, over.hpMax]);
    return true;
  });
  await t('LVL-3', async () => {
    /* A HUNT ON SCREEN: the load says Level N-1; the settle's pushed frame (the whole character) says N. The Level XP is the
       same in both, so nothing the browser could work out of it moves: only the server's block does. */
    const hunt = { session_id: 'sess-lv', hunt_id: 'mill_cellar', ended: false, session: {}, hero: {}, pose: { units: [] } };
    const srv = fakeServer({ 0: lvEnv(1, NEED_LV - 1, { hunt }) });
    const hub = fakeHub();
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, ...timers });
    await cs.load(); cs.connect();
    if ((CS.levelOf(cs) || {}).level !== NEED_LV - 1) return 'the hunting hero\'s first read says Level ' + JSON.stringify(CS.levelOf(cs));
    hub.send(C.frameTopic(UID, 0), { t: 'state', frame: 2, env: lvEnv(2, NEED_LV, { hunt }) });
    if (cs.record.version !== 2) return 'HARNESS: the frame was refused: ' + cs.lastVerdict;
    const up = CS.heroVitalsOf(cs);
    if (up.level !== NEED_LV) return 'after the frame the hunting hero reads Level ' + up.level + ', the server said ' + NEED_LV;
    return GG.wearBlock(cs, iron[0]) === '' || 'the gate still refuses the Level the frame brought: ' + GG.wearBlock(cs, iron[0]);
  });
  await t('LVL-4', async () => {
    /* THE BROWSER CLOSED: a hunt stamped at the server's Level N-1, the page gone, the hunt run on by the server. A new page's
       first read, two hours on, says Level N+2: the return line names the two Levels the SERVER said, and the hero reads N+2. */
    const T0 = Date.parse('2026-11-10T12:00:00Z'), H2 = 2 * 3600 * 1000;
    const hunt = { session_id: 'sess-away', hunt_id: 'mill_cellar', ended: false, session: {}, hero: {}, pose: { units: [] } };
    const before = new C.CharacterSession({ slot: 0, uid: UID, server: fakeServer({ 0: lvEnv(1, NEED_LV - 1, { hunt }) }), channel: fakeHub().channel, ...timers });
    await before.load();
    const writes = [];
    const stamping = { slot: 0, record: before.record, read: (k) => before.read(k), serverNow: () => T0, setResidue: (f, v) => { writes.push([f, v]); return true; } };
    if (AWAY.stampAway(stamping) !== true || writes.length !== 1 || writes[0][1].lv !== NEED_LV - 1 || writes[0][1].xp !== SRV_XP) return 'the stamp did not keep the server\'s Level: ' + JSON.stringify(writes);
    /* the reopened browser: a new session, the residue the server kept, the hunt still running */
    const laterXp = SRV_XP + 5000;
    const back = lvEnv(9, NEED_LV + 2, { hunt, now: new Date(T0 + H2).toISOString(), client_state: { awaySeen: writes[0][1] },
      state: { gold: 1, gold_v: 1, level_xp: laterXp, hp: 50, max_hp: 60 } });
    back.level = srvLevel(NEED_LV + 2, laterXp);
    const after = new C.CharacterSession({ slot: 0, uid: UID, server: fakeServer({ 0: back }), channel: fakeHub().channel, ...timers });
    await after.load();
    if ((CS.levelOf(after) || {}).level !== NEED_LV + 2) return 'the first read back says Level ' + JSON.stringify(CS.levelOf(after));
    const line = AWAY.awayRecapOf({ slot: 0, record: after.record, read: (k) => after.read(k), serverNow: () => T0 + H2 });
    const want = 'Level ' + (NEED_LV - 1) + ' to ' + (NEED_LV + 2);
    return (!!line && line.text.includes(want) && line.text.includes('+5,000 Level XP')) || 'the return line does not say "' + want + '": ' + JSON.stringify(line && line.text);
  });

  /* ── A SKILL'S BAR IS THE SERVER'S (lane/c-skills-from-server) ─────────────────────────────────────────────
     The skill ledgers (the Character window's combat skills, Gathering and crafting, the work head) drew each bar, its fill,
     "N XP to L+1" and "Mastered" off this build's copy of the skill curves (src/core/xp.js), the Level's 2026-11-10 class.
     hr_state_of states each skill's two marks itself (`skill_levels` = hr_skill_block: xp, level, into, need), and every case
     below hands the client a cell that DISAGREES with this build's curve for the same XP: a bar worked out here is wrong. */
  const SK_XP = XP.skillXpForLevel('mining', 40) + 7;            // this build's curve: Mining 40, 7 XP into it
  const srvSkill = (level, into, need, xp = SK_XP) => ({ xp, level, into, need });
  /* one ledger entry's parts as paint.js writes them (fill and pending segment widths, the meter, the words) */
  const fakeBar = () => {
    const node = () => {
      const st = new Map(), at = new Map(), cl = new Set();
      return { textContent: '', style: { getPropertyValue: (k) => st.get(k) || '', setProperty: (k, v) => st.set(k, v), removeProperty: (k) => st.delete(k) },
        classList: { contains: (c) => cl.has(c), toggle: (c, on) => (on ? cl.add(c) : cl.delete(c)) },
        hasAttribute: (k) => at.has(k), getAttribute: (k) => (at.has(k) ? at.get(k) : null), setAttribute: (k, v) => at.set(k, String(v)), removeAttribute: (k) => at.delete(k) };
    };
    const p = { '.hw-skill-fill': node(), '.hw-skill-ahead': node(), '.hw-skill-bar': node(), '.hw-skill-xp': node() };
    const el = { querySelector: (s) => p[s] || null };
    el.read = () => ({ fill: p['.hw-skill-fill'].style.getPropertyValue('width'), segAt: p['.hw-skill-ahead'].style.getPropertyValue('left'),
      seg: p['.hw-skill-ahead'].style.getPropertyValue('width'), now: p['.hw-skill-bar'].getAttribute('aria-valuenow'),
      words: p['.hw-skill-xp'].textContent, ahead: p['.hw-skill-xp'].classList.contains('is-ahead') });
    return el;
  };
  const skEnv = (version, mining, extra) => env(version, Object.assign({ skills: { mining: { xp: mining.xp, level: mining.level } },
    skill_levels: { mining } }, extra || {}));
  await t('SKL-1', () => {
    if (XP.skillLevelFromXp('mining', SK_XP) === 31) return 'HARNESS: this build\'s curve agrees with the server\'s cell, so the case proves nothing';
    /* the server: Mining 31, 250 of 1,000 XP into it (this build's curve would say 40, 7 XP in) */
    const sl = I.skillLevelsOf(asCs(skEnv(1, srvSkill(31, 250, 1000))));
    if (!sl || JSON.stringify(sl.mining) !== JSON.stringify(srvSkill(31, 250, 1000))) return 'skillLevelsOf reads ' + JSON.stringify(sl);
    const el = fakeBar();
    SW.patchSkillProgress(el, sl.mining, 0);
    let got = el.read();
    if (got.fill !== '25%' || got.now !== '25' || got.words !== '750 XP to 32' || got.seg !== '0%' || got.ahead)
      return 'the Mining bar draws ' + JSON.stringify(got) + ', the server said 250 of 1,000 XP into level 31';
    /* a pending XP part (the hunt analyzer's) is drawn after the fill, against the SERVER's marks, and stops at its level */
    SW.patchSkillProgress(el, sl.mining, 100);
    got = el.read();
    if (got.fill !== '25%' || got.segAt !== '25%' || got.seg !== '10%' || got.words !== '650 XP to 32' || !got.ahead) return 'with 100 XP pending the bar draws ' + JSON.stringify(got);
    SW.patchSkillProgress(el, sl.mining, 5000);
    got = el.read();
    if (got.seg !== '75%' || got.words !== '0 XP to 32') return 'pending XP past the level runs the bar on: ' + JSON.stringify(got);
    /* "Mastered" is the server's word (no XP across the level), never this build's cap: Cooking 99 with none across reads
       Mastered and takes no pending XP; a skill the server takes on past 99 (its curve, not this build's) is not Mastered */
    const top = fakeBar();
    SW.patchSkillProgress(top, srvSkill(99, 5, 0, XP.skillXpForLevel('cooking', 99) + 5), 300);
    got = top.read();
    if (got.fill !== '100%' || got.words !== 'Mastered' || got.seg !== '0%' || got.ahead) return 'a skill at its last level draws ' + JSON.stringify(got);
    const past = fakeBar();
    SW.patchSkillProgress(past, srvSkill(99, 10, 500, XP.skillXpForLevel('cooking', 99) + 10), 0);
    got = past.read();
    return (got.fill !== '2%' || got.words !== '490 XP to 100') ? 'a level the server goes on past draws ' + JSON.stringify(got) : true;
  });
  await t('SKL-2', async () => {
    /* NO SECTION, NO BAR; A BROKEN CELL, NO BAR FOR THAT SKILL: never this build's curve over `skills` (whose level the gates
       still read) */
    const bare = skEnv(1, srvSkill(31, 250, 1000)); delete bare.skill_levels;
    if (I.skillLevelsOf(asCs(bare)) !== null) return 'with no skill_levels section the ledger reads ' + JSON.stringify(I.skillLevelsOf(asCs(bare)));
    if ((I.skillsOf(asCs(bare)) || {}).mining.level !== 31) return 'HARNESS: the gates lost the skills key';
    for (const [what, cell] of [['no level', { xp: SK_XP, into: 1, need: 9 }], ['a level that is not a number', srvSkill('31', 250, 1000)],
      ['XP into the level past the XP across it', srvSkill(31, 1000, 1000)], ['no XP across a level that has a next', srvSkill(31, 250, null)],
      ['negative XP into it', srvSkill(31, -1, 1000)], ['a cell that is a list', [31, 250, 1000]]]) {
      const sl = I.skillLevelsOf(asCs(skEnv(1, cell)));
      if (!sl || sl.mining !== undefined) return what + ': the cell was drawn anyway: ' + JSON.stringify(sl);
    }
    /* A HUNT OR A JOB ON SCREEN: the pushed frame (the whole character) brings the next level's marks, the XP the same in both */
    const srv = fakeServer({ 0: skEnv(1, srvSkill(31, 999, 1000)) });
    const hub = fakeHub();
    const cs = new C.CharacterSession({ slot: 0, uid: UID, server: srv, channel: hub.channel, ...timers });
    await cs.load(); cs.connect();
    if ((I.skillLevelsOf(cs) || {}).mining.into !== 999) return 'the first read draws ' + JSON.stringify(I.skillLevelsOf(cs));
    hub.send(C.frameTopic(UID, 0), { t: 'state', frame: 2, env: skEnv(2, srvSkill(32, 0, 1100)) });
    if (cs.record.version !== 2) return 'HARNESS: the frame was refused: ' + cs.lastVerdict;
    const el = fakeBar();
    SW.patchSkillProgress(el, I.skillLevelsOf(cs).mining, 0);
    return el.read().words === '1,100 XP to 33' || 'after the frame the bar says ' + JSON.stringify(el.read());
  });
  /* ── THE SERVER'S WATCHED MARK (1060-watched-stamp.sql, AR-6 follow-up) ──────────────────────────────────────────────────
     The `watched` section rides the envelope like every section: REPLACED by each one (an envelope without it, or with null, drops
     it: the browser never keeps a server number the server stopped saying), read by watchedOf in the page's stamp shape, every
     field the server's or dropped. The away card judges a return from the later of the page's stamp and this mark (shell-core R3w). */
  await t('WATCH-1', () => {
    const T0 = 1_800_000_000_000;
    const mark = { s: 's-1', at: T0, xp: 9000, lv: 7, h: 'meadowbrook_thicket', gold: 120, sp: 30, kills: 44, k: 'melee', sx: 500, sl: 3 };
    const csOf = (rec) => ({ slot: 0, read: (k) => rec.data[k], record: { residue: {} } });
    const a = E.applyEnvelope(null, env(1, { watched: { ...mark, extra: 'x', kills: -2, h: 'Bad Hunt' } })).record;
    const got = HS.watchedOf(csOf(a));
    const want = { s: 's-1', at: T0, xp: 9000, lv: 7, gold: 120, sp: 30, k: 'melee', sx: 500, sl: 3 };
    if (JSON.stringify(got) !== JSON.stringify(want)) return 'watchedOf reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want) + ' (unknown and malformed fields dropped)';
    const b = E.applyEnvelope(a, env(2, { watched: null })).record;
    if (HS.watchedOf(csOf(b)) !== null) return 'a later envelope that says no mark kept the old one: ' + JSON.stringify(HS.watchedOf(csOf(b)));
    const c = E.applyEnvelope(a, env(2, {})).record;
    if (HS.watchedOf(csOf(c)) !== null) return 'a later envelope without the section kept the old mark (merged, not replaced)';
    for (const bad of [{ ...mark, at: 1.5 }, { ...mark, s: 7 }, { ...mark, xp: -1 }, { ...mark, xp: '9000' }, [mark]]) {
      if (HS.watchedOf(csOf(E.applyEnvelope(null, env(1, { watched: bad })).record)) !== null) return 'a malformed mark reads as one: ' + JSON.stringify(bad);
    }
    return true;
  });
  await t('LOOK-1', () => {
    /* QA9 #1: one account, four heroes in one party, in town. No seat stands in the world, so every seat's `unit` and the party's `self` are
       null; a unit match took the first town seat's look for the hero you play. Each seat wears its own outfit here; the viewed one is seat 3. */
    const csOf = (party) => { const rec = E.applyEnvelope(null, env(1, { party })).record; return { slot: 0, read: (k) => rec.data[k], record: { residue: {} } }; };
    const seat = (s, name, outfit, unit) => ({ unit, seat: s, hunting: unit !== null, name, level: 5, weapon: null, outfit: { id: outfit, colors: {} } });
    const party = (units, selfSeat) => ({ id: 'p-1', leader: units[0], self: units[selfSeat], leader_seat: 0, self_seat: selfSeat, members: [
      seat(0, 'Bramwell', 'berserker', units[0]), seat(1, 'Tessaly', 'knight', units[1]), seat(2, 'Mirelle', 'druid', units[2]), seat(3, 'Corwin', 'ranger', units[3])] });
    const cases = [
      ['all four in town (the reload)', [null, null, null, null]],
      ['two hunting, two in town (the second sighting)', [11, 12, null, null]],
      ['all four hunting (the hunt viewed)', [11, 12, 13, 14]],
    ];
    for (const [why, units] of cases) {
      const cs = csOf(party(units, 3));
      const look = LOOK.heroSprite(cs), me = HS.selfMemberOf(HS.partyOf(cs));
      if (look !== 'outfit_ranger' || !me || me.name !== 'Corwin') return why + ': Corwin (seat 3) is drawn in ' + look + ' and read as ' + (me && me.name);
    }
    /* no seat of its own named: no party look at all (the role or the knight's), never the first seat's */
    const none = csOf(Object.assign(party([null, null, null, null], 3), { self_seat: null }));
    if (HS.selfMemberOf(HS.partyOf(none)) !== null || LOOK.heroSprite(none) !== 'outfit_knight') return 'a party with no self seat lent the hero ' + LOOK.heroSprite(none);
    return true;
  });
  await t('REST-1', () => {
    const AT = Date.parse('2026-12-02T12:00:00Z'), H = 3600000;
    const of = (stamina, now) => ({ read: (k) => (k === 'stamina' ? stamina : undefined), serverNow: () => now });
    const s = { ms: 5.25 * H, at: '2026-12-02T12:00:00Z', max_ms: 12 * H, hunting: false };
    const shown = (st, now) => { const r = M.HS.staminaOf(of(st, now)); return [r.msLeft / H, r.shownMs / H]; };
    const cases = [
      ['as it was read', shown(s, AT), [5.25, 5.25]],
      ['in town 51 min on (5:15h to 6:06h)', shown(s, AT + 51 * 60000), [5.25, 5.25 + 51 / 60]],
      ['rested to the cap', shown(s, AT + 20 * H), [5.25, 12]],
      ['over the cap, bought: rest takes nothing', shown(Object.assign({}, s, { ms: 13 * H }), AT + H), [13, 13]],
      ['in a hunt it spends', shown(Object.assign({}, s, { hunting: true }), AT + H), [5.25, 4.25]],
      ['in a hunt, to nothing', shown(Object.assign({}, s, { hunting: true }), AT + 9 * H), [5.25, 0]],
      ['no server clock yet', shown(s, null), [5.25, 5.25]],
    ];
    for (const [why, got, want] of cases) if (JSON.stringify(got) !== JSON.stringify(want)) return why + ': ' + JSON.stringify(got) + ', want ' + JSON.stringify(want);
    const row = M.PS.vitalsOf(of(s, AT + 51 * 60000)).staminaMs;
    return row === 5.25 * H + 51 * 60000 || 'All characters\' row says ' + row / H;
  });
  await t('LVL-0', () => {
    /* THE CLASS, HELD SHUT: outside the engine (src/core) and its data, no module takes a level curve from src/core/xp.js or reads
       `level_xp`. A Level a window needs comes from character-sections.js levelOf; a skill's level from the envelope's `skills`,
       its bar from `skill_levels` (item-sections.js skillLevelsOf). CURVE_USE lists each exception, with the names it may take and why. */
    const found = {}, xpReads = [];
    const walk = (dir) => { for (const e of readdirSync(join(M.BASE, dir), { withFileTypes: true })) {
      const rel = dir + '/' + e.name;
      if (e.isDirectory()) { if (!/^src\/(core|data|vendor|styles)$/.test(rel)) walk(rel); continue; }
      if (!e.name.endsWith('.js')) continue;
      const text = readFileSync(join(M.BASE, rel), 'utf8');
      for (const m of text.matchAll(/import\s*(\{[^}]*\}|\*\s*as\s+\w+)\s*from\s*'[^']*core\/(?:xp|index)\.js[^']*'/g)) {
        found[rel] = (found[rel] || []).concat(m[1].startsWith('{') ? m[1].slice(1, -1).split(',').map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean) : ['*']).sort();
      }
      /* comments say `level_xp` freely (block comments, then line comments not inside a URL or a string's `//`) */
      const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
      if (/\blevel_xp\b/.test(code)) xpReads.push(rel);
    } };
    walk('src');
    const sorted = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
    if (sorted(found) !== sorted(CURVE_USE)) return 'modules outside src/core take a level curve from src/core/xp.js: ' + sorted(found) + ' (allowed: ' + sorted(CURVE_USE) + ')';
    return xpReads.length === 0 || 'client code reads level_xp (the Level and its XP are the envelope\'s `level` block): ' + xpReads.join(', ');
  });
  return fails;
}

/* The modules outside src/core that may take a curve from src/core/xp.js, each with the names it takes and why (LVL-0). Sorted names. */
/* None since lane/c-skills-from-server (2026-11-10): the skill bars read the server's two XP marks (`skill_levels`) and the
   town ticker's burn check the server's Cooking level (retired with the bench, 09 4.17), where they took this build's curves. A new row needs its why here. */
const CURVE_USE = Object.freeze({
  /* How many yard hours a purse pays (lane/dummy-faster, Tyler 2026-12-20): each hour's fee follows the trained skill's level AT that hour, so
     the forecast walks the curve from the server's XP. It names no level, gates nothing and is never sent: the server charges each hour.
     skillXpForLevel (2026-12-22): the hunt bar's time left on a session with a target level, the same forecast to that level's XP; the
     server ends the session (1648-training-limits.sql), and tests/training-forecast.mjs TF-3 holds the two together. */
  'src/session/training-sections.js': ['skillLevelFromXp', 'skillXpForLevel'],
  /* The Level a Scroll of Wrongful Death brings a hero to (2380-death-scrolls.sql), beside its Use Scroll: the server's own XP count with the scroll's, a
     forecast that gates nothing and is never sent. The server adds the XP, and the next envelope says the Level. */
  'src/shell/windows/inventory/scroll.js': ['charLevelFromXp'],
  /* What the next skill Levels would add to a hit (Character's Damage tab, 2026-12-25): the engine's own hero built again with that skill's XP at
     the next Level. It names no Level the server has not said, gates nothing and is never sent. */
  'src/shell/hit-numbers.js': ['skillXpForLevel'],
  /* The wiki's public formulas (lane/b-wiki): it prints the curves themselves (XP to reach Level 10, 25, 50...) and works their example
     with the engine's own function, so the page cannot drift from it. It never reads a hero's XP or draws a hero's Level or bar. */
  'src/shell/wiki-model.js': ['MAX_LEVEL', 'charXpForLevel', 'isCapped', 'skillXpForLevel'],
});

async function viewRules(base) {
  const fails = [];
  const { worldViewOf } = await import(pathToFileURL(join(base, 'src/app/world-view.js')).href);
  const { HUNTS } = await import(pathToFileURL(join(base, 'src/data/hunts.js')).href);
  const hunt = HUNTS.find((h) => h.spawns && h.spawns.length);
  const scratch = { choice: 'home' };
  const v = worldViewOf({ data: { state: { active_kind: 'combat', active_id: hunt.id }, hunt_analyzer: { kills: 3 } } }, scratch);
  if (v._huntId !== hunt.id || v.activeMonster !== hunt.spawns[0].monster || v._world !== scratch || v._huntAnalyzer.kills !== 3) fails.push('VIEW-1: hunt view wrong ' + JSON.stringify(v));
  const idle = worldViewOf(null, scratch);
  if (idle.activeMonster || idle._huntId || idle._world !== scratch) fails.push('VIEW-1: an unloaded character shows a fight');
  return fails;
}

/* ── THE MUTANTS: each must turn at least one rule red. ── */
const MUTANTS = [
  ['START-YARD a Start that cannot go ends the training', 'src/session/party-intents.js', "if (b.error !== 'not_ready' || held.length) return", "if (b.error !== 'not_ready') return"],
  ['START-YARD the Start leaves a training seat in the yard', 'src/session/party-intents.js', "const home = await leaveTraining(peers.concat(planned));", "const home = { ok: true };"],
  ['START-YARD a training seat counts as out hunting', 'src/session/party-home.js', "const own = mine.filter((o) => out(o) && !trainingOf(huntOf(o).huntId));", "const own = mine.filter(out);"],
  ['a resting hero\'s stamina holds the last read (QA pass 10)', 'src/session/hunt-sections.js', 'shownMs: moves ? staminaStep(s.ms, now - at, s.hunting, s.max_ms) : s.ms', 'shownMs: s.ms'],
  ['All characters holds the last read\'s stamina (QA pass 10)', 'src/session/party-sections.js', 'staminaMs: s ? s.shownMs : null,', 'staminaMs: s ? s.msLeft : null,'],
  ['a hunter\'s stamina rests on screen', 'src/session/hunt-sections.js', 'staminaStep(s.ms, now - at, s.hunting, s.max_ms)', 'staminaStep(s.ms, now - at, false, s.max_ms)'],
  ['a gate reads the rested figure', 'src/session/hunt-sections.js', 'return { msLeft: s.ms, shownMs:', 'return { msLeft: moves ? s.ms + now - at : s.ms, shownMs:'],
  /* QA9 #1: the hero you play found by unit, so in town (no units) it wears the first town seat's look */
  ['the hero you play wears the first town seat\'s look (QA9 #1)', 'src/session/hunt-sections.js', '  return party.members.find((m) => m.seat === party.selfSeat) || null;', '  return party.members.find((m) => m.unit === party.self) || null;'],
  ['a refused priced press leaves the stale quote on screen (lane/a-quote-changed)', 'src/session/quoted-ask.js', 'if (refusedByServer(ans) && cs', 'if (false && cs'],
  /* the full-game sweep's A20 (two tabs): every refusal of a hero's own ask (a sell, a move, a priced press) re-reads, in _settled */
  ['a refusal of the hero\'s own ask leaves the screen behind the server (A20; lane/a-quote-changed)', 'src/session/character-session.js',
    "    if (!(restated && this._take(restated, 'load'))) await afterRefusal(this, ans);\n", ''],
  /* A20, the class: the one rule of a refused ask (quoted-ask.js afterRefusal) and the module sites that hold it (REFUSE-ASKVIA) */
  ['a module ask reads twice on a refusal (the rule is ONE re-read)', 'src/session/quoted-ask.js',
    "  if (refusedByServer(ans) && cs && cs.status !== 'closed' && typeof cs.resync === 'function') await cs.resync();\n",
    "  if (refusedByServer(ans) && cs && cs.status !== 'closed' && typeof cs.resync === 'function') { await cs.resync(); await cs.load(); }\n"],
  ['a refused farm press leaves the farm behind the server (A20)', 'src/session/farm-intents.js', '  await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)\n', ''],
  ['a refused gift to the works leaves the purse behind the server (A20)', 'src/session/town-intents.js',
    "    if (!(ans && ans.ok && b.ok === true)) {\n      await afterRefusal(cs, ans);\n      return { ok: false, error: (typeof b.error === 'string' && b.error) || (ans && ans.error) || 'refused', verb: 'town_works', project,",
    "    if (!(ans && ans.ok && b.ok === true)) {\n      return { ok: false, error: (typeof b.error === 'string' && b.error) || (ans && ans.error) || 'refused', verb: 'town_works', project,"],
  ['a refused after-hunt choice is not re-read (A20)', 'src/session/hunt-after-intents.js', '      await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)\n', ''],
  ['a refused party press leaves the party behind the server (A20)', 'src/session/party-intents.js',
    "  await afterRefusal(cs, ans);\n  return { ok: false, error: (typeof b.error === 'string' && b.error) || (ans && ans.error) || 'refused', seats: seatsOf(b),",
    "  return { ok: false, error: (typeof b.error === 'string' && b.error) || (ans && ans.error) || 'refused', seats: seatsOf(b),"],
  ['a refused training item open is not re-read (A20)', 'src/session/training-intents.js',
    "{ await afterRefusal(cs, ans); return refused(ans, 'training_gear_open'); }", "return refused(ans, 'training_gear_open');"],
  ['a refused faction press is not re-read (A20)', 'src/session/faction-intents.js', '      await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)\n', ''],
  ['a new askVia call site goes unclassified (REFUSE-ASKVIA)', 'src/session/town-intents.js',
    'export function readSinks(account, cs) {', "export const unclassifiedAsk = (account, cs) => askVia(cs, 'x', async () => ({ ok: true }));\nexport function readSinks(account, cs) {"],
  ['a refused cache press keeps the stale bag (REFUSE-ASKVIA, lane/hunt-drops-3)', 'src/session/ground-caches.js', '    await afterRefusal(cs, ans);\n', ''],
  ['a dropped network is read as a refusal (lane/a-quote-changed)', 'src/session/refusal.js',
    "  return (ans.ok === true || ans.status === 409) && ans.body.error !== 'rate_limited';", "  return ans.body.error !== 'rate_limited';"],
  ['a refused training start keeps the stale fee (lane/a-quote-changed)', 'src/session/training-intents.js',
    "await quoted(cs, () => account.server.rpc('hr_training_start', { p_slot: cs.slot, p_skill: skill, p_where: where, p_fee_seen: feeSeen, p_idem: newIdem(), ...(o.stop && { p_stop: o.stop }) }))();",
    "await account.server.rpc('hr_training_start', { p_slot: cs.slot, p_skill: skill, p_where: where, p_fee_seen: feeSeen, p_idem: newIdem(), ...(o.stop && { p_stop: o.stop }) });"],
  ['a refused dummy unlock keeps the stale price (lane/a-quote-changed)', 'src/session/training-intents.js',
    "await quoted(cs, () => account.server.rpc('hr_house_dummy_unlock', { p_slot: cs.slot, p_skill: skill, p_price: priceSeen, p_idem: newIdem() }))();",
    "await account.server.rpc('hr_house_dummy_unlock', { p_slot: cs.slot, p_skill: skill, p_price: priceSeen, p_idem: newIdem() });"],
  ['a refused chest build keeps the stale price (lane/a-quote-changed)', 'src/session/home-intents.js',
    "await quoted(cs, () => account.server.rpc('hr_storage_chest_build', { p_slot: cs.slot, p_chest: chest, p_price: quotedGold, p_idem: newIdem() }))();",
    "await account.server.rpc('hr_storage_chest_build', { p_slot: cs.slot, p_chest: chest, p_price: quotedGold, p_idem: newIdem() });"],
  ['the strip lists a hero this tab has open as not open (lane/a-strip-all-heroes)', 'src/session/account-session.js', 'filter((r) => r.exists && !this._chars.has(r.slot))', 'filter((r) => r.exists)'],
  ['the strip lists a slot still to be named as a hero (lane/a-strip-all-heroes)', 'src/session/account-session.js', 'filter((r) => r.exists && !this._chars.has(r.slot))', 'filter((r) => !this._chars.has(r.slot))'],
  ['a hero not open here shows no Level (lane/a-strip-all-heroes)', 'src/session/account-session.js', 'level: r.level, doing: r.doing }));', 'level: null, doing: r.doing }));'],
  ['a tab keeps playing a hero the server no longer holds', 'src/session/account-session.js', "if (why === 'empty' && s.record && this._chars.get(slot) === s) { this.close(slot); this._emit('hero-gone', slot); }", "if (false) { this.close(slot); this._emit('hero-gone', slot); }"],
  ['a slot empty on its first read counts as a hero gone', 'src/session/account-session.js', "if (why === 'empty' && s.record && this._chars.get(slot) === s) {", "if (why === 'empty' && this._chars.get(slot) === s) {"],
  ['a reload reads each hero again over the roster\'s answer', 'src/session/account-session.js', 'await cs.load(read && read.ans.ok && age <= this.config.rosterReadFreshMs ? agedBy(read.ans.body, age) : null, age);', 'await cs.load();'],
  ['a character list left standing opens on its old answer', 'src/session/account-session.js', 'read && read.ans.ok && age <= this.config.rosterReadFreshMs ?', 'read && read.ans.ok ?'],
  ['a roster answer sets the server clock back by its age', 'src/session/account-session.js', '? agedBy(read.ans.body, age) : null', '? read.ans.body : null'],
  ['a roster answer that is no hero is taken, not read', 'src/session/character-session.js', "held && this._take(held, 'load') ? this._heldFor(heldMs) : this._reads.load();", "held ? Promise.resolve(this._take(held, 'load')) : this._reads.load();"],
  ['a roster answer is spent more than once', 'src/session/account-session.js', '    this._rosterReads.delete(slot);\n', ''],
  ['[tick-span] a mid-hunt verb refused settle_first is not caught up', 'src/session/catch-up.js', '    if (!catchingUp(ans) || !o.hunting()) return ans;', '    return ans;'],
  ['[RES-HIDE] a flickering page writes on every hide', 'src/session/residue-put.js', "if (hidden && !heroes.some((cs) => 'awaySeen' in cs._pending) && this._now() - this._putAt < SESSION_CONFIG.residueDebounceMs) {", 'if (false) {'],
  ['[RES-ONE] every hero puts alone', 'src/session/residue-put.js', 'const puts = keepalive ? packPuts(rows, KEEPALIVE_BUDGET) : [Object.fromEntries(rows)];', 'const puts = rows.map(([slot, p]) => ({ [slot]: p }));'],
  ['[RES-ONE] a lost put drops its patches', 'src/session/residue-put.js', '      if (cs) keepResidue(cs, patch);\n', ''],
  ['[RES-ONE] a hero refused alone loses its patch', 'src/session/residue-put.js', "if (ok && !Object.prototype.hasOwnProperty.call(refused, slot)) continue;", 'if (ok) continue;'],
  ['[RES-ONE] each hero keeps its own debounce', 'src/session/character-session.js', '    this._residue = o.residue || new ResiduePut(', '    this._residue = new ResiduePut('],
  ['[RES-ONE] the goodbye waits for the turn: the first hero leaves alone', 'src/session/residue-put.js', '    if (keepalive) return this._send({ keepalive, hidden }).catch(() => false);\n', ''],
  ['[RES-VIEW] a pick stays on its own hero', 'src/session/shared-view.js', '  for (const h of heroesOf(cs)) h.setResidue(field, pick);', '  cs.setResidue(field, pick);'],
  ['[RES-VIEW] an older pick comes back with its hero', 'src/session/shared-view.js', '(atOf(v) > atOf(best) ? v : best), viewIn(cs, field));', 'best, viewIn(cs, field));'],
  ['[RES-VIEW] a pick carries the whole residue', 'src/session/shared-view.js', '  for (const h of heroesOf(cs)) h.setResidue(field, pick);', "  for (const h of heroesOf(cs)) { h.setResidue(field, pick); for (const k of Object.keys(cs.record.residue)) if (k !== field) h.setResidue(k, cs.record.residue[k]); }"],
  ['[RES-VIEW] the stamp is not kept', 'src/session/residue.js', 'if (Number.isSafeInteger(v.at) && v.at >= 0) out.at = v.at; return out; };', 'return out; };'],
  ['[RES-PACK] a goodbye over the keepalive cap goes as one plain put', 'src/session/residue-put.js', '    if (!cur || size + n > budget) {', '    if (!cur) {'],
  ['[RES-BYE] a goodbye put waits for a token behind the pagehide handler', 'src/session/server.js', 'let jwt = keep && o.held ? held() : null;', 'let jwt = null;'],
  ['[RES-BYE] an expired token is sent with a goodbye', 'src/net/auth.js', '(!session.expires_at || session.expires_at * 1000 > now())', 'true'],
  ['[RES-BYE] a hidden page holds the stamp back in the debounce', 'src/session/residue-put.js', "if (hidden && !heroes.some((cs) => 'awaySeen' in cs._pending) && ", 'if (hidden && '],
  ['[RES-HIDE] a closing page holds its write back like a hidden one', 'src/session/residue-put.js', "if (hidden && !heroes.some((cs) => 'awaySeen' in cs._pending) && this._now() - this._putAt", "if (!heroes.some((cs) => 'awaySeen' in cs._pending) && this._now() - this._putAt"],
  ['[spend] a purchase saves no hunt first', 'src/session/account-session.js', '    cs.onSpend = (verb) => saveBeforeSpend(this._chars.values(), verb, this._timers);\n', ''],
  ['[spend] every purchase saves again', 'src/session/spend-save.js', '< SPEND_SAVE.AGAIN_MS) continue;', '< 0) continue;'],
  ['[spend] a hunt on its own supplies is saved too', 'src/session/spend-save.js', "    if (!s || s.supplySource !== 'store') continue;", '    if (!s) continue;'],
  ['[spend] a save that never answers holds the purchase', 'src/session/spend-save.js', '    const t = setTimer(() => done(), SPEND_SAVE.WAIT_MS);', '    const t = 0;'],
  ['[tick-span] the catch-up retry reuses the refused key', 'src/session/catch-up.js', "() => server.rpc(name, { ...args, p_idem: newIdem() }, opt)", '() => server.rpc(name, args)'],
  ['[tick-span] the catch-up retries without settling first', 'src/session/catch-up.js', '    try { await o.catchUp(); } catch (e) { /* the retry\'s own answer says what the server holds */ }\n', ''],
  ['[tick-span] an engine intent\'s catch-up retry reuses the refused key', 'src/session/catch-up.js', 'const next = { ...body, intentId: newIdem() }; return server.accrue(next);', 'return server.accrue(body);'],
  ['[tick-span] a refusal in town is caught up too', 'src/session/catch-up.js', '    if (!catchingUp(ans) || !o.hunting()) return ans;', '    if (!catchingUp(ans)) return ans;'],
  ['an engine answer costs a second round trip', 'src/session/character-session.js', "{ if (!(carries && this._take(ans.body, 'load')) && !(await this.load())) await this.resync(); return { ok: true }; }", '{ if (!(await this.load())) await this.resync(); return { ok: true }; }'],
  ['every intent answer is taken as the envelope', 'src/session/character-session.js', '_settled(await send(), carries === true)', '_settled(await send(), true)'],
  ['merge, not replace', 'src/session/envelope.js', '  const data = {};\n  for (const k of Object.keys(env))', '  const data = Object.assign({}, current ? current.data : {});\n  for (const k of Object.keys(env))'],
  ['stale accepted', 'src/session/envelope.js', "if (current && env.version < current.version) return keep('stale');", ''],
  ['a frame merges into the record', 'src/session/character-session.js', 'return f.env !== null && this._take(f.env, FRAME_EVENT);', 'return f.env !== null && this._take(Object.assign({}, this._record.data, f.env), FRAME_EVENT);'],
  ['a reordered frame is taken', 'src/session/envelope.js', "  if (msg.frame < current.version) return { verdict: 'reorder', env: null };\n", ''],
  ['[DELTA] a delta is laid on any copy, not the one it was cut from', 'src/session/envelope.js', '  if (!isObj(held) || held.version !== msg.base) return null;', '  if (!isObj(held)) return null;'],
  ['[DELTA] a delta is laid on the record an answer gave, not the push\'s own copy', 'src/session/character-session.js', 'frameOfDelta(this._chain, msg)', 'frameOfDelta(this._record && Object.assign({}, this._record.data, { version: this._record.version, ok: true }), msg)'],
  ['[DELTA] the chain never moves past its first frame', 'src/session/character-session.js', "    if (f.verdict !== 'malformed') this._chain = whole.env;", "    if (!this._chain) this._chain = whole.env;"],
  ['[DELTA] an orphan delta never asks for a whole frame', 'src/session/character-session.js', "this.lastVerdict = 'no_base'; this._rebase(); return false;", "this.lastVerdict = 'no_base'; return false;"],
  ['[DELTA] a join never asks for a whole frame', 'src/session/character-session.js', 'const lost = this._lost; this._rebase();', 'const lost = this._lost;'],
  ['[DELTA] an orphan delta asks on every frame', 'src/session/join-read.js', ' || cs._now() - cs._rebasedAt < SESSION_CONFIG.frameRebaseMs', ''],
  ['[DELTA] a delta replaces a section with the base\'s', 'src/session/envelope.js', 'Object.assign({}, held, msg.env)', 'Object.assign({}, msg.env, held)'],
  /* 1184-frame-slim.sql: a glance beside the record (GLANCE-1 .. GLANCE-4, ENV-3) */
  ['[GLANCE] a glance is laid into the record', 'src/session/character-session.js', "if (msg && msg.t === 'glance') return takeGlance(this, msg);",
    "if (msg && msg.t === 'glance') return this._take(Object.assign({}, this._record.data, msg.env), FRAME_EVENT);"],
  ['[GLANCE] a glance not newer than the record is taken', 'src/session/envelope.js', "  if (msg.frame <= current.version) return { verdict: 'stale', glance: null };\n", ''],
  ['[GLANCE] a glance not newer than the one held replaces it', 'src/session/envelope.js', "  if (held && msg.frame <= held.frame) return { verdict: 'duplicate', glance: null };\n", ''],
  ['[GLANCE] the strip reads the record under a newer glance', 'src/session/glance.js', '  if (!g) return cs;\n  const env = g.env;\n  return {', '  return cs;\n  const env = g.env;\n  return {'],
  ['[GLANCE] the strip\'s tab reads the record, not the glance', 'src/shell/command-model.js', '  const glance = stripView(cs);', '  const glance = cs;'],
  ['[GLANCE] a glance outlives the whole frame at its version', 'src/session/glance.js', 'return g && cs._record && g.frame > cs._record.version ? g : null;', 'return g && cs._record ? g : null;'],
  ['[GLANCE] a hero on screen that got a glance never reads itself', 'src/session/glance.js', '  if (cs._viewed && !cs._away) cs.load();', ''],
  ['[GLANCE] a hero off screen reads itself at every glance', 'src/session/glance.js', '  if (cs._viewed && !cs._away) cs.load();', '  cs.load();'],
  ['[GLANCE] the pane shows a hero still behind its glance', 'src/session/glance.js', '  try { await cs.load(); } catch (e) { /* the server answers the next press */ }\n', ''],
  ['[GLANCE] a frame that names no client_state drops the residue', 'src/session/envelope.js',
    "  const residue = 'client_state' in env || !current ? residueOf(env.client_state) : current.residue;", '  const residue = residueOf(env.client_state);'],
  ['[GLANCE] a glance\'s purse never reaches the account', 'src/session/account-session.js', 'newerPurse(purseOf(cs), purseOf(stripView(cs)))', 'purseOf(cs)'],
  ['[GLANCE] a glance\'s Storage never reaches the account', 'src/session/account-session.js',
    "cs.subscribe((s, why) => (why === 'glance' ? this._noteStorage(glanceStorage(s), true) : this._noteStorage(s)));", 'cs.subscribe((s) => this._noteStorage(s));'],
  ['[GLANCE] a glance\'s Storage drops the depot the whole answers gave', 'src/session/account-session.js',
    '    if (glance && this._storage) Object.assign(next, { depot: this._storage.depot, pieces: this._storage.pieces, store: this._storage.store });\n', ''],
  ['[STORE-DAY] a glance\'s Storage forgets the store\'s day', 'src/session/account-session.js', ', store: this._storage.store });', ' });'],
  ['[STORE-DAY] the store\'s day is each envelope\'s own copy', 'src/session/item-sections.js', '  const d = acct && acct.store && !(own && own.at >= acct.store.at) ? acct.store : own;', '  const d = own;'],
  ['[STORE-DAY] yesterday\'s sales still count after midnight', 'src/session/item-sections.js', 'left: Number.isFinite(now) && dayOf(now) > dayOf(d.at) ? d.limit : d.left,', 'left: d.left,'],
  ['a frame not stamped with its own version is taken', 'src/session/envelope.js', '    || msg.env.version !== msg.frame || msg.env.ok !== true', '    || msg.env.ok !== true'],
  ['a frame before the first load is taken', 'src/session/envelope.js', "  if (!current) return { verdict: 'not_loaded', env: null };\n", "  if (!current) return { verdict: 'fresh', env: msg.env };\n"],
  ['no state accepted', 'src/session/envelope.js', "if (!isObj(env.state)) return keep('incomplete');", ''],
  ['residue unfiltered', 'src/session/residue.js', '  for (const f of RESIDUE_FIELDS) if (Object.prototype.hasOwnProperty.call(bag, f)) out[f] = sanitizeResidueField(f, bag[f]);', '  Object.assign(out, bag);'],
  ['one topic for every slot', 'src/session/frame-channel.js', "return 'hr:' + uid.toLowerCase() + ':' + slot;", "return 'hr:' + uid.toLowerCase();"],
  ['the pick is not sent (ACC-5)', 'src/session/account-session.js', "        p_set: typeof set === 'string' ? set.slice(0, 32) : null, p_idem: key || newIdem() });", "        p_set: null, p_idem: key || newIdem() });"],
  ['a hero is handed no coach (ACC-5)', 'src/session/account-session.js', 'Object.assign(cs, { accountCoach: this.coach });', ''],
  ['the roster never says a hero is hunting', 'src/session/roster-read.js', '    doing: doingOf(body),\n', '    doing: null,\n'],
  ['a coach reader\'s fault is told nowhere (ACC-COACH)', 'src/session/account-coach.js', "console.error('[coach] a listener failed', e);", ''],
  ['a stale coach answer takes a card back (ACC-COACH)', 'src/session/account-coach.js', '|| b.v < this.v) return false;', ') return false;'],
  ['a mark resends what the account already holds (ACC-COACH)', 'src/session/account-coach.js', "const add = set ? ids(cardIds).filter((id) => !set.has(id)) : [];", 'const add = set ? ids(cardIds) : [];'],
  ['a bar card is taught for every hero (ACC-COACH)', 'src/session/account-coach.js', "  return !!card && card.anchor === 'action_bar';", '  return false;'],
  ['a lost channel waits out the deferral', 'src/session/character-session.js', '      if (this._fed && this._huntOpen()) { this._fed = false; this._poll.arm(this._pace.waitMs()); }\n', ''],
  ['a frame never marks the re-read as fed', 'src/session/character-session.js', '    this._fed = deferred === true;', '    this._fed = false;'],
  ['BOOT-1 the start read joins no topic first (every hero joins after it: a hello and a rebase each)', 'src/session/join-read.js',
    '    joined = await prejoin(account, want);\n', '    await prejoin(account, want);\n'],
  ['BOOT-1 the start read leaves before the topics have joined', 'src/session/join-read.js',
    'return Promise.all(waits.map((w) => Promise.race([w, bound]))).then((r) => r.filter((s) => s !== null));', 'return Promise.resolve(slots);'],
  ['BOOT-1 a hero joined first still asks a hello and a rebase at its join', 'src/session/account-session.js',
    'if (pre && !this._away) adopt(cs, pre, !!(read && read.first));', 'if (pre && !this._away) adopt(cs, pre, false);'],
  ['BOOT-1 the start read is not the push base (the next delta asks for a whole frame)', 'src/session/account-session.js',
    '    if (read && read.seeded) seed(cs, read.ans.body);', '    if (false) seed(cs, read.ans.body);'],
  ['BOOT-1 the start read\'s offers are read again on the open', 'src/session/join-read.js',
    '  if (offers && offers.ok === true) readAnswered(account, readSent(account), offers);', '  if (false) readAnswered(account, readSent(account), offers);'],
  ['BOOT-1 a frame that came before the hero opened is dropped', 'src/session/join-read.js',
    'if (pre.target) pre.target.onFrame(m); else if (pre.frames.length < HELD_MAX) pre.frames.push(m);', 'if (pre.target) pre.target.onFrame(m);'],
  ['BOOT-1 a frame framed before the seed becomes the push base', 'src/session/join-read.js',
    "  if (cs._seededV !== null && msg && Number.isSafeInteger(msg.frame) && msg.frame <= cs._seededV) { cs.lastVerdict = 'before_seed'; return true; }\n", ''],
  ['OPEN-ORDER the social side starts before the hero\'s opened is told (its stamp-on-open polls again)', 'src/session/account-session.js',
    "    this._emit('opened', slot);\n    if (this.social) this.social.start();\n", "    if (this.social) this.social.start();\n    this._emit('opened', slot);\n"],
  ['START-YARD a Start that cannot go ends the training', 'src/session/party-intents.js', "if (b.error !== 'not_ready' || held.length) return", "if (b.error !== 'not_ready') return"],
  ['START-YARD the Start leaves a training seat in the yard', 'src/session/party-intents.js', "const home = await leaveTraining(peers.concat(planned));", "const home = { ok: true };"],
  ['START-YARD a training seat counts as out hunting', 'src/session/party-home.js', "const own = mine.filter((o) => out(o) && !trainingOf(huntOf(o).huntId));", "const own = mine.filter(out);"],
  ['START-ENV a Start\'s envelopes are not taken (every hero read again)', 'src/session/party-intents.js',
    '&& takeWhole(o, envs[o.slot]))', '&& false)'],
  ['AWAY-TAB a page back reads each hero itself (an hr_load and a rebase each)', 'src/session/page-away.js',
    '    const p = cs.setAway(false, !viewedHunter(cs));', '    const p = cs.setAway(false, false);'],
  ['AWAY-TAB a page back reads before the heroes\' topics have joined', 'src/session/page-away.js',
    'joins.map(([cs, p]) => Promise.race([p, bound]).then(', 'joins.map(([cs, p]) => Promise.resolve(true).then('],
  ['the other heroes open one after another', 'src/session/account-session.js', '    await Promise.all(want.map((slot) => this._openOnce(slot)));', '    for (const slot of want) await this._openOnce(slot);'],  ['a hero shows its own copy of the account purse', 'src/session/account-session.js', '    cs.accountPurse = () => this._purse;\n', ''],
  ['the purse is the last answer, not the newest version', 'src/session/item-sections.js', '  return b.v > a.v ? b : a;', '  return b;'],
  ['another hero is not re-rendered for a new purse', 'src/session/account-session.js', "if (other !== from && typeof other.notePurse === 'function') other.notePurse();", 'void other;'],
  ['limit off by one', 'src/session/account-session.js', 'if (this._chars.size >= this.limit()) return', 'if (this._chars.size > this.limit()) return'],
  ['the client ceiling stands in for the server', 'src/session/account-session.js', 'return Math.min(this.config.maxConcurrentCharacters, this._limit === null ? 1 : this._limit);', 'return this.config.maxConcurrentCharacters;'],
  ['the server limit is ignored above one', 'src/session/account-session.js', 'return Math.min(this.config.maxConcurrentCharacters, this._limit === null ? 1 : this._limit);', 'return Math.min(this.config.maxConcurrentCharacters, this._limit === null ? 1 : this.config.maxConcurrentCharacters);'],
  ['a switch re-reads the viewed character', 'src/session/account-session.js', "    this._chars.get(slot).setViewed(true);\n    this._emit('viewed', slot);", "    this._chars.get(slot).setViewed(true);\n    this._chars.get(slot).load();\n    this._emit('viewed', slot);"],
  ['a switch closes the others', 'src/session/account-session.js', "    this._chars.get(slot).setViewed(true);\n    this._emit('viewed', slot);", "    this._chars.get(slot).setViewed(true);\n    for (const c of this._chars.values()) if (c.slot !== slot) c._leave && (c._leave(), c._leave = null);\n    this._emit('viewed', slot);"],
  ['the boot read waits on the auth lock (TOK-6)', 'src/net/auth.js', '    if (lasts(kept)) { adopt(kept); return session; }\n', ''],
  ['a stale stored session is used as it stands (TOK-6)', 'src/net/auth.js', '    if (lasts(kept)) { adopt(kept); return session; }', '    if (kept) { adopt(kept); return session; }'],
  ['sign-out keeps sb-* keys', 'src/net/auth.js', " || k.startsWith('sb-')", ''],
  ['sign-out keeps the tab id', 'src/net/auth.js', ' o.tab.remove(cfg.tabKey);', ''],
  ['sign-out keeps the heroes the tab had open', 'src/net/auth.js', ' o.tab.remove(cfg.openKey);', ''],
  ['sign-out leaves characters open', 'src/session/account-session.js', '    for (const slot of Array.from(this._chars.keys())) this.close(slot);\n', ''],
  /* OUT-2 (report #78; 2027-03-26-signout-presence.sql) */
  ['[#78] sign-out never tells the server its client is gone', 'src/session/account-session.js', '    await this._leavePresence();\n    await this.auth.signOut();\n', '    await this.auth.signOut();\n'],
  ['[#78] the login is forgotten before the leave is asked', 'src/session/account-session.js', '    await this._leavePresence();\n    await this.auth.signOut();\n', '    await this.auth.signOut();\n    await this._leavePresence();\n'],
  ['[#78] the leave is asked while the poll still runs', 'src/session/account-session.js', '    if (this.social) { this.social.destroy(); this.social = null; }\n    for (const slot of Array.from(this._chars.keys())) this.close(slot);\n    await this._leavePresence();\n',
    '    await this._leavePresence();\n    if (this.social) { this.social.destroy(); this.social = null; }\n    for (const slot of Array.from(this._chars.keys())) this.close(slot);\n'],
  ['[#78] an unanswered leave holds the sign-out', 'src/session/account-session.js', '      const bound = set(() => done(false), SIGN_OUT_LEAVE_MS);', '      const bound = 0;'],
  ['[#78] the leave is given no time to be heard', 'src/session/account-session.js', 'const SIGN_OUT_LEAVE_MS = 2500;', 'const SIGN_OUT_LEAVE_MS = 0;'],
  ['[#78] a failed leave holds the sign-out', 'src/session/account-session.js', "end(!!(ans && ans.ok)), () => end(false));", "end(!!(ans && ans.ok)), () => {});"],
  ['[#78] the leave names the heroes it had open', 'src/session/account-session.js', "this.server.rpc('hr_presence_leave', {})", "this.server.rpc('hr_presence_leave', { p_slots: [0, 1] })"],
  ["existing email told apart by its message","src/net/auth.js","  [/already (registered|exists)/i, 'signUpSent'],\n",""],
  ["existing email told apart by its code","src/net/auth.js","  user_already_exists: 'signUpSent', email_exists: 'signUpSent',","  user_already_exists: 'signUpFailed', email_exists: 'signUpFailed',"],
  /* COPY-2 (Tyler 10-24): a refusal says why */
  ["a refusal is read only by its message","src/net/auth.js","  if (Object.prototype.hasOwnProperty.call(CODE_COPY, code)) return CODE_COPY[code];\n",""],
  ["a too-short password reads as a weak one","src/net/auth.js","[['length', 'shortPassword'], ['pwned', 'leakedPassword']]","[['pwned', 'leakedPassword']]"],
  ["a leaked password reads as a weak one","src/net/auth.js","[['length', 'shortPassword'], ['pwned', 'leakedPassword']]","[['length', 'shortPassword']]"],
  ["a 429 with no code reads as generic","src/net/auth.js","  if (error.status === 429) return 'rateLimited';\n",""],
  ["every sign-up refusal reads as generic","src/net/auth.js","const key = error ? copyFor(error, SIGN_UP_SAYS, 'signUpFailed') : 'signUpSent';","const key = error ? (/already (registered|exists)/i.test(String(error.message || '')) || error.code === 'user_already_exists' || error.code === 'email_exists' ? 'signUpSent' : 'signUpFailed') : 'signUpSent';"],
  ["sign-in tells apart more than it may","src/net/auth.js","const key = copyFor(error, SIGN_IN_SAYS, error.status >= 500 ? 'network' : 'signInFailed');","const key = authErrorCopy(error) || (error.status >= 500 ? 'network' : 'signInFailed');"],
  ["a sign-in server in trouble blames the password","src/net/auth.js","error.status >= 500 ? 'network' : 'signInFailed'","'signInFailed'"],
  ["a new link is offered on any refusal","src/net/auth.js","unconfirmed: key === 'notConfirmed' };","unconfirmed: true };"],
  ["email limit: the hour reads as a wait of seconds","src/net/auth.js","return waitOf(error) ? 'emailSoon' : 'emailLimit';","return 'emailSoon';"],
  ["email limit: the short wait reads as an hour","src/net/auth.js","return waitOf(error) ? 'emailSoon' : 'emailLimit';","return 'emailLimit';"],
  ["a day's sign-up limit reads as a minute's","src/net/auth.js","  if (/too many accounts/i.test(msg)) return 'signUpLimit';",""],
  ["a refused reset reads as sent","src/net/auth.js","        if (key === 'network' || key === 'rateLimited' || key === 'captcha') return fail(AUTH_COPY[key]);\n",""],
  ["a reset tells which emails exist","src/net/auth.js","        if (key === 'network' || key === 'rateLimited' || key === 'captcha') return fail(AUTH_COPY[key]);","        if (key) return fail(AUTH_COPY[key]);"],
  ["a refused resend reads as sent","src/net/auth.js","if (key === 'network' || key === 'rateLimited' || key === 'captcha' || key === 'emailLimit') return fail(AUTH_COPY[key]);",""],
  ["a new link tells which emails exist","src/net/auth.js","if (key === 'network' || key === 'rateLimited' || key === 'captcha' || key === 'emailLimit') return fail(AUTH_COPY[key]);","if (error) return fail(AUTH_COPY[key || 'signInFailed']);"],
  ["a sign-in server in trouble reads as an expired link","src/net/auth.js","NEW_PASSWORD_SAYS, error.status >= 500 ? 'network' : 'passwordFailed'","NEW_PASSWORD_SAYS, 'passwordFailed'"],
  ["a new password refusal reads as an expired link","src/net/auth.js","if (error) return fail(AUTH_COPY[copyFor(error, NEW_PASSWORD_SAYS, error.status >= 500 ? 'network' : 'passwordFailed')]);","if (error) return fail(AUTH_COPY.passwordFailed);"],
  ["a short password goes to the auth server","src/net/auth.js","      if (String(password || '').length < PASSWORD_MIN_LENGTH) return fail(AUTH_COPY.shortPassword);\n      if (password !== confirm) return fail(AUTH_COPY.mismatch);\n      try {\n        const { data, error } = await auth.signUp(","      if (password !== confirm) return fail(AUTH_COPY.mismatch);\n      try {\n        const { data, error } = await auth.signUp("],
  ["a sign-up the server signed in still says check your email (playtest 2026-12-01)","src/net/auth.js","if (!error && data && data.session) {","if (false) {"],
  ["the form does not say the rule","src/app/sign-in.js","\n    + '<p class=\"auth-lead\" id=\"auth-password-rule\">' + esc(AUTH_COPY.passwordRule) + '</p>',",","],
  ['the engine runs in the players\' region', 'src/session/server.js', '?forceFunctionRegion=${SUPABASE_CONFIG.functionRegion}`, body, false, heard)', '`, body, false, heard)'],
  ['[NET-DOWN] a server down behind its gateway counts as an answer', 'src/session/server.js', "o.watch[lostAnswer({ status: res.status, body }) ? 'failed' : 'answered'](ask);", 'o.watch.answered(ask);'],
  ['[NET-LOGIN] the connection is not told of an ask with no token', 'src/session/server.js', "if (o.watch) o.watch[kept ? 'failed' : 'answered'](ask);", ''],
  ['[NET-LOGIN] a login the server cannot renew reads as signed out', 'src/session/server.js', "!kept ? 'no_token' : offline() ? 'offline' : 'auth_unavailable'", "'no_token'"],
  ['[NET-LOGIN] a login whose token ran out is not held', 'src/net/auth.js', 'const kept = () => !!uid && userOf(session) === uid;', 'const kept = () => !!held();'],
  ['[GM-SKIP] a Game Master\'s page asks what it is refused', 'src/session/gm-wall.js', 'if (walled && UNASKED', 'if (false && UNASKED'],
  ['[GM-SKIP] every account\'s page stops asking', 'src/session/gm-wall.js', 'let walled = false;', 'let walled = true;'],
  ['[GM-SKIP] the coach goes around the wall', 'src/session/account-session.js', 'new AccountCoach(this.server || null)', 'new AccountCoach(o.server || null)'],
  ['[NET-DOORS] a page never leaves the engine\'s own name', 'src/session/server.js', 'door = open.length ? open[Math.floor(pick * open.length)] : 0;', 'door = 0;'],
  ['[NET-DOORS] a page draws another copy every answer', 'src/session/server.js', 'open[Math.floor(pick * open.length)]', 'open[Math.floor(Math.random() * open.length)]'],
  ['[NET-DOORS] a copy that is not there is a refusal', 'src/session/server.js', 'return ans.status === 404 ? askAt(0, body) : ans;', 'return ans;'],
  ['[NET-DOORS] a copy that lost an answer is asked again at once', 'src/session/server.js', 'shut.set(k, Date.now() + DOOR_SHUT_MS);', ''],
  ['[NET-DOORS] doors taken back still hold the page', 'src/session/server.js', '    door = open.length ?', '    if (open.length) door = open.length ?'],
  ['the region is not the database\'s', 'src/net/supabase-bootstrap.js', "functionRegion: 'us-west-2',", "functionRegion: 'us-east-2',"],
  ['closed game ignored', 'src/session/server.js', "return status === CLOSED_STATUS && !!body", "return false && !!body"],
  ['a join sends no hello', 'src/session/character-session.js', "if (!this._huntOpen()) this.hello(); else if (lost", "if (lost"],
  ['[HUNT-5] a join after a loss reads no hero off screen', 'src/session/character-session.js', ' else if (lost && !this._viewed) this.resync();', ''],
  ['[HUNT-5] a first join reads a hunting hero off screen', 'src/session/character-session.js', 'else if (lost && ', 'else if ('],
  ['[RES-2] a put is seen back only in the same key order', 'src/session/residue.js', 'sameText(back) !== sameText(v)', 'JSON.stringify(back) !== JSON.stringify(v)'],
  ['a leave inside the channel callback recurses', 'src/session/character-session.js', "    const leave = this._leave;\n    this._leave = null;\n    if (leave) { try { leave(); } catch (e) { /* already gone */ } }", "    if (this._leave) { try { this._leave(); } catch (e) { /* already gone */ } this._leave = null; }"],
  ['a dropped channel is never re-joined', 'src/session/character-session.js', "this._retry = this._setTimer(() => { this._retry = null; this.connect(); }, reconnectDelay(++this._attempt));", "this._retry = null;"],
  ['a version gap asks the engine', 'src/session/character-session.js', '    return f.env !== null && this._take(f.env, FRAME_EVENT);', '    if (f.env && this._record && f.env.version > this._record.version + 1) this.hello();\n    return f.env !== null && this._take(f.env, FRAME_EVENT);'],
  ['a frame does not defer the re-read', 'src/session/character-session.js', '    if (deferred && !this.liveLink.want) this._poll.defer(ms); else this._poll.arm(ms);', '    this._poll.arm(ms);'],
  /* QA pass 11, the stall: a view that wants its start point is never put off by frames, and a way back asks again at once */
  ['a frame puts off the ask for a start point', 'src/session/character-session.js', '    if (deferred && !this.liveLink.want) this._poll.defer(ms);', '    if (deferred) this._poll.defer(ms);'],
  ['a frame backs off the ask for a start point', 'src/session/live-link.js', '    if (asked === true && this.want) this._tries =', '    if (this.want) this._tries ='],
  ['a view back whose settle brought nothing waits for the ordinary poll', 'src/session/page-away.js', '{ cs.liveLink.missed(); cs._armHuntPoll(); }', '{ cs._armHuntPoll(); }'],
  ['the defer keeps the earlier re-read', 'src/session/hunt-poll.js', '    this.stop();\n    this.arm(ms);', '    this.arm(ms);'],
  ['an open hunt is never re-read', 'src/session/character-session.js', "    this._emit(why);\n    this._armHuntPoll(why === FRAME_EVENT);", "    this._emit(why);"],
  ['a frame does not mark the record whole', 'src/session/character-session.js', 'this._record = r.record; this._wholeAt = r.record.version;', 'this._record = r.record; if (why !== FRAME_EVENT) this._wholeAt = r.record.version;'],
  /* ASK-1 (live 10-23, the accrue storm): the per-frame hello, a join's hello while hunting, the budget, one in flight, the hold */
  ['a join while hunting asks its own hello', 'src/session/character-session.js', "if (!this._huntOpen()) this.hello(); else if (lost", "this.hello(); if (lost"],
  ['a hello is sent over the budget', 'src/session/character-session.js', "    if (this._pace.waitMs() > 0) { if (!this._huntOpen()) this._pace.owe(() => this.hello()); return Promise.resolve(false); }\n", ''],
  ['an ask spends no budget', 'src/session/ask-pacer.js', '  sent() { this._fill(); this._tokens -= 1; }', '  sent() { this._fill(); }'],
  ['an ask over the budget is dropped, never owed', 'src/session/ask-pacer.js', '    this._owed = this._set(() => { this._owed = null; fn(); }, this.waitMs());', '    void fn;'],
  ['two hellos in flight', 'src/session/character-session.js', '    if (this._asking) { if (confirm !== true && this._confirming) return this._asking.then(() => this.hello(confirm)); this._again = true; return this._asking; }', ''],
  ['an ask made while one is out is lost', 'src/session/character-session.js', ' this._again = true; return this._asking; }', ' return this._asking; }'],
  ['a refusal is asked again at once', 'src/session/character-session.js', '{ this._pace.hold(SESSION_CONFIG.liveRefillMs); if (!this._huntOpen())', '{ if (!this._huntOpen())'],
  ['a refused gap in town is never caught up', 'src/session/character-session.js', 'if (!this._huntOpen()) this._pace.owe(() => this.hello()); }', '}'],
  /* NUDGE (2027-02-11-party-nudge.sql) */
  ['a party nudge never re-reads the hero', 'src/session/account-session.js', "(m && m.t === 'nudge' ? this._nudged(slot) : onMsg(m))", 'onMsg(m)'],
  ['every nudge re-reads again (no coalescing)', 'src/session/account-session.js', '    if (this._nudges.size) { this._nudges.add(slot); return; }\n', ''],
  /* PEERS-1 (QA pass 10 F6: a second own hero's Join never reached the viewed hero's list) */
  ['PEERS-1 a party change reaches the hero that pressed alone', 'src/session/account-session.js', '    cs.subscribe((s) => this._partyPeers.note(s));\n', ''],
  ['PEERS-1 a hero that left tells nobody it sat with', 'src/session/party-peers.js', 'return left || (a.id', 'return (a.id'],
  ['PEERS-1 a hero that left is forgotten at its next read', 'src/session/party-peers.js', 'had.id === mine.id ? had && had.was :', 'had.id === mine.id ? null :'],
  ['PEERS-1 the same words re-read', 'src/session/party-peers.js', '(a.id === b.id && a.key !== b.key)', '(a.id === b.id)'],
  ['PEERS-1 two heroes go round', 'src/session/party-peers.js', '    if (!what || this._asked.get(cs.slot) === what) return;', '    if (!what) return;'],
  ['PEERS-1 the newer read is thrown away for the older', 'src/session/party-peers.js', 'a.at >= b.at || !a.id', 'a.at <= b.at || !a.id'],
  ['PEERS-1 the party rule is no news', 'src/session/party-sections.js', 'p.holdSeat, p.leaveTogether, p.fallTogether, p.invited', 'p.holdSeat, p.invited'],
  ['PEERS-1 another tab is told nothing', 'src/session/party-peers.js', '    if (had && had.key !== mine.key) this._tell(', '    if (false) this._tell('],
  ['PEERS-1 old party news from a tab reads the server', 'src/session/party-peers.js', 'a && a.at < m.at && a.key !== m.key', 'a && a.key !== m.key'],
  /* TOWER-1 (QA gate 2026-11-17: the board's rank and rivals stood stale) */
  ['TOWER-1 a climb that ends re-reads nobody', 'src/session/account-session.js', 'if (climb !== undefined && c !== null && c !== climb) for', 'if (false) for'],
  ['TOWER-1 a first read re-reads the others', 'src/session/account-session.js', 'if (climb !== undefined && c !== null && c !== climb) for', 'if (c !== null && c !== climb) for'],
  ['TOWER-1 every envelope re-reads the others', 'src/session/account-session.js', 'if (climb !== undefined && c !== null && c !== climb) for', 'if (climb !== undefined && c !== null) for'],
  /* VIEW-3 (perf audit 10-23, Part 2: unviewed sessions off the live view) */
  ['an unviewed hero re-reads at the live pace', 'src/session/character-session.js', "    if (!this._viewed) { if (close !== null) this._poll.arm(Math.max(this._pace.waitMs(), close)); return; }   // only its clock's end\n", ''],
  ['an unviewed hero asks the engine', 'src/session/character-session.js', 'engine = this._viewed || this.leaveAt() !== null || (at !== null && at <= this.serverNow());', 'engine = true;'],
  /* 11-19 server audit row 5: the unviewed minute's hr_load is gone; planted back, VIEW-3 and HUNT-4 see its calls */
  ['an unviewed hero reads itself every minute again', 'src/session/character-session.js', "    if (!this._viewed) { if (close !== null) this._poll.arm(Math.max(this._pace.waitMs(), close)); return; }   // only its clock's end\n", "    if (!this._viewed) { this._poll.arm(Math.max(this._pace.waitMs(), Math.min(60000, close ?? Infinity))); return; }\n"],
  ['a switch asks nothing of the newly viewed hero', 'src/session/character-session.js', '    if (this._viewed) backHello(this);\n', ''],
  /* AWAY-TAB (old-laptop player 10-31) */
  ['a page away goes on re-reading', 'src/session/character-session.js', '    if (this._away) { if (close !== null) this._poll.arm(close); return; }   // only a pending leave\'s close (setAway)\n', ''],
  ['a page away keeps the push channels', 'src/session/page-away.js', '    cs._dropChannel();\n', ''],
  ['a page back asks no catch-up', 'src/session/page-away.js', "  if (cs._huntOpen()) { if (cs._viewed) backHello(cs); else read(cs); cs._armHuntPoll(); } else if (!joined) cs.hello();\n", '  cs._armHuntPoll();\n'],
  ['a page back never joins its channel', 'src/session/page-away.js', '  catchUp(cs, cs.connect());\n', '  catchUp(cs, false);\n'],
  ['a pending leave waits for the page to come back', 'src/session/character-session.js', '    if (this._away) { if (close !== null) this._poll.arm(close); return; }', '    if (this._away) return;'],
  ['a glance at another tab goes away at once', 'src/session/account-session.js', '}, this.config.awayAfterMs);', '}, 0);'],
  ['a page that never goes away', 'src/session/account-session.js', '    for (const cs of this._chars.values()) cs.setAway(on);\n', ''],
  ['a switch never tells the sessions', 'src/session/account-session.js', '    if (was) was.setViewed(false);\n    this._chars.get(slot).setViewed(true);\n', ''],
  /* ASK-2 (perf audit 10-23, the leave-together storm) */
  ['an idle answer at the record\'s version is re-read in full', 'src/session/character-session.js', "    if (Number.isSafeInteger(v) && ans.body.accrued !== true && held && v <= this._wholeAt) return false;\n", ''],
  ['an idle answer in town is not re-read', 'src/session/character-session.js', 'held = this._huntOpen() || this._askedAt - this._wholeMs <= SESSION_CONFIG.wholeFreshMs;', 'held = true;'],
  /* JOIN-READ (hunt-path baseline 2026-11-10: every hero read twice on the way in) */
  ['the join reads again a hero the roster just read', 'src/session/character-session.js', 'held = this._huntOpen() || this._askedAt - this._wholeMs <= SESSION_CONFIG.wholeFreshMs;', 'held = this._huntOpen();'],
  ['a roster answer\'s age is forgotten at the join', 'src/session/account-session.js', '? agedBy(read.ans.body, age) : null, age);', '? agedBy(read.ans.body, age) : null);'],
  ['a whole copy never grows old', 'src/session/character-session.js', 'this._wholeMs = this._now();', 'this._wholeMs = Infinity;'],
  ['the session drops the age the account handed it', 'src/session/character-session.js', '_heldFor(ms) { this._wholeMs -= ms > 0 ? ms : 0; return', '_heldFor(ms) { return'],
  /* ASK-4 (lane/c-watched-settle-cost: the floor's answer without the character) */
  ['a slim floor answer is taken at any version', 'src/session/hunt-ask.js', ' && !body.state && body.version === wholeAt;', ' && !body.state;'],
  ['the ask never says which version it holds', 'src/session/hunt-ask.js', 'const b = huntOpen && Number.isSafeInteger(wholeAt) && wholeAt >= 0 ? { slot, have: wholeAt } : { slot };', 'const b = { slot };'],
  ['a slim floor answer\'s start point is dropped', 'src/session/hunt-ask.js', "  cs._play(Object.assign({}, body, { hunt: cs.read('hunt') }), true);\n", ''],
  /* ASK-5 (lane/c-settle-flush): the confirm, each half planted away */
  ['the ask never confirms (every viewed poll saves)', 'src/session/hunt-ask.js', "return huntOpen && (confirm === true || confirm === 'end') ? { ...b, confirm } : b;", 'return b;'],
  ['every hunter\'s ask confirms (the catch-up saves nothing)', 'src/session/hunt-ask.js', "return huntOpen && (confirm === true || confirm === 'end') ? { ...b, confirm } : b;", 'return huntOpen ? { ...b, confirm: true } : b;'],
  ['the viewed poll never confirms', 'src/session/character-session.js', "this.hello(this._viewed ? this.liveLink.confirming() : 'end')", 'this.hello()'],
  ['a save asked behind a confirm rides it', 'src/session/character-session.js', 'if (confirm !== true && this._confirming) return this._asking.then(() => this.hello(confirm)); ', ''],
  /* ASK-6 and CLOCK-END (lane/qa12-hallend): a hunt's end asked when it is on screen, and an unviewed hero's clock */
  ['ASK-6 an end goes as a plain save', 'src/session/hunt-ask.js', "(confirm === true || confirm === 'end') ? { ...b, confirm } : b;", "(confirm === true) ? { ...b, confirm } : b;"],
  ['ASK-6 a save behind an end rides it', 'src/session/character-session.js', 'this._confirming = !!confirm;', 'this._confirming = confirm === true;'],
  ['ASK-6 an end behind a confirm goes as a save', 'src/session/character-session.js', 'this._asking.then(() => this.hello(confirm));', 'this._asking.then(() => this.hello());'],
  ['ASK-6 the poll of an ended view confirms', 'src/session/live-link.js', "    if (this._end !== null) return 'end';\n", ''],
  ['CLOCK-END an unviewed hero\'s stamina end waits for the tick', 'src/session/character-session.js', "clockEndAt(this.leaveAt(), this.read('stamina')); }", 'this.leaveAt(); }'],
  ['CLOCK-END its stamina end is a plain read', 'src/session/character-session.js', ' || (at !== null && at <= this.serverNow());', ';'],
  ['CLOCK-END it goes as a save, held by the floor', 'src/session/character-session.js', "this.hello(this._viewed ? this.liveLink.confirming() : 'end')", 'this.hello(this._viewed && this.liveLink.confirming())'],
  ['CLOCK-END an end past the longest timer fires at once', 'src/session/hunt-poll.js', 'Math.min(to, MAX_TIMER_MS)', 'to'],
  ['CLOCK-END a page away asks', 'src/session/character-session.js', 'return this._viewed || this._away ? this.leaveAt()', 'return this._viewed ? this.leaveAt()'],
  ['CLOCK-END a pool that does not drain is timed', 'src/session/hunt-leave.js', 'st.hunting === true && Number.isFinite(st.ms)', 'Number.isFinite(st.ms)'],
  ['CLOCK-END the end is asked at the last save', 'src/session/hunt-leave.js', 'Date.parse(st.at) + st.ms + SESSION_CONFIG.leaveRetryMs', 'Date.parse(st.at) + SESSION_CONFIG.leaveRetryMs'],
  /* set/v0.3.7 (lane/set037-reds-2): the hunt recorder's watcher moved into the module its card readers import, so every bare session
     here got a recorder writing its residue; the app registers it (src/app/game-half.js, tests/window-doors.mjs WD-CARD) */
  ['CLOCK-END loading a card reader attaches the recorder to every session', 'src/hunt-view/summary-recorder.js', 'export function takeFresh(cs, peers = []) {',
    "import { observeSessions as watchAll } from '../session/session-observers.js';\nwatchAll(attach);\nexport function takeFresh(cs, peers = []) {"],
  ['a confirm\'s answer is re-read in full', 'src/session/character-session.js', ' || confirmedAnswer(ans.body, this._wholeAt)', ''],
  ['a confirm carrying the character whole is played slim', 'src/session/hunt-ask.js', "  if (body.state) return cs._take(body, 'hello');\n", ''],
  ['the close is asked every 2 s past leave_at', 'src/session/hunt-leave.js', 'Math.max(SESSION_CONFIG.leaveRetryMs, Math.ceil(-left))', 'SESSION_CONFIG.leaveRetryMs'],
  ['an ended hunt keeps re-reading', 'src/session/roster-read.js', "typeof h.session_id === 'string' && h.ended !== true;", "typeof h.session_id === 'string';"],
  ['a pending leave waits for the world tick', 'src/session/character-session.js', "      if (!(await this.hello()) && !this._closed) await this.load();", "      await this.load();"],
  ['a refused settle leaves the leave unseen', 'src/session/character-session.js', "      if (!(await this.hello()) && !this._closed) await this.load();", "      await this.hello();"],
  ['the close waits a whole poll past leave_at', 'src/session/hunt-poll.js', "  return closeMs === null ? ms : Math.min(ms, closeMs);", "  return ms;"],
  ['an armed poll is never moved earlier', 'src/session/hunt-poll.js', "      if (!(due < this._due)) return;", "      return;"],
  ['the countdown waits for the settle after the leave', 'src/session/character-session.js', "      this._leaveAsk = leaveAskOf(ans.body.session);\n", ""],
  ['the leave answer is held for another session', 'src/session/hunt-leave.js', "ask.session === h.session_id ? ask.at : null", "ask.at"],
  ['the countdown reads 0 past leave_at', 'src/session/hunt-leave.js', "  if (left > 0) return { phase: 'counting', s: Math.ceil(left / 1000) };", "  if (left > -SESSION_CONFIG.leaveLateMs) return { phase: 'counting', s: Math.ceil(left / 1000) };"],
  ['a late leave is never told apart', 'src/session/hunt-leave.js', "phase: now >= mark && told ? 'late' : 'now'", "phase: 'now'"],
  ['[#71] a late leave is called before the server said so', 'src/session/hunt-leave.js', "phase: now >= mark && told ? 'late' : 'now'", "phase: now >= mark ? 'late' : 'now'"],
  ['[#71] no close is asked at the late mark', 'src/session/hunt-leave.js', ", Math.ceil(SESSION_CONFIG.leaveLateMs + left) + SESSION_CONFIG.leaveSlackMs);", ', Infinity);'],
  ['[#71] the bar forgets what the server last said', 'src/session/character-session.js', "heardOf(this.timeline, [this.receivedAt, this._answeredAt], this._asking ? this._askedAt : null)", "null"],
  ['the close is timed on the device clock', 'src/session/character-session.js', "  serverNow() { return this.timeline.serverNowAt(this._now()); }", "  serverNow() { return Date.now(); }"],
  ['a stale token is sent as it is', 'src/net/auth.js', '    if (lasts(session)) return tokenOf(session);\n    if (!session) return null;', '    if (session) return tokenOf(session);\n    if (!session) return null;'],
  ['a 401 is not renewed', 'src/session/server.js', 'if (res.status === 401 && o.renew)', 'if (false && o.renew)'],
  ['every caller refreshes on its own', 'src/net/auth.js', '    if (renewing) return renewing;\n', ''],
  ['a refused refresh keeps the dead session', 'src/net/auth.js', "    session = null;\n    tell('expired');", "    tell('expired');"],
  ['a thrown lock error ends the session', 'src/net/auth.js', 'return e && e.__isAuthError === true && !isRetryable(e) ? expire() : null;', 'return isRetryable(e) ? null : expire();'],
  ['waking a hidden tab checks nothing', 'src/net/auth.js', "if (o.doc.visibilityState === 'visible') freshToken();", "if (false) freshToken();"],
  /* ACC-SWITCH (Andy 11-06): another account's sign-in on this device never plays under the page's account */
  ['another account\'s session is taken in silence', 'src/net/auth.js', "    if (was && now && was !== now) tell('switched');\n", ''],
  ['a login\'s calls carry whatever session the tab holds', 'src/net/auth.js', '(t && uid && userOf(session) === uid && tokenOf(session) === t ? t : null)', '(t && uid && tokenOf(session) === t ? t : null)'],
  ['the account follows whoever the auth holds', 'src/session/account-session.js', '  get userId() { return this.uid; }', '  get userId() { return this.auth.userId(); }'],
  ['a failed live ask re-arms at once, forever', 'src/session/character-session.js', 'if (!took && engine) this.liveLink.missed();', ''],
  ['the live ask gives up after two tries', 'src/session/live-link.js', '      this.want = true;\n    }\n  }\n', '      this.want = this._tries < 2;\n    }\n  }\n'],
  /* STORE-1 (Andy 10-26): the account Storage is the newest any hero read; a refusal re-reads ONCE; reads are bounded */
  ['another hero keeps its stale Storage', 'src/session/account-session.js', '    this._storage = next;\n', ''],
  ['another hero is not re-rendered for a new Storage', 'src/session/account-session.js', "if (other !== cs && typeof other.noteStorage === 'function') other.noteStorage();", 'void other;'],
  ['the Storage is the envelope\'s own copy', 'src/session/item-sections.js', '  return acct && isObj(acct[key]) ? acct[key] : read(cs, key);', '  return read(cs, key);'],
  ['the Storage is the last answer, not the newest', 'src/session/account-session.js', '    if (this._storage && next.at < this._storage.at) return;\n', ''],
  ['two heroes re-render each other forever', 'src/session/account-session.js', '    if (!next || this._seenBanks.has(next.bank)) return;', '    if (!next) return;'],
  ['a refusal that carries the whole character is thrown away and read again (envelope.js E7, A20)', 'src/session/character-session.js',
    "if (!(restated && this._take(restated, 'load'))) await afterRefusal(this, ans);", 'await afterRefusal(this, ans);'],
  ['every refusal re-reads', 'src/session/read-gate.js', '    if (wait <= 0) return this._resyncNow();', '    return this._resyncNow();'],
  ['every read is sent on its own', 'src/session/read-gate.js', '    if (!this._out) return this._send();', '    return this._send();'],
  ['a setup saved mid-hunt never tells the hero on screen', 'src/session/character-session.js', "        if (typeof this.onSetup === 'function') this.onSetup(this.slot);\n", ''],
  ['the hero on screen asks for its start point only at the next poll', 'src/session/character-session.js', '    if (this.liveLink.want) this._armHuntPoll(false);\n', ''],
  ['a farm action never tells the account', 'src/session/farm-intents.js', "    if (typeof cs.onShared === 'function') cs.onShared('farm', cs.slot);\n", ''],
  ['the account ignores a farm change', 'src/session/account-session.js', "const SHARED_KINDS = new Set(['farm']);", "const SHARED_KINDS = new Set([]);"],
  ['an idle settle replaces the character','src/session/character-session.js', "if (ans.ok && ans.body && ans.body.accrued !== true) return this.load();", ""],
  /* (the fuel run's five re-read mutants, a watched bench, the spent bench of #68 and a hunter read as town work, retired with their
     subject: lane/cloud-retire-flame-skill, 2026-12-05) */
  ['the town re-read asks every display tick', 'src/session/town-poll.js', '  return nowMs - since >= SESSION_CONFIG.townPollMs;', '  return true;'],
  ['two town re-reads in flight', 'src/session/town-poll.js', '  if (!running || busy) return false;', '  if (!running) return false;'],
  /* lane/c-level-from-server: the 2026-11-10 bug itself, then each way back to it */
  ['the Level is worked out of Level XP on this build\'s curve (the 2026-11-10 bug)', 'src/session/character-sections.js',
    "export function levelOf(cs) {\n  const b = read(cs, 'level');\n",
    "import { charLevelFromXp as mutLv, charXpForLevel as mutXp } from '../core/xp.js';\nexport function levelOf(cs) {\n  const mutSt = read(cs, 'state'); const mutX = isObj(mutSt) ? nat(mutSt.level_xp) : null;\n"
    + "  const b = mutX === null ? null : { xp: mutX, level: mutLv(mutX), into: mutX - mutXp(mutLv(mutX)), need: mutXp(mutLv(mutX) + 1) - mutXp(mutLv(mutX)) };\n"],
  ['a missing Level falls back to this build\'s curve', 'src/session/character-sections.js',
    "export function levelOf(cs) {\n  const b = read(cs, 'level');\n  if (!isObj(b)) return null;\n",
    "import { charLevelFromXp as mutLv, charXpForLevel as mutXp } from '../core/xp.js';\nexport function levelOf(cs) {\n  let b = read(cs, 'level');\n  const mutSt = read(cs, 'state'); const mutX = isObj(mutSt) ? nat(mutSt.level_xp) : null;\n"
    + "  if (!isObj(b) && mutX !== null) b = { xp: mutX, level: mutLv(mutX), into: mutX - mutXp(mutLv(mutX)), need: mutXp(mutLv(mutX) + 1) - mutXp(mutLv(mutX)) };\n  if (!isObj(b)) return null;\n"],
  ['a Level block with no Level in it is drawn', 'src/session/character-sections.js', '  if (xp === null || !level || into === null || !need) return null;\n', '  if (xp === null) return null;\n'],
  ['the XP ring is filled from the Level XP, not the server\'s two marks', 'src/session/character-sections.js', 'xpPct: lv && lv.need > 0 ? Math.max(0, Math.min(1, lv.into / lv.need)) : null,', 'xpPct: lv && lv.need > 0 ? Math.max(0, Math.min(1, (lv.xp % lv.need) / lv.need)) : null,'],
  ['the roster works the Level out of Level XP', 'src/session/roster-read.js', '  const lv = levelOf(read);\n', "  const lv = Number.isSafeInteger(st.level_xp) ? { level: 1 + Math.floor(st.level_xp / 1000) } : null;\n"],
  ['the residue drops the stamp\'s Level (the return line names none)', 'src/session/residue.js', "for (const k of ['xp', 'lv', 'gold', 'sp', 'kills', 'sx', 'sl', 'n', 'sg'])", "for (const k of ['xp', 'gold', 'sp', 'kills', 'sx', 'sl', 'n', 'sg'])"],
  ['a client module takes the Level curve again', 'src/session/party-sections.js', "import { heroVitalsOf } from './character-sections.js", "import { charLevelFromXp } from '../core/xp.js';\nimport { heroVitalsOf } from './character-sections.js"],
  ['a client module reads level_xp again', 'src/session/tutorial-sections.js', '  const lv = levelOf(cs);\n  if (!lv) return null;\n', "  const lv = levelOf(cs);\n  if (!lv || !(cs.read('state').level_xp >= 0)) return null;\n"],
  /* lane/c-skills-from-server: the skill bars' bug itself (the client curve restored in the caller), then each way back to it */
  ['a skill bar is filled from its XP on this build\'s curve (the bug)', 'src/shell/skill-bar.js',
    'const levelProgress = (r, extra) => (mastered(r) ? 1 : Math.max(0, Math.min(1, (r.into + extra) / r.need)));',
    "import { xpForLevel as mutXp } from '../core/xp.js';\nconst levelProgress = (r, extra) => (mastered(r) ? 1 : Math.max(0, Math.min(1, (r.xp + extra - mutXp(r.level)) / (mutXp(r.level + 1) - mutXp(r.level)))));"],
  ['a skill\'s "XP to" words are worked out of its XP, not the server\'s marks', 'src/shell/skill-bar.js', 'whole(Math.max(0, r.need - r.into - a))', 'whole(Math.max(0, r.need - (r.xp % r.need) - a))'],
  ['"Mastered" is this build\'s cap, not the server\'s word', 'src/shell/skill-bar.js', 'const mastered = (r) => r.need === 0;', 'const mastered = (r) => r.level >= 99;'],
  ['pending XP runs a skill bar past the server\'s level', 'src/shell/skill-bar.js', 'Math.min(1, (r.into + extra) / r.need)', '(r.into + extra) / r.need'],
  ['the ledger\'s reader works the marks out of `skills` on this build\'s curve', 'src/session/item-sections.js',
    "export function skillLevelsOf(cs) {\n  const sk = read(cs, 'skill_levels');\n",
    "import { skillXpForLevel as mutXp, skillLevelFromXp as mutLv } from '../core/xp.js';\nexport function skillLevelsOf(cs) {\n  const mutSk = read(cs, 'skills');\n"
    + "  const sk = isObj(mutSk) ? Object.fromEntries(Object.entries(mutSk).map(([id, r]) => { const lv = mutLv(id, r.xp); return [id, { xp: r.xp, level: lv, into: r.xp - mutXp(id, lv), need: mutXp(id, lv + 1) - mutXp(id, lv) }]; })) : null;\n"],
  ['a broken skill cell is drawn', 'src/session/item-sections.js', ' || !Number.isInteger(r.level) || r.level < 1 || (need > 0 && into >= need)) continue;', ') continue;'],
  ['the skill ledger takes a curve from src/core/xp.js again', 'src/shell/windows/skills.js', "import { nextUnlock, nextUnlocks } from '../../data/skill-unlocks.js", "import { skillXpForLevel } from '../../core/xp.js';\nimport { nextUnlock, nextUnlocks } from '../../data/skill-unlocks.js"],
];

/* The WHOLE src tree at its own layout: the session graph reaches across src/** by relative path
   (the live hunt view, the engine, the data, the net wiring), so a hand-kept list breaks on the
   next new import (trophy-wire-shape, v0.2.32: residue.js -> ../data/homestead-tiers.js). */
function copyTree(dst) {
  cpSync(join(ROOT, 'src'), join(dst, 'src'), { recursive: true, filter: (s) => !/\.(png|webp|jpg|ogg|mp3)$/.test(s) });
}

async function main() {
  const mutate = process.argv.includes('--mutate');
  if (!mutate) {
    const fails = [...await rules(await load(ROOT)), ...await viewRules(ROOT)];
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'session-core: ' + fails.length + ' rule(s) RED' : 'session-core: every session rule holds (60 rules)');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(async () => rules(await load(ROOT)));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  const onlyAt = process.argv.indexOf('--only');   // a name fragment: prove just those mutants (a local re-check)
  for (const [name, file, from, to] of MUTANTS.filter((m) => onlyAt < 0 || m[0].includes(process.argv[onlyAt + 1]))) {
    const tmp = mkdtempSync(join(tmpdir(), 'hr-session-'));
    try {
      copyTree(tmp);
      const text = readFileSync(join(tmp, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      console.log(report(name, await judge(() => rulesInWorker(tmp)), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log(exitOf(counts) ? 'session-core --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)' : 'session-core --mutate: ' + counts.caught + '/' + (onlyAt < 0 ? MUTANTS.length : counts.caught) + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

/* ONE MUTANT, ONE WORKER (v0.2.132 release red, client-guards-2 run 43709464778). Each mutant imports a whole copy of the
   session modules and their data from its own tree, and an ES module is never unloaded: run in this one process the heap
   grew ~14 MB a mutant (measured: 68 MB after the first, 2.5 GB after 164) and Node 20's 2 GB runner died on whichever
   mutant crossed it. A worker's heap goes when it ends, so the run stays at one mutant's size, and a mutant that does
   spin dies alone at MUTANT_HEAP_MB as a named HARNESS line instead of taking the job. */
const MUTANT_HEAP_MB = 512;
function rulesInWorker(tree) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { mutantTree: tree }, resourceLimits: { maxOldGenerationSizeMb: MUTANT_HEAP_MB } });
    let done = false;
    w.once('message', (fails) => { done = true; resolve(fails); w.terminate(); });
    w.once('error', (e) => { done = true; reject(e); });
    w.once('exit', (code) => { if (!done) reject(new Error('the mutant worker exited ' + code + ' with no verdict')); });
  });
}

if (!isMainThread && workerData && workerData.mutantTree) parentPort.postMessage(await rules(await load(workerData.mutantTree)));
else main();

