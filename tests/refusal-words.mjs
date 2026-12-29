#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/refusal-words.mjs — EVERY REFUSAL THE CLIENT CAN RECEIVE READS IN PLAIN WORDS.
//
// Andy live 10-21: equipping Iron Platelegs said "Not done. The server refused
// it." while hr_rejections held requirement_not_met with the item named. The
// class: a code with no line fell to one generic sentence. Claims:
//   RW1 every code a client RPC can answer with (each RPC the client calls, its
//       __ungated twin and every server function they reach, in apply order's
//       latest bodies: `'error', '<code>'` and hr_reject('<code>')), every code
//       the hr-accrue edge answers with (INTENT_ERRORS and its literals) and
//       every code the client mints itself reads as its own line or its
//       family's — never as REFUSAL_FALLBACK
//   RW2 a code nobody knows still reads as a sentence that says nothing changed
//   RW3 an item refused on its requirement says the numbers: "Iron Platelegs
//       needs Level 15 (you're 14)." (gear by Level, a supply by its skill; the refusal's own
//       need / have first) — and without a character, the need alone
//   RW4 the refusal the session hands back names the item the server named
//       (hr_apply's detail, one level down on an edge refusal; a malformed id never)
//   RW5 a verb's own line wins over the code's (an equip mid-hunt); another verb keeps the code's
//   RW9 a bag at its cap says the bag, never Storage (played 2026-12-23: Unequip and the Shop said "Storage full" over an empty Storage: the
//       engine's `bank` is the hero's bag, hr_apply bank_full); a deposit Storage has no room for says Storage, through the real session
//   RW6 a Reset, a switched Talent and a saved build refused hunt_open each say what waits for town, through the real presses, while the
//       same code with no verb keeps the hunt's own line
//   RW7 a boss's call and a keyed hall the server refuses `not_ready` name each seat and why (QA pass 11 B: "Party not ready, not charged" named
//       nobody), through the real presses and the Hunts page's own words, the ground by its name; a seat with no name is still a member
//   RW10 every reason the server can hold a party's seat back with (hr_party_seat_ready and what it asks) says that reason, not "is not ready"
//       (a friend's hero at a job did); the codes no real seat meets are named here (SEAT_NEVER)
//   RW8 every refusal that asks for a home (a property tier by name, or a bigger home) says where to get it: "in the House window"
//       (Tyler 12-06: "wtf is the Hearthside Homestead"; the ladder is plain genre words, src/data/homestead-tiers.js)
//
//   node tests/refusal-words.mjs            run
//   node tests/refusal-words.mjs --mutate   each planted defect must turn a claim red
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Refusal words - every refusal code reads in plain English"):
//  REFUSAL WORDS (Andy live 10-21: "Not done. The server refused it." on a
//  requirement the server named): every code a client RPC, the edge or the
//  client can answer with reads as plain words from ONE table.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
/* The latest body of every SQL function, in apply order (shared with catalogue-coherence C13). */
import { latestBodies, clientRpcNames, jsFiles } from './_sql-bodies.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Every refusal code the client can receive: { code -> where it comes from }. */
export function clientCodes(root) {
  const codes = new Map();
  const add = (c, from) => { if (/^[a-z][a-z0-9_]*[a-z0-9]$/.test(c) && c !== 'ok' && !codes.has(c)) codes.set(c, from); };
  /* The server: each RPC the client calls, and every function it reaches. */
  const bodies = latestBodies(root);
  const rpcs = clientRpcNames(root);
  const seen = new Set();
  const walk = (n, from) => {
    if (seen.has(n) || !bodies.has(n)) return;
    seen.add(n);
    const b = bodies.get(n);
    /* (not `x->>'error', 'hunt'`: a key read, then the next key of an object) */
    for (const m of b.matchAll(/(?<!>)'error',\s*'([a-z0-9_]+)'/g)) add(m[1], from + ' (' + n + ')');
    for (const m of b.matchAll(/hr_reject\('([a-z0-9_]+)'/g)) add(m[1], from + ' (' + n + ')');
    /* A refusal reason worked out by a helper and answered through a variable (`'error', v_why`): a `returns text` function
       named *_problem (hr_talent_problem, hr_base_colors_problem) answers its codes as `return '<code>'`. */
    if (/_problem$/.test(n) && /\)\s*returns\s+text\b/i.test(b)) for (const m of b.matchAll(/\breturn\s+'([a-z0-9_]+)'/g)) add(m[1], from + ' (' + n + ')');
    for (const m of b.matchAll(/\b(hr_[a-z0-9_]+)\s*\(/g)) walk(m[1], from);
  };
  for (const n of rpcs) { walk(n, n); walk(n + '__ungated', n); }
  /* The edge and the client: every literal error code, and the edge's code table. */
  for (const f of jsFiles(join(root, 'supabase/functions/hr-accrue')).concat(jsFiles(join(root, 'src/session')), jsFiles(join(root, 'src/net')))) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/error:\s*'([a-z0-9_]+)'/g)) add(m[1], f.slice(root.length + 1));
    for (const m of src.matchAll(/^\s+[A-Z_]+:\s*'([a-z0-9_]+)',\s*$/gm)) if (/intents\.js$/.test(f)) add(m[1], 'INTENT_ERRORS');
  }
  for (const c of ['http_404', 'http_429', 'http_500', 'timeout', 'busy', 'no_room']) add(c, 'client');
  return codes;
}

