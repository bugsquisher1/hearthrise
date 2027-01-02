// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/house-iron.js — THE HOUSE AS THE HOME ITSELF, CUT OPEN (?ui=iron; the owner's approved House, 2026-12-22): its rooms are where
// their upgrades live. The chests stand in the storage room, the dummy upstairs, the Cellar is underground, the Garden and the Hall Works in the yard.
//
// ./house.js fetches this drawing, its words and its sheet the first time the House is drawn under the new interface. It sends nothing: every press
// that buys goes on to the ones that always sent it (./house.js, ./house-dummy.js, ./house-works-body.js), by the same names, with the question each
// already keeps. `sc.view` is what only this drawing keeps: the open room, and the property looked at.
// Every price, level, gate and count is the server's (`home`, `depot`, `training.dummy`, `hall_works`); what a rung or a deed gives is its data row's.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/house.js';
import '../../data/text/late/estate.js';
import { homeOf, chestsOf } from '../../session/home-sections.js';
import { bagOf, bankOf, goldOf, nameOf } from '../../session/item-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { trainingOf } from '../../session/training-sections.js';
import { hallWorksOf } from '../../session/hall-works-sections.js';
import { PROPERTY_TIERS, ROOM_RUNGS, STORAGE_CHESTS } from '../../data/homestead-tiers.js';
import { ROOM_PERKS } from '../../data/perks.js';
import { HALL_WORKS } from '../../data/hall-works.js';
import { say } from '../../data/lang.js';
import { IK } from '../../render/iron-kit.js';
import { attr, cls, markup, text, style, prop } from '../../render/paint.js';
import { dayLeft, gold, whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemName, monsterName } from '../widgets/bits.js';
import { t } from '../../render/player-text.js';
import { showHtml, hideTip } from './item-tip.js';
import { wherePlaces } from '../item-lore.js';
import { dropGroundName } from '../hunt-ground-facts.js';
import { linkHtml, targetOf } from '../goto.js';
import { holderAmong, heldByHtml, fetchHeldBy } from '../held-by.js';
import { skillWord } from '../training-words.js';
import { costLines, stepOf } from './house.js';
import { dummyScratch, unlockBlock } from './house-dummy.js';
import { worksScratch, worksView, actWorks } from './house-works-body.js';
import { buildFrame, paintScene, keepingFocus, saidHtml, afterHtml, actsHtml, iconHtml, askHtml } from './town-iron/frame.js';
import { roomBoxes, drawHome, roomPicture, cottageCanvas } from './town-iron/house-scene.js';
import { pxCss } from './town-iron/strip.js';
import { trophiesOf, wallHtml, paintWall } from './town-iron/trophies.js';
import { headsIn, trophyPicture, trophyMark } from './town-iron/trophy-art.js';

/* the last has a door only once it holds something (./town-iron/trophies.js); the Cellar only while it sells or holds an upgrade (`cellarShown`) */
const ROOMS = Object.freeze(['deed', 'store', 'dummy', 'cellar', 'garden', 'works', 'trophies']);
/* the property each room opens with; the Garden's and the Cellar's are the server's own (`opens`) */
const OPENS = Object.freeze({ deed: 0, store: 0, dummy: 1, cellar: 2, garden: 1, works: 1, trophies: 0 });
const TOP = PROPERTY_TIERS.length - 1;
const WORK_NAMES = Object.freeze(HALL_WORKS.rows.map((r) => r.name));

const viewOf = (sc) => sc.view || (sc.view = { room: 'deed', see: null });
const tierName = (n) => say(PROPERTY_TIERS[n].name);
const roomName = (k) => t('estate.room_' + k);
/* a rung's own name: "The Vault" of "Cellar — The Vault" */
const rungOf = (full) => { const s = String(full || ''), at = s.indexOf(' — '); return at < 0 ? s : s.slice(at + 3); };
const perk = (room, level, key) => (level > 0 ? ((ROOM_PERKS[room] || [])[level - 1] || {})[key] || 0 : 0);
const beds = (level) => perk('garden', level, 'farmPlots');
const lasts = (level) => Math.round(perk('cellar', level, 'buffDuration') * 100);
const change = (a, b) => t('estate.from_to', { from: a, to: b });

