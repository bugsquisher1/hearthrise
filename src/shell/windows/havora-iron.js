// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/havora-iron.js — THE GREAT HEARTH'S OTHER PLACES (?ui=iron; the owner's approved Havora, 2026-12-22): red pennants over the counter,
// and each opens a real place in the square: the Great Hearth, the Tavern with its front wall taken away, the lot where the Weighhouse Hall goes up.
// The fire itself is ./hearth.js under the first pennant (./town-iron/pennants.js); the Hearth Chest under the second is the Tower's own page (./tower-iron/chest.js).
//
// ./havora/index.js fetches this drawing, its words and its sheet the first time Havora is drawn under the new interface. It sends nothing of its own:
// the reads, the presses that buy, and the question each asks first stay in ./havora/index.js and ./havora/works.js, by the same names.
// Every price, count, name, stage and second is the server's. A flame's seconds are counted from the `now_ms` it answered with, so no clock here says
// when one starts. What a server doesn't send yet (offerings, rounds, the day the Hall was finished, a round's bonus) is left out, never guessed.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/estate.js';
import { goldOf } from '../../session/item-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { towerOf } from '../../session/tower-sections.js';
import { fireOf } from '../../session/live-event-sections.js';
import { SHOW_FLAMES, SINK_RULES } from '../../data/gold-sinks.js';
import { HEARTHRISE_FIRE } from '../../data/hearthrise.js';
import { NAMED_FUELS } from '../../data/hearth.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { TOWN_WORKS } from '../../data/town-works.js';
import { IK } from '../../render/iron-kit.js';
import { attr, cls, markup, text, prop } from '../../render/paint.js';
import { gold, whole, clock, dayLeft, localDay } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemName } from '../widgets/bits.js';
import { t } from '../../render/player-text.js';
import { showHtml, hideTip } from './item-tip.js';
import { wherePlaces } from '../item-lore.js';
import { askUp, askStands, dropAsk } from '../armed-ask.js';
import { pickedOf } from './havora/index.js';
import { worksScratch, giftRoom, actWorks } from './havora/works.js';
import { buildFrame, paintScene, keepingFocus, saidHtml, afterHtml, actsHtml, askHtml } from './town-iron/frame.js';
import { drawFor } from './town-iron/brush.js';
import { hangPennants, patchPennants, pressPennant } from './town-iron/pennants.js';
import { drawHearth, drawHall, bowl, flamePip, crest, corner, tankardSign } from './town-iron/havora-scene.js';
import { drawTavern, signsAt } from './town-iron/tavern-scene.js';
import { outHunting } from '../training-words.js';
import { bodyLoader } from '../body-loader.js';
import { flameOf } from '../../session/flame-sections.js';