async function load(root) {
  const u = (p) => pathToFileURL(join(root, p)).href;
  return { IW: await import(u('src/shell/intent-words.js')), RW: await import(u('src/data/refusal-words.js')), IL: await import(u('src/shell/item-lore.js')),
    CS: await import(u('src/session/character-session.js')), TI: await import(u('src/session/talent-intents.js')),
    XP: await import(u('src/core/xp.js')), ITEMS: (await import(u('src/data/items.js'))).ITEMS, root,
    HT: await import(u('src/data/homestead-tiers.js')), BI: await import(u('src/session/boss-intents.js')), BC: await import(u('src/data/boss-calls.js')), BH: await import(u('src/data/boss-halls.js')), HU: await import(u('src/shell/windows/hunts.js')), GA: await import(u('src/shell/go-ask.js')), PE: await import(u('src/shell/party-end-lines.js')),
    CP: await import(u('src/shell/windows/boss-call-pane.js')), HP: await import(u('src/shell/windows/boss-hall-pane.js')) };
}

/* A character as the session reads it: skills, and when `level` is given the Level the SERVER states (hr_state_of's `level`
   block). `levelXp` is the Level XP beside it: the words read the server's Level, never a Level worked out of the XP. */
const csWith = (skills, level, levelXp = 0) => ({ read: (k) => (k === 'skills' ? skills : level === undefined ? undefined
  : k === 'state' ? { level_xp: levelXp } : k === 'level' ? { xp: levelXp, level, into: 0, need: 100 } : undefined) });

/* Seat refusals no real seat meets at a Start: a malformed ask or set (the server builds a seat's ask itself), or a ground no party's own
   Start opens (it has its own door, or no row). */
const SEAT_NEVER = Object.freeze(['bad_slot', 'bad_preset', 'bad_hours', 'bad_bag', 'too_many_lines', 'unknown_supply', 'duplicate_line', 'bad_qty', 'no_character', 'unknown_preset',
  'unknown_hunt', 'no_ground', 'party_hunt_mismatch', 'call_only', 'hall_only', 'training_only', 'tower_only', 'world_boss_only']);