/* a held room (homestead-tiers.js HELD_HOME_ROOMS) nobody bought into sells nothing and does nothing: no door, no sign, no line in what a property unlocks */
const cellarShown = (r) => (r && (r.level || !r.held) ? r : null);
const hasDoor = (st, k) => (k === 'cellar' ? !!st.cellar : k === 'trophies' ? st.trophies.length > 0 : true);

/** What the window reads for one paint, the server's. */
function readHouse(cs, /** @type {{ id: string, by: string, kills: number }[]} */ trophies = []) {
  const home = homeOf(cs), chests = chestsOf(cs), tr = trainingOf(cs), w = hallWorksOf(cs), room = (id) => home.rooms.find((r) => r.room === id) || null;
  const cellar = cellarShown(room('cellar')), garden = room('garden');
  return { cs, trophies, top: trophies.length ? trophies[0].id : null, headed: false, home, chests, tr, dummy: tr && tr.dummy, w, cellar, garden, purse: goldOf(cs), bag: bagOf(cs), bank: bankOf(cs),
    need: { ...OPENS, ...(cellar ? { cellar: cellar.opens } : {}), ...(garden ? { garden: garden.opens } : {}) } };
}
const shut = (st, k) => st.home.tier < st.need[k];
const builtChests = (st) => (st.chests ? st.chests.chests.filter((c) => c.built) : []);

/* what a property brings: the rooms it opens, then the rungs that wait on it */
function unlocksOf(st, n) {
  const rooms = ['garden', 'works', 'dummy', 'cellar'].filter((k) => hasDoor(st, k) && st.need[k] === n).map(roomName);
  const rungs = ['garden', 'cellar'].filter((k) => hasDoor(st, k)).flatMap((k) => ROOM_RUNGS[k].filter((r) => r.tier === n).map((r) => rungOf(say(r.name))));
  return rooms.concat(rungs).join(', ');
}

/** The line a purchase answers with: what a property opened, by the server's re-read `home`, or the name of what was built. */
export function boughtWords(cs, offer, label) {
  const st = readHouse(cs), tier = st.home && st.home.tiers.find((x) => x.offer === offer), un = tier ? unlocksOf(st, tier.tier) : '';
  return un ? t('estate.bought_unlocks', { list: un }) : t('estate.bought_item', { name: rungOf(label) });
}

/* ── THE HOME ── */

const plateValue = (st, k) => (k === 'deed' ? t('estate.property_n', { n: st.home.tier + 1, total: TOP + 1 }) : k === 'store' ? (st.chests ? t('estate.slots', { n: whole(st.chests.cap) }) : '')
  : k === 'dummy' ? (st.dummy ? t('estate.skills_of', { n: st.dummy.owned.length, total: st.tr.skills.length }) : '') : k === 'cellar' ? (st.cellar.level ? t('estate.plus_pct', { pct: lasts(st.cellar.level) }) : t('house.room_not_built'))
    : k === 'garden' ? t('estate.plots_more', { count: st.garden ? beds(st.garden.level) : 0 }) : st.w ? t('estate.works_of', { n: st.w.owned, total: st.w.count }) : '');

function platesHtml(st, view, boxes) {
  return Object.entries(boxes).filter(([k]) => hasDoor(st, k)).map(([k, [X, Y, W, H]]) => {
    const name = k === 'deed' ? tierName(st.home.tier) : roomName(k), says = shut(st, k) ? t('estate.lot', { home: tierName(st.need[k]) }) : plateValue(st, k);
    return '<button type="button" class="ti-room' + (shut(st, k) ? ' is-shut' : '') + '" data-hs-act="room" data-id="' + k + '" aria-pressed="' + (view.room === k && k !== 'deed') + '"' + (view.room === k ? ' aria-current="true"' : '') + ' aria-label="' + esc(name + ', ' + says) + '" style="' + pxCss({ left: X * 2, top: Y * 2, width: W * 2, height: H * 2 })
      + '"><span class="ti-board"><b>' + esc(name) + '</b><em>' + esc(says) + '</em></span></button>';
  }).join('');
}

