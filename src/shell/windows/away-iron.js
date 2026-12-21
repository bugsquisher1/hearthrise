// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/away-iron.js — THE RETURN CARD UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js; UI overhaul lane 3).
//
// The return card (./away.js) keeps every line, press and plan it has; under the switch this module adds what the prototype draws
// (docs/design/ui-overhaul/P/screens/p-return.js) and today's card lacks:
//   THE MOMENT    the best find of the absence in a large socket and each hero whose Level rose, on a parchment record (the end card's
//                 own moment, ./hunt-summary-iron.js).
//   NEXT HUNT     who leaves first, why and when (independent review B6: "Party and Return show who leaves first, why and when"): a row a
//                 hero with the stamina the server holds now, least first, the first ready hero marked First to Return (the hero whose stamina ends the hunt), and the hunting time
//                 that leaves the party: the least stamina of the heroes ready to go. A hero the server's Carry on plan finds short of a
//                 supply its store does not sell says Low Supplies. Read only from the heroes' sections and the server's plan; nothing
//                 here predicts a burn rate.
// With the switch off nothing here runs and the card is today's.
// ════════════════════════════════════════════════════════════════════════
import { text, cls, prop, attr, element, rows } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { itemName, itemIconHtml } from '../widgets/bits.js';
import { pieceName, standingWord, traitRules } from '../piece-words.js';
import { standingOf } from '../item-standing.js';
import { staminaOf, huntOf } from '../../session/hunt-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { huntName } from '../../session/party-sections.js';
import { openJobOf } from '../../session/trade-sections.js';
import { spanWords } from '../after-hunt.js';
import { resultsOf, READY_MS } from '../away-party.js';
import { lootForWords } from '../loot-for.js';
import { carryPlanFor } from '../carry-on.js';
import { withNeed } from '../gear-gate.js';
import { ironOn, whoRow } from './hunt-summary-iron.js';
import { awayNowOf } from '../away-recap.js';
import { goldWords } from '../away-party.js';

const RING = Object.freeze({ rare: 'r-rare', very_rare: 'r-legendary', signature: 'r-unique' });

/**
 * THE NEXT HUNT'S ROSTER (pure but for the words): `heroes` [{ name, ms (stamina now, ms, or null), busy ('hunt' | 'work' | ''), short (bool),
 * hunt (the plan's ground id, or null) }]. Least stamina first among the heroes free to go; the first of them with stamina enough for a hunt
 * (READY_MS) is First to Return, and its stamina is the party's hunting time. Returns { rows, first, timeMs, ground }.
 */
export function nextHuntOf(heroes) {
  /* EVERY HERO STILL HUNTING (critic iron-play P2-16: "Hunting Time  None" in the warning color beside four heroes with 4 h of stamina): the rows
     are about the hunt on now, its time the least stamina among the hunters and the first of them out its First to Return; `now` says so */
  const now = heroes.length > 0 && heroes.every((h) => h.busy === 'hunt');
  const free = heroes.filter((h) => now || !h.busy), busy = heroes.filter((h) => !now && h.busy);
  const byMs = free.slice().sort((a, b) => (a.ms ?? -1) - (b.ms ?? -1));
  const ready = byMs.filter((h) => h.ms !== null && (now || h.ms >= READY_MS));
  const first = ready.length ? ready[0] : null;
  const status = (h) => (h.busy === 'hunt' ? 'busy' : h.busy === 'work' ? 'work' : h.ms === null || h.ms < READY_MS ? 'rest' : h.short ? 'short' : 'ready');
  const out = byMs.concat(busy).map((h) => ({ name: h.name, ms: h.ms, st: status(h), first: h === first }));
  const ground = (heroes.find((h) => h.hunt) || {}).hunt || null;
  return { rows: out, first: first ? first.name : null, timeMs: first ? first.ms : null, ground, now };
}

const MOMENT = '<section class="ir-moment m-parchment" hidden><i class="m-clip tl"></i><i class="m-clip tr"></i><i class="m-clip bl"></i><i class="m-clip br"></i>'
  + '<div class="ir-find" hidden><span class="m-socket ir-sock"></span><div class="ir-find-t"><span class="ir-kick"></span><b class="ir-find-name"></b>'
  + '<span class="ir-find-what"></span><span class="ir-find-who"><span class="ir-who-k"></span><b></b></span></div></div>'
  + '<div class="ir-lvs" hidden><span class="ir-kick ir-lvs-k"></span><ul class="ir-lvs-l"></ul></div></section>';
