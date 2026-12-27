// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-compare.js — BEFORE THE PARTY SWITCHES GROUND (?ui=iron; the owner's final prototype, 2026-12-22): the hunt under way beside
// the ground picked, over the map. The page's Switch Hunting Ground (or Restart) opens it; its own press sends what that press always sent (hunts.js).
//
//   heldBack(sc, el, hunt, risk, ev)   hunts.js's question before it sends a move: true when this press only opened the comparison
//   patchCompare(root, ctx, sc, v)   after every patch of the page; it goes when the move does. `v`: hunts-depth.js patchDepth's
//
// Each rate is measured: this hunt's from its Analyzer, the other ground's this hero's best recorded there, never an estimate.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { rows, text, attr, prop, element, cls } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { dangerOf, depthNow, depthsOn, nextOpen, riskOn, depthOf } from '../../session/danger-sections.js';
import { analyzerOf, sessionClockMs, serverNowOf, staminaOf } from '../../session/hunt-sections.js';
import { partyOutOf } from '../../session/party-home.js';
import { partyMembershipOf, huntName } from '../../session/party-sections.js';
import { shownBand } from '../hunt-list.js';
import { moveOf } from '../party-move.js';
import { askUp } from '../armed-ask.js';
import { HOME_ASK } from '../go-ask.js';
import { startOf } from '../depth-math.js';
import { stanceName } from './company-pane.js';
import { staminaWords } from './hunt-strip.js';
import { featuredSprite, ofDepths, depthFacts, modeBest } from './depth-bits.js';

/** `sc.versus`: the ground and Risk the comparison stands for, or null. With it open its own press goes, and the foot's, which reads the same; the
    foot's words do not change with it, so the rest of a double-click and a held key (press-ack.js reads those by the words) are told apart here. */
export function heldBack(sc, el, hunt, risk, ev) {
  const key = hunt + ':' + risk;
  if (sc.versus !== key) { sc.versus = key; return true; }
  return !el.closest('.hc') && !(ev && ev.detail === 1);
}

const side = (k) => '<div class="hc-side"><span>' + esc(t(k)) + '</span><span class="hi-well"><canvas aria-hidden="true"></canvas></span><b></b><small></small></div>';
const html = () => '<section class="hc ik-panel" role="group" aria-label="' + esc(t('depth.compare_hunts')) + '"><div class="hc-top">' + side('hunts.current') + '<i class="hc-arrow" aria-hidden="true"></i>' + side('depth.new_hunt') + '</div>'
  + '<div class="hc-table" role="table"></div>' + IK.sec(t('depth.what_happens'), { attrs: { role: 'heading', 'aria-level': 4 } }) + '<dl class="hc-facts"></dl>'
  + '<div class="hc-do"><p class="hc-ask"></p>' + IK.btn('', { act: 'enter', cls: 'hc-go' }) + IK.btn(t('depth.keep_hunt'), { act: 'depth-stay' }) + '</div></section>';

function paint(el, sprite) {
  const c = el.querySelector('canvas');
  if (!sprite || c.hcOf === sprite) return;
  c.hcOf = sprite;
  c.width = sprite.width; c.height = sprite.height;
  c.getContext('2d').drawImage(sprite, 0, 0);
  attr(c, 'data-big', Math.max(sprite.width, sprite.height) <= 38 ? '1' : null);
}