function patchHome(host, ctx, st, view) {
  if (!host.querySelector('.ti-canvas')) host.innerHTML = '<div class="ti-canvas"></div><div class="ti-beds"></div><p class="ti-sign"><small></small><b></b></p>';
  const w = host.clientWidth >> 1, h = host.clientHeight >> 1, tier = view.see === null ? st.home.tier : view.see, preview = tier !== st.home.tier;
  if (!w || !h) return;
  const cs = st.cs, run = st.tr && st.tr.run && st.tr.run.where === 'house' ? st.tr.run : null, state = cs.read('state'), idle = !!state && (!state.active_kind || state.active_kind === 'idle');
  const o = { tier, preview, chests: builtChests(st).length, skills: st.dummy ? st.dummy.owned.length : 0, cellar: st.cellar ? st.cellar.level : 0, garden: st.garden ? st.garden.level : 0,
    trophy: st.headed ? st.top : null, works: st.w && !preview ? st.w.owned : 0, open: { garden: !shut(st, 'garden'), works: !shut(st, 'works') } };
  attr(host, 'data-room', view.room);
  cls(host, 'is-preview', preview);
  prop(host.querySelector('.ti-sign'), 'hidden', !preview);   // the property owned is named beside the picture
  text(host.querySelector('.ti-sign small'), t('estate.preview'));
  text(host.querySelector('.ti-sign b'), tierName(tier));
  markup(host.querySelector('.ti-beds'), preview ? '' : platesHtml(st, view, roomBoxes(tier, w, h)));
  paintScene(ctx.doc, host.querySelector('.ti-canvas'), 'house', JSON.stringify([w, h, o, !!run, idle, cs.slot]), (box) => drawHome(box, ctx.doc, o, { training: run ? cs : null, resting: idle ? cs : null }));
}

/* ── THE COUNTER: the way round the house, the open room, and one offer in the same shape for each ── */

const heldOf = (st, id) => { const n = (rows) => (rows ? (rows.find((r) => r.id === id) || { qty: 0 }).qty : 0); return { bag: n(st.bag), storage: n(st.bank), all: n(st.bag) + n(st.bank) }; };

/* a hero other than the buyer with it in the bag, the most first: 0 / 1 sent a player to hunt for a Seam Jasper a mate had (play review, 2026-12-28) */
const mateWith = (ctx, st, id) => (ctx.peers ? ctx.peers() : []).filter((h) => h !== st.cs).map((h) => ({ name: nameOf(h), n: ((bagOf(h) || []).find((r) => r.id === id) || { qty: 0 }).qty })).sort((a, b) => b.n - a.n).find((h) => h.n > 0);

function matLine(ctx, st, it, short) {
  const mate = short ? mateWith(ctx, st, it.id) : null;
  const place = short ? wherePlaces(it.id)[0] : null, ground = place && place.place && place.place.kind === 'hunt' ? dropGroundName(it.id) : '';
  const from = ground ? t('estate.mat_drops', { place: ground }) : place && place.words;   // one short line, the ground it links to: who drops it is in the item's tooltip
  return '<div class="ti-line ti-mat" data-mat="' + esc(it.id) + '" data-n="' + it.qty + '" data-hs-act="mat">' + iconHtml(ctx.glyphs, it.id) + '<span><b>' + esc(itemName(it.id)) + '</b>' + (mate ? '<small>' + esc(t('estate.mat_mate', { name: mate.name || '', n: whole(mate.n) })) + '</small>' : place ? '<small>' + linkHtml(from, targetOf(place.place)) + '</small>' : '') + '</span>'
    + '<em' + (short ? ' class="is-short"' : '') + '>' + esc(t('estate.held_of', { held: whole(heldOf(st, it.id).all), need: whole(it.qty) })) + '</em></div>';
}
/* the materials still short, each with where it comes from, then what is ready */
function matsHtml(ctx, st, items) {
  const short = items.filter((it) => heldOf(st, it.id).all < it.qty), ready = items.filter((it) => !short.includes(it));
  return (short.length ? IK.sec(t('estate.mats_needed')) + short.map((it) => matLine(ctx, st, it, true)).join('') : '')
    + (ready.length ? IK.sec(t('estate.mats_ready')) + ready.map((it) => matLine(ctx, st, it, false)).join('') : '');
}

/* on a short screen the materials stand under the fold, and nothing said why the press was off (week audit 118): what is short, over it instead of the gold */
function lackHtml(ctx, st, sc, items) {
  const short = items.filter((it) => heldOf(st, it.id).all < it.qty);
  /* a mate in town has enough of one: who, and the press that puts it in Storage, where the build takes it from */
  const mate = holderAmong(ctx, st.cs, short.map((it) => ({ item: it.id, lack: it.qty - heldOf(st, it.id).all })), 'house');
  if (mate) return heldByHtml(mate, sc.pending, 'ti-acts');
  return short.length ? IK.row(t('estate.mats_needed'), short.map((it) => itemName(it.id) + ' ' + t('estate.held_of', { held: whole(heldOf(st, it.id).all), need: whole(it.qty) })).join(', '), { tone: 'loss', cls: 'ti-lack' }) : '';
}

