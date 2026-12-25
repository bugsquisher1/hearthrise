// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hearth-iron.js — THE GREAT HEARTH AS A FIREBOX (?ui=iron; the owner's leftover screens, 2026-12-22): the fire itself on the left with
// the account's Remains laid on the hearthstone before it, the Luck it gives and the one press that feeds it on the right.
//
// ./hearth.js fetches this drawing, its words and its sheet the first time the Hearth is drawn under the new interface, and keeps every press that sends
// anything (Burn, Auto-burn, Sell the Rest), by the same names. Every number is the server's `flame` section. What a burn would add is worked out from it
// by the game's own arithmetic (src/core/inner-flame.js, the server's twin) and is only read, never spent; where the two could differ it is left out.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/annex.js';
import '../../data/text/late/estate.js';
import '../../data/text/late/hearth.js';
import { burn, fuelWorthMpts, luckPm, roomMpts } from '../../core/inner-flame.js';
import { FLAME } from '../../data/inner-flame.js';
import { HEARTHRISE_FIRE, fuelPerActiveDay } from '../../data/hearthrise.js';
import { flameOf } from '../../session/flame-sections.js';
import { fireOf } from '../../session/live-event-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { IK } from '../../render/iron-kit.js';
import { cls, markup } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';
import { itemName, itemNameFor } from '../widgets/bits.js';
import { autoFuelOf, hearthModel, tenth } from '../hearth-model.js';
import { heroesOf, holdersOf, allRemains } from './hearth.js';
import { showHtml, hideTip } from './item-tip.js';
import { buildFrame, paintScene, keepingFocus, saidHtml, actsHtml, iconHtml } from './town-iron/frame.js';
import { drawFirebox, gaugeAt, throwIn, sparks } from './town-iron/firebox.js';

const AP = 4;
/* permille to a percent at the tenth, in the language's own decimal mark (../hearth-model.js tenth) */
const pctOf = (pm) => tenth(pm * 100);
const plus = (pm) => t('annex.pct', { pct: pctOf(pm) });
const under = () => t('annex.under', { n: dec(0.1) });
const HOUR_MS = 3600000;
const span = (ms) => { const h = Math.floor(ms / HOUR_MS); return h >= 24 ? t('estate.span_dh', { d: Math.floor(h / 24), h: h % 24 }) : t('estate.span_hm', { h, m: Math.floor(ms / 60000) % 60 }); };
const isOut = (cs) => { const h = huntOf(cs); return !!h && !h.ended; };

/** What pressing Burn would do: the stacks one after another, as the press sends them, by the server's own arithmetic. { units, height } in milli-points. Pure. */
export function burnOf(flame, stacks, band, top) {
  let height = flame.height, units = 0;
  for (const n of stacks) {
    const b = burn(height, flame.level, n, band, top);
    units += b.units; height = b.height;
    if (b.units < n) break;
  }
  return { units, height };
}

/** The highest Level on the account, which the worth of the Remains is measured by, or null while a hero's is not known. Pure. */
export function topOf(heroes, rest) {
  const levels = heroes.map((h) => (levelOf(h) || {}).level).concat(rest.map((r) => r.level));
  return levels.length && levels.every((n) => Number.isInteger(n)) ? Math.max(...levels) : null;
}

/* everything the window shows, read once a paint */
function readOf(ctx, sc) {
  const cs = ctx.character, flame = flameOf(cs), heroes = heroesOf(ctx, cs), rest = ctx.account && ctx.account.notOpen ? ctx.account.notOpen() : [];
  const m = hearthModel(flame, allRemains(heroes), sc.pending);
  if (!m) return null;
  const top = topOf(heroes, rest), worth = (r) => fuelWorthMpts(r.qty, flame.fuel[r.id], top === null ? 0 : top);
  /* the one picked, else the one that would feed the fire most */
  const pick = m.remains.find((r) => r.id === sc.pick) || m.remains.reduce((a, r) => (!a || worth(r) > worth(a) ? r : a), null), holds = pick ? holdersOf(heroes, pick.id) : [];
  const plan = pick && top !== null && flame.room === roomMpts(flame.level) ? burnOf(flame, holds.map((h) => h.qty), flame.fuel[pick.id], top) : null;
  return { cs, flame, m, pick, holds, plan, full: m.full || (!!plan && plan.units === 0), out: heroes.some(isOut), busy: sc.pending ? sc.doing || 'set' : '', counting: false, kept: sc.kept,
    said: { burn: sc.pending || sc.doing === 'set' ? '' : sc.msg, set: sc.pending || sc.doing !== 'set' ? '' : sc.msg } };
}