const CLAIMS = {
  RW1: (M) => {
    const out = [];
    const codes = clientCodes(M.root);
    if (codes.size < 100) out.push('RW1 the walk found only ' + codes.size + ' codes: the extraction broke, not the table');
    for (const [c, from] of codes) if (M.IW.refusalWords(c) === M.RW.REFUSAL_FALLBACK) out.push('RW1 ' + c + ' (from ' + from + ') has no line of its own or by family');
    for (const c of ['requirement_not_met', 'activity_running', 'bad_store', 'two_handed']) if (!codes.has(c)) out.push('RW1 the walk no longer finds ' + c + ': the extraction lost a source');
    return out;
  },
  RW2: (M) => {
    const s = M.IW.refusalWords('zz_never_a_code');
    return s === M.RW.REFUSAL_FALLBACK && /Nothing changed/.test(s) && !/zz_/.test(s) ? [] : ['RW2 an unknown code reads ' + JSON.stringify(s)];
  },
  RW3: (M) => {
    const out = [];
    /* Gear names the hero's LEVEL (Tyler 2026-10-24): a hero one Level under the Iron Platelegs (worn from 10 since 12-targets 8.3) with Defense 99
       is still short of them. */
    const IRON = M.ITEMS.iron_platelegs.reqLv;
    const with1 = M.IW.refusalText({ ok: false, error: 'requirement_not_met', item: 'iron_platelegs' },
      csWith({ defense: { xp: 0, level: 99 } }, IRON - 1, M.XP.charXpForLevel(IRON)));   // the XP this build's curve calls the piece's Level: the server says one under
    if (with1 !== 'Iron Platelegs requires Level ' + IRON + ', now ' + (IRON - 1) + '.') out.push('RW3 the Iron Platelegs refusal reads ' + JSON.stringify(with1));
    /* The refusal's own numbers (hr_apply's need / have, through the session reader) win over the sections. */
    const served = M.IW.refusalText({ ok: false, error: 'requirement_not_met', item: 'scholar_helmet', counts: { have: 28, need: 30 } },
      csWith({}, 5, M.XP.charXpForLevel(5)));
    if (served !== 'Scholar Hat requires Level 30, now 28.') out.push('RW3 the server\'s own Level reads ' + JSON.stringify(served));
    /* A supply keeps its skill ("Supplies/runes stick to skill level"). */
    const arrows = M.IW.refusalText({ ok: false, error: 'requirement_not_met', item: 'iron_arrows' }, csWith({ ranged: { xp: 0, level: 3 } }, 1));
    /* (the gate read off the row: core-model.js SUPPLY_GATES, Ranged 9; Iron Arrows hold the second rung since the bench cut took Barbed Arrows) */
    if (arrows !== 'Iron Arrows requires Ranged ' + M.ITEMS.iron_arrows.reqLv + ', now 3.') out.push('RW3 the Iron Arrows refusal reads ' + JSON.stringify(arrows));
    /* whatever the requirement names (Tyler 2026-10-24: gear moves to Level gates, supplies and runes keep skills) */
    const words = [M.IL.needWords('level', 30, 28), M.IL.needWords('magic', 20, 14), M.IL.needWords('level', 30, null)].join('|');
    if (words !== 'Requires Level 30, now 28|Requires Magic 20, now 14|Requires Level 30') out.push('RW3 the requirement words read ' + JSON.stringify(words));
    const bare = M.IW.refusalText({ ok: false, error: 'requirement_not_met', item: 'iron_platelegs' });
    /* (the piece's own wear: 10 since 12-targets 8.3, the old 15) */
    if (bare !== 'Iron Platelegs requires Level ' + M.ITEMS.iron_platelegs.reqLv + '.') out.push('RW3 without a character it reads ' + JSON.stringify(bare));
    const noItem = M.IW.refusalText({ ok: false, error: 'requirement_not_met' });
    if (noItem === M.RW.REFUSAL_FALLBACK || !/Requirement/.test(noItem)) out.push('RW3 with no item named it reads ' + JSON.stringify(noItem));
    /* "You no longer have that many." of WHAT (blind playtest 2026-10-31): the item the server named. */
    const short = M.IW.refusalText({ ok: false, error: 'insufficient_item', item: 'cooked_shrimp' });
    if (short !== 'Not enough Cooked Shrimp left') out.push('RW3 a short stack reads ' + JSON.stringify(short));
    return out;
  },
  RW4: async (M) => {
    const out = [];
    const cs = new M.CS.CharacterSession({ slot: 0, uid: 'u', server: { intents: null } });
    /* The edge's equip refusal (equip.js refusalBody: hr_apply's answer under `detail`), and an RPC's own detail. */
    const edge = await cs._settled({ ok: false, status: 409, body: { ok: false, error: 'requirement_not_met', stage: 'equip',
      detail: { ok: false, error: 'requirement_not_met', detail: { item_id: 'iron_platelegs' } } } });
    if (edge.error !== 'requirement_not_met' || edge.item !== 'iron_platelegs') out.push('RW4 the edge refusal came back as ' + JSON.stringify(edge));
    const rpc = await cs._settled({ ok: true, body: { ok: false, error: 'requirement_not_met', detail: { item_id: 'iron_platelegs' } } });
    if (rpc.item !== 'iron_platelegs') out.push('RW4 an RPC refusal came back as ' + JSON.stringify(rpc));
    const forged = await cs._settled({ ok: true, body: { ok: false, error: 'requirement_not_met', detail: { item_id: '<img>' } } });
    if (forged.item !== null) out.push('RW4 a malformed item id was handed on: ' + JSON.stringify(forged));
    return out;
  },
  RW5: async (M) => {
    /* Tyler 2026-10-24 ("Gear swapping isn't working"): the engine's mid-hunt equip refusal (equip.js: hunt_open, the
       verb echoed) reads as what to do, through the real session reader; another verb's hunt_open keeps its own line. */
    const out = [];
    const cs = new M.CS.CharacterSession({ slot: 0, uid: 'u', server: { intents: null } });
    const r = await cs._settled({ ok: false, status: 409, body: { ok: false, verb: 'equip', error: 'hunt_open' } });
    const said = M.IW.refusalText(r);
    if (said !== 'Leave the hunt to change gear') out.push('RW5 an equip mid-hunt reads ' + JSON.stringify(said) + ' (' + JSON.stringify(r) + ')');
    const other = M.IW.refusalText({ ok: false, error: 'hunt_open', verb: 'set_activity' });
    if (other !== M.RW.REFUSAL_WORDS.hunt_open) out.push('RW5 another verb\'s hunt_open reads ' + JSON.stringify(other));
    return out;
  },
  RW9: async (M) => {
    const out = [], full = { ok: false, error: 'bank_full', detail: { ok: false, error: 'bank_full', detail: { cap: 100, stacks: 101 } } };
    const cs = new M.CS.CharacterSession({ slot: 0, uid: 'u', server: { intents: null, rpc: async () => ({ ok: true, body: { ok: false, error: 'bank_full', cap: 100 } }) } });
    for (const verb of ['equip', 'shop_buy', 'cache_open']) {
      const said = M.IW.refusalText(await cs._settled({ ok: false, status: 409, body: { ...full, verb } }));
      if (said !== 'Bag full') out.push('RW9 ' + verb + ' with a full bag reads ' + JSON.stringify(said));
    }
    const put = M.IW.refusalText(await cs.moveStorage('oak_log', 1, 'deposit'));
    if (put !== 'Storage full') out.push('RW9 a deposit into a full Storage reads ' + JSON.stringify(put));
    return out;
  },
  RW6: async (M) => {
    /* a reset the server refuses in a hunt (hr_talent_reset): the press hands its verb on, so the line names what waits for town; a switched
       Talent and a saved build each say their own; the same code with no verb is still the hunt's line */
    const out = [];
    const account = { server: { rpc: async () => ({ ok: true, body: { ok: false, error: 'hunt_open' } }) } }, cs = { slot: 0, status: 'open' };
    const said = async (ask) => M.IW.refusalText(await ask());
    const lines = { 'a reset': [await said(() => M.TI.resetTalents(account, cs, 0)), 'Talents can only be reset in town.'],
      'a switched Talent': [await said(() => M.TI.learnTalents(account, cs, 'shield', { steps: {}, picks: {}, both: [], bonus: {} }, {}, null)), 'Talents can only be switched in town.'],
      'a saved build': [await said(() => M.TI.useBuild(account, cs, 2, 0)), 'Builds can only be changed in town.'] };
    for (const [what, [line, want]] of Object.entries(lines)) if (line !== want) out.push('RW6 ' + what + ' refused in a hunt reads ' + JSON.stringify(line) + ', want ' + JSON.stringify(want));
    const bare = M.IW.refusalText({ ok: false, error: 'hunt_open' });
    if (!bare || Object.values(lines).some(([, w]) => w === bare)) out.push('RW6 hunt_open with no verb reads ' + JSON.stringify(bare));
    return out;
  },
  RW7: async (M) => {
    const out = [];
    const seats = [{ seat: 1, name: 'Liss', error: 'hunt_open', hunt: 'millrace_sewer_called' }, { seat: 2, name: 'Tess', error: 'away' }, { seat: 3, error: 'no_stamina' }];
    const account = { characters: () => [], server: { rpc: async () => ({ ok: true, body: { ok: false, error: 'not_ready', seats } }) } };
    const cs = { slot: 0, status: 'open', read: () => undefined, async load() {}, async resync() {} };
    const call = Object.values(M.BC.BOSS_CALLS)[0], hall = Object.values(M.BH.BOSS_HALLS)[0];
    const WHO = "Liss is still hunting in The Rat King's Hall, Tess is away and A member has no stamina left";
    const c = await M.BI.callOut(account, cs, call.id, 1, 100), h = await M.BI.openHall(account, cs, hall.id);
    const said = [M.HU.roomRefused(M.CP.callRefusal(c, call), c), M.HU.roomRefused(M.HP.hallRefusal(h, hall), h)];
    if (said[0] !== 'Party not ready. Nothing was charged. ' + WHO + '.') out.push('RW7 a call the party was not ready for reads ' + JSON.stringify(said[0]));
    if (said[1] !== 'Party not ready. Nothing was used. ' + WHO + '.') out.push('RW7 a hall the party was not ready for reads ' + JSON.stringify(said[1]));
    /* 2130-party-start-rules.sql: a hero that fell in the party's hunt waits for its own player; a ground has a Join, a boss's room has none, so its line says the way in */
    const fell = [{ seat: 1, name: 'Mira', error: 'bold_own' }], ROOM = 'To enter a boss room after a death, Mira must leave the party and rejoin it.', JOIN = 'Each player must join a hunt past Depth 25 themselves.';
    const lines = { hall: M.HU.roomRefused('Party not ready.', { error: 'not_ready', seats: fell }), world: M.IW.refusalText({ error: 'not_ready', verb: 'world_boss_enter', seats: fell }),
      called: M.GA.leftWords({ left: fell }, true), notice: M.PE.noticeLine({ kind: 'stayed', who: 'Ann', hunt: call.hunt }, 'Mira', [{}]) };
    for (const [k, line] of Object.entries(lines)) if (!line.endsWith(ROOM) || line.includes(JOIN)) out.push('RW7 a fallen hero at a boss room (' + k + ') reads ' + JSON.stringify(line));
    for (const line of [M.GA.leftWords({ left: fell }), M.PE.noticeLine({ kind: 'stayed', who: 'Ann', hunt: 'millrace_sewer' }, 'Mira', [{}])]) if (!line.endsWith(JOIN) || line.includes(ROOM)) out.push('RW7 a fallen hero at a ground reads ' + JSON.stringify(line));
    if (M.HU.roomRefused('Party leader only', { error: 'call_leader', seats }) !== 'Party leader only') out.push('RW7 another refusal names seats');
    if (M.IW.refusalText({ error: 'not_ready', seats: seats.slice(1, 2) }) !== 'Hunt not started. Tess is away.') out.push('RW7 the party start reads ' + JSON.stringify(M.IW.refusalText({ error: 'not_ready', seats: seats.slice(1, 2) })));
    /* 1205-full-bag-stays-home.sql (fast-forward round 3 pass G): a seat at its bag cap holds the Start back, by name */
    const full = M.IW.refusalText({ error: 'not_ready', seats: [{ seat: 1, name: 'Gil', error: 'bag_full' }] });
    if (full !== 'Hunt not started. Gil has no space left in the bag or Storage.') out.push('RW7 a full bag holding the start back reads ' + JSON.stringify(full));
    return out;
  },
  RW10: (M) => {
    const out = [], bodies = latestBodies(M.root), codes = new Set();
    for (const f of ['hr_party_seat_ready', 'hr_hunt_enter_check', 'hr_hunt_admit', 'hr_play_refusal']) {
      if (!bodies.has(f)) out.push('RW10 the walk no longer finds ' + f);
      for (const m of (bodies.get(f) || '').matchAll(/(?<!>)'error',\s*'([a-z0-9_]+)'/g)) codes.add(m[1]);
    }
    const says = (error) => M.IW.seatsWhy({ error: 'not_ready', seats: [{ seat: 1, name: 'Oren', error }] });
    if (says('zz_never_a_code') !== 'Oren is not ready') out.push('RW10 CONTROL: an unknown reason reads ' + JSON.stringify(says('zz_never_a_code')));
    for (const c of codes) if (!SEAT_NEVER.includes(c) && says(c) === 'Oren is not ready') out.push('RW10 a seat held back by ' + c + ' reads only "is not ready"');
    for (const c of ['away', 'trade_job_open', 'bag_full', 'too_many_playing']) if (!codes.has(c)) out.push('RW10 the walk no longer finds ' + c + ': the extraction lost a source');
    if (says('trade_job_open') !== 'Oren is busy in town') out.push('RW10 a hero at a job reads ' + JSON.stringify(says('trade_job_open')));
    return out;
  },
  RW8: (M) => {
    const out = [], names = M.HT.PROPERTY_TIERS.map((t) => t.name);
    const asks = (w) => /^(Requires|Needs|You need)\b/.test(w) && (names.some((n) => new RegExp('\\b' + n + '\\b').test(w)) || /\b(?:home|house)\b/i.test(w));
    const walk = (v, at) => { if (typeof v === 'string') { if (asks(v) && !v.includes('in the House window')) out.push('RW8 ' + at + ' asks for a home without its source: ' + JSON.stringify(v)); }
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, at + '.' + k); };
    for (const [k, v] of Object.entries(M.RW)) walk(v, k);
    if (!(M.RW.REFUSAL_VERB_WORDS.house_dummy.no_home || '').includes('in the House window')) out.push('RW8 the dummy refusal lost its source');
    return out;
  },
};