const PARTY = '<section class="ir-party" hidden><h4 class="hw-ledger-head is-on ir-party-h"></h4><table class="ir-roster ir-party-t"><thead><tr><th scope="col"></th><th scope="col"></th>'
  + '<th scope="col" class="is-num"></th><th scope="col" class="is-num"></th></tr></thead><tbody></tbody></table></section>';
const NEXT = '<section class="ir-next" hidden><h4 class="hw-ledger-head is-on ir-next-h"></h4>'
  + '<dl class="ir-rows"><div class="ir-row ir-ground"><dt></dt><dd></dd></div><div class="ir-row ir-time"><dt></dt><dd></dd></div><div class="ir-row ir-first"><dt></dt><dd></dd></div></dl>'
  + '<table class="ir-roster"><thead><tr><th scope="col"></th><th scope="col" class="is-num"></th><th scope="col"></th></tr></thead><tbody></tbody></table></section>';

/** The heroes the next hunt is about: the server plan's when it has come, else the heroes the card's lines name. */
function heroesFor(ctx, list) {
  const plan = carryPlanFor(ctx);
  const peers = ctx.peers();
  const slots = plan && Array.isArray(plan.heroes) && plan.heroes.length ? plan.heroes.map((h) => h.slot) : list.map((a) => a.slot);
  return [...new Set(slots)].map((slot) => {
    const cs = peers.find((p) => p.slot === slot);
    if (!cs) return null;
    const p = plan && plan.heroes ? plan.heroes.find((h) => h.slot === slot) : null;
    const h = huntOf(cs), st = staminaOf(cs);
    return { name: nameOf(cs) || (p && p.name) || '', ms: st ? st.shownMs : null,
      busy: h && !h.ended ? 'hunt' : openJobOf(cs) ? 'work' : '',
      short: !!(p && Array.isArray(p.short) && p.short.length), hunt: p && p.state === 'go' ? p.hunt : (h && h.huntId) || null };
  }).filter(Boolean);
}

/** The window's name under the new interface ("Hunt Summary", the prototype's); null keeps the row's. */
export const ironAwayTitle = (ctx) => (ironOn(ctx) ? t('away.ir_title') : null);