/* THE TOWN'S FUEL IS COUNTED ONCE A MINUTE (1613-hearth-fire-remains.sql), so a burn's own answer still holds the old number. The row says it is
   updating until a newer one comes, and the hero is read again once that minute has passed: in town nothing else would ask. */
const COUNTED_MS = 70000, GIVE_UP_MS = 100000;
function countFuel(ctx, sc, cs) {
  const f = fireOf(cs);
  if (!f || f.need === null) return;
  if (sc.fuel) clearTimeout(sc.fuel.timer);
  sc.fuel = { need: f.need, at: Date.now(), timer: setTimeout(() => { if (ctx.wm.isOpen('hearth')) Promise.resolve(cs.load()).then(() => ctx.refresh('hearth')); }, COUNTED_MS) };
}
const counting = (sc, cs) => { const f = fireOf(cs); return !!sc.fuel && !!f && f.need === sc.fuel.need && Date.now() - sc.fuel.at < GIVE_UP_MS; };

/* ── THE PLACE ── */
function sceneHtml(ctx, s, w, h) {
  const at = gaugeAt(w, h), tall = at.foot - at.top;
  const mark = (words, k) => `<i class="ti-mark" style="left:${(at.x + 10) * AP}px;top:${(at.foot - Math.round(tall * k)) * AP - 8}px">` + esc(words) + '</i>';
  return mark(t('annex.mark_full'), 1) + mark('2/3', 2 / 3) + mark('1/3', 1 / 3)
    + `<div class="ti-gauge" data-hs-act="flame-tip" data-tip="fire" style="left:${(at.x - 7) * AP}px;top:${(at.top - 3) * AP}px;height:${(tall + 6) * AP}px"></div>`
    + '<div class="ti-rems">' + s.m.remains.map((r) => '<button type="button" class="ti-rem" data-hs-act="flame-pick" data-item="' + esc(r.id) + '" aria-pressed="' + (r === s.pick) + '">'
      + iconHtml(ctx.glyphs, r.id, whole(r.qty)) + '<b>' + esc(itemName(r.id)) + '</b></button>').join('') + '</div>';
}

/* ── THE COUNTER ── */
/* a section's heading, and on its line what stops it or what the last press in it did: an answer takes no row of its own (town review T51) */
const headHtml = (words, o = /** @type {{tip?: string, why?: string, said?: string}} */ ({})) => '<div class="ik-sec"' + (o.tip ? ' data-hs-act="flame-tip" data-tip="' + o.tip + '"' : '') + '>' + esc(words) + (o.why ? '<small class="is-why">' + esc(o.why) + '</small>' : '')
  + (o.said ? saidHtml(o.said) : '') + '</div>';
