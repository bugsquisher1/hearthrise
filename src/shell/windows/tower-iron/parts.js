// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/parts.js — THE COLUMN AND THE FOOT BESIDE THE SHAFT, one drawing for the Climb and the Descent (?ui=iron).
//
// THREE KINDS OF PROGRESS, SIDE BY SIDE (the owner, 2026-12-22): this hero's Personal Best, the Party Checkpoint and the Next Milestone. Then the
// next Keeper, as large as on the climb, with all its fight pays; the next key where that is another landing; and exactly which hero has to
// clear what before the party starts further on (../../../session/tower-starts.js). The foot holds the plan, the start and the press, always in
// view. A page is built by its tab (./climb.js, ./catacombs.js) from the server's section; nothing here reads a section or sends anything.
//
//   page { cs, w (./words.js), down, name, rank, best, every, top, next, limitMin, starts, picked, party, run (the floor now, or null), gate,
//          keeperAt(f), keyAt(f), tiers [key rows], nextKey (landing or null), gold(f), pays, facts (rows html), before [lines], block,
//          holds (what no Enter passes and the press that ends each), seatsShort }
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { PIXEL_DIR } from '../../../data/item-art.js';
import { rows, text, cls, attr, prop, markup, element } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/ascent.js';
import '../../../data/text/late/tower.js';
import { whole, gold, listWords } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { monsterName, itemName } from '../../widgets/bits.js';
import { startsNext, landingOf } from '../../../session/tower-starts.js';
import { metalWord } from '../../tower-stage.js';
import { afterHtml, patchAfter } from '../hunt-after-pane.js';
import { shaftHtml, faceHtml, patchFace, keeperHtml, drawKeepers, lastDrawn } from './shaft.js';

const METALS = Object.freeze(['bronze', 'silver', 'gold', 'platinum']);
/** The metal a key row is made of, from its id ("silver", "flooded_silver"); '' for none. Pure. */
export const metalOf = (k) => (k ? METALS.find((m) => k.key.endsWith(m)) || '' : '');
const metalName = (k) => metalWord({ key: metalOf(k), name: k.name });
export const keyName = (k) => k.name || itemName(k.item);
const icon = (k) => PIXEL_DIR + k.item + '.png';
const tip = (k) => ({ 'data-hs-act': 'bt-tip', 'data-k': k });
/* a name or a floor lit inside a sentence: the row is filled with marks, escaped whole, then the marks become the light */
const lit = (s) => '\uE001' + s + '\uE002';
/* a lit number takes the word before it along: "Floor 30" */
const lights = (s) => esc(s.replace(/(\p{L}+) \uE001(?=\d)/gu, '\uE001$1 ')).replaceAll('\uE001', '<b class="bt-lit">').replaceAll('\uE002', '</b>');

export const pageHtml = (down) => '<div class="bt-cols">' + shaftHtml() + '<div class="bt-side"><div class="bt-plates"></div><div class="bt-next"></div>'
  + '<div class="bt-unlock" hidden>' + IK.sec('') + '<p class="bt-need"></p><div class="bt-limits"></div></div><div class="bt-tiers"></div><div class="bt-facts"></div></div></div>'
  + '<div class="bt-foot"><div class="bt-why" role="status"><ul class="bt-lines"></ul></div>'
  + '<div class="bt-door">' + afterHtml() + '<label class="bt-start"><span></span><select class="hh-select" data-hs-act="' + (down ? 'cat-door' : 'floor') + '"></select></label>'
  + IK.btn('', { act: down ? 'cat-enter' : 'tower-enter', primary: true, cls: 'bt-go' }) + '</div>'
  + '<div class="bt-run" hidden></div></div>';

/* PERSONAL BEST, PARTY CHECKPOINT, NEXT MILESTONE */
function plates(p) {
  const last = p.starts.length ? p.starts[p.starts.length - 1] : null, more = p.next <= p.top;
  /* `data-long`: a value of ten letters or more (Polish "Komnata 26") takes the smaller face, so its number is never cut */
  const one = (id, head, value, sub) => '<div class="bt-pl" data-plate="' + id + '"' + (value.length > 9 ? ' data-long' : '') + ' data-hs-act="bt-tip" data-k="' + id + '"><span>' + esc(head) + '</span><b>' + esc(value) + '</b><em>' + esc(sub) + '</em></div>';
  return one('best', t('ascent.best'), p.best ? p.w.at(p.best) : t('ascent.none_yet'), p.rank ? t('ascent.ranked', { name: p.name, rank: p.rank }) : p.name)
    + one('checkpoint', p.party ? t('ascent.checkpoint_party') : t('ascent.checkpoint'), last ? p.w.at(last) : t('ascent.none_yet'), last === null ? '' : p.party ? p.w.partyStarts(last + 1) : p.w.starts(last + 1))
    + (more ? one('next', t('ascent.milestone'), p.w.at(p.next), p.w.left(p.next - p.best)) : '');
}

