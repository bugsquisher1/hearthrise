#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════════
// tests/iron-languages.mjs — THE NEW INTERFACE IN PORTUGUESE AND POLISH (?ui=iron): no word is cut off and none lies over its neighbor.
// Drawn in the game's own faces (o.shippedFonts): the pinned stand-ins are wider than what a player sees.
//
//   node tests/iron-languages.mjs [--shots DIR]     every rule, both languages, at 1366×768 and 1920×1080
//   node tests/iron-languages.mjs --mutate          every planted defect must turn its rule RED
//
//   IL-1  a small window's title stands whole on its plate, clear of the rail's cells
//   IL-2  the dock's three words (Places, Social, Menu) each keep to their own press
//   IL-3  the Market: the heads of each ledger's columns keep apart, and the four lists of the Rares (a Trait and its rank picked) and the index's words stand whole
//   IL-4  the Character: each row's label and each combat skill's name stand whole, and in the short form (1366) each fact's label and each
//         section's head keep to one line (play-through fin2 3: Polish "Szansa na trafienie krytyczne" ran onto a second line the pane cut)
//   IL-5  the Heroes: each row's presses hold their words, and no fact on its line is shown in part ("Bez druży…")
//   IL-6  the Shop (play-through fin2 3): every ware's name stands whole on its board, the longest Portuguese and Polish ones too,
//         and Buy with its price stands inside its press for one and for two ("Comprar 2 por 42.000 gp")
//   IL-7  the Hunt Report (fin2 1, 2): the foot's presses keep apart, and a hero's number keeps apart from
//         its share of the party's, measured as a player sees the report with both drawn
//   IL-8  English at 1366 (fin3): a long title on a narrow window (The Great Hearth, Tamsin's Tally, Friends) stands whole on
//         its plate, a long hero name on a Hunts seat or a Shop service row and a long item in the Market's
//         lists wrap whole, never cut to an ellipsis, and the Hunt Report's
//         left column ends on a whole task
//   IL-9  Supplies and its Add Supply page: what a food or drink restores, its rule and its price each keep to their own column
//         (2026-12-23: in Portuguese the price stood under the switch)
//   IL-10 Hunts in a hunt at 1366: each ground's name in the list stands whole ("Matagal de Meadowbro…")
//   IL-11 the Inventory: Equip Upgrades holds its words (in Portuguese they ran out of the press)
//   IL-12 Party and Heroes with a leader of 20 letters, English too (town review T101): the name field and Invite stay in their row while a
//         name is typed, a plate's state stands whole beside its role, and a Heroes row holds its name, role, readiness and party whole;
//         a guide's price stands inside its press (in Polish it ran out of the window)
//   IL-13 a locked slot of the action bar holds its skill, the padlock and the Level whole (town review 2026-12-23 T102: "Corpo a corpo" takes
//         two lines, and the slot's top cut the first), and the weapon type an ability needs ("Machado" lost its last letter)
//   IL-14 at 1366 after a deep hunt, Hunts' three Depth readings and its records stand whole and apart with nothing to scroll sideways, and Friends' Invite to
//         Party holds its words (town review 2026-12-23 T130, T131)
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-15 | The new interface in Portuguese and Polish - no word cut off, none over its neighbor
// ci-run: node tests/iron-languages.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-languages.mjs --mutate
// mutant-anchors: src/styles/iron.css src/styles/iron-hud.css src/styles/iron-market.css src/styles/iron-character.css src/styles/iron-social.css src/styles/iron-inventory.css src/styles/heroes.css src/shell/windows/characters-iron.js src/shell/windows/party-iron.js src/shell/windows/market/iron-rares.js src/shell/windows/shop-iron/shelves.js src/styles/report.css src/shell/shell.js src/styles/hunts-iron.css src/styles/iron-shop.css src/data/text/pl-PL/data/shell-windows.js src/shell/windows/hunts-depth.js
// ═════════════════════════════════════════════════════════════════════════════
import { wait, openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { SUMMARY as PT_SUMMARY } from '../src/data/text/pt-BR/summary.js';
import { SUMMARY as PL_SUMMARY } from '../src/data/text/pl-PL/summary.js';
import { AWAY as PT_AWAY } from '../src/data/text/pt-BR/away.js';
import { AWAY as PL_AWAY } from '../src/data/text/pl-PL/away.js';
import { IRONHUD as PT_HUD } from '../src/data/text/pt-BR/ironhud.js';
import { IRONHUD as PL_HUD } from '../src/data/text/pl-PL/ironhud.js';
import { HUNTS as PT_HUNTS } from '../src/data/text/pt-BR/hunts.js';
import { HUNTS as PL_HUNTS } from '../src/data/text/pl-PL/hunts.js';
import { CREW_TEXT as EN_CREW } from '../src/data/text/crew.js';
import { CREW as PT_CREW } from '../src/data/text/pt-BR/crew.js';
import { CREW as PL_CREW } from '../src/data/text/pl-PL/crew.js';
import { WIDGETS as PT_WIDGETS } from '../src/data/text/pt-BR/widgets.js';
import { WIDGETS as PL_WIDGETS } from '../src/data/text/pl-PL/widgets.js';
import { party, GUIDE, friends, heroes, profile } from './_social-scenes.mjs';

const RULES = { enabled: true, fee_bp: 100, fee_min: 1, cut_bp: 400, ttl_h: 168, max_listings: 50, max_lists_per_day: 200, min_level: 1, min_skill_level: 30 };
const MARKET = '[data-hs-win="market"] ', CHARACTER = '[data-hs-win="character"] ';
const inTown = (e) => {
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 50000 });
  e.bank = { slime_gel: 4, wolf_pelt: 30 };
  for (const sl of e.hunt_settings.slots) if (sl && sl.action.type === 'consume') sl.conditions[0].op = 'lt';   // "is below", with its two presses
  /* the engine's sheet, so the Character draws its Combat rows (Critical Chance among them) */
  e.character_sheet = { fresh: true, bestiary: { slain: 0, total: 102 }, combat: { role: 'melee_dps', damage: { min: 1, max: 16 }, accuracy_pct: 87.4, crit_pct: 12.5, defence: 27, physical_pct: 2.8 } };
  /* the wares whose names ran longest in play (fin2 3): Bronze-Rimmed Shield, Banded Leather Bracers, Banded Warhammer, Moonbloom Seed */
  e.shop = { offers: ['bronze_rimmed_shield', 'banded_leather_gloves', 'banded_warhammer', 'copper_ring', 'leather_gloves', 'moonbloom_seed']
    .map((item, i) => ({ offer: 'gear.' + item, item, kind: 'gear', price: 21000 + i * 50 })), bids: {} };
};
/* four heroes in town in a full party, whose leader carries the longest name a player may pick; and what the full party says beside the name field */
const LEADER = 'Bartholomew Ironwood', FULL = { en: EN_CREW.room_made, 'pt-BR': PT_CREW.room_made, 'pl-PL': PL_CREW.room_made };
const inParty = (e) => {
  party()(e);
  e.hero_slots = [0, 1, 2, 3];
  e.account = Object.assign({}, e.account, { max_concurrent: 4 });
  e.name = 'Maela Thornwood'; e.role = { weapon: 'sword' };
  e.party.leader_seat = 1;
  Object.assign(e.party.members[0], { level: 100, weapon: 'staff' });
  Object.assign(e.party.members[1], { name: LEADER, level: 100 });
  e.party.members[2].ended = { why: 'gold_out', at: null };   // the longest state a seat says: "Gold Reserve Reached"
};
/* In the page: the Party's name field against the window's top row, then each plate's second line: the state whole and inside its plate, the role
   whole beside it or not drawn at all */
