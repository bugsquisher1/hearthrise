#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/qa13-words.mjs — A ROW SAYS WHAT ITS PIECE ASKS, AND ONE END IS ONE LINE (QA pass 13, player A).
//
//   node tests/qa13-words.mjs                          the rules
//   node tests/qa13-words.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | QA pass 13 words - what a piece asks on its row, Rejoin's ground, one line an end, a boss room's finds, the regear countdown, plain words
// ci-run: node tests/qa13-words.mjs
// ci-run: node tools/mutant-gate.mjs node tests/qa13-words.mjs --mutate
//
// mutant-anchors: src/shell/ src/hunt-view/boss-loss.js src/session/crier-facts.js src/social/chat-store.js src/data/text/
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   QX-NEED     a Level 5 hero paid 780 gp for two Level 10 pieces the Shop named on hover alone: every window that draws an item's row says what it asks of the
//               viewed hero, from the server's Level and skills, and only while the hero is short; the Shop's own row (the seed's needs stay the server's)
//   QX-REJOIN   the Party window's Rejoin opens Hunts on the party's ground whatever it showed last, a member's other grounds say why, and a boss room takes nobody back
//   QX-END      a party's way home is the card and ONE System line: no toast, no badge; a death said first on its own hero leaves the System tab for the party's line
//   QX-WHY      a hunt that ends on a hero off screen says why
//   QX-ROOM     a boss down says what this hero found, or that it found nothing, and what the account's other heroes took from the same fight; a lost one says nothing
//   QX-POPUP    a death the away card tells opens no popup over it; any other does
//   QX-REGEAR   Equip upgrades and go back in counts down to the server's leave, and is not "coming home" again once the heroes are back out
//   QX-CRIER    Tamsin calls no hero she has paid to a board it knows
//   QX-WORDS    the pass's odd words, as they read now
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard, ROOT } from './_pure-guard.mjs';