/** The moment and the next hunt, under the switch; with it off whatever this added is hidden. `best`: the card's best find (../away-party.js bestOf). */
export function patchIronAway(root, ctx, { list, best }) {
  const on = ironOn(ctx);
  let m = root.querySelector('.ir-moment'), nx = root.querySelector('.ir-next');
  if (on && !m) { m = element(ctx.doc, MOMENT); root.querySelector('.haway-rows').before(m); }
  let pt = root.querySelector('.ir-party');
  if (on && !pt) { pt = element(ctx.doc, PARTY); root.querySelector('.haway-rows').before(pt); }
  if (on && !nx) { nx = element(ctx.doc, NEXT); root.querySelector('.haway-next-head').before(nx); }
  if (!on) { for (const el of [m, nx, pt]) if (el) prop(el, 'hidden', true); return; }
  /* THE PARTY'S RESULT: a row a hunter, its state now, its Level and the gold its purse kept, label and value; a hero at a job keeps its own line */
  const res = resultsOf(list).rows, heroAt = (a) => ctx.peers().find((p) => p.slot === a.slot) || null;
  const stateWord = (a) => { const cs = heroAt(a), now = cs ? awayNowOf(cs, a) : null;
    return !now ? '' : !now.ended ? t(now.training ? 'away.ir_st_train' : 'away.ir_st_busy') : t('away.ir_st_town'); };
  prop(pt, 'hidden', !res.length);
  text(pt.querySelector('.ir-party-h'), t('away.ir_party'));
  const pth = pt.querySelectorAll('th[scope="col"]');
  [t('summary.party_col_hero'), t('away.ir_status'), t('summary.party_col_level'), t('summary.party_col_gold')].forEach((w, i) => text(pth[i], w));
  rows(pt.querySelector('tbody'), res, {
    key: (r) => r.key,
    build: () => element(ctx.doc, '<tr><th scope="row"></th><td></td><td class="is-num"></td><td class="is-num"></td></tr>'),
    patch: (tr, r) => {
      const a = list.find((x) => x.key === r.key);
      text(tr.children[0], r.name);
      text(tr.children[1], a ? stateWord(a) : '');
      text(tr.children[2], r.from !== null && r.to !== null && r.to !== r.from ? r.from + ' → ' + r.to : r.to === null ? '–' : String(r.to));
      cls(tr.children[2], 'is-up', r.from !== null && r.to !== null && r.to > r.from);
      text(tr.children[3], r.gold === null ? '–' : goldWords(r.gold));
    },
  });
  /* the sentence rows stay only for a hero at a job (what it made, its trade XP) */
  prop(root.querySelector('.haway-rows'), 'hidden', res.length > 0 && !list.some((a) => a.work));
  /* THE MOMENT */
  const find = m.querySelector('.ir-find');
  prop(find, 'hidden', !best);
  if (best) {
    const item = best.piece || best.id, key = best.piece ? best.piece.id : best.id, sock = find.querySelector('.ir-sock');
    if (sock.getAttribute('data-ico') !== key) { attr(sock, 'data-ico', key); sock.innerHTML = itemIconHtml(ctx.glyphs, item); sock.className = 'm-socket ir-sock ' + (RING[standingOf(item)] || 'r-uncommon'); }
    text(find.querySelector('.ir-kick'), [t(best.piece ? 'hunting.rare_drop' : 'hunting.top_loot'), best.piece ? standingWord(best.piece) : ''].filter(Boolean).join('  ·  '));
    /* a loot find says what it asks of the hero who found it while short (QA pass 13 QX-NEED), as the card's own find does */
    const finder = best.a ? (ctx.peers().find((p) => p.slot === best.a.slot) || null) : null;
    text(find.querySelector('.ir-find-name'), best.piece ? pieceName(best.piece) : finder ? withNeed(finder, best.id, itemName(best.id)) : itemName(best.id));
    text(find.querySelector('.ir-find-what'), best.piece ? traitRules(best.piece).map((x) => x.text).filter(Boolean)[0] || '' : best.use ? lootForWords(best.use) : '');
    whoRow(find.querySelector('.ir-find-who'), best.a && best.a.facts && best.a.facts.name && !best.use ? best.a.facts.name : '');
  }
  const ups = resultsOf(list).rows.filter((r) => r.from !== null && r.to !== null && r.to > r.from), lvs = m.querySelector('.ir-lvs');
  prop(lvs, 'hidden', !ups.length);
  text(lvs.querySelector('.ir-lvs-k'), t('summary.ir_level_up'));
  rows(lvs.querySelector('.ir-lvs-l'), ups, {
    key: (x) => x.key,
    build: () => element(ctx.doc, '<li class="ir-lv"><span class="m-medallion"></span><span><b></b><small></small></span></li>'),
    patch: (li, x) => { text(li.querySelector('.m-medallion'), String(x.to)); text(li.querySelector('b'), x.name); text(li.querySelector('small'), t('summary.ir_level', { from: x.from, to: x.to })); },
  });
  cls(m, 'is-both', !!best && ups.length > 0);
  prop(m, 'hidden', !best && !ups.length);
  /* NEXT HUNT: who leaves first, why and when */
  const n = nextHuntOf(heroesFor(ctx, list));
  prop(nx, 'hidden', !n.rows.length);
  text(nx.querySelector('.ir-next-h'), t(n.now ? 'away.ir_now' : 'away.ir_next'));
  const ground = nx.querySelector('.ir-ground'), time = nx.querySelector('.ir-time'), first = nx.querySelector('.ir-first');
  prop(ground, 'hidden', !n.ground);
  text(ground.querySelector('dt'), t('away.ir_ground'));
  text(ground.querySelector('dd'), n.ground ? huntName(n.ground) : '');
  text(time.querySelector('dt'), t('away.ir_time'));
  text(time.querySelector('dd'), n.timeMs === null ? t('away.ir_none') : spanWords(n.timeMs));
  cls(time.querySelector('dd'), 'is-warn', n.timeMs === null);
  prop(first, 'hidden', !n.first);
  text(first.querySelector('dt'), t('away.ir_first'));
  text(first.querySelector('dd'), n.first || '');
  const th = nx.querySelectorAll('.ir-roster th');
  text(th[0], t('summary.party_col_hero'));
  text(th[1], t('away.ir_stamina'));
  text(th[2], t('away.ir_status'));
  rows(nx.querySelector('.ir-roster tbody'), n.rows, {
    key: (r) => r.name,
    build: () => element(ctx.doc, '<tr><th scope="row"></th><td class="is-num"></td><td></td></tr>'),
    patch: (tr, r) => {
      cls(tr, 'is-first', r.first);
      cls(tr, 'is-out', r.st === 'rest' || r.st === 'short');
      text(tr.children[0], r.name);
      text(tr.children[1], r.ms === null ? '–' : spanWords(r.ms));
      text(tr.children[2], r.first ? t('away.ir_first') : t('away.ir_st_' + r.st));
    },
  });
}
