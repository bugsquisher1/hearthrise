// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-loot.js — THE LOOT TAB OF THE NEW HUNTS WINDOW (?ui=iron; the owner's final prototype, 2026-12-22).
//
// Every chance is read at one Depth: the party's own until another is previewed on the bar (sc.seen, this tab's own).
//   Seals        the ground's Rare Seal: its chance, the slots and Traits it may hold and the Trait Rank odds, then the Signature Seals
//   Rare Drops   items one creature alone carries, under that creature
//   Equipment, Materials   what any kill here can drop. A piece no hero of the party can land stands apart, with no chance
// The numbers are src/shell/loot-odds.js's. A press here picks a tab or a Depth to read: nothing is sent.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { rows, text, attr, prop, element, markup } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { chance, whole, listWords } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';
import { IK } from '../../render/iron-kit.js';
import { DEPTHS } from '../../data/danger.js';
import { EQUIP_SLOT_META } from '../../data/gathering.js';
import { equipmentOf } from '../../session/item-sections.js';
import { traitName, traitRuleOver } from '../../render/source-names.js';
import { itemIconHtml } from '../widgets/bits.js';
import { withNeed } from '../gear-gate.js';
import { raresOf, gearOf, materialsOf } from '../hunt-ground-facts.js';
import { readingAt } from '../depth-math.js';
import { playOf, signatureRuleOf } from '../item-lore.js';
import { dropScale, oddsAt, partyShare, sealOf, signaturesOn } from '../loot-odds.js';
import { barHtml, mountBar, hover, tipCard, tipLine, tipRow, ofDepths } from './depth-bits.js';
import { findsOn } from '../live-events-view.js';
import { stripSeats } from './hunt-strip.js';
import { huntLog } from './hunt-log.js';

/* the tabs, in the order of what a player comes for: [id, its words] */
const TABS = Object.freeze([['seals', 'depth.loot_seals'], ['rares', 'hunts.head_rares'], ['gear', 'hunts.head_gear'], ['materials', 'hunts.head_materials']]);
const RANK = Object.freeze(['', 'I', 'II', 'III']);
/* a ring Trait fits either ring: its slot is no equip slot of its own */
export const slotWord = (slot) => (EQUIP_SLOT_META[slot] || EQUIP_SLOT_META[slot + '1'] || {}).label || slot;

/** A drop's odds a kill: a percentage from 1%, "1 in 667" under it (HEARTHRISE-LANGUAGE-GUIDE.md section 4). Pure. */
export const oddsWords = (p) => (p > 0 && p < 0.01 ? t('hunts.odds_in', { n: whole(Math.round(1 / p)) }) : chance(p));

export const lootHtml = () => '<div class="hl-head"><p class="hl-at"><span>' + esc(t('depth.loot_at')) + '</span><b></b><span></span></p>' + barHtml()
  + '<nav class="hl-tabs" role="tablist">' + TABS.map(([k, id]) => '<button type="button" role="tab" class="hl-tab" data-hs-act="depth-loot" data-tab="' + k + '" aria-selected="false">' + esc(t(id)) + ' <i></i></button>').join('') + '</nav></div>'
  + '<div class="hl-body" role="tabpanel"></div>';

/** A section's heading, and what is said beside it. */
export const head = (words, aside = '') => '<div class="hl-sec"><div class="ik-sec" role="heading" aria-level="4">' + esc(words) + '</div>' + (aside ? '<small>' + esc(aside) + '</small>' : '') + '</div>';

/* what the tooltips and the bar's own reading need, kept a pane: { ctx, hunt, n, share, seal, depth } */
const READ = new WeakMap();

function sealHtml(ctx, v) {
  const { seal, depth } = v, at = (d) => oddsWords(seal.chance(d)), ranks = seal.ranks(depth), n = seal.slots.length, next = seal.next(depth);
  const odds = [[n === 1 ? '100%' : t('hunts.odds_in', { n }), n === 1 ? 'depth.seal_slot' : 'depth.seal_slots'], ['1', 'depth.seal_trait'],
    [ranks.map((r) => (r.pct === 100 ? RANK[r.rank] : RANK[r.rank] + ' ' + dec(r.pct) + '%')).join(' · '), 'depth.seal_rank']];
  return '<div class="hl-seal" tabindex="0"><img src="assets/ui/iron/report/seal-rare.png" alt="" width="80" height="96"><div><b class="hl-seal-name">' + esc(t('depth.rare_seal')) + '</b>'
    + IK.row(t('depth.per_kill'), at(depth)) + IK.row(t('depth.dropped_by'), t('depth.any_creature')) + IK.row(t('depth.at_ends', { of: v.of }), at(1) + ' · ' + at(v.of), { sub: true }) + '</div></div>'
    + (v.very ? veryRareHtml(v.very, depth, v.of) : '') + head(t('depth.seal_holds'), t('depth.seal_when'))
    + '<div class="hl-odds">' + odds.map(([x, k]) => '<div><b>' + esc(x) + '</b><span>' + esc(t(k)) + '</span></div>').join('') + '</div>'
    + seal.slots.map((s) => '<div class="hl-slot"><span>' + esc(slotWord(s.slot)) + '</span><div>' + s.traits.map((id) => '<p><b>' + esc(traitName(id)) + '</b><span>' + esc(traitRuleOver(id, ranks.map((r) => r.rank))) + '</span></p>').join('') + '</div></div>').join('')
    + (next ? '<p class="hi-note">' + esc(t('depth.rank_opens', { rank: RANK[next.rank], n: next.depth })) + '</p>' : '') + signatureHtml(ctx, v.signs);
}