/* one step for sale: `o` { sec, name, side, rows, kind, id, step: { gold, items }, need, verb, off } */
function offer(ctx, st, sc, o) {
  const low = o.need !== undefined && st.home.tier < o.need, can = !low && !o.off && costLines(o.step, st.purse, st.bag, st.bank).afford;
  return {
    pan: IK.sec(o.sec) + '<div class="ti-next"><h3 class="ti-nm">' + esc(o.name) + '</h3>' + (o.side || '') + '</div>' + o.rows.map(([k, v]) => IK.row(k, v)).join('')
      + (low ? IK.row(t('estate.requires'), t('estate.lot_deed', { home: tierName(o.need) }), { tone: 'loss' }) : '') + matsHtml(ctx, st, o.step.items),
    foot: lackHtml(ctx, st, sc, o.step.items) + afterHtml(st.purse, o.step.gold) + actsHtml(IK.btn(t('estate.priced', { action: o.verb, price: gold(o.step.gold) }), { act: 'house-ask', primary: can, off: !can, cls: 'is-wide', attrs: { 'data-kind': o.kind, 'data-id': o.id } })),
  };
}

function deedPanel(ctx, st, view, sc) {
  const own = st.home.tier, n = own + 1, seen = view.see === null ? own : view.see, next = st.home.tiers.find((x) => !x.owned && x.tier === n), garden = st.garden ? beds(st.garden.level) : 0;
  const back = IK.btn(t('estate.return_to', { home: tierName(own) }), { act: 'see', cls: 'is-wide', attrs: { 'data-n': own } });
  if (seen !== own && seen !== n) {
    const row = st.home.tiers.find((x) => x.tier === seen), un = unlocksOf(st, seen);
    return { pan: IK.sec(tierName(seen)) + IK.row(t('estate.farm_plots'), whole(PROPERTY_TIERS[seen].plots)) + (un ? IK.row(t('estate.unlocks'), un) : '')
      + (seen > own ? (row ? IK.row(t('estate.property_price'), gold(row.gold)) : '') + IK.row(t('estate.requires'), t('estate.lot_deed', { home: tierName(seen - 1) })) : IK.row(t('estate.status'), t('estate.upgraded'))), foot: actsHtml(back) };
  }
  if (!next) return { pan: IK.sec(t('estate.sec_property')) + IK.row(t('estate.farm_plots'), whole(PROPERTY_TIERS[own].plots + garden)) + IK.row(t('estate.next_property'), t('estate.fully')), foot: '' };
  const un = unlocksOf(st, n), chest = STORAGE_CHESTS.find((c) => c.tier === n);
  return offer(ctx, st, sc, { sec: t('estate.next_property'), name: next.name, side: IK.btn(t(seen === own ? 'estate.preview' : 'estate.return'), { act: 'see', sel: seen !== own, attrs: { 'data-n': seen === own ? n : own } }),
    rows: [[t('estate.farm_plots'), change(PROPERTY_TIERS[own].plots + garden, PROPERTY_TIERS[n].plots + garden)]].concat(un ? [[t('estate.unlocks'), un]] : [], chest ? [[t('estate.storage_chest'), say(chest.name)]] : []),
    kind: 'home', id: next.offer, step: next, verb: t('estate.upgrade_to', { home: next.name }), off: sc.pending });
}

/* a room of rungs: what it gives now, the rungs built, the next one */
function rungPanel(ctx, st, sc, k, now, gain) {
  const r = st[k], all = ROOM_RUNGS[k], built = r ? all.slice(0, r.level) : [];
  const pan = IK.row(...now), had = built.length ? IK.sec(t('estate.built')) + built.map((x, i) => IK.row(rungOf(say(x.name)), gain.one(i + 1))).join('') : '';
  if (!r) return { pan, foot: '' };
  if (!r.next) return { pan: pan + IK.row(t('estate.next_upgrade'), t(r.level >= r.rungs ? 'estate.fully' : 'estate.none')) + had, foot: '' };
  const o = offer(ctx, st, sc, { sec: t('estate.next_upgrade'), name: rungOf(r.next.name) || t('house.rung_first', { level: r.next.rung }), rows: [gain.row(r.level, r.next.rung)], kind: 'home', id: r.next.offer, step: r.next, need: Math.max(r.next.need, r.opens), verb: t('house.build'), off: sc.pending });
  return { pan: pan + o.pan + had, foot: o.foot };
}