const CHEST = bodyLoader(new URL('./tower-iron/chest.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');
/* the Hearth Chest's own scratch: what is picked there, and what the last one held */
const CHESTS = new WeakMap();
const chestOf = (cs) => { let c = CHESTS.get(cs); if (!c) { c = { key: null, pending: false, msg: '', result: null }; CHESTS.set(cs, c); } return c; };
const { powder: POWDERS, round: ROUNDS } = SINK_RULES;

/* ── WHAT BURNS AND WHO BOUGHT IT, at the server's own moment ── */
const nowOf = (ctx, sc) => (sc.sinks && sc.sinks.nowMs !== null ? sc.sinks.nowMs + Math.max(0, ctx.now() - sc.readAt) : serverNowOf(ctx.character) || Date.now());
const isPowder = (id) => Object.prototype.hasOwnProperty.call(SHOW_FLAMES, id);
/** What a flame is called: a powder's own ("Crimson Flame"), a rare fuel's by the fuel ("Queen's Comb"). */
const flameName = (f) => (isPowder(f.flame) ? t('estate.flame_' + f.flame) : f.item ? itemName(f.item) : t('estate.flame_rare'));
const lasting = (r, now) => r.fromMs <= now && now < r.untilMs;
/** The Hearth at `now`: { burning, waits (soonest first), recent (newest first) }, or null while the server sends no offerings. Pure. */
export function hearthAt(s, now) {
  if (!s || !s.offerings) return null;
  const all = s.offerings.recent.concat(s.offerings.queued), begun = all.filter((f) => f.fromMs <= now).sort((a, b) => b.fromMs - a.fromMs);
  return { burning: begun.find((f) => lasting(f, now)) || null, waits: all.filter((f) => f.fromMs > now).sort((a, b) => a.fromMs - b.fromMs), recent: begun.slice(0, 4) };
}
/** When the next powder bought would burn: 0 for at once. Pure. */
export function nextFlameMs(s, now) {
  const ends = (s.offerings ? s.offerings.recent.concat(s.offerings.queued) : []).concat(s.mine && s.mine.untilMs !== null ? [s.mine] : []).map((f) => f.untilMs);
  return Math.max(0, ...ends.map((e) => e - now), s.offerings ? 0 : s.powder.bookedS * 1000);
}
/** The round whose fireworks are up, or null. Pure. */
export const roundAt = (s, now) => (s && s.rounds ? s.rounds.find((r) => lasting(r, now)) || null : null);
/** The day's rounds as three cards: bought, the server's price for the next, and the rungs after it only while the catalogue agrees with the server. Pure. */
export function roundCards(q) {
  const agrees = q.price !== null && ROUNDS.prices[q.n] === q.price;
  return ROUNDS.prices.map((p, i) => ({ done: i < q.n, next: i === q.n && q.price !== null, price: i < q.n ? null : i === q.n ? q.price : agrees ? p : null }));
}

const agoWords = (at, now) => { const m = Math.max(0, Math.floor((now - at) / 60000)); return m < 1 ? t('estate.ago_now') : m < 60 ? t('estate.ago_m', { n: m }) : m < 1440 ? t('estate.ago_h', { n: Math.floor(m / 60) }) : t('estate.ago_d', { n: Math.floor(m / 1440) }); };
const span = (ms) => { const h = Math.floor(ms / 3600000); return h >= 24 ? t('estate.span_dh', { d: Math.floor(h / 24), h: h % 24 }) : t('estate.span_hm', { h, m: Math.floor(ms / 60000) % 60 }); };
/* A MOMENT COUNTED DOWN IN PLACE: the mark stands in the markup, its seconds are written on every tick, so a panel is not drawn again each second */
/* a tick past 99 seconds reads as a clock */
const LONG = Object.freeze({ 'estate.in_s': 'estate.in_s_long', 'estate.left_s': 'estate.left_s_long' });
const tick = (at, words) => '<span class="ti-tick" data-at="' + at + '" data-words="' + words + '"></span>';
function patchTicks(root, now) {
  for (const el of root.querySelectorAll('.ti-tick')) {
    const s = Math.max(0, Math.ceil((Number(el.getAttribute('data-at')) - now) / 1000));
    text(el, s < 100 ? t(el.getAttribute('data-words'), { s: whole(s) }) : t(LONG[el.getAttribute('data-words')], { time: clock(s * 1000).replace(/^00:/, '') }));
  }
}
const dot = (flame) => '<i class="ti-dot" data-flame="' + esc(flame) + '"></i>';
const none = (list) => (list.length ? '' : IK.row(t('estate.none'), ''));
const fact = (id, value, o) => IK.row(t(id), value, o);
const desc = (words) => '<p class="ti-note">' + esc(words) + '</p>';
const head = (name) => '<h3 class="ti-nm">' + esc(name) + '</h3>';

/* ── THE FOOT EVERY SHOW IS BOUGHT FROM: the purse, what it leaves, and the press; while its question stands (index.js paysFirst), the question
   with Cancel and the press by name, never "Sure?" on the same button (town review 2026-12-23: a double press spent 5,000 gp) ── */
function buyFoot(cs, sc, what, price, { words, ask, yes }) {
  const purse = goldOf(cs), out = outHunting(cs), short = price !== null && purse !== null && price > purse;
  const row = price === null ? '' : out ? fact('estate.status', t('estate.in_town'), { tone: 'loss' }) : afterHtml(purse, price);
  const off = !sc.sinks || sc.pending || price === null || out || short;
  if (!off && askStands(sc, what + price)) return { ask: true, foot: askHtml({ q: t(ask, { flame: words.flame, price: gold(price) }), act: what, no: 'pay-no', yes: t(yes), rows: purse === null ? [] : [[t('estate.gold_after'), gold(purse - price)]] }, sc.pending) };
  return { foot: row + actsHtml(IK.btn(!sc.sinks ? t('estate.loading') : price === null ? t('estate.limit_reached') : t('estate.priced', { action: words.press, price: gold(price) }), { act: what, off, primary: !off, cls: 'is-wide' })) };
}
/** What the line says of a flame or a round: while it is asked for, and once it is paid (index.js, in place of the live window's words). */
export const PAID = Object.freeze({
  powder: { busy: () => t('estate.kindling'), done: (r, show) => t(r.behind ? 'estate.flame_queued' : 'estate.flame_bought', { flame: t('estate.flame_' + show), price: gold(r.price) }) },
  round: { busy: () => t('estate.buying_round'), done: (r) => t('estate.round_bought', { price: gold(r.price) }) },
});

/* ── THE GREAT HEARTH ── */
function hearthrise(cs, now) {
  const f = fireOf(cs);
  if (!f) return '';
  const pct = (pm) => t('estate.plus_pct', { pct: whole(Math.round((pm - 1000) / 10)) });
  return IK.sec(t('estate.hearthrise')) + '<div class="ti-pips" data-hs-act="firetip" data-lit="' + f.marks + '">' + Array.from({ length: f.of }, (_, i) => '<i class="' + (i < f.marks ? 'is-lit' : '') + '"></i>').join('')
    + '<span>' + esc(t('estate.fire_does')) + '</span></div>'
    + (f.lit ? fact('estate.bonus_active', pct(f.lit.pm), { tone: 'gain' }) + fact('estate.time_left', span(Math.max(0, f.lit.endsMs - now))) : '')
    + fact('estate.bonus_now', pct(f.pm)) + (f.need === null ? '' : fact('estate.bonus_next', pct(f.pm + HEARTHRISE_FIRE.stepPm)) + fact('estate.fuel_required', whole(f.need), { cls: 'is-hint', attrs: { 'data-hs-act': 'fueltip' } }))
    + (f.next ? fact('estate.fire_next', f.next.startsMs > now ? span(f.next.startsMs - now) : t('estate.ago_now')) : '');
}
function hearthSide(ctx, sc, now) {
  const cs = ctx.character, s = sc.sinks, q = s && s.powder, at = hearthAt(s, now), picked = pickedOf(sc), short = sc.short;
  const mine = s && s.mine && s.mine.fromMs !== null && s.mine.fromMs > now ? s.mine : null, wait = s ? nextFlameMs(s, now) : 0;
  const flame = t('estate.flame_' + picked), foot = buyFoot(cs, sc, 'powder', q ? q.price : null, { words: { flame, press: t('estate.kindle', { flame }) }, ask: 'estate.ask_kindle', yes: 'estate.kindle_yes' });
  return { ...foot, pan: head(t('estate.great_hearth')) + desc(t('estate.hearth_does', { s: whole(POWDERS.seconds) }))
    + '<div class="ti-pows" role="radiogroup" aria-label="' + esc(t('town.which_powder')) + '">' + POWDERS.offers.map((id) => '<button type="button" role="radio" class="ti-pow" data-hs-act="pick" data-show="' + id + '" aria-checked="' + (id === picked) + '"' + (sc.pending ? ' disabled' : '')
      + '><i></i><b>' + esc(SHOW_FLAMES[id].label) + '</b><small>' + esc(t('estate.flame_' + id)) + '</small></button>').join('') + '</div>'
    + (mine ? '<div class="ti-paid" data-flame="' + esc(mine.show) + '"><b>' + esc(t('estate.yours_begins')) + '</b><em>' + tick(mine.fromMs, 'estate.in_s') + '</em><small>' + dot(mine.show) + esc(t('estate.flame_' + mine.show)) + '</small><small class="is-paid">' + esc(t('estate.paid')) + '</small></div>' : '')
    + (q && q.price !== null ? fact('estate.flame_free', wait > 0 ? tick(now + wait - (now + wait) % 1000, 'estate.in_s') : esc(t('estate.at_once')), { html: true }) : '')
    + (q && q.perDay !== null ? fact('estate.powders_today', t('estate.of', { n: whole(q.n), total: whole(q.perDay) })) : '')
    + hearthrise(cs, now)
    + (at ? IK.sec(t('estate.recent_offerings')) + none(at.recent) + at.recent.slice(0, short ? 2 : 4).map((f) => IK.row(f.by || t('estate.someone'), dot(f.flame) + esc(flameName(f)) + ' <small>' + esc(lasting(f, now) ? t('estate.ago_now') : agoWords(f.untilMs, now)) + '</small>', { html: true })).join('') : '') };
}
function patchHearthScene(scene, ctx, sc, now, w, h) {
  const at = hearthAt(sc.sinks, now), b = at && at.burning, was = sc.fire, key = b ? b.flame + b.fromMs : '';
  sc.fire = key;
  const flare = !!b && was !== undefined && was !== key;
  markup(scene.querySelector('.ti-over'), (towerOf(ctx.character) ? IK.btn(t('estate.tower'), { act: 'tower', cls: 'ti-corner' }) : '')
    + (at ? '<div class="ti-firesign"' + (b ? ' data-flame="' + esc(b.flame) + '"' : '') + '><b>' + esc(b ? flameName(b) : t('estate.hearthfire')) + '</b><span>' + esc(b ? (b.by ? t('estate.kindled_by', { name: b.by }) : t('estate.kindled')) : t('estate.no_powder')) + '</span>'
      + (b ? '<em>' + tick(b.untilMs, 'estate.left_s') + '</em>' : '') + '</div>' : ''));
  const flame = b ? (isPowder(b.flame) ? b.flame : String(b.flame).replace(/^hearth_fire_/, '')) : null;
  paintScene(ctx.doc, scene.querySelector('.ti-canvas'), 'havora', JSON.stringify(['hearth', w, h, key]), (box) => drawHearth(box, flame, flare));
}

/* ── THE TAVERN ── */
function tavernSide(ctx, sc, now) {
  const s = sc.sinks, q = s && s.round, up = roundAt(s, now), b = s && s.bonus, foot = buyFoot(ctx.character, sc, 'round', q ? q.price : null, { words: { press: t('estate.buy_round') }, ask: 'estate.ask_round', yes: 'estate.buy_round' });
  const left = b ? Math.max(0, b.leftMs - (now - (s.nowMs === null ? now : s.nowMs))) : 0;
  return { ...foot, pan: head(t('estate.tankard')) + desc(t(b ? 'estate.round_does_bonus' : 'estate.round_does', { s: whole(ROUNDS.seconds) }))
    + (b ? IK.sec(t('estate.party_bonus')) + fact('estate.damage_dealt', t('estate.plus_pct', { pct: whole(Math.round((b.pm - 1000) / 10)) }), left ? { tone: 'gain' } : {}) + fact('estate.time_left', left ? span(left) : t('estate.not_active')) : '')
    + IK.sec(t('estate.rounds')) + (up ? fact('estate.fireworks', tick(up.untilMs, 'estate.left_s'), { html: true }) : '')
    + (q && q.perDay !== null ? fact('estate.rounds_today', t('estate.of', { n: whole(q.n), total: whole(q.perDay) })) : '') + (q ? fact('estate.resets_in', dayLeft(now)) : '')
    + (q ? '<div class="ti-cards">' + roundCards(q).map((c, i) => '<div class="' + (c.done ? 'is-done' : c.next ? 'is-next' : '') + '"><small>' + esc(t('estate.round_' + (i + 1))) + '</small><b>' + esc(c.done ? t('estate.bought') : c.price === null ? '–' : gold(c.price)) + '</b>'
      + (b && b.hours[i] ? '<small>' + esc(t('estate.plus_hours', { n: whole(b.hours[i]) })) + '</small>' : '') + '</div>').join('') + '</div>' : '')
    + (s && s.rounds ? IK.sec(t('estate.recent_rounds')) + none(s.rounds) + s.rounds.filter((r) => r.fromMs <= now).slice(0, 4).map((r) => IK.row(r.by || t('estate.someone'), lasting(r, now) ? t('estate.ago_now') : agoWords(r.untilMs, now), lasting(r, now) ? { tone: 'gain' } : {})).join('') : '') };
}
/* THE OWNER BEHIND HER BAR, over the counter as Bess stands over the Shop's: a line as the tab opens, the next with each press on her. Display only.
   Her lines are the World's (folk.js), named again here: importing that file would put one more module on the town's first load (SITE-10). TI-10 holds the two together. */
const KEEPER_SAYS = ['people.say_tavern_keeper_1', 'people.say_tavern_keeper_2', 'people.say_tavern_keeper_3', 'people.say_tavern_keeper_4'];
let said = -1;   // the line she says now; each visit starts on the next
function patchKeeper(root, opened, on) {
  const top = root.querySelector('.ti-top');
  cls(top, 'is-on', on);
  if (on && (opened || said < 0)) said = (said + 1) % KEEPER_SAYS.length;
  markup(top, on ? '<button type="button" class="ti-owner" data-hs-act="owner"><span class="ti-owner-name"><b>' + esc(t('people.tavern_keeper')) + '</b><small>' + esc(t('people.tavern_keeper_role')) + '</small></span><span class="ti-owner-say">' + esc(t(KEEPER_SAYS[Math.max(0, said)])) + '</span></button>' : '');
}
function patchTavernScene(scene, ctx, sc, now, w, h) {
  const up = roundAt(sc.sinks, now), at = signsAt(h);
  markup(scene.querySelector('.ti-over'), '<div class="ti-tavernsign" style="top:' + at.name + 'px"><i></i><b>' + esc(t('estate.tankard')) + '</b></div>'
    + (up ? '<div class="ti-roundsign" style="top:' + at.round + 'px"><b>' + esc(up.by ? t('estate.drinks_on', { name: up.by }) : t('estate.drinks')) + '</b><span>' + esc(t('estate.drinks_for')) + '</span></div>' : ''));
  paintScene(ctx.doc, scene.querySelector('.ti-canvas'), 'havora', JSON.stringify(['round', w, h, !!up]), (box) => drawTavern(box, ctx.doc, !!up));
}

/* ── TOWN PROJECTS ── */
const rowOf = (w) => TOWN_WORKS[w ? w.project : 'weighhouse'] || TOWN_WORKS.weighhouse;
const stageName = (row, i) => (row === TOWN_WORKS.weighhouse ? t('estate.stage_' + i) : row.stages[i].label);
const typedOf = (ws) => Number(String(ws.typed || '').replace(/\D/g, '')) || 0;
/** The plaque adds up to Total Raised: the named givers, this account once wherever it ranks, then everyone else together. Pure. */
export function plaqueAll(w) {
  const mine = w.plaque.some((r) => r.mine), own = !mine && w.gold > 0 ? { place: w.place, gold: w.gold } : null;
  return { rows: w.plaque, own, rest: Math.max(0, w.total - w.plaque.reduce((n, r) => n + r.gold, 0) - (own ? own.gold : 0)) };
}
function plaqueHtml(w) {
  const { rows, own, rest } = plaqueAll(w), half = Math.ceil(rows.length / 2);
  if (!rows.length && !own) return '';
  const line = (place, name, amount, c, area) => '<li class="' + c + '"' + (area ? ' style="grid-area:' + area + '"' : '') + '><i>' + esc(place) + '</i><b>' + esc(name) + '</b><em>' + esc(whole(amount)) + '</em></li>';
  return '<div class="ti-brass"><u></u><u></u><u></u><u></u><h4><i></i>' + esc(t(w.finished ? 'estate.raised_by' : 'estate.contributors')) + '</h4><ol>'
    + rows.map((r, i) => line(whole(r.place), r.name, r.gold, r.mine ? 'is-mine' : '', (i % half) + 1 + '/' + (i < half ? 1 : 2))).join('')
    + (own ? line(own.place === null ? '–' : whole(own.place), t('town.you'), own.gold, 'is-mine is-own') : '') + (rest ? line('', t('estate.others'), rest, 'is-rest') : '') + '</ol></div>';
}
const leastOf = (w) => Math.min(w.minGift || 1, w.left || 1);
function worksSide(ctx, sc, ws) {
  const w = ws.works, row = rowOf(w), purse = goldOf(ctx.character), hall = row === TOWN_WORKS.weighhouse;
  if (!w) return { pan: head(row.name) + desc(t('estate.loading')), foot: '' };
  const next = w.stage + 1, last = next === row.stages.length - 1, room = giftRoom(w, purse);
  const pan = head(row.name) + desc(hall ? t(w.finished ? 'estate.hall_stands' : 'estate.hall_will') : w.finished ? row.aboutDone : row.about)
    + fact('estate.total_raised', t('estate.total_of', { n: whole(w.total), goal: gold(w.goal) }))
    + (w.finished ? (w.finishedMs === null ? '' : fact('estate.completed', localDay(w.finishedMs))) : Number.isInteger(w.stageAt[next]) ? fact('estate.milestone', t('estate.to_stage', { gold: gold(w.stageAt[next] - w.total), stage: last ? t('estate.completion') : stageName(row, next) })) : '')
    + '<p class="ti-note is-one">' + esc(t('estate.no_bonus')) + '</p>'
    + IK.sec(t('estate.contribution')) + fact('estate.donated', w.gold ? gold(w.gold) : t('estate.none')) + fact('estate.rank', w.place === null ? t('estate.unranked') : whole(w.place))
    + (w.finished || w.perDay === null ? '' : fact('estate.daily_left', t('estate.total_of', { n: whole(w.leftToday), goal: gold(w.perDay) }))) + plaqueHtml(w);
  if (w.finished) return { pan, foot: '' };
  if (askUp(ws)) return { pan, ask: true, foot: askHtml({ q: t('estate.ask_give', { gold: gold(ws.given), place: row.name.replace(/^The /, 'the ') }), act: 'works-typed', no: 'works-no', yes: t('estate.donate_n', { gold: gold(ws.given) }),
    rows: [[t('estate.donate_after'), gold(Math.max(0, (purse || 0) - ws.given))]].concat(purse ? [[t('estate.share'), whole(Math.round((ws.given / purse) * 100)) + '%']] : [], [[t('estate.refundable'), t('estate.no')]]) }, ws.pending)
    + '<input type="hidden" class="hv-works-amount" value="' + ws.given + '">' };
  const shut = ws.pending || room < leastOf(w);
  /* nothing here moves with what is typed: patchGift writes that, so the field is never drawn again under a hand */
  return { pan, foot: (w.maxGift ? '<div class="ik-row ti-after"><span></span><b></b></div>' : fact('estate.status', t('estate.limit_reached')))
    + '<div class="ti-steps">' + row.gifts.map((n) => IK.btn(t('estate.plus_gold', { gold: gold(n) }), { act: 'gift-add', attrs: { 'data-amount': n } })).join('') + IK.btn(t('estate.max'), { act: 'gift-max', off: shut, attrs: { 'data-amount': room } }) + '</div>'
    + '<div class="ti-give"><input type="text" inputmode="numeric" class="hv-works-amount" data-hs-act="gift-typed" placeholder="' + esc(t('estate.amount')) + '" aria-label="' + esc(t('estate.amount_aria')) + '"' + (shut ? ' disabled' : '') + '>' + IK.btn(t('estate.donate'), { act: 'works-typed' }) + '</div>' };
}
/* what is typed, and what follows from it: the purse after, the presses that would go over, the word on the plate */
function patchGift(root, cs, ws) {
  const field = root.querySelector('.ti-give .hv-works-amount'), w = ws.works;
  if (!field || !w) return;
  const n = typedOf(ws), purse = goldOf(cs), room = giftRoom(w, purse), least = leastOf(w), after = root.querySelector('.ti-after'), poor = purse !== null && n > purse, over = !poor && n > room, small = n > 0 && n < least;
  if (field !== root.ownerDocument.activeElement && field.value !== (n ? String(n) : '')) field.value = n ? String(n) : '';
  if (after) {
    text(after.querySelector('span'), t(poor ? 'estate.gold_needed' : over ? 'estate.most' : small ? 'estate.least' : 'estate.donate_after'));
    text(after.querySelector('b'), purse === null ? '–' : gold(poor ? n - purse : over ? room : small ? least : purse - n));
    cls(after.querySelector('b'), 'is-loss', poor || over || small);
  }
  for (const b of root.querySelectorAll('[data-hs-act="gift-add"]')) prop(b, 'disabled', ws.pending || n + Number(b.getAttribute('data-amount')) > room);
  const go = root.querySelector('.ti-give [data-hs-act="works-typed"]');
  prop(go, 'disabled', ws.pending || !n || poor || over || small);
  text(go, n ? t('estate.donate_n', { gold: gold(n) }) : t('estate.donate'));
}
function patchHallScene(scene, ctx, ws, w, h) {
  const v = ws.works, row = rowOf(v), last = row.stages.length - 1, peek = !!ws.peek && !(v && v.finished), k = peek ? last : v ? v.stage : 0, goal = v ? v.goal : 0;
  markup(scene.querySelector('.ti-over'), !v ? '' : (v.finished ? '' : IK.btn(t(peek ? 'estate.peek_back' : 'estate.peek'), { act: 'peek', cls: 'ti-corner' }))
    + (peek ? '<p class="ti-sign is-left"><small>' + esc(t('estate.preview')) + '</small><b>' + esc(t('estate.hall_done')) + '</b></p>' : '')
    + '<div class="ti-stages">' + IK.bar('xp', goal ? v.total / goal : 0, '') + v.stageAt.map((at, i) => { const bare = (i === 0 && v.stage !== 0) || (i === 1 && v.stage === 0);
      return '<span class="' + (i <= v.stage ? 'is-got' : '') + (i === v.stage ? ' is-now' : '') + (i === 0 ? ' is-first' : i === last ? ' is-last' : '') + '" style="left:' + (goal ? ((at / goal) * 100).toFixed(2) : 0) + '%"><i></i>' + (bare || !row.stages[i] ? '' : '<b>' + esc(stageName(row, i)) + '</b><em>' + esc(whole(at)) + '</em>') + '</span>'; }).join('') + '</div>');
  paintScene(ctx.doc, scene.querySelector('.ti-canvas'), 'havora', JSON.stringify(['works', w, h, k, !!v && v.finished]), (box) => drawHall(box, Math.min(4, k), !!v && v.finished));
}

/* ── THE WINDOW ── */
const put = (host, canvas) => { if (host && !host.firstChild) host.appendChild(canvas()); };
/* the small pictures: each stands in the empty mark its row left for it */
function dress(root) {
  for (const b of root.querySelectorAll('.ti-pow')) put(b.querySelector('i'), () => bowl(b.getAttribute('data-show')));
  for (const i of root.querySelectorAll('.ti-pips > i')) put(i, () => flamePip(i.classList.contains('is-lit')));
  for (const u of root.querySelectorAll('.ti-brass > u')) put(u, corner);
  put(root.querySelector('.ti-brass h4 > i'), crest);
  put(root.querySelector('.ti-tavernsign > i'), tankardSign);
}
function build(root, again) {
  drawFor(root.ownerDocument);
  buildFrame(root, again);
  root.querySelector('.ti-scene').innerHTML = '<div class="ti-canvas"></div><div class="ti-over"></div>';
  hangPennants(root);
  root.insertAdjacentHTML('beforeend', '<div class="ti-chest"></div>');
}

function patchChestPage(host, ctx, repaint) {
  if (!CHEST.body) { text(host, CHEST.words()); CHEST.load(repaint); return; }
  if (!host.hasAttribute('data-built')) { attr(host, 'data-built', ''); text(host, ''); const { buildChest: build } = CHEST.body; build(host, ctx); }
  CHEST.body.patchChest(host, ctx, chestOf(ctx.character));
}

export function patchIron(root, ctx, sc, repaint) {
  if (!root.querySelector('.ti-scene')) build(root, repaint);
  const cs = ctx.character, ws = worksScratch(cs), scene = root.querySelector('.ti-scene'), w = scene.clientWidth >> 1, h = scene.clientHeight >> 1, now = nowOf(ctx, sc), tab = sc.tab;
  sc.short = h < 300;   // a 768 px screen: 266
  cls(root, 'is-pending', sc.pending || ws.pending);
  patchPennants(root, ctx, tab);
  const chest = root.querySelector('.ti-chest');
  cls(root, 'is-chest', tab === 'chest');
  if (tab === 'chest') { patchKeeper(root, false, false); patchChestPage(chest, ctx, repaint); return; }
  attr(scene, 'data-place', tab);
  const paint = tab === 'works' ? () => patchHallScene(scene, ctx, ws, w, h) : () => (tab === 'round' ? patchTavernScene : patchHearthScene)(scene, ctx, sc, now, w, h);
  if (w && h) paint();
  keepingFocus(root, () => {
    const pan = root.querySelector('.ti-pan'), side = tab === 'works' ? worksSide(ctx, sc, ws) : (tab === 'round' ? tavernSide : hearthSide)(ctx, sc, now), said = tab === 'works' ? ws : sc;
    patchKeeper(root, pan.getAttribute('data-at') !== tab, tab === 'round');
    markup(pan, side.pan);
    if (pan.getAttribute('data-at') !== tab) { attr(pan, 'data-at', tab); pan.scrollTop = 0; }
    markup(root.querySelector('.ti-foot'), ('ask' in side ? '' : saidHtml(said.msg)) + side.foot);
  });
  patchGift(root, cs, ws);
  patchTicks(root, now);
  dress(root);
}

const tip = (name, sub, rows) => IK.tip({ name, sub }, rows.map(([k, v]) => IK.row(k, v)).join(''));
/* the ground that drops a rare fuel */
const groundOf = (id) => { const at = wherePlaces(id).map((p) => p.place && p.place.hunt).find(Boolean); return at && HUNT_INDEX[at] ? HUNT_INDEX[at].name : '–'; };
function tipOf(cs, action) {
  const f = fireOf(cs), F = HEARTHRISE_FIRE, pct = (pm) => t('estate.plus_xp', { pct: whole(Math.round(pm / 10)) });
  if (action === 'fueltip') return tip(t('estate.fuel_for', { pct: whole(Math.round((f.pm + F.stepPm - 1000) / 10)) }), t('estate.fuel_each', { n: whole(F.namedFuelFire) }), Object.keys(NAMED_FUELS).map((id) => [itemName(id), groundOf(id)]));
  return tip(t('estate.hearthrise'), t('estate.event'), [[t('estate.bonus_base'), pct(F.floorPm - 1000)], [t('estate.bonus_flame'), pct(F.stepPm)], [t('estate.bonus_most'), pct(F.floorPm - 1000 + F.marks * F.stepPm)], [t('estate.applies_to'), t('estate.every_hero')]]);
}

/** A press this drawing answers itself: true when it did, else ./havora/index.js's own act has it. */
export function actIron(ctx, body, sc, action, ev, el, repaint) {
  const cs = ctx.character, ws = worksScratch(cs);
  if (action === 'tab' && ev.type === 'click' && el.getAttribute('data-tab') === 'hearth' && flameOf(cs)) { pressPennant(ctx, 'hearth'); return true; }
  if (sc.tab === 'chest' && action !== 'tab') { const host = body.querySelector('.ti-chest'); return !CHEST.body || !host.hasAttribute('data-built') || CHEST.body.actChest(ctx, host, chestOf(cs), action, ev, el, repaint); }
  if (ev.type === 'mouseover') { if ((action === 'firetip' || action === 'fueltip') && fireOf(cs)) showHtml(ctx.doc, el, action, () => tipOf(cs, action)); return true; }
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return true; }
  const give = () => { const asked = askUp(ws); actWorks(ctx, body, 'works-typed', ev, el, { giving: t('estate.donating'), gave: (r) => t('estate.donated_n', { gold: gold(r.amount) }) }); if (asked) ws.typed = ''; repaint(); return true; };
  if (action === 'gift-typed') {
    if (ev.type === 'input') { ws.typed = el.value; ws.msg = ''; patchGift(body, cs, ws); }
    if (ev.type === 'keydown' && ev.key === 'Enter' && !body.querySelector('.ti-give [data-hs-act="works-typed"]').disabled) { ev.preventDefault(); return give(); }
    return ev.type !== 'keydown';
  }
  if (ev.type !== 'click') return false;
  if (action === 'firetip' || action === 'fueltip') return true;
  if (action === 'tab') { if (!ws.pending) dropAsk(ws); if (!sc.pending) dropAsk(sc); ws.msg = ''; ws.peek = false; return false; }
  if (action === 'owner') { said = (said + 1) % KEEPER_SAYS.length; repaint(); return true; }
  if (action === 'peek') { ws.peek = !ws.peek; repaint(); return true; }
  if (action === 'gift-add' || action === 'gift-max') {
    const n = Number(el.getAttribute('data-amount'));
    ws.typed = String(action === 'gift-max' ? n : typedOf(ws) + n); ws.msg = '';
    repaint();
    return true;
  }
  if (action === 'works-no') { dropAsk(ws); repaint(); return true; }
  if (action === 'pay-no') { if (!sc.pending) dropAsk(sc); repaint(); return true; }
  if (action === 'works-typed') return give();
  return false;
}