async function run(root) {
  const M = await load(root);
  const out = [];
  for (const [k, fn] of Object.entries(CLAIMS)) { try { out.push(...(await fn(M))); } catch (e) { out.push(k + ' threw ' + (e && e.stack || e)); } }
  return out;
}

const MUTANTS = [
  ['RW10', 'a hero at a job is only "not ready"', 'src/shell/intent-words.js', " trade_job_open: t('shell.is_busy_in_town'),", ''],
  ['RW8', 'the dummy asks for a home by name only (Tyler 12-06)', 'src/data/refusal-words.js', "no_home: 'Requires a House. Buy one in the House window.'", "no_home: 'Requires the House'"],
  ['RW8', 'a deed refusal drops its source', 'src/data/refusal-words.js', "prereq_property_tier: 'Requires a larger house. Upgrade it in the House window.'", "prereq_property_tier: 'Requires the next home'"],
  ['RW7', 'a boss room names nobody (QA pass 11 B)', 'src/shell/windows/hunts.js', "return why ? [said + ' ' + why + '.', ownPressWords(r.seats, true)].filter(Boolean).join(' ') : said;", 'return said;'],
  ['RW7', 'a boss room never says how a fallen hero gets in', 'src/shell/intent-words.js', "room ? t('hunts.stay_room'", "false ? t('hunts.stay_room'"],
  ['RW7', 'the notice of a boss room names a Join it has not', 'src/shell/party-end-lines.js', 'n.hunt && roomOfHunt(n.hunt) ? t(', 'false ? t('],
  ['RW7', 'the hall drops its seats', 'src/session/boss-intents.js', 'return Object.assign(r, { verb: r.verb || HALL_VERB, seats: seatsOf(body || {}) });', 'return Object.assign(r, { verb: r.verb || HALL_VERB, seats: [] });'],
  ['RW7', 'any refusal names seats', 'src/shell/intent-words.js', "const seats = r && r.error === 'not_ready' && Array.isArray(r.seats) ? r.seats : [];", 'const seats = r && Array.isArray(r.seats) ? r.seats : [];'],
  ['RW1', 'the Iron Platelegs code loses its line and its family', 'src/data/refusal-words.js', "  requirement_not_met: 'Requirement not met',\n", ''],
  ['RW1', 'the bad_* family is gone', 'src/data/refusal-words.js', "  [/^(bad|missing)_[a-z0-9_]+$|_shape$|^unknown_(verb|op|delta_key|rpc)$/, 'The action could not be completed. Nothing changed.'],\n", ''],
  ['RW1', 'a Talents problem loses its line (a code only hr_talent_problem returns)', 'src/data/refusal-words.js', "  needs_reset: 'Requires a Reset. Learned Talents stay learned until then.',\n", ''],
  ['RW1', 'the old one-word fallback for every unlisted code','src/shell/intent-words.js', '  return (typeof code === \'string\' && familyWords(code)) || say(REFUSAL_FALLBACK);', '  return say(REFUSAL_FALLBACK);'],
  ['RW2', 'the fallback says nothing about what changed', 'src/data/refusal-words.js', "export const REFUSAL_FALLBACK = 'The action failed. Nothing changed.';", "export const REFUSAL_FALLBACK = 'Not done: the server refused it.';"],
  ['RW3', 'the requirement is not said with its numbers', 'src/shell/intent-words.js', '    const w = requirementWords(r.item, cs, r.counts);', '    const w = null;'],
  ['RW3', 'the refusal\'s own number is not read', 'src/shell/intent-words.js', '  if (it && it.reqSkill && counts && Number.isInteger(counts.have) && counts.need === it.reqLv) return said(', '  if (false) return said('],
  ['RW3', 'the hero\'s own level is not read', 'src/shell/intent-words.js', '  const need = it ? needOf(item, cs ? skillsOf(cs) : null, lv ? lv.level : null) : null;', '  const need = it ? needOf(item, null, null) : null;'],
  ['RW3', 'a Level requirement reads as a skill', 'src/shell/item-lore.js', "  return level ? t(known ? 'item.need_level_have'", "  return false ? t(known ? 'item.need_level_have'"],
  ['RW9', 'the engine\'s full bag reads as Storage', 'src/data/refusal-words.js', "  bank_full: 'Bag full',", "  bank_full: 'Storage full',"],
  ['RW9', 'a full Storage reads as the bag', 'src/session/character-session.js', ", verb: 'bank_move' };", ' };'],
  ['RW5', 'an equip mid-hunt reads as the generic hunt line', 'src/shell/intent-words.js', '  return refusalWords(r && r.error, r && r.verb, serverNowOf(cs));', '  return refusalWords(r && r.error, undefined, serverNowOf(cs));'],
  ['RW5', 'the session drops the verb', 'src/session/refusal.js', "    verb: typeof b.verb === 'string' && /^[a-z_]{1,32}$/.test(b.verb) ? b.verb : null,\n", ''],
  ['RW6', 'the Talents press drops its verb', 'src/session/talent-intents.js', "|| 'refused', verb };", "|| 'refused' };"],
  ['RW6', 'the reset loses its own line', 'src/data/refusal-words.js', "hunt_open: 'Talents can only be reset in town.' }", '}'],
  ['RW4', 'the session drops the item', 'src/session/refusal.js', '    field: typeof b.field === \'string\' ? b.field.slice(0, 32) : null, item,\n', '    field: typeof b.field === \'string\' ? b.field.slice(0, 32) : null,\n'],
];

if (process.argv.includes('--mutate')) {
  let missed = 0;
  for (const [claim, name, file, from, to] of MUTANTS) {
    const tmp = mkdtempSync(join(tmpdir(), 'rw-'));
    try {
      for (const d of ['src', 'supabase']) cpSync(join(ROOT, d), join(tmp, d), { recursive: true });
      const p = join(tmp, file);
      const s = readFileSync(p, 'utf8');
      if (s.split(from).length !== 2) { console.log('  HARNESS anchor moved: ' + name); missed++; continue; }
      writeFileSync(p, s.replace(from, () => to));
      const red = (await run(tmp)).filter((x) => x.startsWith(claim));
      console.log((red.length ? '  RED (good) ' : '  MISSED     ') + claim + ' ' + name);
      if (!red.length) missed++;
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log('refusal-words --mutate: ' + MUTANTS.length + ' mutants, ' + missed + ' missed');
  process.exit(missed ? 1 : 0);
}

const problems = await run(ROOT);
if (problems.length) { for (const p of problems) console.log('  ✗ ' + p); console.log('refusal-words: RED'); process.exit(1); }
console.log('refusal-words: OK — ' + clientCodes(ROOT).size + ' refusal codes the client can receive, each with plain words');