const PLATES = (full) => {
  const out = [], root = document.querySelector('[data-hs-win="hunt-party"]'), box = (e) => e.getBoundingClientRect(), words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const top = box(root.querySelector('.so-top'));
  const says = root.querySelector('.so-field-says');
  if (full && !says.textContent) out.push('a full party says nothing beside the field');
  if (full) says.textContent = full;   // the longest it says: whose heroes step out for the player who joins
  for (const e of root.querySelectorAll('.so-field > *')) { const b = box(e); if (b.height && (b.top < top.top - 3 || b.bottom > top.bottom + 1)) out.push(e.className + ' leaves the top row: ' + Math.round(b.top) + '..' + Math.round(b.bottom) + ' in ' + Math.round(top.top) + '..' + Math.round(top.bottom)); }
  const lines = [...root.querySelectorAll('.so-seat-h > .so-seat-r')].filter((e) => e.querySelector('b'));
  if (lines.length !== 4) return out.concat('plates: ' + lines.length);
  for (const l of lines) {
    const b = words(l.querySelector('b')), r = l.querySelector('.so-seat-i > span:last-child'), row = box(l), w = words(r), drawn = w.top < row.bottom - 2;
    if (b.right > row.right + 1) out.push('a state runs out of its plate: ' + l.textContent);
    if (drawn && w.right > b.left - 3) out.push('a role meets the state: ' + l.textContent);
  }
  return out;
};
/* In the page: each Heroes row's words whole and inside the row, four rows with nothing to scroll */
const ROWS = () => {
  const out = [], root = document.querySelector('[data-hs-win="characters"]'), list = root.querySelector('.hz-scroll'), rows = [...root.querySelectorAll('.hz-list > .hz-row')];
  if (rows.length !== 4) return ['rows: ' + rows.length];
  for (const r of rows) for (const q of ['.hz-name', '.hz-role', '.hz-doing', '.hz-ready', '.hz-party']) {
    const e = r.querySelector(q), b = e.getBoundingClientRect(), w = r.getBoundingClientRect(), who = r.querySelector('.hz-who').getBoundingClientRect();
    if (!e.textContent || !b.width) out.push(q + ' says nothing');
    else if (e.scrollWidth > e.clientWidth + 1 || b.right > who.right + 1 || b.bottom > w.bottom) out.push(q + ' is cut: ' + e.textContent);
  }
  if (list.scrollHeight > list.clientHeight + 1) out.push('the four rows scroll by ' + (list.scrollHeight - list.clientHeight) + ' of ' + list.clientHeight + ', room ' + Math.round(root.querySelector('.hz').getBoundingClientRect().bottom - root.querySelector('.hz-foot').getBoundingClientRect().bottom) + ', each ' + rows.map((r) => r.offsetHeight).join());
  return out;
};
/* a hunt's kept card, so the Hunt Report has a foot and a hero column to draw (tests/alpha-windows-return.mjs AW-95's) */
const CARD = { id: '11111111-0000-4000-8000-000000000095', hunt: 'mill_cellar', at: Date.parse('2026-10-17T12:30:00Z'), reason: 'left', ms: 910000, kills: 111, xp: 2327,
  gold: 111, lootValue: 325, balance: 426, balanceH: 1685, rawXpH: 8153, died: 0, loot: [['rat_tail', 29]], supplies: [], preset: 0, hoursLimit: null, bag: [], deaths: [], taken: 26775 };
/* a party's foot in each language: Hunt again for all four with its Risk, Open Inventory and Close */
const wordsOf = (S, A, H) => ({ share: S.rp_share, again: A.again_all_four + ' (' + H.stance_steady + ')' });
const WORDS = { 'pt-BR': wordsOf(PT_SUMMARY, PT_AWAY, PT_HUNTS), 'pl-PL': wordsOf(PL_SUMMARY, PL_AWAY, PL_HUNTS) };
/* In the page: the report as a party's is drawn, its Hunt again press and a tank's share of the party's damage taken shown (each in that language's own
   words), then measured at once, before a repaint puts the one hero's report back */
const REPORT = ({ share, again }) => {
  const w = document.querySelector('[data-hs-win="hunt-summary"]'), go = w && w.querySelector('.is-told .hsum-actions [data-hs-act="again"]'), lead = w && w.querySelector('.rr-lead');
  if (!go || !lead || !w.querySelector('.rp-close')) return ['the report drew no foot or no hero column'];
  go.hidden = false; go.textContent = again;
  lead.hidden = false; lead.querySelector('b').textContent = '26.775'; const em = lead.querySelector('em'); em.hidden = false; em.textContent = share.replace('{pct}', '76');
  const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const foot = [...w.querySelectorAll('.hsum-actions > button')].filter((e) => e.getClientRects().length && e.textContent.trim());
  const out = [];
  for (let i = 0; i < foot.length; i++) for (let j = i + 1; j < foot.length; j++) if (meet(words(foot[i]), words(foot[j]))) out.push('over each other: ' + foot[i].textContent.trim().slice(0, 30) + ' / ' + foot[j].textContent.trim().slice(0, 30));
  for (const b of foot) if (b.scrollWidth > b.clientWidth + 1 || words(b).width > b.getBoundingClientRect().width + 1) out.push('past its press: ' + b.textContent.trim().slice(0, 30));
  if (meet(words(lead.querySelector('b')), words(em))) out.push('over each other: ' + lead.querySelector('b').textContent + ' / ' + em.textContent);
  return out;
};
const LISTED = { id: '00000000-0000-4000-8000-000000000001', item_id: 'wolf_pelt', qty: 5, qty_listed: 5, ask_each: 70, fee: 4, source: 'storage', listed_by: 0, posted_at: '2020-01-01T00:00:00Z', expires_at: '2099-01-01T00:00:00Z', received: 0 };
/** hr-accrue's market with one listing, the player's own: this guard reads the heads, the lists over them and a long name in a row. */
const market = (s) => (body) => {
  const verb = body.verb, item = (x) => ({ item_id: x, listable: true, floor: 5, ceiling: 100000, lowest: 50, for_sale: 11, last_each: 48, typical_7d: 50, volume_7d: 12 });
  if (verb === 'market_mine') return { ok: true, rules: RULES, locked: false, listings: [LISTED], pieces: [], history: [], today: { listed: 0, wanted: 0 }, wanted: [], max_wanted: 20, totals: { spent: 0, received: 0 } };
  if (verb === 'market_browse') return { ok: true, rules: RULES, next: null, items: ((body.market || {}).items || ['wolf_pelt']).map(item) };
  if (verb === 'market_item') return { ok: true, rules: RULES, item: item(body.market.item), history: [], recent: [], asks: [], bids: { orders: 0, qty: 0, best_each: null } };
  if (verb === 'market_pieces') return { ok: true, rules: RULES, next: null, pieces: [], by_trait: { trait: body.market.trait || null, min_rank: body.market.min_rank || 1 } };
  if (verb === 'market_wants' || verb === 'market_piece_wants') return { ok: true, wants: {} };
  return Object.assign({ ok: true, accrued: true }, s.next());
};