function storePanel(ctx, st, sc) {
  const c = st.chests, open = actsHtml(IK.btn(t('estate.open_storage'), { act: 'storage', cls: 'is-wide' }));
  if (!c) return { pan: IK.row(t('estate.storage_slots'), '–'), foot: open };
  const built = builtChests(st);
  const pan = IK.row(t('estate.storage_slots'), t('estate.of', { n: whole(c.used), total: whole(c.cap) })), had = (built.length ? IK.sec(t('estate.built')) + built.map((x) => IK.row(x.name, t('estate.slots_more', { n: whole(x.stacks) }))).join('') : '');
  if (!c.next) return { pan: pan + IK.row(t('estate.next_upgrade'), t('estate.fully')) + had, foot: open };
  const o = offer(ctx, st, sc, { sec: t('estate.next_upgrade'), name: c.next.name, rows: [[t('estate.storage_slots'), change(whole(c.cap), whole(c.cap + c.next.stacks))]], kind: 'chest', id: c.next.chest, step: c.next, need: c.next.tier,
    verb: t('estate.expand', { n: whole(c.next.stacks) }), off: sc.pending || !c.next.canBuild });
  return { pan: pan + o.pan + had, foot: o.foot + open };
}

function dummyPanel(st, ds) {
  const d = st.dummy;
  if (!d) return { pan: IK.row(t('estate.status'), t(shut(st, 'dummy') ? 'estate.locked' : 'estate.unavailable')) + (shut(st, 'dummy') ? IK.row(t('estate.requires'), t('estate.lot_deed', { home: tierName(1) }), { tone: 'loss' }) : ''), foot: '' };
  const block = unlockBlock(d, st.purse), can = d.nextPrice !== null && !block && !ds.pending, using = st.tr.run && st.tr.run.where === 'house' ? nameOf(st.cs) : d.busy;
  const pan = IK.row(t('estate.training_now'), using || t('estate.none')) + IK.row(t('estate.capacity'), t('estate.capacity_one')) + IK.row(t('estate.hourly_fee'), t('estate.none')) + (d.hasHome ? '' : IK.row(t('estate.requires'), t('estate.lot_deed', { home: tierName(1) }), { tone: 'loss' }))
    + IK.sec(t('estate.combat_skills')) + st.tr.skills.map((k) => '<div class="ti-line ti-skill"><span><b>' + esc(skillWord(k)) + '</b></span>' + (d.owned.includes(k) ? '<em>' + esc(t('estate.unlocked')) + '</em>' : IK.btn(t('controls.unlock'), { act: 'dummy-ask', off: !can, attrs: { 'data-skill': k } })) + '</div>').join('');
  return { pan, foot: d.nextPrice === null ? '' : IK.row(t('estate.unlock_price'), gold(d.nextPrice)) + (d.hasHome ? afterHtml(st.purse, d.nextPrice) : '') };
}

/* the day's builds are counted by the server's day (UTC): the time left of it, once its clock is read */
const againRow = (cs) => { const now = serverNowOf(cs); return Number.isFinite(now) ? IK.row(t('estate.works_again'), dayLeft(now), { tone: 'loss' }) : ''; };