const hint = (label, value, tip) => IK.row(label, value, { cls: 'is-hint', attrs: { 'data-hs-act': 'flame-tip', 'data-tip': tip } });
const two = (html) => '<div class="ti-two">' + html + '</div>';
const whereWords = (holds) => {
  const storage = holds.filter((h) => h.stored).reduce((n, h) => n + h.qty, 0), bags = holds.filter((h) => !h.stored).reduce((n, h) => n + h.qty, 0);
  return storage && bags ? t('annex.in_both', { bags: whole(bags), storage: whole(storage) }) : t(storage ? 'annex.in_storage' : 'annex.in_bags', { n: whole(storage || bags) });
};
function pickHtml(ctx, s) {
  const { pick, plan, flame, holds } = s;
  if (!pick) return '<div class="ti-bare"><b>' + esc(t('annex.no_remains')) + '</b><p class="ti-note">' + esc(t('annex.no_remains_note')) + '</p></div>';
  const adds = plan ? plan.height - flame.height : 0;
  return '<div class="ti-line">' + iconHtml(ctx.glyphs, pick.id) + '<span><b>' + esc(itemName(pick.id)) + '</b><small>' + esc(whereWords(holds)) + '</small></span></div>'
    + (s.full || !plan ? '' : two(IK.row(t('annex.adds'), adds < 100 ? under() : '+' + tenth(adds), { tone: 'gain' })
      + IK.row(t('annex.luck_after'), plus(luckPm(plan.height)), { tone: 'gain' })) + (plan.units < pick.qty ? IK.row(t('annex.kept'), whole(pick.qty - plan.units)) : ''));
}
const keepWords = (k) => t(k === 'full' ? 'annex.keep_full' : 'hearth.keep_' + k);
const namesOf = (ids) => ids.map((id) => itemName(id)).join(', ');
/* what Auto-Burn takes and what it never does: a hunt that drops only the second kind lets the fire burn down on any setting */
const fuelRows = (flame) => { const f = autoFuelOf(flame); return [[t('annex.auto_drops'), f.drops], [flame.stockKeep === null ? t('annex.auto_hand') : t('annex.auto_above', { n: whole(flame.stockKeep) }), f.hand]].filter(([, ids]) => ids.length).map(([k, ids]) => [k, namesOf(ids)]); };
function autoHtml(s) {
  return headHtml(t('hearth.stoke_label'), { tip: 'auto', why: s.out ? t('annex.auto_locked') : '', said: s.said.set })
    + '<div class="ti-keeps" role="group" aria-label="' + esc(t('hearth.stoke_label')) + '">' + s.m.keeps.map((k) => '<button type="button" class="ti-keep" data-hs-act="flame-keep" data-keep="' + k.keep + '" aria-pressed="' + k.on + '"' + (s.out || s.busy ? ' disabled' : '') + '><b>'
      + esc(keepWords(k.keep)) + '</b><span>' + esc(k.keep === 'off' ? t('annex.burns_out') : s.flame.room === null ? '' : t('annex.luck_at', { pct: pctOf(luckPm(Math.floor((s.flame.room * FLAME.stokeKeeps[k.keep]) / 1000))) })) + '</span></button>').join('') + '</div>'
    + '<div class="ti-fuel">' + fuelRows(s.flame).map(([k, v]) => IK.row(k, v, k === t('annex.auto_drops') ? { cls: 'ti-drops' } : {})).join('') + '</div>'
    + '<div class="ti-checks"><button type="button" class="ti-check" role="checkbox" data-hs-act="flame-sell-rest" aria-checked="' + s.m.sellRest.on + '"' + (s.out || s.busy || !s.flame.keep ? ' disabled' : '') + '><i></i>' + esc(t('annex.sell')) + '</button>'
    + '<div class="ti-stock"><button type="button" class="ti-check" role="checkbox" data-hs-act="flame-stock" aria-checked="' + s.m.stock.on + '"' + (s.out || s.busy || !s.flame.keep ? ' disabled' : '') + '><i></i>' + esc(s.m.stock.label) + '</button>'
    + '<input type="text" inputmode="numeric" maxlength="7" autocomplete="off" class="hfl-stock-n" data-hs-act="flame-stock-n" aria-label="' + esc(s.m.stock.label) + '" value="' + (s.kept ?? s.m.stock.keep) + '"' + (s.out || s.busy || !s.flame.keep ? ' disabled' : '') + '></div></div>';
}
/* the same Remains feed the town's Hearthrise: its numbers, as Havora says them */
function hearthriseHtml({ cs, counting }) {
  const f = fireOf(cs), now = serverNowOf(cs);
  if (!f || f.need === null) return '';
  const pct = (pm) => t('estate.plus_pct', { pct: whole(Math.round((pm - 1000) / 10)) });
  return '<div class="ti-rise">' + headHtml(t('estate.hearthrise')) + two(IK.row(t('estate.bonus_next'), pct(f.pm + HEARTHRISE_FIRE.stepPm), { cls: 'ti-more' }) + hint(t('estate.fuel_required'), counting ? t('annex.fuel_counting') : whole(f.need), 'fuel')
    + (f.next && Number.isFinite(now) ? IK.row(t('estate.fire_next'), f.next.startsMs > now ? span(f.next.startsMs - now) : t('estate.ago_now'), { cls: 'ti-next' }) : '')) + '</div>';
}
function panHtml(ctx, s) {
  const { flame, m } = s, rate = flame.burnPpm === null ? null : Math.floor((flame.height * flame.burnPpm) / 1000000);
  return '<div class="ti-luck" data-hs-act="flame-tip" data-tip="luck"><b>' + esc(plus(flame.luckPm)) + '</b><span><i>' + esc(t('annex.luck')) + '</i> ' + esc(t('annex.rare_chance')) + '</span></div>'
    + (flame.room === null ? '' : IK.bar('job', s.full ? 1 : m.fill, s.full ? t('annex.fire_full', { room: tenth(flame.room) }) : t('annex.fire_of', { now: tenth(flame.height), room: tenth(flame.room) })))
    + two((rate === null ? '' : hint(t('annex.burn_rate'), t('annex.burn_rate_v', { n: rate > 0 && rate < 100 ? under() : tenth(rate) }), 'rate')) + hint(t('annex.hearth_level'), whole(flame.level), 'level'))
    + headHtml(t('annex.remains'), { said: s.said.burn }) + pickHtml(ctx, s) + autoHtml(s) + hearthriseHtml(s);
}
function pressHtml(s) {
  const { pick, plan, full } = s, n = plan ? plan.units : pick ? pick.qty : 0;
  const words = !pick ? t('annex.burn_none') : full ? t('annex.is_full') : s.busy === 'burn' ? t('hearth.burning') : t('annex.burn', { n: whole(n), item: itemNameFor(pick.id, n) });
  const off = !pick || full || !!s.busy;
  return actsHtml(IK.btn(words, { act: 'flame-burn', off, primary: !off, cls: 'is-wide', attrs: { 'data-item': pick ? pick.id : null } }));
}

