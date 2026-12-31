#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tower-iron.mjs — THE BURNING TOWER AND THE CATACOMBS UNDER THE NEW INTERFACE (?ui=iron; the owner's approved prototype, 2026-12-22):
// src/shell/windows/tower-iron.js and tower-iron/*, its sheet src/styles/iron-tower.css, and src/session/tower-starts.js.
//
//   node tests/tower-iron.mjs                every rule: TI-1 on the server's own SQL, the rest in the real page on a stub server
//   node tests/tower-iron.mjs --mutate       every planted defect must turn its rule RED
//   ... --rules=TI-2,TI-6                  only these rules
//   ... --shots DIR                          the window in each state at each size, for the visual gate
//
//   TI-1  WHO HOLDS THE START BACK IS THE SERVER'S RULE: over 400 random parties, hr_run_record and hr_mode_checkpoints (their bodies read out of the
//         migrations, run on PGlite) list no start past what startsNext says, the heroes it names clearing the landing it names opens exactly the start it
//         names, and any one of them left behind opens nothing
//   TI-20 Equip Upgrades' On and Off stand side by side at the door in Portuguese and Polish (the 50-party audit, 2026-12-26: Off fell under On)
//   TI-2  at 1366x768 and 1920x1080, both tabs: the start and the primary press whole in the window with no scrolling, over no action bar, no text under
//         12 px in the page and no line of it cut; the three plates, the next Keeper and the unlock line in view
//   TI-3  the line names exactly the heroes under the landing; all of them reads All heroes; a hero alone is named; none is said while a climb runs
//   TI-4  the next key is shown where the next Keeper holds none (Floor 20 of a first key at Floor 40), and the next metal where he does; the first clear's
//         gold only while the account is owed it (`first_paid`)
//   TI-5  Enter sends ONE hr_tower_start with the picked checkpoint, the Catacombs' ONE hr_catacomb_start with the wing and the door; a landing the server
//         lists is a press that moves the pick, one it does not is none
//   TI-6  a climb under way: its floor, Watch and Leave Climb in the foot; Leave asks first, Cancel sends nothing, the yes sends one Leave
//   TI-7  off is said: not the leader, a seat under the Level by name; under the Level alone the page is what the door asks, with no press
//   TI-12 a job holds the door: Stop Job stands beside the reason in both tabs, sends one end, and then Enter is on (2026-12-24)
//   TI-21 heroes of the party in training and at a job: each reason, every name and its own Stop stand over Enter in both tabs and three languages (Tyler 2026-12-27)
//   TI-8  the Hearth Chest tab loads its own body; the Story opens over any tab and closes
//   TI-11 a display between two sizes (Windows at 125%, Interface Size at 140%): the shaft is drawn as one picture on whole device px, its labels, Keepers and
//         heroes stand on it, and it opens with the viewed hero in view (2026-12-23: the walls ran out under them)
//   TI-22 the Tower goes on past its drawing: the last landing drawn says of how many, and the page counts its floors
//   TI-9  the switch off: the live window as it was, and the new sheet, code and drawings never asked for
//   TI-10 WHAT ENDS IS TOLD ON THE APPROVED REPORT (town review 2026-12-23 T92, T93: both ended in today's card, and a climb's filled the screen): a climb's and a
//         training session's, each under its own name (a world boss's hunt with its Event Points, and the event named where it ended the hunt), with its figures, rows, keys and presses, none of today's boxes, and the whole window in a 1366x768 screen
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-77 | Burning Tower under the new interface - who holds the start back, the press in view, one start a press, Leave asks first
// ci-run: node tests/tower-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tower-iron.mjs --mutate
// mutant-anchors: src/session/world-boss-sections.js src/shell/windows/report-side.js src/session/tower-starts.js src/shell/windows/tower-iron.js src/shell/windows/tower-iron/parts.js src/shell/windows/tower-iron/climb.js src/shell/windows/tower.js src/styles/iron-tower.css src/shell/windows/report-ends.js src/shell/windows/report-kind.js src/shell/windows/hunt-summary.js src/shell/windows/hunt-summary-iron.js src/shell/windows/report-foot.js src/hunt-view/summary-recorder.js src/styles/report.css src/shell/windows/tower-iron/shaft.js
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { wait, sent, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { ROOT, tradeJobsFixture } from './_client-harness.mjs';
import { pressBar } from './_bar.mjs';

const W = '[data-hs-win="tower"] ', HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const SID = '0c0c0c0c-0000-4000-8000-00000000c11b', BONE = 'unmarked_bone_wing', FLOODED = 'unmarked_flooded_wing';
const METALS = [['bronze', 40], ['silver', 80], ['gold', 120], ['platinum', 140]];
const PAYS = { xp_pm: 375, coin: false, drops: false, bestiary: false, death_loss_pm: 0, blessings: false, stamina: true };
const keyRow = (key, item, name, from, family, ground, held) => ({ key, item, name, from, family, ground, skill_plus: 1, held: { bag: held, storage: 0, ring: 0 }, base_pm: 160, chance_ppm: 160000, stokes_default: 0, stokes: [], inside: {}, ready: true, gear: family === 'tower' ? 'weapon' : 'armor' });
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const chest = () => ({ on: true, dry: 0, opens: 0, per_call: 20, own_pm: 500, own_family: 'sword', warmth_pm: 1000, week_ends: new Date(Date.now() + 3 * 864e5).toISOString(), cinders: { bag: 0, storage: 0, ring: 0 },
  families: [{ family: 'tower', name: 'Tower', max: 6, held_max: 120, opened: 1, held: 0 }, { family: 'catacomb', name: 'Catacomb', max: 6, held_max: 120, opened: 2, held: 2 }],
  keys: METALS.map(([m, f]) => keyRow(m, 'tower_key_' + m, cap(m) + ' Key', f, 'tower', 'the_burning_tower', 0))
    .concat(METALS.map(([m, f], i) => keyRow('waterlogged_' + m, 'waterlogged_key_' + m, cap(m) + ' Waterlogged Key', f, 'catacomb', FLOODED, i ? 0 : 2)), METALS.map(([m, f]) => keyRow('bone_' + m, 'bone_key_' + m, cap(m) + ' Bone Key', f, 'catacomb', BONE, 0))) });
const steps = (best) => Array.from({ length: Math.floor(best / 10) + 1 }, (_, i) => i * 10);
const NAMES = ['Brannoc', 'Maela', 'Tamsin'], FITS = ['berserker', 'sorcerer', 'ranger'];
/* the envelope of `me` with the other seats at `others`, both runs at the same numbers unless said */
const world = ({ me = 37, others = [37, 31, 24], run = null, leader = 0, short = [], level = 25, paid, cat = [26, 26, 21, 14], top = 300 } = {}) => (e) => {
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
  e.company = { wear_upgrades: true, keep_going: true, heroes: others.length + 1 };
  const seats = others.map((f, i) => ({ seat: i + 1, name: NAMES[i], outfit: FITS[i] }));
  if (others.length) e.party = { id: '0a0a0a0a-0000-4000-8000-0000000a7a17', members: [{ seat: 0, name: 'Tyler' }, ...seats], self_seat: 0, leader_seat: leader, max: 4 };
  e.tower = { hunt: 'the_burning_tower', rules: { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: top }, pays: PAYS, best_floor: me, record: me, checkpoints: steps(Math.min(me, ...others)),
    run: run === null ? null : { session: SID, start: 21, top: run - 1, floors: 4, floor: run }, last: null, party: seats.map((s, i) => ({ ...s, floor: run === null ? others[i] : run })), chest: chest(),
    field: { rank: 214, above: [{ name: 'Osric', floor: 41, outfit: 'knight' }], below: [] }, ...(paid === undefined ? {} : { first_paid: paid }) };
  e.catacomb = { wings: [{ wing: 'flooded', hunt: FLOODED, name: 'Flooded Wing', best: cat[0], record: cat[0], checkpoints: steps(Math.min(cat[0], ...cat.slice(1, 1 + others.length))), last_start: null }, { wing: 'bone', hunt: BONE, name: 'Bone Wing', best: 12, record: 12, checkpoints: [0, 10], last_start: null }],
    last_wing: 'flooded', rules: { room_size: 5, door_every: 10, room_limit_ms: 180000, door_limit_ms: 600000, room_top: 300 }, gate: { need: 10, level, ok: level >= 10 && !short.length, short }, pays: PAYS, run: null,
    last: { session: SID, wing: 'flooded', start: 11, top: 26, floors: 16, end_reason: 'died', ended_at: new Date().toISOString(), keys: [], withheld: 0 },
    party: seats.map((s, i) => ({ ...s, best: { flooded: cat[i + 1], bone: 12 } })), field: { solo: { rank: 88, above: [], below: [] }, party: { rank: 41, above: [], below: [] } }, chest: chest() };
  e.entry_gates = { tower: { need: 10, level, ok: level >= 10 && !short.length, short }, calls: {} };
  e.hunt_after = { choice: 'wait', skill: null, grace_s: 60, job: null, now: null, last: null };
  if (run !== null) e.hunt = { session_id: SID, hunt_id: 'the_burning_tower', ended: false, session: { id: SID, hunt: 'the_burning_tower', phase: 'live', preset: 0, entered_at: new Date(Date.now() - 6e5).toISOString() } };
};
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const openTower = async (page) => { await pressBar(page, 'tower'); return wait(page, (q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).position === 'relative' && e.clientHeight > 60; }, W + '.bt-pane:not([hidden]) .bt-shaft', 9000); };
const tab = async (page, id) => { await page.click(W + '.ik-tab[data-tab="' + id + '"]'); await page.waitForTimeout(350); };
const SIZES = [{ width: 1366, height: 768 }, { width: 1911, height: 936 }, { width: 1920, height: 1080 }];