function worksPanel(st, ws) {
  const w = st.w;
  if (!w || !w.open) return { pan: shut(st, 'works') ? IK.row(t('estate.requires'), t('estate.lot_deed', { home: tierName(st.need.works) }), { tone: 'loss' }) : IK.row(t('estate.status'), t('estate.unavailable')), foot: '' };
  const v = worksView(w, WORK_NAMES, st.purse, ws.pending), nx = w.next, full = w.why === 'work_daily_cap';
  const pan = IK.row(t('estate.built'), t('estate.of', { n: w.owned, total: w.count })) + (w.perDay && w.boughtToday !== null ? IK.row(t('estate.built_today'), t('estate.of', { n: w.boughtToday, total: w.perDay }), full ? { tone: 'loss' } : {}) : '')
    + (w.owned ? IK.sec(t('estate.built')) + '<p class="ti-note">' + esc(WORK_NAMES.slice(0, w.owned).map((n) => say(n)).join(', ')) + '</p>' : '')
    + (nx ? IK.sec(t('estate.next_work')) + '<div class="ti-next"><h3 class="ti-nm">' + esc(say(WORK_NAMES[nx.work] || '')) + '</h3></div>' + IK.row(t('estate.price_from'), t('estate.top_level')) + (full ? againRow(st.cs) : '') : IK.row(t('estate.next_work'), t('estate.all_built')))
    + (w.rule === null ? '' : '<div class="ti-line ti-skill"><span data-hs-act="ruletip"><b>' + esc(t('estate.auto_build')) + '</b></span>' + IK.btn(t(w.rule ? 'house.works_rule_on' : 'house.works_rule_off'), { act: 'works-rule', off: ws.pending, attrs: { 'aria-pressed': String(w.rule), 'aria-label': t('estate.auto_build') } }) + '</div>');
  return { pan, foot: nx ? afterHtml(st.purse, nx.price) + actsHtml(IK.btn(t('estate.priced', { action: t('house.build'), price: gold(nx.price) }), { act: 'works-ask', primary: v.canBuy, off: !v.canBuy, cls: 'is-wide' })) : '' };
}

/* THE QUESTION, with the full price, before anything is paid: the house's own, the dummy's or the works', each at the price it was asked at */
const fromWords = (st, it) => { const bag = Math.min(heldOf(st, it.id).bag, it.qty), rest = it.qty - bag; return !st.bag || !st.bank ? whole(it.qty) : !rest ? t('estate.from_inventory') : !bag ? t('estate.from_store') : t('estate.from_both', { bag: whole(bag), storage: whole(rest) }); };
function askOf(st, sc, ds, ws) {
  const after = (price) => [t('estate.gold_after'), gold(Math.max(0, (st.purse || 0) - price))];
  if (sc.ask) {
    const step = stepOf(st.home, st.chests, sc.ask), chest = sc.ask.kind === 'chest', deed = st.home.tiers.find((x) => x.offer === sc.ask.id);
    if (!step || step.gold !== sc.ask.gold) sc.ask = null;
    else return askHtml({ q: t(chest ? 'estate.ask_expand' : deed ? 'estate.ask_deed' : 'estate.ask_build', { name: deed || chest ? step.label : rungOf(roomStep(st, sc.ask.id)), price: gold(step.gold) }), yes: t(chest ? 'estate.expand_yes' : deed ? 'estate.upgrade' : 'house.build'), act: 'house-yes', no: 'house-no',
      rows: step.items.map((it) => [t('estate.mat_n', { item: itemName(it.id), n: whole(it.qty) }), fromWords(st, it)]).concat([after(step.gold)]) }, sc.pending);
  }
  if (ds.ask && st.dummy && (st.dummy.owned.includes(ds.ask.skill) || ds.ask.price !== st.dummy.nextPrice)) ds.ask = null;
  if (ds.ask) return askHtml({ q: t('estate.ask_skill', { skill: skillWord(ds.ask.skill), price: gold(ds.ask.price) }), yes: t('controls.unlock'), act: 'dummy-yes', no: 'dummy-no', rows: [[t('estate.hourly_fee'), t('estate.none')], after(ds.ask.price)] }, ds.pending);
  if (ws.ask && !(st.w && st.w.next && st.w.next.work === ws.ask.work && st.w.next.price === ws.ask.price)) ws.ask = null;
  if (ws.ask) return askHtml({ q: t('estate.ask_build', { name: say(WORK_NAMES[ws.ask.work] || ''), price: gold(ws.ask.price) }), yes: t('house.build'), act: 'works-yes', no: 'works-no', rows: [[t('estate.effect'), t('estate.looks_only')], after(ws.ask.price)] }, ws.pending);
  return '';
}
const roomStep = (st, id) => { const r = st.home.rooms.find((x) => x.next && x.next.offer === id); return r ? r.next.name || t('house.rung_first', { level: r.next.rung }) : ''; };