export function patchIron(root, ctx, sc, repaint) {
  if (!root.querySelector('.ti-scene')) {
    buildFrame(root, repaint);
    root.querySelector('.ti-pan').setAttribute('data-hs-whole', '');
    root.querySelector('.ti-scene').innerHTML = '<div class="ti-canvas"></div><div class="ti-over"></div>';
  }
  const s = readOf(ctx, sc), scene = root.querySelector('.ti-scene'), w = scene.clientWidth >> 2, h = scene.clientHeight >> 2;
  if (!s) return;
  const fire = sc.fire || (sc.fire = { full: 0, keep: null, draw: null }), full = s.full ? 1 : s.m.fill;
  /* a burn the server answered: the fire it raised throws its sparks */
  if (sc.fed && !sc.pending) { if (s.flame.height > sc.fed.height) { sparks(scene); countFuel(ctx, sc, s.cs); } sc.fed = null; }
  s.counting = counting(sc, s.cs);
  Object.assign(fire, { full, keep: s.flame.keep });
  if (w && h) {
    keepingFocus(scene, () => markup(scene.querySelector('.ti-over'), sceneHtml(ctx, s, w, h)));
    paintScene(ctx.doc, scene.querySelector('.ti-canvas'), 'hearth', w + 'x' + h, (host) => drawFirebox(host, w, h, fire));
    if (fire.draw) fire.draw();
  }
  cls(root, 'is-pending', sc.pending);
  keepingFocus(root, () => {
    /* a number being typed is never drawn over: the panel is drawn again once the field is left */
    const at = root.ownerDocument.activeElement;
    if (!at || !root.contains(at) || !at.matches('.hfl-stock-n')) markup(root.querySelector('.ti-pan'), panHtml(ctx, s));
    markup(root.querySelector('.ti-foot'), pressHtml(s));
  });
  fit(root);
}
/* NO ROW OF THE PANEL IS CUT (town review T51). Where its rows need more than the window has (a low screen, a hunt's lower window, longer words), it gives up room in
   steps until they fit (src/styles/iron-town.css [data-low]): the Luck on one line and what Auto-Burn takes (its tooltip has it), the Hearthrise's date, its bonus, then the Hearthrise, which Havora shows whole.
   In town the window takes the World's room before a row goes: it is told the height that holds every row (window-fit.js, [data-hs-whole]). */
function fit(root) {
  const pan = root.querySelector('.ti-pan'), room = pan.parentElement.clientHeight - root.querySelector('.ti-foot').offsetHeight;
  if (room <= 0) return;
  for (const low of ['0', '1', '2', '3', '4']) { if (root.getAttribute('data-low') !== low) root.setAttribute('data-low', low); if (pan.scrollHeight <= Math.max(room, pan.clientHeight) + 1) return; if (low === '1') pan.setAttribute('data-hs-whole', String(pan.scrollHeight)); }
}

