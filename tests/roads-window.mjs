#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/roads-window.mjs — THE ROADS SCREEN: THE TALENTS MAP, PLAYED IN A REAL CHROMIUM (src/shell/windows/talents/, lane/r-ui-roads).
//
//   node tests/roads-window.mjs            the rules
//   node tests/roads-window.mjs --mutate   every planted defect must turn a NAMED rule red (--only RW-n: the mutants that want rule n)
//
// ci-step: in-page-23 | Roads window - the Talents map zooms Country Road Node, previews a route with its cost and spends only from the server's state
// ci-run: node tests/roads-window.mjs
// ci-run: node tools/mutant-gate.mjs node tests/roads-window.mjs --mutate
//
// mutant-anchors: src/shell/launcher.js src/shell/windows/character/index.js src/shell/windows/character/talents-door.js src/shell/windows/character/talents.js src/shell/windows/talents/index.js src/shell/windows/talents/card.js src/shell/windows/talents/map.js src/shell/windows/talents/camera.js src/session/talent-sections.js src/shell/windows/talents/road-plan.js src/shell/windows/talents/find.js src/core/talent-route.js src/styles/roads.css src/session/company-sections.js
//
// docs/design/redesign/20-v030-the-roads.md section 4 (R-UI), 18-roads-review-ux.md sections 3 to 6. The pure half reads the layout,
// the route and the camera in node; the page half is play.html with supabase-js and the REST paths stubbed (tests/_client-harness.mjs),
// the server's `talents` section in the envelope.
//   RW-1  THE LAYOUT (src/render/roads-layout.js): every node has a place; no two stones nearer than the gap; every country's density
//         inside a 1.5x band (18 P3), so Restoration, the most nodes, has the most room (at least 1.4x the median country's)
//   RW-2  THE ROUTE (src/core/talent-route.js): states owned / open / locked from a build; the route to a far stone is the cheapest
//         path from what is owned, its cost the stones on it, its Level from the points left; a hybrid adds a crossroads in each country
//         it lacks; a vow waits for Level 30
//   RW-3  THE CAMERA (camera.js): the tier of a scale, a wheel crossing into the next tier lands on that tier's own scale (one at a time),
//         a zoom keeps the point under the pointer
//   RW-4  NOT OFFERED while the server sends no `talents` section (the switch off): the Character window has no Talents tab and nothing
//         opens the map; with the section, the tab's Open map opens it (the window has no icon: the top bar holds 8)
//   RW-5  OPENS ON YOUR SKILLS (Tyler 2026-12-19: the map was too hard to follow): the hero's own skills, the next stone of the suggested
//         road on the stage; the weapon's own stones bright and every other weapon's dim, All weapons all bright; the owned stones owned,
//         the frontier open, the rest locked, all from the server's section
//   RW-6  THREE TIERS: All weapons opens Country (the countries named, no rank stones), Your skills is Road again; a wheel over the map
//         zooms and lands on the next tier's own scale, Node (the signposts)
//   RW-7  ROUTE PREVIEW: a press on a far stone draws its route (exactly the route's stones turn On route), the badge and the card
//         say its cost and Level; nothing is sent
//   RW-8  ONE SPEND FROM THE SERVER'S STATE: Next step picks the route's first stone; its Take sends ONE hr_talent_spend naming that node
//         and no pick; while the answer is out the press is off and the stone is NOT owned (no prediction); the answer's envelope owns it
//   RW-9  OFF WITH NO POINT: a server section with no point left keeps Take off with its words, and a press sends nothing
//   RW-10 PHONE (922x423, touch): the sheet is the screen's width, a tap opens the card over the map, All weapons lists the countries, Guide opens the empty card
//   RW-11 THE SECTION'S SHAPE (src/session/talent-sections.js talentsSectionOf, lane/r-ui-roads-2): `borrowed` is the server's objects
//         { move, opens_at, open } (1069 hr_talents_view), read as { move, opensAt, open }; `auto` the plan word or null; `builds` the
//         saved builds per ground, a bad ground id dropped
//   RW-12 AUTO-PICK ON THE MAP: the band's toggle is pressed exactly while the server's `auto` is a plan word; a press sends
//         ONE hr_talent_auto_set (on: the plan word, off: 'route', the hero's own plan), stays as it was and off while the answer is out, and turns only from
//         the answer's envelope
//   RW-13 PLAN ROUTE (src/core/talent-route.js planRoute, ./road-plan.js): a far stone's Plan route sends ONE hr_talent_build_save for the
//         hero's planned hunt naming the route over the build (each choice at its suggested option); nothing shows planned before the
//         answer; the planned hunt is the SERVER's word (the section's plan_hunt, 1073), not the company section's older one. Spend on
//         plan is ONE hr_talent_spend_plan naming that hunt (no hr_talent_spend): off while its answer is out and no stone owned
//         before it; the answer's envelope owns the plan's steps in the map's order (the server's walk, nextPlanStep its twin), each
//         choice at its planned option, and with no point left the press is off and says so
//   RW-14 FIND TALENT, shown with All weapons only: typing an option's name finds its stone and Enter picks it and brings it on screen
//   RW-15 THE KEYS: an arrow picks the next stone that way (the suggested one first), Enter is the card's own Take (ONE spend), Escape
//         lets go
//   RW-16 THE CARD WITH NOTHING PICKED (visual read 2026-11-26: 450 px of empty floor on the desktop): the server's points, the next
//         suggested stone and its rule, how the map works in a sentence, the plan only when one is saved (its rows: RW-13) and the key of
//         the shapes and the two colours, drawn by the map's own classes; an open road's card names the stone by its move
//   RW-17 ROAD VIEW'S COUNTRY NAMES (visual read: "CLUB" under "STAGGER", "AL AXE" cut at the edge): every one shown lies whole on the
//         stage, under no other label and over no stone, where the map opens and after drags across it, desktop and phone
//   RW-18 A LENT MOVE'S PRICE (DISCOVERIES 2026-11-27, lane/borrow-price-card): a border town's card says each lent move's opening
//         Level and its price from its band (src/core/talents.js borrowBand, the engine's own): Greater Mend "Opens at Level 120 ·
//         −80% power", Shelter "Full power"; on the phone the line lies whole on the town's sheet
//   RW-19 ONE SETTING: the Character window's Talents tab and the map's band show the same server `auto`: the tab's two ways pressed
//         exactly as it says; the tab's press is ONE hr_talent_auto_set (the one-shot hr_talent_spend_suggested is gone); the map card's
//         Spent (nothing picked) names the server's roads; while the hero hunts all answer as in town (1366), Reset too (1491: its price on the
//         button, the ask, then Auto-pick off and ONE hr_talent_reset at that price), and a changed plan says when it counts
//   RW-33 THE FIRST POINT ASKS (Tyler 2026-12-19: "Give an option on the first level up"): while the server says `asks` and a point is
//         there, one popup with "Plan a route" and "Auto-pick recommended route"; never without a point, or once chosen. Later closes it for good.
//         Under ?ui=iron no window asks (play-test 2026-12-21 P1-1): the point is the count on the dock's Talents socket, and none on Character's
//   RW-34 PLAN A ROUTE: it sends nothing until Save route; each skill offers two choices of three in words; a pick says its Level; Save is ONE
//         hr_talent_build_save under 'hero', then ONE hr_talent_auto_set 'route'. In a hunt the first answer counts
//   RW-35 THE WALKTHROUGH: either answer opens the tab with its three cards, the part each speaks of outlined; Got it ends it. The
//         auto-pick first card says a reset is free until the Level of src/data/talent-reset.js, filled in (Tyler 2026-12-21)
//   RW-36 THE PICKS (src/core/talent-picks.js, pure): for every weapon, skills of two choices, a pick brings what leads to it, taking one
//         off takes what hung from it, every draft passes the server's check, Fill the rest leaves no choice open
//   RW-32 EVERY CHOICE SAYS WHAT IT DOES (Tyler 2026-12-19): every crossroads option has its sentence (src/data/talent-says.js), no sentence
//         is left over, and the card shows it over the option's numbers
//   RW-31 THE RESET'S QUESTION says unspent points cost power (Level 50 Bow: 18% less XP an hour after a Reset left unspent)
//   RW-30 A TIP SAYS WHAT THE HERO GETS AT ITS OWN LEVEL (club playthrough 2026-12-18: Rolling Turn read 50% at Level 5, where the engine
//         gives 1.3%): src/shell/talent-tips.js tipAt, every growing number of every node; a rank stone's own line by the weapon
//   RW-29 POINTS TO SPEND ARE SAID (Tyler 2026-12-18: "There is no indication that i have points to spend"): Character's icon in the top
//         row and its Talents tab hold the server's points less the spent, said to a screen reader too, and neither holds one at none
//   RW-20 THE TOTAL GAINED (Tyler 2026-12-06, lane/teach-first-hunt): src/session/talent-sections.js totalsOf sums the build as the engine
//         grants it at the hero's Level (core/talents.js grantsOf), and the Talents tab lists it under Total gained at Level N
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, serve, SDK_STUB } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { judgePlanted, report, exitOf, cleanControl, harnessFail } from './_mutant-verdict.mjs';
import { roadsLayout, D } from '../src/render/roads-layout.js';
import { nodeStates, stonesFor, routeTo, nextSuggested, planRoute, planLeft, plannedOf, nextPlanStep } from '../src/core/talent-route.js';
import { spend, pointsAt, buildProblems, suggestedPick, borrowBand } from '../src/core/talents.js';
import { tierOf, stepScale, zoomAbout, toMap, TIER_SCALE } from '../src/shell/windows/talents/camera.js';
import { findTalents, stoneToward } from '../src/shell/windows/talents/find.js';
import { talentsSectionOf, totalsOf } from '../src/session/talent-sections.js';
import { rankCounts, tipAt } from '../src/shell/talent-tips.js';
import { TALENT_NODES, NODE_INDEX } from '../src/data/talents.js';
import { TALENT_SAYS } from '../src/data/talent-says.js';
import * as PICKS from '../src/core/talent-picks.js';
const { skillsOf } = PICKS;
import { TALENTS_TEXT } from '../src/data/text/talents.js';
import { TALENT_RESET } from '../src/data/talent-reset.js';
/* a row of the tab's text table with its {slots} filled, as t('talents.<key>', vars) draws it (a row with a slot left unfilled reads 'undefined' and fails) */
const TT = (k, v = {}) => TALENTS_TEXT[k].replace(/\{(\w+)\}/g, (_, n) => String(v[n]));
import { bootAnswer } from './_boot-answer.mjs';

const BASE_ENV = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

/* THE SERVER'S SECTION (hr_talents_view): a sword hero at Level 7 (the fixture's), 6 points, 2 spent on Power Strike's road */
const LEVEL = 7;
const OWNED = { 'power_strike.r1': true, 'power_strike.r2': true };
/* the key of the hero's one plan (1360-talents-one-route.sql; src/session/talent-sections.js PLAN_KEY) */
const GROUND = 'hero';
const SECTION = (nodes = OWNED, level = LEVEL, points = pointsAt(level), extra = {}) => ({ live: true, level, points, spent: Object.keys(nodes).length, nodes,
  auto: null, asks: false, plan_hunt: GROUND, ground: 'millrace_sewer', borrowed: [], vow_slots: 0, builds: {}, reset: { available: true, price: 1200, free: null }, ...extra });
/* a far plain stone, four points out: Power Strike's road past its first crossroads */
const FAR = 'power_strike.r5';
/* four points, the first choice made: the sword's vows hang from it */
const PAST = { ...OWNED, 'power_strike.r3': true, 'power_strike.x1': suggestedPick(NODE_INDEX['power_strike.x1'], 'party') };

/* RW-11: the section exactly as 1069's hr_talents_view builds it, read by a talentsSectionOf (node's, and the page's own module, which a
   mutant plants into): RW11_IN are its inputs, RW11_READ the readings, sectionFails the verdict */
const RW11_IN = Object.freeze([
  { live: true, level: 90, points: 89, spent: 2, nodes: OWNED, auto: 'solo', vow_slots: 2,
    borrowed: [{ move: 'greater_mend', opens_at: 80, open: true }, { move: 'turning_cut', opens_at: null, open: false }],
    builds: { [GROUND]: { ...OWNED, 'power_strike.r3': true, 'no.such.node': true }, 'Bad Ground!': OWNED }, reset: { price: 0 } },
  { live: true, level: 7, nodes: {}, auto: 'always' },
]);
const RW11_READ = (read) => RW11_IN.map((x) => read(x));
function sectionFails([sec, noWord]) {
  const fails = [];
  const lent = sec && sec.borrowed;
  if (JSON.stringify(lent) !== JSON.stringify([{ move: 'greater_mend', opensAt: 80, open: true }, { move: 'turning_cut', opensAt: null, open: false }])) {
    fails.push('RW-11 the server\'s borrowed rows read as ' + JSON.stringify(lent));
  }
  if (!sec || sec.auto !== 'solo') fails.push('RW-11 the standing rule\'s plan reads as ' + JSON.stringify(sec && sec.auto));
  if (!sec || Object.keys(sec.builds).join() !== GROUND || Object.keys(sec.builds[GROUND]).length !== 3) fails.push('RW-11 the saved builds read as ' + JSON.stringify(sec && sec.builds));
  if (!noWord || noWord.auto !== null || noWord.borrowed.length !== 0) fails.push('RW-11 a word off the list is not off: ' + JSON.stringify(noWord));
  return fails;
}