/* In the page: the words under `sel` that run out of the box holding them (`clip`: a box that hides its overflow, else the element itself), and
   the pairs under `apart` whose drawn words meet. Words are measured by a Range, so a cell wider than its word is no fault; its height
   counts the face's own room over and under the letters, 4 px of it free. */
/* the press stays in its column under the hero (2026-12-26: its place grows with its words since the column became .iv-ups, so no word is cut and the press hung 25 px out) */
const PLACE = (q) => { const b = document.querySelector(q), at = b.closest('.iv-ups'); if (!at) return ['CONTROL: the press has no column']; const out = Math.round(b.getBoundingClientRect().right - at.getBoundingClientRect().right); return out > 4 ? ['the press hangs ' + out + ' px out of its column'] : []; };
const FIT = ({ sel, apart }) => {
  const out = [], seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible';
  const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, name = (e) => e.textContent.trim().slice(0, 40);
  const all = sel ? [...document.querySelectorAll(sel)].filter(seen) : [];
  if (sel && !all.length) return ['nothing is drawn at ' + sel];
  for (const e of all) {
    const w = words(e), b = e.getBoundingClientRect();
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push('cut: ' + name(e) + ' by ' + (e.scrollWidth - e.clientWidth));
    else if (getComputedStyle(e).textOverflow === 'ellipsis' && w.width > e.clientWidth - parseFloat(getComputedStyle(e).paddingLeft) - parseFloat(getComputedStyle(e).paddingRight) + 0.5) out.push('ends in an ellipsis: ' + name(e));
    else if (w.width > b.width + 1 || w.height > e.parentElement.getBoundingClientRect().height + 4) out.push('past its place: ' + name(e));
  }
  const near = apart ? [...document.querySelectorAll(apart)].filter((e) => seen(e) && name(e)) : [];
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const a = words(near[i]), b = words(near[j]);
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5) out.push('over each other: ' + name(near[i]) + ' / ' + name(near[j])); }
  return out;
};
/* In the page: the longest name a bag holds, put in the first row of the Market's list, stands whole in it ("Reinforced Mithril Pl…" was two pieces in one
   list). The name is written as the row writes one: over a small line a long one is marked is-long. */
const ROW_NAME = ([sel, name]) => { const li = [...document.querySelectorAll(sel + '.mk-lr')].find((e) => e.getClientRects().length); if (!li) return ['no row'];
  const b = li.querySelector('.mk-nm > b'), was = b.textContent, long = li.className; b.textContent = name; if (b.nextElementSibling) li.classList.add('is-long');
  const r = li.getBoundingClientRect(), n = b.parentElement, box = [...n.children].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect());
  const bad = [n.scrollWidth > n.clientWidth + 1 || b.scrollWidth > b.clientWidth + 1 ? 'cut: ' + name : '', box[0].top < r.top - 1 || box.at(-1).bottom > r.bottom + 1 ? 'taller than its row: ' + name : ''].filter(Boolean);
  b.textContent = was; li.className = long; return bad; };
const LONG_ITEM = { en: 'Reinforced Mithril Platebody', 'pt-BR': 'Perneiras Reforçadas de Mithril', 'pl-PL': 'Dopasowany Kapelusz Czarnoksiężnika' };
/* In the page: under each `sel`, the words shown in part: a word either stands in its line whole or is folded under it whole */
const HALF = (sel) => [...document.querySelectorAll(sel)].flatMap((e) => { const b = e.getBoundingClientRect();
  return [...e.children].filter((c) => c.textContent && c.getClientRects().length).map((c) => [c, c.getBoundingClientRect()]).filter(([c, r]) => c.scrollWidth > c.clientWidth + 1 || (r.top < b.bottom - 2 && (r.right > b.right + 1 || r.bottom > b.bottom + 2))).map(([c]) => 'cut: ' + c.textContent); });
/* In the page: the words under `sel` that run onto a second line */
const ONE_LINE = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && e.textContent.trim()).filter((e) => {
  const r = document.createRange(); r.selectNodeContents(e); const lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.2;
  return r.getBoundingClientRect().height > lh * 1.5;
}).map((e) => 'on two lines: ' + e.textContent.trim().slice(0, 40));
const SKILLS = { 'pt-BR': PT_HUD, 'pl-PL': PL_HUD };
/* In the page: a slot of the bar drawn locked by each skill in turn at Level 20, or by the weapon it needs, and what of it leaves the slot */
const LOCK = ([skills, arm]) => {
  const lock = document.querySelector('.hb-slot > .hi-lock');
  if (!lock) return ['the bar draws no slot'];
  const [word, , level] = lock.children, box = lock.getBoundingClientRect.bind(lock);
  lock.parentElement.classList.add('st-lock'); lock.classList.toggle('is-arm', !!arm); level.textContent = arm ? '' : '20';
  const past = (s) => { word.textContent = s; const b = box(), over = [...lock.children].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()).map((r) => Math.max(b.top - r.top, r.bottom - b.bottom, b.left - r.left, r.right - b.right)); return b.height < 1 ? 99 : Math.round(Math.max(...over) * 10) / 10; };
  return skills.map((s) => [s, past(s)]).filter(([, px]) => px > 0.5).map(([s, px]) => 'cut by the slot: ' + s + ' by ' + px + ' px');
};
/* a title on its plate: inside the window, clear of the cells, and not hidden by the plate */
const TITLE = (id) => {
  const head = document.querySelector('[data-hs-win="' + id + '"] .hs-win-head'), name = head && head.querySelector('.hs-win-name');
  if (!name) return 'no title is drawn';
  const plate = name.parentElement.getBoundingClientRect(), w = name.getBoundingClientRect();
  const cells = [...head.querySelectorAll('.hs-close, .hs-help, .hs-key, .hs-back')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect());
  if (w.left < plate.left + 4 || w.right > plate.right - 4) return 'runs off its plate: ' + name.textContent;
  return cells.some((c) => Math.min(plate.right, c.right) - Math.max(plate.left, c.left) > 1) ? 'its plate lies over a cell: ' + name.textContent : '';
};