/* THE NEXT KEEPER, everything the fight pays, and the next key when another landing holds it. */
function nextKeeper(p) {
  const f = p.next, id = f <= p.top ? p.keeperAt(f) : null;
  if (!id) return '';
  const key = p.keyAt(f), pay = p.gold(f), prizes = [];
  const prize = (kind, art, head, sub, k) => '<div class="bt-rw is-' + kind + '" data-hs-act="bt-tip" data-k="' + k + '">' + art + '<span><b>' + esc(head) + '</b>' + esc(sub) + '</span></div>';
  if (key) prizes.push(prize('key', IK.sock({ icon: icon(key), alt: '', v: 0 }), keyName(key), t('ascent.every_clear'), 'key:' + key.item));
  if (pay) prizes.push(prize('gold', '', gold(pay), t('ascent.first_clear'), 'gold'));
  if (prizes.length < 2) prizes.push(prize('start', '', p.w.startAt(f + 1), t('ascent.start_who'), 'start'));
  let out = IK.sec(t('ascent.next_keeper')) + IK.panel('<div class="bt-nk-art">' + keeperHtml(id) + '</div><div class="bt-nk"><h3>' + esc(monsterName(id)) + '</h3><p>' + esc(p.w.guards(f, p.limitMin))
    + '</p><div class="bt-prizes">' + prizes.join('') + '</div></div>', { cls: 'bt-keeper', attrs: { 'data-metal': metalOf(key) || null } });
  const tier = key ? p.tiers.find((k) => k.from > f) : null, at = key ? (tier ? tier.from : null) : p.nextKey, k = key ? tier : at === null ? null : p.keyAt(at);
  if (k && at <= p.top) out += '<div class="bt-nx' + (key ? ' is-tier' : '') + '" data-hs-act="bt-tip" data-k="key:' + k.item + '"><img src="' + esc(icon(k)) + '" alt="" width="32" height="32"><span><b>'
    + esc(key ? p.w.nextTier(metalName(k), at) : p.w.nextKey(metalName(k), at)) + '</b>' + (p.keeperAt(at) ? esc(t('ascent.keeper', { name: monsterName(p.keeperAt(at)) })) : '') + '</span><em>' + esc(p.w.left(at - p.best)) + '</em></div>';
  return out;
}

/* WHO HAS TO CLEAR WHAT before the start moves on: named only when it agrees with the server's own list. Not while a climb runs: a party member's
   floor is then the climb's, not its best. */
function patchUnlock(doc, box, p, heroes) {
  const s = p.run === null ? startsNext({ every: p.every, top: p.top, checkpoints: p.starts, heroes: heroes.map((h) => ({ ...h, best: h.floor })) }) : null;
  prop(box, 'hidden', !s);
  if (!s) return s;
  const need = lit(whole(s.need));
  text(box.querySelector('.ik-sec'), p.w.unlock(s.start));
  markup(box.querySelector('.bt-need'), lights(s.solo ? p.w.needSolo(lit(p.name), need, s.start) : s.all ? p.w.needAll(need, s.start) : p.w.need(lit(listWords(s.short, 8)), s.short.length, need, s.start)));
  rows(box.querySelector('.bt-limits'), s.solo ? [] : s.heroes, {
    key: (h) => h.id,
    build: () => element(doc, '<div class="bt-lim" data-hs-act="bt-tip">' + faceHtml() + '<b></b><span></span><em></em></div>'),
    patch: (e, h) => {
      attr(e, 'data-k', 'hero:' + h.id); cls(e, 'is-low', !h.ok); patchFace(doc, e.firstChild, h);
      text(e.querySelector('b'), h.name); text(e.querySelector('span:not(.bt-face)'), h.landing ? t('ascent.stands_at', { landing: whole(h.landing) }) : t('ascent.stands_none'));
      text(e.querySelector('em'), h.ok ? t('ascent.cleared') : s.all ? '' : p.w.needs(s.need));   // when nobody has it, the line over them says so once
    },
  });
  return s;
}