/* the page as a player sees it */
const LOOK = (w) => {
  const pane = document.querySelector(w + '.bt-pane:not([hidden])'), win = pane.closest('.hs-win').getBoundingClientRect(), bar = document.querySelector('.hb-bar'), side = pane.querySelector('.bt-side').getBoundingClientRect();
  const said = (q) => { const e = pane.querySelector(q); return e && e.getClientRects().length ? e.textContent.trim() : ''; };
  const whole = (q) => { const e = pane.querySelector(q); if (!e || !e.getClientRects().length) return false; const b = e.getBoundingClientRect(); return b.height > 8 && b.top >= win.top && b.bottom <= win.bottom && b.right <= win.right; };
  const top = (q) => { const e = pane.querySelector(q); return !!e && e.getClientRects().length > 0 && e.getBoundingClientRect().bottom <= side.bottom + 1; };
  const lines = Array.from(pane.querySelectorAll('.bt-side *, .bt-foot *')).filter((e) => e.children.length === 0 && e.textContent.trim() && e.getClientRects().length);
  const go = pane.querySelector('.bt-go');
  /* a head in view with the first line under it out of view (the owner's window, 2026-12-23: Key Tiers over nothing) */
  const bare = Array.from(pane.querySelectorAll('.bt-side .ik-sec')).filter((h) => { let n = h.nextElementSibling; while (n && !n.getClientRects().length) n = n.nextElementSibling; return !!n && h.getClientRects().length > 0 && h.getBoundingClientRect().top < side.bottom - 4 && n.getBoundingClientRect().top >= side.bottom - 4; }).map((h) => h.textContent);
  return { bare, plates: Array.from(pane.querySelectorAll('.bt-pl')).map((p) => Array.from(p.children).map((c) => c.textContent).join(' / ')), keeper: said('.bt-keeper'), nx: said('.bt-nx'), head: said('.bt-unlock .ik-sec'), need: said('.bt-need'),
    low: Array.from(pane.querySelectorAll('.bt-lim.is-low b')).map((b) => b.textContent), why: said('.bt-why'), facts: said('.bt-facts'), run: said('.bt-run'), go: go && go.getClientRects().length ? (go.disabled ? 'off' : go.textContent) : '',
    seen: ['.bt-go', '.bt-start select', '.bt-door .hw-after-pick'].filter((q) => !whole(q)), under: ['.bt-plates', '.bt-keeper', '.bt-need'].filter((q) => !top(q)),
    over: !!bar && win.bottom > bar.getBoundingClientRect().top + 1, small: lines.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.textContent.slice(0, 30)),
    cut: lines.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && e.tagName !== 'OPTION').map((e) => e.textContent.slice(0, 40)), picks: Array.from(pane.querySelectorAll('button.bt-lb')).map((b) => b.getAttribute('data-landing') + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')) };
};

/* TI-10: a climb knocked out on Floor 33 past an old best of 27, and 45 minutes at the yard that raised Melee from 13 to 14 */
const ended = (e, hunt, reason, ms) => { const at = Date.now(), end = new Date(at).toISOString(), from = new Date(at - ms).toISOString(); e.hunt = { session_id: SID, hunt_id: hunt, ended: true, session: { id: SID, hunt, phase: 'ended', preset: 0, entered_at: from, ended_at: end, end_reason: reason } }; };
const climbed = (e) => { world({ me: 32, others: [], paid: 30 })(e); ended(e, 'the_burning_tower', 'died', 780000);
  e.tower.last = { session: SID, start: 21, top: 32, floors: 12, end_reason: 'died', ended_at: new Date().toISOString(), keys: [{ landing: 30, key: 'bronze' }], withheld: 0, first_gold: 5000, best_before: 27, board: { rank: 12, passed: 0, name: null } }; };
/* ...and with another hero of the party still in there (awkward moments B11: "Descent Complete" and Descend Again over a hero who fights on) */
const outFirst = (e) => { climbed(e); e.party = { id: 'aaaaaaaa-0000-4000-8000-0000000000a7', leader_seat: 0, self_seat: 0, max: 4, hunt: 'the_burning_tower', leave_together: true, invited: [],
  members: ['Tyler', 'Mira'].map((name, seat) => ({ seat, name, level: 20, role: 'tank', hunting: seat === 1, away: false, online: true })) }; };