// ── the pure half ─────────────────────────────────────────────────────────
/* RW-36: every weapon's picks. Run here, and in the page over the module as served (the mutants plant there) */
function picksProblems(P, NODE_INDEX, buildProblems) {
  const { skillsOf, choose, picksOf, levelsOf, fillRoute, recommendedDraft } = P, fails = [];
  for (const disc of ['sword', 'shield', 'club', 'dual_axe', 'ranged', 'destruction', 'restoration']) {
    const skills = skillsOf(disc), ids = skills.flatMap((s) => s.choices);
    if (skills.length < 4 || skills.some((s) => s.choices.length !== 2)) fails.push('RW-36 ' + disc + ' skills: ' + JSON.stringify(skills));
    for (const id of ids) for (const o of NODE_INDEX[id].options) {
      const d = choose({}, null, id, o.id, disc), p = picksOf({}, d);
      if (!d || d[id] !== o.id || p[p.length - 1].id !== id || buildProblems(d).length || !(levelsOf({}, d, 0)[id] > 1)) fails.push('RW-36 ' + disc + ' ' + id + ' ' + o.id + ' plans ' + JSON.stringify(d));
      if (choose({}, d, id, o.id, disc) && picksOf({}, choose({}, d, id, o.id, disc)).some((x) => x.id === id)) fails.push('RW-36 taking ' + id + ' off leaves it');
    }
    const full = fillRoute({}, choose({}, null, ids[0], NODE_INDEX[ids[0]].options[2].id, disc), disc);
    if (picksOf({}, full).length !== ids.length || full[ids[0]] !== NODE_INDEX[ids[0]].options[2].id || buildProblems(full).length) fails.push('RW-36 ' + disc + ' Fill the rest leaves ' + JSON.stringify(picksOf({}, full)));
    const none = skills.reduce((d, s) => (d[s.choices[0]] ? choose({}, d, s.choices[0], d[s.choices[0]], disc) || {} : d), full);
    if (picksOf({}, none).length) fails.push('RW-36 ' + disc + ' taking every first choice off leaves ' + JSON.stringify(picksOf({}, none)));
    if (JSON.stringify(Object.keys(levelsOf({}, recommendedDraft({}, disc, 'party'), 0)).length) < ids.length) fails.push('RW-36 ' + disc + ' the recommended route says no Levels');
  }
  return fails;
}
function pure() {
  const fails = [];
  const L = roadsLayout();
  /* RW-1 */
  const missing = TALENT_NODES.filter((n) => !L.pos[n.id]).map((n) => n.id);
  if (missing.length) fails.push('RW-1 nodes with no place: ' + missing.slice(0, 5).join(', '));
  let near = null;
  const ids = Object.keys(L.pos);
  for (let i = 0; i < ids.length && !near; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = L.pos[ids[i]], b = L.pos[ids[j]];
    if (Math.hypot(a.x - b.x, a.y - b.y) < 0.62 * D) { near = ids[i] + ' / ' + ids[j]; break; }
  }
  if (near) fails.push('RW-1 two stones on top of each other: ' + near);
  const area = (c) => { let a = 0; const p = c.poly; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; };
  /* a country's nodes per 10,000 square map units (18 P3) */
  const dens = L.countries.map((c) => (c.total / area(c)) * 10000);
  if (Math.max(...dens) / Math.min(...dens) > 1.5) fails.push('RW-1 the countries\' densities spread past 1.5x: ' + dens.map((d) => d.toFixed(2)).join(', '));
  const areas = L.countries.map(area).sort((a, b) => a - b), median = areas[Math.floor(areas.length / 2)];
  const rest = area(L.countries.find((c) => c.id === 'restoration'));
  if (!(rest >= 1.4 * median)) fails.push('RW-1 Restoration has ' + (rest / median).toFixed(2) + 'x the median country\'s room (wants 1.4x or more)');
  if (L.edges.some((e) => !L.pos[e.from] || !L.pos[e.to])) fails.push('RW-1 a road ends at a stone with no place');
  /* RW-2 */
  const st = nodeStates(OWNED, LEVEL);
  if (st.hearth !== 'owned' || st['power_strike.r2'] !== 'owned') fails.push('RW-2 the owned stones are not owned');
  if (st['power_strike.r3'] !== 'open' || st['challenge.r1'] !== 'open') fails.push('RW-2 the frontier is not open: ' + st['power_strike.r3'] + ' ' + st['challenge.r1']);
  if (st['power_strike.r4'] !== 'locked' || st['vow.single_combat'] !== 'locked') fails.push('RW-2 a far stone is not locked');
  /* a vow with no slot is shut with no point left too: it stood white, "you can take it next", at Level 5 (2026-12-19) */
  if (nodeStates(PAST, 5)['vow.single_combat'] !== 'locked' || nodeStates(PAST, 30)['vow.single_combat'] !== 'open') fails.push('RW-2 a vow opens by the points, not its slot');
  const r = routeTo(OWNED, LEVEL, 'power_strike.x2', 4);
  if (!r || r.cost !== 5 || r.path.join() !== 'power_strike.r3,power_strike.x1,power_strike.r4,power_strike.r5,power_strike.x2' || r.reachAt !== LEVEL + 1 || r.ranks !== 3 || r.picks !== 1) {
    fails.push('RW-2 the route to Power Strike crossroads II: ' + JSON.stringify(r));
  }
  const h = routeTo(OWNED, LEVEL, 'border.sword_shield.x', 4);
  if (!h || !h.needs.some((x) => x.country === 'shield' && !x.owned) || !h.path.includes('challenge.x1') || h.path[h.path.length - 1] !== 'border.sword_shield.x') {
    fails.push('RW-2 a hybrid\'s route lacks the other country\'s crossroads: ' + JSON.stringify(h));
  }
  const v = routeTo(OWNED, LEVEL, 'vow.single_combat', 40);
  if (!v || v.reachAt !== 30) fails.push('RW-2 a vow is reached before Level 30: ' + JSON.stringify(v));
  if (nextSuggested(OWNED, 'sword', 'party') !== 'power_strike.r3') fails.push('RW-2 the next suggested stone is ' + nextSuggested(OWNED, 'sword', 'party'));
  /* RW-3 */
  if (tierOf(0.3) !== 'country' || tierOf(1) !== 'road' || tierOf(2.5) !== 'node') fails.push('RW-3 the tiers read wrong');
  if (stepScale(1, 1.1, 0.3, false) !== 1.1) fails.push('RW-3 a zoom inside Road is not free');
  if (stepScale(1.7, 1.2, 0.3, false) !== TIER_SCALE.node) fails.push('RW-3 a wheel into Node does not land on its scale: ' + stepScale(1.7, 1.2, 0.3, false));
  if (stepScale(0.75, 0.5, 0.3, false) !== 0.3) fails.push('RW-3 a wheel into Country does not land on the fit');
  if (stepScale(0.3, 100, 0.3, false) !== TIER_SCALE.road) fails.push('RW-3 a fast wheel skipped a tier');
  const cam = { cx: 10, cy: -20, s: 1 }, z = zoomAbout(cam, 800, 600, 200, 150, 2.5);
  const p0 = toMap(cam, 800, 600, 200, 150), p1 = toMap(z, 800, 600, 200, 150);
  if (Math.hypot(p0.x - p1.x, p0.y - p1.y) > 1e-6) fails.push('RW-3 a zoom moved the point under the pointer');
  fails.push(...sectionFails(RW11_READ(talentsSectionOf)));
  /* RW-13 (pure): the plan over the build, its points and its steps */
  const plan = planRoute(OWNED, null, FAR, null, 'party');
  const x1 = suggestedPick(NODE_INDEX['power_strike.x1'], 'party');
  const wantPlan = { ...OWNED, 'power_strike.r3': true, 'power_strike.x1': x1, 'power_strike.r4': true, [FAR]: true };
  if (JSON.stringify(plan) !== JSON.stringify(wantPlan) || buildProblems(plan).length) fails.push('RW-13 the plan to ' + FAR + ' is ' + JSON.stringify(plan));
  if (planLeft(OWNED, plan) !== 4 || plannedOf(OWNED, plan).size !== 4) fails.push('RW-13 the plan needs ' + planLeft(OWNED, plan) + ' points, not 4');
  const step = nextPlanStep(OWNED, plan, LEVEL);
  if (!step || step.id !== 'power_strike.r3' || step.pick !== null) fails.push('RW-13 the plan\'s first step is ' + JSON.stringify(step));
  const onX = nextPlanStep({ ...OWNED, 'power_strike.r3': true }, plan, LEVEL);
  if (!onX || onX.id !== 'power_strike.x1' || onX.pick !== x1) fails.push('RW-13 the plan\'s choice is paid as ' + JSON.stringify(onX));
  const more = planRoute(OWNED, plan, 'power_strike.w2', null, 'party');
  if (!more || !more['power_strike.x2'] || more['power_strike.x1'] !== x1 || planLeft(OWNED, more) !== 6) fails.push('RW-13 a second Plan route does not go on from the plan: ' + JSON.stringify(more));
  if (planRoute(OWNED, plan, FAR, null, 'party') !== null) fails.push('RW-13 planning a planned stone again changes the plan');
  /* RW-14 (pure): an option's name finds its stone; a road its first stone */
  const found = findTalents('long hold');
  if (!found.length || found[0].id !== 'challenge.x1') fails.push('RW-14 Find talent for "long hold" gives ' + JSON.stringify(found.slice(0, 2)));
  if ((findTalents('greater mend')[0] || {}).id !== 'greater_mend.r1') fails.push('RW-14 Find talent for a move does not give its road first');
  /* RW-15 (pure): the arrow's stone */
  /* the way toward each road neighbour (read off the layout, so a new layout moves the ways, not the rule) lands on that neighbour */
  const toward = (a, b) => { const p = L.pos[a], q = L.pos[b], d = Math.hypot(q.x - p.x, q.y - p.y); return stoneToward(L.pos, a, (q.x - p.x) / d, (q.y - p.y) / d); };
  if (toward('power_strike.r3', 'power_strike.x1') !== 'power_strike.x1' || toward('power_strike.r3', 'power_strike.r2') !== 'power_strike.r2') {
    fails.push('RW-15 the ways from Power Strike stone 3 go to ' + toward('power_strike.r3', 'power_strike.x1') + ' / ' + toward('power_strike.r3', 'power_strike.r2'));
  }
  /* RW-20 (pure): the total gained is the engine's own grant at the hero's Level (half size at Level 100, its five ranks whole), the picks with a rule of their own named */
  const road = { 'turning_cut.r1': true, 'turning_cut.r2': true, 'turning_cut.r3': true, 'turning_cut.x1': 'wide_turn', 'turning_cut.r4': true, 'turning_cut.r5': true };
  const t100 = totalsOf({ ...road, 'turning_cut.x2': 'reaping_turn' }, 'club', 100);
  if (JSON.stringify(t100.moves) !== JSON.stringify([{ move: 'turning_cut', outPm: -75, r: 1 }]) || JSON.stringify(t100.extras.map((x) => x.n)) !== '["Rolling Turn"]')
    fails.push('RW-20 a Wide Turn and Rolling Turn build at Level 100 totals ' + JSON.stringify(t100));
  const guarded = totalsOf({ ...road, 'turning_cut.x2': 'guarded_turn' }, 'club', 200);
  if (JSON.stringify(guarded.when) !== JSON.stringify([{ when: 'cast:turning_cut:4000', offense: 0, defense: 2.8 }])) fails.push('RW-20 Guarded Turn at Level 200 totals ' + JSON.stringify(guarded.when));
  fails.push(...picksProblems(PICKS, NODE_INDEX, buildProblems));
  /* RW-32 */
  const said = TALENT_NODES.filter((n) => n.kind === 'crossroads').flatMap((n) => n.options.map((o) => o.id));
  const mute = said.filter((id) => !TALENTS_TEXT['say_' + TALENT_SAYS[id]]);
  if (mute.length) fails.push('RW-32 choices with no sentence: ' + mute.slice(0, 6).join(', '));
  const rowsUsed = new Set(Object.values(TALENT_SAYS).map((x) => 'say_' + x));
  const over = Object.keys(TALENT_SAYS).filter((id) => !said.includes(id)).concat(Object.keys(TALENTS_TEXT).filter((k) => k.startsWith('say_') && !rowsUsed.has(k)));
  if (over.length) fails.push('RW-32 sentences no choice wears: ' + over.slice(0, 6).join(', '));
  fails.push(...tipFails());
  return fails;
}

/* RW-30 (pure): every node's tip at Level 100 carries each number that grows at half its size, from the node's own data row (never the reader's
   way to it), at Level 200 its own words, and a whole rule never moves */