/* THE KEY TIERS: each metal, its first landing, a press that shows it on the shaft. */
const tiersHtml = (p) => (!p.tiers.length ? '' : IK.sec(t('ascent.key_tiers')) + '<div class="bt-tier-row">' + p.tiers.map((k) => '<button type="button" class="bt-tier"' + (p.best >= k.from ? ' data-got' : '') + ' data-hs-act="bt-show" data-floor="' + k.from
  + '" data-metal="' + metalOf(k) + '" data-k="key:' + k.item + '" aria-label="' + esc(metalName(k) + '. ' + p.w.show(k.from)) + '"><img src="' + esc(icon(k)) + '" alt="" width="32" height="32"><b>' + esc(metalName(k)) + '</b><span>' + esc(p.w.at(k.from)) + '</span></button>').join('') + '</div>');

/** The rules every run shares, as rows: what a fall costs, what a kill pays, what it uses, its clocks. */
export function ruleRows(p, floorMs) {
  const min = (ms) => t('ascent.minutes', { min: whole(ms / 60000) }), s = p.pays;
  return (s && s.deathLossPm === 0 ? IK.row(t('ascent.death'), t('ascent.death_none'), { attrs: tip('death') }) : '')
    + (s ? IK.row(t('ascent.kill_xp'), t('ascent.kill_xp_value', { pct: s.xpPm / 10 }), { attrs: tip('xp') }) : '')
    + (s && s.stamina ? IK.row(t('ascent.uses'), t('ascent.uses_value')) : '')
    + IK.row(p.w.time(), min(floorMs)) + IK.row(p.w.timeKeeper(), min(p.limitMin * 60000));
}
/** What the action bar holds and buys for it, label and value. */
const supplyRows = (list) => (!list.length ? '' : IK.sec(t('ascent.supplies')) + list.map((l) => {
  const at = l.text.indexOf(': ');
  return IK.row(at < 0 ? l.text : l.text.slice(0, at), at < 0 ? '' : l.text.slice(at + 2), { cls: 'bt-sup', tone: l.short ? 'loss' : '' });
}).join(''));

/* THE FOOT: the plan, the start and the press; or the run under way, its Watch and its Leave (asked once). */
function patchFoot(foot, ctx, p, sc) {
  const on = p.run !== null, doc = ctx.doc;
  prop(foot.querySelector('.bt-door'), 'hidden', on);
  prop(foot.querySelector('.bt-run'), 'hidden', !on);
  /* why the press is off, over the press itself: each reason its line with the press that ends it (../../stop-jobs.js doorHolds), else each hero under the
     door's Level or a supply the bar is short of; then the last answer */
  const say = (words) => ({ words }), lines = on ? [] : p.holds.length ? p.holds.slice() : [p.block, ...p.seatsShort].filter(Boolean).concat(p.block ? [] : p.before.filter((l) => l.short).map((l) => l.text)).map(say);
  if (sc.msg && !lines.some((l) => l.words === sc.msg)) lines.push(say(sc.msg));
  rows(foot.querySelector('.bt-lines'), lines, {
    key: (l) => l.act || l.words,
    build: (l) => element(doc, '<li><span></span>' + (l.act ? IK.btn('', { act: l.act }) + IK.btn(t('controls.leave_party'), { act: 'leave-party' }) : '') + '</li>'),
    patch: (li, l) => {
      const [words, end, leave] = li.children;
      text(words, l.words);
      if (!l.act) return;
      text(end, l.press); prop(end, 'hidden', !l.press); prop(leave, 'hidden', !l.leave);
      prop(end, 'disabled', !!sc.pending); prop(leave, 'disabled', !!sc.pending);
    },
  });
  prop(foot.querySelector('.bt-why'), 'hidden', !lines.length);
  if (on) {
    markup(foot.querySelector('.bt-run'), sc.leaveAsk
      ? '<div class="hw-confirm is-on bt-ask" role="alertdialog" aria-label="' + esc(p.w.leaveAsk()) + '"><p class="hw-confirm-q">' + esc(p.w.leaveAsk()) + '</p>'
        + IK.btn(t('controls.cancel'), { act: 'bt-stay' }) + IK.btn(p.w.leave(), { act: 'bt-leave-yes', primary: true, off: sc.pending }) + '</div>'
      : '<b class="bt-now">' + esc(p.w.now(p.run)) + '</b>' + IK.btn(t('ascent.watch'), { act: 'bt-watch' }) + IK.btn(p.w.leave(), { act: 'bt-leave', off: sc.pending }));
    return;
  }
  patchAfter(foot, ctx, { off: sc.pending, now: p.hunting });
  text(foot.querySelector('.hw-after h4'), p.w.after());
  attr(foot.querySelector('.hw-after-pick'), 'aria-label', p.w.after());
  text(foot.querySelector('.bt-start > span'), p.w.start());
  const sel = foot.querySelector('.bt-start select');
  rows(sel, p.starts.slice().reverse(), { key: String, build: () => doc.createElement('option'), patch: (o, l) => { attr(o, 'value', String(l)); text(o, p.w.at(l + 1)); } });
  prop(sel, 'value', p.picked === null ? '' : String(p.picked));
  prop(sel, 'disabled', sc.pending || !p.starts.length);
  const go = foot.querySelector('.bt-go');
  text(go, p.w.enter());
  prop(go, 'disabled', sc.pending || !!p.block);
  attr(go, 'data-landing', p.picked === null ? null : String(p.picked));
}