/* a Very Rare Seal: rarer, the same slots, a second Trait beside the first (trait-roll.js veryRarePairs: from any ground) */
const veryRareHtml = (seal, depth, of) => '<div class="hl-seal is-very_rare" tabindex="0"><img src="assets/ui/iron/report/seal-epic.png" alt="" width="80" height="96"><div><b class="hl-seal-name">' + esc(t('depth.very_rare_seal')) + '</b>'
  + IK.row(t('depth.per_kill'), oddsWords(seal.chance(depth))) + IK.row(t('depth.second_trait'), t('depth.any_ground')) + IK.row(t('depth.at_ends', { of }), oddsWords(seal.chance(1)) + ' · ' + oddsWords(seal.chance(of)), { sub: true }) + '</div></div>';

const signatureHtml = (ctx, list) => (list.length ? head(t('depth.signature_seals'), t('depth.every_depth')) + '<ul class="hl-signs">' + list.map((x) => '<li data-sign="' + esc(x.id) + '" tabindex="0"><span class="ik-sock">' + itemIconHtml(ctx.glyphs, x.id)
  + '</span><span><b>' + esc(x.name) + '</b><small>' + esc(slotWord(x.slot) + ' · ' + x.monster) + '</small></span><span class="hl-sign-odds"><b>' + esc(oddsWords(x.chance)) + '</b><small>' + esc(t('depth.a_kill')) + '</small></span></li>').join('') + '</ul>' : '');

/* an item's cell: the socket, its name, its chance at the Depth read ('–' for one no hero here can land) */
const cellHtml = (ctx, x, v, rare) => { const share = v.share(x.id); return '<li class="hl-item' + (share ? '' : ' is-off') + (rare ? ' is-rare' : '') + (v.log && v.log.items.has(x.id) ? ' is-had' : '') + '" data-item="' + esc(x.id) + '" data-by="' + esc(x.carrier ? x.carrier.id : '') + '" tabindex="0"><span class="ik-sock">' + itemIconHtml(ctx.glyphs, x.id)
  + '</span><span><b>' + esc(x.name) + '</b><small>' + esc(share ? oddsWords(oddsAt(x.chance, v.scale(v.depth), share)) : '–') + '</small></span></li>'; };
const gridHtml = (ctx, list, v, rare) => '<ul class="hl-grid">' + list.map((x) => cellHtml(ctx, x, v, rare)).join('') + '</ul>';

function listHtml(ctx, title, list, v) {
  const [can, not] = [list.filter((x) => v.share(x.id) > 0), list.filter((x) => !(v.share(x.id) > 0))];
  return head(title, t('depth.per_kill')) + gridHtml(ctx, can, v) + (not.length ? head(t('depth.other_styles')) + gridHtml(ctx, not, v) : '');
}

function raresHtml(ctx, list, v) {
  const by = new Map();
  for (const x of list) by.set(x.carrier.id, [...(by.get(x.carrier.id) || []), x]);
  return head(t('hunts.head_rares'), t('depth.no_seal')) + [...by.values()].map((l) => '<div class="hl-by"><b>' + esc(l[0].carrier.name) + '</b><small>' + esc(t('depth.a_kill_of')) + '</small></div>' + gridHtml(ctx, l, v, true)).join('');
}

function itemTip(cs, v, x) {
  const share = v.share(x.id), at = (d) => oddsWords(oddsAt(x.chance, v.scale(d), share)), from = x.carrier ? x.carrier.name : listWords(x.carriers), need = withNeed(cs, x.id);
  return tipCard(x.name, x.carrier && x.trophy ? from + ' · ' + t('depth.trophy') : from, (share ? [v.depth, 1, v.of].filter((d, i, l) => l.indexOf(d) === i).map((d) => tipRow(t('depth.chance_at', { n: d }), at(d))).join('') : tipLine(t('depth.no_style')))
    + (share > 0 && share < 1 ? tipLine(t('depth.some_style')) : '') + (v.log ? tipRow(t('depth.obtained'), t(v.log.items.has(x.id) ? 'depth.yes' : 'depth.not_yet')) : '') + (need ? tipLine(need) : ''));
}

/** The heroes going, as the odds read them: { n, kits }. */
const partyKits = (ctx) => { const seats = stripSeats(ctx.character, typeof ctx.peers === 'function' ? ctx.peers() : []).filter((s) => s.name); return { n: seats.length, kits: seats.map((s) => (s.cs ? equipmentOf(s.cs) : null)) }; };