function panelOf(ctx, st, view, sc, ds, ws) {
  if (view.room === 'store') return storePanel(ctx, st, sc);
  if (view.room === 'dummy') return dummyPanel(st, ds);
  if (view.room === 'works') return worksPanel(st, ws);
  if (view.room === 'trophies') return { pan: wallHtml(st.trophies), foot: '' };
  if (view.room === 'garden') return rungPanel(ctx, st, sc, 'garden', [t('estate.farm_plots'), whole(PROPERTY_TIERS[st.home.tier].plots + (st.garden ? beds(st.garden.level) : 0))],
    { one: (n) => t('estate.plots_more', { count: beds(n) - beds(n - 1) }), row: (a, b) => [t('estate.farm_plots'), change(PROPERTY_TIERS[st.home.tier].plots + beds(a), PROPERTY_TIERS[st.home.tier].plots + beds(b))] });
  if (view.room === 'cellar') return rungPanel(ctx, st, sc, 'cellar', [t('estate.food_lasts'), t('estate.plus_pct', { pct: lasts(st.cellar.level) })],
    { one: (n) => t('estate.plus_pct', { pct: lasts(n) }), row: (a, b) => [t('estate.food_lasts'), change(t('estate.plus_pct', { pct: lasts(a) }), t('estate.plus_pct', { pct: lasts(b) }))] });
  return deedPanel(ctx, st, view, sc);
}

const DOORS = () => '<div class="ti-doors" role="group" aria-label="' + esc(t('house.rooms_head')) + '">' + ROOMS.map((k) => '<button type="button" class="ti-door" data-hs-act="room" data-id="' + k + '" aria-label="' + esc(roomName(k)) + '"><i></i></button>').join('') + '</div>';
const HEAD = '<div class="ti-head"><i class="ti-pic"></i><span><small></small><b></b><small></small></span><div class="ti-step" hidden></div></div>';

/* a picture that is a cell of the shipped homes' strip, or the Cottage drawn as it stands in the scene */
function patchPicture(ctx, node, key, w, h, tier, top) {
  const strip = key === 'deed' && tier > 0;
  cls(node, 'is-home', strip);
  style(node, '--hw-tier', strip ? String(tier) : null);
  paintScene(ctx.doc, node, 'house', key + (key === 'deed' ? tier : key === 'trophies' ? top : ''), (box) => box.replaceChildren(...(strip ? [] : [key === 'deed' ? cottageCanvas() : key === 'trophies' ? h > 22 ? trophyPicture(top, h - 1, h) : trophyMark(top, h) : roomPicture(key, w, h)])));
}

function patchHead(root, ctx, st, view) {
  const top = root.querySelector('.ti-head'), k = view.room, seen = k === 'deed' && view.see !== null ? view.see : st.home.tier, [a, b] = top.querySelectorAll('small');
  for (const d of root.querySelectorAll('.ti-door')) {
    const id = d.getAttribute('data-id');
    attr(d, 'aria-pressed', String(id === k)); cls(d, 'is-shut', shut(st, id));
    prop(d, 'hidden', !hasDoor(st, id));
    if (id !== 'trophies' || st.headed) patchPicture(ctx, d.querySelector('i'), id, 27, 22, st.home.tier, st.top);
  }
  cls(top, 'is-deed', k === 'deed');
  patchPicture(ctx, top.querySelector('.ti-pic'), k, 48, 46, seen, st.top);
  text(a, k === 'deed' && seen !== st.home.tier ? t('estate.preview') : ''); prop(a, 'hidden', k !== 'deed' || seen === st.home.tier);   // the sign on the picture says which is the Current Property
  text(top.querySelector('b'), k === 'deed' ? tierName(seen) : roomName(k));
  text(b, k === 'deed' ? t('estate.property_n', { n: seen + 1, total: TOP + 1 }) : t('estate.about_' + k));
  const step = top.querySelector('.ti-step');
  prop(step, 'hidden', k !== 'deed');
  markup(step, [[-1, '‹', 'estate.see_before'], [1, '›', 'estate.see_after']].map(([d, sign, aria]) => IK.btn(sign, { act: 'see', off: seen + d < 0 || seen + d > TOP, attrs: { 'data-n': seen + d, 'aria-label': t(aria) } })).join(''));
}