/** The shaft's model from a page: every landing's label, the Keepers not beaten yet, the heroes. */
export function shaftOf(p, heroes, o) {
  const reach = Math.max(p.best, p.picked || 0, p.nextKey || 0, ...heroes.map((h) => h.floor)), n = lastDrawn(o.art, reach, p.every, p.top), marks = [], keeps = [], bands = [];
  for (let f = 0; f <= n; f += p.every) {
    const k = f ? p.keyAt(f) : null, start = p.run === null && p.starts.includes(f), picked = start && f === p.picked;
    marks.push({ floor: f, name: !f ? p.w.foot() : f === n && n < p.top && p.w.drawnTo ? p.w.drawnTo(f, p.top) : p.w.at(f), tag: picked ? p.w.startTag(f + 1) : k ? keyName(k) : '', metal: metalOf(k), first: !!k && k.from === f, start, picked, act: o.act,
      tip: f && f <= p.best && !start && p.run === null ? 'held:' + f : null });
    if (f > p.best && f <= p.top && p.keeperAt(f)) keeps.push({ floor: f, id: p.keeperAt(f) });
    if (o.band && f < n) bands.push({ floor: f, name: o.band(f + 1) });
  }
  return { down: p.down, calm: !!o.calm && o.calm(), art: o.art, every: p.every, n, best: p.best, next: p.next, marks, keeps, bands, off: !!o.off, heroes: heroes.map((h) => ({ ...h, said: h.floor ? p.w.at(h.floor) : '' })) };
}

/** Paint the column and the foot. Answers the page's tips: key -> { name, lines, item }. */
export function patchPage(pane, ctx, p, sc, heroes) {
  const doc = ctx.doc, at = (q) => pane.querySelector(q);
  markup(at('.bt-plates'), plates(p));
  markup(at('.bt-next'), nextKeeper(p));
  const s = patchUnlock(doc, at('.bt-unlock'), p, heroes.filter((h) => h.who !== 'rival'));
  markup(at('.bt-tiers'), p.tiersShown ? tiersHtml(p) : '');
  markup(at('.bt-facts'), IK.sec(p.w.head()) + p.facts + supplyRows(p.before));
  patchFoot(at('.bt-foot'), ctx, p, sc);
  drawKeepers(doc, at('.bt-next'));
  return (k) => {
    const [kind, id] = k.split(':'), f = Number(id);
    if (kind === 'best') return { name: t('ascent.best'), lines: [p.w.bestTip(p.name)] };
    if (kind === 'checkpoint') return { name: p.party ? t('ascent.checkpoint_party') : t('ascent.checkpoint'), lines: [p.party ? p.w.checkpointTip() : p.w.checkpointSolo(p.name)] };
    if (kind === 'next') return { name: t('ascent.milestone'), lines: [p.w.nextTip(p.name)] };
    if (kind === 'gold') return { name: gold(p.gold(p.next)), lines: [p.goldTip(p.next)] };
    if (kind === 'start') return { name: p.w.startAt(p.next + 1), lines: [p.w.startTip(p.next)] };
    if (kind === 'death') return { name: t('ascent.death'), lines: [p.w.deathTip()] };
    if (kind === 'xp') return p.pays && !p.pays.coin && !p.pays.drops && !p.pays.bestiary ? { name: t('ascent.kill_xp'), lines: [t('ascent.kill_xp_tip')] } : null;
    if (kind === 'held') return { name: p.w.at(f), lines: [p.w.held(f)] };
    if (kind === 'key') return { item: id };
    if (kind === 'keep') { const key = p.keyAt(f); return { name: monsterName(p.keeperAt(f)), lines: [p.w.guards(f, p.limitMin)].concat(key ? [t('ascent.reward', { key: keyName(key) })] : []) }; }
    if (kind === 'hero') {
      const h = s && s.heroes.find((x) => x.id === id);
      return h ? { name: h.name, lines: [t('ascent.best_line', { best: h.floor ? p.w.at(h.floor) : t('ascent.none_yet') }), h.ok ? t('ascent.cleared') : p.w.needs(s.need)] } : null;
    }
    return p.moreTips ? p.moreTips(kind, id) : null;
  };
}
export const nextOf = (best, every) => landingOf(best, every) + every;