/* ── WHAT A NUMBER MEANS ── */
const tip = (name, sub, rows, line, after = []) => IK.tip({ name, sub }, rows.map(([k, v]) => IK.row(k, v)).join('') + (line ? '<p class="hw-tip-line">' + esc(line) + '</p>' : ''), after.map(([k, v]) => IK.row(k, v)).join(''));
function tipOf(ctx, s, what) {
  const { flame } = s, place = t('estate.great_hearth'), out = s.out ? [[t('estate.status'), t('annex.auto_locked')]] : [];
  if (what === 'luck') return tip(t('annex.luck'), place, [[t('annex.rare_chance'), plus(flame.luckPm)], [t('estate.applies_to'), t('estate.every_hero')]], t('annex.luck_tip'));
  if (what === 'fire') return tip(t('hearth.fire_meter'), place, [[t('hearth.fire_meter'), tenth(flame.height) + ' / ' + tenth(flame.room)], [t('annex.rare_chance'), plus(flame.luckPm)]].concat(flame.keep ? [[t('hearth.stoke_label'), keepWords(flame.keep)]] : []));
  if (what === 'rate') return tip(t('annex.burn_rate'), place, [], t('annex.burn_rate_tip'));
  if (what === 'level') return tip(t('annex.hearth_level') + ' ' + whole(flame.level), place, [[t('annex.capacity'), tenth(flame.room)], [t('annex.level_most'), whole(FLAME.levelMax)]], t('annex.level_tip'));
  if (what === 'auto') return tip(t('hearth.stoke_label'), t('annex.while_hunting'), fuelRows(flame), t('annex.auto_tip'), out);
  if (what === 'stock') return tip(s.m.stock.label, t('annex.while_hunting'), [[t('estate.applies_to'), namesOf(autoFuelOf(flame).hand)]], t('annex.stock_tip'), out);
  if (what === 'sell') return tip(t('annex.sell'), t('annex.while_hunting'), [], t('annex.sell_tip'), out);
  if (what === 'fuel') { const f = fireOf(s.cs), F = HEARTHRISE_FIRE; return tip(t('estate.fuel_for', { pct: whole(Math.round((f.pm + F.stepPm - 1000) / 10)) }), t('estate.hearthrise'), [[t('annex.fuel_each'), t('annex.fuel_one')], [t('annex.fuel_day'), t('annex.fuel_day_v', { n: whole(F.fireDayCapShares * fuelPerActiveDay) })], [t('annex.shared_by'), t('annex.all_players')], [t('annex.fuel_updated'), t('annex.fuel_updated_v')]]); }
  const r = s.m.remains.find((x) => x.id === what);
  if (!r) return '';
  return IK.tip({ name: itemName(r.id), sub: t('annex.remains') }, holdersOf(heroesOf(ctx, s.cs), r.id).map((h) => IK.row(h.stored ? t('estate.in_storage') : nameOf(h.cs) || '', whole(h.qty))).join(''), IK.row(t('annex.burned_at'), t('estate.great_hearth')));
}
const TIPS = Object.freeze({ 'flame-keep': 'auto', 'flame-sell-rest': 'sell', 'flame-stock': 'stock', 'flame-stock-n': 'stock' });

/** A press or a pointer this drawing answers itself: true when it did, else ./hearth.js's own act has it. */
export function actIron(ctx, body, sc, action, ev, el, repaint) {
  if (ev.type === 'mouseover') {
    const what = action === 'flame-pick' ? el.getAttribute('data-item') : TIPS[action] || el.getAttribute('data-tip'), s = what ? readOf(ctx, sc) : null;
    if (s) showHtml(ctx.doc, el, 'hearth|' + what + '|' + s.flame.height + '|' + s.out, () => tipOf(ctx, s, what));
    return true;
  }
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return true; }
  if (ev.type !== (action === 'flame-stock-n' ? 'change' : 'click')) return true;
  if (action === 'flame-tip') return true;
  if (action === 'flame-pick') { if (!sc.pending) { sc.pick = el.getAttribute('data-item'); sc.msg = ''; repaint(); } return true; }
  const s = readOf(ctx, sc);
  if (!s || sc.pending) return true;
  if (action === 'flame-burn') {
    if (s.full || !s.pick) return true;
    sc.doing = 'burn'; sc.pick = s.pick.id; sc.fed = { height: s.flame.height };
    const from = body.querySelector('.ti-rem[aria-pressed="true"]');
    if (from) throwIn(body.querySelector('.ti-scene'), from, from.querySelector('img'));
    return false;
  }
  sc.doing = 'set';
  return s.out;
}