/** `f`: depthFacts of the ground, or null off the Depth scale (the bar goes, and a chance is the row's own). `repaint` paints the page again. */
export function patchLoot(root, ctx, sc, hunt, f, repaint) {
  const pane = root.querySelector('[data-pane="loot"]'), wide = Math.floor(pane.clientWidth / 2) - 1;
  if (wide < 80) return;   // another tab stands: the bar needs a width
  const { n, kits } = partyKits(ctx), of = f ? f.of : DEPTHS, at = f ? readingAt(f, sc.seen ? Math.min(sc.seen.depth, of) : 0) : { own: 1, read: 1 };
  /* a ground weekend on now (live-events-view.js findsOn): in the chances of what it lifts, as the settle rolls them, never in a Trophy's */
  const more = findsOn(ctx.character)[hunt] || 1, lift = (x) => (x.trophy ? x : { ...x, chance: x.chance * more }), sealAt = (rarity) => { const v = sealOf(hunt, n, rarity); return v && { ...v, chance: (d) => v.chance(d) * more }; };
  const lists = { rares: raresOf(hunt).map(lift), gear: gearOf(hunt), materials: materialsOf(hunt) }, signs = signaturesOn(hunt).map(lift);
  const v = { ctx, hunt, share: partyShare(kits), scale: (d) => dropScale(hunt, d, n), seal: sealAt('rare'), very: sealAt('very_rare'), depth: at.read, of, lists, signs, log: huntLog(ctx, repaint) };
  READ.set(pane, v);
  /* a tab with nothing in it is not offered */
  const has = { seals: v.seal || signs.length ? 1 : 0, rares: lists.rares.length, gear: lists.gear.length, materials: lists.materials.length };
  const tab = has[sc.lootTab] ? sc.lootTab : (TABS.find(([k]) => has[k]) || TABS[0])[0];
  for (const b of pane.querySelectorAll('.hl-tab')) {
    const k = b.getAttribute('data-tab');
    prop(b, 'hidden', !has[k]);
    attr(b, 'aria-selected', String(k === tab));
    text(b.lastElementChild, k === 'seals' ? '' : v.log ? t('depth.of', { n: lists[k].filter((x) => v.log.items.has(x.id)).length, of: has[k] }) : String(has[k]));
  }
  prop(pane.querySelector('.hl-at'), 'hidden', !f);
  const bar = pane.querySelector('.dp-bar'), say = (d) => { const l = pane.querySelector('.hl-at'); text(l.children[1], t('depth.at_of', { n: d || at.read, of })); text(l.children[2], t((d || at.read) !== at.own ? 'depth.preview' : f.live ? 'depth.now' : 'depth.start')); };
  prop(bar, 'hidden', !f);
  if (f) {
    say(0);
    mountBar(bar, { w: wide, of, start: at.own, deep: 0, last: 0, end: (f.deep || 0) >= of, sel: sc.seen ? Math.min(sc.seen.depth, of) : 0, at: at.read, over: say,
      tip: (d) => tipCard(t('depth.at_of', { n: d, of }), t('depth.loot_tip'), (v.seal ? tipRow(t('depth.rare_seal'), oddsWords(v.seal.chance(d))) : '') + (v.very ? tipRow(t('depth.very_rare_seal'), oddsWords(v.very.chance(d))) : '') + tipRow(t('depth.other_loot'), t('depth.times', { n: dec((v.scale(d) / v.scale(1)).toFixed(2)) }))),
      pick: (d) => { sc.seen = sc.seen && sc.seen.depth === d ? null : { hunt, depth: d }; repaint(); } });
  }
  const body = pane.querySelector('.hl-body');
  markup(body, tab === 'seals' ? (v.seal ? sealHtml(ctx, v) : signatureHtml(ctx, signs)) : tab === 'rares' ? raresHtml(ctx, lists.rares, v)
    : listHtml(ctx, t(tab === 'gear' ? 'hunts.head_gear' : 'hunts.head_materials'), lists[tab], v));
  wireTips(pane, body);
}

/* one tooltip a cell, bound as its element is met */
const WIRED = new WeakSet();
function wireTips(pane, body) {
  for (const el of body.querySelectorAll('.hl-item, .hl-seal, [data-sign]')) {
    if (WIRED.has(el)) continue;
    WIRED.add(el);
    hover(el, () => {
      const v = READ.get(pane), sign = el.getAttribute('data-sign'), id = el.getAttribute('data-item'), by = el.getAttribute('data-by');
      if (sign) { const x = v.signs.find((s) => s.id === sign); return x ? tipCard(x.name, t('depth.signature', { slot: slotWord(x.slot) }), tipLine(signatureRuleOf(sign, null, playOf(v.ctx.character)))) : ''; }
      if (!id) return tipCard(t('depth.rare_seal'), '', tipLine(t('depth.seal_tip')) + tipLine(t('depth.seal_pity')));
      const x = [...v.lists.rares, ...v.lists.gear, ...v.lists.materials].find((i) => i.id === id && (!by || (i.carrier && i.carrier.id === by)));
      return x ? itemTip(v.ctx.character, v, x) : '';
    });
  }
}