const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;   // while a rule is written
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, ONLY ? Object.assign({}, opts, ONLY) : opts, null, async ({ fails, open, shot, runs }) => {
    for (const lang of ['pt-BR', 'pl-PL']) for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const at = ' in ' + lang + ' at ' + viewport.width;
      const A = await open({ viewport, shippedFonts: true, mutateEnv: inTown, residue: { huntSummaries: [CARD] },
        before: (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); localStorage.setItem('hr.lang', l + '@1'); }, lang) });
      const { page, s } = A;
      s.answer = { 'hr-accrue': market(s) };
      const say = (rule, bad) => { if (bad.length) fails.push(rule + at + ': ' + bad.slice(0, 3).join(' | ')); };
      if (!A.up || (await page.evaluate(() => document.documentElement.lang)) !== lang) { fails.push('IL-1 the game did not open' + at); await A.ctx.close(); continue; }
      await page.evaluate(() => document.fonts.ready);
      if (runs('IL-2')) say('IL-2', await page.evaluate(FIT, { sel: '.hi-dock-g .hs-launch-word', apart: '.hi-dock-g .hs-launch-word' }));
      if (runs('IL-13')) {
        const words = (k) => Object.keys(SKILLS[lang]).filter((x) => x.startsWith(k)).map((x) => SKILLS[lang][x]);
        const locks = async (where) => { for (const arm of [false, true]) say('IL-13' + where, await page.evaluate(LOCK, [words(arm ? 'arm_' : 'sk_'), arm])); };
        await locks('');
        if (viewport.width === 1366) {   /* the smaller slot of a 1280 px page (hunting review H159) */
          await page.setViewportSize({ width: 1280, height: 720 });
          await page.waitForTimeout(300);
          await locks(' on a 1280 px page');
          await page.setViewportSize(viewport);
          await page.waitForTimeout(300);
        }
      }
      if (runs('IL-9')) {
        await page.evaluate(() => document.querySelector('.hi-sup').click());
        const cols = '.hi-supwin.is-open .hi-rules :is(.hi-gives, .hi-when, .hi-stock)', offer = '.hi-supwin.is-open .hi-offers :is(.hh-seg > b, .hi-gives > *, .hi-stock > *)';
        for (const [part, act, look] of [['the rules', '', { sel: cols }], ['Add Supply', '[data-hs-act="hi-rule"][data-x="add"]', { apart: offer }]]) {
          if (act) await page.click('.hi-supwin ' + act);
          await page.waitForTimeout(400);
          say('IL-9 ' + part, await page.evaluate(FIT, look));
          await shot(page, 'supplies' + (act ? '-add' : '') + '-' + lang + '-' + viewport.width);
        }
        for (let i = 0; i < 3 && await page.evaluate(() => !!document.querySelector('.hi-supwin.is-open')); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
      }
      if (runs('IL-1')) for (const [key, id] of [['q', 'tally'], ['f', 'report']]) {
        if (!(await openWin(page, key, id))) { fails.push('IL-1 ' + id + ' did not open' + at); continue; }
        await page.waitForTimeout(400);
        const bad = await page.evaluate(TITLE, id);
        if (bad) fails.push('IL-1' + at + ' ' + id + ' ' + bad);
        await shot(page, 'title-' + id + '-' + lang + '-' + viewport.width);
      }
      if (runs('IL-4')) {
        if (!(await openWin(page, 'c', 'character')) || !(await wait(page, (x) => !!document.querySelector(x), CHARACTER + '.ic-skill', 6000))) fails.push('IL-4 the Character did not open' + at);
        else { await page.waitForTimeout(500); say('IL-4', await page.evaluate(FIT, { sel: CHARACTER + ':is(.ic-skill > span, .ic-under .ik-row > :first-child)', apart: CHARACTER + '.ic-skill > span' }));
          await shot(page, 'character-' + lang + '-' + viewport.width);
          if (viewport.width === 1366) {   // the short form: at 1366 x 768 the whole one fits since v0.3.44, so on a laptop's page under its browser's bars
            await page.setViewportSize({ width: 1366, height: 641 }); await page.waitForTimeout(900);
            if (!(await page.$(CHARACTER + '.ic[data-form="short"]'))) fails.push('IL-4 CONTROL: the Character is not in its short form' + at + ' x 641');
            say('IL-4', (await page.evaluate(FIT, { sel: CHARACTER + '.ic-skill > span', apart: CHARACTER + '.ic-skill > span' })).concat(await page.evaluate(ONE_LINE, CHARACTER + '.ic[data-form="short"] :is(.ic-hero-facts .ik-row > :first-child, .ic-over .ik-sec)')));
            await shot(page, 'character-short-' + lang); await page.setViewportSize(viewport); await page.waitForTimeout(600);
          } }
      }
      if (runs('IL-5')) {
        if (!(await openWin(page, 'o', 'characters')) || !(await wait(page, () => !!document.querySelector('.hz-acts > button'), null, 6000))) fails.push('IL-5 the Heroes did not open' + at);
        else { await page.waitForTimeout(400); say('IL-5', await page.evaluate(FIT, { sel: '.hz-acts > button' })); say('IL-5', await page.evaluate(HALF, '.hz-row .hz-facts')); await page.evaluate(() => { document.querySelector('.hz-row .hz-party').textContent = 'Wilhelminawendmarrow, 4/4'; }); say('IL-5', await page.evaluate(HALF, '.hz-row .hz-facts')); await shot(page, 'heroes-' + lang + '-' + viewport.width); }
      }
      if (runs('IL-11')) {
        const wear = '[data-hs-win="inventory"] .iv .hw-upgrade';
        if (!(await openWin(page, 'b', 'inventory')) || !(await wait(page, (x) => !!document.querySelector(x), wear + ' > button', 6000))) fails.push('IL-11 the Inventory did not open' + at);
        else {   // this bag holds nothing better than what is worn, so the press is put up as an upgrade puts it
          await page.waitForTimeout(400);
          /* put up and measured in one step: the window's next patch takes the press away again (red on a busy machine, 2026-12-23) */
          const put = ([q, words]) => { const e = document.querySelector(q), b = e.querySelector('button'); e.classList.add('is-on'); b.textContent = words; };
          say('IL-11', await page.evaluate('(' + put + ')(' + JSON.stringify([wear, lang === 'pt-BR' ? PT_WIDGETS.equip_upgrades : PL_WIDGETS.equip_upgrades]) + '), (' + FIT + ')(' + JSON.stringify({ sel: wear + ' > button' }) + ').concat((' + PLACE + ')(' + JSON.stringify(wear + ' > button') + '))')); await shot(page, 'inventory-' + lang + '-' + viewport.width);
        }
      }
      if (runs('IL-6')) {
        if (!(await openWin(page, 'v', 'shop')) || !(await wait(page, () => document.querySelectorAll('.sp-ware .sp-bd').length > 3, null, 8000))) fails.push('IL-6 the Shop did not open' + at);
        else { await page.waitForTimeout(400); say('IL-6', await page.evaluate(FIT, { sel: '[data-hs-win="shop"] .sp-ware:not(.is-blank) .sp-bd' })); await shot(page, 'shop-' + lang + '-' + viewport.width);
          await page.click('[data-hs-win="shop"] .sp-ware[data-item="banded_warhammer"]').catch(() => {});
          for (const n of ['1', '2']) {
            await page.click('[data-hs-win="shop"] .sp-qty [data-n="' + n + '"]', { timeout: 4000 }).catch(() => fails.push('IL-6 no amount to pick' + at)); await page.waitForTimeout(250);
            say('IL-6 Buy ' + n, await page.evaluate(FIT, { sel: '[data-hs-win="shop"] .sp-acts > button' }));
          }
          await shot(page, 'shop-buy-' + lang + '-' + viewport.width); }
      }
      if (runs('IL-7')) {
        if (!(await openWin(page, 'l', 'hunt-summary')) || !(await wait(page, () => !!document.querySelector('[data-hs-win="hunt-summary"] .is-told .rp-close'), null, 8000))) fails.push('IL-7 the Hunt Report did not open' + at);
        else { await page.click('[data-hs-win="hunt-summary"] .hsum-more > summary', { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(400); say('IL-7', await page.evaluate(REPORT, WORDS[lang])); await shot(page, 'report-' + lang + '-' + viewport.width); }
      }
      if (runs('IL-3')) {
        if (!(await openWin(page, 'm', 'market')) || !(await wait(page, (x) => !!document.querySelector(x), MARKET + '.is-iron .mk-lh', 6000))) fails.push('IL-3 the Market did not open' + at);
        else {
          for (const t of ['browse', 'sell', 'offers', 'mine', 'history']) {
            await page.click(MARKET + '.ik-tab[data-tab="' + t + '"]'); await page.waitForTimeout(350);
            say('IL-3 ' + t, await page.evaluate(FIT, { apart: MARKET + '.mk-lh > span' })); await shot(page, 'market-' + t + '-' + lang + '-' + viewport.width);
            if (['sell', 'mine'].includes(t)) say('IL-3 ' + t, await page.evaluate(ROW_NAME, [MARKET, LONG_ITEM[lang]]));
          }
          await page.click(MARKET + '.ik-tab[data-tab="browse"]'); say('IL-3 index', await page.evaluate(FIT, { sel: MARKET + '.mk-tabx' })); await page.click(MARKET + '.mk-tabx[data-cat="pieces"]');
          for (const [drop, v] of [['trait', 'last_file'], ['rank', '3']]) {
            await page.click(MARKET + '[data-hs-act="mi-drop"][data-drop="' + drop + '"]'); await page.click(MARKET + '[data-hs-act="mi-pick"][data-drop="' + drop + '"][data-v="' + v + '"]'); await page.waitForTimeout(350);
            say('IL-3 ' + drop, await page.evaluate(FIT, { sel: MARKET + '.mk-drop', apart: MARKET + ':is(.mk-drop, .mk-tools > .hh-tool)' })); await shot(page, 'market-' + drop + '-' + lang + '-' + viewport.width);
          }
          await page.click(MARKET + '.mk-tabx[data-cat="wanted"]'); await page.waitForTimeout(350);
          say('IL-3 wanted', await page.evaluate(FIT, { apart: MARKET + '.mk-lh > span' })); await shot(page, 'market-wanted-' + lang + '-' + viewport.width);
        }
      }
      await A.ctx.close();
    }
    if (runs('IL-12')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
      const at = ' in ' + lang + ' at 1366', C = await open({ viewport: { width: 1366, height: 768 }, shippedFonts: true, mutateEnv: inParty,
        before: (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang) });
      const { page } = C, say = (bad) => { if (bad.length) fails.push('IL-12' + at + ': ' + bad.slice(0, 3).join(' | ')); };
      await page.evaluate(() => document.fonts.ready);
      if (!C.up || !(await openWin(page, 'y', 'hunt-party')) || !(await wait(page, () => !!document.querySelector('[data-hs-win="hunt-party"] .so-seat-h b'), null, 6000))) fails.push('IL-12 the Party did not open' + at);
      else {
        await page.waitForTimeout(400);
        say(await page.evaluate(PLATES, ''));
        await page.fill('[data-hs-win="hunt-party"] .so-field input', 'Wren'); await page.waitForTimeout(200);
        say(await page.evaluate(PLATES, FULL[lang])); await shot(page, 'party-' + lang + '-1366');
        await page.evaluate(() => document.activeElement.blur());
      }
      if (!(await openWin(page, 'o', 'characters')) || !(await wait(page, () => document.querySelectorAll('[data-hs-win="characters"] .hz-list > .hz-row').length === 4, null, 8000))) fails.push('IL-12 the Heroes did not open' + at);
      else { await page.waitForTimeout(500); say(await page.evaluate(ROWS)); await shot(page, 'heroes-party-' + lang + '-1366'); }
      await C.ctx.close();
      /* the hero leads: the guides stand in Settings at this size, each with its price on the press */
      const G = await open({ viewport: { width: 1366, height: 768 }, shippedFonts: true, mutateEnv: party(), before: async (pg) => {
        await pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang);
        await pg.route(/\/hr_guide_quote(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ...GUIDE, state: 'none', guide: null, shares: 0, paid: [], fee: 16497 }) }));
      } }), hire = '[data-hs-win="hunt-party"] .so-gd .hh-tool';
      await G.page.evaluate(() => document.fonts.ready);
      if (!G.up || !(await openWin(G.page, 'y', 'hunt-party')) || !(await G.page.click('[data-hs-win="hunt-party"] .ik-tab[data-tab="more"]', { timeout: 4000 }).then(() => true, () => false)) || !(await wait(G.page, (x) => !!document.querySelector(x), hire, 8000))) fails.push('IL-12 no guide stands for hire' + at);
      else { await G.page.waitForTimeout(300); say(await G.page.evaluate(FIT, { sel: hire })); say(await G.page.evaluate(FIT, { sel: '[data-hs-win="hunt-party"] .so-gd-t > small' })); await shot(G.page, 'guides-' + lang + '-1366');
        /* in a column 300 px wide, as a longer bonus or a narrower window makes it: the bonus takes a second line and the price stays whole */
        const tight = await G.page.evaluate((q) => { for (const e of document.querySelectorAll('[data-hs-win="hunt-party"] .so-gd')) e.style.width = '300px'; return [...document.querySelectorAll(q)].filter((e) => e.getBoundingClientRect().right > e.closest('.so-gd').getBoundingClientRect().right + 1).map((e) => 'a price leaves its row: ' + e.textContent); }, hire);
        say(tight); }
      await G.ctx.close();
    }
    if (runs('IL-14')) for (const lang of ['pt-BR', 'pl-PL']) {
      const C = await open({ viewport: { width: 1366, height: 768 }, shippedFonts: true, before: (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); localStorage.setItem('hr.lang', l + '@1'); }, lang),
        answer: { hr_social_state: () => friends(false), hr_social_poll: () => friends(false), hr_inspect: profile, hr_friend_heroes: heroes },
        mutateEnv: (e) => { inTown(e); e.danger = { risk: 'steady', held: { mosslight_glade: 20 } }; e.hunt_bests = { min_ms: 600000, grounds: { mosslight_glade: { party: { xp_h: 1168783, balance_h: 111573, supply_h: 1240, deep: 30 } } } }; } });
      const H = '[data-hs-win="hunts"] ', F = '[data-hs-win="friends"] ', bad = [], up = C.up && await openWin(C.page, 'h', 'hunts');
      if (up) await C.page.click(H + '[data-hunt="mosslight_glade"]', { timeout: 4000 }).catch(() => {});
      await C.page.click(H + '.hd-more', { timeout: 4000 }).catch(() => {});   // the readings stand behind Details
      if (!up || !(await wait(C.page, (q) => document.querySelectorAll(q + '.hd-trip > div:not([hidden])').length === 3, H, 8000))) fails.push('IL-14 CONTROL: Hunts shows no three readings in ' + lang);
      else {
        await C.page.evaluate(() => document.fonts.ready); await C.page.waitForTimeout(500);
        bad.push(...await C.page.evaluate(FIT, { sel: H + '.hd-trip i', apart: H + '.hd-trip i' }), ...await C.page.evaluate((q) => {
          const pane = document.querySelector(q + '.hd-trip').closest('.hw-hd-scroll, [data-pane], .hw-hunt-detail'), out = [];
          for (let e = document.querySelector(q + '.hd-trip'); e && !e.matches('.hs-win'); e = e.parentElement) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible') out.push('scrolls sideways: ' + e.className + ' ' + e.scrollWidth + ' in ' + e.clientWidth);
          return pane ? out : ['no pane'];
        }, H));
        await shot(C.page, 'hunts-deep-' + lang + '-1366');
      }
      await C.page.keyboard.press('Escape'); await C.page.waitForTimeout(400);
      if (!(await openWin(C.page, 'n', 'friends')) || !(await wait(C.page, (q) => !!document.querySelector(q + '.so-acts > [data-entry="party-invite"]'), F, 8000))) fails.push('IL-14 CONTROL: Friends has no Invite to Party in ' + lang);
      else {
        await C.page.waitForTimeout(400);
        bad.push(...await C.page.evaluate(FIT, { sel: F + '.so-acts > .hh-tool, ' + F + '.so-acts > .hw-primary' }));
        await shot(C.page, 'friends-' + lang + '-1366');
      }
      if (bad.length) fails.push('IL-14 in ' + lang + ': ' + bad.slice(0, 4).join(' | '));
      await C.ctx.close();
    }
    if (runs('IL-10')) for (const lang of ['pt-BR', 'pl-PL']) {
      const C = await open({ viewport: { width: 1366, height: 768 }, shippedFonts: true, before: (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); localStorage.setItem('hr.lang', l + '@1'); }, lang) });
      if (!C.up || !(await openWin(C.page, 'h', 'hunts')) || !(await wait(C.page, () => document.querySelectorAll('[data-hs-win="hunts"] .hw-hunt-name').length > 5, null, 8000))) fails.push('IL-10 Hunts did not open in ' + lang);
      else {
        await C.page.evaluate(() => document.fonts.ready); await C.page.waitForTimeout(400);
        await C.page.evaluate(() => { for (const e of document.querySelectorAll('[data-hs-win="hunts"] .hw-hunt-name')) e.closest('.hw-hunt').style.width = '222px'; });   // each row beside a drawn scrollbar, which this browser hides
        const bad = await C.page.evaluate(FIT, { sel: '[data-hs-win="hunts"] .hw-hunt-name' });
        if (bad.length) fails.push('IL-10 in ' + lang + ': ' + bad.slice(0, 3).join(' | '));
        await shot(C.page, 'hunts-' + lang + '-1366');
      }
      await C.ctx.close();
    }
    if (runs('IL-8')) {
      const at = ' in English at 1366';
      const B = await open({ viewport: { width: 1366, height: 768 }, shippedFonts: true, mutateEnv: inTown, residue: { huntSummaries: [CARD] }, before: (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron')) });
      const { page } = B;
      B.s.answer = { 'hr-accrue': market(B.s) };
      if (!B.up) fails.push('IL-8 the game did not open' + at);
      else {
        await page.evaluate(() => document.fonts.ready);
        const byId = (id) => page.evaluate(async (i) => { const b = document.createElement('button'); b.setAttribute('data-hs-open', i); document.querySelector('.hs-launchers').appendChild(b); b.click(); b.remove();
          for (let k = 0; k < 30 && !document.querySelector('[data-hs-win="' + i + '"]:not(.is-leaving) .hs-win-name'); k++) await new Promise((r) => setTimeout(r, 100)); }, id);
        const shut = () => page.evaluate(() => document.querySelectorAll('[data-hs-close]').forEach((b) => { if (b.offsetParent) b.click(); }));
        for (const id of ['hearth', 'tally', 'friends', 'report']) {   // since v0.3.44 the first three have the room; Report a Problem does not
          await byId(id); await page.waitForTimeout(400);
          const bad = await page.evaluate(TITLE, id);
          if (bad) fails.push('IL-8' + at + ' ' + id + ' ' + bad);
          await shot(page, 'title-' + id + '-en-1366'); await shut(); await page.waitForTimeout(300);
        }
        /* a name as long as a player may pick, put on the row as drawn: it wraps inside its box, whole */
        const LONG = 'Wilhelminawendmarrow';   // 20 letters, the longest name a hero takes (characters-iron.js maxlength)
        const whole = (sel) => page.evaluate(([q, n]) => {
          const e = document.querySelector(q);
          if (!e || !e.getClientRects().length) return 'no ' + q + ' is drawn';
          e.textContent = n;
          const cs = getComputedStyle(e), box = e.parentElement.getBoundingClientRect(), r = e.getBoundingClientRect();
          if (cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) return q + ' cuts the name to an ellipsis';
          /* ...and a row wide enough for this name is still drawn to cut a longer word (a narrower window, a wider face) */
          if (cs.whiteSpace === 'nowrap' && cs.overflowX !== 'visible') return q + ' holds the name to one clipped line';
          if (e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible') return q + ' clips the name';
          return r.right > box.right + 1 ? q + ' runs past its row' : '';
        }, [sel, LONG]);
        await byId('hunts'); await wait(page, () => !!document.querySelector('[data-hs-win="hunts"] .hi-seat-name'), null, 8000); await page.waitForTimeout(200);
        const seat = await whole('[data-hs-win="hunts"] .hi-seat-name');
        if (seat) fails.push('IL-8' + at + ' Hunts: ' + seat);
        await shut(); await page.waitForTimeout(300);
        await byId('shop'); await page.waitForTimeout(600);
        await page.click('[data-hs-win="shop"] [role="tab"]:has-text("Services")').catch(() => {});
        await page.waitForTimeout(500);
        const hero = await whole('[data-hs-win="shop"] .sp-hero b');
        if (hero) fails.push('IL-8' + at + ' Shop: ' + hero);
        await shut(); await page.waitForTimeout(300);
        await byId('market'); await wait(page, (x) => document.querySelectorAll(x + '.ik-tab').length > 4, MARKET, 8000);
        for (const t of ['sell', 'mine']) {
          await page.click(MARKET + '.ik-tab[data-tab="' + t + '"]').catch(() => {}); await page.waitForTimeout(400);
          const bad = await page.evaluate(ROW_NAME, [MARKET, LONG_ITEM.en]); if (bad.length) fails.push('IL-8' + at + ' Market ' + t + ': ' + bad.join(' | '));
          await shot(page, 'market-' + t + '-en-1366');
        }
        await shut(); await page.waitForTimeout(300);
        /* the Hunt Report's left column scrolls inside the stage and ends on a whole task, never through one (walkthrough 2026-12-22) */
        if (!(await openWin(page, 'l', 'hunt-summary')) || !(await wait(page, () => !!document.querySelector('[data-hs-win="hunt-summary"] .is-staged > .rr-left'), null, 8000))) fails.push('IL-8 the Hunt Report did not open' + at);
        else {
          await page.waitForTimeout(900);
          const cut = await page.evaluate(() => {
            const s = document.querySelector('[data-hs-win="hunt-summary"] .is-staged > .rr-left'), r = s.getBoundingClientRect();
            /* the trim's cap holds (window-fit.js trimEnds writes a max height): with height 0 and min-height 100% it was overruled */
            const h0 = s.offsetHeight, was = s.style.maxHeight;
            s.style.maxHeight = (h0 - 30) + 'px';
            const h1 = s.offsetHeight;
            s.style.maxHeight = was;
            if (h1 > h0 - 29) return 'the left column ignores the trim\'s cap (' + h0 + ' px capped to ' + (h0 - 30) + ' stays ' + h1 + ')';
            if (s.scrollHeight <= s.clientHeight + 1) return '';
            const foot = r.top + s.clientTop + s.clientHeight;
            const rows = [...s.querySelectorAll(':scope > *, :scope > * > *')].filter((e) => e.getClientRects().length).map((e) => [e, e.getBoundingClientRect()]).filter(([, q]) => q.height < s.clientHeight / 2);
            const hit = rows.find(([, q]) => q.top < foot - 4 && q.bottom > foot + 4);
            return hit ? 'the left column ends through "' + hit[0].textContent.trim().slice(0, 30) + '" (' + Math.round(hit[1].top) + '..' + Math.round(hit[1].bottom) + ' over the foot at ' + Math.round(foot) + ')' : '';
          });
          if (cut) fails.push('IL-8' + at + ' Hunt Report: ' + cut);
          await shot(page, 'report-en-1366');
        }
      }
      await B.ctx.close();
    }
  });
}

const L = ':root[data-ui="iron"]:not(:lang(en)) ';
const MUTANTS = [
  ['IL-5 a hero\'s facts are cut at the row\'s end', 'src/styles/heroes.css', '.hz-who > .hz-facts { display: flex; flex-wrap: wrap;', '.hz-who > .hz-facts { display: flex;'],
  ['IL-14 the three Depth readings run together', 'src/styles/hunts-iron.css', '.hd-trip i { white-space: normal; }', '.hd-trip i { white-space: nowrap; }'],
  ['IL-14 Friends\' presses split their row evenly', 'src/styles/iron-social.css', '.so[data-short] .so-acts { grid-template-columns: minmax(max-content, 1fr) minmax(max-content, 1fr); }', '.so[data-short] .so-acts { grid-template-columns: 1fr 1fr; }'],
  ['IL-10 a ground\'s name is cut', 'src/styles/hunts-iron.css', ':not(:lang(en)) .is-iron .hw-hunt-name { font-size: var(--t-small); letter-spacing: 0; white-space: normal; }', ':not(:lang(en)) .is-iron .hw-hunt-name { font-size: var(--t-small); letter-spacing: 0; overflow: hidden; white-space: nowrap; }'],
  /* one long plate for every language since fitTitle (IL-8); the older rule for Portuguese and Polish alone said the same twice, so it is gone */
  ['IL-1 a small window\'s plate keeps the width a wide one has', 'src/styles/iron.css', ':root[data-ui="iron"] .hs-win-head.is-long > .hs-win-title { left: calc(50% - 11 * var(--m-ap)); max-width: calc(100% - 74 * var(--m-ap));', ':root[data-ui="iron"] .hs-win-head.is-long > .hs-win-title {'],
  ['IL-2 a menu word is wider than its press', 'src/data/text/pl-PL/data/shell-windows.js', "Social: 'Gracze'", "Social: 'Społeczność'"],
  ['IL-2 the dock\'s three presses stand too close for their words', 'src/styles/iron-hud.css', ':root[data-ui="iron"] .hi-dock-g { display: grid; grid-template-columns: repeat(3, 52px);', ':root[data-ui="iron"] .hi-dock-g { display: grid; grid-template-columns: repeat(3, 30px);'],
  ['IL-3 a long column head stays on one line', 'src/styles/iron-market.css', L + '.mk-lh { align-items: end; white-space: normal;', L + '.mk-lh { align-items: end;'],
  ['IL-3 four lists and Latest Prices keep the wide presses', 'src/styles/iron-market.css', ' .mk-tools:has(> .mk-drops > :nth-child(3)) > .hh-tool { padding-inline: calc(3 * var(--m-ap)); letter-spacing: 0; }', ' .mk-tools:has(> .mk-drops > :nth-child(3)) > .hh-tool { }'],
  ['IL-3 four lists keep their long names', 'src/shell/windows/market/iron-rares.js', "(f.trait && !v ? word : '')", "''"],
  ['IL-3 the index keeps the English spacing', 'src/styles/iron-market.css', L + '.mk-tabx { padding-inline: calc(2 * var(--m-ap)) var(--m-ap); letter-spacing: -.02em; }', ''],
  ['IL-12 the field grows with what it says', 'src/styles/iron-social.css', '.so-field { display: flex; align-items: center; gap: 8px; height: 34px;', '.so-field { display: flex; align-items: center; gap: 8px;'],
  ['IL-12 a role keeps its place beside a long state', 'src/styles/iron-social.css', '.so-seat-i { flex: 1 1 0; min-width: 0; height: 1.24em; overflow: hidden; white-space: normal; }', '.so-seat-i { flex: none; }'],
  ['IL-12 a guide\'s bonus takes the price\'s room', 'src/styles/iron-social.css', '.so-gd { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto;', '.so-gd { white-space: nowrap; display: grid; grid-template-columns: 44px 1fr auto;'],
  ['IL-11 Equip Upgrades keeps the English padding', 'src/styles/iron-inventory.css', L + '.iv .hw-upgrade > :is(.hh-tool, .hw-primary) { padding-inline: calc(1.5 * var(--m-ap)); letter-spacing: 0; }', ''],
  ['IL-13 a long weapon is written in the small slot (H159)', 'src/styles/iron-hud.css', '  :root[data-ui="iron"]:not(:lang(en)) .hi-lock > span { display: none; }', '  '],
  ['IL-13 the weapon type under the padlock is cut', 'src/styles/iron-hud.css', '.hi-lock.is-arm { inset-inline: 0; }', '.hi-lock.is-arm { inset-inline: 4px; }'],
  ['IL-13 the padlock keeps its size over two lines', 'src/styles/iron-hud.css', ':root[data-ui="iron"]:lang(pt) .hi-lock > i { width: 11px; height: 12px; }', ''],
  ['IL-4 a skill\'s name keeps the English column', 'src/styles/iron-character.css', L + '.ic-skill { grid-template-columns: calc(16 * var(--m-ap)) calc(44 * var(--m-tp)) calc(12 * var(--m-tp)) minmax(0, 1fr); column-gap: calc(2 * var(--m-ap)); }', ''],
  ['IL-4 the short form\'s skills column keeps the English width', 'src/styles/iron-character.css', L + '.ic[data-form="short"] .ic-over { grid-template-columns: var(--ic-doll) calc(90 * var(--m-tp)) calc(96 * var(--m-tp)) minmax(0, 1fr); }', ''],
  ['IL-9 the restore column keeps the English width', 'src/styles/iron-hud.css', 'minmax(0, 1fr) 148px 186px 106px', 'minmax(0, 1fr) 96px 186px 106px'],
  ['IL-9 the price column is a number wide', 'src/styles/iron-hud.css', '148px 186px 106px 42px', '148px 186px 40px 42px'],
  ['IL-5 a hero\'s presses keep the English width', 'src/styles/heroes.css', L + '.hz-acts { width: 142px; }', ''],
  ['IL-6 a shelf keeps its columns when a name runs past its board', 'src/shell/windows/shop-iron/shelves.js', 'for (let long = cut(); cols > 2 && ', 'for (let long = cut(); false && '],
  ['IL-6 the counter\'s two presses are even halves', 'src/styles/iron-shop.css', L + '.sp-acts:has(> [data-hs-act="equip-picked"]) { grid-template-columns: auto auto; }', ''],
  ['IL-7 the foot\'s presses give way to each other', 'src/styles/report.css', '.hsum-actions > .hh-tool { flex-shrink: 0; }', '.hsum-actions > .hh-tool { flex: 0 1 0; min-width: 0; overflow: hidden; white-space: nowrap; }'],
  ['IL-7 the share is drawn over its number', 'src/styles/report.css',
    '.rr-lead em { flex: 0 1 auto; margin-left: auto;', '.rr-lead em { flex: 0 1 auto; margin-left: calc(-20 * var(--m-ap));'],
  ['IL-8 a long title is cut on its narrow plate again', 'src/shell/shell.js', 'if (ironNow) fitTitle(w);', ''],
  ['IL-8 a Hunts seat cuts a long name again', 'src/styles/hunts-iron.css', '.hi-seat-name { grid-area: name;', '.hi-seat-name { grid-area: name; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;'],
  ['IL-8 a Shop service row cuts a long name again', 'src/styles/iron-shop.css', '.sp-hero b {', '.sp-hero b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis;'],
  ['IL-8 a long item is cut in the Sell list', 'src/styles/iron-market.css', '.mk-nm > b:only-child { white-space: normal; line-height: 1; }', '.mk-nm > b:only-child { line-height: 1; }'],
  ['IL-8 a long item is cut in Your Listings', 'src/styles/iron-market.css', '.mk-lr.is-long:not(.mk-g-hist) .mk-nm > b { white-space: normal; line-height: 1.05; }', '.mk-lr.is-long:not(.mk-g-hist) .mk-nm > b { line-height: 1.05; }'],
  ['IL-8 the Hunt Report\'s left column ignores its trim again', 'src/styles/report.css', 'height: var(--rr-seen, 100%); contain: size;', 'height: 0; min-height: 100%;'],
];

async function main() {
  const g = { guard: 'tests/iron-languages.mjs', green: 'Portuguese and Polish at both sizes: small titles whole, the dock\'s words apart, the Market\'s heads and lists whole, the Character\'s labels and the Heroes\' presses whole, the Shop\'s names whole, the Hunt Report\'s foot and figures apart',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