/* ...and the same Tower while the party still climbs (hunting review H108: "Climb again" and "Continue Hunting" beside a climb still on) */
const climbing = world({ run: 22, others: [] });
const trained = (e) => { world({ others: [] })(e); ended(e, 'training_yard_melee', 'left', 2700000);
  e.training = Object.assign({ skills: ['melee', 'ranged', 'magic', 'defense'], quotes: [] }, e.training, { run: null, last_stop: { session: SID, reason: 'left', skill: 'melee', at: new Date().toISOString(), xp: 27240, paid: 1700, level: 14, from: 13 } }); };
/* ...with four Rares of earlier hunts still sealed: a training finds none, and they stood where its skill is told (town review T112) */
const sealsWait = (e) => { trained(e); e.pieces = { sell_left: 60, give_left: 5, auto_open: false, pieces: [1, 2, 3, 4].map((n) => ({ id: '7c1e2a90-4d3b-4f6a-9b1c-00000000000' + n, rarity: 'rare', unopened: true, found_by: 0, session: '7c1e2a90-4d3b-4f6a-9b1c-0000000000aa', at_ms: Date.now() - 864e5 - n })) }; };
const MELEE_14 = Object.freeze({ xp: 205641, gained: 27240 });   // Level 14, and 13 before what the session gained (src/core/xp.js)
/* ...and the yard while Melee still trains (hunting review H132: "Hunting Now" and a Net Profit of 0 gp beside a panel that said 1,700 gp paid) */
const training = (e) => { const was = e.hunt_analyzer; world({ others: [] })(e); const from = new Date(Date.now() - 2700000).toISOString();
  e.hunt = { session_id: SID, hunt_id: 'training_yard_melee', ended: false, session: { id: SID, hunt: 'training_yard_melee', phase: 'hunting', preset: 0, entered_at: from, tally: { xp: { melee: MELEE_14.gained } } } };
  e.skills = Object.assign({}, e.skills, { melee: { xp: MELEE_14.xp, level: 14 } });
  e.training = Object.assign({ skills: ['melee', 'ranged', 'magic', 'defense'], quotes: [] }, e.training, { run: { skill: 'melee', where: 'yard', since: from, fee_h: 1700, paid: 1700 }, last_stop: null });
  e.hunt_analyzer = Object.assign({}, was, { hunt_ms: 2700000 }); };
/* ...and a called boss fight lost at 48%, his minions alive (awkward moments A4: its cost and what it came to stood as loose lines; its Tip ran out of the column) */
const lost = (e) => { world({ others: [] })(e); ended(e, 'millrace_sewer_called', 'died', 120000); const s = e.hunt.session;
  s.tally = { fight: { boss_pm: 480, fired: { eat: 3 } } }; s.call = e.hunt.call = { fights: 1, fight: 1, won: 0, paid_gold: 0, paid_stamina_ms: 120000 }; };
/* ...and a hunt against the world boss the event's end sent home (played 2026-12-23: no Event Points, and "Left the hunt"), then one still on (1796) */
const pond = (e, home) => { e.world_boss = { hunt: 'mill_pond', min_level: 13, live: !home, rehearsal: false, starts: null, ends: null, next: null, pool: null, points: 5478, marks: [], due: home ? 2 : 0, buff_until: null, last: { session: SID, points: 420, home } }; };
const bossOver = (e) => { world({ others: [] })(e); ended(e, 'mill_pond', 'left', 1500000); pond(e, new Date(Date.now() - 60000).toISOString()); };
const bossOn = (e) => { const was = e.hunt_analyzer; world({ others: [] })(e); e.hunt = { session_id: SID, hunt_id: 'mill_pond', ended: false, session: { id: SID, hunt: 'mill_pond', phase: 'hunting', preset: 0, entered_at: new Date(Date.now() - 1500000).toISOString(), tally: {} } }; e.hunt_analyzer = was; pond(e, null); };
const ENDS = [
  ['climb', climbed, { title: 'Climb Report', kick: 'Climb Complete', head: 'New Best / Floor 32', rows: ['Floors Cleared: 21 to 32', 'Knocked Out: Floor 33', 'Monster Level: 33', 'XP Lost: None', 'First-Clear Reward: 5,000 gp'], keys: ['Bronze Key, Floor 30'],
    presses: ['Return to Town', 'Climb Again', 'View Hearth Chest*'] }],
  ['climb another hero is still on', outFirst, { title: 'Climb Report', kick: 'Knocked Out', head: 'New Best / Floor 32', presses: ['Return to Town', 'View Hearth Chest*'] }],
  ['training', trained, { title: 'Training Report', kick: 'Training Complete', head: 'Melee / Level 13 → 14', rows: ['Skill: Melee', 'Levels Gained: 1', 'Location: Training Yard'], keys: [], figs: ['Duration 45m', 'XP Gained 27,240', 'Total Cost 1,700 gp'],
    presses: ['Train Again*', 'Close'] }],
  ['training, Seals waiting', sealsWait, { title: 'Training Report', kick: 'Training Complete', head: 'Melee / Level 13 → 14', rows: ['Skill: Melee', 'Levels Gained: 1', 'Location: Training Yard'], keys: [], figs: ['Duration 45m', 'XP Gained 27,240', 'Total Cost 1,700 gp'],
    presses: ['Train Again*', 'Close'] }],
  ['training still on', training, { title: 'Training Report', kick: 'Training', rows: ['Skill: Melee', 'Levels Gained: 1', 'Location: Training Yard'], keys: [], figs: ['Duration 45m', 'XP Gained 27,240', 'Total Cost 1,700 gp'], presses: ['Close'] }, '.re-top', SIZES[1]],   // under today's hunt strip, which this fixture's town keeps, 1366 has 6 px too few
  ['boss fight', lost, { title: 'Hunt Report', boss: ['Fight lost: ', 'Paid 2m of stamina: ', 'Lost with minions alive, boss at 48% HP: ', 'Area attacks cast: 0', 'Tip: Use area abilities or set Target to Lowest HP to clear minions'] }, '.rp-kick'],
  ['world boss', bossOver, { title: 'Hunt Report', why: 'Event ended', bossHead: 'World Boss', boss: ['Event Points: +420', 'Rewards: Ready'], shut: ['Hunt Again', 'Event ended'] }, '.rp-kick'],
  ['world boss still on', bossOn, { title: 'Hunt Report', bossHead: 'World Boss', boss: ['Event Points: +420'] }, '.rp-kick'],
  ['climb still on', climbing, { title: 'Climb Report', kick: 'Climbing', keys: [], presses: ['Close'] }, '.rp-kick'],
];
const REPORT = (w) => {
  const win = document.querySelector(w), seen = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden', all = (q) => Array.from(win.querySelectorAll(q)).filter(seen), said = (q) => all(q).map((e) => e.textContent.trim()).join(' '), body = win.querySelector('.hs-win-body');
  return { title: win.querySelector('.hs-win-name').textContent, kick: said('.rp-kick'), head: said('.re-top .rn-kick') + ' / ' + said('.re-top h3'), figs: all('.rp-figs > div').map((d) => d.children[0].textContent + ' ' + d.children[1].textContent),
    why: said('.hsum-reason'), bossHead: said('.rp-boss .ik-sec span'), shut: [all('.hsum-actions > button').filter((b) => b.disabled).map((b) => b.textContent.trim()).join(), said('.hh-intent-msg')],
    rows: all('.re-rows .ik-row').map((r) => r.firstElementChild.textContent + ': ' + r.lastElementChild.textContent), boss: all('.rp-boss .ik-row').map((r) => r.firstElementChild.textContent + ': ' + r.lastElementChild.textContent), keys: all('.re-keys li').map((l) => l.querySelector('b').textContent + ', ' + l.querySelector('small').textContent),
    presses: all('.hsum-actions > button').map((b) => b.textContent.trim() + (b.classList.contains('is-primary') ? '*' : '')), off: all('.hsum-foot > .hh-intent-msg').map((e) => { const mid = (x) => { const r = x.getBoundingClientRect(); return (r.top + r.bottom) / 2; }; return Math.round(Math.abs(mid(e) - mid(win.querySelector('.hsum-actions')))); }).filter((n) => n > 2), out: all('.rr-left .ik-row > *').filter((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right > win.querySelector('.rr-left').getBoundingClientRect().right + 1; }).map((e) => e.textContent), old: all('.hres, .hsum-climb, .hsum-party, .hsum-series, .hsum-loss').map((e) => e.className), bottom: Math.round(win.getBoundingClientRect().bottom), over: body.scrollHeight - body.clientHeight };
};