function tipFails() {
  const out = [], half = (v) => String(Math.round(v * 10) / 10), STEP = 0.35;
  const at = (id, pick, L) => { const n = NODE_INDEX[id]; return tipAt(n, pick ? (n.options || []).find((o) => o.id === pick) : null, L); };
  for (const [id, pick, L, want] of [['turning_cut.x2', 'reaping_turn', 5, 'Kills carry 1.3% of the overkill to the nearest enemy'], ['challenge.x1', 'long_hold', 100, 'Taunt holds 12 s (from 10 s)'],
    ['rend.x1', 'deep_cuts', 100, 'Bleed lasts 25% longer'], ['vow.duelists_guard', null, 100, 'After Power Strike, you take 3.2% less damage for 4 s. In return, you always take 1.4% more.'],
    ['turning_cut.x1', 'close_turn', 5, 'Damage +1% · 3 targets max'], ['border.shield_restoration.x', 'healing_shelter', 100, 'Shelter heals 25% of the shield']]) {
    if (at(id, pick, L).tip !== want) out.push('RW-30 ' + id + ' ' + pick + ' at Level ' + L + ' says ' + JSON.stringify(at(id, pick, L)) + ', want ' + want);
  }
  /* a mana saving takes at least 1 off at once (2026-12-22); a time that rounds to nothing still says where it starts */
  const mana = at('turning_cut.w2', null, 5), later = at('parry.x1', 'long_parry', 5);
  if (mana.tip !== 'Turning Blow −1 mana' || mana.from !== null) out.push('RW-30 a mana stone at Level 5 says ' + JSON.stringify(mana));
  if (later.tip !== 'Parried +0.1 s' || later.from !== 10) out.push('RW-30 a stone that gives nothing yet says ' + JSON.stringify(later));
  for (const n of TALENT_NODES) for (const o of n.options || [null]) {
    const tip = (o ? o.tip : n.tip) || '', fx = (o ? o.effects : n.effects) || [];
    if (!tip) continue;
    const h = tipAt(n, o, 100), where = n.id + (o ? ':' + o.id : '');
    if (tipAt(n, o, 200).tip !== tip) out.push('RW-30 ' + where + ' at Level 200 is not its own tip');
    const nums = (h.tip.match(/\d+(\.\d+)?/g) || []).map(Number);
    const want = [];
    for (const e of fx) {
      if (e.kind === 'step') want.push(half(Math.abs(e.steps) * STEP / 2));
      else if ((e.kind === 'react' || e.kind === 'heal_in') && e.pm) want.push(half(e.pm / 20));
      else if (e.kind === 'mod') for (const f of ['outPm', 'cdPm', 'manaPm', 'nearFallPm', 'alsoPm', 'frontPm', 'selfPm', 'tankPm']) if (e[f]) want.push(half(Math.abs(e[f]) / 20));
    }
    const gone = want.filter((w) => !nums.some((x) => Math.abs(x - Number(w)) < 0.11));   // a tie of the round (1.05) may go either way
    if (gone.length) out.push('RW-30 ' + where + ' at Level 100 says ' + JSON.stringify(h.tip) + ' and never ' + gone.join(', '));
    if (!want.length && !fx.some((e) => e.kind === 'mod' || e.kind === 'unit') && h.tip !== tip) out.push('RW-30 ' + where + ' holds whole rules only and its tip moved: ' + h.tip);
  }
  if (!rankCounts(OWNED, 'power_strike', 'sword', LEVEL) || rankCounts(OWNED, 'rend', 'sword', LEVEL) || !rankCounts(OWNED, 'mend', 'sword', LEVEL)) out.push('RW-30 a sword hero\'s rank counts wrong');
  return out;
}

// ── the page half ─────────────────────────────────────────────────────────
async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => Object.assign(clone(s.env), { version: ++s.version, ok: true }))({ p_slot: slot })));
    if (name === 'hr_load' || name === 'hr-accrue') return json(Object.assign(clone(s.env), { version: ++s.version, ok: true }));
    if (name === 'hr_talent_spend') {
      await new Promise((res) => setTimeout(res, s.delay || 0));
      const t = s.env.talents;
      if (!(t.points - t.spent > 0)) return json({ ok: false, error: 'no_points' });
      const nodes = spend(t.nodes, body.p_node, body.p_pick);
      s.env.talents = SECTION(nodes, t.level, t.points, { auto: t.auto, builds: t.builds, plan_hunt: t.plan_hunt });
      return json({ ok: true, spent: 1, envelope: Object.assign(clone(s.env), { version: ++s.version, ok: true }) });
    }
    /* 1073 hr_talent_spend_plan: the server's walk (each point to the first planned node in map order its check takes; nextPlanStep is
       the twin), refused plan_changed for a ground that is not the section's */
    if (name === 'hr_talent_spend_plan') {
      await new Promise((res) => setTimeout(res, s.delay || 0));
      const t = s.env.talents;
      if (body.p_hunt !== t.plan_hunt) return json({ ok: false, error: 'plan_changed' });
      const draft = t.builds[body.p_hunt];
      if (!draft) return json({ ok: false, error: 'no_plan' });
      let nodes = t.nodes, n = 0;
      for (let step; n < t.points - t.spent && (step = nextPlanStep(nodes, draft, t.level)); n++) nodes = spend(nodes, step.id, step.pick);
      if (!n) return json({ ok: false, error: t.points - t.spent > 0 ? 'plan_done' : 'no_points' });
      s.env.talents = SECTION(nodes, t.level, t.points, { auto: t.auto, builds: t.builds, plan_hunt: t.plan_hunt });
      return json({ ok: true, spent: n, envelope: Object.assign(clone(s.env), { version: ++s.version, ok: true }) });
    }
    /* 1069 hr_talent_auto_set: the setting, then the section says it (this stub spends nothing on turning it on) */
    if (name === 'hr_talent_auto_set') {
      await new Promise((res) => setTimeout(res, s.delay || 0));
      s.env.talents = { ...s.env.talents, auto: body.p_plan };
      return json({ ok: true, auto: body.p_plan, spent: 0, envelope: Object.assign(clone(s.env), { version: ++s.version, ok: true }) });
    }
    /* 1064 hr_talent_build_save: the saved build for the ground, or none */
    if (name === 'hr_talent_build_save') {
      await new Promise((res) => setTimeout(res, s.delay || 0));
      const builds = { ...s.env.talents.builds };
      if (body.p_nodes) builds[body.p_hunt] = body.p_nodes; else delete builds[body.p_hunt];
      s.env.talents = { ...s.env.talents, builds };
      return json({ ok: true, envelope: Object.assign(clone(s.env), { version: ++s.version, ok: true }) });
    }
    return json({ ok: true });
  });
}

async function signInAndPlay(page, base) {
  await page.goto(base + '/play.html', { waitUntil: 'load', timeout: 60000 });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('.hs-launchers'));
}