const GUARD = 'tests/qa13-words.mjs';
const FIXTURE = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/party-envelope.json'), 'utf8'));
const U = (n) => '00000000-0000-4000-8000-00000000000' + n;
const clone = (o) => JSON.parse(JSON.stringify(o));
/* The files that draw an item's icon and need no line of their own: the word by word reason. */
const NO_ROW = Object.freeze({
  'src/shell/widgets/bits.js': 'the icon itself',
  'src/shell/arena-watch.js': 'the weapon type an arena fighter picked: its kit is on loan at one Level for everybody, and asks nothing of the hero',
  'src/shell/widgets/vitals-hub.js': 'the food in the bar',
  'src/shell/windows/game-master-items.js': 'what a player sold or broke down, as the Game Master reads it: no hero of the viewer\'s',
  'src/shell/windows/farm-body.js': 'a crop and its seed (the seed\'s needs are its own line)',
  'src/shell/windows/inspect.js': 'what another player wears',
  'src/shell/windows/tally.js': 'Tamsin\'s reward',
  'src/shell/step-panels.js': 'the food cooked beside the Shop\'s, two rows of numbers: nothing is pressed or worn there',
  'src/shell/windows/first-steps-done.js': 'what the party may find next, a picture beside its name: no press',
  'src/shell/windows/your-first-rare.js': 'only the heroes who can wear the Rare are offered it (wearersOf leaves out every one wearBlock refuses)',
  'src/shell/windows/daily.js': 'the Daily Reward\'s gifts, a pick of three and a prize: nothing is bought or worn from there',
  'src/shell/windows/work-iron/queue.js': 'what a queued job makes: the job was asked for already, and the list of jobs says what each asks',
  'src/shell/windows/hearth-forge.js': 'an item the account owns already, forged for whichever hero wears it: the forging changes no Level it asks, and Item Details says it',
  'src/shell/windows/inventory/mold.js': 'the monster parts a Hearth Mold takes: a part asks nothing of the hero',
  'src/shell/windows/wiki-body.js': 'the Book: no hero\'s',
  'src/shell/windows/work-bench.js': 'the fitting on a tool: a fitting asks no Level (1692 holds none), and the line under it says how many are owned',
  'src/shell/windows/inventory/doll.js': 'the fits line (needOf), its Equip off with it',
  'src/shell/windows/inventory/imbue-line.js': 'an imbuement row: its band lock is the server\'s `wearable`, said on the row as "Requires Level N" (imbue-words.js imbueWornFrom), its Imbue off with it',
  'src/shell/windows/hunt-summary.js': 'a Back in town row\'s icon (the first stack it moves); its item rows are hunt-summary-lines.js, which says what each asks',
  'src/shell/windows/temper-pane.js': 'a worn piece\'s Temper row: worn already, it asks nothing; the next rank\'s Level and the salts short are said on the row (temperPaneOf)',
  'src/shell/windows/work-bench.js': 'the tool set fitted on a bench: fitted already, it asks nothing (work-jobs.js withNeed says what a job\'s set asks)',
  /* the new interface's (?ui=iron) */
  'src/shell/windows/work-iron/supplies.js': 'what the party\'s heroes used on their last hunts, so one of them can use it already; the job opens on the board, whose goods line says what they ask (order.js withNeed)',
  'src/shell/widgets/iron-supplies.js': 'the food, drink and ammunition on the bar and in the Supplies window: used from the bag, it asks nothing here',
  'src/shell/windows/inventory/hunt-supplies.js': 'what the hunt carries and the hero is using already: no press, so it asks nothing here (Item Details says an item\'s Level)',
  'src/shell/widgets/loot-finds.js': 'what the hunt picked up: no press',
  'src/shell/windows/report-loot.js': 'the Report\'s loot: an upgrade\'s one press is for a hero who can wear it now (report-wear.js wearPress), the rest\'s is Deposit',
  'src/shell/windows/inventory/hunt-supplies.js': 'what the hero carries on this hunt already: no press, and the item\'s tip on the pointer',
  'src/shell/windows/character/iron-overview.js': 'what the hero wears and its Traits: worn already, it asks nothing',
  'src/shell/windows/hunt-prep/loadout-bar.js': 'a loadout\'s gear and Action Bar: what the hero wore as it was saved, and each piece\'s tooltip is the item\'s own (item-tip.js), which says what it asks',
  'src/shell/windows/action-iron/facts.js': 'Configure Action\'s runes and ammunition: a tier above the hero\'s skill stands dim with its Level in place of a count or price, and its tooltip and the facts beside the list say Requires (rune-supply.js and action-facts.js needs)',
  'src/shell/windows/action-iron/page.js': 'Configure Action\'s one carried item: in the bag already, used from it, so it asks nothing here',
  'src/shell/windows/hunt-prep/loadouts.js': 'Hunt Supplies: food, drink and ammunition out of the hero\'s bag, used from it, so it asks nothing here',
  'src/shell/windows/hunt-ready-pick.js': 'Hunt Preparation\'s menus: only the ammunition the hero\'s skill allows is listed (shotsFor `short`), food and drink ask nothing, and an upgrade is one the hero can wear now (upgrade-plan.js)',
  'src/shell/windows/hunt-iron-prep.js': 'the food, drink and shots each hero\'s bar uses already: no press; what the store sells is a name and a price',
  'src/shell/windows/report-side.js': 'the Report\'s Rares and top loot: a Rare\'s Equip on the stage is off with its why (report-stage.js huntHold), and a hero short of its Level reads Requires Level; a loot row\'s one press is Deposit',
  'src/shell/windows/report-stage.js': 'an opened Rare: each hero short of it reads Requires Level N or its skill in place of a verdict (verdictsOf, item-verdicts.js needOf), its Equip off with it',
  'src/shell/windows/report-ends.js': 'the keys a climb earned: they open the Hearth Chest and ask nothing of the hero',
  'src/shell/windows/recruit.js': 'a starting weapon: any new hero wears it at once',
  'src/shell/windows/cache.js': 'a Cache\'s rewards: gear names the hero it fits (loot-for.js lootForWords), and Equip shows only for one that can wear it',
  'src/shell/windows/shop-iron/counter.js': 'the party\'s picks, each one its hero can put on now (next-buy.js gearPicks fitsLevel), and the picked ware on the cloth, whose shelf row says what it asks',
  'src/shell/windows/shop-iron/sell.js': 'what the hero sells: a sale asks nothing of the hero',
  'src/shell/windows/shop-iron/sell-rares.js': 'the Rares picked to sell in one go: a sale asks nothing of the hero',
  'src/shell/widgets/iron-tasks.js': 'the Tasks list: a pay chip and a suggested step\'s picture; Equip counts only what a hero can wear (upgrade-line.js), and its press opens the Inventory',
  'src/shell/windows/shop-iron/services.js': 'a worn piece\'s Temper slot: worn already, it asks nothing',
  'src/shell/windows/market/iron-offers.js': 'a new offer\'s sockets: what this account gives away from Storage asks nothing of the hero; an offer received says it in its terms (iron-parts.js needRow)',
  'src/shell/windows/inventory/iron-item.js': 'Item Details: what the item asks is its own row, Required Level (headHtml details.need_level), red while short',
  'src/shell/windows/work-iron/body.js': 'the jobs in the rack: the picked one\'s board says what the made piece asks (work-iron/order.js withNeed)',
  'src/shell/windows/all-heroes/cells.js': 'a square of the All Heroes window: a piece its hero is short of carries the Level on the square (`need`, hw-need)',
  'src/shell/pair-view.js': 'two items side by side: both Required Levels on a line of their own, red while the hero is short of it, and no press to equip',
  'src/shell/windows/all-heroes/aside.js': 'the item open in All Heroes: each hero short of it reads Cannot Equip in place of a verdict, its Equip off with that word (rowsFor, item-verdicts.js unmetOf)',
  'src/shell/windows/all-heroes/buyback.js': 'what the account sold to the Shop: buying it back into a bag asks nothing of the hero',
  'src/shell/windows/all-heroes/carry.js': 'the piece whose Traits move and the bases they can move to: no press here puts anything on',
  'src/shell/windows/all-heroes/upgrade.js': 'the Signature and the weapons that can go in: no press here puts anything on, and the page says the Required Level before and after',
  'src/shell/windows/all-heroes/imbue.js': 'an imbuement card and each hero it can go on: one that can\'t use it reads the server\'s own no in place of the effect, its press off (imbueOff)',
  'src/shell/windows/work-iron/after.js': 'the jobs ready for after a hunt: a press opens the picked job\'s board, which says it (work-iron/order.js withNeed)',
  'src/shell/windows/farm-iron.js': 'a crop in the seed picker: its Farming Level is said on the row, with no Plant beside it (seedList)',
  'src/shell/windows/town-iron/frame.js': 'draws the socket the Farm and the House hand it: a seed, whose row says its Farming Level, or a material counted against its cost',
  'src/shell/windows/inspect-iron.js': 'what another player\'s hero wears: worn already, it asks nothing',
  'src/shell/windows/storage-iron/over.js': 'Equip Rare: each hero\'s line says why the piece can\'t go on (gear-gate.js wearBlock), its Equip off with it',
  'src/shell/windows/inventory/iron-item.js': 'Item Details: Required Level is a row of the item, and a hero short of it reads Cannot Equip with the Level it lacks (rowHtml reqWords), its Equip off with it',
  'src/shell/windows/training-iron.js': 'the training item beside each skill: a picture of the skill, and the item asks nothing of the hero',
  'src/shell/windows/training-iron/items.js': 'the training item sold and held: any hero can use it, so its row says its hours, price and limit',
  'src/shell/windows/tower-iron/chest-view.js': 'what a Hearth Chest can hold and what one gave: no press there equips it (the Inventory and Item Details say what it asks)',
  'src/shell/quest-card.js': 'what a quest pays: no press there puts anything on, and every piece fits a hero of the Level it is paid at (tests/quests.mjs Q-8)',
  'src/shell/windows/quests-iron.js': 'the same rewards on the Quest Log\'s page (the computer\'s view of quests.js): no press there puts anything on',
  'src/shell/windows/quests.js': 'the quests and what each pays, as on the card: no press there puts anything on (tests/quests.mjs Q-8)',
  'src/shell/windows/first-rare.js': 'the first Rat King\'s Rare: a piece the hero can\'t put on has its one press off, and the line beside it says why (gear-gate.js wearBlock)',
  'src/shell/windows/storage-rares.js': 'a Rare moved between the bag and Storage: a move asks nothing of the hero',
});