/* TI-1: the server's own two functions, their text read out of the files that last made them, on three tables and a party finder of their shape */
async function serverRule(overrides) {
  const out = [], body = async (file, name) => { const s = await readFile(join(ROOT, 'supabase/migrations', file), 'utf8'), at = s.indexOf('create or replace function public.' + name + '('), end = s.indexOf('end $$;', at); if (at < 0 || end < 0) throw new Error('tower-iron: ' + name + ' is not in ' + file); return s.slice(at, end + 7); };
  let mod;
  if (overrides && overrides['src/session/tower-starts.js']) mod = await import('data:text/javascript,' + encodeURIComponent(overrides['src/session/tower-starts.js']));
  else mod = await import('../src/session/tower-starts.js');
  const db = new PGlite();
  try {
    await db.exec(`create table public.hr_session_modes (mode_id text primary key, checkpoint_every int); insert into public.hr_session_modes values ('burning_tower', 10);
      create table public.hunt_party_members (party_id uuid, user_id uuid, slot int, seat int); create table public.tower_progress (user_id uuid, slot int, hunt_id text, best_floor int);
      create function public.hr_hunt_party_of(p_user uuid, p_slot int) returns uuid language sql stable as $$ select party_id from public.hunt_party_members where user_id = p_user and slot = p_slot $$;`);
    await db.exec(await body('2027-04-24-tower-climb.sql', 'hr_mode_checkpoints'));
    await db.exec(await body('2027-05-08-catacombs.sql', 'hr_run_record'));
    let seed = 7;
    const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
    const uid = '00000000-0000-4000-8000-00000000000a', pid = '00000000-0000-4000-8000-0000000000aa';
    /* the starts the server would list for these bests (null: a hero who never ran it) */
    const starts = async (bests, party) => {
      await db.exec('delete from public.hunt_party_members; delete from public.tower_progress;');
      for (let i = 0; i < bests.length; i++) {
        if (party) await db.query('insert into public.hunt_party_members values ($1, $2, $3, $3)', [pid, uid, i]);
        if (bests[i] !== null) await db.query('insert into public.tower_progress values ($1, $2, $3, $4)', [uid, i, 'g', bests[i]]);
      }
      return (await db.query("select public.hr_mode_checkpoints('burning_tower', public.hr_run_record($1, 0, 'g')) as c", [uid])).rows[0].c;
    };
    for (let k = 0; k < 400 && out.length < 3; k++) {
      const n = 1 + rnd(4), base = rnd(12) * 10, bests = Array.from({ length: n }, () => (rnd(8) === 0 ? null : base + rnd(35))), list = await starts(bests, n > 1), heroes = bests.map((b, i) => ({ name: 'h' + i, best: b || 0 }));
      const s = mod.startsNext({ every: 10, top: 1000, checkpoints: list, heroes }), at = JSON.stringify(bests);
      if (!s) { out.push('TI-1 ' + at + ' says nothing beside the server\'s ' + list.join()); continue; }
      if (list[list.length - 1] !== s.low || s.start !== s.need + 1 || list.includes(s.need)) out.push('TI-1 ' + at + ' reads a next start of ' + s.start + ', the server lists ' + list.join());
      const names = s.short, lift = (skip) => bests.map((b, i) => (names.includes('h' + i) && 'h' + i !== skip ? Math.max(b || 0, s.need) : b));
      if (!names.length || !(await starts(lift(null), n > 1)).includes(s.need)) out.push('TI-1 ' + at + ': ' + names.join(' and ') + ' clearing ' + s.need + ' does not open it on the server');
      const left = names[rnd(names.length)];
      if (left && (await starts(lift(left), n > 1)).includes(s.need)) out.push('TI-1 ' + at + ' names ' + left + ', whom the server does not wait for');
      if (s.all !== (names.length === n)) out.push('TI-1 ' + at + ' says all: ' + s.all);
    }
    if (mod.startsNext({ every: 10, top: 1000, checkpoints: [0, 10], heroes: [{ name: 'a', best: 47 }] })) out.push('TI-1 a list the bests on screen do not explain is spoken for');
  } finally { await db.close(); }
  return out;
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('TI-1')) fails.push(...await serverRule(overrides));
    const play = async (id, env, viewport, body) => {
      const { ctx, page, errors, s, up } = await open({ viewport: viewport || SIZES[0], before: iron, mutateEnv: env, shippedFonts: true });
      if (!up || !(await openTower(page))) fails.push(id + ' CONTROL: the Tower did not open');
      else await body(page, s, () => page.evaluate(LOOK, W));
      if (errors.length) fails.push(id + ' console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    };
    if (runs('TI-20')) for (const lang of ['pt-BR', 'pl-PL']) for (const viewport of [SIZES[0], SIZES[2]]) {
      const { ctx, page, up } = await open({ viewport, shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: (e) => { world({ paid: 30 })(e); e.company = { wear_upgrades: true, keep_going: false, if_one_falls: 'all_home', heroes: 4 }; } }), at = ' in ' + lang + ' at ' + viewport.width;
      if (!up || !(await openTower(page))) fails.push('TI-20 CONTROL: the Tower did not open' + at);
      else {
        await page.waitForTimeout(400);
        const r = await page.evaluate((w) => { const line = [...document.querySelectorAll(w + '.bt-door .hw-after-wear')].find((e) => e.getClientRects().length); if (!line) return null; const b = [...line.querySelectorAll('.hh-seg')].map((e) => e.getBoundingClientRect()), n = line.querySelector('.hw-after-wear-name'), box = line.getBoundingClientRect();
          return { tops: b.map((x) => Math.round(x.top)), past: Math.round(b[b.length - 1].right - box.right), name: n.scrollWidth <= n.clientWidth + 1 }; }, W);
        await shot(page, 'tower-iron-switch-' + lang + '-' + viewport.width);
        if (!r) fails.push('TI-20 CONTROL: no Equip Upgrades line' + at);
        else if (new Set(r.tops).size !== 1 || r.past > 1 || !r.name) fails.push('TI-20 On and Off do not stand as one switch' + at + ': ' + JSON.stringify(r));
      }
      await ctx.close();
    }
    if (runs('TI-2', 'TI-3', 'TI-4')) for (const v of SIZES) await play('TI-2', world({ paid: 30 }), v, async (page, s, look) => {
      for (const id of ['climb', 'catacomb']) {
        if (id !== 'climb') await tab(page, id);
        await page.waitForTimeout(500);
        const r = await look(), at = ' on ' + id + ' at ' + v.width + ': ';
        await shot(page, 'tower-iron-' + id + '-' + v.width);
        if (r.go !== (id === 'climb' ? 'Enter Tower' : 'Enter Catacombs') || r.seen.length || r.over || r.under.length) fails.push('TI-2 out of view' + at + JSON.stringify([r.go, r.seen, r.under, r.over]));
        if (r.small.length || r.cut.length || r.bare.length) fails.push('TI-2 small, cut or a head over nothing' + at + JSON.stringify([r.small, r.cut, r.bare]));
        const want = id === 'climb' ? ['Personal Best / Floor 37 / Tyler, Rank #214', 'Party Checkpoint / Floor 20 / Max Start: Floor 21', 'Next Milestone / Floor 40 / 3 Floors to Go'] : ['Personal Best / Room 26 / Tyler, Rank #88', 'Party Checkpoint / Room 10 / Max Start: Room 11', 'Next Milestone / Room 30 / 4 Rooms to Go'];
        if (r.plates.join() !== want.join()) fails.push('TI-2 the plates' + at + r.plates.join());
        const line = id === 'climb' ? 'Tamsin must clear Floor 30. The party can then start at Floor 31.' : 'Tamsin must clear Room 20. The party can then start at Room 21.';
        if (r.need !== line || r.low.join() !== 'Tamsin') fails.push('TI-3 the unlock line' + at + JSON.stringify([r.need, r.low]));
        if (id === 'climb' ? !/^Goblin DiggerGuards Floor 40\. Defeat within 10m\.Bronze KeyEvery Clear15,000 gpFirst Clear$/.test(r.keeper) || !/^Next Key Tier: Silver, Floor 80Guarded By: Charred Pikeman43 Floors to Go$/.test(r.nx)
          : !/^Keeper DunnGuards Room 30\. Defeat within 10m\.Start at Room 31/.test(r.keeper) || !/^Next Key: Bronze, Room 40Guarded By: Keeper Dunn14 Rooms to Go$/.test(r.nx)) fails.push('TI-4 the next Keeper and key' + at + JSON.stringify([r.keeper, r.nx]));
      }
    });
    if (runs('TI-3', 'TI-4')) {
      await play('TI-3', world({ me: 13, others: [17, 14, 12], paid: 20, cat: [0, 0, 0, 0] }), null, async (page, s, look) => {
        const r = await look();
        if (r.need !== 'All heroes must clear Floor 20 to start at Floor 21.') fails.push('TI-3 all of them reads ' + r.need);
        if (/gp/.test(r.keeper) || !/^Next Key: Bronze, Floor 40Guarded By: Goblin Digger27 Floors to Go$/.test(r.nx)) fails.push('TI-4 a landing already paid, under the first key, reads ' + JSON.stringify([r.keeper, r.nx]));
        await tab(page, 'catacomb');
        const c = await look();
        await shot(page, 'tower-iron-first-room');
        if (!/^Personal Best \/ None Yet \/ Tyler$/.test(c.plates[0]) || c.need !== 'All heroes must clear Room 10 to start at Room 11.') fails.push('TI-3 a first descent reads ' + JSON.stringify([c.plates[0], c.need]));
      });
      await play('TI-3', world({ me: 24, others: [] }), null, async (page, s, look) => { const r = await look(); await shot(page, 'tower-iron-alone'); if (r.bare.length) fails.push('TI-3 a head over nothing: ' + r.bare); if (r.need !== 'Tyler must clear Floor 30 to start at Floor 31.' || !/^Checkpoint \/ Floor 20/.test(r.plates[1])) fails.push('TI-3 a hero alone reads ' + JSON.stringify([r.need, r.plates[1]])); });
      for (const [w, line] of [[{ me: 24, others: [], cat: [0] }, 'Tyler must clear Room 10 to start at Room 11.'], [{ cat: [26, 26, 14, 12] }, 'Maela and Tamsin must each clear Room 20. The party can then start at Room 21.']]) await play('TI-3', world(w), null, async (page, s, look) => {
        await tab(page, 'catacomb');
        await page.waitForTimeout(500);
        const r = await look();
        if (r.need !== line || r.under.length || r.seen.length || r.cut.length) fails.push('TI-3 the Catacombs line at 1366: ' + JSON.stringify([r.need, r.under, r.seen, r.cut]));
      });
      await play('TI-3', world({ me: 182, others: [175, 171, 169] }), null, async (page, s, look) => { await page.waitForTimeout(1200); const r = await look(); await shot(page, 'tower-iron-past-the-picture'); if (r.need !== 'Tamsin must clear Floor 170. The party can then start at Floor 171.' || !/Guards Floor 190/.test(r.keeper) || r.nx) fails.push('TI-3 past the drawn floors reads ' + JSON.stringify([r.need, r.keeper, r.nx])); });
    }
    if (runs('TI-22')) for (const [viewport, me, says] of [[SIZES[0], 37, 'Floor 150 of 1,730'], [SIZES[2], 37, 'Floor 150 of 1,730']]) await play('TI-22', world({ me, others: [37, 31, 24], top: 1730 }), viewport, async (page, s, look) => {
      const r = await look();
      if (!/Floors1,730/.test(r.facts)) fails.push('TI-22 the page never says how many floors the Tower has: ' + r.facts);
      const at = await page.evaluate((q) => { const box = document.querySelector(q + '.bt-pane:not([hidden]) .bt-shaft'); let e = box; while (e && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; e.scrollTop = 0;
        const all = Array.from(box.querySelectorAll('.bt-lb')).map((x) => /** @type {HTMLElement} */ (x)).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top), top = all[0]; return { top: top.textContent, cut: [top, ...top.children].some((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline'), count: all.filter((x) => / of /.test(x.textContent)).length }; }, W);
      await page.waitForTimeout(400); await shot(page, 'tower-iron-top-' + viewport.width);
      if (!at.top.startsWith(says) || at.cut || at.count !== 1) fails.push('TI-22 the top of the drawing reads ' + JSON.stringify(at));
    });
    if (runs('TI-5')) await play('TI-5', world(), null, async (page, s, look) => {
      const starts = (n) => sent(s, n);
      let r = await look();
      if (r.picks.join() !== '0,10,20*') fails.push('TI-5 the landings that are presses: ' + r.picks.join());
      await page.$eval(W + '.bt-pane:not([hidden]) .bt-lb[data-landing="10"]', (b) => b.click());
      await page.waitForTimeout(200);
      r = await look();
      if (!r.picks.includes('10*') || starts('hr_tower_start').length) fails.push('TI-5 a landing pressed: ' + r.picks.join() + ', sent ' + starts('hr_tower_start').length);
      await tab(page, 'catacomb');
      await page.click(W + '.bt-pane:not([hidden]) .bt-go');
      await page.waitForTimeout(600);
      const d = starts('hr_catacomb_start');
      if (d.length !== 1 || d[0].body.p_wing !== 'flooded' || !JSON.stringify(d[0].body).includes(':10')) fails.push('TI-5 Enter Catacombs sent ' + JSON.stringify(d.map((c) => c.body)));
      await tab(page, 'climb');
      await wait(page, (w) => { const b = document.querySelector(w + '.bt-pane:not([hidden]) .bt-go'); return b && !b.disabled; }, W, 4000);
      await page.click(W + '.bt-pane:not([hidden]) .bt-go');
      await page.waitForTimeout(600);
      const c = starts('hr_tower_start');
      if (c.length !== 1 || c[0].body.p_landing !== 10) fails.push('TI-5 Enter Tower sent ' + JSON.stringify(c.map((x) => x.body)));
    });
    if (runs('TI-6')) for (const v of SIZES) await play('TI-6', world({ run: 25 }), v, async (page, s, look) => {
      let r = await look();
      await shot(page, 'tower-iron-running-' + v.width);
      const left = () => s.calls.filter((c) => /leave/.test(c.name) || /leave/.test(String(c.body && c.body.verb))).length;
      if (r.run !== 'Current Floor: 25WatchLeave Climb' || r.go || r.need) fails.push('TI-6 a climb under way reads ' + JSON.stringify([r.run, r.go, r.need]));
      const n = left(), press = async (a) => { await page.click(W + '.bt-pane:not([hidden]) [data-hs-act="' + a + '"]'); await page.waitForTimeout(400); };
      await press('bt-leave');
      r = await look();
      if (!/^Leave the climb and return to town\?/.test(r.run) || left() !== n) fails.push('TI-6 Leave asked ' + JSON.stringify(r.run) + ', sent ' + (left() - n));
      await press('bt-stay');
      if (left() !== n) fails.push('TI-6 Cancel left the climb');
      await press('bt-leave'); await press('bt-leave-yes');
      if (left() !== n + 1) fails.push('TI-6 the yes sent ' + (left() - n) + ' Leaves');
    });
    if (runs('TI-7')) {
      await play('TI-7', world({ leader: 1 }), null, async (page, s, look) => { const r = await look(); if (r.go !== 'off' || !r.why) fails.push('TI-7 not the leader reads ' + JSON.stringify([r.go, r.why])); });
      await play('TI-7', world({ short: [{ seat: 3, name: 'Tamsin', level: 9 }] }), null, async (page, s, look) => { const r = await look(); await shot(page, 'tower-iron-low-seat'); if (r.go !== 'off' || !/Level 10.*Tamsin: Level 9/.test(r.why) || r.seen.length) fails.push('TI-7 a seat under the Level reads ' + JSON.stringify([r.go, r.why, r.seen])); });
      await play('TI-7', world({ me: 0, others: [], level: 8, paid: 0 }), null, async (page, s, look) => { const r = await look(); await shot(page, 'tower-iron-locked'); if (r.go || r.plates.length || !/Required Level10.*Level 8.*Floor 103,400 gp.*Floor 4015,000 gp and Bronze Key/.test(r.facts)) fails.push('TI-7 under the Level reads ' + JSON.stringify([r.go, r.facts])); });
    }
    if (runs('TI-12')) for (const id of ['climb', 'catacomb']) await play('TI-12', (e) => { world({ others: [] })(e); e.trade_jobs = tradeJobsFixture(e.now); e.trade_jobs.job = { id: '33333333-3333-4333-8333-333333333333', recipe: 'chop_normal', count: 10, level: 3, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 4 * 3600000).toISOString(), attempt_ms: 1440000, due: false }; }, null, async (page, s, look) => {
      s.onCall = (name) => { if (name === 'hr_trade_job_end') s.env.trade_jobs.job = null; };
      if (id !== 'climb') await tab(page, id);
      await page.waitForTimeout(400);
      const was = await look();
      await shot(page, 'tower-iron-at-a-job-' + id);
      await page.click(W + '.bt-pane:not([hidden]) [data-hs-act="stop-jobs"]', { timeout: 4000 }).catch((e) => fails.push('TI-12 ' + id + ': ' + e.message.split('\n')[0]));
      const free = await wait(page, (w) => { const p = document.querySelector(w + '.bt-pane:not([hidden])'), b = p.querySelector('.bt-go'); return !b.disabled && !p.querySelector('[data-hs-act="stop-jobs"]'); }, W, 6000), n = sent(s, 'hr_trade_job_end').length;
      if (was.go !== 'off' || !free || n !== 1) fails.push('TI-12 ' + id + ' at a job ' + JSON.stringify([was.go, was.why, free, n]));
    });
    /* TI-21 (Tyler 2026-12-27, "tower doesn't tell me why i can't join it"): two of the party train and one works. Both reasons stand right over Enter, every hero is
       named, and the press beside each ends it for all of them */
    if (runs('TI-21')) for (const [id, lang, viewport] of [['climb', 'en', SIZES[0]], ['climb', 'pl-PL', SIZES[SIZES.length - 1]], ['catacomb', 'pt-BR', SIZES[0]]]) {
      const on = { train: true, job: true }, at = 'TI-21 ' + id + ' ' + lang + ' at ' + viewport.width + ': ';
      const each = (e, slot) => {
        world({ others: [31, 24] })(e);
        Object.assign(e, { hero_slots: [0, 1, 2], account: { ...e.account, max_concurrent: 4 }, name: ['Tyler', NAMES[0], NAMES[1]][slot] });
        e.party.self_seat = slot;
        e.trade_jobs = tradeJobsFixture(e.now);
        if (slot === 2 && on.job) e.trade_jobs.job = { id: '33333333-3333-4333-8333-333333333333', recipe: 'meal_b0', name: 'Cook Shrimp', count: 10, level: 3, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 4 * 3600000).toISOString(), attempt_ms: 1440000, due: false };
        if (slot < 2 && on.train) e.hunt = { session_id: '00000000-0000-4000-a000-0000000000b' + slot, hunt_id: 'training_yard_melee', ended: false, session: { id: '00000000-0000-4000-a000-0000000000b' + slot, hunt: 'training_yard_melee', phase: 'hunting' } };
      };
      const { ctx, page, s, up } = await open({ viewport, shippedFonts: true, each, before: async (pg) => { await iron(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } });
      s.onCall = (name) => { if (name === 'hr_hunt_leave') on.train = false; if (name === 'hr_trade_job_end') on.job = false; };
      if (!up || !(await openTower(page))) { fails.push(at + 'CONTROL: the Tower did not open'); await ctx.close(); continue; }
      if (id !== 'climb') await tab(page, id);
      const stands = (n) => wait(page, ([w, k]) => document.querySelectorAll(w + '.bt-pane:not([hidden]) .bt-lines button:not([hidden]):not([data-hs-act="leave-party"])').length === k, [W, n], 8000);
      const read = () => page.evaluate((w) => {
        const p = document.querySelector(w + '.bt-pane:not([hidden])'), go = p.querySelector('.bt-go'), g = go.getBoundingClientRect(), win = go.closest('.hs-win').getBoundingClientRect(), li = [...p.querySelectorAll('.bt-lines > li')], b = li.map((e) => e.getBoundingClientRect());
        return { off: go.disabled, says: li.map((e) => e.innerText.replace(/\s+/g, ' ').trim()), side: b.length ? Math.round(Math.max(...b.map((x) => Math.abs(x.right - g.right)))) : 0, gap: b.length ? Math.round(g.top - b[b.length - 1].bottom) : 0,
          out: b.some((x) => x.left < win.left || x.right > win.right) || g.bottom > win.bottom, cut: li.flatMap((e) => [...e.children]).filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').length };
      }, W);
      const both = await stands(2), was = await read();
      await shot(page, 'tower-iron-held-' + id + '-' + lang + '-' + viewport.width);
      if (!both || !was.off || !was.says[0].includes('Tyler') || !was.says[0].includes(NAMES[0]) || !was.says[1].includes(NAMES[1]) || was.side > 6 || was.gap < 0 || was.gap > 40 || was.out || was.cut) fails.push(at + 'why Enter is off reads ' + JSON.stringify(was));
      else {
        const from = s.calls.length, press = (act) => page.click(W + '.bt-pane:not([hidden]) .bt-lines [data-hs-act="' + act + '"]', { timeout: 4000 });
        await press('stop-training');
        const one = await stands(1), left = await read();
        await press('stop-jobs').catch(() => {});
        const none = await stands(0), free = await read(), sentNow = s.calls.slice(from).filter((c) => /^hr_(hunt_leave|trade_job_end)$/.test(c.name)).map((c) => c.name + ' ' + c.body.p_slot);
        if (!one || !left.off || !none || free.off) fails.push(at + 'the presses left ' + JSON.stringify([left, free]));
        if (sentNow.join() !== 'hr_hunt_leave 0,hr_hunt_leave 1,hr_trade_job_end 2') fails.push(at + 'the presses sent ' + JSON.stringify(sentNow));
      }
      await ctx.close();
    }
    if (runs('TI-8')) await play('TI-8', world(), null, async (page) => {
      await tab(page, 'chest');
      if (!(await wait(page, (w) => { const c = document.querySelector(w + '.bt-chest'); return c && c.hasAttribute('data-built') && c.textContent.length > 40; }, W, 5000))) fails.push('TI-8 the Hearth Chest did not load');
      await page.click(W + '[data-hs-act="story"]');
      await page.waitForTimeout(200);
      await shot(page, 'tower-iron-story');
      const on = await page.evaluate((w) => [document.querySelector(w + '.bt-story').getClientRects().length > 0, document.querySelectorAll(w + '.bt-pane:not([hidden])').length, document.querySelector(w + '.bt-story-link').textContent], W);
      if (on.join() !== 'true,0,Close Story') fails.push('TI-8 the Story reads ' + on.join());
      await page.click(W + '[data-hs-act="story"]');
      await page.waitForTimeout(200);
      if (await page.evaluate((w) => document.querySelector(w + '.bt-pane:not([hidden])').getAttribute('data-pane'), W) !== 'chest') fails.push('TI-8 closing the Story left the tab it was read over');
    });
    if (runs('TI-10')) for (const [kind, env, want, shows = '.re-top', size = SIZES[0]] of ENDS) {
      const { ctx, page, errors, up } = await open({ viewport: size, before: iron, mutateEnv: env, shippedFonts: true });
      const card = '[data-hs-win="hunt-summary"]';
      if (up && !(await wait(page, (w) => !!document.querySelector(w), card, 3000))) await page.keyboard.press('l');
      if (!up || !(await wait(page, (w) => { const e = document.querySelector(w); return !!e && e.getClientRects().length > 0; }, card + ' ' + shows, 9000))) fails.push('TI-10 CONTROL: no ' + kind + ' report');
      else {
        await page.waitForTimeout(700);
        await shot(page, 'report-' + kind);
        const got = await page.evaluate(REPORT, card);
        for (const [k, v] of Object.entries(want)) if (JSON.stringify(got[k]) !== JSON.stringify(v)) fails.push('TI-10 a ' + kind + ' report\'s ' + k + ' reads ' + JSON.stringify(got[k]) + ', want ' + JSON.stringify(v));
        if (got.old.length || got.bottom > size.height || got.over > 1) fails.push('TI-10 a ' + kind + ' report keeps today\'s blocks or leaves the screen: ' + JSON.stringify([got.old, got.bottom, got.over]));
        if (got.off.length) fails.push('TI-10 a ' + kind + ' report\'s foot says its line ' + got.off[0] + ' px off its presses');
        if (got.out.length) fails.push('TI-10 a ' + kind + ' report\'s left column runs under the page beside it: ' + JSON.stringify(got.out));
      }
      if (errors.length) fails.push('TI-10 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('TI-11')) for (const [dpr, width, height] of [[1.25, 1536, 864], [1.4, 1371, 771]]) {
      const { ctx, page, up } = await open({ viewport: { width: width + 60, height }, shippedFonts: true, before: iron, mutateEnv: world() });
      const screen = await ctx.newCDPSession(page);   // the page hears a new scale with the resize that comes with it (tests/device-px.mjs DP-4)
      await screen.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false });
      const scaled = await wait(page, (d) => Math.abs(Number(getComputedStyle(document.documentElement).getPropertyValue('--dpr')) - d) < 0.001, dpr);
      if (!up || !scaled || !(await openTower(page))) fails.push('TI-11 the Tower did not open at ' + dpr);
      else {
        await page.waitForTimeout(500);
        const r = await page.evaluate((w) => {
          const box = document.querySelector(w + '.bt-pane:not([hidden]) .bt-shaft'), at = (e) => e.getBoundingClientRect(), pic = at(box.querySelector('.bt-in')), you = box.querySelector('.bt-who[data-who="you"]');
          const all = [...box.querySelectorAll('.bt-in :is(.bt-lb, .bt-band, .bt-who, .bt-keep, canvas)')].filter((e) => e.getClientRects().length);
          return { art: Math.round(pic.width * devicePixelRatio / 177 * 100) / 100, n: all.length, off: all.filter((e) => at(e).right > pic.right + 1 || at(e).left < pic.left - 1).map((e) => e.className + ' ' + e.textContent.slice(0, 20)),
            wide: Math.round(pic.width - box.clientWidth), you: !!you && at(you).top >= at(box).top && at(you).bottom <= at(box).bottom };
        }, W);
        if (r.art !== Math.round(r.art) || r.n < 8 || r.off.length || r.wide > 1 || !r.you) fails.push('TI-11 at ' + dpr + ' the shaft reads ' + JSON.stringify(r));
        await shot(page, 'tower-iron-at-' + dpr);   // last: a screenshot puts the browser's own scale back
      }
      await ctx.close();
    }
    if (runs('TI-9')) {
      const { ctx, page, up } = await open({ viewport: SIZES[0], mutateEnv: world() });
      if (up) await pressBar(page, 'tower');
      if (!up || !(await wait(page, (w) => !!document.querySelector(w + '.tt-pane.is-on .tt-go'), W, 6000))) fails.push('TI-9 the live window did not open');
      const r = await page.evaluate((w) => ({ bt: document.querySelectorAll('.bt, .bt-shaft').length, tabs: document.querySelectorAll(w + '.hw-tab').length, asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /tower-iron|iron-tower|iron\/tower/.test(u)) }), W);
      if (r.bt || r.tabs !== 3 || r.asked.length) fails.push('TI-9 with the switch off the window is not the live one: ' + JSON.stringify(r));
      await ctx.close();
    }
  });
}

const PARTS = 'src/shell/windows/tower-iron/parts.js', STARTS = 'src/session/tower-starts.js';
const MUTANTS = [
  ['TI-22 the drawing ends as if the Tower did', PARTS, 'f === n && n < p.top && p.w.drawnTo', 'false'],
  ['TI-1 a hero ON the landing is said to be under it', STARTS, 'ok: h.landing >= need', 'ok: h.landing > need'],
  ['TI-1 the start is read from the best hero', STARTS, 'const low = Math.min(', 'const low = Math.max('],
  ['TI-20 On and Off wrap', 'src/styles/iron-tower.css', 'grid-template-columns: max-content max-content; align-items: center;', 'grid-template-columns: max-content; align-items: center;'],
  ['TI-2 the press scrolls away with the page', 'src/styles/iron-tower.css', '.bt-pane { flex: 1; min-height: 0;', '.bt-pane { flex: none; min-height: 900px;'],
  ['TI-6 the line stands while a climb runs', PARTS, 'const s = p.run === null ? startsNext(', 'const s = true ? startsNext('],
  ['TI-4 a landing with no key hides the next one', PARTS, '(tier ? tier.from : null) : p.nextKey,', '(tier ? tier.from : null) : null,'],
  ['TI-4 gold the account was paid is promised again', 'src/shell/windows/tower-iron/climb.js', 'f > (tw.firstPaid ?? tw.bestFloor)', 'f > tw.bestFloor'],
  ['TI-6 Leave goes on one press', 'src/shell/windows/tower-iron.js', "sc.leaveAsk = action === 'bt-leave'; sc.msg = '';", "if (action === 'bt-leave') { leaveNow(ctx); } sc.msg = '';"],
  ['TI-11 the drawing keeps its 2 px an art px', 'src/styles/iron-tower.css', 'position: relative; zoom: var(--art-z); width: 354px;', 'position: relative; width: 354px;'],
  ['TI-11 the shaft scrolls by the drawing\'s px', 'src/shell/windows/tower-iron/shaft.js', '.y(f) * zoomOf(box) - ', '.y(f) - '],
  ['TI-10 a climb keeps today\'s card', 'src/shell/windows/hunt-summary.js', 'patchIronReport(root, ctx, { cur, climb, name:', 'patchIronReport(root, ctx, { cur: climb ? null : cur, climb, name:'],
  ['TI-10 a party climb whose gold was never counted does not open', 'src/shell/windows/hunt-summary.js', 'filter((f) => f && (f.key', 'filter((f) => (f.key'],
  ['TI-10 a run another hero is still on reads complete', 'src/shell/windows/report-side.js', '!cur.live && runsOn(cs);', 'false;'],
  ['TI-10 training keeps today\'s card', 'src/shell/windows/hunt-summary-iron.js', 'told = !!cur,', 'told = !!cur && !cur.train,'],
  ['TI-10 a climb still on is offered again', 'src/shell/windows/hunt-summary.js', ' || (!!cur.live && ironOn(ctx)));', ');'],
  ['TI-10 a climb still on keeps Continue Hunting', 'src/shell/windows/report-foot.js', "const run = live && kindOf(cur) !== '';", 'const run = false;'],
  ['TI-10 a session still at the yard is told as a hunt', 'src/shell/windows/report-ends.js', "(kindOf(cur) === 'train' ? 'train' : '')", "''"],
  ['TI-10 a session still at the yard says no cost', 'src/hunt-view/summary-recorder.js', 'trainedSoFar(cs, s), line', 'null, line'],
  ['TI-10 waiting Seals cover the skill trained', 'src/shell/windows/report-stage.js', "end && end.kind === 'train' && st.wished !== cur.id ? [] :", 'false ? [] :'],
  ['TI-10 the line of the foot stands on its rail', 'src/styles/report.css', ':is(.hh-intent-msg:empty, .rp-purse[hidden])', '.hh-intent-msg:empty'],
  ['TI-10 a boss\'s Tip runs out of the column', 'src/styles/report.css', '.rp-boss .ik-row { white-space: normal; }', '.rp-boss .ik-row { white-space: nowrap; }'],
  ['TI-10 every report is a hunt\'s by name', 'src/shell/windows/report-kind.js', "if (card.train) return 'train';", ''],
  ['TI-10 its report never says a reward waits', 'src/shell/windows/report-side.js', '(worldBossOf(cs) || {}).due > 0 ?', 'false ?'],
  ['TI-10 a world boss hunt names no points', 'src/shell/windows/report-side.js', 'if (event) fight.unshift(', 'if (false) fight.unshift('],
  ['TI-10 the event\'s end reads as a Leave', 'src/session/world-boss-sections.js', 'b && b.sentHome ? EVENT_OVER : why', 'why'],
  ['TI-12 the job is ended only in Work', PARTS, "prop(end, 'hidden', !l.press);", "prop(end, 'hidden', true);"],
  ['TI-21 the reason stands far from Enter', 'src/styles/iron-tower.css', 'flex-direction: column; align-items: flex-end;', 'flex-direction: column; align-items: flex-start;'],
  ['TI-21 Stop Training ends one hero\'s alone', 'src/shell/stop-jobs.js', 'Promise.all(heroes.map(stopTraining))', 'Promise.all(heroes.slice(0, 1).map(stopTraining))'],
  ['TI-9 the new Tower is drawn for everyone', 'src/shell/windows/tower.js', 'if (ctx && uiIron(ctx.doc)) {', 'if (ctx) {'],
];

async function main() {
  const only = (process.argv.find((a) => a.startsWith('--rules=')) || '').slice(8);
  const g = { guard: 'tests/tower-iron.mjs', green: 'the line names who the server waits for, over 400 parties; the start and the press stand in view at both sizes; one start a press; Leave asks first; the switch off is the live window',
    pure: null, checks: only ? (o, shots, opts) => checks(o, shots, { ...opts, rules: only.split(',') }) : checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