const W = '[data-hs-win="talents"]';
/* what the page shows: a stone's state, its place on screen, the stage's middle, the tier, the scale the map is drawn at */
const look = (page) => page.evaluate(({ W }) => {
  const win = document.querySelector(W);
  if (!win) return null;
  const st = {};
  for (const g of win.querySelectorAll('[data-rd-node]')) st[g.getAttribute('data-rd-node')] = ['owned', 'route', 'open', 'locked'].find((k) => g.classList.contains('is-' + k));
  const stage = win.querySelector('[data-rd-stage]').getBoundingClientRect();
  const at = (id) => { const r = win.querySelector('[data-rd-node="' + id + '"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const hearth = win.querySelector('[data-rd-node="hearth"]').getAttribute('transform'), r1 = win.querySelector('[data-rd-node="power_strike.r1"]').getAttribute('transform');
  const badge = win.querySelector('.rdm-badge');
  const bright = [...win.querySelectorAll('svg.rdm [data-rd-node]:not(.is-dim)')].map((g) => g.getAttribute('data-rd-node')).sort();
  return { st, bright, stage: { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2, w: stage.width, h: stage.height }, at: { r3: at('power_strike.r3') },
    tier: win.querySelector('svg.rdm').getAttribute('data-tier'), hearth, r1,
    badge: badge && !badge.hasAttribute('hidden') ? badge.textContent : null, card: win.querySelector('.rdw-card').innerText.replace(/\s+/g, ' '),
    width: win.getBoundingClientRect().width, room: win.offsetParent ? win.offsetParent.getBoundingClientRect().width : 0,
    countries: [...win.querySelectorAll('[data-rd-label^="c:"]:not([hidden])')].length,
    rankShown: getComputedStyle(win.querySelector('.rdm-n.is-rank')).display !== 'none',
    postShown: getComputedStyle(win.querySelector('.rdm-post')).display !== 'none' };
}, { W });
/* RW-18: the border town that lends Greater Mend (its fourth band, lane/designer-greater-mend), picked by the card's own Next-step press;
   each option's band line as the page reads it, keyed by option, with the line's box and the card's (the phone's sheet holds it) */
const GM_TOWN = 'border.shield_restoration.town';
const GM_LINE = () => { const b = borrowBand('greater_mend', 'border'); return b && b.penaltyPm > 0 ? 'Opens at Level ' + b.opensAt + ' · −' + b.penaltyPm / 10 + '% power' : 'no price'; };
const townLines = async (page, boxes = false) => {
  await page.evaluate(({ W, id }) => { const b = document.querySelector(W + ' .rdw-step'); b.setAttribute('data-node', id); b.click(); }, { W, id: GM_TOWN });
  await wait(page, ({ W }) => document.querySelectorAll(W + ' .rdw-opt').length > 0, { W }, 3000);
  await page.waitForTimeout(300);
  return page.evaluate(({ W, boxes }) => {
    const out = {};
    for (const li of document.querySelectorAll(W + ' .rdw-opt')) {
      const at = li.querySelector('.rdw-opt-at'), id = li.querySelector('[data-pick]').getAttribute('data-pick');
      const shown = at.offsetParent !== null ? at.innerText.replace(/\s+/g, ' ').trim() : null;
      if (!boxes) { out[id] = shown; continue; }
      const r = at.getBoundingClientRect(), c = document.querySelector(W + ' .rdw-card').getBoundingClientRect();
      out[id] = { shown, inside: r.width > 0 && r.left >= c.left - 1 && r.right <= c.right + 1 && r.bottom <= c.bottom + 1 && r.right <= window.innerWidth + 1 };
    }
    return out;
  }, { W, boxes });
};
/* RW-17: every country name Road view shows lies whole on the stage and under no other label, where the map opens and after a drag in
   each direction across the map (the stage dragged, never the camera set) */
const marksNow = (page) => page.evaluate(({ W }) => {
  const win = document.querySelector(W), st = win.querySelector('[data-rd-stage]').getBoundingClientRect();
  if (win.querySelector('svg.rdm').getAttribute('data-tier') !== 'road') return { tier: false, out: [] };
  const shown = [...win.querySelectorAll('[data-rd-label]:not([hidden])')];
  const out = [];
  /* the other labels, the route's cost badge, the pick's brackets and Find talent's plate */
  const others = shown.concat([...win.querySelectorAll('.rdm-badge:not([hidden]), .rdm-sel:not([hidden]), .rdw-tools')]);
  for (const m of shown.filter((e) => e.classList.contains('rdl-country'))) {
    const a = m.getBoundingClientRect();
    if (a.left < st.left || a.right > st.right || a.top < st.top || a.bottom > st.bottom) out.push(m.textContent + ' cut at the stage\'s edge');
    for (const o of others) {
      if (o === m) continue;
      const b = o.getBoundingClientRect();
      if (!(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)) out.push(m.textContent + ' under ' + o.textContent);
    }
    /* and over no stone (its drawn mark; 1 px of anti-aliasing allowed) */
    for (const g of win.querySelectorAll('svg.rdm [data-rd-node]')) {
      const f = g.querySelector('.rdm-f, .rdm-od, .rdm-wall');
      if (!f || !f.getClientRects().length) continue;
      const b = g.getBoundingClientRect();
      if (!(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1)) out.push(m.textContent + ' over the stone ' + g.getAttribute('data-rd-node'));
    }
  }
  return { tier: true, out, marks: shown.filter((e) => e.classList.contains('rdl-country')).length };
}, { W });
async function marksFails(page, where) {
  const fails = [];
  const st = await page.evaluate(({ W }) => { const r = document.querySelector(W + ' [data-rd-stage]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; }, { W });
  const dx = Math.round(st.w * 0.4), dy = Math.round(st.h * 0.4);
  let seen = 0;
  for (const [mx, my] of [[0, 0], [dx, 0], [0, dy], [-dx, 0], [-dx, 0], [0, -dy], [0, -dy], [dx, 0], [dx, 0], [dx, dy], [-dx, dy]]) {
    if (mx || my) {
      await page.mouse.move(st.x, st.y); await page.mouse.down();
      await page.mouse.move(st.x + mx / 2, st.y + my / 2, { steps: 3 }); await page.mouse.move(st.x + mx, st.y + my, { steps: 3 }); await page.mouse.up();
      await page.waitForTimeout(200);
    }
    const m = await marksNow(page);
    if (!m.tier) { fails.push('RW-17 fixture: ' + where + ' left Road view'); break; }
    seen += m.marks;
    for (const o of m.out) fails.push('RW-17 on ' + where + ', ' + o);
  }
  if (!seen) fails.push('RW-17 fixture: ' + where + ' showed no country name in Road view');
  return [...new Set(fails)];
}
const scaleOfLook = (L, lk) => { const m = /translate\(([-\d.]+),([-\d.]+)\)/.exec(lk.r1), p = L.pos['power_strike.r1']; return Math.hypot(Number(m[1]), Number(m[2])) / Math.hypot(p.x, p.y); };

async function checks(overrides, opts = {}) {
  const fails = opts.stopAtFirst ? opts.stopAtFirst([]) : [];
  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  const L = roadsLayout();
  const open = async (section, viewport = { width: 1440, height: 900 }, touch = false, more = {}, iron = false) => {
    const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
    const page = await ctx.newPage();
    if (iron) await page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error' && !/400|404/.test(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    const env = Object.assign(clone(BASE_ENV), { hunt: null, party: null, hunt_track: null, hunt_events: null, hunt_analyzer: null }, section ? { talents: section } : {}, more);
    env.state = Object.assign({}, env.state, { active_kind: 'idle', active_id: null });
    const s = { env, version: 1, calls: [], delay: 0 };
    await stub(page, s);
    await signInAndPlay(page, 'http://127.0.0.1:' + port);
    return { ctx, page, errors, s };
  };
  /* the player's way in: Character, its Talents tab, Open map */
  const tabShown = (page) => page.evaluate(() => { const b = document.querySelector('[data-hs-win="character"] .hw-tab[data-tab="talents"]'); return !!b && !b.hidden && b.offsetParent !== null; });
  const openCharacter = async (page) => {
    await page.evaluate(() => document.querySelector('.hs-launchers [data-hs-open="character"]').click());
    return wait(page, () => document.querySelector('[data-hs-win="character"] .hw-tab[data-tab="talents"]'));
  };
  const openMap = async (page) => {
    await openCharacter(page);
    await wait(page, () => { const b = document.querySelector('[data-hs-win="character"] .hw-tab[data-tab="talents"]'); return b && !b.hidden; });
    await page.evaluate(() => document.querySelector('[data-hs-win="character"] .hw-tab[data-tab="talents"]').click());
    await wait(page, () => { const b = document.querySelector('[data-hs-win="character"] .hw-tl-map'); return b && b.offsetParent !== null; });
    await page.evaluate(() => document.querySelector('[data-hs-win="character"] .hw-tl-map').click());
    return wait(page, ({ W }) => document.querySelector(W + ' [data-rd-node="hearth"][transform]'), { W });
  };
  const sent = (s) => s.calls.filter((c) => c.name === 'hr_talent_spend');
  try {
    /* RW-4: the switch off, no section: no tab, nothing to open the map */
    {
      const { ctx, page } = await open(null);
      await openCharacter(page);
      await page.waitForTimeout(300);
      const way = await page.evaluate(() => [...document.querySelectorAll('[data-hs-open="talents"]')].some((b) => b.offsetParent !== null));
      if (await tabShown(page) || way) fails.push('RW-4 the map is offered with no `talents` section from the server: ' + JSON.stringify({ tab: await tabShown(page), way }));
      await ctx.close();
    }
    /* RW-29: three points to spend, then none, on a desktop and a phone */
    for (const [spare, phone] of [[3, false], [0, false], [3, true]]) {
      const spent = Object.keys(OWNED).length;
      const { ctx, page } = await open(SECTION(OWNED, LEVEL, spent + spare), phone ? { width: 922, height: 423 } : undefined, phone);
      await openCharacter(page);
      const says = await page.evaluate(() => { const b = document.querySelector('.hs-launchers [data-hs-open="character"]'), c = b && b.querySelector('.hs-launch-count'), q = c && c.getBoundingClientRect(), r = b && b.getBoundingClientRect();
        const tab = document.querySelector('[data-hs-win="character"] .hw-tab[data-tab="talents"]');
        return { icon: c ? c.textContent : null, inside: !c || (q.width > 0 && q.left >= r.left && q.right <= r.right && q.top >= r.top && q.bottom <= r.bottom), label: b && b.getAttribute('aria-label'), tab: (tab && tab.querySelector('.hw-tab-count').textContent) || null }; });
      const want = spare ? String(spare) : null;
      if (says.icon !== want || says.tab !== want || !says.inside || /points? to spend/.test(says.label) !== spare > 0) fails.push('RW-29 with ' + spare + ' points to spend' + (phone ? ' on a phone' : '') + ' the Character icon and its Talents tab read ' + JSON.stringify(says));
      await ctx.close();
    }
    /* RW-5 .. RW-8 on a desktop */
    {
      const { ctx, page, errors, s } = await open(SECTION());
      if (!await openMap(page)) fails.push('RW-5 fixture: the map never drew');
      await page.waitForTimeout(400);
      let lk = await look(page);
      if (!lk) throw new Error('no window');
      if (lk.tier !== 'road') fails.push('RW-5 it opens at ' + lk.tier + ' view, not Road');
      if (Math.abs(lk.at.r3.x - lk.stage.x) > lk.stage.w / 2 - 20 || Math.abs(lk.at.r3.y - lk.stage.y) > lk.stage.h / 2 - 20) fails.push('RW-5 it opens with the next stone of the suggested road off the stage: ' + JSON.stringify([lk.at.r3, lk.stage]));
      const own = [...stonesFor('sword', 'party')].sort();
      if (lk.bright.join() !== own.join() || own.length > TALENT_NODES.length / 3) fails.push('RW-5 ' + lk.bright.length + ' stones stand bright, not the sword\'s own ' + own.length);
      if (lk.st['power_strike.r1'] !== 'owned' || lk.st['power_strike.r2'] !== 'owned' || lk.st.hearth !== 'owned') fails.push('RW-5 the server\'s owned stones are not owned');
      if (lk.st['power_strike.r3'] !== 'open' || lk.st['power_strike.x1'] !== 'locked') fails.push('RW-5 the states are not the server\'s: ' + lk.st['power_strike.r3'] + ' ' + lk.st['power_strike.x1']);
      if (Object.values(lk.st).filter((v) => v === 'owned').length !== 3) fails.push('RW-5 more stones owned than the server holds');

      /* RW-16: nothing picked, the desktop's card column says what is next, the plan and the key */
      const none = await page.evaluate(({ W }) => {
        const c = document.querySelector(W + ' .rdw-none');
        /* each key stone as the map's stylesheet paints it: fill and edge */
        const paint = (k) => { const f = c.querySelector('[data-key="' + k + '"] .rdm-f'); if (!f) return null; const cs = getComputedStyle(f); return cs.fill + '/' + cs.stroke; };
        return { text: c.innerText.replace(/\s+/g, ' '), shown: c.offsetParent !== null,
          key: [...c.querySelectorAll('.rdw-key [data-key]')].filter((li) => li.offsetParent !== null).map((li) => li.getAttribute('data-key') + ':' + li.lastElementChild.textContent
            + ':' + li.querySelector('.rdm-n').classList.contains('is-' + li.getAttribute('data-key'))),
          paints: ['crossroads', 'open', 'owned'].map(paint) };
      }, { W });
      const wantKey = ['rank', 'crossroads', 'waystone', 'vow', 'open', 'owned'].map((k) => k + ':' + TT('key_' + k) + ':true');
      if (!none.shown || !none.text.startsWith(TT('guide')) || !new RegExp('\\b' + TT('points_label') + ' 4\\b').test(none.text) || !none.text.includes(TT('next_point') + ' ' + TT('level', { level: LEVEL + 1 }))
        || !none.text.includes(TT('next_label') + ' ' + TT('rank_name', { move: 'Power Strike' }) + ' ' + TT('rank_tip', { bonus: '1% more damage' })) || /Plan\b/.test(none.text)) {
        fails.push('RW-16 with nothing picked the card reads ' + JSON.stringify(none.text.slice(0, 240)));
      }
      if (JSON.stringify(none.key) !== JSON.stringify(wantKey) || new Set(none.paints).size !== 3 || none.paints.includes(null)) fails.push('RW-16 the key reads ' + JSON.stringify(none));
      /* RW-17: Road view's country names, here and after pans across the map */
      fails.push(...(await marksFails(page, 'the desktop')));
      /* RW-16: an open road's card names it once (its kind line), the stone by its move; picked by the card's own Next-step press */
      await page.evaluate(({ W }) => { const b = document.querySelector(W + ' .rdw-step'); b.setAttribute('data-node', 'power_strike.open'); b.click(); }, { W });
      await page.waitForTimeout(400);
      const openCard = await page.evaluate(({ W }) => ({ kind: document.querySelector(W + ' .rdw-kind').textContent, name: document.querySelector(W + ' .rdw-name').textContent,
        tip: document.querySelector(W + ' .rdw-sel .rdw-tip').innerText, times: (document.querySelector(W + ' .rdw-card').innerText.match(/spare points/gi) || []).length }), { W });
      if (openCard.kind !== TT('kind_open') || openCard.name !== 'Power Strike' || openCard.times !== 1 || !openCard.tip.startsWith(TT('open_tip', { per: 20, bonus: '1% more damage' }))) fails.push('RW-16 an open road\'s card reads ' + JSON.stringify(openCard));
      /* RW-30: a rank stone says what its point does for this weapon, and a choice its numbers at the hero's Level */
      const cardOf = async (id) => { await page.evaluate(({ W, id }) => { const b = document.querySelector(W + ' .rdw-step'); b.setAttribute('data-node', id); b.click(); }, { W, id }); await page.waitForTimeout(300);
        return page.evaluate(({ W }) => [document.querySelector(W + ' .rdw-sel .rdw-tip').textContent, ...[...document.querySelectorAll(W + ' .rdw-opt-name > small:first-of-type')].map((x) => x.textContent), ...[...document.querySelectorAll(W + ' .rdw-opt-says')].map((x) => x.textContent)], { W }); };
      /* each option's effects as label/value rows at the hero's Level (CLAUDE.md §11), its words only where it names no number: a numbers
         line wrong is RW-30, a words line wrong RW-32. challenge.x1 holds both kinds (power_strike.x1 names numbers only since 12-21). */
      const optSaid = (id) => NODE_INDEX[id].options.map((o) => { const tip = tipAt(NODE_INDEX[id], o, LEVEL).tip, nums = /\d/.test(tip);
        return { small: nums ? '' : tip, says: nums ? tip.split(' · ').join('\n') : TALENT_SAYS[o.id] ? TALENTS_TEXT['say_' + TALENT_SAYS[o.id]] : '', rule: nums ? 'RW-30' : 'RW-32' }; });
      const said = [await cardOf('power_strike.r3'), await cardOf('precision_shot.r1'), await cardOf('power_strike.x1'), await cardOf('challenge.x1')];
      const wantSaid = [[TT('rank_tip', { bonus: '1% more damage' })], [TALENTS_TEXT.rank_tip_idle]];
      if (JSON.stringify(said.slice(0, 2)) !== JSON.stringify(wantSaid)) fails.push('RW-30 the rank stones say ' + JSON.stringify(said.slice(0, 2)));
      for (const [k, id] of [[2, 'power_strike.x1'], [3, 'challenge.x1']]) {
        const rows = optSaid(id), n = rows.length, got = said[k];
        if (got.length !== 1 + 2 * n) fails.push('RW-30 the ' + id + ' card reads ' + JSON.stringify(got));
        rows.forEach((w, i) => {
          if (got[1 + i] !== w.small) fails.push('RW-30 ' + id + ' option ' + (i + 1) + '\'s rule line reads ' + JSON.stringify(got[1 + i]) + ', want ' + JSON.stringify(w.small));
          if (got[1 + n + i] !== w.says) fails.push(w.rule + ' ' + id + ' option ' + (i + 1) + ' says ' + JSON.stringify(got[1 + n + i]) + ', want ' + JSON.stringify(w.says));
        });
      }
      if (!optSaid('challenge.x1').some((w) => w.rule === 'RW-32') || !optSaid('power_strike.x1').some((w) => w.rule === 'RW-30')) fails.push('RW-30 CONTROL: the two cards no longer hold a words option and a numbers option');
      if (said[2][0] !== 'Choose 1 of 3 ways to change Power Strike.' || /30%/.test(said[2][4] || '')) fails.push('RW-30 the power_strike.x1 card reads ' + JSON.stringify(said[2]));
      await page.click(W + ' [data-hs-act="rd-clear"]');
      await page.click(W + ' [data-hs-act="rd-view"][data-view="mine"]');
      await page.waitForTimeout(300);

      /* RW-31: the asked Reset says what it leaves; another press takes the question, and nothing is sent */
      {
        const ask = () => page.evaluate(({ W }) => [document.querySelector(W + ' .rdw-reset').textContent, document.querySelector(W + ' .rdw-reset-note').textContent], { W });
        const before = await ask();
        await page.click(W + ' .rdw-reset');
        const asked = await ask();
        if (before[1] !== '' || asked[0] !== TT('reset_ask', { price: '1,200 gp' }) || asked[1] !== TT('reset_note') || s.calls.some((c) => c.name === 'hr_talent_reset')) fails.push('RW-31 Reset reads ' + JSON.stringify([before, asked]));
      }

      /* RW-6 */
      await page.click(W + ' [data-hs-act="rd-view"][data-view="all"]');
      await page.waitForTimeout(300);
      lk = await look(page);
      if (lk.tier !== 'country' || lk.countries !== L.countries.length || lk.rankShown) fails.push('RW-6 All weapons: ' + JSON.stringify({ tier: lk.tier, names: lk.countries, ranks: lk.rankShown }));
      if (lk.bright.length !== TALENT_NODES.length) fails.push('RW-5 All weapons leaves ' + (TALENT_NODES.length - lk.bright.length) + ' stones dim');
      await page.click(W + ' [data-hs-act="rd-view"][data-view="mine"]');
      await page.waitForTimeout(300);
      lk = await look(page);
      if (lk.tier !== 'road') fails.push('RW-6 Your skills is at ' + lk.tier + ' view');
      await page.mouse.move(lk.stage.x, lk.stage.y);
      /* one notch at a time until the tier turns: it lands on Node's own scale, never past it */
      for (let i = 0; i < 12 && (await look(page)).tier === 'road'; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(120); }
      await page.waitForTimeout(200);
      lk = await look(page);
      if (lk.tier !== 'node' || !lk.postShown || Math.abs(scaleOfLook(L, lk) - TIER_SCALE.node) > 0.01) fails.push('RW-6 the wheel did not land on Node\'s own scale: ' + lk.tier + ' ' + scaleOfLook(L, lk).toFixed(3));
      await page.click(W + ' [data-hs-act="rd-view"][data-view="mine"]');
      await page.waitForTimeout(300);

      /* RW-7: a far stone */
      const box = await page.evaluate(({ W }) => { const r = document.querySelector(W + ' [data-rd-node="power_strike.x2"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, { W });
      await page.mouse.click(box.x, box.y);
      await page.waitForTimeout(300);
      lk = await look(page);
      const route = Object.entries(lk.st).filter(([, v]) => v === 'route').map(([k]) => k).sort();
      const want = routeTo(OWNED, LEVEL, 'power_strike.x2', 4);
      if (route.join() !== [...want.path].sort().join()) fails.push('RW-7 the route drawn is not the route: ' + route.join());
      if (lk.badge !== String(want.cost)) fails.push('RW-7 the badge reads ' + JSON.stringify(lk.badge) + ', not ' + want.cost);
      if (!lk.card.includes(TT('cost') + ' 5 points') || !lk.card.includes(TT('reach') + ' ' + TT('level', { level: 8 })) || !lk.card.includes(TT('have') + ' 4 points')) fails.push('RW-7 the card reads ' + lk.card.slice(0, 260));
      const takeFar = await page.evaluate(({ W }) => [...document.querySelectorAll(W + ' [data-hs-act="rd-take"]')].some((b) => !b.hidden && !b.disabled && b.offsetParent !== null), { W });
      if (takeFar) fails.push('RW-7 a stone 5 points away offers a Take');
      if (sent(s).length) fails.push('RW-7 a preview sent a spend');

      /* RW-8: Next step, then ONE spend, owned only by the answer */
      await page.click(W + ' .rdw-step');
      await page.waitForTimeout(300);
      const takeOn = await page.evaluate(({ W }) => { const b = document.querySelector(W + ' .rdw-take'); return !!b && !b.hidden && !b.disabled; }, { W });
      if (!takeOn) fails.push('RW-8 the next stone\'s Take is off: ' + (await look(page)).card.slice(0, 200));
      else {
        s.delay = 900;
        await page.click(W + ' .rdw-take');
        await page.waitForTimeout(250);
        const mid = await look(page);
        const midOff = await page.evaluate(({ W }) => document.querySelector(W + ' .rdw-take').disabled, { W });
        if (mid.st['power_strike.r3'] === 'owned') fails.push('RW-8 the stone is owned before the server answered (a prediction)');
        if (!midOff) fails.push('RW-8 Take stays on while the spend is out');
        await wait(page, ({ W }) => document.querySelector(W + ' [data-rd-node="power_strike.r3"]').classList.contains('is-owned'), { W }, 5000);
        const after = await look(page);
        const calls = sent(s);
        if (calls.length !== 1 || calls[0].body.p_node !== 'power_strike.r3' || calls[0].body.p_pick !== null) fails.push('RW-8 the press sent ' + JSON.stringify(calls.map((c) => c.body)));
        if (after.st['power_strike.r3'] !== 'owned') fails.push('RW-8 the answer\'s envelope did not own the stone');
        if (!/Points\s*3\b/.test(await page.evaluate(({ W }) => document.querySelector(W + ' .rdw-band').innerText.replace(/\s+/g, ' '), { W }))) fails.push('RW-8 the points are not the server\'s after the answer');
      }
      if (errors.length) fails.push('RW-5 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    /* RW-9: no point left on the server */
    {
      const { ctx, page, s } = await open(SECTION(PAST, 5));
      await openMap(page);
      await page.waitForTimeout(400);
      const vow = (await look(page)).st['vow.single_combat'];
      if (vow !== 'locked') fails.push('RW-9 at Level 5 with no point left a vow stands ' + vow);
      await page.click(W + ' .rdw-none-show');
      await page.waitForTimeout(300);
      const t = await page.evaluate(({ W }) => { const b = document.querySelector(W + ' .rdw-take'); return { off: !b || b.hidden || b.disabled, why: document.querySelector(W + ' .rdw-why').textContent }; }, { W });
      if (!t.off || t.why !== 'No points') fails.push('RW-9 with no point left Take reads ' + JSON.stringify(t));
      await page.evaluate(({ W }) => document.querySelector(W + ' .rdw-take').click(), { W });
      await page.waitForTimeout(300);
      if (sent(s).length) fails.push('RW-9 a press with no point sent a spend');
      await ctx.close();
    }
    const band = (page) => page.evaluate(({ W }) => { const b = document.querySelector(W + ' [data-hs-act="rd-auto"]'); return b ? { pressed: b.getAttribute('aria-pressed'), off: b.disabled } : null; }, { W });
    const calls = (s, name) => s.calls.filter((c) => c.name === name);
    const COMPANY = { company: { wear_upgrades: true, if_one_falls: 'hunt_on', plan_hunt: GROUND, heroes: 1 } };
    /* RW-12 to RW-20 read the Character window's Talents tab and the Roads window's band side by side: the player's switch Keep several
       windows open (src/data/the-path.js STACK_WINDOWS; off by default since Tyler 2026-12-20, one window at a time, tests/shell-core.mjs W31) */
    const SEVERAL = { client_state: { stackWindows: { on: true, at: 1 } } };
    /* RW-12, RW-14, RW-15 on a desktop */
    {
      const { ctx, page, errors, s } = await open(SECTION(), undefined, false, { ...COMPANY, ...SEVERAL });
      await openMap(page);
      await page.waitForTimeout(400);
      /* RW-11 in the page: the section reader the page itself serves */
      const read = await page.evaluate(async (ins) => { const m = await import('/src/session/talent-sections.js'); return ins.map((x) => m.talentsSectionOf(x)); }, RW11_IN);
      fails.push(...sectionFails(read).map((f) => f + ' (the page\'s reader)'));
      /* RW-12: the standing rule, drawn from the server's `auto` only */
      let b = await band(page);
      if (!b || b.pressed !== 'false') fails.push('RW-12 with the server\'s auto off the toggle reads ' + JSON.stringify(b));
      s.delay = 900;
      await page.click(W + ' [data-hs-act="rd-auto"]');
      await page.waitForTimeout(250);
      b = await band(page);
      if (b.pressed !== 'false') fails.push('RW-12 the toggle turned on before the server answered');
      if (!b.off) fails.push('RW-12 the toggle stays on while its press is out');
      await wait(page, ({ W }) => document.querySelector(W + ' [data-hs-act="rd-auto"]').getAttribute('aria-pressed') === 'true', { W }, 5000);
      let a = calls(s, 'hr_talent_auto_set');
      if (a.length !== 1 || a[0].body.p_plan !== 'party' || (await band(page)).pressed !== 'true') fails.push('RW-12 turning it on sent ' + JSON.stringify(a.map((c) => c.body.p_plan)) + ' and reads ' + (await band(page)).pressed);
      s.delay = 0;
      await page.click(W + ' [data-hs-act="rd-auto"]');
      await wait(page, ({ W }) => document.querySelector(W + ' [data-hs-act="rd-auto"]').getAttribute('aria-pressed') === 'false', { W }, 5000);
      a = calls(s, 'hr_talent_auto_set');
      if (a.length !== 2 || a[1].body.p_plan !== 'route') fails.push('RW-12 turning it off sent ' + JSON.stringify(a.map((c) => c.body.p_plan)));
      /* RW-19: ONE SETTING, read by the tab's two ways and the band's toggle */
      const both = () => page.evaluate(({ W }) => {
        const C = '[data-hs-win="character"] ', bandB = document.querySelector(W + ' [data-hs-act="rd-auto"]');
        return { ways: [...document.querySelectorAll(C + '.hw-tl-way')].map((b) => b.getAttribute('data-way') + ':' + b.getAttribute('aria-pressed')).join(), band: bandB ? bandB.textContent : null,
          oneShot: !!document.querySelector(C + '[data-hs-act="tl-suggested"]'),
          card: (() => { const sp = document.querySelector(W + ' .rdw-none .rdw-spent'); return sp && !sp.hidden ? [sp.querySelector('h4').textContent]
            .concat([...sp.querySelectorAll('li')].map((li) => li.querySelector('span').textContent + ' ' + li.querySelector('b').textContent)) : null; })() };
      }, { W });
      await page.evaluate(() => document.querySelector('[data-hs-win="character"] .hw-tab[data-tab="talents"]').click());
      await page.waitForTimeout(250);
      let one = await both();
      /* RW-20 in the page: the tab's Total gained, the server's build at the server's Level (two rank stones of 6 points: +2% on their move, 4 unspent) */
      const total = await page.evaluate(() => { document.querySelector('[data-hs-win="character"] .hw-tl-gives').open = true; return [document.querySelector('[data-hs-win="character"] .hw-tl-total-h')?.textContent,
        ...[...document.querySelectorAll('[data-hs-win="character"] .hw-tl-total li')].map((li) => li.innerText.replace(/\s+/g, ' ').trim())]; });
      if (JSON.stringify(total) !== JSON.stringify([TT('total_head', { level: LEVEL }), 'Power Strike Damage +2%', TT('total_idle') + ' ' + (pointsAt(LEVEL) - 2)])) fails.push('RW-20 the tab Total gained reads ' + JSON.stringify(total));
      if (one.oneShot || one.ways !== 'route:true,party:false' || one.band !== TT('auto_off')) fails.push('RW-19 with the server\'s own route on the tab and the band read ' + JSON.stringify(one));
      if (JSON.stringify(one.card) !== JSON.stringify(['Spent', 'Power Strike 2 points'])) fails.push('RW-19 the map card\'s Spent reads ' + JSON.stringify(one.card));
      await page.evaluate(() => document.querySelector('[data-hs-win="character"] [data-way="party"]').click());
      await wait(page, () => document.querySelector('[data-hs-win="character"] [data-way="party"]').getAttribute('aria-pressed') === 'true', null, 5000);
      one = await both();
      a = calls(s, 'hr_talent_auto_set');
      if (calls(s, 'hr_talent_spend_suggested').length || a.length !== 3 || a[2].body.p_plan !== 'party') fails.push('RW-19 the tab\'s press sent ' + JSON.stringify(s.calls.filter((c) => /^hr_talent/.test(c.name)).map((c) => c.name + ':' + c.body.p_plan)));
      if (one.ways !== 'route:false,party:true' || one.band !== TT('auto_on')) fails.push('RW-19 with the server\'s auto on the tab and the band read ' + JSON.stringify(one));

      /* RW-14: Find talent, by an option's name */
      if (await page.evaluate(({ W }) => document.querySelector(W + ' .rdw-tools').offsetParent !== null, { W })) fails.push('RW-14 Find talent stands over the hero\'s own skills');
      await page.click(W + ' [data-hs-act="rd-view"][data-view="all"]');
      await page.waitForTimeout(300);
      await page.click(W + ' .rdw-find');
      await page.keyboard.type('long hold');
      await page.waitForTimeout(200);
      const hits = await page.evaluate(({ W }) => [...document.querySelectorAll(W + ' .rdw-found [data-node]')].map((x) => x.getAttribute('data-node')), { W });
      if (hits[0] !== 'challenge.x1') fails.push('RW-14 Find talent lists ' + JSON.stringify(hits));
      /* the tools stand on one plate (no label shows between the presses), and the found list hangs under it, never stretching it */
      const plate = await page.evaluate(({ W }) => {
        const tools = document.querySelector(W + ' .rdw-tools'), r = tools.getBoundingClientRect(), list = document.querySelector(W + ' .rdw-found').getBoundingClientRect();
        const field = document.querySelector(W + ' .rdw-find').getBoundingClientRect();
        return { bg: getComputedStyle(tools).backgroundColor, tall: Math.round(r.height - field.height), under: list.top >= field.bottom && list.height > 0 };
      }, { W });
      if (/rgba\(0, 0, 0, 0\)|transparent/.test(plate.bg) || plate.tall > 16 || !plate.under) fails.push('RW-14 the tools are not one plate over the map: ' + JSON.stringify(plate));
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      const picked = await page.evaluate(({ W }) => {
        const g = document.querySelector(W + ' [data-rd-node="challenge.x1"]'), r = g.getBoundingClientRect(), st = document.querySelector(W + ' [data-rd-stage]').getBoundingClientRect();
        return { sel: g.classList.contains('is-sel'), inside: r.x > st.x && r.right < st.right && r.y > st.y && r.bottom < st.bottom,
          list: document.querySelectorAll(W + ' .rdw-found li').length, value: document.querySelector(W + ' .rdw-find').value };
      }, { W });
      if (!picked.sel || !picked.inside || picked.list || picked.value) fails.push('RW-14 Enter on a find did not pick it on screen: ' + JSON.stringify(picked));
      await page.click(W + ' [data-hs-act="rd-view"][data-view="mine"]');
      await page.waitForTimeout(300);

      /* RW-15: the keys */
      await page.click(W + ' [data-hs-act="rd-clear"]');
      await page.focus(W + ' [data-rd-stage]');
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(300);
      const selOf = () => page.evaluate(({ W }) => { const g = document.querySelector(W + ' .rdm-n.is-sel'); return g ? g.getAttribute('data-rd-node') : null; }, { W });
      let k = await selOf();
      if (k !== 'power_strike.r3') fails.push('RW-15 the first arrow picks ' + k + ', not the next suggested stone');
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(300);
      k = await selOf();
      const wantLeft = stoneToward(L.pos, 'power_strike.r3', -1, 0);
      if (k !== wantLeft) fails.push('RW-15 the left arrow picks ' + k + ', not ' + wantLeft);
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(300);
      if ((k = await selOf()) !== stoneToward(L.pos, wantLeft, 1, 0)) fails.push('RW-15 the right arrow picks ' + k);
      const before = sent(s).length;
      await page.keyboard.press('Enter');
      await wait(page, ({ W }) => document.querySelector(W + ' [data-rd-node="power_strike.r3"]').classList.contains('is-owned'), { W }, 5000);
      const took = sent(s).slice(before);
      if (took.length !== 1 || took[0].body.p_node !== 'power_strike.r3') fails.push('RW-15 Enter sent ' + JSON.stringify(took.map((c) => c.body)));
      await page.focus(W + ' [data-rd-stage]');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
      if (await selOf()) fails.push('RW-15 Escape did not let go of the stone');
      if (!await page.evaluate(({ W }) => !!document.querySelector(W), { W })) fails.push('RW-15 Escape on a picked stone closed the window');
      /* RW-18: a border town's card says each lent move's opening Level and its price (borrowBand: Greater Mend's fourth band) */
      const lent = await townLines(page);
      if (lent.use_greater_mend !== GM_LINE() || lent.use_shelter !== 'Opens at Level ' + borrowBand('shelter', 'border').opensAt + ' · Full power') {
        fails.push('RW-18 the border town\'s options read ' + JSON.stringify(lent));
      }
      if (errors.length) fails.push('RW-12 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    /* RW-19, HUNTING: the hero's own picks answer in a hunt as the automatic ones do (1366-talents-in-hunt.sql), and so does starting over
       (1491-talent-reset-in-hunt.sql; Tyler 2026-12-21: "This is always available to be reset") */
    {
      const { ctx, page, errors, s } = await open(SECTION(OWNED, LEVEL, pointsAt(LEVEL) - 1, { auto: 'party' }), undefined, false, { hunt: clone(BASE_ENV.hunt), ...SEVERAL });
      const C = '[data-hs-win="character"] ';
      await openMap(page);
      const map = await page.evaluate((W) => { const go = document.querySelector(W + ' [data-hs-act="rd-auto"]'), rb = document.querySelector(W + ' [data-hs-act="rd-reset"]');
        return { go: go.disabled, reset: [rb.textContent, rb.disabled].join() }; }, W);
      if (map.go || map.reset !== TT('reset_at', { price: '1,200 gp' }) + ',false') fails.push('RW-19 while hunting the map\'s band reads ' + JSON.stringify(map));
      await page.evaluate((C) => document.querySelector(C + '.hw-tab[data-tab="talents"]').click(), C);
      await page.waitForTimeout(300);
      const tab = await page.evaluate((C) => { const rb = document.querySelector(C + '[data-hs-act="tl-reset"]');
        return { ways: [...document.querySelectorAll(C + '.hw-tl-way')].map((b) => b.disabled).join(), reset: [rb.textContent, rb.disabled].join() }; }, C);
      if (tab.ways !== 'false,false' || tab.reset !== TT('start_over', { price: '1,200 gp' }) + ',false') fails.push('RW-19 while hunting the tab reads ' + JSON.stringify(tab));
      else {
        const said = await page.evaluate(async (C) => {
          const $ = (q) => document.querySelector(C + q), wait = () => new Promise((r) => setTimeout(r, 200));
          $('[data-way="route"]').click(); await wait();
          if (!$('.hw-tl-skill.is-open')) { $('.hw-tl-head').click(); await wait(); }
          const pick = [...document.querySelectorAll(C + '.hw-tl-skill.is-open [data-hs-act="tl-pick"]')].find((b) => !b.hidden && !b.disabled);
          if (!pick) return null;
          pick.click(); await wait();
          const note = $('.hw-tl-when').textContent;
          $('[data-hs-act="tl-save"]').click();
          return note;
        }, C);
        await page.waitForTimeout(700);
        const went = s.calls.filter((c) => /^hr_talent/.test(c.name)).map((c) => c.name + ':' + (c.body.p_hunt || c.body.p_plan)).join();
        if (said !== TT('in_hunt')) fails.push('RW-19 a pick changed in a hunt says ' + JSON.stringify(said));
        if (went !== 'hr_talent_build_save:hero,hr_talent_auto_set:route') fails.push('RW-19 a route saved in a hunt sent ' + JSON.stringify(went));
        /* Start over in the hunt: the first press asks with the price, the second turns Auto-pick off and sends ONE reset at that price */
        const before = s.calls.length;
        const asked = await page.evaluate(async (C) => {
          const b = document.querySelector(C + '[data-hs-act="tl-reset"]');
          b.click(); await new Promise((r) => setTimeout(r, 200));
          return [b.textContent, b.disabled].join();
        }, C);
        await page.evaluate((C) => document.querySelector(C + '[data-hs-act="tl-reset"]').click(), C);
        await page.waitForTimeout(700);
        const reset = s.calls.slice(before).filter((c) => /^hr_talent/.test(c.name)).map((c) => c.name + ':' + (c.name === 'hr_talent_reset' ? c.body.p_price : c.body.p_plan)).join();
        if (asked !== TT('start_over_ask', { price: '1,200 gp' }) + ',false' || reset !== 'hr_talent_auto_set:null,hr_talent_reset:1200') fails.push('RW-19 Start over in a hunt asked ' + JSON.stringify(asked) + ' and sent ' + JSON.stringify(reset));
      }
      if (errors.length) fails.push('RW-19 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    /* RW-33: nothing asks without a point, nor a hero that has chosen; Later asks once */
    for (const [why, sec] of [['with no point', SECTION({}, 1, 0, { asks: true })], ['once chosen', SECTION({}, 2, 1, { auto: 'party' })]]) {
      const { ctx, page } = await open(sec);
      await page.waitForTimeout(700);
      if (await page.evaluate(() => !!document.querySelector('[data-hs-win="talent-ask"]'))) fails.push('RW-33 the popup asks ' + why);
      await ctx.close();
    }
    /* RW-33 under ?ui=iron (play-test 2026-12-21 P1-1: the popup came up mid-hunt and Summary opened over it): no window asks; the point
       is the count on the dock's Talents socket (the HUD pass gave Talents its own socket, launcher.js pointsFor), never on Character's too */
    {
      const { ctx, page } = await open(SECTION({}, 2, 1, { asks: true }), undefined, false, {}, true);
      await page.waitForTimeout(900);
      const r = await page.evaluate(() => { const n = (id) => (document.querySelector('[data-hs-open="' + id + '"] .hs-launch-count') || {}).textContent || '';
        return { iron: document.documentElement.getAttribute('data-ui') === 'iron', pop: !!document.querySelector('[data-hs-win="talent-ask"]'), mark: n('talents'), character: n('character') }; });
      if (!r.iron || r.pop || r.mark !== '1' || r.character !== '') fails.push('RW-33 under ?ui=iron the first point opens a window, or marks no count on Talents, or a second on Character: ' + JSON.stringify(r));
      await ctx.close();
    }
    const asked = (page) => wait(page, () => document.querySelector('[data-hs-win="talent-ask"] [data-hs-act="ta-route"] b')?.textContent, null, 5000);
    const C = '[data-hs-win="character"] ';
    const guide = (page) => page.evaluate((C) => { const g = document.querySelector(C + '.hw-tl-guide'); return !g || g.hidden ? null : { n: g.querySelector('small').textContent, lit: [...document.querySelectorAll(C + '.is-guided')].map((e) => e.classList[0]).join(), p: g.querySelector('p').textContent }; }, C);
    const walk = async (page, want, name) => {
      const said = [];
      for (let i = 0; i < 3; i++) {
        const g = await guide(page);
        said.push(g && g.p);
        if (!g || g.n !== (i + 1) + ' of 3' || g.lit !== want[i]) fails.push('RW-35 ' + name + ' card ' + (i + 1) + ' reads ' + JSON.stringify(g) + ', want ' + want[i]);
        await page.evaluate((C) => document.querySelector(C + '[data-hs-act="tl-guide-next"]').click(), C);
        await page.waitForTimeout(120);
      }
      if (await guide(page)) fails.push('RW-35 Got it leaves the ' + name + ' walkthrough up');
      return said;
    };
    {
      const { ctx, page, s } = await open(SECTION({}, 2, 1, { asks: true }));
      if (!await asked(page)) fails.push('RW-33 the first point opens no popup');
      else {
        const pop = await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="talent-ask"] .hw-tl-way b')].map((b) => b.textContent));
        if (pop.join('|') !== [TT('way_route'), TT('way_party')].join('|')) fails.push('RW-33 the popup offers ' + JSON.stringify(pop));
        await page.click('[data-hs-act="ta-later"]');
        await page.waitForTimeout(500);
        if (await page.evaluate(() => !!document.querySelector('[data-hs-win="talent-ask"]:not(.is-leaving)')) || s.calls.some((c) => /^hr_talent/.test(c.name))) fails.push('RW-33 Later leaves the popup up, or sends something');
      }
      await ctx.close();
    }
    /* RW-33, RW-35: the recommended route, one press */
    {
      const { ctx, page, errors, s } = await open(SECTION({}, 2, 1, { asks: true }));
      await asked(page);
      await page.click('[data-hs-act="ta-party"]');
      await wait(page, (C) => document.querySelector(C + '[data-way="party"]')?.getAttribute('aria-pressed') === 'true', C, 5000);
      const a = calls(s, 'hr_talent_auto_set').map((c) => c.body.p_plan);
      if (a.join() !== 'party' || calls(s, 'hr_talent_build_save').length) fails.push('RW-33 Auto-pick sent ' + JSON.stringify(a));
      await page.waitForTimeout(300);
      const said = await walk(page, ['hw-tl-skills', 'hw-tl-next', 'hw-tl-ways'], 'auto-pick');
      /* the free reset's Level is the data row's, filled in, never a bare {level} (Tyler 2026-12-21: "Free until level 40") */
      const free = TALENTS_TEXT.guide_auto_1.replace('{level}', String(TALENT_RESET.freeUntilLevel));
      if (!free.includes('Level ' + TALENT_RESET.freeUntilLevel) || said[0] !== free) fails.push('RW-35 the auto-pick first card reads ' + JSON.stringify(said[0]) + ', want ' + JSON.stringify(free));
      const sees = await page.evaluate((C) => ({ picks: [...document.querySelectorAll(C + '.is-open [data-hs-act="tl-pick"]')].filter((b) => !b.hidden).length, rec: document.querySelectorAll(C + '.hw-tl-body .is-current').length }), C);
      if (sees.picks || !sees.rec) fails.push('RW-34 under auto-pick the tab offers presses, or shows no pick: ' + JSON.stringify(sees));
      if (errors.length) fails.push('RW-33 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    /* RW-34, RW-35: the hero's own route, set in its first hunt from the Talents tab (the popup waits for town), on a desktop and a phone */
    for (const phone of [false, true]) {
      const on = phone ? ' on a phone' : '';
      const { ctx, page, errors, s } = await open(SECTION({}, 2, 1, { asks: true }), phone ? { width: 922, height: 423 } : undefined, phone, { hunt: clone(BASE_ENV.hunt) });
      await page.waitForTimeout(700);
      if (await page.evaluate(() => !!document.querySelector('[data-hs-win="talent-ask"]'))) fails.push('RW-33' + on + ' the popup opens over a hunt');
      await openCharacter(page);
      await page.evaluate((C) => document.querySelector(C + '.hw-tab[data-tab="talents"]').click(), C);
      await wait(page, (C) => document.querySelector(C + '[data-way="route"]'), C, 5000);
      await page.click(C + '[data-way="route"]');
      await wait(page, (C) => document.querySelector(C + '[data-way="route"]')?.getAttribute('aria-pressed') === 'true', C, 5000);
      await page.waitForTimeout(300);
      await walk(page, ['hw-tl-skills', 'hw-tl-skills', 'hw-tl-acts'], 'route' + on);
      const tab = await page.evaluate((C) => { const open = document.querySelector(C + '.hw-tl-skill.is-open');
        return { skills: document.querySelectorAll(C + '.hw-tl-skill').length, choices: open ? [...open.querySelectorAll('[data-choice]')].map((x) => x.querySelectorAll('li').length).join() : '',
          mute: open ? [...open.querySelectorAll('.hw-tl-says')].filter((x) => !x.textContent).length : -1, save: !document.querySelector(C + '[data-hs-act="tl-save"]').hidden }; }, C);
      if (tab.skills !== skillsOf('sword').length || tab.choices !== '3,3' || tab.mute || tab.save) fails.push('RW-34' + on + ' the tab shows ' + JSON.stringify(tab));
      const option = NODE_INDEX['power_strike.x1'].options[1].id;
      if (!phone) {
        /* a string, so the page's CSP never sees an eval */
        const bad = await page.evaluate("Promise.all(['core/talent-picks.js', 'data/talents.js', 'core/talents.js'].map((f) => import(new URL('src/' + f, location.href).href)))"
          + '.then(([P, D, T]) => (' + picksProblems.toString() + ')(P, D.NODE_INDEX, T.buildProblems))');
        fails.push(...bad.slice(0, 3));
      }
      if (await page.$eval(C + '[data-node="power_strike.x1"][data-pick="' + option + '"]', (b) => b.disabled)) { fails.push('RW-34' + on + ' a hero that has never chosen cannot pick in its hunt'); await ctx.close(); continue; }
      await page.click(C + '[data-node="power_strike.x1"][data-pick="' + option + '"]');
      await page.waitForTimeout(200);
      const said = await page.evaluate((C) => document.querySelector(C + '.hw-tl-skill.is-open .hw-tl-head small').textContent, C);
      if (!/ at Level 5\b/.test(said)) fails.push('RW-34' + on + ' a pick says no Level: ' + JSON.stringify(said));
      if (s.calls.some((c) => /^hr_talent/.test(c.name))) fails.push('RW-34' + on + ' a pick sent something before Save route');
      await page.click(C + '[data-hs-act="tl-save"]');
      await wait(page, (C) => document.querySelector(C + '[data-hs-act="tl-save"]').hidden, C, 5000);
      const went = s.calls.filter((c) => /^hr_talent/.test(c.name)), draft = went[0] && went[0].body.p_nodes;
      if (went.map((c) => c.name + ':' + (c.body.p_hunt || c.body.p_plan)).join() !== 'hr_talent_build_save:hero,hr_talent_auto_set:route' || !draft || draft['power_strike.x1'] !== option || draft.order.indexOf('power_strike.r1') !== 0) {
        fails.push('RW-34' + on + ' Save route sent ' + JSON.stringify(went.map((c) => [c.name, c.body])).slice(0, 400));
      }
      if (errors.length) fails.push('RW-34 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    /* RW-13: Plan route, then Spend on plan, at Level 6: 3 points left for a plan of 4. The company section still names an older plan
       ground; the hero's one plan is the one saved and paid for */
    {
      const STALE = { company: { ...COMPANY.company, plan_hunt: 'muster_barrows' } };
      const { ctx, page, errors, s } = await open(SECTION(OWNED, 6), undefined, false, STALE);
      await openMap(page);
      await page.waitForTimeout(400);
      /* a far choice: each of its options is planned on its own row */
      const fork = await page.evaluate(({ W }) => { const r = document.querySelector(W + ' [data-rd-node="power_strike.x2"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, { W });
      await page.mouse.click(fork.x, fork.y);
      await page.waitForTimeout(300);
      const rowsPlan = await page.evaluate(({ W }) => [...document.querySelectorAll(W + ' .rdw-opt')].map((li) => { const b = li.querySelector('[data-hs-act="rd-plan"]'); return b && !b.hidden ? b.textContent : null; }), { W });
      if (rowsPlan.length !== 3 || rowsPlan.some((x) => x !== 'Plan')) fails.push('RW-13 a far choice\'s rows offer ' + JSON.stringify(rowsPlan) + ', not a Plan each');
      await page.click(W + ' [data-hs-act="rd-clear"]');
      await page.waitForTimeout(200);
      const box = await page.evaluate(({ W, FAR }) => { const r = document.querySelector(W + ' [data-rd-node="' + FAR + '"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, { W, FAR });
      await page.mouse.click(box.x, box.y);
      await page.waitForTimeout(300);
      const go = await page.evaluate(({ W }) => { const b = document.querySelector(W + ' [data-hs-act="rd-plan"].rdw-plan-go'); return !!b && !b.hidden && !b.disabled; }, { W });
      if (!go) fails.push('RW-13 a far stone offers no Plan route: ' + (await look(page)).card.slice(0, 240));
      else {
        s.delay = 900;
        await page.click(W + ' .rdw-plan-go');
        await page.waitForTimeout(250);
        const mid = await page.evaluate(({ W }) => document.querySelector(W + ' .rdw-planned').textContent, { W });
        if (mid) fails.push('RW-13 the stone shows Planned before the server answered');
        await wait(page, ({ W }) => document.querySelector(W + ' .rdw-planned').textContent !== '', { W }, 5000);
        const saved = calls(s, 'hr_talent_build_save');
        const want = planRoute(OWNED, null, FAR, null, 'party');
        if (saved.length !== 1 || saved[0].body.p_hunt !== GROUND || JSON.stringify(saved[0].body.p_nodes) !== JSON.stringify({ ...want, order: ['power_strike.r3', 'power_strike.x1', 'power_strike.r4', FAR] })) fails.push('RW-13 Plan route sent ' + JSON.stringify(saved.map((c) => c.body)));
        s.delay = 0;
        await page.click(W + ' [data-hs-act="rd-clear"]');
        await page.mouse.move(2, 2);
        await page.waitForTimeout(300);
        const marks = await page.evaluate(({ W }) => [...document.querySelectorAll(W + ' [data-rd-node].is-plan')].map((g) => g.getAttribute('data-rd-node')).sort(), { W });
        if (marks.join() !== [...plannedOf(OWNED, want)].sort().join()) fails.push('RW-13 the map marks ' + JSON.stringify(marks) + ' planned');
        /* with nothing picked the plan's rows say its next step, the server's walk's first (nextPlanStep: Power Strike's stone 3) */
        const planRows = await page.evaluate(({ W }) => document.querySelector(W + ' .rdw-plan').innerText.replace(/\s+/g, ' '), { W });
        if (!planRows.includes(TT('plan_to_go') + ' 4 points ' + TT('plan_next') + ' ' + TT('rank_name', { move: 'Power Strike' }))) fails.push('RW-13 the plan\'s rows read ' + JSON.stringify(planRows));
        const pay = await page.evaluate(({ W }) => { const b = document.querySelector(W + ' [data-hs-act="rd-plan-pay"]'); return !!b && !b.hidden && !b.disabled; }, { W });
        if (!pay) fails.push('RW-13 Spend on plan is off: ' + (await look(page)).card.slice(0, 240));
        else {
          s.delay = 900;
          await page.click(W + ' [data-hs-act="rd-plan-pay"]');
          await page.waitForTimeout(250);
          /* while the one answer is out: the press is off and the server has not owned a stone yet, so the map owns none */
          const out = await page.evaluate(({ W }) => ({ pay: document.querySelector(W + ' [data-hs-act="rd-plan-pay"]').disabled,
            r3: document.querySelector(W + ' [data-rd-node="power_strike.r3"]').classList.contains('is-owned') }), { W });
          if (!out.pay || out.r3) fails.push('RW-13 while Spend on plan\'s answer is out: ' + JSON.stringify(out));
          await wait(page, ({ W }) => document.querySelector(W + ' [data-rd-node="power_strike.r4"]').classList.contains('is-owned'), { W }, 8000);
          s.delay = 0;
          await page.waitForTimeout(600);
          const one = calls(s, 'hr_talent_spend_plan').map((c) => c.body.p_hunt);
          if (JSON.stringify(one) !== JSON.stringify([GROUND]) || sent(s).length) fails.push('RW-13 Spend on plan sent ' + JSON.stringify({ plan: one, spends: sent(s).length }));
          const held = s.env.talents.nodes;
          const order = { ...OWNED, 'power_strike.r3': true, 'power_strike.x1': want['power_strike.x1'], 'power_strike.r4': true };
          if (JSON.stringify(held) !== JSON.stringify(order)) fails.push('RW-13 Spend on plan with 3 points left the build ' + JSON.stringify(held));
          const after = await page.evaluate(({ W }) => ({ marks: [...document.querySelectorAll(W + ' [data-rd-node].is-plan')].map((g) => g.getAttribute('data-rd-node')),
            pay: document.querySelector(W + ' [data-hs-act="rd-plan-pay"]').disabled, why: document.querySelector(W + ' .rdw-plan-why').textContent,
            card: document.querySelector(W + ' .rdw-plan').innerText.replace(/\s+/g, ' ') }), { W });
          if (after.marks.join() !== FAR || !after.pay || after.why !== 'No points' || !new RegExp(TT('plan_to_go') + ' 1 point\\b').test(after.card)) fails.push('RW-13 after the points ran out: ' + JSON.stringify(after));
        }
      }
      if (errors.length) fails.push('RW-13 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    /* RW-10: the phone */
    {
      const { ctx, page, errors } = await open(SECTION(OWNED, LEVEL, pointsAt(LEVEL), { builds: { [GROUND]: planRoute(OWNED, null, FAR, null, 'party') } }), { width: 922, height: 423 }, true, COMPANY);
      await openMap(page);
      await page.waitForTimeout(400);
      fails.push(...(await marksFails(page, 'the phone')));
      await page.click(W + ' [data-hs-act="rd-view"][data-view="mine"]');
      await page.waitForTimeout(400);
      let lk = await look(page);
      if (!(lk.room > 800) || Math.abs(lk.width - lk.room) > 2) fails.push('RW-10 the phone sheet is ' + lk.width + ' px of the World\'s ' + lk.room);
      await page.touchscreen.tap(lk.at.r3.x, lk.at.r3.y);
      await page.waitForTimeout(400);
      const card = await page.evaluate(({ W }) => { const r = document.querySelector(W + ' .rdw-card').getBoundingClientRect(); return { left: r.left, right: r.right }; }, { W });
      if (!(card.right <= 923 && card.left < 922 - 200)) fails.push('RW-10 the card did not slide in over the map: ' + JSON.stringify(card));
      await page.click(W + ' [data-hs-act="rd-view"][data-view="all"]');
      await page.waitForTimeout(400);
      const list = await page.evaluate(({ W }) => [...document.querySelectorAll(W + ' .rdw-countries .rdw-country')].filter((b) => b.offsetParent !== null).length, { W });
      if (list !== L.countries.length) fails.push('RW-10 Country view lists ' + list + ' countries on the phone');
      /* the band's Guide works in Country view too (visual read 2026-11-26: it lit and showed nothing there) */
      await page.click(W + ' [data-hs-act="rd-sheet"]');
      await page.waitForTimeout(400);
      const countrySheet = await page.evaluate(({ W }) => document.querySelector(W + ' .rdw-card').getBoundingClientRect().left, { W });
      if (!(countrySheet < 922 - 200)) fails.push('RW-10 the band\'s Guide opens nothing in Country view: the card stands at ' + countrySheet);
      await page.click(W + ' [data-hs-act="rd-sheet"]');
      await page.waitForTimeout(300);
      /* the band's Guide opens the sheet with nothing picked: the plan's rows and Spend on plan, on the screen */
      await page.click(W + ' [data-hs-act="rd-view"][data-view="mine"]');
      await page.waitForTimeout(300);
      await page.click(W + ' [data-hs-act="rd-sheet"]');
      await page.waitForTimeout(400);
      const sheet = await page.evaluate(({ W }) => { const r = document.querySelector(W + ' .rdw-card').getBoundingClientRect(), b = document.querySelector(W + ' [data-hs-act="rd-plan-pay"]').getBoundingClientRect();
        return { left: r.left, pay: b.width > 0 && b.left >= r.left && b.right <= 923 }; }, { W });
      if (!(sheet.left < 922 - 200) || !sheet.pay) fails.push('RW-10 the band\'s Guide does not open the sheet with the plan on it: ' + JSON.stringify(sheet));
      /* RW-18 on the phone: the town's sheet holds Greater Mend's opening Level and price whole */
      await page.click(W + ' [data-hs-act="rd-sheet"]');
      await page.waitForTimeout(300);
      const gm = (await townLines(page, true)).use_greater_mend;
      if (!gm || gm.shown !== GM_LINE() || !gm.inside) fails.push('RW-18 on the phone Greater Mend\'s line reads ' + JSON.stringify(gm));
      if (errors.length) fails.push('RW-10 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
  } catch (e) {
    if (!opts.stopAtFirst || !String(e && e.message).includes('first red')) fails.push(harnessFail('the page run', e));
  } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

/* each planted defect and the rule that must go red */
const MUTANTS = [
  { name: 'the Reset question says nothing of the points it leaves', file: 'src/shell/windows/talents/index.js', from: "text(rn, sc.resetArm !== null ? t('talents.reset_note') : '');", to: "", want: /RW-31/ },
  /* RW-30 (club playthrough 2026-12-18): a tip at the hero's Level, a rank stone's own line */
  { name: 'a choice says its Level 200 number', file: 'src/shell/windows/talents/card.js', from: 'const rows = effectRows(n, o, level);', to: 'const rows = effectRows(n, o, 200);', want: /RW-30/ },
  { name: 'a tip is read at full size', file: 'src/shell/talent-tips.js', from: 'now = grownAt(n, pick, level)', to: 'now = grownAt(n, pick, FULL)', want: /RW-30/ },
  /* lane/talent-map-clear (Tyler 2026-12-19) */
  { name: 'a choice says its numbers only', file: 'src/shell/windows/talents/card.js', from: "TALENT_SAYS[o.id] ? t('talents.say_' + TALENT_SAYS[o.id]) : ''", to: "''", want: /RW-32/ },
  { name: 'a vow opens by the points again', file: 'src/core/talent-route.js', from: "if (n.kind === 'vow' && !own(nodes, id)", to: "if (n.kind === 'never' && !own(nodes, id)", want: /RW-9/ },
  { name: 'a rank stone says nothing', file: 'src/shell/windows/talents/card.js', from: "if (n.kind === 'rank') return t(", to: "if (n.kind === 'rank') return '' && t(", want: /RW-(16|30)/ },
  { name: 'a rank of another weapon\'s move says it counts', file: 'src/shell/windows/talents/card.js', from: "v.disc, level) ? 'talents.rank_tip'", to: "null, level) ? 'talents.rank_tip'", want: /RW-30/ },
  /* RW-20 (lane/teach-first-hunt): the total gained reads the engine's grant at the hero's Level */
  { name: 'the total gained ignores the Level', file: 'src/session/talent-sections.js', from: '  const g = grantsOf(nodes, discipline, L);', to: '  const g = grantsOf(nodes, discipline, 200);', want: /RW-20/ },
  { name: 'the total gained hides the unspent points', file: 'src/session/talent-sections.js', from: 'extras, idle: g.idle };', to: 'extras, idle: 0 };', want: /RW-20/ },
  /* RW-19 (lane/talents-ux, QA pass 18 P2-1/P2-2): the one toggle, its state in its label, the press the setting's, on in a hunt too */
  { name: 'no icon says there are points to spend', file: 'src/shell/launcher.js', from: "return tl ? tl.left : 0; };", to: "return 0; };", want: /RW-29/ },
  { name: 'the Talents tab says nothing of points to spend', file: 'src/shell/windows/character/talents-door.js', from: "return tl && tl.left > 0 ? String(tl.left) : ''; };", to: "return ''; };", want: /RW-29/ },
  { name: 'the tab\'s press spends once instead of setting the rule', file: 'src/shell/windows/character/talents.js',
    from: "const r = await setTalentAuto(ctx.account, cs, PLAN); if (r.ok)", to: "ctx.account.server.rpc('hr_talent_spend_suggested', { p_slot: cs.slot, p_plan: PLAN, p_idem: crypto.randomUUID() }); const r = await setTalentAuto(ctx.account, cs, PLAN); if (r.ok)", want: /RW-19/ },
  { name: 'the tab shows both ways off', file: 'src/shell/windows/character/talents.js', from: "String(k === 'route' ? v.planning : v.auto)", to: "'false'", want: /RW-19/ },
  { name: 'the tab\'s ways are off in a hunt again', file: 'src/shell/windows/character/talents.js', from: "prop(b, 'disabled', sc.pending || !v.disc);", to: "prop(b, 'disabled', v.hunting || sc.pending || !v.disc);", want: /RW-19/ },
  /* lane/talents-simple (Tyler 2026-12-19) */
  { name: 'the popup asks with no point', file: 'src/shell/talent-ask.js', from: '!(tl.left > 0) ||', to: '', want: /RW-33/ },
  { name: 'the popup asks a hero that has chosen', file: 'src/shell/talent-ask.js', from: '!tl.asks ||', to: '', want: /RW-33/ },
  { name: 'the first point asks nothing', file: 'src/shell/shell.js', from: 'offTalentAsk = followTalentAsk(ctx)', to: 'offTalentAsk = () => {}', want: /RW-33/ },
  { name: 'the first point opens a window under ?ui=iron (P1-1)', file: 'src/shell/talent-ask.js', from: " || uiIron(ctx.doc)) return () => {};", to: ') return () => {};', want: /RW-33/ },
  { name: 'a hunt refuses a pick', file: 'src/shell/windows/character/talents.js', from: "prop(b, 'disabled', sc.pending);", to: "prop(b, 'disabled', v.hunting || sc.pending);", want: /RW-19/ },
  { name: 'Save route never turns the route on', file: 'src/shell/windows/character/talents.js', from: "const r = await setTalentAuto(ctx.account, cs, 'route');", to: 'const r = { ok: true };', want: /RW-19|RW-34/ },
  { name: 'a pick says no Level', file: 'src/shell/windows/character/talents.js', from: "t('talents.pick_at', { name: pickName(id, planned.get(id)), level: whole(v.levels[id] || 0) })", to: 'pickName(id, planned.get(id))', want: /RW-34/ },
  { name: 'the walkthrough never starts', file: 'src/shell/windows/talent-ask.js', from: 'ask.guide = { way, at: 0 };', to: '', want: /RW-35/ },
  { name: 'the walkthrough points at nothing', file: 'src/shell/windows/character/talents.js', from: "'is-guided', !!card && card[1] === c", to: "'is-guided', false", want: /RW-35/ },
  { name: 'the guide never fills in the free reset\'s Level', file: 'src/shell/windows/character/talents.js', from: "{ level: TALENT_RESET.freeUntilLevel }", to: '{}', want: /RW-35/ },
  { name: 'a choice taken off leaves what hung from it', file: 'src/core/talent-picks.js', from: 'p.id !== id && !through(p.id, id)', to: 'p.id !== id', want: /RW-36/ },
  { name: 'Fill the rest leaves choices open', file: 'src/core/talent-picks.js', from: 'if (isChoice(id) && !has(id)) picks.push', to: 'if (false) picks.push', want: /RW-36/ },
  { name: 'the band\'s toggle is off in a hunt again', file: 'src/shell/windows/talents/index.js', from: "prop(go, 'disabled', sc.pending);", to: "prop(go, 'disabled', !!(cs.read('hunt') && cs.read('hunt').session_id) || sc.pending);", want: /RW-19/ },
  /* 1491-talent-reset-in-hunt.sql (Tyler 2026-12-21: "This is always available to be reset"): Reset answers in a hunt, on both surfaces */
  { name: 'the band\'s Reset waits for town again', file: 'src/shell/windows/talents/index.js', from: "prop(rb, 'disabled', sc.pending || !rq);", to: "prop(rb, 'disabled', !!(cs.read('hunt') && cs.read('hunt').session_id) || sc.pending || !rq);", want: /RW-19/ },
  { name: 'the tab\'s Start over waits for town again', file: 'src/shell/windows/character/talents.js', from: "    if (!rq || sc.pending) return true;", to: "    if (!rq || sc.pending || v.hunting) return true;", want: /RW-19/ },
  { name: 'the map card says nothing of what is spent (Points 0, unexplained)', file: 'src/shell/windows/talents/card.js', from: "const spent = tl ? spentByRoad(tl.nodes) : [];", to: "const spent = [];", want: /RW-19/ },
  { name: 'Take on whatever the server holds', file: 'src/shell/windows/talents/card.js', from: "prop(take, 'disabled', !can || pending);", to: "prop(take, 'disabled', pending);", want: /RW-[79]/ },
  { name: 'the route not drawn', file: 'src/shell/windows/talents/map.js', from: "const st = onRoute.has(id) ? 'route' : (v.states[id] || 'locked');", to: "const st = v.states[id] || 'locked';", want: /RW-7/ },
  { name: 'it opens past the hero\'s next stone', file: 'src/shell/windows/talents/index.js', from: 'return { cx: along(x0, x1, next.x, v.w),', to: 'return { cx: x1 + 900,', want: /RW-5/ },
  { name: 'every weapon stands bright again', file: 'src/shell/windows/talents/index.js', from: 'mine: sc.all ? null : stonesFor(disciplineOf(roleKeyOf(cs)), PLAN)', to: 'mine: null', want: /RW-5/ },
  { name: 'All weapons stays dim', file: 'src/shell/windows/talents/index.js', from: 'mine: sc.all ? null : stonesFor(disciplineOf(roleKeyOf(cs)), PLAN)', to: 'mine: stonesFor(disciplineOf(roleKeyOf(cs)), PLAN)', want: /RW-5/ },
  { name: 'the wheel zooms past the tier\'s own scale', file: 'src/shell/windows/talents/camera.js', from: 'return scaleOf(TIERS[i + Math.sign(j - i)], fit, phone);', to: 'return want;', want: /RW-6/ },
  { name: 'the stone is owned before the answer', file: 'src/shell/windows/talents/index.js', from: "runIntent(sc, repaint, () => spendTalent(ctx.account, cs, node, pick || null),",
    to: "if (sc.memo) { sc.memo.states[node] = 'owned'; sc.memo.routes.set(node, null); } runIntent(sc, repaint, () => spendTalent(ctx.account, cs, node, pick || null),", want: /RW-8/ },
  { name: 'Take stays on while the spend is out', file: 'src/shell/windows/talents/card.js', from: "prop(take, 'disabled', !can || pending);", to: "prop(take, 'disabled', !can);", want: /RW-8/ },
  { name: 'Country view keeps the rank stones', file: 'src/shell/windows/talents/map.js', from: "attr(M.svg, 'data-tier', tier);", to: "attr(M.svg, 'data-tier', tier === 'country' ? 'road' : tier);", want: /RW-6/ },
  /* lane/r-ui-roads-2 */
  { name: 'borrowed read as names (the old reading of the section)', file: 'src/session/talent-sections.js', from: "sec.borrowed.filter((b) => isObj(b) && typeof b.move === 'string')",
    to: "sec.borrowed.filter((b) => typeof b === 'string')", want: /RW-11/ },
  { name: 'the standing rule shown turned before the answer', file: 'src/shell/windows/talents/index.js', from: "attr(go, 'aria-pressed', String(on));",
    to: "attr(go, 'aria-pressed', String(sc.pending ? !on : on));", want: /RW-12/ },
  { name: 'the toggle only ever turns the rule on', file: 'src/shell/windows/talents/index.js', from: 'setTalentAuto(ctx.account, cs, on ? PLAN : \'route\')', to: 'setTalentAuto(ctx.account, cs, PLAN)', want: /RW-12/ },
  { name: 'the plan shown before the server saved it', file: 'src/shell/windows/talents/road-plan.js', from: 'runIntent(sc, repaint, () => saveBuild(ctx.account, cs, plan.ground, p.nodes)',
    to: 'tl.builds[plan.ground] = p.nodes; MEMO.delete(tl); repaint(); runIntent(sc, repaint, () => saveBuild(ctx.account, cs, plan.ground, p.nodes)', want: /RW-13/ },
  { name: 'Plan route written over a choice\'s first Plan', file: 'src/shell/windows/talents/road-plan.js', from: "root.querySelector('.rdw-plan-go')", to: "root.querySelector('[data-hs-act=\"rd-plan\"]')", want: /RW-13/ },
  /* lane/talents-plan-server: Spend on plan is one press the server walks (the planned choice's pick is the server's now: its mutant is
     tests/recruit-company.mjs "the plan pays a choice with no pick", planted in hr_talent_plan_steps) */
  { name: 'the plan saved under a ground again', file: 'src/shell/windows/talents/road-plan.js', from: 'const ground = PLAN_KEY;', to: "const ground = 'muster_barrows';", want: /RW-1[036]/ },
  { name: 'Spend on plan stays on while its answer is out', file: 'src/shell/windows/talents/road-plan.js', from: "prop(pay, 'disabled', !!off || pending);", to: "prop(pay, 'disabled', !!off);", want: /RW-13/ },
  { name: 'the plan\'s next stone owned before the answer', file: 'src/shell/windows/talents/road-plan.js', from: 'runIntent(sc, repaint, () => spendPlan(ctx.account, cs, plan.ground),',
    to: '{ const tl = tlOf(); if (tl && plan.step) { tl.nodes[plan.step.id] = plan.step.pick || true; sc.memo = null; } } runIntent(sc, repaint, () => spendPlan(ctx.account, cs, plan.ground),', want: /RW-13/ },
  { name: 'Spend on plan on with no point left', file: 'src/shell/windows/talents/road-plan.js', from: "const off = !tl || !(tl.left > 0) ? words('no_points') : !plan.step ? t('talents.plan_waiting') : '';",
    to: "const off = !tl ? words('no_points') : !plan.step ? t('talents.plan_waiting') : '';", want: /RW-13/ },
  { name: 'Find talent ignores the options\' names', file: 'src/shell/windows/talents/find.js', from: "if (PICK_KINDS.includes(n.kind) && n.kind !== 'crossing') for (const o of optionsOf(n))", to: 'if (false) for (const o of optionsOf(n))', want: /RW-14/ },
  /* visual read 2026-11-26 */
  { name: 'the tools float over the map with no plate', file: 'src/styles/roads.css', from: 'padding: 6px; background: var(--bg-1);', to: 'padding: 6px;', want: /RW-14/ },
  { name: 'the found list stretches the plate', file: 'src/styles/roads.css', from: '.rdw-found { position: absolute; left: 0; top: calc(100% + 2px); z-index: 1; ', to: '.rdw-found { ', want: /RW-14/ },
  { name: 'Plan opens nothing in Country view', file: 'src/styles/roads.css', from: '.rdw.is-sheet .rdw-card { transform: none; }', to: '.rdw.is-sheet:not([data-tier="country"]) .rdw-card { transform: none; }', want: /RW-10/ },
  { name: 'an arrow key picks nothing', file: 'src/shell/windows/talents/index.js', from: 'if (next) pickStone(body, ctx, sc, next);', to: 'if (next) patchBody(body, ctx);', want: /RW-15/ },
  /* lane/roads-polish (visual read 2026-11-26) */
  { name: 'an open road\'s card says Open road twice', file: 'src/shell/windows/talents/card.js', from: ": n.kind === 'open' ? ABILITIES[n.move].n : n.n);", to: ': n.n);', want: /RW-16/ },
  { name: 'the empty card\'s line takes the picked stone\'s rule', file: 'src/shell/windows/talents/card.js', from: "+ '<p class=\"rdw-none-tip\"></p>'", to: "+ '<p class=\"rdw-tip rdw-none-tip\"></p>'", want: /RW-16/ },
  { name: 'the empty card has no key', file: 'src/shell/windows/talents/card.js', from: "text(li.querySelector('span'), t('talents.key_' + li.getAttribute('data-key')))", to: 'null', want: /RW-16/ },
  { name: 'the empty card shows a plan of None', file: 'src/shell/windows/talents/road-plan.js', from: "attr(box, 'hidden', tl && plan.draft ? null : '');", to: "attr(box, 'hidden', tl ? null : '');", want: /RW-16/ },
  { name: 'the plan\'s next step is not said', file: 'src/shell/windows/talents/road-plan.js', from: "attr(r[2], 'hidden', has && stepName ? null : '');", to: "attr(r[2], 'hidden', '');", want: /RW-13/ },
  { name: 'a country\'s name lies under a stone\'s label again', file: 'src/shell/windows/talents/map.js', from: 'M.marksGot = placeLabels(want, plate.concat(M.stones.boxes), (M.boxes || []).slice());',
    to: 'M.marksGot = placeLabels(want.map((x) => ({ ...x, block: false, within: null, tries: x.tries.slice(0, 1) })), [], []);', want: /RW-17/ },
  { name: 'a country\'s name over a rank stone or a waystone', file: 'src/shell/windows/talents/map.js', from: 'plate.concat(M.stones.boxes)', to: 'plate', want: /RW-17/ },
  /* lane/borrow-price-card (DISCOVERIES 2026-11-27): the price is the choice */
  { name: 'a lent move\'s price not said', file: 'src/shell/windows/talents/card.js', from: "band.penaltyPm > 0 ? t('talents.price', { pct: whole(band.penaltyPm / 10) }) : t('talents.full_power')",
    to: "''", want: /RW-18/ },
  { name: 'the opening Level said only by the old rule', file: 'src/shell/windows/talents/card.js', from: "t(band.opensAt > level ? 'talents.opens_at' : 'talents.open_from'", to: "t('talents.open_from'", want: /RW-18/ },
  { name: 'a lent move\'s band line hidden', file: 'src/shell/windows/talents/card.js', from: "attr(at, 'hidden', lend ? null : '');", to: "attr(at, 'hidden', '');", want: /RW-18/ },
  { name: 'a country\'s name cut at the stage\'s edge', file: 'src/shell/windows/talents/map.js', from: 'tries: MARK_TRIES, pri: 0, within }));', to: 'tries: MARK_TRIES, pri: 0, within: null }));', want: /RW-17/ },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    const control = await cleanControl(async () => [...pure(), ...await checks()]);
    console.log(control.line);
    if (control.code) process.exit(control.code);
    const counts = { caught: 0, escaped: 0, harness: 0 };
    /* --only <rule>: the mutants whose wanted rule names it (a lane proves its own rules; the sweep runs every one) */
    const at = process.argv.indexOf('--only'), only = at > 0 ? process.argv[at + 1] : null;
    const run = only ? MUTANTS.filter((m) => m.want.test(only)) : MUTANTS;
    for (const m of run) {
      const src = await readFile(join(ROOT, m.file), 'utf8');
      if (src.split(m.from).length !== 2) { console.log('  ✗ ' + m.name + ' — HARNESS, not a catch: its anchor is not in ' + m.file + ' exactly once'); counts.harness++; continue; }
      const planted = { [m.file]: src.replace(m.from, () => m.to) };
      const v = await judgePlanted(planted, () => checks(planted));
      if (v.kind === 'caught' && !m.want.test(v.rule)) { counts.escaped++; console.log('  ✗ ' + m.name + ' — caught by ' + v.rule + ', not ' + m.want); continue; }
      console.log(report(m.name, v, counts));
    }
    console.log('roads-window --mutate' + (only ? ' --only ' + only : '') + ': ' + counts.caught + '/' + run.length + ' caught');
    process.exit(exitOf(counts));
  }
  const fails = [...pure(), ...await checks()];
  for (const f of fails) console.log('FAIL  ' + f);
  console.log(fails.length ? 'roads-window: ' + fails.length + ' FAILED' : 'roads-window: green (the layout, the route, the camera, the tiers, the route preview, one spend from the server\'s state, the phone, the section\'s shape, the standing rule, the plan, find and filters, the keys, the card with nothing picked, the country names, a lent move\'s price)');
  process.exit(fails.length ? 1 : 0);
}

main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