async function pure(base) {
  const fails = [];
  const imp = (f) => import(pathToFileURL(join(base, f)).href);
  const is = (rule, got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(rule + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
  const cs = (o) => ({ slot: 0, read: (k) => o[k], record: { residue: {} }, serverNow: () => 0, ...(o.more || {}) });
  const lv = (level) => ({ xp: 100, level, into: 1, need: 10 });

  { // QX-NEED
    const G = await imp('src/shell/gear-gate.js');
    const at = (level, skills) => cs({ level: level === null ? undefined : lv(level), skills });
    is('QX-NEED', [G.rowNeed(at(5), 'banded_signet'), G.rowNeed(at(10), 'banded_signet'), G.rowNeed(at(null), 'banded_signet'), G.rowNeed(at(5), 'copper_ring'), G.rowNeed(at(5), null)],
      ['Requires Level 10', '', '', '', ''], 'a Level 10 ring to a Level 5, a Level 10 and an unread hero, a Level 1 ring, no item');
    is('QX-NEED', [G.rowNeed(at(60, { magic: { xp: 1, level: 7 } }), 'scored_earth_rune'), G.rowNeed(at(1, { magic: { xp: 1, level: 8 } }), 'scored_earth_rune')], ['Requires Magic 8', ''], 'a rune to Magic 7 and 8');
    is('QX-NEED', [G.withNeed(at(5), 'banded_signet', '390 gp each'), G.withNeed(at(10), 'banded_signet', '390 gp each'), G.withNeed(at(5), 'banded_signet')], ['390 gp each · Requires Level 10', '390 gp each', 'Requires Level 10'], 'a row\'s words');
    /* the sweep: a window that draws an item's row and asks nothing of the gate is a new row with no word */
    const walk = (d) => readdirSync(join(base, d)).flatMap((f) => { const p = d + '/' + f; return statSync(join(base, p)).isDirectory() ? walk(p) : [p]; });
    const mute = walk('src/shell').filter((f) => f.endsWith('.js') && !NO_ROW[f]).filter((f) => { const s = readFileSync(join(base, f), 'utf8'); return s.includes('itemIconHtml(') && !/(withNeed|rowNeed|patchNeed|needOf)\(/.test(s.replace(/^import .*$/gm, '')); });
    is('QX-NEED', mute, [], 'a window that draws items and never says what one asks');
    const shop = readFileSync(join(base, 'src/shell/windows/shop.js'), 'utf8');
    if (!shop.includes("mine: !need && mine ? ', ' + mine : ''") || !shop.includes("prop(b, 'disabled', st.sc.pending || !!need || short > 0)")) fails.push('QX-NEED the Shop\'s Buy row reads no need of the hero\'s, or its Buy is off for one');
  }

  { // QX-REJOIN
    const PR = await imp('src/shell/windows/party-roster.js'), H = await imp('src/shell/windows/hunts.js');
    const seat = (n, hunting) => ({ seat: n, name: 'Ab'[n] || 'Cc', weapon: 'sword', unit: hunting ? n + 1 : null, hunting, level: 14 });
    const hero = (hunt, out) => cs({ name: 'Maren', level: lv(14), party: { id: U(7), hunt, max: 4, leader_seat: 0, self_seat: 1, members: [seat(0, out), seat(1, false)] } });
    const went = [];
    const press = (c) => { const ctx = { character: c, wm: { goTo: (id, o) => { went.push([id, (o && o.tab) || null]); return true; } }, show: (id) => went.push([id, 'shown']), account: { characters: () => [c] } }; PR.actRoster(ctx, 'party-hunts', () => {}, {}, null); };
    press(hero('wickstead', true)); press(hero('wickstead', false));
    is('QX-REJOIN', went, [['hunts', 'wickstead'], ['hunts', null]], 'the Party window\'s press while the party is out, and home');
    const party = { isLeader: false, leaderName: 'Orrin', me: 1, hunt: 'wickstead', seats: [{ seat: 0, hunting: true }, { seat: 1, hunting: false }] };
    is('QX-REJOIN', [H.enterOffWords(party, 'wickstead', 'wickstead'), H.enterOffWords(party, 'wickstead', 'meadowbrook_thicket'), H.enterOffWords(party, null, 'meadowbrook_thicket')],
      ['', 'Your party is still hunting Wickstead.', 'Orrin leads the party and picks the hunt.'], 'a member\'s Enter on the party\'s ground, on another, and with the party home');
    is('QX-REJOIN', [H.rejoinOff('wickstead'), H.rejoinOff(null), H.rejoinOff('krells_hold_hall'), H.leadWords({ rejoin: 'krells_hold_hall', party }), H.leadWords({ rejoin: 'wickstead', party }),
      H.leadWords({ rejoin: 'wickstead', party: Object.assign({}, party, { seats: [{ seat: 0, hunting: true }, { seat: 1, hunting: false, ended: true }] }) })],
      ['', '', 'Your party is in Krell\'s Hall. You can\'t get in until the fight ends.', 'Your party is in Krell\'s Hall. You can\'t get in until the fight ends.', 'Your party is hunting Wickstead. Join to hunt with them.',
        'Your party is hunting Wickstead. Rejoin to go back.'], 'a party in a boss room, and its ground for a seat that never went (Join) and one the server says came home from it (Rejoin, its `ended`)');
  }

  { // QX-END, QX-WHY: the real account session, alert centre and chat
    const A = await imp('src/session/account-session.js'), AL = await imp('src/shell/alerts.js'), CT = await imp('src/social/chat-store.js');
    const run = async ({ viewed, order, why = 'died', ground = 'mill_cellar', solo = false, all = false }) => {
      const st = { env: {}, v: 1 };
      for (const n of [0, 1, 2]) { st.env[n] = Object.assign(clone(FIXTURE.characters[0]), { name: ['Torva', 'Sol', 'Sabe'][n] }); if (solo) st.env[n].party = null; else Object.assign(st.env[n].party, { self_seat: n, leave_together: true, members: [0, 1, 2].map((s) => Object.assign({}, st.env[n].party.members[s % 2], { seat: s, name: ['Torva', 'Sol', 'Sabe'][s], unit: s + 1 })) }); st.env[n].hunt = Object.assign({}, st.env[n].hunt, { session_id: U(n), hunt_id: ground }); }
      const next = (n) => Object.assign(clone(st.env[n]), { version: ++st.v, client_state: {} });
      const srv = { rpc: async (name, args) => ({ ok: true, status: 200, body: name === 'hr_load' ? next(args.p_slot) : { ok: true } }), accrue: async (b) => ({ ok: true, status: 200, body: next(b.slot) }) };
      const acc = new A.AccountSession({ auth: { userId: () => U(9), token: () => 'jwt', signOut: async () => {} }, server: srv, tab: { get: () => null, set: () => {}, remove: () => {} }, channel: null, timers: { setTimer: () => 0, clearTimer: () => {} } });
      const centre = AL.createAlertCenter(acc);
      const chat = new CT.ChatStore({ account: acc, server: srv, realtime: null, later: () => {}, now: () => 0 });
      const heroes = [];
      for (const n of [0, 1, 2]) { heroes[n] = (await acc.open(n)).session; await heroes[n].load(); }
      acc.view(viewed);
      chat.followAlerts(centre);
      const rare = [0, 1, 2].map((n) => centre.countFor(n));   // the fixture's own rare drop, a hero
      const AT = '2026-12-03T06:52:00.5+00:00';
      for (const n of solo ? [1] : [0, 1, 2]) {
        const e = st.env[n];
        if (all) { e.hunt = Object.assign({}, e.hunt, { ended: true, session: Object.assign({}, e.hunt.session, { phase: 'ended', ended_at: AT, end_reason: why }) }); e.party.members = e.party.members.map((m) => Object.assign({}, m, { hunting: false, unit: null })); continue; }
        if (!solo) e.party.members = e.party.members.map((m) => Object.assign({}, m, { hunting: false, unit: null }));
        e.hunt = Object.assign({}, e.hunt, { ended: true, session: Object.assign({}, e.hunt.session, { phase: 'ended', ended_at: AT }, n === 1 ? { end_reason: why } : { end_reason: 'party_member_' + (why === 'died' ? 'died' : 'left'), end_by: 'Sol', end_by_why: why }) });
      }
      for (const n of order) await heroes[n].load();
      for (const n of order) await heroes[n].load();
      const ends = (a) => ['ended', 'death', 'party'].includes(a.kind);
      return { toasts: centre.list().filter((a) => ends(a) && !a.log).map((a) => a.text), badges: [0, 1, 2].map((n) => centre.countFor(n) - rare[n]),
        system: chat.lines('system').map((l) => l.parts.map((p) => p.text).join('')).filter((s) => !s.startsWith('Rare drop')) };
    };
    for (const order of [[0, 1, 2], [1, 0, 2], [2, 1, 0]]) for (const viewed of [0, 2]) {
      is('QX-END', await run({ viewed, order }), { toasts: [], badges: [0, 0, 0], system: ['Your party returned to town. Sol died.'] }, 'a death that brings its party home, hero ' + viewed + ' on screen, records ' + order);
      is('QX-END', await run({ viewed, order, why: 'left' }), { toasts: [], badges: [0, 0, 0], system: ['Your party returned to town. Sol left the hunt.'] }, 'a leave that brings its party home, hero ' + viewed + ' on screen, records ' + order);
    }
    /* four heroes out of stamina at one instant: the card says it (played: "Jory's hunt ... has ended", "Cade's hunt ... has ended" in System beside it) */
    for (const order of [[0, 1, 2], [2, 1, 0]]) is('QX-END', await run({ viewed: 0, order, why: 'stamina', all: true }), { toasts: [], badges: [0, 0, 0], system: [] }, 'one instant\'s stamina ends, records ' + order);
    for (const [why, said] of [['stamina', 'Out of stamina'], ['gold_out', 'Gold Reserve Reached'], ['outgrown', 'Ready for the next hunting ground.'], ['heals_out', 'Out of supplies']]) {
      const r = await run({ viewed: 0, order: [1], why, solo: true });
      const end = said.endsWith('.') ? said : said + '.';   /* a reason that is its own sentence keeps one period */
      is('QX-WHY', [r.toasts, r.system], [['Sol’s hunt in Mill Cellar ended. ' + end], ['Sol’s hunt in Mill Cellar ended. ' + end]], 'a hero off screen whose hunt ended ' + why);
    }
  }

  { // QX-ROOM
    const S = await imp('src/shell/windows/hunt-summary.js');
    const card = (o) => ({ id: U(1), hunt: 'millrace_sewer_called', at: 1e12, reason: 'boss_felled', kills: 0, xp: 0, gold: 0, loot: [], supplies: [], bag: [], deaths: [], ...o });
    const hero = (name, cards) => ({ slot: 0, read: (k) => (k === 'name' ? name : undefined), record: { residue: { huntSummaries: cards } } });
    const me = hero('Orrin', []), ida = hero('Ida', [card({ id: U(2), at: 1e12 + 900, loot: [['rat_tail', 1], ['bones', 2]] })]), kett = hero('Kett', [card({ id: U(3), loot: [] })]), old = hero('Wren', [card({ id: U(4), at: 1e12 - 3600000, loot: [['rat_tail', 1]] })]);
    const ctx = { peers: () => [me, ida, kett, old] };
    is('QX-ROOM', S.roomFinds(ctx, me, card({})), ['No find for Orrin', 'Ida: 1 Rat Tail and 2 Bones'], 'a winner with no find');
    is('QX-ROOM', S.roomFinds(ctx, me, card({ loot: [['crown_shard', 1]] })), ['Ida: 1 Rat Tail and 2 Bones'], 'a winner with one');
    is('QX-ROOM', [S.roomFinds(ctx, me, card({ reason: 'fell_back' })), S.roomFinds(ctx, me, card({ hunt: 'mill_cellar' }))], [[], []], 'a lost fight and a ground');
  }

  { // QX-POPUP
    const D = await imp('src/shell/death-popup.js');
    const hero = cs({ name: 'Brenn', hunt: { ended: true, session: { id: U(1), hunt: 'mill_cellar', end_reason: 'died', phase: 'ended' }, session_id: U(1), hunt_id: 'mill_cellar' },
      death_log: [{ id: 1, at: '2026-12-03T06:00:00Z', hunt: 'mill_cellar', session: U(1), monster: 'rat', xp: 5, xp_lost: { level: 5 }, saved: null }], more: { subscribe: () => () => {} } });
    const opened = (list) => { const o = []; D.followDeaths({ character: hero, alerts: list ? { list: () => list } : null, wm: { isOpen: () => false, comesBack: () => false, open: (id) => o.push(id), subscribe: () => () => {} } }); return o.join(); };
    const away = (o) => [{ kind: 'away', slot: 0, facts: { deathSession: U(1) }, ...o }];
    is('QX-POPUP', [opened([]), opened(null), opened(away({})), opened(away({ slot: 1 })), opened(away({ facts: { deathSession: U(2) } }))], ['death', 'death', '', 'death', 'death'], 'a death with no card, the card that tells it, another hero\'s card, another death\'s');
  }

  { // QX-REGEAR
    const W = await imp('src/shell/needs-you/press.js');
    const out = (s) => ({ read: (k) => (k === 'hunt' ? { hunt_id: 'mill_cellar', session_id: U(1), ended: false, session: { id: U(1) }, hero: {} } : undefined), leaveCountdown: () => (s === null ? null : { phase: 'counting', s }) });
    const home = { read: (k) => (k === 'hunt' ? { hunt_id: 'mill_cellar', session_id: U(1), ended: true, session: { id: U(1) }, hero: {} } : undefined), leaveCountdown: () => null };
    const st = {};
    const words = (...h) => { const w = W.regearWords(st, h); return w.busy + ' | ' + w.msg; };
    is('QX-REGEAR', [words(out(12), out(34)), words(out(null), home), words(home, home), words(out(null), out(null))],
      ['Coming home… | Returning to town in 34s. Keep this page open.', 'Coming home… | Coming home. Keep this page open.', 'Going back in… | Equipping and going back in. Keep this page open.', 'Going back in… | Equipping and going back in. Keep this page open.'],
      'the leave counted down, one home, all home, and back out');
  }

  { // QX-CRIER
    const C = await imp('src/session/crier-facts.js');
    const tally = (recent) => ({ level: lv(5), tally: { per_day: 3, held_max: 3, paid_today: recent.length, held: [], order: [], recent, day_ends_at: null } });
    const paid = { claim: U(5), at: '2026-12-03T06:00:00Z', task: 'cellar_giant_rats', gold: 420, item: 'bronze_helm', qty: 1, pick: 'item' };
    is('QX-CRIER', [C.crierFactsOf(cs(tally([]))).no_task, C.crierFactsOf(cs(tally([paid]))).no_task], [true, false], 'the board\'s call to a new hero, and to one she paid');
  }

  { // QX-WORDS
    const BL = await imp('src/hunt-view/boss-loss.js'), WJ = await imp('src/shell/windows/work-jobs.js'), DO = await imp('src/shell/windows/inventory/doll.js'), RD = await imp('src/shell/windows/boss-call-pane.js');
    const { t } = await imp('src/render/player-text.js');
    const series = (o) => BL.seriesLine({ fights: 1, fight: 1, won: 0, paidGold: 0, paidStaminaMs: 120000, ...o });
    is('QX-WORDS', [series({}), series({ won: 1 }), series({ fights: 3, fight: 3, won: 2 })], ['Fight lost. Paid 2m of stamina.', 'Fight won. Paid 2m of stamina.', 'Won 2 of 3 fights. Paid 2m of stamina.'], 'a called room\'s fights');
    const lost = (pm, reason = 'fell_back') => BL.lossLine({ hunt: 'millrace_sewer_called', reason, fight: { boss_pm: pm, fired: {} }, role: 'melee_dps' }).split('\n').slice(0, 2).join(' / ');
    is('QX-WORDS', [lost(760), lost(490), lost(170), lost(490, 'boss_time')], ['Lost with the boss at 76% HP / Food eaten: 0', 'Lost with adds alive, boss at 49% HP / Area attacks cast: 0', 'Lost with the boss enraged at 17% HP / Food eaten: 0', 'Time up, adds alive, boss at 49% HP / Area attacks cast: 0'], 'where a called fight was lost');
    is('QX-WORDS', WJ.inputWords({ id: 'meal_b0', face: 'cooked_shrimp', inputs: { shrimp: 1 } }), 'A batch of 146 Cooked Shrimp uses 1 Raw Shrimp', 'a kit\'s inputs');
    is('QX-WORDS', DO.DOLL.find(([s]) => s === 'necklace')[1], 'Necklace', 'the necklace\'s slot');
    is('QX-WORDS', [t('training.to_level', { hours: '1 hour', skill: 'Melee', level: 8 }), t('hunts.plan_is')], ['Melee 8 within 1 hour', '✓ Next Hunt'], 'the training pace and the plan\'s press');
    if (RD.retreatLine() !== 'Retreat: Below 25% Health (Tank 17%)') fails.push('QX-WORDS a boss room\'s tank line reads a part of a percent');
    const NB = readFileSync(join(base, 'src/shell/next-buy.js'), 'utf8');
    if (!NB.includes(".replace(/ \\d$/, '').toLowerCase()")) fails.push('QX-WORDS the next buy names "ring 1", a slot no window shows');
    const css = readFileSync(join(base, 'src/styles/app.css'), 'utf8');
    if (!/input\[type="checkbox"\][^{]*\{[^}]*color-scheme: dark/.test(css)) fails.push('QX-WORDS an unticked box is the browser\'s white');
    const SUM = readFileSync(join(base, 'src/shell/windows/hunt-summary.js'), 'utf8');
    if (!SUM.includes('!(callOfHunt(s.hunt) && !s.kills)')) fails.push('QX-WORDS a called room in Earlier hunts reads "0 kills"');
    is('QX-WORDS', t('summary.again_call', { ground: 'The Sewer' }), 'To fight again, open The Sewer in Hunts and press Call out.', 'a called room\'s way back');
  }
  return fails;
}

const MUTANTS = [
  ['QX-NEED a piece the hero can wear says what it asks', 'src/shell/gear-gate.js', 'return need && need.short ? need.brief : \'\';', "return need ? need.brief : '';"],
  ['QX-NEED a row says what the hero has too', 'src/shell/gear-gate.js', 'return need && need.short ? need.brief', 'return need && need.short ? need.text'],
  ['QX-NEED a rune asks the hero\'s Level', 'src/shell/gear-gate.js', 'return needOf(id, skillsOf(cs), lv ? lv.level : null);', 'return needOf(id, null, lv ? lv.level : null);'],
  ['QX-NEED the Shop\'s Buy row says nothing', 'src/shell/windows/shop.js', "mine: !need && mine ? ', ' + mine : ''", "mine: ''"],
  ['QX-NEED a window\'s rows say nothing', 'src/shell/windows/monster.js', 'withNeed(cs, d.id, bandWord(d.band))', 'bandWord(d.band)'],
  ['QX-REJOIN Rejoin opens the ground last seen', 'src/shell/windows/party-roster.js', "ctx.wm.goTo('hunts', { tab: rejoinOf(partyMembershipOf(ctx.character), h && !h.ended ? h : null) });", "ctx.wm.goTo('hunts', {});"],
  ['QX-REJOIN a member\'s other ground names its leader', 'src/shell/windows/hunts.js', 'if (party && rejoin && rejoin !== hunt) return', 'if (party && party.isLeader && rejoin && rejoin !== hunt) return'],
  ['QX-REJOIN a boss room offers Rejoin', 'src/shell/windows/hunts.js', '(rejoin && !huntRows().some((r) => r.hunt === rejoin) ?', '(false ?'],
  ['QX-END the card\'s line is a toast too', 'src/shell/party-end-lines.js', 'p.id !== q.id || h.huntId !== k.huntId) return \'\';', 'true) return \'\';'],
  ['QX-END the hero on screen toasts its own way home', 'src/shell/party-end-lines.js', "return v ? 'own' : '';", "return '';"],
  ['QX-END a stamina end said first stays', 'src/shell/alerts.js', "&& onCard(account.character(a.slot), account) === 'same' && taken.add(a.id)", '&& false'],
  ['QX-END a line taken back stays in System', 'src/social/chat-store.js', "i >= 0 && gone.size; i--", 'false; i--'],
  ['QX-END a line in System counts on the badge', 'src/shell/alerts.js', 'alerts.filter((a) => a.slot === slot && !a.log).length', 'alerts.filter((a) => a.slot === slot).length'],
  ['QX-WHY an end off screen says no reason', 'src/data/text/summary.js', "ended. {why}'", "ended.'"],
  ['QX-WHY a ground outgrown reads Came home', 'src/shell/party-end-lines.js', "return w === t('party.seat_home') ? endWords(", "return false ? endWords("],
  ['QX-ROOM a winner with no find says nothing', 'src/shell/room-finds.js', "return cur.loot.length ? mates : [t('summary.no_find'", "return true ? mates : [t('summary.no_find'"],
  ['QX-ROOM an older win\'s finds are this one\'s', 'src/shell/room-finds.js', ' && Math.abs(s.at - cur.at) < 60000', ''],
  ['QX-ROOM a lost fight reads no find', 'src/shell/room-finds.js', "cur.reason !== 'boss_felled' || ", ''],
  ['QX-POPUP the popup opens over the card that tells it', 'src/shell/death-popup.js', 'if (!d || told ||', 'if (!d ||'],
  ['QX-POPUP any away card silences a death', 'src/shell/death-popup.js', ' && a.facts.deathSession === d.session)', ')'],
  ['QX-REGEAR no countdown', 'src/shell/needs-you/press.js', "s ? t('away.regear_in', { s })", "false ? t('away.regear_in', { s })"],
  ['QX-REGEAR back out reads coming home', 'src/shell/needs-you/press.js', 'st.home ? [] : heroes', 'heroes'],
  ['QX-CRIER a paid hero is called to the board', 'src/session/crier-facts.js', ' && tally.recent.length === 0', ''],
  ['QX-WORDS one fight counts itself', 'src/hunt-view/boss-loss.js', 'c.fight > 1 ? S.done.other :', 'true ? S.done.other :'],
  ['QX-WORDS the slot is an amulet\'s', 'src/shell/windows/inventory/doll.js', "['necklace', t('satchel.necklace'),", "['necklace', 'Amulet',"],
  ['QX-WORDS a tank falls back at 31.5%', 'src/shell/windows/boss-call-pane.js', 'Math.floor(pm * HOLDER.linePm / 10000)', 'pm * HOLDER.linePm / 10000'],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'a row says what its piece asks, Rejoin opens the party\'s ground, an end is one line, a boss down says who got what, and the pass\'s words read plainly',
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