export function patchCompare(root, ctx, sc, v) {
  const map = root.querySelector('.hmap'), cs = ctx.character, hunt = v.r.hunt, party = partyMembershipOf(cs), follower = !!party && !party.isLeader, risk = riskOn(cs, hunt);
  const out = party && !follower ? partyOutOf(ctx.account, cs) : null, move = moveOf({ party, follower, out, hunt, risk }), on = out && out.playing;
  let el = map.querySelector('.hc');
  const open = !!move && !move.off && !!on && sc.versus === hunt + ':' + risk;
  if (!open) sc.versus = null;
  cls(root, 'is-versus', open);
  const foot = root.querySelector('.hw-hd-foot .hw-hunt-enter'), asked = open && askUp(sc) && sc.asked.key !== HOME_ASK;   // Return to Town asks on its own press
  attr(foot, 'aria-expanded', move && !move.off && on ? String(open) : null);
  cls(root, 'is-asked', asked);
  if (!open) { if (el) el.remove(); return; }
  if (!el) { el = element(ctx.doc, html()); map.append(el); }
  const again = () => ctx.refresh('hunts'), sides = el.querySelectorAll('.hc-side'), band = (h) => { const b = shownBand(h); return b ? t('hunts.band_short', { lo: b[0], hi: b[1] }) : ''; };
  for (const [i, h] of [on.hunt, hunt].entries()) { paint(sides[i], featuredSprite(ctx.doc, h, again)); text(sides[i].querySelector('b'), huntName(h)); text(sides[i].querySelector('small'), band(h)); }
  text(sides[1].firstElementChild, t(move.same ? 'depth.restarted' : 'depth.new_hunt'));

  const a = analyzerOf(cs), rates = a && a.hero.rated ? a.hero.perHour : null, ms = sessionClockMs(a, serverNowOf(cs)), at = (h, step) => { const d = depthOf(h, step); return d ? d.depth : null; };
  const now = at(on.hunt, on.step), began = at(on.hunt, on.start), next = depthFacts(cs, hunt, v), { best } = modeBest(v.bests && v.bests.grounds[hunt], party.seats.length > 1);
  /* the hunt they are on, begun again with everyone: the server's step where a hero left it early, else a margin under where it stands */
  const plan = dangerOf(cs), back = nextOpen(plan, on.hunt), of = depthsOn(risk, plan && plan.limit), again0 = back && back.held !== null ? Math.min(of, at(on.hunt, back.open)) : startOf(on.hunt, on.step, of);
  const here = depthNow(on), depth = (n, most) => (Number.isInteger(n) ? ofDepths(n, most) : '–'), death = (r) => (r === 'bold' ? [t('depth.possible'), '', 'loss'] : [t('depth.risk_none'), '', '']);
  const rate = (n, say, under) => (Number.isFinite(n) ? [say(n), t(under), ''] : [t(under === 'depth.this_hunt' ? 'depth.measuring' : 'depth.no_record'), '', 'none']);
  const table = [
    ['depth.start', [depth(began, here && here.of)], [move.same ? depth(again0, of) : depth(next && next.start, next && next.of)]],
    ['depth.now', [depth(now, here && here.of)], ['–']],
    ['depth.xp_hour', rate(rates && rates.levelXp, whole, 'depth.this_hunt'), rate(best && best.xpH > 0 ? best.xpH : NaN, whole, 'depth.best_record')],
    ['depth.profit_hour', rate(rates && rates.balance, gold, 'depth.this_hunt'), rate(best && best.balanceH > 0 ? best.balanceH : NaN, gold, 'depth.best_record')],
    ['depth.risk', [stanceName(on.risk)], [stanceName(risk)]],
    ['depth.death_risk', death(on.risk), death(risk)],
  ];
  rows(el.querySelector('.hc-table'), table, {
    key: (x) => x[0],
    build: (x) => element(ctx.doc, '<div role="row"><span role="rowheader">' + esc(t(x[0])) + '</span><span role="cell"><b></b><small></small></span><span role="cell"><b></b><small></small></span></div>'),
    patch: (row, x) => { for (const i of [1, 2]) { const c = row.children[i]; text(c.firstElementChild, x[i][0]); text(c.lastElementChild, x[i][1] || ''); attr(c, 'data-tone', x[i][2] || null); } },
  });
  const low = out.own.map((h) => staminaOf(h)).filter(Boolean).map((s) => s.shownMs), min = v.bests ? v.bests.minMs : null;
  const facts = [['hunts.current', ms === null ? t('depth.ends_now') : t('depth.ends_after', { time: staminaWords(ms) })],
    ...(out.own.length > 1 ? [['hunts.head_party', t('depth.all_move', { n: out.own.length })]] : []),
    ['depth.loot_supplies', t('depth.kept')],
    ...(low.length ? [['hunts.strip_stamina', t('depth.stamina_goes_on', { time: staminaWords(Math.min(...low)) })]] : []),
    ...(ms !== null && Number.isFinite(min) ? [['depth.record_row', ms >= min ? t('depth.counts') : t('depth.too_short', { count: Math.round(min / 60000) })]] : []),
    ...(move.same ? [] : [['depth.progress', t('depth.next_from', { ground: huntName(on.hunt), at: depth(again0) })]])];
  rows(el.querySelector('.hc-facts'), facts, { key: (x) => x[0], build: (x) => element(ctx.doc, '<div class="ik-row"><dt>' + esc(t(x[0])) + '</dt><dd></dd></div>'), patch: (row, x) => text(row.lastElementChild, x[1]) });
  const go = el.querySelector('.hc-go');
  /* what the comparison does not say (a friend to warn, a seat away, a bag nearly full) is asked here, where the press was */
  text(el.querySelector('.hc-ask'), asked ? sc.msg : '');
  text(go, foot.textContent);
  attr(go, 'data-hunt', hunt);
  prop(go, 'disabled', !!sc.pending || !!root.querySelector('.hw-hd-foot .hw-hunt-enter').disabled);
}