/** Draw the House into its root. `sc` is ./house.js's scratch: the question asked, whether a press is out, its answer. */
export function patchIron(root, ctx, sc, repaint) {
  if (!root.querySelector('.ti-scene')) { buildFrame(root, repaint); root.querySelector('.ti-counter').insertAdjacentHTML('afterbegin', DOORS() + HEAD); }
  const st = readHouse(ctx.character, trophiesOf(ctx, repaint)), view = viewOf(sc), ds = dummyScratch(st.cs), ws = worksScratch(st.cs), want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('house') : null;
  if (ROOMS.includes(want)) { view.room = want; view.see = null; }
  if (!hasDoor(st, view.room)) view.room = 'deed';
  st.headed = !!st.top && headsIn(ctx.doc, (view.room === 'trophies' ? st.trophies : st.trophies.slice(0, 1)).map((o) => o.id), repaint);
  cls(root, 'is-pending', sc.pending || ds.pending || ws.pending);
  keepingFocus(root, () => {
    patchHome(root.querySelector('.ti-scene'), ctx, st, view);
    patchHead(root, ctx, st, view);
    const pan = root.querySelector('.ti-pan'), side = panelOf(ctx, st, view, sc, ds, ws), ask = askOf(st, sc, ds, ws), where = view.room + view.see;
    markup(pan, side.pan);
    if (view.room === 'trophies' && st.headed) paintWall(pan, JSON.stringify(st.trophies));
    if (pan.getAttribute('data-at') !== where) { attr(pan, 'data-at', where); pan.scrollTop = 0; }
    markup(root.querySelector('.ti-foot'), ask + saidHtml(sc.msg || ds.msg || ws.msg) + (ask ? '' : side.foot));
  });
}

const tip = (head, rows, foot = '') => IK.tip(head, rows.map(([k, v]) => IK.row(k, v)).join(''), foot);
function tipOf(st, action, el) {
  if (action === 'mat') {
    const id = el.getAttribute('data-mat'), h = heldOf(st, id), from = wherePlaces(id).map((p) => p.words);
    return tip({ name: itemName(id), sub: t('estate.material') }, [[t('estate.in_inventory'), whole(h.bag)], [t('estate.in_storage'), whole(h.storage)], [t('estate.required'), whole(Number(el.getAttribute('data-n')))]].concat(from.map((w) => [t('estate.source'), w])));
  }
  if (action === 'trophy') { const o = st.trophies.find((x) => x.id === el.getAttribute('data-id')); return o ? tip({ name: monsterName(o.id), sub: '' }, [[t('estate.hero'), o.by], [t('estate.kills'), whole(o.kills)]]) : ''; }
  if (action === 'ruletip') return tip({ name: t('estate.auto_build'), sub: roomName('works') }, [], esc(t('estate.auto_build_does')));
  const k = el.getAttribute('data-id');
  if (k === 'deed') return tip({ name: roomName(k), sub: '' }, [[t('estate.property_now'), tierName(st.home.tier)]]);
  if (k === 'trophies') return tip({ name: roomName(k), sub: t('estate.about_' + k) }, []);
  return tip({ name: roomName(k), sub: t('estate.about_' + k) }, shut(st, k) ? [[t('estate.requires'), t('estate.lot_deed', { home: tierName(st.need[k]) })]] : [[t('estate.status'), t('estate.unlocked')]]);
}

/** A press this drawing answers itself: true when it did, else ./house.js's own act has it. */
export function actIron(ctx, sc, action, ev, el, repaint) {
  const cs = ctx.character, view = viewOf(sc);
  if (ev.type === 'mouseover') {
    if (homeOf(cs) && (['mat', 'ruletip', 'trophy'].includes(action) || el.classList.contains('ti-door'))) showHtml(ctx.doc, el, action + (el.getAttribute('data-mat') || el.getAttribute('data-id') || ''), () => tipOf(readHouse(cs, trophiesOf(ctx, repaint)), action, el));
    return true;
  }
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return true; }
  if (ev.type !== 'click' || !homeOf(cs)) return true;
  if (action === 'mat' || action === 'ruletip' || action === 'trophy') return true;
  if (action === 'storage') { ctx.wm.goTo('storage', {}); return true; }
  const ds = dummyScratch(cs), ws = worksScratch(cs);
  if (action === 'room' || action === 'see') {
    if (action === 'room') { view.room = el.getAttribute('data-id'); view.see = null; } else { const n = Number(el.getAttribute('data-n')); view.see = n === homeOf(cs).tier || !PROPERTY_TIERS[n] ? null : n; }
    for (const s of [sc, ds, ws]) if (!s.pending) { s.ask = null; s.msg = ''; }
    repaint();
    return true;
  }
  /* one line answers every press here, so a new one takes the last answer down */
  for (const s of [sc, ds, ws]) if (!s.pending) s.msg = '';
  if (action === 'held-fetch') { fetchHeldBy(ctx, cs, sc, el, repaint); return true; }
  return action.startsWith('works-') ? actWorks(ctx, action, repaint) : false;
}
